# FloodLens

FloodLens is a lightweight, accessible emergency flood-reporting and triage web application built with **React**, **Vite**, **JavaScript**, **CSS**, and the official **Google Gemini SDK (`@google/genai`)**.

It pairs structured Gemini multimodal extraction with a transparent, deterministic **rule-based urgency engine** while strictly separating:

1. **User-Reported Facts** (verbatim report text, optional voice transcript, optional scene photo, and user-supplied location)
2. **AI Assessment (Gemini)** (structured JSON extraction + AI confidence level)
3. **Independently Verified Facts** (explicitly marked `unverified` unless confirmed by external evidence — FloodLens never claims reports are verified or that emergency services have been contacted)

---

## Tech Stack & Constraints

- **Frontend:** React 19, Vite 6, JavaScript, CSS (no external UI or state libraries)
- **AI SDK:** Official `@google/genai` SDK running **strictly server-side**
- **Server:** Zero-framework built-in Node.js `node:http` (`server.js` + `server/httpHandler.js`) and Vite dev middleware (`vite.config.js`)
- **No Express.js, no backend frameworks, no databases**

---

## Features

- **Multimodal Emergency Intake:** Text report form with optional **image upload** (JPEG, PNG, WebP, GIF up to 4 MB) and **voice input** via the browser Web Speech API (`SpeechRecognition`).
- **Structured Gemini JSON Extraction:**
  - Incident type
  - Location (extracted **only if supplied** by the reporter or legible in an uploaded image — never inferred or fabricated)
  - People affected (estimate, vulnerable groups, summary)
  - Immediate dangers
  - Special assistance required
  - Resources required
  - Missing information
  - Recommended safety actions
  - Confidence level (`low`, `medium`, `high` + rationale)
  - Verification status (server-enforced `unverified`)
- **Rule-Based Urgency Assessment:** Deterministic scoring and keyword/indicator checks assigning **Critical (Red)**, **Elevated (Orange)**, or **Routine / Monitor (Green)** with a full list of triggered rules.
- **Sample Report Presets:** One-click **Load Sample Report** button and Critical / Elevated / Routine preset chips.
- **Accessible Responsive Dashboard:** Keyboard-friendly controls, skip link, live status announcements, loading skeletons, error alerts, urgency filtering, search, and collapsible raw JSON inspection.

---

## Security Architecture

- `GEMINI_API_KEY` is read **only on the server** via `process.env.GEMINI_API_KEY`.
- Frontend code never imports `@google/genai`, never reads `GEMINI_API_KEY`, and uses no `VITE_` secret environment variables.
- `.env` is excluded via `.gitignore` and `.dockerignore`.
- Server-side sanitization deterministically enforces:
  - `verificationStatus.status = "unverified"`
  - `emergencyServicesContacted = false`
  - Empty/unprovided locations remain `supplied: false, value: null`.

---

## Local Development Setup

### Prerequisites
- Node.js 22+
- A Gemini API key from [Google AI Studio](https://aistudio.google.com/)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and add your server-side Gemini API key:
```bash
cp .env.example .env
```

Edit `.env`:
```env
GEMINI_API_KEY=your_actual_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
PORT=8080
```

### 3. Run in development mode
```bash
npm run dev
```
Vite serves the React app and mounts `/api/health` and `/api/analyze` directly in its Node dev server middleware.

### 4. Run production build locally
```bash
npm run build
npm start
```
Then open `http://localhost:8080`.

---

## Google Cloud Run Deployment

FloodLens includes a production `Dockerfile`, `.dockerignore`, and `server.js` listening on `0.0.0.0:${PORT:-8080}`.

### Option A: Deploy directly from source with `gcloud run deploy`
```bash
gcloud run deploy floodlens \
  --source . \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest
```
*(Or pass `--set-env-vars GEMINI_API_KEY=...` for non-production testing; Secret Manager is recommended for production.)*

### Option B: Build and push container manually
```bash
docker build -t gcr.io/YOUR_PROJECT_ID/floodlens .
docker push gcr.io/YOUR_PROJECT_ID/floodlens

gcloud run deploy floodlens \
  --image gcr.io/YOUR_PROJECT_ID/floodlens \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest
```

---

## Project Structure

```text
floodlens/
├── Dockerfile                 # Multi-stage Node 22 Alpine container for Cloud Run
├── .dockerignore
├── .env.example               # Template for server-side GEMINI_API_KEY
├── .gitignore
├── index.html
├── package.json               # Strictly react, react-dom, @google/genai, vite
├── server.js                  # Pure node:http production server (static dist/ + /api/*)
├── vite.config.js             # Vite config + dev middleware mounting /api/*
├── shared/
│   └── urgencyEngine.js       # Deterministic rule-based urgency assessment
├── server/
│   ├── geminiAnalyzer.js      # Server-side @google/genai structured JSON integration
│   └── httpHandler.js         # Shared /api/health & /api/analyze request handler
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── styles.css
    ├── components/
    │   ├── DashboardSummary.jsx
    │   ├── Header.jsx
    │   ├── Icons.jsx
    │   ├── IncidentDetail.jsx
    │   ├── IncidentList.jsx
    │   └── ReportForm.jsx
    ├── data/
    │   └── sampleReports.js
    └── utils/
        ├── api.js
        └── fileHelpers.js
```
