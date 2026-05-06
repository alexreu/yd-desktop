import { app } from "electron";
import { join } from "path";

export const getPlatformKey = () => {
  const arch = process.arch === "arm64" ? "arm64" : "x64";
  return `${process.platform}-${arch}`;
};

export const getDefaultOutputDirectory = () => join(app.getPath("music"), "Youtube Sounds Downloader");

export const getBundledToolsDirectory = () => {
  const basePath = app.isPackaged ? process.resourcesPath : join(app.getAppPath(), "resources");
  return join(basePath, "tools", getPlatformKey());
};

export const getUserToolsDirectory = () => join(app.getPath("userData"), "tools", getPlatformKey());
