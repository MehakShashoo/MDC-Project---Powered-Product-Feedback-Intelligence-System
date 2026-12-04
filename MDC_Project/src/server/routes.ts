import express, { Request, RequestHandler, Response } from "express";
import * as db from "./db.js";
import { predictEmotion } from "./emotionModel.js";
import { analyzeSentiment } from "./vader.js";
import { MODEL_METRICS_DATA } from "./metricsData.js";
import {
  getSummaryAnalytics,
  getEmotionsAnalytics,
  getRatingsAnalytics,
  getTrendsAnalytics,
  getIssuesAnalytics,
  getEmotionRatingMatrix
} from "./analytics.js";
import { requireAdmin, requireAuth, requireEmployee } from "./auth.js";
import { supabaseAdmin } from "./supabase.js";

export const apiRouter = express.Router();

function asyncRoute(handler: (req: Request, res: Response) => Promise<void>): RequestHandler {
  return (req, res, next) => {
    void handler(req, res).catch(next);
  };
}

function numberQuery(value: unknown): number | undefined {
  if (typeof value !== "string" || !value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function escapeCsv(value: string | number | boolean): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

apiRouter.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    model_loaded: true,
    model_type: "SimpleRNN 6-Class",
    sentiment_engine: "VADER Lexicon Compound",
    timestamp: new Date().toISOString()
  });
});

apiRouter.use(requireAuth);

apiRouter.get("/auth/me", (req, res) => {
  res.json(req.authUser);
});

apiRouter.post("/auth/invite-employee", requireAdmin, asyncRoute(async (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Enter a valid employee email address." });
    return;
  }

  const redirectTo = process.env.APP_URL;
  if (!redirectTo) {
    res.status(500).json({ error: "APP_URL must be configured before sending employee invitations." });
    return;
  }

  const inviteRedirect = new URL(redirectTo);
  inviteRedirect.searchParams.set("setup", "employee");
  const { data, error } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
    redirectTo: inviteRedirect.toString()
  });
  if (error || !data.user) {
    const { data: existingProfile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("id, role")
      .ilike("email", email)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!existingProfile) throw error ?? new Error("Supabase did not return the invited user.");

    if (existingProfile.role === "customer") {
      const { error: promotionError } = await supabaseAdmin
        .from("profiles")
        .update({ role: "employee" })
        .eq("id", existingProfile.id);
      if (promotionError) throw promotionError;
    }
    res.status(200).json({ message: "Existing account granted employee access." });
    return;
  }

  const { error: roleError } = await supabaseAdmin
    .from("profiles")
    .upsert({ id: data.user.id, email, role: "employee" }, { onConflict: "id" });
  if (roleError) throw roleError;
  res.status(202).json({ message: "Employee invitation sent." });
}));

apiRouter.get("/products", asyncRoute(async (_req, res) => {
  res.json(await db.getProducts());
}));

apiRouter.post("/feedback", asyncRoute(async (req, res) => {
  const productId = Number(req.body.product_id);
  const rating = Number(req.body.rating);
  const text = typeof req.body.feedback_text === "string" ? req.body.feedback_text.trim() : "";

  if (!Number.isInteger(productId) || !await db.getProductById(productId)) {
    res.status(400).json({ error: "Invalid product_id provided." });
    return;
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: "Rating must be an integer between 1 and 5." });
    return;
  }
  if (text.length < 5) {
    res.status(400).json({ error: "Feedback review must be at least 5 characters long." });
    return;
  }
  if (text.length > 1000) {
    res.status(400).json({ error: "Feedback review must not exceed 1000 characters." });
    return;
  }

  const created = await db.addFeedback(productId, rating, text, req.authUser!.id);
  res.status(201).json(created);
}));

apiRouter.post("/analyze", requireEmployee, (req, res) => {
  const text = typeof req.body.text === "string" ? req.body.text.trim() : "";
  if (text.length < 3) {
    res.status(400).json({ error: "Please enter at least 3 characters to analyze." });
    return;
  }

  const emotionResult = predictEmotion(text);
  const sentimentResult = analyzeSentiment(text);
  res.json({
    text,
    predicted_emotion: emotionResult.predicted_emotion,
    confidence_score: emotionResult.confidence_score,
    emotion_probabilities: emotionResult.emotion_probabilities,
    sentiment: sentimentResult.sentiment,
    sentiment_score: sentimentResult.sentiment_score
  });
});

apiRouter.get("/feedback", requireEmployee, asyncRoute(async (req, res) => {
  const productId = numberQuery(req.query.product_id);
  const rating = numberQuery(req.query.rating);
  const page = Math.max(1, numberQuery(req.query.page) ?? 1);
  const pageSize = Math.max(1, Math.min(100, numberQuery(req.query.page_size) ?? 10));

  const allFiltered = await db.getFeedback({
    productId,
    sentiment: typeof req.query.sentiment === "string" ? req.query.sentiment : undefined,
    emotion: typeof req.query.emotion === "string" ? req.query.emotion : undefined,
    rating,
    search: typeof req.query.q === "string" ? req.query.q : undefined,
    sort: typeof req.query.sort === "string" ? req.query.sort : "newest"
  });
  const total = allFiltered.length;
  const pages = Math.ceil(total / pageSize) || 1;
  const offset = (page - 1) * pageSize;
  res.json({
    items: allFiltered.slice(offset, offset + pageSize),
    total,
    page,
    pages,
    page_size: pageSize
  });
}));

apiRouter.get("/feedback/export", requireEmployee, asyncRoute(async (req, res) => {
  const feedbackList = await db.getFeedback({
    productId: numberQuery(req.query.product_id),
    sentiment: typeof req.query.sentiment === "string" ? req.query.sentiment : undefined,
    emotion: typeof req.query.emotion === "string" ? req.query.emotion : undefined,
    rating: numberQuery(req.query.rating),
    search: typeof req.query.q === "string" ? req.query.q : undefined,
    sort: typeof req.query.sort === "string" ? req.query.sort : "newest"
  });
  const products = await db.getProducts();
  const productNames = new Map(products.map(product => [product.id, product.name]));
  const headers = [
    "Feedback ID", "Product ID", "Product Name", "Rating", "Review Text", "Emotion",
    "Confidence", "Sentiment", "Sentiment Score", "Mismatch Flag", "Issue Categories", "Date"
  ];
  const rows = feedbackList.map(feedback => [
    feedback.feedback_id,
    feedback.product_id,
    productNames.get(feedback.product_id) ?? `Product ${feedback.product_id}`,
    feedback.rating,
    feedback.feedback_text,
    feedback.predicted_emotion,
    `${(feedback.confidence_score * 100).toFixed(1)}%`,
    feedback.sentiment,
    feedback.sentiment_score.toFixed(3),
    feedback.mismatch_flag ? "YES" : "NO",
    feedback.issue_categories.join("; "),
    feedback.created_at
  ].map(escapeCsv).join(","));

  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="emotilens_feedback_${Date.now()}.csv"`);
  res.send([headers.join(","), ...rows].join("\r\n"));
}));

apiRouter.use("/analytics", requireEmployee);

apiRouter.get("/analytics/summary", asyncRoute(async (req, res) => {
  res.json(await getSummaryAnalytics(numberQuery(req.query.product_id), numberQuery(req.query.days)));
}));
apiRouter.get("/analytics/emotions", asyncRoute(async (req, res) => {
  res.json(await getEmotionsAnalytics(numberQuery(req.query.product_id), numberQuery(req.query.days)));
}));
apiRouter.get("/analytics/ratings", asyncRoute(async (req, res) => {
  res.json(await getRatingsAnalytics(numberQuery(req.query.product_id), numberQuery(req.query.days)));
}));
apiRouter.get("/analytics/trends", asyncRoute(async (req, res) => {
  res.json(await getTrendsAnalytics(numberQuery(req.query.product_id), numberQuery(req.query.days)));
}));
apiRouter.get("/analytics/issues", asyncRoute(async (req, res) => {
  res.json(await getIssuesAnalytics(numberQuery(req.query.product_id), numberQuery(req.query.days)));
}));
apiRouter.get("/analytics/emotion-rating-matrix", asyncRoute(async (req, res) => {
  res.json(await getEmotionRatingMatrix(numberQuery(req.query.product_id), numberQuery(req.query.days)));
}));

apiRouter.get("/model/metrics", requireEmployee, (_req, res) => {
  res.json(MODEL_METRICS_DATA);
});
