// -----------------------------------------------------------------------------
// Integration configuration (manifest `config_schema`): up to three players,
// one address each, and the language of the texts the container produces.
// -----------------------------------------------------------------------------

import { isValidHost } from './dune/client.js';

export const LANGUAGES = ['en', 'fr', 'de', 'es'];

/** Number of player slots (`host_1` … `host_3`). Slots are the device ids: forever. */
export const SLOTS = [1, 2, 3];

// Defaults: they MUST match the `default` values of the manifest
// (test/manifest.test.js checks it).
export const DEFAULT_CONFIG = {
  host_1: '',
  host_2: '',
  host_3: '',
  language: 'fr',
};

/**
 * Cleans an address typed by the user: `http://192.0.2.10:80/` → `192.0.2.10`.
 *
 * @param {unknown} raw The field value.
 * @returns {{ host: string|null, invalid: boolean }} The host (null when empty).
 */
export function parseHost(raw) {
  const text = String(raw ?? '').trim();
  if (text === '') {
    return { host: null, invalid: false };
  }
  const host = text
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/:80$/, '')
    .toLowerCase();
  return isValidHost(host) ? { host, invalid: false } : { host: null, invalid: true };
}

/**
 * @param {Record<string, unknown>} [raw] The config returned by the SDK.
 * @returns {{ players: Array<{ slot: number, host: string }>, invalid: number[], language: string }}
 */
export function normalizeConfig(raw = {}) {
  const players = [];
  const invalid = [];
  for (const slot of SLOTS) {
    const { host, invalid: bad } = parseHost(raw?.[`host_${slot}`]);
    if (bad) {
      invalid.push(slot);
    } else if (host && !players.some((player) => player.host === host)) {
      // The same player typed twice would be two devices: the first slot wins.
      players.push({ slot, host });
    }
  }
  const language = LANGUAGES.includes(raw?.language) ? raw.language : DEFAULT_CONFIG.language;
  return { players, invalid, language };
}
