# 0001 — FFmpeg vient de jellyfin-ffmpeg

- **Statut** : Acceptée
- **Date** : 2026-12-24
- **Décideurs** : Alexandre (+ Claude)

## Contexte

evermeet.cx, la source de FFmpeg pour macOS, répond `410 Gone` depuis la fermeture de son API. BtbN, la source pour Windows et Linux, publie des dizaines de variantes sous une version unique nommée `latest` : la 1.0.3 a embarqué la variante `shared`, qui ne démarre pas sans ses bibliothèques, et l'app ne pouvait jamais savoir que FFmpeg était périmé.

## Options envisagées

1. **jellyfin/jellyfin-ffmpeg** : une seule source pour les trois systèmes, binaires autonomes, natif Apple Silicon, versions numérotées, empreintes fournies par GitHub. Inclut des correctifs propres à Jellyfin, sans effet sur l'audio.
2. **eugeneware/ffmpeg-static** : couvre aussi les trois systèmes, mais reste à FFmpeg 6.1.
3. **Garder BtbN et trouver une autre source pour macOS** : deux sources à suivre, et toujours pas de numéro de version chez BtbN.

## Décision

jellyfin-ffmpeg partout, décrit à un seul endroit (`electron/shared/tool-releases.ts`) pour l'app et pour le script de build.

## Conséquences

- Les versions de FFmpeg se comparent : l'app propose les mises à jour et écarte les anciens binaires `latest`.
- macOS 12 devient le minimum.
- Si Jellyfin renomme ses fichiers, `tools:download` échoue avec un message clair au lieu d'embarquer un mauvais binaire.
- À revoir si le projet cesse de publier des versions `portable`.
