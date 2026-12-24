# 0002 — Electron sert de moteur JavaScript à yt-dlp

- **Statut** : Acceptée
- **Date** : 2026-12-24
- **Décideurs** : Alexandre (+ Claude)

## Contexte

yt-dlp a besoin d'un moteur JavaScript pour lire tous les formats de YouTube. Sans moteur, l'extraction est dépréciée et des téléchargements échouaient au hasard avec une erreur 403.

## Options envisagées

1. **Le binaire Electron de l'app**, lancé avec `ELECTRON_RUN_AS_NODE=1` : rien à embarquer en plus, version mise à jour avec Electron.
2. **Embarquer Deno** : moteur conseillé par yt-dlp, mais un binaire lourd de plus par système, à suivre et à vérifier.
3. **Embarquer QuickJS** : léger, mais plus lent et encore un binaire à suivre.

## Décision

Le binaire Electron de l'app. Si yt-dlp ne peut pas l'utiliser, il continue sans moteur, comme avant.

## Conséquences

- L'option `runAsNode` d'Electron (fuse) doit rester active.
- Electron doit rester sur une version de Node acceptée par yt-dlp. La CI le vérifie sur les trois systèmes.
- À revoir si yt-dlp retire la prise en charge de Node.
