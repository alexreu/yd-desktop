import { ipcMain } from "electron";
import { ipcChannels } from "../../shared/channels";
import { getPreferences, updatePreferences } from "../services/preferences-service";

export const registerPreferencesIpc = () => {
  ipcMain.handle(ipcChannels.getPreferences, () => getPreferences());
  ipcMain.handle(ipcChannels.updatePreferences, (_event, preferences: unknown) => updatePreferences(preferences as Parameters<typeof updatePreferences>[0]));
};
