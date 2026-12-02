// -----------------------------------------------------------------------------
// The `remote` widget: valid content within the core budget in every state,
// buttons that act on the player, failures in red.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { formatPosition } from '../src/widgets.js';
import { FakeDune } from './helpers/fakeDune.js';
import { createWorld } from './helpers/world.js';

const ID = 'ext:test-integration:dune-hd:1';

async function content(gladys, settings, language = 'fr') {
  const ack = await gladys.fake.widgetGet('remote', { settings, language });
  assert.equal(ack.success, true, JSON.stringify(ack.error));
  assert.deepEqual(validateWidgetContent(ack.data.content), []);
  const components = ack.data.content.components;
  assert.ok(components.length <= 8, 'core budget: 8 components');
  assert.ok(components.filter((c) => c.type === 'text').length <= 2, 'two texts at most');
  const keys = components.filter((c) => c.action).map((c) => c.action.key);
  assert.equal(new Set(keys).size, keys.length, 'distinct action keys');
  return ack.data.content;
}

test('playing: title, position, volume and four buttons', async (t) => {
  const player = new FakeDune().play({ extraCaption: 'Blender' });
  const { gladys, app } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  const data = await content(gladys, { device: ID });
  const [heading, caption, status] = data.components;
  assert.equal(heading.text, 'Big Buck Bunny');
  assert.equal(caption.text, 'Blender · Dune HD Pro 4K');
  assert.deepEqual(
    status.items.map((item) => item.value),
    ["Lecture d'un fichier", '0:12 / 9:56', '40 %'],
  );
  assert.deepEqual(
    data.components.filter((c) => c.type === 'button').map((c) => c.action.key),
    ['play_pause', 'stop', 'volume_down', 'volume_up'],
  );
  assert.equal(data.ttl_seconds, 15);

  const hidden = await content(gladys, { device: ID, hide_volume: true, hide_power: 'true' });
  assert.deepEqual(
    hidden.components.filter((c) => c.type === 'button').map((c) => c.action.key),
    ['play_pause', 'stop'],
  );
  const noVolume = await content(gladys, { device: ID, hide_volume: true });
  assert.equal(noVolume.components.at(-1).action.key, 'power', 'the power button takes the room');
});

test('menu, standby, off, unknown and unset device: valid content in every language', async (t) => {
  const player = new FakeDune();
  const { gladys, app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  for (const language of ['en', 'fr', 'de', 'es']) {
    await content(gladys, { device: ID }, language);
    await content(gladys, {}, language);
    await content(gladys, { device: 'ext:test-integration:dune-hd:2' }, language);
  }
  player.stopPlayback('standby');
  await hub.refreshAll();
  const standby = await content(gladys, { device: ID }, 'en');
  assert.equal(standby.components.at(-1).label, 'Turn on');
  player.online = false;
  await hub.refreshAll();
  await hub.refreshAll(); // two missed readings: off
  const off = await content(gladys, { device: ID }, 'en');
  assert.equal(off.components[1].text, 'Off (not answering)');
});

test('the buttons act on the player; a failure is red', async (t) => {
  const player = new FakeDune().play();
  const { gladys, app } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  const act = (key) => gladys.fake.widgetAction('remote', key, {}, { settings: { device: ID } });

  const paused = await act('play_pause');
  assert.equal(paused.success, true);
  assert.equal(paused.data.message.fr, 'Envoyé à Dune HD Pro 4K.');
  assert.equal(player.playback.speed, 0);
  await act('play_pause');
  assert.equal(player.playback.speed, 256);
  await act('volume_up');
  assert.equal(player.volume, 45);
  await act('volume_down');
  await act('volume_down');
  assert.equal(player.volume, 35);
  await act('stop');
  assert.equal(player.playerState, 'navigator');
  await act('power');
  assert.equal(player.playerState, 'standby');
  await act('power');
  assert.equal(player.requests.at(-1).ir_code, 'A05FBF00');

  player.online = false;
  const failed = await act('stop');
  assert.equal(failed.success, false);
  assert.match(failed.error.fr, /ne répond pas/);
});

test('positions are written like a player shows them', () => {
  assert.equal(formatPosition(5025), '1:23:45');
  assert.equal(formatPosition(225), '3:45');
  assert.equal(formatPosition(-1), '');
});
