const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const child_process = require("child_process");
const path = require("path");
const { download } = require("electron-dl");
const electronReload = require("electron-reload");

electronReload(__dirname);

const createWindow = () => {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });

  win.loadFile("./app/index.html");

  ipcMain.on("download", (event, info) => {
    download(BrowserWindow.getFocusedWindow(), info.url, info.properties).then(
      (dl) => win.webContents.send("download complete", dl.getSavePath())
    );
  });
  if (module.hot) {
    module.hot.accept();
  }
};

app.whenReady().then(() => {
  createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
