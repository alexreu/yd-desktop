import { Notification, ipcMain, type BrowserWindow } from "electron";
import { randomUUID } from "crypto";
import { ipcChannels } from "../../shared/channels";
import { cancelDownload, downloadAudio } from "../services/download-service";
import { addDownloadHistoryItem } from "../services/history-service";
import { getPreferences, updatePreferences } from "../services/preferences-service";
import { analyzeUrl } from "../services/url-analysis-service";
import { parseDownloadAudioInput } from "../validation/download-input";

export const registerDownloadIpc = (getWindow: () => BrowserWindow | null) => {
  const assertAuthorizedSender = (senderId: number) => {
    if (senderId !== getWindow()?.webContents.id) {
      throw new Error("Unauthorized download request");
    }
  };

  // The window can be closed (and reopened on macOS) while a download is running.
  const send = (channel: string, payload: unknown) => getWindow()?.webContents.send(channel, payload);

  ipcMain.handle(ipcChannels.downloadAudio, async (event, payload: unknown) => {
    assertAuthorizedSender(event.sender.id);

    const input = parseDownloadAudioInput(payload);
    const baseHistoryItem = {
      id: randomUUID(),
      url: input.url,
      title: input.title ?? null,
      format: input.format,
      playlistMode: input.playlistMode,
      outputDirectory: input.outputDirectory,
      createdAt: new Date().toISOString(),
    };

    void updatePreferences({
      outputDirectory: input.outputDirectory,
      format: input.format,
      playlistMode: input.playlistMode,
    });

    try {
      const result = await downloadAudio(input, (progress) => {
        send(ipcChannels.downloadProgress, progress);
      });
      await addDownloadHistoryItem({
        ...baseHistoryItem,
        status: "completed",
        ...(result.failedCount > 0 ? { errorMessage: `${result.failedCount} en échec : ${result.failureReason}` } : {}),
      });
      const preferences = await getPreferences();
      if (preferences.notificationsEnabled && Notification.isSupported()) {
        new Notification({ title: "Téléchargement terminé", body: input.outputDirectory }).show();
      }
      send(ipcChannels.downloadComplete, result);
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Download failed";
      const cancelled = message === "Download cancelled by user";
      await addDownloadHistoryItem({
        ...baseHistoryItem,
        status: cancelled ? "cancelled" : "failed",
        ...(cancelled ? {} : { errorMessage: message }),
      });
      send(ipcChannels.downloadError, message);
      throw error;
    }
  });

  ipcMain.handle(ipcChannels.analyzeUrl, async (event, url: unknown) => {
    assertAuthorizedSender(event.sender.id);
    if (typeof url !== "string") throw new Error("Invalid URL");
    return analyzeUrl(url);
  });

  ipcMain.handle(ipcChannels.cancelDownload, (event) => {
    assertAuthorizedSender(event.sender.id);
    return cancelDownload();
  });
};
