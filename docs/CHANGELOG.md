# Changelog

Format : [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/).

## [Unreleased]

## [1.1.0] - 2026-12-24

### Ajouté

- yt-dlp dispose d'un moteur JavaScript, celui d'Electron, comme YouTube l'exige désormais. Voir [ADR 0002](adr/0002-electron-moteur-javascript.md).
- Les échecs sont expliqués en français (vidéo privée, indisponible, refus de YouTube, pas de connexion…).
- Une playlist en partie ratée le dit : nombre de pistes en échec et raison, dans l'app et dans l'historique.

### Modifié

- Electron 28 → 45. macOS 13 minimum.
- Le M4A est repris tel quel de YouTube au lieu d'être réencodé : plus rapide, fichier plus léger, sans perte.
- La piste stéréo est préférée à la piste 5.1.
- Outils de build à jour (Vite 8, electron-vite 6, electron-builder 26).

### Corrigé

- Convertir une vidéo en MP3 ou WAV pouvait effacer le M4A de la même vidéo déjà présent dans le dossier.
- Le nombre de pistes téléchargées était faux quand aucune conversion n'était nécessaire.
- Un téléchargement annulé ou raté ne laisse plus de fichiers de travail dans le dossier.

### Sécurité

- Seuls les liens `https` s'ouvrent dans le navigateur.
- `pnpm audit` : de 188 alertes à 6, toutes dans l'outil de fabrication des installateurs.

## [1.0.4] - 2026-12-24

### Ajouté

- CI sur chaque PR (macOS, Windows, Linux) : tests, typecheck, build et exécution réelle des outils embarqués.
- `tools:download` lance `ffmpeg` et `yt-dlp` après téléchargement : un binaire cassé bloque la publication.
- Vérification SHA-256 de `ffmpeg` et `yt-dlp` avant installation.

### Modifié

- FFmpeg vient de `jellyfin/jellyfin-ffmpeg` sur tous les systèmes, en version native sur Apple Silicon. macOS 12 minimum. Voir [ADR 0001](adr/0001-source-ffmpeg-jellyfin.md).
- Le développement demande Node 22.18 ou plus.

### Corrigé

- Windows et Linux : FFmpeg était livré sans ses bibliothèques, aucune conversion n'aboutissait.
- macOS : la source de FFmpeg (evermeet.cx) a fermé, ce qui bloquait la fabrication de l'app et la mise à jour des outils.
- Windows : la mise à jour de yt-dlp n'était pas utilisée par les téléchargements.
- Windows : l'extraction des outils ne passe plus par PowerShell, qui pouvait échouer sans le signaler.
- Un outil mis à jour par l'utilisateur ne masque plus une version embarquée plus récente.
- L'échec d'un outil n'empêche plus la mise à jour de l'autre.
- macOS : la fenêtre restait vide après fermeture puis réouverture.
- Fermer la fenêtre pendant un téléchargement ne provoque plus d'erreur ; la progression revient à la réouverture.
- L'aperçu YouTube restait noir.
- Le format affiché au lancement n'était pas celui utilisé.
