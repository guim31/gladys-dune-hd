// -----------------------------------------------------------------------------
// The answers of the Dune HD IP Control protocol.
//
// Every command (`/cgi-bin/do?cmd=...`) answers the same XML document: the
// command status, then the player status after the command:
//
//   <?xml version="1.0" ?>
//   <command_result>
//   <param name="protocol_version" value="5"/>
//   <param name="command_status" value="ok"/>
//   <param name="player_state" value="file_playback"/>
//   ...
//   </command_result>
//
// Reference: https://dune-hd.com/support/ip_control/dune_ip_control_overview.txt
// (protocol 1 to 5; `product_name`, `playback_caption`, `is_video`… are new in
// protocol 5, `playback_volume`/`playback_mute` in protocol 2).
// -----------------------------------------------------------------------------

/** The `player_state` values the protocol documents. */
export const PLAYER_STATES = [
  'navigator',
  'black_screen',
  'file_playback',
  'dvd_playback',
  'bluray_playback',
  'standby',
];

/** The states in which something is loaded (position, speed, duration). */
export const PLAYBACK_STATES = new Set(['file_playback', 'dvd_playback', 'bluray_playback']);

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, entity) => {
    if (entity[0] === '#') {
      const code =
        entity[1] === 'x' || entity[1] === 'X'
          ? parseInt(entity.slice(2), 16)
          : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[entity.toLowerCase()] ?? whole;
  });
}

/**
 * Every `<param name="…" value="…"/>` of an answer, as an object.
 *
 * @param {string} xml The answer body.
 * @returns {Record<string, string>|null} The params, null when it is not a Dune answer.
 */
export function parseParams(xml) {
  if (typeof xml !== 'string' || !xml.includes('<command_result')) {
    return null;
  }
  const params = {};
  for (const [tag] of xml.matchAll(/<param\b[^>]*>/g)) {
    const attributes = {};
    for (const [, key, double, single] of tag.matchAll(
      /([a-z_]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
    )) {
      attributes[key] = decodeEntities(double ?? single);
    }
    if (attributes.name) {
      params[attributes.name] = attributes.value ?? '';
    }
  }
  return params;
}

function int(value) {
  if (value === undefined || value === '') {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? Math.trunc(number) : null;
}

function flag(value) {
  if (value === '1') {
    return true;
  }
  return value === '0' ? false : null;
}

const AUDIO_EXTENSIONS = new Set([
  'mp3',
  'flac',
  'aac',
  'm4a',
  'ogg',
  'oga',
  'opus',
  'wav',
  'wma',
  'ape',
  'alac',
  'aiff',
  'dsf',
  'dff',
]);

/** The last segment of a media URL, without its extension: a title of last resort. */
export function fileTitle(url) {
  if (typeof url !== 'string' || url === '') {
    return '';
  }
  const path = url.split(/[?#]/)[0].replace(/[/:]+$/, '');
  let name = path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf(':')) + 1);
  try {
    name = decodeURIComponent(name);
  } catch {
    // A stray "%": keep the raw name.
  }
  return name.replace(/\.[a-z0-9]{2,4}$/i, '').trim();
}

function extensionOf(url) {
  const match = /\.([a-z0-9]{2,4})$/i.exec(String(url ?? '').split(/[?#]/)[0]);
  return match ? match[1].toLowerCase() : '';
}

/**
 * What plays: `video` or `audio`. `is_video` (protocol 5) when the player
 * gives it; otherwise a DVD or a Blu-ray is a video, a file with an audio
 * extension is audio, anything else a video (what a Dune HD plays most).
 */
function mediaKind(params, playerState) {
  const isVideo = flag(params.is_video);
  if (isVideo !== null) {
    return isVideo ? 'video' : 'audio';
  }
  if (playerState === 'file_playback' && AUDIO_EXTENSIONS.has(extensionOf(params.playback_url))) {
    return 'audio';
  }
  return 'video';
}

/**
 * The status of a player, from the params of an answer. A value the player
 * does not report is `null` (never a guess).
 *
 * @param {Record<string, string>} params Parsed params.
 * @returns {Object} The status.
 */
export function toStatus(params) {
  const playerState = PLAYER_STATES.includes(params.player_state) ? params.player_state : null;
  const loaded = PLAYBACK_STATES.has(playerState);
  const duration = int(params.playback_duration);
  const position = int(params.playback_position);
  const volume = int(params.playback_volume);
  return {
    protocol: int(params.protocol_version) ?? 1,
    playerState,
    loaded,
    speed: loaded ? (int(params.playback_speed) ?? 256) : null,
    buffering: loaded && flag(params.playback_is_buffering) === true,
    duration: loaded && duration > 0 ? duration : null,
    position: loaded && position >= 0 ? position : null,
    volume: volume === null ? null : Math.min(100, Math.max(0, volume)),
    muted: flag(params.playback_mute),
    url: loaded ? (params.playback_url ?? '') : '',
    caption: loaded ? (params.playback_caption ?? '').trim() : '',
    extraCaption: loaded ? (params.playback_extra_caption ?? '').trim() : '',
    picture: loaded ? (params.playback_picture ?? '').trim() : '',
    media: loaded ? mediaKind(params, playerState) : null,
    productName: params.product_name || null,
    productId: params.product_id || null,
    firmware: params.firmware_version || null,
  };
}
