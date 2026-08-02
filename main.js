const path = require('path');
const { app, BrowserWindow, shell, ipcMain, dialog } = require('electron');
const fs = require('fs');

// Autorise l'audio sans interaction
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let win;

let outputFolderWatcher = null;
let outputFolderPath = null;

function isImageFile(filename) {
  return /\.(png|jpe?g|webp|gif|bmp)$/i.test(filename || '');
}

async function countImagesInFolder(folderPath) {
  try {
    let count = 0;
    const entries = await fs.promises.readdir(folderPath, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile() && isImageFile(entry.name)) {
        count++;
      } else if (entry.isDirectory()) {
        count += await countImagesInFolder(require('path').join(folderPath, entry.name));
      }
    }
    return count;
  } catch (error) {
    console.warn('Failed to count images in folder:', error);
    return 0;
  }
}

async function sendOutputFolderCount() {
  if (!win || !outputFolderPath) return;

  const count = await countImagesInFolder(outputFolderPath);

  win.webContents.send('acidfw:output-folder-count', {
    path: outputFolderPath,
    count
  });
}

function stopOutputFolderWatcher() {
  if (outputFolderWatcher) {
    try {
      outputFolderWatcher.close();
    } catch (_) {}
    outputFolderWatcher = null;
  }
}

function startOutputFolderWatcher(folderPath) {
  stopOutputFolderWatcher();
  outputFolderPath = folderPath;

  let debounceTimer = null;

  try {
    outputFolderWatcher = fs.watch(folderPath, { persistent: true }, () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        sendOutputFolderCount();
      }, 300);
    });
  } catch (error) {
    console.warn('Failed to watch output folder:', error);
  }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 1200,
    minHeight: 720,
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'acid-icon.ico'),

    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false
    }
  });

  win.setMenuBarVisibility(false);

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // Sécurité : bloque webview
  win.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });

  // Ouvre les liens externes dans le navigateur
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (/^https?:/i.test(url)) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  if (!app.isPackaged) {
    win.webContents.openDevTools({ mode: 'detach' });
  }

  win.on('closed', () => {
    stopOutputFolderWatcher();
    win = null;
  });
}

ipcMain.handle('acidfw:pick-output-folder', async () => {
  if (!win) return null;

  const result = await dialog.showOpenDialog(win, {
    title: 'Select output folder',
    properties: ['openDirectory']
  });

  if (result.canceled || !result.filePaths?.length) return null;

  const selectedPath = result.filePaths[0];
  startOutputFolderWatcher(selectedPath);
  await sendOutputFolderCount();

  return selectedPath;
});

ipcMain.handle('acidfw:get-output-folder-count', async () => {
  if (!outputFolderPath) {
    return { path: null, count: 0 };
  }

  const count = await countImagesInFolder(outputFolderPath);

  return {
    path: outputFolderPath,
    count
  };
});

ipcMain.handle('acidfw:clear-output-folder', async () => {
  stopOutputFolderWatcher();
  outputFolderPath = null;

  if (win) {
    win.webContents.send('acidfw:output-folder-count', {
      path: null,
      count: 0
    });
  }

  return true;
});

ipcMain.handle('acidfw:pick-watermark-file', async () => {
  if (!win) return null;
  const result = await dialog.showOpenDialog(win, {
    title: 'Select watermark image',
    properties: ['openFile'],
    filters: [
      {
        name: 'Images',
        extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tif', 'tiff']
      }
    ]
  });
  if (result.canceled || !result.filePaths?.length) return null;
  return result.filePaths[0];
});

ipcMain.handle('acidfw:set-output-folder', async (_, folderPath) => {
  if (!folderPath) return false;
  startOutputFolderWatcher(folderPath);
  await sendOutputFolderCount();
  return true;
});

app.enableSandbox = false;
app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});