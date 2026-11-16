const LEGACY_FIRST_NAME_STORAGE_KEY = 'basal-instinct:first-name';
const FIRST_NAME_STORAGE_KEY = 'basal-instinct:first-name:v1';

function readStoredFirstName() {
  if (typeof window === 'undefined') return '';

  try {
    const storedName = window.localStorage.getItem(FIRST_NAME_STORAGE_KEY);
    if (storedName !== null) return storedName;

    const legacyName = window.localStorage.getItem(
      LEGACY_FIRST_NAME_STORAGE_KEY,
    );
    if (legacyName !== null) {
      try {
        window.localStorage.setItem(FIRST_NAME_STORAGE_KEY, legacyName);
        window.localStorage.removeItem(LEGACY_FIRST_NAME_STORAGE_KEY);
      } catch {
        // Keep using the readable legacy value if migration cannot be persisted.
      }
    }
    return legacyName || '';
  } catch {
    return '';
  }
}

export function getUserFirstName() {
  const storedName = readStoredFirstName();
  const configuredName = import.meta.env.VITE_USER_NAME;
  return (storedName || configuredName || '').trim();
}

// Saves the name from the connect form. The name is optional: a blank one
// clears any saved name, so the greeting and avatar fall back to the
// configured name or none.
export function setUserFirstName(name) {
  const firstName = String(name || '').trim();
  if (!firstName) {
    clearUserFirstName();
    return getUserFirstName();
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FIRST_NAME_STORAGE_KEY, firstName);
    } catch {
      // The in-memory name still works when browser storage is unavailable.
    }
  }
  return firstName;
}

export function clearUserFirstName() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(FIRST_NAME_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_FIRST_NAME_STORAGE_KEY);
  } catch {
    // Nothing to clear when browser storage is unavailable.
  }
}

export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}
