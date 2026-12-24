import { app, BrowserWindow, Menu, shell, session, type MenuItemConstructorOptions } from "electron";
import { join } from "path";
import { registerDialogIpc } from "./ipc/dialogs";
import { registerDownloadIpc } from "./ipc/downloads";
import { registerHistoryIpc } from "./ipc/history";
import { registerPreferencesIpc } from "./ipc/preferences";
import { registerToolsIpc } from "./ipc/tools";
import { registerUpdatesIpc } from "./ipc/updates";
import { cancelDownload } from "./services/download-service";
import { checkForUpdates } from "./services/update-service";

const isDev = !app.isPackaged;

const getRendererUrl = () => process.env.ELECTRON_RENDERER_URL ?? "http://localhost:5173";

const installCsp = () => {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    // Only the app's own document gets this policy: applied to the YouTube embed,
    // it would block the player's scripts and leave the preview black.
    if (details.resourceType !== "mainFrame") {
      callback({});
      return;
    }

    const devPolicy = [
      "default-src 'self' http://localhost:5173 ws://localhost:5173",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' http://localhost:5173",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: https:",
      "frame-src https://www.youtube.com https://www.youtube-nocookie.com",
      "connect-src 'self' http://localhost:5173 ws://localhost:5173",
    ].join("; ");

    const prodPolicy = [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: https:",
      "frame-src https://www.youtube.com https://www.youtube-nocookie.com",
      "connect-src 'self'",
    ].join("; ");

    const responseHeaders = { ...details.responseHeaders };
    for (const key of Object.keys(responseHeaders)) {
      if (key.toLowerCase() === "content-security-policy") {
        delete responseHeaders[key];
      }
    }

    callback({
      responseHeaders: {
        ...responseHeaders,
        "Content-Security-Policy": [isDev ? devPolicy : prodPolicy],
      },
    });
  });
};

// YouTube refuses to play embeds that send no referrer, which is the case of file://
// pages. Its terms ask desktop apps to identify themselves with their app id.
const installEmbedReferrer = () => {
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ["https://www.youtube-nocookie.com/embed/*"] },
    (details, callback) => {
      callback({ requestHeaders: { ...details.requestHeaders, Referer: "https://com.alexdevlab.yd" } });
    },
  );
};

const installContextMenu = (window: BrowserWindow) => {
  window.webContents.on("context-menu", (_event, params) => {
    const { editFlags, isEditable, selectionText } = params;
    const hasSelection = selectionText.trim().length > 0;

    const template: MenuItemConstructorOptions[] = [];

    if (isEditable) {
      template.push(
        { role: "cut", label: "Couper", enabled: editFlags.canCut },
        { role: "copy", label: "Copier", enabled: editFlags.canCopy },
        { role: "paste", label: "Coller", enabled: editFlags.canPaste },
        { type: "separator" },
        { role: "selectAll", label: "Tout sélectionner", enabled: editFlags.canSelectAll },
      );
    } else if (hasSelection) {
      template.push({ role: "copy", label: "Copier", enabled: editFlags.canCopy });
    }

    if (template.length === 0) return;

    Menu.buildFromTemplate(template).popup({ window });
  });
};

let mainWindow: BrowserWindow | null = null;

const getMainWindow = () => (mainWindow?.isDestroyed() ? null : mainWindow);

// Handlers are global to the process: register them once, not once per window.
const registerIpc = () => {
  registerDialogIpc();
  registerPreferencesIpc();
  registerHistoryIpc();
  registerToolsIpc();
  registerDownloadIpc(getMainWindow);
  registerUpdatesIpc(getMainWindow);
};

const createWindow = async () => {
  const window = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 920,
    minHeight: 680,
    title: "Youtube Sounds Downloader",
    backgroundColor: "#09090b",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      preload: join(__dirname, "../preload/index.js"),
    },
  });

  mainWindow = window;
  installContextMenu(window);

  window.webContents.setWindowOpenHandler(({ url }) => {
    // Links can come from the YouTube embed: never hand another scheme to the system.
    if (url.startsWith("https://")) void shell.openExternal(url);
    return { action: "deny" };
  });

  window.webContents.on("will-navigate", (event, url) => {
    const allowedUrl = isDev ? getRendererUrl() : `file://${join(__dirname, "../../dist/index.html")}`;
    if (!url.startsWith(allowedUrl)) {
      event.preventDefault();
    }
  });

  if (isDev) {
    await window.loadURL(getRendererUrl());
    window.webContents.openDevTools({ mode: "detach" });
    return;
  }

  await window.loadFile(join(__dirname, "../../dist/index.html"));
  void checkForUpdates();
};

app.whenReady().then(async () => {
  installCsp();
  installEmbedReferrer();
  registerIpc();
  await createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createWindow();
    }
  });
});

app.on("before-quit", () => {
  cancelDownload();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
