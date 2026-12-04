import { supabaseAdmin } from "./supabase.js";
import { predictEmotion, EmotionClass } from "./emotionModel.js";
import { analyzeSentiment } from "./vader.js";
import { detectIssues } from "./issues.js";

export interface Product {
  id: number;
  name: string;
  description: string;
  emoji: string;
}

export interface Feedback {
  feedback_id: number;
  product_id: number;
  rating: number;
  feedback_text: string;
  predicted_emotion: EmotionClass;
  emotion_probabilities: Record<EmotionClass, number>;
  sentiment: "positive" | "negative" | "neutral";
  sentiment_score: number;
  confidence_score: number;
  mismatch_flag: boolean;
  issue_categories: string[];
  created_at: string;
}

function throwIfError(error: { message: string } | null): void {
  if (error) {
    throw new Error(`Supabase request failed: ${error.message}`);
  }
}

export async function getProducts(): Promise<(Product & {
  avg_rating: number;
  review_count: number;
  top_emotion: string;
})[]> {
  const [productsResult, feedbackResult] = await Promise.all([
    supabaseAdmin.from("products").select("id, name, description, emoji").order("id"),
    supabaseAdmin.from("feedback").select("product_id, rating, predicted_emotion")
  ]);
  throwIfError(productsResult.error);
  throwIfError(feedbackResult.error);

  const reviewsByProduct = new Map<number, Array<{ rating: number; predicted_emotion: string }>>();
  for (const review of feedbackResult.data ?? []) {
    const reviews = reviewsByProduct.get(review.product_id) ?? [];
    reviews.push(review);
    reviewsByProduct.set(review.product_id, reviews);
  }

  return (productsResult.data ?? []).map(product => {
    const reviews = reviewsByProduct.get(product.id) ?? [];
    const emotionCounts = new Map<string, number>();
    for (const review of reviews) {
      emotionCounts.set(review.predicted_emotion, (emotionCounts.get(review.predicted_emotion) ?? 0) + 1);
    }

    const topEmotion = [...emotionCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "joy";
    const avgRating = reviews.length
      ? Math.round((reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length) * 10) / 10
      : 0;

    return {
      ...product,
      avg_rating: avgRating,
      review_count: reviews.length,
      top_emotion: topEmotion
    };
  });
}

export async function getProductById(id: number): Promise<Product | undefined> {
  const { data, error } = await supabaseAdmin
    .from("products")
    .select("id, name, description, emoji")
    .eq("id", id)
    .maybeSingle();
  throwIfError(error);
  return data ?? undefined;
}

export async function addFeedback(
  productId: number,
  rating: number,
  text: string,
  submittedBy: string
): Promise<Feedback> {
  const emotionResult = predictEmotion(text);
  const sentimentResult = analyzeSentiment(text);
  const mismatch = (rating >= 4 && sentimentResult.sentiment === "negative") ||
    (rating <= 2 && sentimentResult.sentiment === "positive");
  const issues = detectIssues(text, sentimentResult.sentiment, rating);

  const { data, error } = await supabaseAdmin
    .from("feedback")
    .insert({
      product_id: productId,
      submitted_by: submittedBy,
      rating,
      feedback_text: text,
      predicted_emotion: emotionResult.predicted_emotion,
      emotion_probabilities: emotionResult.emotion_probabilities,
      sentiment: sentimentResult.sentiment,
      sentiment_score: sentimentResult.sentiment_score,
      confidence_score: emotionResult.confidence_score,
      mismatch_flag: mismatch,
      issue_categories: issues
    })
    .select("*")
    .single();
  throwIfError(error);
  return data as Feedback;
}

export async function getFeedback(filters: {
  productId?: number;
  sentiment?: string;
  emotion?: string;
  rating?: number;
  search?: string;
  sort?: string;
  days?: number;
}): Promise<Feedback[]> {
  let query = supabaseAdmin.from("feedback").select("*");

  if (filters.productId && filters.productId > 0) query = query.eq("product_id", filters.productId);
  if (filters.sentiment) query = query.eq("sentiment", filters.sentiment);
  if (filters.emotion) query = query.eq("predicted_emotion", filters.emotion);
  if (filters.rating && filters.rating > 0) query = query.eq("rating", filters.rating);
  if (filters.search?.trim()) query = query.ilike("feedback_text", `%${filters.search.trim()}%`);
  if (filters.days && filters.days > 0) {
    query = query.gte("created_at", new Date(Date.now() - filters.days * 24 * 60 * 60 * 1000).toISOString());
  }

  const sort = filters.sort ?? "newest";
  if (sort === "highest_rating") query = query.order("rating", { ascending: false }).order("created_at", { ascending: false });
  else if (sort === "lowest_rating") query = query.order("rating", { ascending: true }).order("created_at", { ascending: false });
  else if (sort === "lowest_confidence") query = query.order("confidence_score", { ascending: true });
  else if (sort === "highest_confidence") query = query.order("confidence_score", { ascending: false });
  else query = query.order("created_at", { ascending: sort === "oldest" });

  const { data, error } = await query;
  throwIfError(error);
  return (data ?? []) as Feedback[];
}
