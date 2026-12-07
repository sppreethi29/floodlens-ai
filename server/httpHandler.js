import { analyzeEmergencyReport } from './geminiAnalyzer.js';

const MAX_BODY_BYTES = 8 * 1024 * 1024; // 8 MB ceiling for base64 image + text
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif'
]);

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        const err = new Error('Request payload exceeds the 8 MB upload limit.');
        err.statusCode = 413;
        err.code = 'PAYLOAD_TOO_LARGE';
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        const parsed = raw ? JSON.parse(raw) : {};
        resolve(parsed);
      } catch {
        const err = new Error('Invalid JSON request body.');
        err.statusCode = 400;
        err.code = 'INVALID_JSON';
        reject(err);
      }
    });

    req.on('error', () => {
      const err = new Error('Failed to read request body.');
      err.statusCode = 400;
      err.code = 'REQUEST_READ_ERROR';
      reject(err);
    });
  });
}

function validateImagePayload(image) {
  if (!image) return null;
  if (typeof image !== 'object' || typeof image.mimeType !== 'string' || typeof image.data !== 'string') {
    const err = new Error('Invalid image attachment format.');
    err.statusCode = 400;
    err.code = 'INVALID_IMAGE';
    throw err;
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.has(image.mimeType)) {
    const err = new Error('Unsupported image format. Please upload JPEG, PNG, WebP, or GIF.');
    err.statusCode = 400;
    err.code = 'UNSUPPORTED_IMAGE_TYPE';
    throw err;
  }

  // Strip optional data URL prefix if sent defensively
  const cleanBase64 = image.data.replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleanBase64) {
    const err = new Error('Uploaded image contains no data.');
    err.statusCode = 400;
    err.code = 'EMPTY_IMAGE';
    throw err;
  }

  return {
    mimeType: image.mimeType,
    data: cleanBase64
  };
}

/**
 * Shared API request handler used by both Vite dev middleware and the production Node HTTP server.
 * Returns true if the request matched an /api/* route, false otherwise.
 */
export async function handleApiRequest(req, res) {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/api/health' && req.method === 'GET') {
    const key = process.env.GEMINI_API_KEY;
    const geminiConfigured = Boolean(key && key !== 'your_gemini_api_key_here');
    sendJson(res, 200, {
      ok: true,
      service: 'floodlens',
      geminiConfigured
    });
    return true;
  }

  if (urlPath === '/api/analyze') {
    if (req.method !== 'POST') {
      sendJson(res, 405, {
        error: 'Method not allowed. Use POST /api/analyze.',
        code: 'METHOD_NOT_ALLOWED'
      });
      return true;
    }

    try {
      const body = await readJsonBody(req);
      const reportText = typeof body.reportText === 'string' ? body.reportText : '';
      const inputMode = ['text', 'voice', 'image', 'multimodal'].includes(body.inputMode)
        ? body.inputMode
        : 'text';
      const image = validateImagePayload(body.image);

      if (reportText.length > 10000) {
        sendJson(res, 400, {
          error: 'Report text is too long (maximum 10,000 characters).',
          code: 'TEXT_TOO_LONG'
        });
        return true;
      }

      const result = await analyzeEmergencyReport({ reportText, image, inputMode });
      sendJson(res, 200, result);
    } catch (err) {
      const statusCode = Number.isInteger(err?.statusCode) ? err.statusCode : 500;
      const code = err?.code || 'ANALYSIS_FAILED';
      const message =
        statusCode < 500
          ? err.message
          : err?.code === 'MISSING_API_KEY'
            ? err.message
            : 'Unable to analyze report with Gemini right now. Please verify server configuration and try again.';

      if (statusCode >= 500) {
  console.error('[FloodLens API Error]', {
    code,
    statusCode,
    message: err?.message || 'Unknown error',
    details: err?.status || err?.statusText || null
  });
}

      sendJson(res, statusCode, { error: message, code });
    }
    return true;
  }

  if (urlPath.startsWith('/api/')) {
    sendJson(res, 404, { error: 'API endpoint not found.', code: 'NOT_FOUND' });
    return true;
  }

  return false;
}
