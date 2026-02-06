import { app, BrowserWindow, ipcMain, shell } from 'electron';
import * as path from 'path';
import * as os from 'os';
import { spawn, ChildProcessWithoutNullStreams } from 'child_process';

let mainWindow: BrowserWindow | null = null;
let activeProcess: ChildProcessWithoutNullStreams | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1300,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#050505',
    title: 'Gemini CLI Lens',
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#050505',
      symbolColor: '#999',
      height: 36,
    },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const isDev = process.env.NODE_ENV === 'development';

  if (isDev) {
    mainWindow.webContents.openDevTools();
    const loadURL = () => {
      mainWindow?.loadURL('http://localhost:5173').catch(() => {
        console.log('Searching for Aether UI...');
        setTimeout(loadURL, 1000);
      });
    };
    loadURL();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });

  setTimeout(() => {
    if (mainWindow && !mainWindow.isVisible()) {
      mainWindow.show();
    }
  }, 15000);

  mainWindow.on('closed', () => {
    mainWindow = null;
    killActive();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

function killActive() {
  if (activeProcess) {
    try {
      if (activeProcess.pid) {
        spawn('taskkill', ['/pid', String(activeProcess.pid), '/f', '/t']);
      }
    } catch {
      try { activeProcess.kill(); } catch { }
    }
    activeProcess = null;
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (mainWindow === null) createWindow();
});

// ============================================================
// Gemini CLI execution (headless mode: gemini -p "prompt")
// This uses the Gemini CLI in non-interactive mode for clean output.
// Aether acts as a GUI skin - every prompt goes through the real CLI.
// ============================================================
interface GeminiOptions {
  prompt: string;
  model: string;
  sandbox?: boolean;
  approvalMode?: string;
  resume?: string;
  includeDirectories?: string[];
  debug?: boolean;
  screenReader?: boolean;
  rawOutput?: boolean;
  acceptRawOutputRisk?: boolean;
  outputFormat?: 'text' | 'json' | 'stream-json';
  files?: string[];
}

ipcMain.on('gemini-prompt', (event, options: GeminiOptions) => {
  killActive();

  const geminiCmd = process.platform === 'win32' ? 'gemini.cmd' : 'gemini';

  // Build args: use -p for headless (non-interactive) mode with text output
  const args = [
    '-p', options.prompt,
    '--model', options.model,
    '-o', options.outputFormat || 'text',
  ];

  if (options.screenReader) args.push('--screen-reader');
  if (options.rawOutput) args.push('--raw-output');
  if (options.acceptRawOutputRisk) args.push('--accept-raw-output-risk');

  if (options.sandbox) args.push('--sandbox');
  if (options.approvalMode) args.push('--approval-mode', options.approvalMode);
  if (options.resume) args.push('--resume', options.resume);
  if (options.debug) args.push('--debug');

  if (options.includeDirectories && options.includeDirectories.length > 0) {
    options.includeDirectories.forEach(dir => {
      args.push('--include-directories', dir);
    });
  }

  // Add files as positional arguments at the end? Or does the CLI expect them elsewhere?
  // Usually files are positional. Let's append them.
  if (options.files && options.files.length > 0) {
    options.files.forEach(f => args.push(f));
  }

  console.log(`Aether > gemini ${args.join(' ')}`);

  try {
    const child = spawn(geminiCmd, args, {
      cwd: os.homedir(),
      env: { ...process.env },
      shell: true,
    });
    activeProcess = child;

    let stdoutData = '';
    let stderrData = '';

    child.stdout.on('data', (data) => {
      const chunk = data.toString();
      stdoutData += chunk;
      // Stream chunks to the renderer in real time
      if (mainWindow && !mainWindow.isDestroyed()) {
        event.reply('gemini-stdout', chunk);
      }
    });

    child.stderr.on('data', (data) => {
      const chunk = data.toString();
      stderrData += chunk;
      // Gemini CLI logs "Loaded cached credentials" etc to stderr, skip those
      // But real errors should be forwarded
      const lower = chunk.toLowerCase();
      if (lower.includes('error') || lower.includes('failed') || lower.includes('exception') || lower.includes('fatal')) {
        if (mainWindow && !mainWindow.isDestroyed()) {
          event.reply('gemini-stderr', chunk);
        }
      }
    });

    child.on('error', (err) => {
      console.error('Gemini spawn error:', err.message);
      activeProcess = null;
      if (mainWindow && !mainWindow.isDestroyed()) {
        event.reply('gemini-error', err.message);
      }
    });

    child.on('close', (code) => {
      console.log(`Gemini exited with code ${code}`);
      activeProcess = null;
      if (mainWindow && !mainWindow.isDestroyed()) {
        event.reply('gemini-close', { code, stdout: stdoutData, stderr: stderrData });
      }
    });

  } catch (err: any) {
    console.error('Failed to spawn Gemini:', err);
    event.reply('gemini-error', err.message);
  }
});

// Helper for running simple info commands (extensions, skills, etc)
const runInfoCommand = (event: Electron.IpcMainEvent, subCommand: string, replyChannel: string) => {
  const geminiCmd = process.platform === 'win32' ? 'gemini.cmd' : 'gemini';
  const args = [subCommand, '--help']; // Currently just showing help/list as a placeholder or we can implement specific list commands if available
  // Actually, let's just run the subcommand. For 'extensions', 'skills', 'mcp', running them might show a help menu or list.
  // 'gemini extensions' -> likely shows help. 'gemini extensions list' might be better?
  // Let's assume the user wants to see the output of these commands.

  // Refined: Run "gemini <subCommand> --help" to at least show capabilities, 
  // or if there is a list command, use that.
  // Based on help: "gemini extensions <command>", "gemini skills <command>".
  // Let's just run "gemini <subCommand>" which usually prints help.

  try {
    const child = spawn(geminiCmd, [subCommand], {
      cwd: os.homedir(),
      env: { ...process.env },
      shell: true,
    });

    let output = '';
    child.stdout.on('data', d => output += d.toString());
    child.stderr.on('data', d => output += d.toString());

    child.on('close', () => {
      event.reply(replyChannel, output);
    });
  } catch (err: any) {
    event.reply(replyChannel, `Error: ${err.message}`);
  }
};

ipcMain.on('gemini-extensions', (event) => runInfoCommand(event, 'extensions', 'gemini-extensions-reply'));
ipcMain.on('gemini-skills', (event) => runInfoCommand(event, 'skills', 'gemini-skills-reply'));
ipcMain.on('gemini-mcp', (event) => runInfoCommand(event, 'mcp', 'gemini-mcp-reply'));

ipcMain.on('gemini-list-sessions', (event) => {
  const geminiCmd = process.platform === 'win32' ? 'gemini.cmd' : 'gemini';
  try {
    const child = spawn(geminiCmd, ['--list-sessions'], {
      cwd: os.homedir(),
      env: { ...process.env },
      shell: true,
    });
    let output = '';
    child.stdout.on('data', d => output += d.toString());
    child.stderr.on('data', d => output += d.toString());
    child.on('close', () => event.reply('gemini-list-sessions-reply', output));
  } catch (err: any) {
    event.reply('gemini-list-sessions-reply', `Error: ${err.message}`);
  }
});

ipcMain.on('gemini-delete-session', (event, index: string) => {
  const geminiCmd = process.platform === 'win32' ? 'gemini.cmd' : 'gemini';
  try {
    const child = spawn(geminiCmd, ['--delete-session', index], {
      cwd: os.homedir(),
      env: { ...process.env },
      shell: true,
    });
    let output = '';
    child.stdout.on('data', d => output += d.toString());
    child.stderr.on('data', d => output += d.toString());
    child.on('close', () => event.reply('gemini-delete-session-reply', output));
  } catch (err: any) {
    event.reply('gemini-delete-session-reply', `Error: ${err.message}`);
  }
});

// ============================================================
// System shell commands (dir, git, npm, etc.)
// ============================================================
ipcMain.on('shell-exec', (event, command: string) => {
  killActive();

  const shellPath = process.platform === 'win32' ? 'cmd.exe' : (process.env.SHELL || '/bin/bash');
  const shellArgs = process.platform === 'win32' ? ['/c', command] : ['-c', command];

  try {
    const child = spawn(shellPath, shellArgs, {
      cwd: os.homedir(),
      env: { ...process.env },
    });
    activeProcess = child;

    child.stdout.on('data', (data) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        event.reply('shell-stdout', data.toString());
      }
    });

    child.stderr.on('data', (data) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        event.reply('shell-stdout', data.toString());
      }
    });

    child.on('error', (err) => {
      activeProcess = null;
      if (mainWindow && !mainWindow.isDestroyed()) {
        event.reply('shell-error', err.message);
      }
    });

    child.on('close', (code) => {
      activeProcess = null;
      if (mainWindow && !mainWindow.isDestroyed()) {
        event.reply('shell-close', code);
      }
    });

  } catch (err: any) {
    event.reply('shell-error', err.message);
  }
});

// Kill whatever is running
ipcMain.on('kill-process', () => {
  killActive();
});
