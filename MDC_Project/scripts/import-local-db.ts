import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { supabaseAdmin } from "../src/server/supabase.js";

interface LegacyFeedback {
  feedback_id: number;
  product_id: number;
  rating: number;
  feedback_text: string;
  predicted_emotion: string;
  emotion_probabilities: Record<string, number>;
  sentiment: string;
  sentiment_score: number;
  confidence_score: number;
  mismatch_flag: boolean;
  issue_categories: string[];
  created_at: string;
}

interface LegacyDatabase {
  feedback: LegacyFeedback[];
}

async function importLocalFeedback() {
  const filePath = path.resolve(process.cwd(), "emotilens_db.json");
  if (!fs.existsSync(filePath)) {
    throw new Error(`Local database file was not found: ${filePath}`);
  }

  const legacy = JSON.parse(fs.readFileSync(filePath, "utf8")) as LegacyDatabase;
  if (!Array.isArray(legacy.feedback)) {
    throw new Error("Local database file does not contain a feedback array.");
  }

  const rows = legacy.feedback.map(feedback => ({
    ...feedback,
    submitted_by: null
  }));
  for (let offset = 0; offset < rows.length; offset += 100) {
    const batch = rows.slice(offset, offset + 100);
    const { error } = await supabaseAdmin
      .from("feedback")
      .upsert(batch, { onConflict: "feedback_id" });
    if (error) throw new Error(`Could not import feedback batch: ${error.message}`);
  }

  const { error } = await supabaseAdmin.rpc("sync_feedback_identity_sequence");
  if (error) {
    throw new Error(`Feedback was imported, but its ID sequence could not be synchronized: ${error.message}`);
  }

  console.log(`Imported ${rows.length} local feedback records into Supabase.`);
}

importLocalFeedback().catch(error => {
  console.error("Local feedback import failed:", error);
  process.exitCode = 1;
});
