import { app } from "electron";
import { join } from "path";
import type { DownloadHistoryItem } from "../../shared/types";
import { readJson, writeJson } from "./json-store-service";

const historyPath = () => join(app.getPath("userData"), "download-history.json");
const maxHistoryItems = 30;

export const getDownloadHistory = async (): Promise<DownloadHistoryItem[]> => readJson<DownloadHistoryItem[]>(historyPath(), []);

export const addDownloadHistoryItem = async (item: DownloadHistoryItem): Promise<DownloadHistoryItem[]> => {
  const history = await getDownloadHistory();
  return writeJson(historyPath(), [item, ...history].slice(0, maxHistoryItems));
};

export const clearDownloadHistory = async (): Promise<DownloadHistoryItem[]> => writeJson(historyPath(), []);
