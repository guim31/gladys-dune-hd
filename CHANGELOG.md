# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.0.0] - 2026-12-02

### Added

- Dune HD media players on the local network, through their IP Control
  protocol: up to three players, read every 5 seconds.
- Per player: power (on / standby), screen state, Gladys 5.3 music player
  (playback state, title, subtitle, poster, duration, position with seek,
  volume, mute) and remote control keys as buttons.
- Scene triggers "Playback started" and "Playback ended" (video / audio filter),
  scene actions "Play a media" and "Press a remote key".
- Dashboard widget with what plays, the position, the volume and the main
  buttons.
- "Test the players" action, texts and documentation in English, French, German
  and Spanish.

[Unreleased]: https://github.com/guim31/gladys-dune-hd/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/guim31/gladys-dune-hd/releases/tag/v1.0.0
