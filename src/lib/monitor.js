// Error alerts (Sentry). VITE_SENTRY_DSN set na ho to ye kuch nahi karta — app pehle jaisa chalta hai.
// Koi personal data (email/IP) nahi bhejta; sirf error ka message aur kaunsi screen par hua.
let S = null;
export function initMonitor() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return;
  import("@sentry/browser").then((mod) => {
    mod.init({
      dsn,
      environment: window.location.hostname,
      sendDefaultPii: false,
      tracesSampleRate: 0,
      denyUrls: [/extensions\//i, /^chrome-extension:\/\//i, /^moz-extension:\/\//i],
      ignoreErrors: ["ResizeObserver loop limit exceeded", "ResizeObserver loop completed with undelivered notifications", "Non-Error promise rejection captured"],
    });
    S = mod;
  }).catch(() => {});
}
export function reportError(err, info) {
  try { if (S) S.captureException(err, { extra: { info } }); } catch { /* ignore */ }
}
