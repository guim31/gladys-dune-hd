// -----------------------------------------------------------------------------
// The IP Control protocol: parsing of the answers (examples of the official
// documentation), the HTTP client and its errors, the configuration.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DuneClient, DuneError, isValidHost } from '../src/dune/client.js';
import { fileTitle, parseParams, toStatus } from '../src/dune/parse.js';
import { normalizeConfig, parseHost } from '../src/config.js';
import { FakeDune, network } from './helpers/fakeDune.js';

const fixture = (name) => readFile(new URL(`./fixtures/dune/${name}`, import.meta.url), 'utf8');

test('a protocol 1 DVD answer (the documentation example)', async () => {
  const status = toStatus(parseParams(await fixture('status-dvd-protocol1.xml')));
  assert.equal(status.protocol, 1);
  assert.equal(status.playerState, 'dvd_playback');
  assert.equal(status.loaded, true);
  assert.equal(status.speed, 256);
  assert.equal(status.duration, 5183);
  assert.equal(status.position, 3000);
  assert.equal(status.volume, null, 'protocol 1 has no volume');
  assert.equal(status.muted, null);
  assert.equal(status.media, 'video');
  assert.equal(status.productName, null);
});

test('a protocol 5 answer: model, captions, picture, audio', async () => {
  const status = toStatus(parseParams(await fixture('status-file-protocol5.xml')));
  assert.equal(status.productName, 'Pro 4K');
  assert.equal(status.firmware, '190117_1611_r13');
  assert.equal(status.speed, 0);
  assert.equal(status.volume, 35);
  assert.equal(status.muted, false);
  assert.equal(status.caption, 'Loving You Sunday Morning');
  assert.equal(status.extraCaption, 'Scorpions - Deadly Sting');
  assert.equal(status.picture, '/tmp/covers/cover_1.jpg');
  assert.equal(status.media, 'audio');
});

test('XML entities, attribute order and unknown documents', () => {
  const params = parseParams(
    `<command_result><param value="Tom &amp; Jerry &#233;t&#xE9;" name="playback_caption"/>` +
      `<param name='player_state' value='navigator' /></command_result>`,
  );
  assert.equal(params.playback_caption, 'Tom & Jerry été');
  assert.equal(params.player_state, 'navigator');
  assert.equal(parseParams('<html>Router login</html>'), null);
  assert.equal(parseParams(undefined), null);
});

test('nothing loaded: no position, no title; unknown values stay null', () => {
  const status = toStatus({ player_state: 'navigator', playback_position: '12' });
  assert.equal(status.loaded, false);
  assert.equal(status.position, null);
  assert.equal(status.media, null);
  const unknown = toStatus({
    player_state: 'file_playback',
    playback_duration: '-1',
    playback_position: '-1',
    playback_url: 'http://radio.example/stream.mp3',
  });
  assert.equal(unknown.duration, null);
  assert.equal(unknown.position, null);
  assert.equal(unknown.media, 'audio', 'guessed from the extension without is_video');
  assert.equal(toStatus({ player_state: 'something_new' }).playerState, null);
});

test('the file name is a title of last resort', () => {
  assert.equal(fileTitle('smb://192.0.2.5/Movies/Big%20Buck%20Bunny.mkv'), 'Big Buck Bunny');
  assert.equal(fileTitle('nfs://192.0.2.5:/VideoStorage:/Folder/file.m2ts'), 'file');
  assert.equal(fileTitle('smb://192.0.2.5/Movies/DVDFolder/'), 'DVDFolder');
  assert.equal(fileTitle('http://radio.example/live?x=1'), 'live');
  assert.equal(fileTitle('smb://nas/100%.mkv'), '100%');
  assert.equal(fileTitle(''), '');
});

test('the client sends the documented query and reads the status', async () => {
  const dune = new FakeDune();
  const client = new DuneClient({ host: dune.host, fetch: network(dune) });
  const status = await client.setPlaybackState({ volume: 55 });
  assert.equal(status.volume, 55);
  assert.deepEqual(dune.requests.at(-1), { cmd: 'set_playback_state', volume: '55', timeout: '4' });
  await client.status();
  assert.deepEqual(dune.requests.at(-1), { cmd: 'status' }, 'no timeout on status');
});

test('the client errors: unreachable, HTTP, not a Dune, refused', async () => {
  const dune = new FakeDune();
  const unreachable = new DuneClient({ host: '192.0.2.99', fetch: network(dune) });
  await assert.rejects(
    unreachable.status(),
    (err) => err instanceof DuneError && err.code === 'unreachable',
  );

  const http = new DuneClient({
    host: dune.host,
    fetch: async () => new Response('oops', { status: 500 }),
  });
  await assert.rejects(http.status(), { code: 'http', httpStatus: 500 });

  const router = new DuneClient({
    host: dune.host,
    fetch: async () => new Response('<html>Login</html>', { status: 200 }),
  });
  await assert.rejects(router.status(), { code: 'invalid' });

  const failed = await fixture('failed-illegal-state.xml');
  const refusing = new DuneClient({ host: dune.host, fetch: async () => new Response(failed) });
  await assert.rejects(refusing.setPlaybackState({ speed: 0 }), (err) => {
    assert.equal(err.code, 'failed');
    assert.equal(err.kind, 'illegal_state');
    assert.equal(err.status.playerState, 'navigator', 'the status still comes with it');
    return true;
  });
});

test('the addresses the configuration accepts', () => {
  assert.equal(isValidHost('192.0.2.10'), true);
  assert.equal(isValidHost('192.0.2.10:11080'), true);
  assert.equal(isValidHost('dune.lan'), true);
  assert.equal(isValidHost('a b'), false);
  assert.equal(isValidHost('user:pw@192.0.2.10'), false);
  assert.deepEqual(parseHost(' http://192.0.2.10:80/ '), { host: '192.0.2.10', invalid: false });
  assert.deepEqual(parseHost('192.0.2.10:11080'), { host: '192.0.2.10:11080', invalid: false });
  assert.deepEqual(parseHost(''), { host: null, invalid: false });
  assert.deepEqual(parseHost('not an address'), { host: null, invalid: true });

  assert.deepEqual(normalizeConfig({ host_1: '192.0.2.10', host_3: 'x y', language: 'de' }), {
    players: [{ slot: 1, host: '192.0.2.10' }],
    invalid: [3],
    language: 'de',
  });
  assert.equal(normalizeConfig({ language: 'it' }).language, 'fr');
  assert.deepEqual(
    normalizeConfig({ host_1: '192.0.2.10', host_2: 'http://192.0.2.10/' }).players,
    [{ slot: 1, host: '192.0.2.10' }],
    'the same player typed twice is one device',
  );
  assert.deepEqual(normalizeConfig().players, []);
});
