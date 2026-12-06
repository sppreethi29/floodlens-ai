
import { assessUrgency } from '../shared/urgencyEngine.js';

const DEFAULT_MODEL = process.env.GROQ_MODEL || 'qwen/qwen3.8-27b';

const SYSTEM_INSTRUCTION = `You are FloodLens Triage Assistant, an AI structured-intake analyzer for flood and severe-weather incident reports.

STRICT SAFETY AND ACCURACY RULES:
1. Extract ONLY facts grounded in the user's report text and optional uploaded image. Do not invent details.
2. LOCATION RULE: Set location.supplied = true ONLY if the user explicitly states a location (address, intersection, landmark, neighborhood, city, coordinates) OR a street/building sign is clearly legible in the uploaded image. If no location is supplied, set location.supplied = false and location.value = "". Never guess or infer a location.
3. VERIFICATION RULE: User reports and uploaded photos are NOT independently verified. Always set verificationStatus.status = "unverified".
4. NO DISPATCH CLAIM: Never state or imply that emergency services or rescue teams have been contacted or dispatched. Remind users to contact local emergency services directly if anyone is in immediate danger.
5. Distinguish observations from images versus text, and list key gaps in missingInformation.`;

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

    // Always enforce unverified status on the server.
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
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey || apiKey === 'your_groq_api_key_here') {
    const err = new Error(
      'Server configuration error: GROQ_API_KEY is not set in the server environment.'
    );

    err.statusCode = 503;
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  const trimmedText = String(reportText || '').trim();

  const hasImage = Boolean(
    image && image.data && image.mimeType
  );

  if (!trimmedText && !hasImage) {
    const err = new Error(
      'Please provide emergency report text (or voice transcript) or an image.'
    );

    err.statusCode = 400;
    err.code = 'EMPTY_REPORT';
    throw err;
  }

  const model = process.env.GROQ_MODEL || DEFAULT_MODEL;

  const userPrompt = trimmedText
    ? `Analyze the following citizen/field emergency report (input mode: ${inputMode}):

"""
${trimmedText}
"""`
    : 'Analyze the attached emergency image. Report a location only if clearly legible in the image, and list missing text details.';

  const userContent = [
    {
      type: 'text',
      text: userPrompt
    }
  ];

  if (hasImage) {
    userContent.push({
      type: 'image_url',
      image_url: {
        url: `data:${image.mimeType};base64,${image.data}`
      }
    });
  }

  const response = await fetch(
    'https://api.groq.com/openai/v1/chat/completions',
    {
      method: 'POST',

      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },

      body: JSON.stringify({
        model,

        messages: [
          {
            role: 'system',
            content: `${SYSTEM_INSTRUCTION}

Return ONLY one valid JSON object with exactly these fields:

{
  "incidentType": "string",
  "location": {
    "supplied": false,
    "value": ""
  },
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

Use arrays of strings for all list fields.
Do not include Markdown fences or extra commentary.`
          },

          {
            role: 'user',
            content: userContent
          }
        ],

        temperature: 0.1,
        max_completion_tokens: 1800,

        response_format: {
          type: 'json_object'
        }
      })
    }
  );

  const responseBody = await response.json().catch(() => ({}));

  if (!response.ok) {
    const providerMessage =
      responseBody?.error?.message ||
      `Groq request failed with HTTP ${response.status}.`;

    const err = new Error(
      `Groq API error: ${providerMessage}`
    );

    err.statusCode = response.status;
    err.code = responseBody?.error?.code || 'GROQ_API_ERROR';

    throw err;
  }

  const rawText =
    responseBody?.choices?.[0]?.message?.content;

  if (!rawText) {
    const err = new Error(
      'Groq returned an empty response. Please try again.'
    );

    err.statusCode = 502;
    err.code = 'EMPTY_MODEL_RESPONSE';

    throw err;
  }

  let parsed;

  try {
    parsed = JSON.parse(rawText);
  } catch {
    const err = new Error(
      'Failed to parse structured JSON from Groq response.'
    );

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

    model,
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
