import { app } from "electron";
import { join } from "path";
import type { UserPreferences } from "../../shared/types";
import { getDefaultOutputDirectory } from "./path-service";
import { readJson, writeJson } from "./json-store-service";

const preferencesPath = () => join(app.getPath("userData"), "preferences.json");

export const getDefaultPreferences = (): UserPreferences => ({
  outputDirectory: getDefaultOutputDirectory(),
  format: "m4a",
  playlistMode: "video",
  notificationsEnabled: true,
});

export const getPreferences = async (): Promise<UserPreferences> => ({
  ...getDefaultPreferences(),
  ...(await readJson<Partial<UserPreferences>>(preferencesPath(), {})),
});

export const updatePreferences = async (preferences: Partial<UserPreferences>): Promise<UserPreferences> => {
  const nextPreferences = {
    ...(await getPreferences()),
    ...preferences,
  };
  return writeJson(preferencesPath(), nextPreferences);
};
