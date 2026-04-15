const API_URL = (import.meta.env.VITE_API_URL?.trim() || "http://localhost:8080").replace("://localhost:", `://${window.location.hostname}:`).replace("://127.0.0.1:", `://${window.location.hostname}:`);

type ClientErrorPayload = {
  message: string;
  source: string;
  route: string;
  stack?: string;
  componentStack?: string;
  userAgent?: string;
  href?: string;
  timestamp: string;
};

let telemetryConfigured = false;
const recentFingerprints = new Set<string>();

const trim = (value: string, maxLen: number) => value.trim().slice(0, maxLen);

const buildFingerprint = (payload: ClientErrorPayload) => {
  return [payload.source, payload.route, payload.message].join("|").toLowerCase();
};

const shouldIgnoreError = (message: string, stack?: string) => {
  const combined = `${message} ${stack ?? ""}`.toLowerCase();
  return combined.includes("telemetry/client-errors");
};

export const reportClientError = async (input: {
  message: string;
  source: string;
  route?: string;
  stack?: string;
  componentStack?: string;
  href?: string;
}) => {
  const message = trim(input.message || "", 2000);
  if (!message || shouldIgnoreError(message, input.stack)) {
    return;
  }

  const route = trim(input.route || window.location.pathname || "unknown", 120) || "unknown";
  const source = trim(input.source || "web", 40) || "web";
  const payload: ClientErrorPayload = {
    message,
    source,
    route,
    stack: input.stack ? trim(input.stack, 20000) : undefined,
    componentStack: input.componentStack ? trim(input.componentStack, 8000) : undefined,
    userAgent: trim(window.navigator.userAgent || "", 240),
    href: trim(input.href || window.location.href || "", 240),
    timestamp: new Date().toISOString(),
  };

  const fingerprint = buildFingerprint(payload);
  if (recentFingerprints.has(fingerprint)) {
    return;
  }
  recentFingerprints.add(fingerprint);
  if (recentFingerprints.size > 120) {
    recentFingerprints.clear();
  }

  try {
    await fetch(`${API_URL}/telemetry/client-errors`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      keepalive: true,
    });
  } catch {
    // No-op: telemetry must never break app flow.
  }
};

const errorToMessage = (value: unknown) => {
  if (typeof value === "string") {
    return value;
  }
  if (value instanceof Error) {
    return value.message;
  }
  return "Unhandled client error";
};

const errorToStack = (value: unknown) => {
  if (value instanceof Error) {
    return value.stack;
  }
  return undefined;
};

export const setupGlobalClientErrorTelemetry = () => {
  if (telemetryConfigured) {
    return;
  }
  telemetryConfigured = true;

  window.addEventListener("error", (event) => {
    const message = trim(errorToMessage(event.error || event.message), 2000);
    if (!message) {
      return;
    }

    void reportClientError({
      source: "window_error",
      message,
      stack: event.error instanceof Error ? event.error.stack : undefined,
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    const message = trim(errorToMessage(event.reason), 2000);
    if (!message) {
      return;
    }

    void reportClientError({
      source: "unhandled_rejection",
      message,
      stack: errorToStack(event.reason),
    });
  });
};
