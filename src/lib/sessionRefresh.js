/**
 * Coalesces expiring-session refreshes within one browser tab.
 *
 * Supabase rotates refresh tokens. Reusing one refresh token concurrently can
 * invalidate a session, so callers sharing a token await the same request.
 */
export function createSessionRefresher({ refreshToken, now = Date.now } = {}) {
  if (typeof refreshToken !== "function") {
    throw new TypeError("A refreshToken function is required.");
  }
  if (typeof now !== "function") {
    throw new TypeError("A now function is required.");
  }

  const pending = new Map();

  return function refreshSession(current) {
    if (!current?.expires_at || current.expires_at > Math.floor(now() / 1000) + 60) {
      return Promise.resolve(current);
    }

    const token = current.refresh_token;
    if (pending.has(token)) return pending.get(token);

    const request = Promise.resolve()
      .then(() => refreshToken(token))
      .then((refreshed) => ({
        ...refreshed,
        expires_at: Math.floor(now() / 1000) + (refreshed.expires_in ?? 3600),
      }))
      .finally(() => {
        if (pending.get(token) === request) pending.delete(token);
      });

    pending.set(token, request);
    return request;
  };
}
