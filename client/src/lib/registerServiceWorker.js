/**
 * Registers only the production app-shell worker. API responses, reports, routes,
 * authentication and map tiles are deliberately network-only in sw.js.
 */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((error) => {
      console.warn('[FloodRoute] Service worker registration failed:', error);
    });
  }, { once: true });
}
