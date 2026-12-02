// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`, Gladys 5.1+) and the manifest
// action of the Configuration screen (`actions`).
//
// The triggers (`playback_started`, `playback_stopped`) are fired by the hub
// from the status it reads, whatever started the playback: a `play_media`
// action is followed by `playback_started` like a play from the remote.
// -----------------------------------------------------------------------------

import { IR_CODES } from './dune/client.js';
import { ActionFailure, DONE, ERRORS, fill } from './texts.js';

/** Keys of the `send_key` scene action: the IR codes of the remote, minus the power toggle. */
export const SCENE_KEYS = Object.keys(IR_CODES).filter((key) => key !== 'power');

/** Media URL schemes the player understands (launch_media_url). */
const MEDIA_URL = /^[a-z][a-z0-9+_.-]*:\/\/.+$/i;

export const SCENE_ACTIONS = {
  async play_media(hub, fields) {
    const player = hub.playerOf(fields.device);
    const url = typeof fields.url === 'string' ? fields.url.trim() : '';
    if (!MEDIA_URL.test(url)) {
      throw new ActionFailure(ERRORS.missing_url);
    }
    hub.logAction(player, 'scene play_media');
    await hub.launch(player, url);
  },

  async send_key(hub, fields) {
    const player = hub.playerOf(fields.device);
    const code = SCENE_KEYS.includes(fields.key) ? IR_CODES[fields.key] : null;
    if (!code) {
      throw new ActionFailure(ERRORS.unknown_key);
    }
    hub.logAction(player, `scene send_key ${fields.key}`);
    await hub.run(player, (client) => client.irCode(code));
    if (fields.key === 'power_on') {
      hub.followUp(player);
    }
  },
};

/** Manifest actions (the buttons of the Configuration screen). */
export const ACTIONS = {
  async test_connection(hub) {
    const players = [...hub.players.values()];
    if (players.length === 0) {
      throw new ActionFailure(ERRORS.no_player);
    }
    const answered = [];
    const failed = [];
    for (const player of players) {
      const label = `${hub.nameOf(player)} (${player.host})`;
      try {
        const status = await player.client.status();
        const model = [status.productName, status.firmware].filter(Boolean).join(', ');
        answered.push(model ? `${label} — ${model}` : label);
        await hub.apply(player, status);
      } catch {
        failed.push(label);
        await hub.apply(player, null);
      }
    }
    if (answered.length === 0) {
      throw new ActionFailure(fill(ERRORS.none_answered, { details: failed.join(', ') }));
    }
    return failed.length === 0
      ? fill(DONE.tested, { details: answered.join(', ') })
      : fill(DONE.some_failed, { details: answered.join(', '), failed: failed.join(', ') });
  },
};
