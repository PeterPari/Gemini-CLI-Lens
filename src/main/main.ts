import { app, BrowserWindow, ipcMain, shell } from 'electron';
import * as path from 'path';
import { spawn } from 'child_process';

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1250,
    height: 850,
    backgroundColor: '#0a0a0a',
    title: 'Aether',
    show: false,
    frame: true, // Keep frame for Windows native feel, or set to false for custom titlebar
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  const isDev = process.env.NODE_ENV === 'development';
  
  if (isDev) {
    // Retry logic for dev server
    const loadURL = () => {
      mainWindow?.loadURL('http://localhost:5173').catch(() => {
        console.log('Dev server not ready, retrying in 1s...');
        setTimeout(loadURL, 1000);
      });
    };
    loadURL();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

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

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// IPC Handler for streaming command execution
ipcMain.on('execute-command', (event, command) => {
  console.log(`Aether executing: ${command}`);
  
  // Use cmd.exe /c to ensure environment variables and paths are handled correctly on Windows
  const child = spawn('cmd.exe', ['/c', command]);

  child.stdout.on('data', (data) => {
    event.reply('command-stdout', data.toString());
  });

  child.stderr.on('data', (data) => {
    // Some CLI tools use stderr for progress, so we send it as stdout for better UX
    // but keep it distinguishable if needed
    event.reply('command-stdout', data.toString()); 
  });

  child.on('close', (code) => {
    event.reply('command-close', code);
  });
});