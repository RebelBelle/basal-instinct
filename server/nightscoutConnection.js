import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { publicError } from './apiErrors.js';

export const nightscoutSessionFile = (env) =>
  env.NIGHTSCOUT_SESSION_FILE ||
  path.resolve(process.cwd(), '.nightscout-session.local');

export const nightscoutStorageKey = (env) =>
  crypto
    .createHash('sha256')
    .update(`basal-instinct:nightscout:${env.BASAL_INSTINCT_SESSION_SECRET}`)
    .digest();

export async function readNightscoutConnection(env) {
  try {
    const envelope = JSON.parse(
      await readFile(nightscoutSessionFile(env), 'utf8'),
    );
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      nightscoutStorageKey(env),
      Buffer.from(envelope.iv, 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(envelope.tag, 'base64url'));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(envelope.data, 'base64url')),
      decipher.final(),
    ]);
    return JSON.parse(plaintext.toString('utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw publicError(
      'The stored Nightscout connection could not be opened. Remove the local session file and reconnect.',
      {},
      { cause: error },
    );
  }
}
