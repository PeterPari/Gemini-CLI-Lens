import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('aether', {
  // Gemini CLI (runs: gemini -p "prompt" --model X -o text)
  // Gemini CLI
  geminiPrompt: (options: {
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
  }) => ipcRenderer.send('gemini-prompt', options),

  // New features
  getExtensions: () => ipcRenderer.send('gemini-extensions'),
  getSkills: () => ipcRenderer.send('gemini-skills'),
  getMCP: () => ipcRenderer.send('gemini-mcp'),
  getListSessions: () => ipcRenderer.send('gemini-list-sessions'),
  deleteSession: (index: string) => ipcRenderer.send('gemini-delete-session', index),

  // Listeners for new features
  onExtensionsReply: (cb: (output: string) => void) => {
    const handler = (_e: any, output: string) => cb(output);
    ipcRenderer.on('gemini-extensions-reply', handler);
    return () => ipcRenderer.removeListener('gemini-extensions-reply', handler);
  },
  onSkillsReply: (cb: (output: string) => void) => {
    const handler = (_e: any, output: string) => cb(output);
    ipcRenderer.on('gemini-skills-reply', handler);
    return () => ipcRenderer.removeListener('gemini-skills-reply', handler);
  },
  onMCPReply: (cb: (output: string) => void) => {
    const handler = (_e: any, output: string) => cb(output);
    ipcRenderer.on('gemini-mcp-reply', handler);
    return () => ipcRenderer.removeListener('gemini-mcp-reply', handler);
  },
  onListSessionsReply: (cb: (output: string) => void) => {
    const handler = (_e: any, output: string) => cb(output);
    ipcRenderer.on('gemini-list-sessions-reply', handler);
    return () => ipcRenderer.removeListener('gemini-list-sessions-reply', handler);
  },
  onDeleteSessionReply: (cb: (output: string) => void) => {
    const handler = (_e: any, output: string) => cb(output);
    ipcRenderer.on('gemini-delete-session-reply', handler);
    return () => ipcRenderer.removeListener('gemini-delete-session-reply', handler);
  },

  onGeminiStdout: (cb: (chunk: string) => void) => {
    const handler = (_e: any, chunk: string) => cb(chunk);
    ipcRenderer.on('gemini-stdout', handler);
    return () => ipcRenderer.removeListener('gemini-stdout', handler);
  },
  onGeminiStderr: (cb: (chunk: string) => void) => {
    const handler = (_e: any, chunk: string) => cb(chunk);
    ipcRenderer.on('gemini-stderr', handler);
    return () => ipcRenderer.removeListener('gemini-stderr', handler);
  },
  onGeminiClose: (cb: (info: { code: number; stdout: string; stderr: string }) => void) => {
    const handler = (_e: any, info: { code: number; stdout: string; stderr: string }) => cb(info);
    ipcRenderer.on('gemini-close', handler);
    return () => ipcRenderer.removeListener('gemini-close', handler);
  },
  onGeminiError: (cb: (error: string) => void) => {
    const handler = (_e: any, error: string) => cb(error);
    ipcRenderer.on('gemini-error', handler);
    return () => ipcRenderer.removeListener('gemini-error', handler);
  },

  // System shell commands (dir, git, npm, etc.)
  shellExec: (command: string) => ipcRenderer.send('shell-exec', command),

  onShellStdout: (cb: (chunk: string) => void) => {
    const handler = (_e: any, chunk: string) => cb(chunk);
    ipcRenderer.on('shell-stdout', handler);
    return () => ipcRenderer.removeListener('shell-stdout', handler);
  },
  onShellClose: (cb: (code: number) => void) => {
    const handler = (_e: any, code: number) => cb(code);
    ipcRenderer.on('shell-close', handler);
    return () => ipcRenderer.removeListener('shell-close', handler);
  },
  onShellError: (cb: (error: string) => void) => {
    const handler = (_e: any, error: string) => cb(error);
    ipcRenderer.on('shell-error', handler);
    return () => ipcRenderer.removeListener('shell-error', handler);
  },

  // Kill running process
  killProcess: () => ipcRenderer.send('kill-process'),
});
