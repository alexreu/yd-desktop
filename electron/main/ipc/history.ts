import { ipcMain } from "electron";
import { ipcChannels } from "../../shared/channels";
import { clearDownloadHistory, getDownloadHistory } from "../services/history-service";

export const registerHistoryIpc = () => {
  ipcMain.handle(ipcChannels.getDownloadHistory, () => getDownloadHistory());
  ipcMain.handle(ipcChannels.clearDownloadHistory, () => clearDownloadHistory());
};
