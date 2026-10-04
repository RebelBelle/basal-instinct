import { getNightscoutProfile } from './nightscoutApi';

/**
 * Resolves the active DIA (hours) from the most recent Nightscout profile doc.
 * Falls back to `fallbackHours` if the profile is missing or malformed.
 */

export async function getDIA(fallbackHours) {
  try {
    const records = await getNightscoutProfile();
    const current = records[0];
    const activeStore = current?.store?.[current?.defaultProfile];
    const dia = Number(activeStore?.dia);
    return Number.isFinite(dia) && dia > 0 ? dia : fallbackHours;
  } catch {
    return fallbackHours;
  }
}
