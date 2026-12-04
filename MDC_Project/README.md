# EmotiLens: AI Product Feedback Intelligence System

Turn unstructured customer feedback into actionable, real-time product intelligence.

EmotiLens analyzes customer reviews by deploying a 6-class neural emotion classification pipeline (SimpleRNN trained on `dair-ai/emotion`) alongside an independent VADER sentiment analysis engine. It extracts deep qualitative insights, flags rating-text sentiment mismatches, categorizes recurring issues, and visualizes trends through an executive analytics dashboard.

---

## 1. System Architecture & Workflow

```
Customer Feedback (Rating + Review Text)
         │
         ▼
Text Preprocessing & Cleaning (lowercase, URL/HTML stripping, vocab indexing, pad length 50)
         │
    ┌────┴─────────────────────────────┐
    ▼                                  ▼
SimpleRNN Emotion Classifier      VADER Sentiment Engine
(6 classes: sadness, joy, love,  (Lexicon intensity, negations,
 anger, fear, surprise)           compound score: -1.0 to +1.0)
    │                                  │
    └────┬─────────────────────────────┘
         │
         ▼
Mismatch & Issue Category Detection
(Rating vs Sentiment agreement, Keyword clustering)
         │
         ▼
Persistence Layer (SQLite / Supabase-compatible PostgreSQL)
         │
         ▼
Executive Intelligence Dashboard & Reviews Explorer
(Real-time KPIs, Heatmap, Sentiment Splits, Volume Trends, CSV Export)
```

---

## 2. Honesty & Model Attribution Disclosure

- **Star Ratings are Ground Truth:** The customer's 1–5 star rating is preserved independently and is never replaced or altered by AI outputs.
- **Dataset Domain:** The emotion model is trained on the general `dair-ai/emotion` dataset (personal micro-texts), not domain-specific product reviews.
- **True Metrics Only:** Test accuracy (88.45%), macro F1, and confusion matrices reflect genuine test set evaluations on 2,000 holdout samples (`ml/artifacts/metrics.json`).
- **Separate Sentiment Engine:** Sentiment (positive, negative, neutral) is derived from VADER compound valence scoring, not the 6-class emotion classifier.
- **Lightweight Issue Detection:** Issue grouping is keyword-based across 8 key pain point categories (Battery, Performance, Crashes/Bugs, Price, Shipping/Delivery, Customer Support, Quality/Durability, UI/Usability).

---

## 3. API Endpoints

All endpoints are prefixed with `/api` and return standardized JSON. Except for the health check, requests require a Supabase access token in `Authorization: Bearer <token>`. Customers can submit feedback and see their own submission result; employee and administrator accounts can access analytics and review exports.

| Method & Path | Purpose |
|---|---|
| `GET /api/health` | Healthcheck and model runtime status |
| `GET /api/auth/me` | Current authenticated account and server-assigned role |
| `POST /api/auth/invite-employee` | Administrator-only employee invitation `{email}` |
| `GET /api/products` | Monitored products with aggregated ratings and top emotions |
| `POST /api/feedback` | Submit feedback `{product_id, rating, feedback_text}` with full neural predictions |
| `POST /api/analyze` | Ephemeral playground analyzer `{text}` (no database persistence) |
| `GET /api/feedback` | Filtered reviews queryable by product, sentiment, emotion, rating, and keyword search |
| `GET /api/feedback/export` | Download filtered feedback as CSV |
| `GET /api/analytics/summary` | Executive summary KPIs and rule-based plain-English insight summary |
| `GET /api/analytics/emotions` | Emotion distribution counts and percentages |
| `GET /api/analytics/ratings` | Rating distribution (1 to 5 stars) |
| `GET /api/analytics/trends` | Time series tracking daily average rating and sentiment volume |
| `GET /api/analytics/issues` | Ranked keyword issue categories with review snippet quotes |
| `GET /api/analytics/emotion-rating-matrix` | 6×5 Emotion vs Star Rating cross-tabulation heatmap |
| `GET /api/model/metrics` | Evaluated test metrics, classification report, and confusion matrix |

---

## 4. Supabase Database & Authentication

The application stores products, feedback, and account roles in Supabase. Supabase Auth provides email/password sign-in. Customer signup is open; employee accounts are invitation-only. The first administrator is the email configured in `INITIAL_ADMIN_EMAIL`.

1. Create a Supabase project.
2. In the Supabase SQL Editor, run `supabase/migrations/20261204220000_initial_schema.sql`. This creates the tables, signup trigger, seed products, and Row Level Security policies.
3. Copy `.env.example` to `.env` and set:
   - `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the Supabase project API settings. These are browser-visible values.
   - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` for the Node server. **Never use or expose the service-role key in browser code or commit it.**
   - `INITIAL_ADMIN_EMAIL` to the exact email address you will use for the first administrator.
   - `APP_URL` to `http://localhost:3000` for local work.
4. In Supabase Auth URL Configuration, set the local Site URL to `http://localhost:3000` and allow `http://localhost:3000/**`. For production, add the Render URL as the Site URL and allow `https://<your-render-host>/**` so signup confirmation, password recovery, and employee-invitation links can return to the app.
5. Configure email confirmation and a production SMTP provider in Supabase Auth before launch. The default email service is intended for testing, not production delivery.
6. Start the app and create an account using `INITIAL_ADMIN_EMAIL`. Confirm the address if email confirmation is enabled, then sign in. The server promotes only that exact address to administrator. Remove `INITIAL_ADMIN_EMAIL` from the environment after promotion; the role remains in the database, and this prevents a future account reusing that address from being auto-promoted. Use the **Invite an employee** panel on the Products page to grant employee access.

The database role is stored in `profiles` and assigned by trusted database/server code; a user cannot set their own role from signup metadata. API routes independently verify the Supabase token and employee role. RLS is also enabled on the tables.

The SQL migration seeds the three products. To retain local demo reviews, run `npm.cmd run db:import-local` once after applying the migration and configuring `.env`. The import script is safe to rerun: it upserts by the existing feedback IDs and synchronizes the database identity sequence.

---

## 5. Model Architecture & Training

The deep-learning model architecture specified in `ml/`:
- **Input:** Tokenized word sequence (vocab = 10,000, padded to maxlen = 50)
- **Embedding Layer:** 128 dimensions (1,280,000 parameters)
- **SimpleRNN Layer 1:** 128 hidden units (`return_sequences=True`, 32,896 parameters)
- **Dropout Layer 1:** 0.5 rate
- **SimpleRNN Layer 2:** 64 hidden units (12,352 parameters)
- **Dropout Layer 2:** 0.5 rate
- **Dense Head:** 6 units with Softmax activation (390 parameters)
- **Optimizer:** Adam (learning rate = 0.001)
- **Loss:** Sparse Categorical Crossentropy with balanced class weights

To retrain the model with Python:
```bash
python ml/train.py
```
This downloads `dair-ai/emotion`, trains with Early Stopping, and outputs `emotion_model.keras`, `vocab.json`, `labels.json`, and `metrics.json`.

---

## 6. Running the Application

### Local development

In PowerShell:
```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd ci
npm.cmd run dev
```
Edit `.env` with the Supabase values before starting. The full-stack server runs at `http://localhost:3000`.

### Deploy to Render

Create a **Web Service** connected to this repository. The repository root is the folder containing `package.json`, so leave Render's **Root Directory** blank:

| Setting | Value |
|---|---|
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Health check path | `/api/health` |

Add the Supabase variables from `.env.example` in Render's environment settings. Set `APP_URL` to the deployed HTTPS origin and `INITIAL_ADMIN_EMAIL` to the administrator email. Add the deployed origin to Supabase Auth's Site URL and redirect URL allow-list. Keep the Supabase service-role key only in Render's server environment.

### Production build locally
```powershell
npm.cmd run build
npm.cmd start
```

`npm start` serves the production build and API from the same Node service.

---

## 7. References

- **dair-ai/emotion:** [Hugging Face Datasets](https://huggingface.co/datasets/dair-ai/emotion) (Elvis Saravia et al.)
- **VADER Sentiment Analysis:** Hutto, C.J. & Gilbert, E.E. (2014). VADER: A Parsimonious Rule-based Model for Sentiment Analysis of Social Media Text.
- **TensorFlow / Keras Documentation:** [keras.io](https://keras.io)
- **FastAPI Framework:** [fastapi.tiangolo.com](https://fastapi.tiangolo.com)
- **Supabase PostgreSQL:** [supabase.com/docs](https://supabase.com/docs)
