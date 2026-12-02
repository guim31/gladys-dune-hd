// -----------------------------------------------------------------------------
// Dashboard widget `remote` (manifest `widgets`, Gladys 5.1+): what the player
// shows or plays, its position and volume, and five buttons — play/pause,
// stop, volume down, volume up, power.
//
// Budget (8 components, 2 texts and 4 buttons at most): heading, caption,
// status list and four buttons, by priority — while something plays,
// play/pause, stop and the volume; otherwise the volume and power. The volume
// and power buttons can be hidden (settings), which leaves room for the next.
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { deviceIds, playbackStateOf, titleOf } from './devices.js';
import { WIDGET_KEY } from './hub.js';
import { ActionFailure, DONE, ERRORS, MODE_LABELS, fill, pick } from './texts.js';

export { WIDGET_KEY };

/** One step of the volume buttons, in percent. */
export const VOLUME_STEP = 5;

/** The core drops the buttons of a widget beyond four. */
const MAX_BUTTONS = 4;

export const WIDGET_ACTIONS = ['play_pause', 'stop', 'volume_down', 'volume_up', 'power'];

export const TEXT = {
  pick: {
    en: 'Choose a Dune HD player in the widget settings.',
    fr: 'Choisissez un lecteur Dune HD dans les réglages du widget.',
    de: 'Wähle einen Dune-HD-Player in den Widget-Einstellungen.',
    es: 'Elija un reproductor Dune HD en los ajustes del widget.',
  },
  unknown: ERRORS.unknown_device,
  screen: { en: 'Screen', fr: 'Écran', de: 'Bildschirm', es: 'Pantalla' },
  position: { en: 'Position', fr: 'Position', de: 'Position', es: 'Posición' },
  volume: { en: 'Volume', fr: 'Volume', de: 'Lautstärke', es: 'Volumen' },
  muted: { en: 'muted', fr: 'coupé', de: 'stumm', es: 'silenciado' },
  play: { en: 'Play', fr: 'Lire', de: 'Abspielen', es: 'Reproducir' },
  pause: { en: 'Pause', fr: 'Pause', de: 'Pause', es: 'Pausa' },
  stop: { en: 'Stop', fr: 'Stop', de: 'Stopp', es: 'Detener' },
  volume_down: { en: 'Volume −', fr: 'Volume −', de: 'Leiser', es: 'Volumen −' },
  volume_up: { en: 'Volume +', fr: 'Volume +', de: 'Lauter', es: 'Volumen +' },
  power_on: { en: 'Turn on', fr: 'Allumer', de: 'Einschalten', es: 'Encender' },
  power_off: { en: 'Standby', fr: 'Veille', de: 'Standby', es: 'En espera' },
};

const MODE_COLORS = {
  offline: WIDGET_COLORS.NEUTRAL,
  standby: WIDGET_COLORS.NEUTRAL,
  navigator: WIDGET_COLORS.PRIMARY,
  black_screen: WIDGET_COLORS.PRIMARY,
  file_playback: WIDGET_COLORS.SUCCESS,
  dvd_playback: WIDGET_COLORS.SUCCESS,
  bluray_playback: WIDGET_COLORS.SUCCESS,
};

const textOnly = (text) => ({
  ttl_seconds: 300,
  components: [{ type: 'text', variant: 'body', text }],
});

/** 5025 → "1:23:45", 225 → "3:45". */
export function formatPosition(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '';
  }
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

function button(lang, key, icon, label = key) {
  return { type: 'button', label: pick(TEXT[label], lang), icon, action: { key } };
}

const isTrue = (value) => value === true || value === 'true';

function playerOfSettings(hub, settings) {
  return [...hub.players.values()].find(
    (player) => deviceIds(hub.gladys, player.slot).device === settings.device,
  );
}

/**
 * @param {Object} hub The hub.
 * @param {{ settings?: Object, language?: string }} request The widget request.
 * @returns {Object} The widget content.
 */
export function buildContent(hub, { settings = {}, language = 'en' } = {}) {
  const lang = MODE_LABELS[language] ? language : 'en';
  if (typeof settings.device !== 'string' || settings.device === '') {
    return textOnly(pick(TEXT.pick, lang));
  }
  const player = playerOfSettings(hub, settings);
  if (!player) {
    return textOnly(pick(TEXT.unknown, lang));
  }
  const { status } = player;
  const mode = status ? (status.playerState ?? 'navigator') : 'offline';
  const modeLabel = pick(MODE_LABELS, lang)[mode];
  const title = titleOf(status);
  const name = hub.nameOf(player);

  const components = [
    { type: 'text', variant: 'heading', text: (title || name).slice(0, 80) },
    {
      type: 'text',
      variant: 'caption',
      text: (title ? [status.extraCaption, name].filter(Boolean).join(' · ') : modeLabel).slice(
        0,
        80,
      ),
    },
  ];

  const items = [
    {
      label: pick(TEXT.screen, lang),
      value: modeLabel.slice(0, 40),
      color: MODE_COLORS[mode],
    },
  ];
  if (status?.loaded && status.position !== null) {
    items.push({
      label: pick(TEXT.position, lang),
      value: status.duration
        ? `${formatPosition(status.position)} / ${formatPosition(status.duration)}`
        : formatPosition(status.position),
      icon: 'clock',
    });
  }
  if (status && status.volume !== null && mode !== 'standby') {
    items.push({
      label: pick(TEXT.volume, lang),
      value: status.muted ? `${status.volume} % (${pick(TEXT.muted, lang)})` : `${status.volume} %`,
      icon: status.muted ? 'volume-x' : 'volume-2',
    });
  }
  components.push({ type: 'status', items });

  const buttons = [];
  if (status?.loaded) {
    buttons.push(
      playbackStateOf(status) === 1
        ? button(lang, 'play_pause', 'pause', 'pause')
        : button(lang, 'play_pause', 'play', 'play'),
      button(lang, 'stop', 'square'),
    );
  }
  if (status && mode !== 'standby' && status.volume !== null && !isTrue(settings.hide_volume)) {
    buttons.push(button(lang, 'volume_down', 'volume-1'), button(lang, 'volume_up', 'volume-2'));
  }
  if (!isTrue(settings.hide_power)) {
    const on = Boolean(status) && mode !== 'standby';
    buttons.push(button(lang, 'power', 'power', on ? 'power_off' : 'power_on'));
  }
  components.push(...buttons.slice(0, MAX_BUTTONS));

  // The position moves: re-read every 15 s while something plays.
  return { ttl_seconds: status?.loaded ? 15 : 120, components };
}

export const WIDGETS = {
  [WIDGET_KEY]: {
    get(hub, request) {
      return buildContent(hub, request ?? {});
    },

    /** A widget action receives no language: the toast carries all four. */
    async action(hub, actionKey, { settings = {} } = {}) {
      const player = hub.playerOf(settings.device);
      hub.logAction(player, `widget ${actionKey}`);
      switch (actionKey) {
        case 'play_pause': {
          const playing = playbackStateOf(player.status) === 1;
          await hub.command(player, playing ? 'pause' : 'play');
          break;
        }
        case 'stop':
          await hub.command(player, 'stop');
          break;
        case 'volume_down':
        case 'volume_up':
          await hub.stepVolume(player, actionKey === 'volume_up' ? VOLUME_STEP : -VOLUME_STEP);
          break;
        case 'power': {
          const on = Boolean(player.status) && player.status.playerState !== 'standby';
          await hub.command(player, 'power', on ? 0 : 1);
          break;
        }
        default:
          throw new ActionFailure(ERRORS.unknown_key);
      }
      return fill(DONE.done, { name: hub.nameOf(player) });
    },
  },
};
