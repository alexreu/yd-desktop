import { app, type BrowserWindow } from "electron";
import pkg from "electron-updater";
import { ipcChannels } from "../../shared/channels";
import type { AppUpdateState } from "../../shared/types";

const { autoUpdater } = pkg;

let configured = false;
let lastState: AppUpdateState = { status: "idle" };

type GetWindow = () => BrowserWindow | null;

const broadcast = (getWindow: GetWindow, state: AppUpdateState) => {
  lastState = state;
  getWindow()?.webContents.send(ipcChannels.updateStatus, state);
};

export const initAutoUpdater = (getWindow: GetWindow) => {
  if (configured) return;
  configured = true;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.logger = null;

  autoUpdater.on("checking-for-update", () => broadcast(getWindow, { status: "checking" }));
  autoUpdater.on("update-available", (info) => broadcast(getWindow, { status: "available", version: info.version }));
  autoUpdater.on("update-not-available", () => broadcast(getWindow, { status: "not-available" }));
  autoUpdater.on("download-progress", (progress) =>
    broadcast(getWindow, { status: "downloading", percent: Math.round(progress.percent), version: lastState.status === "available" ? lastState.version : "" }),
  );
  autoUpdater.on("update-downloaded", (info) => broadcast(getWindow, { status: "downloaded", version: info.version }));
  autoUpdater.on("error", (error) => broadcast(getWindow, { status: "error", message: error?.message ?? "Update error" }));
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
