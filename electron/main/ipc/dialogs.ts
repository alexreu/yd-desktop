import { dialog, ipcMain, shell } from "electron";
import { ipcChannels } from "../../shared/channels";
import { getDefaultOutputDirectory } from "../services/path-service";

export const registerDialogIpc = () => {
  ipcMain.handle(ipcChannels.getDefaultOutputDirectory, () => getDefaultOutputDirectory());

  ipcMain.handle(ipcChannels.selectOutputDirectory, async (_event, currentPath?: string) => {
    const result = await dialog.showOpenDialog({
      defaultPath: currentPath || getDefaultOutputDirectory(),
      properties: ["openDirectory", "createDirectory"],
      title: "Choose output directory",
    });

    return result.canceled ? null : result.filePaths[0] ?? null;
  });

  ipcMain.handle(ipcChannels.openPath, async (_event, path: string) => shell.openPath(path));
};
