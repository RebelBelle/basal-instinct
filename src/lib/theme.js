// Light or dark theme. The choice lives on <html data-theme>, where CSS turns
// it into color-scheme so every light-dark() token picks the matching side.
// index.html applies the stored choice before the first paint; keep its
// storage key in step with THEME_STORAGE_KEY.

export const THEME_STORAGE_KEY = 'basal-instinct:theme:v1';
export const THEMES = Object.freeze(['light', 'dark']);

const DARK_QUERY = '(prefers-color-scheme: dark)';

export function readStoredTheme() {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return THEMES.includes(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function storeTheme(theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Without storage the choice still holds until the page reloads.
  }
}

export function systemTheme() {
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

// Calls back with the device theme whenever it changes; returns a cleanup.
export function watchSystemTheme(onChange) {
  const query = window.matchMedia(DARK_QUERY);
  const handleChange = () => onChange(query.matches ? 'dark' : 'light');
  query.addEventListener('change', handleChange);
  return () => query.removeEventListener('change', handleChange);
}

// Tints the phone browser's bar to the header's own background, so it follows
// whatever the tokens say instead of a second copy of the color here.
function syncBrowserBar() {
  const meta = document.querySelector('meta[name="theme-color"]');
  const header = document.querySelector('.topbar');
  if (!meta || !header) return;

  const canvas = document.createElement('canvas').getContext('2d');
  canvas.fillStyle = getComputedStyle(header).backgroundColor;
  canvas.fillRect(0, 0, 1, 1);
  const [red, green, blue] = canvas.getImageData(0, 0, 1, 1).data;
  meta.content = `rgb(${red} ${green} ${blue})`;
}

// Calls back when the page's theme changes; returns a cleanup.
export function watchAppliedTheme(onChange) {
  const root = document.documentElement;
  const observer = new MutationObserver(() => onChange(root.dataset.theme));
  observer.observe(root, { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  syncBrowserBar();
}
