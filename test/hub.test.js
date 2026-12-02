// -----------------------------------------------------------------------------
// The integration against the SDK's fake Gladys and fake players: discovery,
// states of the created devices (internal polling, no onPoll), commands,
// scene events, a player that stops answering, quiet logs.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MUSIC_PLAYBACK_STATE as PLAYBACK } from '@gladysassistant/integration-sdk';
import { FakeDune, until } from './helpers/fakeDune.js';
import { createAll, createWorld } from './helpers/world.js';

const ID = 'ext:test-integration:dune-hd:1';
const f = (key, slot = 1) => `ext:test-integration:dune-hd:${slot}:${key}`;
const feature = (gladys, key) =>
  gladys.fake.discoveredDevices[0].features.find((item) => item.external_id === f(key));

async function created(options) {
  const world = await createWorld(options);
  await createAll(world.gladys);
  world.hub.startPolling();
  return world;
}

test('a configured player is discovered with its model, even before it is added', async (t) => {
  const { gladys, app } = await createWorld();
  t.after(() => app.stop());
  const [device] = gladys.fake.discoveredDevices;
  assert.equal(device.external_id, ID);
  assert.equal(device.name, 'Dune HD Pro 4K');
  assert.equal(device.should_poll, false);
  assert.deepEqual(device.params, [{ name: 'DUNE_HD_HOST', value: '192.0.2.10' }]);
  assert.equal(feature(gladys, 'power').name, 'Marche', 'French names by default');
  assert.equal(gladys.fake.states.length, 0, 'no state before the device exists');
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('the created device gets every state, then only changes, from the internal timer', async (t) => {
  const player = new FakeDune().play({ extraCaption: 'Blender', picture: '/tmp/poster.jpg' });
  const { gladys, app } = await created({ players: [player] });
  t.after(() => app.stop());
  const poll = t.mock.method(gladys.fake, 'poll');

  assert.equal(gladys.fake.lastState(f('power')), 1);
  assert.equal(gladys.fake.lastState(f('mode')), "Lecture d'un fichier");
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.PLAYING);
  assert.equal(gladys.fake.lastState(f('title')), 'Big Buck Bunny');
  assert.equal(gladys.fake.lastState(f('artist')), 'Blender');
  assert.match(gladys.fake.lastState(f('artwork')), /^art-[0-9a-f]{12}$/);
  assert.equal(gladys.fake.lastState(f('duration')), 596);
  assert.equal(gladys.fake.lastState(f('volume')), 40);
  assert.equal(gladys.fake.lastState(f('mute')), 0);

  const count = gladys.fake.states.length;
  await new Promise((resolve) => setTimeout(resolve, 80)); // several readings
  assert.equal(gladys.fake.states.length, count, 'nothing republished while nothing changes');

  player.playback.speed = 0;
  await until(() => gladys.fake.lastState(f('playback_state')) === PLAYBACK.PAUSED, 1000, 'pause');
  player.stopPlayback('standby');
  await until(() => gladys.fake.lastState(f('power')) === 0, 1000, 'standby');
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.IDLE);
  assert.equal(gladys.fake.lastState(f('title')), '');
  assert.equal(gladys.fake.lastState(f('mode')), 'Veille');
  assert.equal(poll.mock.callCount(), 0, 'the core never had to poll');
});

test('a player that stops answering is off, then comes back; one log line each way', async (t) => {
  const player = new FakeDune().play();
  const lines = [];
  const logger = {};
  for (const level of ['debug', 'info', 'warn', 'error']) logger[level] = () => {};
  const { gladys, app } = await created({ players: [player], logger });
  t.after(() => app.stop());
  const previous = process.env.LOG_LEVEL;
  process.env.LOG_LEVEL = 'info';
  t.after(() => {
    process.env.LOG_LEVEL = previous;
  });
  const keep = (...args) => lines.push(args.map(String).join(' '));
  t.mock.method(console, 'log', keep);
  t.mock.method(console, 'error', keep);

  player.playback.position += 30; // normal reading: nothing at info
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.deepEqual(lines, []);

  player.online = false;
  await until(() => gladys.fake.lastState(f('power')) === 0, 1000, 'off');
  assert.equal(gladys.fake.lastState(f('mode')), 'Éteint (ne répond pas)');
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.IDLE);
  await new Promise((resolve) => setTimeout(resolve, 60));
  player.online = true;
  await until(() => gladys.fake.lastState(f('power')) === 1, 1000, 'back');
  assert.equal(lines.length, 2, lines.join('\n'));
  assert.match(lines[0], /does not answer/);
  assert.match(lines[1], /answers/);
});

test('commands from Gladys reach the player and their result is published', async (t) => {
  const player = new FakeDune().play();
  const { gladys, app } = await created({ players: [player] });
  t.after(() => app.stop());
  const [device] = gladys.fake.discoveredDevices;
  const set = (key, value) => gladys.fake.setValue(device, feature(gladys, key), value);

  assert.deepEqual(await set('playback_state', PLAYBACK.PAUSED), { success: true });
  assert.equal(player.playback.speed, 0);
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.PAUSED);
  await set('play', 1);
  assert.equal(player.playback.speed, 256);
  await set('volume', 72);
  assert.equal(gladys.fake.lastState(f('volume')), 72);
  await set('mute', 1);
  assert.equal(player.muted, true);
  await set('position', 300);
  assert.equal(player.playback.position, 300);
  await set('next', 1);
  assert.deepEqual(player.requests.at(-1).action, 'next', 'protocol 5: playback_action');
  await set('up', 1);
  assert.equal(player.requests.at(-1).ir_code, 'EA15BF00');
  await set('playback_state', PLAYBACK.IDLE);
  assert.equal(player.playerState, 'navigator');
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.IDLE);

  const refused = await set('pause', 1);
  assert.equal(refused.success, false, 'nothing to pause');
  await set('power', 0);
  assert.equal(player.playerState, 'standby');
  assert.equal(gladys.fake.lastState(f('power')), 0);
  await set('power', 1);
  assert.equal(player.requests.at(-1).ir_code, 'A05FBF00');
  await until(() => gladys.fake.lastState(f('power')) === 1, 1000, 'on');
});

test('protocol 1: IR codes instead of playback_action; no volume', async (t) => {
  const player = new FakeDune({ protocol: 1 }).play({ state: 'dvd_playback' });
  const { gladys, app } = await created({ players: [player] });
  t.after(() => app.stop());
  const [device] = gladys.fake.discoveredDevices;
  await gladys.fake.setValue(device, feature(gladys, 'stop'), 1);
  assert.equal(player.requests.at(-1).ir_code, 'E619BF00');
  assert.equal(gladys.fake.lastState(f('volume')), undefined);
  const volume = await gladys.fake.setValue(device, feature(gladys, 'volume'), 50);
  assert.equal(volume.success, false);
});

test('scene events: start and end of a playback, not at start-up', async (t) => {
  const player = new FakeDune().play();
  const { gladys, app } = await created({ players: [player] });
  t.after(() => app.stop());
  assert.equal(gladys.fake.sceneEvents.length, 0, 'what plays at start-up did not just start');

  player.stopPlayback();
  await until(() => gladys.fake.sceneEvents.length === 1, 1000, 'stopped');
  player.play({ url: 'smb://192.0.2.5/Music/song.flac', caption: 'Song', isVideo: false });
  await until(() => gladys.fake.sceneEvents.length === 2, 1000, 'started');
  player.play({ url: 'smb://192.0.2.5/Music/next.flac', caption: 'Next', isVideo: false });
  await until(() => gladys.fake.sceneEvents.length === 3, 1000, 'next file');
  const [stopped, started, next] = gladys.fake.sceneEvents;
  assert.equal(stopped.key ?? stopped.type, 'playback_stopped');
  const data = (event) => event.data ?? event.payload ?? event;
  assert.equal(data(stopped).media, 'video');
  assert.equal(data(stopped).title, 'Big Buck Bunny');
  assert.equal(data(started).media, 'audio');
  assert.equal(data(started).device, ID);
  assert.equal(data(started).player, 'Dune HD Pro 4K');
  assert.equal(data(next).title, 'Next');
});

test('an address that is not one is reported in the Configuration screen', async (t) => {
  const { gladys, app } = await createWorld({ config: { host_1: '192.0.2.10', host_2: 'a b' } });
  t.after(() => app.stop());
  const status = gladys.fake.connectionStatus;
  assert.equal(status.connected, false);
  assert.match(status.message.fr, /lecteur 2/);
  assert.equal(typeof status.message.de, 'string', 'the four languages, not a string');
});

test('one missed reading during a movie is not the end of the movie', async (t) => {
  const player = new FakeDune().play();
  const { gladys, app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  await createAll(gladys);
  player.online = false;
  await hub.refreshAll();
  player.online = true;
  await hub.refreshAll();
  assert.deepEqual(gladys.fake.sceneEvents, [], 'no stopped/started pair');
  assert.equal(gladys.fake.lastState(f('power')), 1);
  player.online = false;
  await hub.refreshAll();
  await hub.refreshAll();
  assert.equal(gladys.fake.lastState(f('power')), 0, 'two missed readings: off');
  assert.equal(gladys.fake.sceneEvents.length, 1);
});

test('an HTTP error on a command is never taken for a player status', async (t) => {
  const player = new FakeDune().play();
  const { gladys, app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  await createAll(gladys);
  const entry = hub.players.get(1);
  entry.client.fetch = async () => new Response('Server error', { status: 500 });
  const [device] = gladys.fake.discoveredDevices;
  const ack = await gladys.fake.setValue(device, feature(gladys, 'pause'), 1);
  assert.equal(ack.success, false);
  assert.equal(typeof entry.status, 'object');
  assert.equal(entry.status.loaded, true, 'the last real status is kept');
  assert.deepEqual(gladys.fake.sceneEvents, []);
});

test('a reading slower than a command does not overwrite its result', async (t) => {
  const player = new FakeDune();
  const { gladys, app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  await createAll(gladys);
  const entry = hub.players.get(1);
  const fetch = entry.client.fetch;
  let release;
  entry.client.fetch = async (url, options) => {
    if (url.includes('cmd=status')) {
      const answer = await fetch(url, options); // read before the command
      await new Promise((resolve) => {
        release = resolve;
      });
      return answer;
    }
    return fetch(url, options);
  };
  const reading = hub.refresh(entry);
  await until(() => release, 1000, 'reading in flight');
  entry.client.fetch = fetch;
  await gladys.fake.sceneAction('play_media', { device: ID, url: 'smb://192.0.2.5/a.mkv' });
  release();
  await reading;
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.PLAYING);
  assert.deepEqual(
    gladys.fake.sceneEvents.map((event) => event.key ?? event.type),
    ['playback_started'],
  );
});
