export function navigateToExternal(url: string) {
  // Stripe Checkout cannot load inside an iframe (X-Frame-Options), so prefer opening a new tab/window.
  // This also avoids sandboxed iframe navigation restrictions in the Lovable preview.
  try {
    const opened = window.open(url, "_blank");
    if (opened) return;
  } catch {
    // ignore and fall back
  }

  // Fallback: attempt top-level navigation (may be blocked in sandboxed iframes)
  try {
    if (window.top && window.top !== window) {
      window.top.location.assign(url);
      return;
    }
  } catch {
    // ignore and fall back
  }

  // Last resort: navigate the current window (may fail in iframes but better than nothing)
  try {
    window.location.assign(url);
  } catch {
    // no-op
  }
}

