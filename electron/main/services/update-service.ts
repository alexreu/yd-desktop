import { app, type BrowserWindow } from "electron";
import pkg from "electron-updater";
import { ipcChannels } from "../../shared/channels";
import type { AppUpdateState } from "../../shared/types";

const { autoUpdater } = pkg;

let configured = false;
let lastState: AppUpdateState = { status: "idle" };

const broadcast = (window: BrowserWindow, state: AppUpdateState) => {
  lastState = state;
  if (!window.isDestroyed()) {
    window.webContents.send(ipcChannels.updateStatus, state);
  }
};

export const initAutoUpdater = (window: BrowserWindow) => {
  if (configured) return;
  configured = true;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.logger = null;

  autoUpdater.on("checking-for-update", () => broadcast(window, { status: "checking" }));
  autoUpdater.on("update-available", (info) => broadcast(window, { status: "available", version: info.version }));
  autoUpdater.on("update-not-available", () => broadcast(window, { status: "not-available" }));
  autoUpdater.on("download-progress", (progress) =>
    broadcast(window, { status: "downloading", percent: Math.round(progress.percent), version: lastState.status === "available" ? lastState.version : "" }),
  );
  autoUpdater.on("update-downloaded", (info) => broadcast(window, { status: "downloaded", version: info.version }));
  autoUpdater.on("error", (error) => broadcast(window, { status: "error", message: error?.message ?? "Update error" }));
};

// Auto-update only works in a packaged, code-signed build. macOS additionally
// requires a valid signature for Squirrel.Mac; unsigned macOS builds will emit
// an error that we surface but otherwise ignore.
export const checkForUpdates = async () => {
  if (!app.isPackaged) return;
  try {
    await autoUpdater.checkForUpdates();
  } catch {
    // Swallowed: error events are already forwarded to the renderer.
  }
};

export const quitAndInstall = () => {
  if (!app.isPackaged) return;
  autoUpdater.quitAndInstall();
};
