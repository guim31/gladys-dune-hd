// -----------------------------------------------------------------------------
// HTTP client of the Dune HD IP Control protocol: `GET /cgi-bin/do?cmd=...`
// on port 80 (11080 on the Google-certified ATV models, typed by the user as
// "address:11080"). No authentication: the protocol has none.
//
// Every command answers the player status after the command (parse.js), so a
// command refreshes the state for free.
// -----------------------------------------------------------------------------

import { parseParams, toStatus } from './parse.js';

/** NEC IR codes of the Dune HD remote (customer code 00 BF, bytes reversed). */
export const IR_CODES = {
  power_on: 'A05FBF00', // DISCRETE-POWER-ON
  power_off: 'A15EBF00', // DISCRETE-POWER-OFF
  power: 'BC43BF00',
  up: 'EA15BF00',
  down: 'E916BF00',
  left: 'E817BF00',
  right: 'E718BF00',
  enter: 'EB14BF00',
  return: 'FB04BF00',
  top_menu: 'AE51BF00',
  pop_up_menu: 'F807BF00',
  info: 'AF50BF00',
  play: 'B748BF00',
  pause: 'E11EBF00',
  stop: 'E619BF00',
  previous: 'B649BF00',
  next: 'E21DBF00',
  rewind: 'E31CBF00',
  forward: 'E41BBF00',
  volume_up: 'AD52BF00',
  volume_down: 'AC53BF00',
  mute: 'B946BF00',
  audio: 'BB44BF00',
  subtitle: 'AB54BF00',
  zoom: 'FD02BF00',
  setup: 'B14EBF00',
};

/** Playback speeds of `set_playback_state` (256 = 1x, 0 = paused). */
export const SPEED = { PLAY: 256, PAUSE: 0 };

/**
 * Why a command failed: `unreachable`, `http`, `invalid` or `failed` (the
 * player refused; `status` then holds the player status it answered).
 */
export class DuneError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'DuneError';
    this.code = code;
    Object.assign(this, details);
  }
}

/**
 * Accepts `192.0.2.10`, `192.0.2.10:11080`, `dune.lan`, `[2001:db8::1]:80`.
 *
 * @param {string} host The address typed by the user, scheme and path removed.
 * @returns {boolean} Whether it can be used in a URL.
 */
export function isValidHost(host) {
  if (typeof host !== 'string' || host === '' || host.length > 253) {
    return false;
  }
  try {
    const url = new URL(`http://${host}/`);
    return url.username === '' && url.pathname === '/' && url.search === '' && url.hash === '';
  } catch {
    return false;
  }
}

export class DuneClient {
  /**
   * @param {Object} options
   * @param {string} options.host Address, with its port when not 80.
   * @param {Function} [options.fetch] fetch implementation (tests).
   * @param {number} [options.timeout] Request timeout, ms.
   */
  constructor({ host, fetch = globalThis.fetch, timeout = 5000 }) {
    this.host = host;
    this.fetch = fetch;
    this.timeout = timeout;
  }

  /**
   * Runs one command.
   *
   * @param {string} cmd Command name.
   * @param {Record<string, string|number>} [params] Its parameters.
   * @returns {Promise<Object>} The player status after the command (toStatus).
   */
  async command(cmd, params = {}) {
    const query = new URLSearchParams({ cmd });
    for (const [key, value] of Object.entries(params)) {
      query.set(key, String(value));
    }
    // The player waits up to 20 s for a command to complete by default:
    // bounded below our own timeout, it answers "timeout" and keeps going.
    if (cmd !== 'status') {
      query.set('timeout', String(Math.max(1, Math.floor(this.timeout / 1000) - 1)));
    }
    let response;
    try {
      response = await this.fetch(`http://${this.host}/cgi-bin/do?${query}`, {
        signal: AbortSignal.timeout(this.timeout),
      });
    } catch (err) {
      throw new DuneError('unreachable', `No answer from ${this.host}: ${err.message}`);
    }
    const body = await response.text().catch(() => '');
    if (!response.ok) {
      throw new DuneError('http', `HTTP ${response.status} from ${this.host}`, {
        httpStatus: response.status,
      });
    }
    const raw = parseParams(body);
    if (!raw) {
      throw new DuneError('invalid', `${this.host} did not answer like a Dune HD player`);
    }
    if (raw.command_status === 'failed') {
      throw new DuneError(
        'failed',
        `${cmd} refused: ${raw.error_kind || 'error'}${raw.error_description ? ` (${raw.error_description})` : ''}`,
        { kind: raw.error_kind || null, status: toStatus(raw) },
      );
    }
    return toStatus(raw);
  }

  status() {
    return this.command('status');
  }

  irCode(code) {
    return this.command('ir_code', { ir_code: code });
  }

  setPlaybackState(params) {
    return this.command('set_playback_state', params);
  }

  /** `stop`, `prev` or `next` (protocol 5). */
  playbackAction(action) {
    return this.command('playback_action', { action });
  }

  standby() {
    return this.command('standby');
  }

  launchMediaUrl(url) {
    return this.command('launch_media_url', { media_url: url });
  }
}
