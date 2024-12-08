const https = require("https");
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const FFMPEG_URLS = {
  win32:
    "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip",
  darwin: "https://evermeet.cx/ffmpeg/getrelease/zip",
  linux:
    "https://johnvansickle.com/ffmpeg/releases/ffmpeg-release-amd64-static.tar.xz",
};

const VERSION_FILE = "version.json";

async function downloadFFmpeg() {
  const platform = process.platform;
  const resourceDir = path.join(
    __dirname,
    "..",
    "resources",
    "ffmpeg",
    platform
  );

  // Create directories if they don't exist
  if (!fs.existsSync(resourceDir)) {
    fs.mkdirSync(resourceDir, { recursive: true });
  }

  console.log(`Downloading FFmpeg for ${platform}...`);

  // Download and extract FFmpeg based on platform
  const url = FFMPEG_URLS[platform];
  const tempFile = path.join(
    resourceDir,
    `ffmpeg-temp.${platform === "win32" ? "zip" : "tar.xz"}`
  );

  await new Promise((resolve, reject) => {
    https
      .get(url, (response) => {
        const file = fs.createWriteStream(tempFile);
        response.pipe(file);
        file.on("finish", () => {
          file.close();
          resolve();
        });
      })
      .on("error", reject);
  });

  // Extract the downloaded file
  if (platform === "win32") {
    execSync(
      `powershell Expand-Archive -Path "${tempFile}" -DestinationPath "${resourceDir}" -Force`
    );
  } else {
    execSync(`tar -xf "${tempFile}" -C "${resourceDir}"`);
  }

  // Clean up
  fs.unlinkSync(tempFile);
  console.log("FFmpeg download and extraction complete!");

  // Save version information
  const versionInfo = {
    version: await getLatestFFmpegVersion(),
    lastUpdated: new Date().toISOString(),
  };

  fs.writeFileSync(
    path.join(resourceDir, VERSION_FILE),
    JSON.stringify(versionInfo, null, 2)
  );
}

async function getLatestFFmpegVersion() {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: "api.github.com",
      path: "/repos/FFmpeg/FFmpeg/releases/latest",
      headers: {
        "User-Agent": "YD-Desktop-App",
      },
    };

    https
      .get(options, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            const release = JSON.parse(data);
            resolve(release.tag_name.replace(/^n/, ""));
          } catch (error) {
            reject(error);
          }
        });
      })
      .on("error", reject);
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = downloadFFmpeg;
} else if (typeof window !== "undefined") {
  window.downloadFFmpeg = downloadFFmpeg;
}

// Run if called directly
if (require.main === module) {
  downloadFFmpeg().catch(console.error);
}
