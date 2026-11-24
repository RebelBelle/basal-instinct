// Page paths. The dashboard gets its own path so the signed-in and signed-out
// views can be told apart, linked to, and checked separately.
export const ROUTES = Object.freeze({
  home: '/',
  dashboard: '/dashboard',
  designSystem: '/design-system',
  medicalDisclaimer: '/medical-disclaimer',
  settings: '/settings',
});

export function currentPath() {
  return window.location.pathname.replace(/(.)\/$/, '$1');
}

// Shows the path for the current view without adding a history entry, since
// the app keeps its own view state and doesn't respond to Back.
export function showPath(path) {
  if (currentPath() === path) return;
  window.history.replaceState(
    window.history.state,
    '',
    path + window.location.search + window.location.hash,
  );
}
