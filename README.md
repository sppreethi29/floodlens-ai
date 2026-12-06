# FloodLens

FloodLens is an accessible emergency flood-reporting and triage web application built using **React, Vite, JavaScript, CSS, and Node.js**.

It converts unstructured emergency reports into structured information using AI-powered analysis through the **Groq API**, combined with a transparent, deterministic rule-based urgency engine.

FloodLens separates three types of information:

1. **User-Reported Facts:** Original report text, optional voice transcript, uploaded scene photo, and user-provided location.
2. **AI Assessment:** Structured extraction of incident details, potential dangers, assistance requirements, and recommended safety actions.
3. **Independently Verified Facts:** Reports remain explicitly marked as unverified unless independently confirmed. FloodLens never claims to have contacted emergency services.

## Features

- **Multimodal emergency intake:** Text reports, optional image uploads, and browser-based voice input.
- **Structured AI analysis:** Extracts incident type, location, people affected, vulnerable groups, immediate dangers, resources required, missing information, and recommended safety actions.
- **Rule-based urgency assessment:** Deterministic scoring categorizes reports as Critical, Elevated, or Routine / Monitor.
- **Transparent assessment:** Displays triggered urgency rules and separates user-provided information from AI-generated analysis.
- **Sample reports:** Includes Critical, Elevated, and Routine examples.
- **Responsive dashboard:** Search, filtering, incident details, and raw JSON inspection.
- **Accessibility:** Keyboard-friendly controls, skip navigation, live announcements, and responsive layouts.

## Technology Stack

- Frontend: React 19, Vite 6, JavaScript, CSS
- AI integration: Groq API
- Backend: Node.js built-in `node:http`
- Deployment support: Docker
- No Express.js or database required.

## Security and Safety

- The Groq API key is stored server-side in an environment variable.
- API credentials are never included in frontend code.
- `.env` is excluded through `.gitignore` and `.dockerignore`.
- Location information is not fabricated when it has not been supplied.
- AI-generated assessments are not treated as independently verified facts.
- Emergency services are never represented as contacted by the application.
- Users should contact local emergency services directly during an actual emergency.

**Important:** FloodLens is an emergency-reporting and triage support prototype. It does not replace professional emergency response, rescue services, or independently verified information.

## Local Development Setup

### Prerequisites

- Node.js 22 or later
- npm
- A Groq API key from [Groq Console](https://console.groq.com/)

### 1. Clone the repository

```bash
git clone https://github.com/sppreethi29/floodlens-ai.git
cd floodlens-ai
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root using `.env.example` as a template.

Add your Groq API key:

```env
GROQ_API_KEY=your_actual_groq_api_key
PORT=8080
```

Never commit your `.env` file or share your API key publicly.

### 4. Start development server

```bash
npm run dev
```

The application uses the Vite development server with API middleware.

### 5. Production build

```bash
npm run build
npm start
```

The production server serves the built frontend and handles API requests.

## Project Structure

```text
floodlens-ai/
├── Dockerfile
├── .dockerignore
├── .env.example
├── .gitignore
├── package.json
├── server.js
├── vite.config.js
├── shared/
│   └── urgencyEngine.js
├── server/
│   ├── geminiAnalyzer.js
│   └── httpHandler.js
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── styles.css
    ├── components/
    ├── data/
    └── utils/
```

## Current AI Integration

FloodLens currently uses the Groq API for AI-powered report analysis, with a separate deterministic urgency engine.

The project was originally designed around Gemini integration, but the current working implementation uses Groq.

Gemini integration and Google Cloud Run deployment are not currently completed.

## Future Improvements

- Restore Gemini API integration when eligible access is available.
- Deploy the application to a cloud hosting platform.
- Integrate verified weather and flood-warning data.
- Improve location validation and emergency resource discovery.
- Add multilingual reporting support.