// -----------------------------------------------------------------------------
// A fake Dune HD player, faithful to the IP Control documentation
// (https://dune-hd.com/support/ip_control/dune_ip_control_overview.txt):
// `GET /cgi-bin/do?cmd=...`, every answer the XML `command_result` with the
// status after the command; protocol 1 gives no volume, protocol 5 adds the
// model, the captions and `playback_action`.
//
// Used by the tests through `network()` (a fetch on in-memory players), and
// by tools/fake-dune-server.js as a real HTTP server (Docker check).
// -----------------------------------------------------------------------------

const PLAYBACK = new Set(['file_playback', 'dvd_playback', 'bluray_playback']);

const escape = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/** What an IR code does on the fake player (the codes of src/dune/client.js). */
const IR = {
  A05FBF00: 'power_on',
  A15EBF00: 'power_off',
  BC43BF00: 'power',
  B748BF00: 'play',
  E11EBF00: 'pause',
  E619BF00: 'stop',
  E21DBF00: 'next',
  B649BF00: 'previous',
  AE51BF00: 'top_menu',
};

export class FakeDune {
  constructor({
    host = '192.0.2.10',
    protocol = 5,
    productName = 'Pro 4K',
    firmware = '190117_1611_r13',
    playerState = 'navigator',
    volume = 40,
  } = {}) {
    this.host = host;
    this.protocol = protocol;
    this.productName = productName;
    this.firmware = firmware;
    this.playerState = playerState;
    this.volume = volume;
    this.muted = false;
    this.playback = null;
    this.online = true;
    this.requests = [];
    this.keys = [];
  }

  /** Puts something in playback, like the remote would. */
  play({
    url = 'smb://192.0.2.5/Movies/Big%20Buck%20Bunny.mkv',
    caption = 'Big Buck Bunny',
    extraCaption = '',
    duration = 596,
    position = 12,
    speed = 256,
    isVideo = true,
    picture = '',
    state = 'file_playback',
  } = {}) {
    this.playerState = state;
    this.playback = { url, caption, extraCaption, duration, position, speed, isVideo, picture };
    return this;
  }

  stopPlayback(to = 'navigator') {
    this.playerState = to;
    this.playback = null;
  }

  params(extra = {}) {
    const params = { protocol_version: this.protocol };
    if (this.protocol >= 5) {
      Object.assign(params, {
        product_id: 'tv292b',
        product_name: this.productName,
        firmware_version: this.firmware,
        serial_number: '0000-0000-0000-0000-0000-0000-0000-0001',
      });
    }
    Object.assign(params, { command_status: 'ok', ...extra, player_state: this.playerState });
    const p = this.playback;
    if (p && PLAYBACK.has(this.playerState)) {
      Object.assign(params, {
        playback_speed: p.speed,
        playback_duration: p.duration,
        playback_position: p.position,
        playback_is_buffering: 0,
      });
      if (this.playerState === 'dvd_playback') {
        params.playback_dvd_menu = 0;
      }
      if (this.protocol >= 2) {
        params.playback_url = p.url;
      }
      if (this.protocol >= 5) {
        if (p.caption) params.playback_caption = p.caption;
        if (p.extraCaption) params.playback_extra_caption = p.extraCaption;
        if (p.picture) params.playback_picture = p.picture;
        params.is_video = p.isVideo ? 1 : 0;
      }
    }
    // Protocol 2 reports the volume during playback; protocol 5 always.
    if (this.protocol >= 5 || (this.protocol >= 2 && p && PLAYBACK.has(this.playerState))) {
      params.playback_volume = this.volume;
      params.playback_mute = this.muted ? 1 : 0;
    }
    return params;
  }

  xml(params) {
    const lines = Object.entries(params).map(
      ([name, value]) => `<param name="${escape(name)}" value="${escape(value)}"/>`,
    );
    return `<?xml version="1.0" ?>\n<command_result>\n${lines.join('\n')}\n</command_result>\n`;
  }

  failed(kind, description) {
    return this.xml(
      this.params({
        command_status: 'failed',
        error_kind: kind,
        error_description: description,
      }),
    );
  }

  /** Runs a command; returns the XML body. */
  handle(query) {
    this.requests.push(Object.fromEntries(query));
    const cmd = query.get('cmd');
    const loaded = this.playback && PLAYBACK.has(this.playerState);
    switch (cmd) {
      case 'status':
        break;
      case 'standby':
        this.stopPlayback('standby');
        break;
      case 'main_screen':
        this.stopPlayback('navigator');
        break;
      case 'black_screen':
        this.stopPlayback('black_screen');
        break;
      case 'launch_media_url':
      case 'start_file_playback': {
        const url = query.get('media_url');
        if (!url) {
          return this.failed('invalid_parameters', 'media_url is missing');
        }
        this.play({ url, caption: '', duration: 0, position: 0 });
        break;
      }
      case 'set_playback_state': {
        if (query.has('volume') || query.has('mute')) {
          if (this.protocol < 2) {
            return this.failed('invalid_parameters', 'unknown parameter');
          }
          if (query.has('volume')) this.volume = Number(query.get('volume'));
          if (query.has('mute')) this.muted = query.get('mute') === '1';
        }
        if (query.has('speed') || query.has('position')) {
          if (!loaded) {
            return this.failed('illegal_state', 'no playback');
          }
          if (query.has('speed')) this.playback.speed = Number(query.get('speed'));
          if (query.has('position')) this.playback.position = Number(query.get('position'));
        }
        break;
      }
      case 'playback_action': {
        if (this.protocol < 5) {
          return this.failed('unknown_command', 'unknown command');
        }
        if (!loaded) {
          return this.failed('illegal_state', 'no playback');
        }
        const action = query.get('action');
        if (action === 'stop') {
          this.stopPlayback();
        } else if (action !== 'prev' && action !== 'next') {
          return this.failed('invalid_parameters', 'unknown action');
        }
        break;
      }
      case 'ir_code': {
        const code = (query.get('ir_code') ?? '').toUpperCase();
        if (!/^[0-9A-F]{8}$/.test(code)) {
          return this.failed('invalid_parameters', 'bad ir_code');
        }
        const key = IR[code];
        this.keys.push(key ?? code);
        if (key === 'power_on' && this.playerState === 'standby') this.playerState = 'navigator';
        if (key === 'power_off') this.stopPlayback('standby');
        if (key === 'power') {
          if (this.playerState === 'standby') this.playerState = 'navigator';
          else this.stopPlayback('standby');
        }
        if (key === 'play' && loaded) this.playback.speed = 256;
        if (key === 'pause' && loaded) this.playback.speed = 0;
        if (key === 'stop' && loaded) this.stopPlayback();
        if (key === 'top_menu') this.stopPlayback();
        break;
      }
      default:
        return this.failed('unknown_command', 'unknown command');
    }
    return this.xml(this.params());
  }
}

/**
 * A fetch serving the given players; any other host, or a player set
 * offline, fails like an unreachable address.
 */
export function network(...players) {
  return async (url) => {
    const parsed = new URL(url);
    const player = players.find((candidate) => candidate.host === parsed.host);
    if (!player || !player.online) {
      throw new TypeError('fetch failed');
    }
    if (parsed.pathname !== '/cgi-bin/do') {
      return new Response('Not found', { status: 404 });
    }
    return new Response(player.handle(parsed.searchParams), {
      status: 200,
      headers: { 'content-type': 'text/xml' },
    });
  };
}

/** Waits until `check()` is true. */
export async function until(check, timeout = 2000, what = 'the condition') {
  const start = Date.now();
  while (!(await check())) {
    if (Date.now() - start > timeout) {
      throw new Error(`Timed out waiting for ${what}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}
