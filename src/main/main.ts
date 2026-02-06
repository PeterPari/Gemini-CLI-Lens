import { app, BrowserWindow, ipcMain, shell } from 'electron';
import * as path from 'path';
import { exec } from 'child_process';

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 850,
    backgroundColor: '#0a0a0a',
    title: 'Aether - Gemini CLI GUI',
    show: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../index.html'));
  }

  // Open external links in the default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handler for executing commands with full system access
ipcMain.on('execute-command', (event, command) => {
  console.log(`Executing: ${command}`);
  
  // Increase maxBuffer to 10MB for large outputs
  exec(command, { maxBuffer: 1024 * 1024 * 10 }, (error, stdout, stderr) => {
    event.reply('command-result', {
      stdout: stdout.trim(),
      stderr: stderr.trim(),
      error: error ? error.message : null
    });
  });
});