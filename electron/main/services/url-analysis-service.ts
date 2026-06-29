import { get } from "https";
import type { UrlAnalysis } from "../../shared/types";

type OEmbedResponse = {
  title?: string;
  thumbnail_url?: string;
};

const getJson = <T>(url: string): Promise<T> =>
  new Promise((resolve, reject) => {
    get(url, { headers: { "User-Agent": "YD-Desktop-App" } }, (response) => {
      if ((response.statusCode ?? 500) >= 400) {
        response.resume();
        reject(new Error(`Request failed with HTTP ${response.statusCode}`));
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
    }).on("error", reject);
  });

const parseUrlParts = (rawUrl: string) => {
  const url = new URL(rawUrl);
  const playlistId = url.searchParams.get("list");
  const videoId = url.hostname === "youtu.be" ? url.pathname.replace(/^\//, "") : url.searchParams.get("v");
  const isPlaylist = url.pathname.includes("/playlist") || (Boolean(playlistId) && !videoId);
  return { videoId, playlistId, isPlaylist };
};

/**
 * Analyse a YouTube URL through the public oEmbed endpoint. This is near-instant
 * (~200ms) and avoids the slow yt-dlp metadata extraction entirely.
 */
export const analyzeUrl = async (rawUrl: string): Promise<UrlAnalysis> => {
  const { videoId, isPlaylist } = parseUrlParts(rawUrl);

  const oembed = await getJson<OEmbedResponse>(
    `https://www.youtube.com/oembed?url=${encodeURIComponent(rawUrl)}&format=json`,
  ).catch(() => null);

  const thumbnail = oembed?.thumbnail_url ?? (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);

  return {
    url: rawUrl,
    type: isPlaylist ? "playlist" : videoId ? "video" : "unknown",
    title: oembed?.title ?? null,
    itemCount: null,
    durationSeconds: null,
    thumbnail,
  };
};
