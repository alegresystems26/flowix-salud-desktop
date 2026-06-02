const { app, BrowserWindow, Menu, shell, dialog } = require("electron");
const path = require("path");
const fs = require("fs");

// ─── Config ──────────────────────────────────────────────────────────────────
const configPath = path.join(__dirname, "config.json");
const config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
const SERVER_URL = config.serverUrl;
// ─────────────────────────────────────────────────────────────────────────────

let mainWindow;
let splashWindow;

function createSplash() {
  splashWindow = new BrowserWindow({
    width: 400,
    height: 320,
    frame: false,
    resizable: false,
    transparent: false,
    alwaysOnTop: true,
    backgroundColor: "#09090b",
  });
  splashWindow.loadFile("splash.html");
}

function createWindow() {
  const iconPath = path.join(__dirname, "assets", "icon.ico");
  const iconExists = fs.existsSync(iconPath);

  mainWindow = new BrowserWindow({
    width: 1366,
    height: 768,
    minWidth: 1024,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
    },
    ...(iconExists ? { icon: iconPath } : {}),
    title: config.appName,
    backgroundColor: "#09090b",
    show: false,
  });

  mainWindow.loadURL(SERVER_URL);

  mainWindow.once("ready-to-show", () => {
    if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
    mainWindow.maximize();
    mainWindow.show();
  });

  // Sin conexión → pantalla offline
  mainWindow.webContents.on("did-fail-load", (_event, errorCode) => {
    if (errorCode === -3) return; // navegación cancelada, ignorar
    if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
    mainWindow.show();
    mainWindow.loadFile("offline.html");
  });

  // Timeout 20s si no carga
  let loaded = false;
  mainWindow.webContents.once("did-finish-load", () => { loaded = true; });
  setTimeout(() => {
    if (!loaded && !mainWindow.isDestroyed()) {
      if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
      mainWindow.show();
      mainWindow.loadFile("offline.html");
    }
  }, 20000);

  // Links externos → navegador del sistema
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(SERVER_URL)) shell.openExternal(url);
    return { action: "deny" };
  });

  buildMenu();
}

function buildMenu() {
  const template = [
    {
      label: config.appName,
      submenu: [
        {
          label: "Recargar sistema",
          accelerator: "F5",
          click: () => mainWindow.loadURL(SERVER_URL),
        },
        {
          label: "Pantalla completa / Salir",
          accelerator: "F11",
          click: () => mainWindow.setFullScreen(!mainWindow.isFullScreen()),
        },
        { type: "separator" },
        {
          label: "Acerca de " + config.appName,
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: "info",
              title: "Acerca de " + config.appName,
              message: `${config.appName} v${config.appVersion}`,
              detail: `Sistema de Gestión para Centros de Salud y Bienestar.\n\nServidor: ${SERVER_URL}\n\nSoporte: ${config.supportEmail}`,
              buttons: ["OK"],
            });
          },
        },
        { type: "separator" },
        {
          label: "Salir",
          accelerator: "Alt+F4",
          click: () => app.quit(),
        },
      ],
    },
    {
      label: "Ver",
      submenu: [
        { role: "zoomIn",    label: "Ampliar",            accelerator: "Ctrl+=" },
        { role: "zoomOut",   label: "Reducir",            accelerator: "Ctrl+-" },
        { role: "resetZoom", label: "Restablecer zoom",   accelerator: "Ctrl+0" },
        { type: "separator" },
        {
          label: "Abrir herramientas (solo soporte técnico)",
          accelerator: "Ctrl+Shift+I",
          click: () => mainWindow.webContents.openDevTools(),
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  createSplash();
  setTimeout(createWindow, 300);
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
