# Dune HD for Gladys Assistant

An external integration for [Gladys Assistant](https://gladysassistant.com) that follows and controls
**Dune HD media players** on the local network, through their documented
[IP Control protocol](https://dune-hd.com/support/ip_control/dune_ip_control_overview.txt).

> **Developed without the hardware: feedback welcome.** The integration was tested against a fake player that
> follows the protocol documentation, not against a real Dune HD.

## What it does

- One Gladys device per player (up to three): power (on / standby), what the screen shows, and the **music player
  of Gladys 5.3** — playback state (play, pause, stop), title, subtitle, poster, duration, position (seek), volume,
  mute.
- Remote control keys as buttons: transport, arrows, OK, back, menus, info.
- Scene triggers **Playback started** and **Playback ended** (filter by player and by video / audio), scene actions
  **Play a media** (any URL the player understands: `smb://`, `nfs://`, `http://`…) and **Press a remote key**.
- A dashboard widget with what plays, the position, the volume and the main buttons.
- A **Test the players** action in the configuration.

The players are read every 5 seconds on the local network; only changes are sent to Gladys. Nothing leaves your
network.

## Requirements

- Gladys Assistant **5.3.0** or later.
- A Dune HD player with its IP address (Setup → Information), reachable from the Gladys host. Volume and mute need
  firmware protocol 2 (2011+), the model name, captions and poster protocol 5 (2019+).
- Google-certified ATV models (Homatics, BOXY…): port **11080** (`address:11080`), with the Dune HD Media Center app
  installed; only that app is controlled.

## Installation

In Gladys, open **Integrations → Install from GitHub** and enter `https://github.com/guim31/gladys-dune-hd`. Then
type the address of your players in the configuration, click **Test the players**, and add them from **Discover**.

User documentation: [English](docs/en.md), [français](docs/fr.md), [Deutsch](docs/de.md), [español](docs/es.md).

## Limits

- A player in **deep standby** (hardware power off) does not answer the network: it shows as off and cannot be
  turned on from Gladys. Software standby can.
- The protocol has no notification: changes are seen within 5 seconds.
- Remote keys are sent as infrared codes through the protocol: some only act on some screens or models.
- No library browsing or search: the Dune HD protocol has none. Play a media from its URL with the scene action.
- The poster is the one the player reports, served as is (shown when 300 KB or less).

## Development

```bash
npm ci
npm run format:check && npm run lint && npm test
node tools/fake-dune-server.js 8080   # a fake player on http://localhost:8080/cgi-bin/do?cmd=status
```

The tests run against the SDK's fake Gladys and a fake player (`test/helpers/fakeDune.js`) faithful to the
protocol documentation; `test/fixtures/dune/` holds answers taken from it.

## Credits

- Protocol: Dune HD IP Control documentation and remote control codes published by Dune HD.
- Prior art: the Home Assistant [`dunehd`](https://www.home-assistant.io/integrations/dunehd/) integration and the
  [`pdunehd`](https://pypi.org/project/pdunehd/) library (Apache 2.0 / MIT), for the discrete power codes and the
  choice of commands.
- Logo on the cover: the official Dune HD logo from [dune-hd.com](https://dune-hd.com), trademark of its owner.

## License

[Apache-2.0](LICENSE). Not affiliated with, nor endorsed by, Dune HD. Dune HD is a trademark of its owner.
