# Dune HD

Suivez et pilotez vos lecteurs multimédias **Dune HD** depuis Gladys, sur votre réseau local, par leur protocole
documenté IP Control : lecture en cours, volume, marche/veille, touches de télécommande, scènes au début ou à la fin
d'un film.

> Développée sans le matériel, d'après la documentation du protocole : vos retours sont les bienvenus sur le forum
> Gladys.

## Ce que vous obtenez

Un appareil par lecteur, avec :

- **Marche** : allumé / en veille. Un lecteur en veille profonde (hors tension) ne répond plus au réseau : il
  apparaît éteint et ne se réveille que par sa télécommande ou son bouton.
- **Écran** : ce que le lecteur affiche (menu, écran noir, lecture d'un fichier, d'un DVD ou d'un Blu-ray, veille,
  éteint).
- **Lecteur de musique de Gladys 5.3** : lecture (lire, pause, stop), titre, sous-titre, affiche, durée et position
  (déplacement), volume et muet. Le bloc « Musique » du tableau de bord l'affiche comme tout lecteur.
- **Touches de télécommande** en boutons : lire, pause, stop, précédent, suivant, retour et avance rapides, flèches,
  OK, retour, menu principal, menu contextuel, infos.

Le lecteur est lu toutes les 5 secondes ; seul ce qui change est envoyé à Gladys.

## Configuration

1. Sur chaque lecteur, relevez son adresse IP dans **Réglages → Informations** et, de préférence, réservez-la dans
   votre box (DHCP).
2. Dans Gladys, ouvrez la **Configuration** de l'intégration et saisissez l'adresse de trois lecteurs au plus. Un
   modèle ATV certifié Google (Homatics, BOXY…) utilise le port 11080 : saisissez `adresse:11080` ; sur ces modèles,
   seule l'application Dune HD Media Center répond.
3. Choisissez la **langue des noms** (fonctionnalités, textes), puis enregistrez. Cliquez sur **Tester les
   lecteurs**.
4. Dans **Découverte**, ajoutez les lecteurs à Gladys.

Rien à activer : le protocole ne demande ni compte ni mot de passe. Le volume et le muet demandent un firmware de
2011 ou plus récent (protocole 2) ; le nom du modèle, les titres et l'affiche un firmware de 2019 ou plus récent
(protocole 5).

## Actions

- **Tester les lecteurs** : interroge chaque lecteur configuré et affiche son modèle et son firmware, ou ceux qui
  ne répondent pas.

## Scènes

Déclencheurs :

- **Lecture démarrée** : le lecteur lance un film, un fichier, un flux ou un disque, ou passe au suivant. Filtre par
  lecteur et par média (vidéo, audio). Variables : titre, média, nom du lecteur.
- **Lecture terminée** : le lecteur quitte la lecture (fin du film, arrêt, retour au menu, mise en veille). Mêmes
  filtres et variables.

Actions :

- **Lire un média** : lance un média d'après son adresse sur le lecteur, par exemple `smb://nas/Films/film.mkv`,
  `nfs://192.168.1.5:/volume1/Films:/film.mkv` ou un flux radio `http://…`.
- **Appuyer sur une touche** : envoie une touche de la télécommande Dune HD (allumer, mettre en veille, piste audio,
  sous-titres, zoom…).

Une scène qui lance une lecture quand une lecture démarre tourne en boucle : filtrez-la.

## Tableau de bord

Le widget **Dune HD** montre ce que le lecteur affiche ou lit, la position, le volume, et quatre boutons par
priorité : lecture/pause, stop et volume pendant une lecture, sinon volume et marche/veille. Chaque groupe de
boutons peut être masqué dans les réglages du widget.

## Dépannage

- **Éteint (ne répond pas)** : le lecteur est en veille profonde, débranché, ou son adresse a changé. Vérifiez-la
  dans **Réglages → Informations** et dans la configuration.
- **Le volume reste vide** : le firmware est trop ancien pour le donner (protocole 1), ou le lecteur ne le donne que
  pendant une lecture (protocoles 2 à 4).
- **Pas de titre, toujours « vidéo »** : un firmware d'avant 2011 (protocole 1) ne donne ni le fichier ni les
  titres ; le passage au fichier suivant n'est pas vu non plus.
- **Une touche ne fait rien** : les touches partent comme les codes infrarouges de la télécommande ; certaines
  n'agissent que sur certains écrans ou modèles.
- Plus de détails dans les journaux : démarrez l'intégration avec `LOG_LEVEL=debug`.
