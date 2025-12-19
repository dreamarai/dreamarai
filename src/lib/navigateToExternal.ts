export function navigateToExternal(url: string) {
  // In the editor, the app runs inside an iframe; navigating the top window is more reliable.
  try {
    if (window.top && window.top !== window) {
      window.top.location.assign(url);
      return;
    }
  } catch {
    // ignore cross-origin / sandbox issues and fall back
  }

  try {
    window.location.assign(url);
  } catch {
    // Last resort
    window.open(url, "_blank", "noopener,noreferrer");
  }
}
