const path = require('node:path');
const { promises: fs } = require('node:fs');
const { app, BrowserWindow, dialog, ipcMain } = require('electron');

const pngDataUrlPrefix = 'data:image/png;base64,';

ipcMain.handle('export-png', async (event, dataUrl) => {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith(pngDataUrlPrefix)) {
    throw new Error('Invalid PNG data.');
  }

  const options = {
    title: 'Export drawing',
    defaultPath: 'drawing.png',
    filters: [{ name: 'PNG Image', extensions: ['png'] }],
  };
  const owner = BrowserWindow.fromWebContents(event.sender);
  const { canceled, filePath } = owner
    ? await dialog.showSaveDialog(owner, options)
    : await dialog.showSaveDialog(options);

  if (canceled || !filePath) {
    return { canceled: true };
  }

  const outputPath = filePath.toLowerCase().endsWith('.png')
    ? filePath
    : `${filePath}.png`;
  const pngData = Buffer.from(dataUrl.slice(pngDataUrlPrefix.length), 'base64');

  await fs.writeFile(outputPath, pngData);

  return { canceled: false, filePath: outputPath };
});

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 900,
    height: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
