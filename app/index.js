const { app, BrowserWindow, dialog } = require('electron');
const child_process = require("child_process");
const path = require('path');

const createWindow = () => {
    const win = new BrowserWindow({
      width: 1200,
      height: 800,
      webPreferences: {
        nodeIntegration: true,
        preload: path.join(__dirname, 'preload.js')
      }
    })
  
    win.loadFile('./app/index.html');
    win.webContents.openDevTools();
};

app.whenReady().then(() => {
createWindow()
});

app.on('window-all-closed', () => {
if (process.platform !== 'darwin') app.quit()
})