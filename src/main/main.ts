import { app, BrowserWindow, ipcMain, shell } from 'electron';
import * as path from 'path';
import { spawn } from 'child_process';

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

// IPC Handler for streaming command execution
ipcMain.on('execute-command', (event, command) => {
  console.log(`Executing: ${command}`);
  
  // Use spawn for streaming
  const child = spawn('cmd.exe', ['/c', command]);

  child.stdout.on('data', (data) => {
    event.reply('command-stdout', data.toString());
  });

  child.stderr.on('data', (data) => {
    event.reply('command-stderr', data.toString());
  });

  child.on('close', (code) => {
    event.reply('command-close', code);
  });
});