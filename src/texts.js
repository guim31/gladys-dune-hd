// -----------------------------------------------------------------------------
// Texts the container produces, in the four languages of the Gladys interface
// (German says "du", Spanish "usted"). The feature names are fixed when the
// user adds the device: the `language` setting chooses them.
// -----------------------------------------------------------------------------

/** An error whose message Gladys shows in red, in the user's language. */
export class ActionFailure extends Error {
  constructor(text) {
    super(text.en);
    this.name = 'ActionFailure';
    this.message = text;
  }
}

export const pick = (table, language) => table[language] ?? table.en;

/** Feature names, by feature key. */
export const NAMES = {
  en: {
    power: 'Power',
    mode: 'Screen',
    playback_state: 'Playback',
    volume: 'Volume',
    mute: 'Mute',
    title: 'Title',
    artist: 'Subtitle',
    artwork: 'Artwork',
    duration: 'Duration',
    position: 'Position',
    play: 'Play',
    pause: 'Pause',
    stop: 'Stop',
    previous: 'Previous',
    next: 'Next',
    rewind: 'Rewind',
    forward: 'Fast forward',
    up: 'Up',
    down: 'Down',
    left: 'Left',
    right: 'Right',
    enter: 'OK',
    return: 'Back',
    menu: 'Main menu',
    tools: 'Pop-up menu',
    info: 'Info',
  },
  fr: {
    power: 'Marche',
    mode: 'Écran',
    playback_state: 'Lecture',
    volume: 'Volume',
    mute: 'Muet',
    title: 'Titre',
    artist: 'Sous-titre',
    artwork: 'Affiche',
    duration: 'Durée',
    position: 'Position',
    play: 'Lire',
    pause: 'Pause',
    stop: 'Stop',
    previous: 'Précédent',
    next: 'Suivant',
    rewind: 'Retour rapide',
    forward: 'Avance rapide',
    up: 'Haut',
    down: 'Bas',
    left: 'Gauche',
    right: 'Droite',
    enter: 'OK',
    return: 'Retour',
    menu: 'Menu principal',
    tools: 'Menu contextuel',
    info: 'Infos',
  },
  de: {
    power: 'Ein/Aus',
    mode: 'Bildschirm',
    playback_state: 'Wiedergabe',
    volume: 'Lautstärke',
    mute: 'Stumm',
    title: 'Titel',
    artist: 'Untertitel',
    artwork: 'Cover',
    duration: 'Dauer',
    position: 'Position',
    play: 'Abspielen',
    pause: 'Pause',
    stop: 'Stopp',
    previous: 'Zurück',
    next: 'Weiter',
    rewind: 'Rücklauf',
    forward: 'Vorlauf',
    up: 'Hoch',
    down: 'Runter',
    left: 'Links',
    right: 'Rechts',
    enter: 'OK',
    return: 'Zurück-Taste',
    menu: 'Hauptmenü',
    tools: 'Kontextmenü',
    info: 'Info',
  },
  es: {
    power: 'Encendido',
    mode: 'Pantalla',
    playback_state: 'Reproducción',
    volume: 'Volumen',
    mute: 'Silencio',
    title: 'Título',
    artist: 'Subtítulo',
    artwork: 'Carátula',
    duration: 'Duración',
    position: 'Posición',
    play: 'Reproducir',
    pause: 'Pausa',
    stop: 'Detener',
    previous: 'Anterior',
    next: 'Siguiente',
    rewind: 'Retroceso rápido',
    forward: 'Avance rápido',
    up: 'Arriba',
    down: 'Abajo',
    left: 'Izquierda',
    right: 'Derecha',
    enter: 'OK',
    return: 'Volver',
    menu: 'Menú principal',
    tools: 'Menú contextual',
    info: 'Información',
  },
};

/** The `mode` text: what the player shows (`player_state`), or that it does not answer. */
export const MODE_LABELS = {
  en: {
    navigator: 'Menu',
    black_screen: 'Black screen',
    file_playback: 'Playing a file',
    dvd_playback: 'Playing a DVD',
    bluray_playback: 'Playing a Blu-ray',
    standby: 'Standby',
    offline: 'Off (not answering)',
  },
  fr: {
    navigator: 'Menu',
    black_screen: 'Écran noir',
    file_playback: "Lecture d'un fichier",
    dvd_playback: "Lecture d'un DVD",
    bluray_playback: "Lecture d'un Blu-ray",
    standby: 'Veille',
    offline: 'Éteint (ne répond pas)',
  },
  de: {
    navigator: 'Menü',
    black_screen: 'Schwarzbild',
    file_playback: 'Datei-Wiedergabe',
    dvd_playback: 'DVD-Wiedergabe',
    bluray_playback: 'Blu-ray-Wiedergabe',
    standby: 'Standby',
    offline: 'Aus (antwortet nicht)',
  },
  es: {
    navigator: 'Menú',
    black_screen: 'Pantalla negra',
    file_playback: 'Reproduciendo un archivo',
    dvd_playback: 'Reproduciendo un DVD',
    bluray_playback: 'Reproduciendo un Blu-ray',
    standby: 'En espera',
    offline: 'Apagado (no responde)',
  },
};

/** Media kinds of the scene triggers. */
export const MEDIA_LABELS = {
  en: { video: 'Video', audio: 'Audio' },
  fr: { video: 'Vidéo', audio: 'Audio' },
  de: { video: 'Video', audio: 'Audio' },
  es: { video: 'Vídeo', audio: 'Audio' },
};

/** Error messages (shown in red), by code. `{name}`: the player. */
export const ERRORS = {
  unknown_device: {
    en: 'This Dune HD player is not configured in the integration anymore.',
    fr: "Ce lecteur Dune HD n'est plus configuré dans l'intégration.",
    de: 'Dieser Dune-HD-Player ist in der Integration nicht mehr eingerichtet.',
    es: 'Este reproductor Dune HD ya no está configurado en la integración.',
  },
  unreachable: {
    en: '{name} does not answer: check that it is on (not in deep standby) and its address.',
    fr: '{name} ne répond pas : vérifiez qu’il est allumé (pas en veille profonde) et son adresse.',
    de: '{name} antwortet nicht: prüfe, ob er eingeschaltet ist (kein Tiefschlaf) und seine Adresse.',
    es: '{name} no responde: compruebe que está encendido (no en espera profunda) y su dirección.',
  },
  invalid: {
    en: '{name} answers, but not like a Dune HD player: check the address and the port.',
    fr: '{name} répond, mais pas comme un lecteur Dune HD : vérifiez l’adresse et le port.',
    de: '{name} antwortet, aber nicht wie ein Dune-HD-Player: prüfe Adresse und Port.',
    es: '{name} responde, pero no como un reproductor Dune HD: compruebe la dirección y el puerto.',
  },
  failed: {
    en: '{name} refused the command (nothing playing, or not supported by this model).',
    fr: '{name} a refusé la commande (rien en lecture, ou non gérée par ce modèle).',
    de: '{name} hat den Befehl abgelehnt (keine Wiedergabe oder von diesem Modell nicht unterstützt).',
    es: '{name} rechazó el comando (nada en reproducción, o no admitido por este modelo).',
  },
  nothing_playing: {
    en: 'Nothing is playing on {name}.',
    fr: "Rien n'est en lecture sur {name}.",
    de: 'Auf {name} läuft gerade nichts.',
    es: 'No se reproduce nada en {name}.',
  },
  no_volume: {
    en: '{name} does not report its volume: its firmware is too old.',
    fr: '{name} ne donne pas son volume : son firmware est trop ancien.',
    de: '{name} meldet seine Lautstärke nicht: seine Firmware ist zu alt.',
    es: '{name} no indica su volumen: su firmware es demasiado antiguo.',
  },
  no_player: {
    en: 'No Dune HD player is configured: type its address in the configuration.',
    fr: 'Aucun lecteur Dune HD configuré : saisissez son adresse dans la configuration.',
    de: 'Kein Dune-HD-Player eingerichtet: gib seine Adresse in der Konfiguration ein.',
    es: 'No hay ningún reproductor Dune HD configurado: introduzca su dirección en la configuración.',
  },
  missing_url: {
    en: 'Type the address of the media to play.',
    fr: "Saisissez l'adresse du média à lire.",
    de: 'Gib die Adresse des abzuspielenden Mediums ein.',
    es: 'Introduzca la dirección del medio que desea reproducir.',
  },
  unknown_key: {
    en: 'Unknown remote control key.',
    fr: 'Touche de télécommande inconnue.',
    de: 'Unbekannte Fernbedienungstaste.',
    es: 'Tecla del mando a distancia desconocida.',
  },
  none_answered: {
    en: 'No Dune HD player answered: {details}.',
    fr: 'Aucun lecteur Dune HD n’a répondu : {details}.',
    de: 'Kein Dune-HD-Player hat geantwortet: {details}.',
    es: 'Ningún reproductor Dune HD respondió: {details}.',
  },
};

/** Success messages (shown in green). */
export const DONE = {
  tested: {
    en: 'Answered: {details}.',
    fr: 'Ont répondu : {details}.',
    de: 'Geantwortet haben: {details}.',
    es: 'Respondieron: {details}.',
  },
  some_failed: {
    en: 'Answered: {details}. Not answering: {failed}.',
    fr: 'Ont répondu : {details}. Ne répondent pas : {failed}.',
    de: 'Geantwortet haben: {details}. Antworten nicht: {failed}.',
    es: 'Respondieron: {details}. No responden: {failed}.',
  },
  done: {
    en: 'Sent to {name}.',
    fr: 'Envoyé à {name}.',
    de: 'An {name} gesendet.',
    es: 'Enviado a {name}.',
  },
};

/** Connection status shown in the Configuration screen. */
export const STATUS = {
  invalid_address: {
    en: 'Address not understood for player {slots}: type an IP address, with :port if not 80.',
    fr: 'Adresse non comprise pour le lecteur {slots} : saisissez une adresse IP, avec :port si ce n’est pas 80.',
    de: 'Adresse für Player {slots} nicht verstanden: gib eine IP-Adresse ein, mit :Port, wenn nicht 80.',
    es: 'Dirección no comprendida para el reproductor {slots}: introduzca una dirección IP, con :puerto si no es el 80.',
  },
};

/**
 * Fills `{name}`-style placeholders in every language.
 *
 * @param {Record<string, string>} text A multi-language text.
 * @param {Record<string, string>} values The values.
 * @returns {Record<string, string>} The filled text.
 */
export function fill(text, values = {}) {
  return Object.fromEntries(
    Object.entries(text).map(([lang, value]) => [
      lang,
      value.replace(/\{(\w+)\}/g, (whole, key) => values[key] ?? whole),
    ]),
  );
}
