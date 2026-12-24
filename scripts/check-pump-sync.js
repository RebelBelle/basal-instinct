import { reportPumpSync } from '../server/pumpSyncCheck.js';

try {
  process.loadEnvFile('.env.local');
} catch {
  // No local settings, such as on GitHub: nothing to check.
}

if (process.env.ENABLE_NIGHTSCOUT === 'true')
  // stdout, so Claude Code's session-start hook passes on warnings too
  await reportPumpSync(process.env, { info: console.log, warn: console.log });
