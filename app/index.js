const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const child_process = require("child_process");
const os = require("os");
const { getFfmpegPath } = require("./utils/ffmpeg");

require("@electron/remote/main").initialize();

const createWindow = () => {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });

  require("@electron/remote/main").enable(win.webContents);

  if (process.env.NODE_ENV !== "production") {
    win.loadURL("http://localhost:5173");
    win.webContents.openDevTools();
  } else {
    win.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  // Handle download request
  ipcMain.handle("download-video", async (_event, { url, format }) => {
    try {
      const username = os.userInfo().username;
      const downloadDirectoryPath = path.join(
        os.homedir(),
        "Music",
        "download"
      );
      const configDirectoryPath = path.join(downloadDirectoryPath, "config");

      const ffmpegPath = getFfmpegPath();

      // Construct the download command
      const downloadCommand = `${configDirectoryPath}${path.sep}yt-dlp${
        process.platform === "win32" ? ".exe" : ""
      } --verbose --download-archive ${path.join(
        configDirectoryPath,
        "archive.txt"
      )} --mark-watched --ignore-error -x --audio-quality 0 --ffmpeg-location "${ffmpegPath}" --audio-format ${format} "${url}"`;

      // Execute the download
      const process = child_process.exec(downloadCommand, {
        cwd: downloadDirectoryPath,
      });

      // Track progress through output parsing
      process.stdout.on("data", (data) => {
        // Parse progress from yt-dlp output
        const progressMatch = data
          .toString()
          .match(/\[download\]\s+(\d+\.?\d*)%/);
        if (progressMatch) {
          const progress = parseFloat(progressMatch[1]);
          win.webContents.send("download-progress", progress);
        }
      });

      // Handle completion
      return new Promise((resolve, reject) => {
        process.on("close", (code) => {
          if (code === 0) {
            win.webContents.send("download-complete", downloadDirectoryPath);
            resolve("Download completed successfully");
          } else {
            reject(new Error(`Download failed with code ${code}`));
          }
        });

        process.on("error", (error) => {
          reject(error);
        });
      });
    } catch (error) {
      console.error("Download error:", error);
      throw error;
    }
  });
};

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
