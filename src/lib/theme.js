/** @typedef {'system' | 'light' | 'dark'} ThemePreference */

const STORAGE_KEY = 'openweb-theme-preference';

/** @returns {'light' | 'dark'} */
function getSystemTheme() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** @param {'light' | 'dark'} resolved */
function applyResolvedTheme(resolved) {
  document.documentElement.classList.toggle('dark', resolved === 'dark');
}

/** @returns {ThemePreference} */
export function getThemePreference() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  return 'system';
}

/** @param {ThemePreference} preference */
export function applyThemePreference(preference) {
  localStorage.setItem(STORAGE_KEY, preference);
  const resolved = preference === 'system' ? getSystemTheme() : preference;
  applyResolvedTheme(resolved);
}

/** @returns {ThemePreference} */
export function initTheme() {
  const preference = getThemePreference();
  const resolved = preference === 'system' ? getSystemTheme() : preference;
  applyResolvedTheme(resolved);
  return preference;
}

/**
 * @param {() => void} onChange
 * @returns {() => void}
 */
export function watchSystemTheme(onChange) {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const handler = () => {
    if (getThemePreference() === 'system') {
      applyResolvedTheme(getSystemTheme());
      onChange();
    }
  };

  media.addEventListener('change', handler);
  return () => media.removeEventListener('change', handler);
}
