// -----------------------------------------------------------------------------
// The players of the integration: their status, read every few seconds by an
// internal timer (the devices are published with `should_poll: false`: the
// core never polls them, Gladys#3198), the commands, the scene events.
//
// Only changes leave the container: publishNowPlaying diffs the now-playing
// snapshot (the position is a sample the dashboard extrapolates),
// publishChangedStates the power switch and the screen text.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { DuneClient, DuneError, IR_CODES, SPEED } from './dune/client.js';
import {
  BUTTONS,
  buildDevice,
  defaultName,
  deviceIds,
  featureKeyOf,
  nowPlayingOf,
  otherStates,
  playbackStateOf,
  slotOf,
  titleOf,
} from './devices.js';
import { ActionFailure, ERRORS, fill } from './texts.js';

const logger = createLogger({ name: 'dune-hd' });

export const WIDGET_KEY = 'remote';
export const SCENE_TRIGGER = { STARTED: 'playback_started', STOPPED: 'playback_stopped' };

/** Consecutive missed readings before a player is considered off (about 10 s). */
export const MISSES_BEFORE_OFFLINE = 2;

/** Unchanged states are re-sent every 6 hours (the front flags values older than 48 h). */
const HEARTBEAT_MS = 6 * 60 * 60 * 1000;

export const DEFAULT_TIMINGS = {
  pollInterval: 5000, // a local HTTP request: cheap, and a pause shows within 5 s
  requestTimeout: 4000,
  followUp: 2500, // re-read after a power or launch command, which takes a moment
};

export class Hub {
  /**
   * @param {Object} gladys SDK instance.
   * @param {Object} [options]
   * @param {Function} [options.fetch] fetch implementation (tests).
   * @param {Object} [options.timings] DEFAULT_TIMINGS overrides (tests).
   */
  constructor(gladys, { fetch = globalThis.fetch, timings = {} } = {}) {
    this.gladys = gladys;
    this.fetch = fetch;
    this.timings = { ...DEFAULT_TIMINGS, ...timings };
    this.players = new Map();
    this.language = 'fr';
    this.timer = null;
    this.followUps = new Set();
    this.widgetSignature = '';
  }

  /** Applies a normalized config; keeps the status of a player whose address did not change. */
  configure({ players, language }) {
    this.language = language;
    const next = new Map();
    for (const { slot, host } of players) {
      const previous = this.players.get(slot);
      next.set(
        slot,
        previous?.host === host
          ? previous
          : {
              slot,
              host,
              client: new DuneClient({
                host,
                fetch: this.fetch,
                timeout: this.timings.requestTimeout,
              }),
              status: null,
              reachable: null,
              busy: null,
              misses: 0,
              generation: 0,
              productName: null,
            },
      );
    }
    this.players = next;
  }

  /** The devices of the configured players, in the language of the names. */
  buildDevices() {
    return [...this.players.values()].map((player) =>
      buildDevice(this.gladys, player, this.language),
    );
  }

  async publishDevices() {
    await this.gladys.publishDiscoveredDevices(this.buildDevices());
  }

  isCreated(slot) {
    const id = deviceIds(this.gladys, slot).device;
    return (this.gladys.devices ?? []).some((device) => device.external_id === id);
  }

  /** The name the user gave the device in Gladys, else the default one. */
  nameOf(player) {
    const id = deviceIds(this.gladys, player.slot).device;
    const created = (this.gladys.devices ?? []).find((device) => device.external_id === id);
    return created?.name || defaultName(player.slot, player.productName);
  }

  /** The player of a device (or device external id), or an ActionFailure. */
  playerOf(deviceOrId) {
    const externalId = typeof deviceOrId === 'string' ? deviceOrId : deviceOrId?.external_id;
    const player = this.players.get(slotOf(this.gladys, externalId));
    if (!player) {
      throw new ActionFailure(ERRORS.unknown_device);
    }
    return player;
  }

  /** A DuneError, in the user's words. */
  failure(player, err) {
    if (err instanceof ActionFailure) {
      return err;
    }
    let code = 'unreachable';
    if (err instanceof DuneError) {
      // An HTTP error means something answers on that port, but not a player.
      code = err.code === 'http' ? 'invalid' : err.code;
      // "illegal_state" is the player's way to say nothing plays.
      if (err.code === 'failed' && err.kind === 'illegal_state' && !err.status?.loaded) {
        code = 'nothing_playing';
      }
    }
    return new ActionFailure(
      fill(ERRORS[code] ?? ERRORS.unreachable, { name: this.nameOf(player) }),
    );
  }

  // --- Reading ---------------------------------------------------------------------

  /** Reads one player and publishes what changed. Never throws. */
  async refresh(player) {
    if (player.busy) {
      return player.busy;
    }
    player.busy = (async () => {
      const generation = player.generation;
      let status = null;
      try {
        status = await player.client.status();
      } catch (err) {
        logger.debug(`Status of player ${player.slot}: ${err.message}`);
      }
      // A command answered meanwhile: its status is newer than this reading.
      if (generation !== player.generation) {
        return;
      }
      if (status === null && player.reachable && player.misses + 1 < MISSES_BEFORE_OFFLINE) {
        // One missed reading (Wi-Fi, a busy player) is not an outage: keep the
        // last status, no event, no log.
        player.misses += 1;
        return;
      }
      await this.apply(player, status);
    })().finally(() => {
      player.busy = null;
    });
    return player.busy;
  }

  async refreshAll() {
    await Promise.all([...this.players.values()].map((player) => this.refresh(player)));
  }

  /**
   * Records a status (null: the player does not answer), fires the scene
   * events and publishes the states of a created device.
   */
  async apply(player, status) {
    const previous = player.status;
    const wasReachable = player.reachable;
    player.reachable = status !== null;
    player.status = status;
    player.misses = 0;
    if (status?.productName) {
      player.productName = status.productName;
    }

    if (wasReachable !== player.reachable) {
      const name = this.nameOf(player);
      if (player.reachable) {
        logger.info(`${name} answers (${status.productName ?? 'Dune HD'})`);
      } else if (wasReachable !== null || this.isCreated(player.slot)) {
        // A player in deep standby does not answer either: not an error.
        logger.info(`${name} does not answer (off or unreachable)`);
      }
    }

    // No event on the first reading: what plays at start-up did not just start.
    if (wasReachable !== null) {
      await this.fireSceneEvents(player, previous, status);
    }

    if (this.isCreated(player.slot)) {
      await this.publishStates(player);
    }
    this.nudgeWidget();
  }

  async publishStates(player) {
    const ids = deviceIds(this.gladys, player.slot);
    try {
      await this.gladys.publishChangedStates(
        otherStates(this.gladys, player.slot, player.status, this.language),
        { heartbeat: HEARTBEAT_MS },
      );
      await this.gladys.publishNowPlaying(ids.device, nowPlayingOf(player.status, player.host));
      player.publishFailing = false;
    } catch (err) {
      // One warning per outage, not one per reading.
      logger[player.publishFailing ? 'debug' : 'warn'](`States not published: ${err.message}`);
      player.publishFailing = true;
    }
  }

  async fireSceneEvents(player, previous, status) {
    const wasLoaded = Boolean(previous?.loaded);
    const loaded = Boolean(status?.loaded);
    let key = null;
    if (loaded && (!wasLoaded || previous.url !== status.url)) {
      key = SCENE_TRIGGER.STARTED;
    } else if (wasLoaded && !loaded) {
      key = SCENE_TRIGGER.STOPPED;
    }
    if (!key) {
      return;
    }
    const source = loaded ? status : previous;
    const data = {
      device: deviceIds(this.gladys, player.slot).device,
      media: source.media,
      title: titleOf(source),
      player: this.nameOf(player),
    };
    logger.debug(`Scene event ${key}: ${data.media} on ${data.player}`);
    try {
      await this.gladys.publishSceneEvent(key, data);
      this.sceneEventsFailing = false;
    } catch (err) {
      logger[this.sceneEventsFailing ? 'debug' : 'warn'](`Scene event not sent: ${err.message}`);
      this.sceneEventsFailing = true;
    }
  }

  /** Asks the dashboards to re-pull the widget when what it shows changed. */
  nudgeWidget() {
    const signature = JSON.stringify(
      [...this.players.values()].map(({ slot, status }) => [
        slot,
        status?.playerState ?? 'offline',
        playbackStateOf(status),
        titleOf(status),
        status?.volume ?? null,
        status?.muted ?? null,
      ]),
    );
    if (signature !== this.widgetSignature) {
      this.widgetSignature = signature;
      this.gladys.requestWidgetRefresh(WIDGET_KEY);
    }
  }

  startPolling() {
    this.stopPolling();
    this.timer = setInterval(() => {
      this.refreshAll().catch((err) => logger.debug(`Polling: ${err.message}`));
    }, this.timings.pollInterval);
    this.timer.unref?.();
  }

  stopPolling() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    for (const timeout of this.followUps) {
      clearTimeout(timeout);
    }
    this.followUps.clear();
  }

  /** Re-reads a player a moment after a slow command (power, launch). */
  followUp(player) {
    const timeout = setTimeout(() => {
      this.followUps.delete(timeout);
      this.refresh(player).catch(() => {});
    }, this.timings.followUp);
    timeout.unref?.();
    this.followUps.add(timeout);
  }

  // --- Commands --------------------------------------------------------------------

  /**
   * Runs a command on a player and applies the status it answers.
   *
   * @param {Object} player The player.
   * @param {Function} run `(client, status) => Promise<status>`.
   * @returns {Promise<Object>} The status after the command.
   */
  async run(player, run) {
    // Readings started before this command are stale once it answers.
    player.generation += 1;
    let status;
    try {
      status = await run(player.client, player.status);
    } catch (err) {
      if (err instanceof DuneError && err.code === 'failed' && err.status) {
        await this.apply(player, err.status);
      }
      throw this.failure(player, err);
    }
    await this.apply(player, status);
    return status;
  }

  requireLoaded(player, status) {
    if (!status?.loaded) {
      throw new ActionFailure(fill(ERRORS.nothing_playing, { name: this.nameOf(player) }));
    }
  }

  /** The commands of the feature keys (setValue, widget, scenes). */
  async command(player, key, value) {
    switch (key) {
      case 'power':
        if (Number(value) === 1) {
          await this.run(player, (client) => client.irCode(IR_CODES.power_on));
          this.followUp(player);
        } else {
          await this.run(player, (client) => client.standby());
        }
        return;
      case 'playback_state':
        if (Number(value) === 2) {
          return this.command(player, 'stop');
        }
        return this.command(player, Number(value) === 1 ? 'play' : 'pause');
      case 'play':
        await this.run(player, async (client) => {
          const status = await client.status();
          return status.loaded
            ? client.setPlaybackState({ speed: SPEED.PLAY })
            : client.irCode(IR_CODES.play);
        });
        return;
      case 'pause':
        await this.run(player, async (client) => {
          const status = await client.status();
          this.requireLoaded(player, status);
          return client.setPlaybackState({ speed: SPEED.PAUSE });
        });
        return;
      case 'volume':
        await this.run(player, (client) =>
          client.setPlaybackState({ volume: Math.round(Math.min(100, Math.max(0, value))) }),
        );
        return;
      case 'mute':
        await this.run(player, (client) =>
          client.setPlaybackState({ mute: Number(value) === 1 ? 1 : 0 }),
        );
        return;
      case 'position':
        await this.run(player, async (client) => {
          const status = await client.status();
          this.requireLoaded(player, status);
          return client.setPlaybackState({ position: Math.max(0, Math.round(value)) });
        });
        return;
      default: {
        const button = BUTTONS[key];
        if (!button?.ir) {
          throw new ActionFailure(ERRORS.unknown_key);
        }
        await this.run(player, (client, status) =>
          button.action && (status?.protocol ?? 0) >= 5
            ? client.playbackAction(button.action)
            : client.irCode(button.ir),
        );
      }
    }
  }

  /** One info line per user action (device control, widget, scene). */
  logAction(player, what) {
    logger.info(`${this.nameOf(player)}: ${what}`);
  }

  async setValue(device, feature, value) {
    const player = this.playerOf(device);
    const key = featureKeyOf(feature.external_id);
    this.logAction(player, `${key} = ${value}`);
    await this.command(player, key, value);
  }

  /** Volume up or down by a step, from the volume the player reports. */
  async stepVolume(player, step) {
    await this.run(player, async (client) => {
      const status = await client.status();
      if (status.volume === null) {
        // Protocols 2 to 4 report the volume during a playback only.
        const code = status.protocol >= 2 && !status.loaded ? 'nothing_playing' : 'no_volume';
        throw new ActionFailure(fill(ERRORS[code], { name: this.nameOf(player) }));
      }
      return client.setPlaybackState({
        volume: Math.min(100, Math.max(0, status.volume + step)),
      });
    });
  }

  async launch(player, url) {
    await this.run(player, (client) => client.launchMediaUrl(url));
    this.followUp(player);
  }
}
