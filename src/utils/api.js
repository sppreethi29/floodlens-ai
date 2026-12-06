/**
 * Client-side API helpers communicating strictly with FloodLens's own
 * server-side endpoints (/api/health, /api/analyze).
 * No Gemini API key is ever stored or used in the browser.
 */

export async function checkServerHealth(signal) {
  const response = await fetch('/api/health', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal
  });

  if (!response.ok) {
    throw new Error(`Health check failed (${response.status})`);
  }

  return response.json();
}

export async function submitEmergencyReport({ reportText, image, inputMode }, signal) {
  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({
      reportText,
      image: image ? { mimeType: image.mimeType, data: image.data } : null,
      inputMode
    }),
    signal
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      data?.error || `Analysis request failed with status ${response.status}.`;
    const err = new Error(message);
    err.code = data?.code || 'REQUEST_FAILED';
    err.status = response.status;
    throw err;
  }

  return data;
}
