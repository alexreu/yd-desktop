import { ipcMain } from "electron";
import { ipcChannels } from "../../shared/channels";
import { checkToolsStatus, updateTools } from "../services/tools-service";

export const registerToolsIpc = () => {
  ipcMain.handle(ipcChannels.checkToolsStatus, () => checkToolsStatus());
  ipcMain.handle(ipcChannels.updateTools, () => updateTools());
};
