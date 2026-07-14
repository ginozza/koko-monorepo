export function getCSRFToken(): string {
  const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]*)/);
  return match ? match[1] : "";
}

export function csrfHeaders(): Record<string, string> {
  const token = getCSRFToken();
  return token ? { "X-CSRF-Token": token } : {};
}
