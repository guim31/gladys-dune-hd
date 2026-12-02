// -----------------------------------------------------------------------------
// Scene actions and the "Test the players" action: a success resolves (green
// in Gladys), every failure throws the four-language message (red).
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeDune } from './helpers/fakeDune.js';
import { createWorld } from './helpers/world.js';

const ID = 'ext:test-integration:dune-hd:1';

test('play_media launches the URL on the player', async (t) => {
  const { gladys, app, player } = await createWorld();
  t.after(() => app.stop());
  const url = 'smb://192.0.2.5/Movies/Big Buck Bunny.mkv';
  const ack = await gladys.fake.sceneAction('play_media', { device: ID, url });
  assert.equal(ack.success, true);
  assert.equal(player.requests.at(-1).cmd, 'launch_media_url');
  assert.equal(player.requests.at(-1).media_url, url);
  assert.equal(player.playerState, 'file_playback');
});

test('play_media fails in red without a URL, or on an unknown device', async (t) => {
  const { gladys, app } = await createWorld();
  t.after(() => app.stop());
  const missing = await gladys.fake.sceneAction('play_media', { device: ID, url: '  ' });
  assert.equal(missing.success, false);
  assert.equal(missing.error.fr, "Saisissez l'adresse du média à lire.");
  const unknown = await gladys.fake.sceneAction('play_media', {
    device: 'ext:test-integration:dune-hd:3',
    url: 'http://radio.example/live.mp3',
  });
  assert.equal(unknown.success, false);
  assert.match(unknown.error.fr, /n'est plus configuré/);
});

test('send_key sends the IR code; an unreachable player fails in red', async (t) => {
  const { gladys, app, player } = await createWorld();
  t.after(() => app.stop());
  const ack = await gladys.fake.sceneAction('send_key', { device: ID, key: 'subtitle' });
  assert.equal(ack.success, true);
  assert.equal(player.requests.at(-1).ir_code, 'AB54BF00');
  const bad = await gladys.fake.sceneAction('send_key', { device: ID, key: 'self_destruct' });
  assert.equal(bad.success, false);
  assert.equal(bad.error.fr, 'Touche de télécommande inconnue.');
  player.online = false;
  const off = await gladys.fake.sceneAction('send_key', { device: ID, key: 'power_on' });
  assert.equal(off.success, false);
  assert.match(off.error.fr, /ne répond pas/);
  assert.match(off.error.es, /no responde/);
});

test('test_connection: green when the players answer, red when none does', async (t) => {
  const off = new FakeDune({ host: '192.0.2.11' });
  off.online = false;
  const { gladys, app, players } = await createWorld({ players: [new FakeDune(), off] });
  t.after(() => app.stop());
  const some = await gladys.fake.action('test_connection', {});
  assert.equal(some.success, true);
  assert.match(some.data.message.fr, /— Pro 4K, 190117_1611_r13/);
  assert.match(some.data.message.fr, /Ne répondent pas : Dune HD 2 \(192\.0\.2\.11\)/);

  players[0].online = false;
  const none = await gladys.fake.action('test_connection', {});
  assert.equal(none.success, false);
  assert.match(none.error.fr, /Aucun lecteur Dune HD n’a répondu/);
});

test('test_connection without any address fails in red', async (t) => {
  const { gladys, app } = await createWorld({ config: {} });
  t.after(() => app.stop());
  const ack = await gladys.fake.action('test_connection', {});
  assert.equal(ack.success, false);
  assert.match(ack.error.en, /No Dune HD player is configured/);
});
