const { execFile } = require("child_process");
const https = require("https");
const { promisify } = require("util");

const execFileAsync = promisify(execFile);

async function checkFFmpegVersion(ffmpegPath) {
  try {
    // Get current version
    const { stderr } = await execFileAsync(ffmpegPath, ["-version"]);
    const currentVersion =
      stderr.split("\n")[0].match(/version\s+([\d.]+)/i)?.[1] || "0.0.0";

    // Get latest version from GitHub API
    const latestVersion = await new Promise((resolve, reject) => {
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
              const version = release.tag_name.replace(/^n/, "");
              resolve(version);
            } catch (error) {
              reject(error);
            }
          });
        })
        .on("error", reject);
    });

    return {
      current: currentVersion,
      latest: latestVersion,
      needsUpdate: compareVersions(currentVersion, latestVersion) < 0,
    };
  } catch (error) {
    console.error("Error checking FFmpeg version:", error);
    throw error;
  }
}

function compareVersions(a, b) {
  const aParts = a.split(".").map(Number);
  const bParts = b.split(".").map(Number);

  for (let i = 0; i < Math.max(aParts.length, bParts.length); i++) {
    const aPart = aParts[i] || 0;
    const bPart = bParts[i] || 0;
    if (aPart !== bPart) return aPart - bPart;
  }
  return 0;
}

module.exports = { checkFFmpegVersion };
