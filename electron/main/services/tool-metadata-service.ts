import { get } from "https";
import {
  latestReleaseUrl,
  resolveToolDownload,
  resolveYtDlpZipapp,
  type Release,
  type RemoteFile,
  type ToolDownload,
} from "../../shared/tool-releases";
import type { ToolName } from "../../shared/types";
import { getPlatformKey } from "./path-service";

export type LatestTool = {
  download: ToolDownload;
  zipapp: RemoteFile | null;
};

const getJson = <T>(url: string): Promise<T> =>
  new Promise((resolve, reject) => {
    get(
      url,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "YD-Desktop-App",
        },
      },
      (response) => {
        if ((response.statusCode ?? 500) >= 400) {
          response.resume();
          reject(new Error(`GitHub API responded with HTTP ${response.statusCode}`));
          return;
        }
        let data = "";
        response.on("data", (chunk) => {
          data += chunk;
        });
        response.on("end", () => {
          try {
            resolve(JSON.parse(data) as T);
          } catch (error) {
            reject(error);
          }
        });
      },
    ).on("error", reject);
  });

export const getLatestTool = async (tool: ToolName): Promise<LatestTool> => {
  const release = await getJson<Release>(latestReleaseUrl(tool));
  return {
    download: resolveToolDownload(tool, getPlatformKey(), release),
    zipapp: tool === "yt-dlp" ? resolveYtDlpZipapp(release) : null,
  };
};
