import { createHash } from "crypto";
import { createReadStream, createWriteStream } from "fs";
import { mkdir } from "fs/promises";
import { dirname } from "path";
import { pipeline } from "stream/promises";
import { get } from "https";

const request = (url: string, redirects = 0): Promise<NodeJS.ReadableStream> =>
  new Promise((resolve, reject) => {
    get(
      url,
      {
        headers: {
          "User-Agent": "YD-Desktop-App",
        },
      },
      (response) => {
        const location = response.headers.location;
        if (location && [301, 302, 303, 307, 308].includes(response.statusCode ?? 0)) {
          if (redirects > 5) {
            reject(new Error("Too many redirects"));
            return;
          }
          resolve(request(new URL(location, url).toString(), redirects + 1));
          return;
        }

        if ((response.statusCode ?? 500) >= 400) {
          reject(new Error(`Download failed with HTTP ${response.statusCode}`));
          return;
        }

        resolve(response);
      },
    ).on("error", reject);
  });

const sha256Of = async (filePath: string) => {
  const hash = createHash("sha256");
  await pipeline(createReadStream(filePath), hash);
  return hash.digest("hex");
};

export const downloadFile = async (url: string, outputPath: string, sha256: string | null = null) => {
  await mkdir(dirname(outputPath), { recursive: true });
  const stream = await request(url);
  await pipeline(stream, createWriteStream(outputPath));
  if (sha256 && (await sha256Of(outputPath)) !== sha256) {
    throw new Error(`Checksum mismatch for ${url}`);
  }
};
