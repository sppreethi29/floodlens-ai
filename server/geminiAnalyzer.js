
import { GoogleGenAI } from '@google/genai';
import { assessUrgency } from '../shared/urgencyEngine.js';

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const SYSTEM_INSTRUCTION = `You are FloodLens Triage Assistant, an AI structured-intake analyzer for flood and severe-weather incident reports.

STRICT SAFETY AND ACCURACY RULES:
1. Extract ONLY facts grounded in the user's report text and optional uploaded image.
2. LOCATION RULE: Set location.supplied = true ONLY if the user explicitly states a location (address, intersection, landmark, neighborhood, city, coordinates) OR a street/building sign is clearly legible in the uploaded image. If no location is supplied, set location.supplied = false and location.value = "". Never guess or infer a location.
3. VERIFICATION RULE: User reports and uploaded photos are NOT independently verified. Always set verificationStatus.status = "unverified".
4. NO DISPATCH CLAIM: Never state or imply that emergency services or rescue teams have been contacted or dispatched. Remind users to contact local emergency services directly if anyone is in immediate danger. Never invent an emergency phone number. Only provide a country-specific emergency number when the country is explicitly known and the number is reliable.
5. EVIDENCE DISTINCTION: Distinguish observations from uploaded images versus information supplied in text. List important gaps in missingInformation. Never present AI interpretations as independently verified facts.
6. ELECTRICAL AND FLOOD SAFETY: If a downed or sparking power line, electrical hazard, or flooding near electrical equipment is reported, advise people to stay far away and keep others away. Never advise approaching or touching power lines, entering floodwater near electrical hazards, touching electrical equipment, or attempting to operate a breaker in a flooded area. Recommend contacting emergency services and the relevant utility provider from a safe location.
`;

function cleanStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value.map((v) => String(v || '').trim()).filter(Boolean);
}

function sanitizeAnalysis(rawParsed, hasImage) {
  const suppliedLocation = Boolean(rawParsed?.location?.supplied);
  const locationValue = suppliedLocation
    ? String(rawParsed?.location?.value || '').trim()
    : '';

  const location = {
    supplied: suppliedLocation && locationValue.length > 0,
    value: suppliedLocation && locationValue.length > 0
      ? locationValue
      : null
  };

  const missingInformation = cleanStringArray(
    rawParsed?.missingInformation
  );

  if (!location.supplied) {
    const alreadyMentionsLocation = missingInformation.some((item) =>
      /location|address|coordinates|where/i.test(item)
    );

    if (!alreadyMentionsLocation) {
      missingInformation.unshift(
        'Exact location / street address or GPS coordinates not supplied.'
      );
    }
  }

  const confidenceRating = ['low', 'medium', 'high'].includes(
    rawParsed?.confidenceLevel?.rating
  )
    ? rawParsed.confidenceLevel.rating
    : 'medium';

  return {
    incidentType: String(
      rawParsed?.incidentType || 'Unclassified Flood Incident'
    ).trim(),

    location,

    peopleAffected: {
      countEstimate: String(
        rawParsed?.peopleAffected?.countEstimate ||
        'Unknown / Not specified'
      ).trim(),

      vulnerableGroups: cleanStringArray(
        rawParsed?.peopleAffected?.vulnerableGroups
      ),

      summary: String(
        rawParsed?.peopleAffected?.summary ||
        'No details on affected individuals supplied.'
      ).trim()
    },

    immediateDangers: cleanStringArray(
      rawParsed?.immediateDangers
    ),

    specialAssistanceRequired: cleanStringArray(
      rawParsed?.specialAssistanceRequired
    ),

    resourcesRequired: cleanStringArray(
      rawParsed?.resourcesRequired
    ),

    missingInformation,

    recommendedSafetyActions: cleanStringArray(
      rawParsed?.recommendedSafetyActions
    ),

    confidenceLevel: {
      rating: confidenceRating,

      rationale: String(
        rawParsed?.confidenceLevel?.rationale ||
        'Assessment reflects clarity and completeness of the submitted report.'
      ).trim()
    },

    verificationStatus: {
      status: 'unverified',
      hasIndependentEvidence: false,
      emergencyServicesContacted: false,

      summary: hasImage
        ? 'Unverified user report with attached photo. No independent agency, sensor, or field verification has occurred, and emergency services have not been contacted.'
        : 'Unverified user report. No independent agency, sensor, or field verification has occurred, and emergency services have not been contacted.'
    }
  };
}

export async function analyzeEmergencyReport({
  reportText,
  image = null,
  inputMode = 'text'
}) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    const err = new Error(
      'Server configuration error: GEMINI_API_KEY is not set.'
    );
    err.statusCode = 503;
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  const trimmedText = String(reportText || '').trim();

  const hasImage = Boolean(image && image.data && image.mimeType);

  if (!trimmedText && !hasImage) {
    const err = new Error(
      'Please provide emergency report text (or voice transcript) or an image.'
    );
    err.statusCode = 400;
    err.code = 'EMPTY_REPORT';
    throw err;
  }

  const ai = new GoogleGenAI({ apiKey });

  const parts = [];

  const userPrompt = trimmedText
    ? `Analyze the following citizen/field emergency report (input mode: ${inputMode}):

"""
${trimmedText}
"""

Return only a valid JSON object with these fields:
{
  "incidentType": "string",
  "location": { "supplied": false, "value": "" },
  "peopleAffected": {
    "countEstimate": "string",
    "vulnerableGroups": [],
    "summary": "string"
  },
  "immediateDangers": [],
  "specialAssistanceRequired": [],
  "resourcesRequired": [],
  "missingInformation": [],
  "recommendedSafetyActions": [],
  "confidenceLevel": {
    "rating": "low|medium|high",
    "rationale": "string"
  },
  "verificationStatus": {
    "status": "unverified",
    "summary": "string"
  }
}

Use arrays of strings for list fields. Do not include Markdown fences.`
    : `Analyze the attached emergency image. Report a location only if clearly legible in the image, and list missing text details.

Return only a valid JSON object using the required schema.`;

  parts.push({ text: `${SYSTEM_INSTRUCTION}\n\n${userPrompt}` });

  if (hasImage) {
    parts.push({
      inlineData: {
        mimeType: image.mimeType,
        data: image.data
      }
    });
  }

  const response = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents: [{ role: 'user', parts }],
    config: {
      temperature: 0.1,
      responseMimeType: 'application/json'
    }
  });

  const rawText = response.text;

  if (!rawText) {
    const err = new Error('Gemini returned an empty response.');
    err.statusCode = 502;
    err.code = 'EMPTY_MODEL_RESPONSE';
    throw err;
  }

  let parsed;

  try {
    parsed = JSON.parse(rawText);
  } catch {
    const err = new Error('Failed to parse structured JSON from Gemini.');
    err.statusCode = 502;
    err.code = 'INVALID_MODEL_JSON';
    throw err;
  }

  const analysis = sanitizeAnalysis(parsed, hasImage);

  const urgency = assessUrgency({
    reportText: trimmedText,
    analysis
  });

  return {
    id: `inc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    model: DEFAULT_MODEL,
    inputMode,

    userReported: {
      text: trimmedText,
      hasImage,
      imageMimeType: hasImage ? image.mimeType : null,
      locationSupplied: analysis.location.supplied,
      locationText: analysis.location.value
    },

    analysis,
    urgency,

    independentlyVerified: {
      verified: false,
      emergencyServicesContacted: false,
      verifiedFacts: [],
      notice:
        'No independently verified facts exist for this report. FloodLens does NOT contact emergency services.'
    }
  };
}
