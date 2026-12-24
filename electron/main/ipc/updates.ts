import { ipcMain, type BrowserWindow } from "electron";
import { ipcChannels } from "../../shared/channels";
import { checkForUpdates, initAutoUpdater, quitAndInstall } from "../services/update-service";

export const registerUpdatesIpc = (getWindow: () => BrowserWindow | null) => {
  initAutoUpdater(getWindow);

  ipcMain.handle(ipcChannels.checkForUpdates, (event) => {
    if (event.sender.id !== getWindow()?.webContents.id) throw new Error("Unauthorized update request");
    return checkForUpdates();
  });

  ipcMain.handle(ipcChannels.installUpdate, (event) => {
    if (event.sender.id !== getWindow()?.webContents.id) throw new Error("Unauthorized update request");
    quitAndInstall();
  });
};
