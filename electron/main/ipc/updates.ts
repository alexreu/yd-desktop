import { ipcMain, type BrowserWindow } from "electron";
import { ipcChannels } from "../../shared/channels";
import { checkForUpdates, initAutoUpdater, quitAndInstall } from "../services/update-service";

export const registerUpdatesIpc = (window: BrowserWindow) => {
  initAutoUpdater(window);

  ipcMain.handle(ipcChannels.checkForUpdates, (event) => {
    if (event.sender.id !== window.webContents.id) throw new Error("Unauthorized update request");
    return checkForUpdates();
  });

  ipcMain.handle(ipcChannels.installUpdate, (event) => {
    if (event.sender.id !== window.webContents.id) throw new Error("Unauthorized update request");
    quitAndInstall();
  });
};
