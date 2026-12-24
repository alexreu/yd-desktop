# Youtube Sounds Downloader

A clean, cross-platform desktop app to download audio from YouTube videos and playlists. Paste a URL, preview the video, pick a format, and get a tidy audio file — no command line, no Python install required.

Built with Electron + React + TypeScript. It bundles [`yt-dlp`](https://github.com/yt-dlp/yt-dlp), [`ffmpeg`](https://ffmpeg.org/) and a standalone Python runtime, so it works out of the box.

![Youtube Sounds Downloader screenshot](./docs/screenshot.png)

> ⚠️ **Legal notice** — Only download content you have the right to (e.g. your own uploads, Creative Commons, or public-domain media). Respect YouTube's Terms of Service and the copyright laws of your country. This project is provided for personal and educational use; you are responsible for how you use it.

## Features

- 🎵 **Audio download** in MP3, M4A or WAV (best available quality).
- 📋 **Playlist support** with real per-track progress (track N / M) and a global progress bar.
- ⚡ **Instant URL analysis** via YouTube oEmbed + an inline **video preview** (no slow metadata extraction).
- 🚀 **Fast downloads** — runs the `yt-dlp` Python zipapp through a bundled standalone Python (~1s startup vs ~25s for the standalone binary on macOS), with parallel fragment downloads.
- 🧰 **Bundled tools** (`yt-dlp`, `ffmpeg`, Python) with a one-click **updater** for `yt-dlp`/`ffmpeg`.
- 🗂️ **Duplicate protection** via a per-folder download archive, with an optional **"force re-download"** toggle.
- 🕓 **Download history** (collapsible) and desktop **notifications** (toggleable).
- ⏹️ **Cancel** an in-progress download at any time.
- ⬆️ **Auto-update** — the app checks GitHub Releases on launch, downloads new versions in the background and installs them on restart.

## Download

Grab the latest build for your OS from the [**Releases**](https://github.com/alexreu/yd-desktop/releases) page:

- **macOS 12+** — `.dmg` (Intel + Apple Silicon)
- **Windows** — `Setup.exe` (installer) or portable `.exe`
- **Linux** — `.AppImage`

> Builds are currently unsigned, so on first launch:
> - **macOS**: right-click the app → **Open** (to bypass Gatekeeper).
> - **Windows**: click **More info → Run anyway** on the SmartScreen prompt.

## Usage

1. Paste (or drag & drop) a YouTube video or playlist URL.
2. A preview and title appear automatically.
3. Choose the audio format and the output folder.
4. For playlists, pick **Single video** or **Full playlist**.
5. Click **Download**. Files land in your chosen folder; re-runs skip already-downloaded items.

## Tech stack

- **Electron 28**, **React 18**, **TypeScript**
- **electron-vite** (build), **electron-builder** (packaging)
- **Tailwind CSS** + **shadcn/ui** (Radix) components
- **yt-dlp** + **ffmpeg** ([jellyfin-ffmpeg](https://github.com/jellyfin/jellyfin-ffmpeg) builds) + **python-build-standalone** (bundled per platform)

The codebase follows a Feature-Sliced-style layout, with a hardened Electron main process (context isolation, CSP, IPC sender checks).

## Development

Requirements: **Node 22.18+** and **pnpm 9+**.

```bash
pnpm install
pnpm run tools:download   # fetch yt-dlp, ffmpeg and Python for your platform
pnpm dev                  # start the app in development
```

Useful scripts:

```bash
pnpm run typecheck        # TypeScript checks
pnpm test                 # unit tests
pnpm run build:app        # typecheck + bundle (no installer)
```

## Building installers

Each command downloads the right tools, builds the app, and produces an installer:

```bash
pnpm run build:mac        # macOS .dmg (x64 + arm64)
pnpm run build:win        # Windows installer + portable
pnpm run build:linux      # Linux .AppImage
```

## Releases (CI)

A GitHub Actions workflow (`.github/workflows/release.yml`) builds macOS, Windows and Linux in parallel and publishes a GitHub Release when you push a version tag:

```bash
git tag v1.0.1
git push origin v1.0.1
```

To sign/notarize macOS or sign Windows builds, add the relevant repository secrets (`CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_ID_PASSWORD`, `APPLE_TEAM_ID`) and enable them in the workflow.

## Auto-update

The app uses [`electron-updater`](https://www.electron.build/auto-update) with the GitHub provider. Each release publishes the binaries **and** the metadata files (`latest.yml`, `latest-mac.yml`, `latest-linux.yml`) the updater reads. To ship an update, just bump the version and push a new tag:

```bash
# bump "version" in package.json, then:
git tag v1.0.2
git push origin v1.0.2
```

On the next launch, installed apps detect the new release, download it in the background, and prompt the user to restart and install.

Platform notes:

- **Windows** (NSIS) and **Linux** (AppImage): auto-update works out of the box.
- **macOS**: Squirrel.Mac **requires a signed (and ideally notarized) app**. Unsigned macOS builds cannot auto-update — users must download the new `.dmg` manually until signing is configured. The macOS `zip` target is already built so updates will work as soon as signing is enabled.

## Contributing

Issues and pull requests are welcome. For larger changes, please open an issue first to discuss what you'd like to do.

## License

[MIT](./LICENSE) — see the license file for details.
