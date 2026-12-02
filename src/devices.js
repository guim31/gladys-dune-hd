// -----------------------------------------------------------------------------
// A Dune HD player → one Gladys device, and its status → feature states.
//
// The device is keyed by its configuration slot (1 to 3): the protocol gives
// a serial number only from protocol 5, and the device must exist while the
// player is off. Feature keys are forever.
//
// Gladys 5.3 music player (capabilities/music.md): the now-playing features
// carry the SDK's `${device}:${type}` ids and are published by
// publishNowPlaying (nowPlayingOf). The power switch and the screen text by
// publishChangedStates (otherStates). The remote keys are push buttons:
// `television/*` (the front draws them as buttons) and the music transport
// keys.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CAT,
  DEVICE_FEATURE_TYPES as TYPE,
  DEVICE_FEATURE_UNITS as UNIT,
  MUSIC_PLAYBACK_STATE,
} from '@gladysassistant/integration-sdk';
import { IR_CODES } from './dune/client.js';
import { fileTitle } from './dune/parse.js';
import { MODE_LABELS, NAMES, pick } from './texts.js';

export const DEVICE_TYPE = 'dune-hd';
export const PARAM_HOST = 'DUNE_HD_HOST';

/** Upper bound of duration and position, in seconds (display bound only). */
export const MAX_SECONDS = 86_400;
const MAX_TEXT = 200;

/**
 * The push buttons: feature key → Gladys type and the IR code it sends.
 * `action`: a protocol 5 `playback_action` preferred to the IR code (it works
 * even when a menu is shown over the playback).
 */
export const BUTTONS = {
  play: { category: CAT.MUSIC, type: TYPE.MUSIC.PLAY },
  pause: { category: CAT.MUSIC, type: TYPE.MUSIC.PAUSE },
  stop: { category: CAT.TELEVISION, type: TYPE.TELEVISION.STOP, ir: IR_CODES.stop, action: 'stop' },
  previous: {
    category: CAT.MUSIC,
    type: TYPE.MUSIC.PREVIOUS,
    ir: IR_CODES.previous,
    action: 'prev',
  },
  next: { category: CAT.MUSIC, type: TYPE.MUSIC.NEXT, ir: IR_CODES.next, action: 'next' },
  rewind: { category: CAT.TELEVISION, type: TYPE.TELEVISION.REWIND, ir: IR_CODES.rewind },
  forward: { category: CAT.TELEVISION, type: TYPE.TELEVISION.FORWARD, ir: IR_CODES.forward },
  up: { category: CAT.TELEVISION, type: TYPE.TELEVISION.UP, ir: IR_CODES.up },
  down: { category: CAT.TELEVISION, type: TYPE.TELEVISION.DOWN, ir: IR_CODES.down },
  left: { category: CAT.TELEVISION, type: TYPE.TELEVISION.LEFT, ir: IR_CODES.left },
  right: { category: CAT.TELEVISION, type: TYPE.TELEVISION.RIGHT, ir: IR_CODES.right },
  enter: { category: CAT.TELEVISION, type: TYPE.TELEVISION.ENTER, ir: IR_CODES.enter },
  return: { category: CAT.TELEVISION, type: TYPE.TELEVISION.RETURN, ir: IR_CODES.return },
  menu: { category: CAT.TELEVISION, type: TYPE.TELEVISION.MENU, ir: IR_CODES.top_menu },
  tools: { category: CAT.TELEVISION, type: TYPE.TELEVISION.TOOLS, ir: IR_CODES.pop_up_menu },
  info: { category: CAT.TELEVISION, type: TYPE.TELEVISION.INFO, ir: IR_CODES.info },
};

export function deviceIds(gladys, slot) {
  return gladys.externalIds(DEVICE_TYPE, String(slot));
}

/** `ext:…:dune-hd:2` (or one of its features) → 2, null when not one of ours. */
export function slotOf(gladys, externalId) {
  const prefix = gladys.externalId(`${DEVICE_TYPE}:`);
  if (typeof externalId !== 'string' || !externalId.startsWith(prefix)) {
    return null;
  }
  const slot = Number(externalId.slice(prefix.length).split(':')[0]);
  return Number.isInteger(slot) ? slot : null;
}

/** `ext:…:dune-hd:1:volume` → `volume`. */
export function featureKeyOf(externalId) {
  return typeof externalId === 'string' ? externalId.split(':').at(-1) : '';
}

/** "Pro 4K" → "Dune HD Pro 4K", "Dune HD Max" stays as is. */
export function modelName(productName) {
  return (/dune/i.test(productName) ? productName : `Dune HD ${productName}`).slice(0, 60);
}

/** The name proposed at discovery: the model when known ("Dune HD Pro 4K"). */
export function defaultName(slot, productName) {
  if (productName) {
    const name = modelName(productName);
    return slot === 1 ? name.slice(0, 60) : `${name.slice(0, 56)} (${slot})`;
  }
  return slot === 1 ? 'Dune HD' : `Dune HD ${slot}`;
}

/**
 * @param {Object} gladys SDK instance.
 * @param {{ slot: number, host: string, status?: Object|null }} player
 * @param {string} language Language of the feature names.
 * @returns {Object} The Gladys device.
 */
export function buildDevice(gladys, { slot, host, status, productName }, language) {
  const names = pick(NAMES, language);
  const ids = deviceIds(gladys, slot);
  const feature = (key, fields) => ({
    name: names[key],
    external_id: ids.feature(key),
    selector: ids.feature(key),
    read_only: true,
    has_feedback: false,
    keep_history: false,
    min: 0,
    max: 0,
    ...fields,
  });
  const music = (type, fields = {}) => feature(type, { category: CAT.MUSIC, type, ...fields });
  const control = (type, max, fields = {}) =>
    music(type, { max, read_only: false, has_feedback: true, ...fields });

  const features = [
    feature('power', {
      category: CAT.TELEVISION,
      type: TYPE.TELEVISION.BINARY,
      max: 1,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    }),
    feature('mode', { category: CAT.TEXT, type: TYPE.TEXT.TEXT }),
    control(TYPE.MUSIC.PLAYBACK_STATE, MUSIC_PLAYBACK_STATE.IDLE),
    control(TYPE.MUSIC.VOLUME, 100, { unit: UNIT.PERCENT }),
    control(TYPE.MUSIC.MUTE, 1),
    music(TYPE.MUSIC.TITLE),
    music(TYPE.MUSIC.ARTIST),
    music(TYPE.MUSIC.ARTWORK),
    music(TYPE.MUSIC.DURATION, { unit: UNIT.SECONDS, max: MAX_SECONDS }),
    control(TYPE.MUSIC.POSITION, MAX_SECONDS, { unit: UNIT.SECONDS }),
  ];
  for (const [key, { category, type }] of Object.entries(BUTTONS)) {
    features.push(feature(key, { category, type, max: 1, read_only: false }));
  }

  return {
    name: defaultName(slot, status?.productName ?? productName),
    external_id: ids.device,
    selector: ids.device,
    model:
      (status?.productName ?? productName)
        ? modelName(status?.productName ?? productName)
        : 'Dune HD',
    should_poll: false,
    features,
    params: [{ name: PARAM_HOST, value: host }],
  };
}

/**
 * The URL of the poster of what plays, or null. `playback_picture` is either
 * a URL or a path on the player, served by its `get_file` command.
 */
export function artworkUrl(host, picture) {
  if (!picture) {
    return null;
  }
  if (/^https?:\/\//i.test(picture)) {
    return picture;
  }
  if (picture.startsWith('/')) {
    return `http://${host}/cgi-bin/do?${new URLSearchParams({ cmd: 'get_file', path: picture })}`;
  }
  return null;
}

/** The music playback state of a status (null status: the player does not answer). */
export function playbackStateOf(status) {
  if (!status?.loaded) {
    return MUSIC_PLAYBACK_STATE.IDLE;
  }
  if (status.buffering) {
    return MUSIC_PLAYBACK_STATE.BUFFERING;
  }
  return status.speed === 0 ? MUSIC_PLAYBACK_STATE.PAUSED : MUSIC_PLAYBACK_STATE.PLAYING;
}

/** The title shown: the caption, else the file name, else nothing. */
export function titleOf(status) {
  if (!status?.loaded) {
    return '';
  }
  return (status.caption || fileTitle(status.url)).slice(0, MAX_TEXT);
}

/**
 * The publishNowPlaying snapshot of a status. Nothing loaded (menu, standby,
 * off): IDLE and the texts cleared explicitly (an absent key is "unchanged").
 * An unknown volume or mute is left out.
 *
 * @param {Object|null} status The status, null when the player does not answer.
 * @param {string} host Address of the player (artwork served by get_file).
 * @returns {Object} The snapshot.
 */
export function nowPlayingOf(status, host) {
  const nowPlaying = {};
  if (status && status.volume !== null) {
    nowPlaying.volume = status.volume;
  }
  if (status && typeof status.muted === 'boolean') {
    nowPlaying.mute = status.muted;
  }
  if (!status?.loaded) {
    return {
      ...nowPlaying,
      playback_state: MUSIC_PLAYBACK_STATE.IDLE,
      title: '',
      artist: '',
      artwork_url: null,
      duration: 0,
      position: 0,
    };
  }
  return {
    ...nowPlaying,
    playback_state: playbackStateOf(status),
    title: titleOf(status),
    artist: status.extraCaption.slice(0, MAX_TEXT),
    artwork_url: artworkUrl(host, status.picture),
    // 0 for a live stream or when unknown: the music box shows "Live".
    duration: Math.min(MAX_SECONDS, status.duration ?? 0),
    position: Math.min(MAX_SECONDS, status.position ?? 0),
  };
}

/** The power switch and the screen text, in the publishStates format. */
export function otherStates(gladys, slot, status, language) {
  const ids = deviceIds(gladys, slot);
  const on = Boolean(status) && status.playerState !== 'standby';
  const mode = status ? (status.playerState ?? 'navigator') : 'offline';
  return [
    { device_feature_external_id: ids.feature('power'), state: on ? 1 : 0 },
    { device_feature_external_id: ids.feature('mode'), text: pick(MODE_LABELS, language)[mode] },
  ];
}
