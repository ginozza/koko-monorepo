export function getCSRFToken(): string {
  // In production with COOKIE_SECURE=true the API sets __Host-csrf_token.
  // In development it sets csrf_token. Match both.
  const match = document.cookie.match(/(?:^|;\s*)(?:__Host-)?csrf_token=([^;]*)/);
  return match ? match[1] : "";
}

export function csrfHeaders(): Record<string, string> {
  const token = getCSRFToken();
  return token ? { "X-CSRF-Token": token } : {};
}
