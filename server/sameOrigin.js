// Blocks other sites from posting to the API. Browsers send Origin on every
// cross-site POST; requests without it come from non-browser clients, which
// can't ride on the user's cookies.
export function isCrossSite(request) {
  const origin = request.headers.origin;
  if (!origin) return false;
  try {
    return new URL(origin).host !== request.headers.host;
  } catch {
    return true;
  }
}

// A JSON content type forces a CORS preflight, which this server never
// approves, so a plain HTML form can't send connection details.
export function isJsonRequest(request) {
  return (request.headers['content-type'] || '')
    .toLowerCase()
    .startsWith('application/json');
}
