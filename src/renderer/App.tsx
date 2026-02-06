import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Terminal, Send, User, Sparkles, Copy, Check, ChevronRight, Command, Cpu, Box, Layers, Zap, Trash2, Plus, MessageSquare, Square, Settings, X, Moon, Sun, Palette, Shield, Folder, Puzzle, Wrench, Paperclip } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

// Type-safe bridge to Electron
declare global {
  interface Window {
    aether: {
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
      }) => void;
      getExtensions: () => void;
      getSkills: () => void;
      getMCP: () => void;
      getListSessions: () => void;
      deleteSession: (index: string) => void;
      onExtensionsReply: (cb: (output: string) => void) => () => void;
      onSkillsReply: (cb: (output: string) => void) => () => void;
      onMCPReply: (cb: (output: string) => void) => () => void;
      onListSessionsReply: (cb: (output: string) => void) => () => void;
      onDeleteSessionReply: (cb: (output: string) => void) => () => void;
      onGeminiStdout: (cb: (chunk: string) => void) => () => void;
      onGeminiStderr: (cb: (chunk: string) => void) => () => void;
      onGeminiClose: (cb: (info: { code: number; stdout: string; stderr: string }) => void) => () => void;
      onGeminiError: (cb: (error: string) => void) => () => void;
      shellExec: (command: string) => void;
      onShellStdout: (cb: (chunk: string) => void) => () => void;
      onShellClose: (cb: (code: number) => void) => () => void;
      onShellError: (cb: (error: string) => void) => () => void;
      killProcess: () => void;
    };
  }
}

interface Message {
  role: 'user' | 'assistant' | 'error';
  content: string;
  timestamp: number;
  model?: string;
}

interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  model: string;
}

interface AppSettings {
  sendOnEnter: boolean;
  streamOutput: boolean;
  defaultModel: string;
  accentColor: string;
  sandbox: boolean;
  approvalMode: string;
  debug: boolean;
  screenReader: boolean;
  rawOutput: boolean;
  outputFormat: 'text' | 'json' | 'stream-json';
}

const DEFAULT_SETTINGS: AppSettings = {
  sendOnEnter: true,
  streamOutput: true,
  defaultModel: 'gemini-2.5-flash',
  accentColor: 'blue',
  sandbox: false,
  approvalMode: 'default',
  debug: false,
  screenReader: false,
  rawOutput: false,
  outputFormat: 'text',
};

const ACCENT_COLORS: Record<string, { primary: string; bg: string; border: string; shadow: string; text: string }> = {
  blue: { primary: 'bg-blue-600', bg: 'bg-blue-500/10', border: 'border-blue-500/20', shadow: 'shadow-blue-600/40', text: 'text-blue-400' },
  purple: { primary: 'bg-purple-600', bg: 'bg-purple-500/10', border: 'border-purple-500/20', shadow: 'shadow-purple-600/40', text: 'text-purple-400' },
  emerald: { primary: 'bg-emerald-600', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', shadow: 'shadow-emerald-600/40', text: 'text-emerald-400' },
  rose: { primary: 'bg-rose-600', bg: 'bg-rose-500/10', border: 'border-rose-500/20', shadow: 'shadow-rose-600/40', text: 'text-rose-400' },
  amber: { primary: 'bg-amber-600', bg: 'bg-amber-500/10', border: 'border-amber-500/20', shadow: 'shadow-amber-600/40', text: 'text-amber-400' },
};

const AVAILABLE_MODELS = [
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', desc: 'Fast, versatile & efficient', icon: 'zap' },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', desc: 'Advanced reasoning & coding', icon: 'layers' },
  { id: 'gemini-2.5-flash-lite', name: 'Gemini 2.5 Flash Lite', desc: 'Ultra-fast & cost-effective', icon: 'box' },
  { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash', desc: 'Legacy multimodal', icon: 'zap' },
];

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function loadSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem('aether-sessions');
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveSessions(sessions: ChatSession[]) {
  localStorage.setItem('aether-sessions', JSON.stringify(sessions));
}

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem('aether-settings');
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch { return DEFAULT_SETTINGS; }
}

function saveSettings(settings: AppSettings) {
  localStorage.setItem('aether-settings', JSON.stringify(settings));
}

// Toast notification component
function Toast({ message, type, onDismiss }: { message: string; type: 'success' | 'error' | 'info'; onDismiss: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 3000);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  const colors = {
    success: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
    error: 'bg-red-500/10 border-red-500/30 text-red-400',
    info: 'bg-blue-500/10 border-blue-500/30 text-blue-400',
  };

  return (
    <div className={`fixed top-4 right-4 z-[100] px-4 py-2.5 rounded-xl border text-xs font-medium animate-in ${colors[type]}`}>
      {message}
    </div>
  );
}

// Copy button with feedback
function CopyButton({ text, size = 12 }: { text: string; size?: number }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older environments
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <button
      onClick={handleCopy}
      className="p-1.5 hover:bg-white/5 rounded-md text-zinc-600 hover:text-zinc-300 transition-all"
      title={copied ? 'Copied!' : 'Copy'}
    >
      {copied ? <Check size={size} className="text-emerald-400" /> : <Copy size={size} />}
    </button>
  );
}

const ModelIcon = ({ icon, className }: { icon: string; className?: string }) => {
  switch (icon) {
    case 'zap': return <Zap size={14} className={className} />;
    case 'layers': return <Layers size={14} className={className} />;
    case 'box': return <Box size={14} className={className} />;
    default: return <Zap size={14} className={className} />;
  }
};

const App: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const accent = ACCENT_COLORS[settings.accentColor] || ACCENT_COLORS.blue;

  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    const loaded = loadSessions();
    if (loaded.length === 0) {
      const first: ChatSession = { id: generateId(), title: 'New Chat', messages: [], createdAt: Date.now(), model: settings.defaultModel };
      return [first];
    }
    return loaded;
  });

  const [activeSessionId, setActiveSessionId] = useState(() => sessions[0]?.id || '');
  const [input, setInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedModel, setSelectedModel] = useState(settings.defaultModel);
  const [showModelSelector, setShowModelSelector] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showTools, setShowTools] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [includeDirs, setIncludeDirs] = useState<string[]>([]);
  const [newDir, setNewDir] = useState('');
  const [showDirInput, setShowDirInput] = useState(false);
  const [toolOutput, setToolOutput] = useState<string>('');
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const currentMessageRef = useRef<string>('');

  const activeSession = sessions.find(s => s.id === activeSessionId);
  const messages = activeSession?.messages || [];

  // Persist sessions
  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  // Persist settings
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const updateSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const updateMessages = useCallback((updater: (msgs: Message[]) => Message[]) => {
    setSessions(prev => prev.map(s =>
      s.id === activeSessionId ? { ...s, messages: updater(s.messages) } : s
    ));
  }, [activeSessionId]);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
  };

  // Auto-title sessions based on first user message
  const autoTitle = (sessionId: string, firstMessage: string) => {
    const title = firstMessage.length > 40 ? firstMessage.slice(0, 40) + '...' : firstMessage;
    setSessions(prev => prev.map(s =>
      s.id === sessionId && s.title === 'New Chat' ? { ...s, title } : s
    ));
  };

  const createNewChat = () => {
    const newSession: ChatSession = {
      id: generateId(),
      title: 'New Chat',
      messages: [],
      createdAt: Date.now(),
      model: selectedModel,
    };
    setSessions(prev => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
    setInput('');
    currentMessageRef.current = '';
    inputRef.current?.focus();
    // Clear context for new chat if desired, or keep it per session?
    // Currently global context in this simple implementation, or we can clear it.
    // Let's keep it global for now or maybe reset.
    // setIncludeDirs([]); 
  };

  const deleteSession = (id: string) => {
    setSessions(prev => {
      const filtered = prev.filter(s => s.id !== id);
      if (filtered.length === 0) {
        const fresh: ChatSession = { id: generateId(), title: 'New Chat', messages: [], createdAt: Date.now(), model: selectedModel };
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (id === activeSessionId) {
        setActiveSessionId(filtered[0].id);
      }
      return filtered;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isProcessing) return;

    const userMessage = input.trim();
    const modelUsed = selectedModel;

    const userMsg: Message = { role: 'user', content: userMessage, timestamp: Date.now(), model: modelUsed };

    updateMessages(msgs => [...msgs, userMsg]);
    autoTitle(activeSessionId, userMessage);

    setInput('');
    setIsProcessing(true);
    currentMessageRef.current = '';

    // Determine if it's a system command or natural language for Gemini
    const systemCommands = ['dir', 'ls', 'npm', 'git', 'node', 'cls', 'cd', 'mkdir', 'rmdir', 'del', 'copy', 'move', 'type', 'echo', 'set', 'python', 'pip', 'where', 'whoami', 'ipconfig', 'ping', 'curl'];
    const firstWord = userMessage.split(' ')[0].toLowerCase();

    if (systemCommands.includes(firstWord)) {
      window.aether.shellExec(userMessage);
    } else {
      window.aether.geminiPrompt({
        prompt: userMessage,
        model: modelUsed,
        sandbox: settings.sandbox,
        approvalMode: settings.approvalMode,
        resume: activeSessionId, // Use session ID as the resume key
        includeDirectories: includeDirs,
        debug: settings.debug,
        screenReader: settings.screenReader,
        rawOutput: settings.rawOutput,
        acceptRawOutputRisk: settings.rawOutput, // Auto-accept risk if raw output is enabled
        outputFormat: settings.outputFormat,
        files: attachedFiles.map(f => (f as any).path),
      });
      setAttachedFiles([]);
    }
  };

  const stopGeneration = () => {
    window.aether.killProcess();
    setIsProcessing(false);
    showToast('Generation stopped', 'info');
  };

  const clearChat = () => {
    updateMessages(() => []);
    currentMessageRef.current = '';
    setSessions(prev => prev.map(s =>
      s.id === activeSessionId ? { ...s, title: 'New Chat' } : s
    ));
  };

  // IPC listeners
  useEffect(() => {
    const removeStdout = window.aether.onGeminiStdout((chunk: string) => {
      currentMessageRef.current += chunk;
      const content = currentMessageRef.current;
      updateMessages(msgs => {
        const last = msgs[msgs.length - 1];
        if (last && last.role === 'assistant') {
          return [...msgs.slice(0, -1), { ...last, content }];
        }
        return [...msgs, { role: 'assistant', content, timestamp: Date.now(), model: selectedModel }];
      });
    });

    const removeClose = window.aether.onGeminiClose(() => {
      setIsProcessing(false);
    });

    const removeError = window.aether.onGeminiError((error: string) => {
      updateMessages(msgs => [...msgs, { role: 'error', content: `Gemini Error: ${error}`, timestamp: Date.now() }]);
      setIsProcessing(false);
    });

    const removeStderr = window.aether.onGeminiStderr((chunk: string) => {
      // Treat stderr as part of the output flow for tool logs, or error blocks
      // For now, let's append it as error or just logs
      // updateMessages(msgs => [...msgs, { role: 'error', content: `Gemini Log: ${chunk}`, timestamp: Date.now() }]);
    });

    // Shell listeners
    const removeShellStdout = window.aether.onShellStdout((chunk: string) => {
      currentMessageRef.current += chunk;
      const content = currentMessageRef.current;
      updateMessages(msgs => {
        const last = msgs[msgs.length - 1];
        if (last && last.role === 'assistant') {
          return [...msgs.slice(0, -1), { ...last, content }];
        }
        return [...msgs, { role: 'assistant', content, timestamp: Date.now(), model: 'system' }];
      });
    });

    const removeShellClose = window.aether.onShellClose(() => {
      setIsProcessing(false);
    });

    const removeShellError = window.aether.onShellError((error: string) => {
      updateMessages(msgs => [...msgs, { role: 'error', content: `Shell Error: ${error}`, timestamp: Date.now() }]);
      setIsProcessing(false);
    });

    // Tool output listeners
    const removeExtReply = window.aether.onExtensionsReply(setToolOutput);
    const removeSkillsReply = window.aether.onSkillsReply(setToolOutput);
    const removeMCPReply = window.aether.onMCPReply(setToolOutput);
    const removeListSessionsReply = window.aether.onListSessionsReply(setToolOutput);
    const removeDeleteSessionReply = window.aether.onDeleteSessionReply(setToolOutput);

    return () => {
      removeStdout();
      removeClose();
      removeError();
      removeStderr();
      removeShellStdout();
      removeShellClose();
      removeShellError();
      removeExtReply();
      removeSkillsReply();
      removeMCPReply();
      removeListSessionsReply();
      removeDeleteSessionReply();
    };
  }, [selectedModel, updateMessages]);

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isProcessing]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'l') {
        e.preventDefault();
        clearChat();
      }
      if (e.ctrlKey && e.key === 'n') {
        e.preventDefault();
        createNewChat();
      }
      if (e.key === 'Escape' && isProcessing) {
        stopGeneration();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isProcessing]);

  // Focus input on session switch
  useEffect(() => {
    inputRef.current?.focus();
  }, [activeSessionId]);

  return (
    <div className="flex h-screen bg-[#050505] text-zinc-300 font-sans selection:bg-blue-500/30 overflow-hidden">
      {toast && <Toast message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />}

      {/* Tools Modal */}
      {showTools && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowTools(false)}>
          <div className="bg-[#0d0d0d] border border-white/10 rounded-2xl shadow-2xl w-[600px] max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Wrench size={16} /> Gemini Tools
              </h2>
              <button onClick={() => setShowTools(false)} className="p-1.5 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-white transition-colors">
                <X size={16} />
              </button>
            </div>
            <div className="p-4 flex gap-2 border-b border-white/5">
              <button onClick={() => { setToolOutput('Loading extensions...'); window.aether.getExtensions(); }} className="flex items-center gap-2 px-3 py-2 bg-white/5 rounded-lg text-xs font-bold hover:bg-white/10 transition-all">
                <Puzzle size={14} /> Extensions
              </button>
              <button onClick={() => { setToolOutput('Loading skills...'); window.aether.getSkills(); }} className="flex items-center gap-2 px-3 py-2 bg-white/5 rounded-lg text-xs font-bold hover:bg-white/10 transition-all">
                <Zap size={14} /> Skills
              </button>
              <button onClick={() => { setToolOutput('Loading MCP...'); window.aether.getMCP(); }} className="flex items-center gap-2 px-3 py-2 bg-white/5 rounded-lg text-xs font-bold hover:bg-white/10 transition-all">
                <Layers size={14} /> MCP Servers
              </button>
              <button onClick={() => { setToolOutput('Loading sessions...'); window.aether.getListSessions(); }} className="flex items-center gap-2 px-3 py-2 bg-white/5 rounded-lg text-xs font-bold hover:bg-white/10 transition-all">
                <MessageSquare size={14} /> CLI Sessions
              </button>
            </div>
            <div className="flex-1 p-6 overflow-y-auto bg-[#0a0a0a] font-mono text-xs text-zinc-400 whitespace-pre-wrap">
              {toolOutput || 'Select a tool category to view details.'}
              {toolOutput.includes('Session ID') && toolOutput.includes('Index') && (
                <div className="mt-4 pt-4 border-t border-white/5">
                  <div className="text-xs font-bold text-white mb-2">Manage Sessions</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Session Index to delete..."
                      className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white w-40"
                      id="delete-session-input"
                    />
                    <button
                      onClick={() => {
                        const input = document.getElementById('delete-session-input') as HTMLInputElement;
                        if (input && input.value) {
                          window.aether.deleteSession(input.value);
                          setToolOutput('Deleting session...');
                          setTimeout(() => window.aether.getListSessions(), 1000); // Refresh
                        }
                      }}
                      className="px-3 py-1 bg-red-500/10 text-red-400 border border-red-500/20 rounded hover:bg-red-500/20"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowSettings(false)}>
          <div className="bg-[#0d0d0d] border border-white/10 rounded-2xl shadow-2xl w-[440px] max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
              <h2 className="text-sm font-bold text-white">Preferences</h2>
              <button onClick={() => setShowSettings(false)} className="p-1.5 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-white transition-colors">
                <X size={16} />
              </button>
            </div>
            <div className="p-6 space-y-6">

              {/* Account Section */}
              <div className="space-y-4">
                <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                  <User size={12} /> Account
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm text-white font-medium">Google Authentication</div>
                    <div className="text-[11px] text-zinc-500">Login to access more features</div>
                  </div>
                  <button
                    onClick={() => {
                      window.aether.shellExec('gemini login');
                      showToast('Login flow started in background...', 'info');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white hover:bg-white/10 transition-all"
                  >
                    Login
                  </button>
                </div>
              </div>

              {/* Safety Section */}
              <div className="space-y-4 pt-4 border-t border-white/5">
                <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                  <Shield size={12} /> Safety & Execution
                </div>

                {/* Sandbox */}
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm text-white font-medium">Sandbox Mode</div>
                    <div className="text-[11px] text-zinc-500">Isolate execution environment</div>
                  </div>
                  <button
                    onClick={() => updateSetting('sandbox', !settings.sandbox)}
                    className={`w-10 h-5 rounded-full transition-colors relative ${settings.sandbox ? 'bg-emerald-600' : 'bg-zinc-700'}`}
                  >
                    <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-transform ${settings.sandbox ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </button>
                </div>

                {/* Approval Mode */}
                <div>
                  <label className="text-xs text-zinc-400 mb-2 block">Approval Mode</label>
                  <select
                    value={settings.approvalMode}
                    onChange={e => updateSetting('approvalMode', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-blue-500/50"
                  >
                    <option value="default">Default (Ask)</option>
                    <option value="auto_edit">Auto-Edit</option>
                    <option value="yolo">YOLO (Auto-Approve All)</option>
                    <option value="plan">Plan (Read-Only)</option>
                  </select>
                </div>

                {/* Screen Reader Mode */}
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm text-white font-medium">Screen Reader</div>
                    <div className="text-[11px] text-zinc-500">Accessible output</div>
                  </div>
                  <button
                    onClick={() => updateSetting('screenReader', !settings.screenReader)}
                    className={`w-10 h-5 rounded-full transition-colors relative ${settings.screenReader ? 'bg-purple-600' : 'bg-zinc-700'}`}
                  >
                    <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-transform ${settings.screenReader ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </button>
                </div>

                {/* Raw Output */}
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm text-white font-medium">Raw Output</div>
                    <div className="text-[11px] text-zinc-500">Disable output sanitization</div>
                  </div>
                  <button
                    onClick={() => updateSetting('rawOutput', !settings.rawOutput)}
                    className={`w-10 h-5 rounded-full transition-colors relative ${settings.rawOutput ? 'bg-red-600' : 'bg-zinc-700'}`}
                  >
                    <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-transform ${settings.rawOutput ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </button>
                </div>

                {/* Output Format */}
                <div>
                  <label className="text-xs text-zinc-400 mb-2 block">Output Format</label>
                  <select
                    value={settings.outputFormat}
                    onChange={e => updateSetting('outputFormat', e.target.value as any)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-blue-500/50"
                  >
                    <option value="text">Text (Default)</option>
                    <option value="json">JSON</option>
                    <option value="stream-json">Stream JSON</option>
                  </select>
                </div>

                {/* Debug Mode */}
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm text-white font-medium">Debug Mode</div>
                    <div className="text-[11px] text-zinc-500">Show verbose logs</div>
                  </div>
                  <button
                    onClick={() => updateSetting('debug', !settings.debug)}
                    className={`w-10 h-5 rounded-full transition-colors relative ${settings.debug ? 'bg-amber-600' : 'bg-zinc-700'}`}
                  >
                    <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-transform ${settings.debug ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </button>
                </div>
              </div>

              {/* Default Model */}
              <div className="pt-4 border-t border-white/5">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2 block">Default Model</label>
                <select
                  value={settings.defaultModel}
                  onChange={e => updateSetting('defaultModel', e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-blue-500/50"
                >
                  {AVAILABLE_MODELS.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>

              {/* Send on Enter */}
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm text-white font-medium">Send on Enter</div>
                  <div className="text-[11px] text-zinc-500">Press Enter to send messages</div>
                </div>
                <button
                  onClick={() => updateSetting('sendOnEnter', !settings.sendOnEnter)}
                  className={`w-10 h-5 rounded-full transition-colors relative ${settings.sendOnEnter ? 'bg-blue-600' : 'bg-zinc-700'}`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-transform ${settings.sendOnEnter ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </button>
              </div>

              {/* Accent Color */}
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-3 block">Accent Color</label>
                <div className="flex gap-3">
                  {Object.keys(ACCENT_COLORS).map(color => (
                    <button
                      key={color}
                      onClick={() => updateSetting('accentColor', color)}
                      className={`w-8 h-8 rounded-xl ${ACCENT_COLORS[color].primary} transition-all ${settings.accentColor === color ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0d0d0d] scale-110' : 'opacity-60 hover:opacity-100'
                        }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <div className={`${sidebarOpen ? 'w-64' : 'w-0'} transition-all duration-300 border-r border-white/5 bg-[#080808] flex flex-col overflow-hidden`}>
        {/* App-region drag area for custom title bar */}
        <div className="h-9 flex-shrink-0" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties} />

        <div className="px-6 pb-4 flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center shadow-lg shadow-blue-900/20`}>
            <Cpu size={18} className="text-white" />
          </div>
          <span className="font-bold text-white tracking-tight">GEMINI CLI LENS</span>
        </div>

        <div className="px-4 mb-4">
          <button
            onClick={createNewChat}
            className={`w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl ${accent.primary} text-white text-xs font-bold transition-all hover:opacity-90 shadow-lg ${accent.shadow}`}
          >
            <Plus size={14} /> New Chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 space-y-1">
          <div className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest px-2 mb-2">Conversations</div>
          {sessions.map(session => (
            <button
              key={session.id}
              onClick={() => { setActiveSessionId(session.id); setSelectedModel(session.model || selectedModel); }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition-all group ${session.id === activeSessionId ? `bg-white/5 text-white border border-white/5` : 'text-zinc-500 hover:bg-white/5 hover:text-zinc-300'
                }`}
            >
              <MessageSquare size={14} className={session.id === activeSessionId ? accent.text : ''} />
              <span className="flex-1 text-left truncate">{session.title}</span>
              {sessions.length > 1 && (
                <span
                  onClick={(e) => { e.stopPropagation(); deleteSession(session.id); }}
                  className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-red-500/20 hover:text-red-400 rounded transition-all"
                >
                  <X size={12} />
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="p-3 space-y-1">
          <div className="h-[1px] bg-white/5 mb-2" />

          <button
            onClick={() => setShowTools(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-white text-xs transition-all"
          >
            <Wrench size={14} /> Tools & Extensions
          </button>

          {/* Model selector */}
          <div className="relative">
            <button
              onClick={() => setShowModelSelector(!showModelSelector)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white text-xs transition-all hover:border-blue-500/50"
            >
              <div className="flex items-center gap-2">
                <ModelIcon icon={AVAILABLE_MODELS.find(m => m.id === selectedModel)?.icon || 'zap'} className={accent.text} />
                <span className="truncate">{AVAILABLE_MODELS.find(m => m.id === selectedModel)?.name}</span>
              </div>
              <ChevronRight size={12} className={`${showModelSelector ? 'rotate-90' : ''} transition-transform text-zinc-600`} />
            </button>

            {showModelSelector && (
              <div className="absolute bottom-full left-0 right-0 mb-2 bg-zinc-900 border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden">
                {AVAILABLE_MODELS.map(model => (
                  <button
                    key={model.id}
                    onClick={() => { setSelectedModel(model.id); setShowModelSelector(false); }}
                    className={`w-full text-left px-4 py-2.5 hover:bg-white/5 flex items-center gap-3 transition-colors ${selectedModel === model.id ? accent.bg : ''}`}
                  >
                    <ModelIcon icon={model.icon} className={selectedModel === model.id ? accent.text : 'text-zinc-500'} />
                    <div className="flex flex-col">
                      <span className={`text-[11px] font-bold ${selectedModel === model.id ? accent.text : 'text-zinc-200'}`}>{model.name}</span>
                      <span className="text-[9px] text-zinc-500">{model.desc}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => setShowSettings(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-white text-xs transition-all"
          >
            <Settings size={14} /> Preferences
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Title bar drag region */}
        <div className="h-9 flex-shrink-0 flex items-center px-4" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}>
          {!sidebarOpen && (
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-1 hover:bg-white/5 rounded-md text-zinc-600 transition-colors"
              style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
            >
              <ChevronRight size={14} />
            </button>
          )}
        </div>

        <header className="h-11 border-b border-white/5 flex items-center px-6 justify-between bg-[#050505]/80 backdrop-blur-xl z-20">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-1.5 hover:bg-white/5 rounded-md text-zinc-500 transition-colors"
            >
              <ChevronRight size={16} className={`${sidebarOpen ? 'rotate-180' : ''} transition-transform`} />
            </button>
            <div className="h-3.5 w-[1px] bg-white/10" />
            <div className="flex items-center gap-2 text-xs font-medium">
              <span className="text-zinc-500">Session</span>
              <ChevronRight size={11} className="text-zinc-700" />
              <span className="text-zinc-300 truncate max-w-[200px]">{activeSession?.title || 'New Chat'}</span>
            </div>
            {/* Context/Dir Management */}
            <div className="flex items-center gap-2 ml-4">
              {includeDirs.length > 0 && (
                <div className="flex gap-1">
                  {includeDirs.map(d => (
                    <div key={d} className="bg-white/5 text-zinc-400 text-[10px] px-2 py-0.5 rounded flex items-center gap-1">
                      <Folder size={10} /> {d.split('\\').pop()}
                      <button onClick={() => setIncludeDirs(prev => prev.filter(x => x !== d))} className="hover:text-white"><X size={10} /></button>
                    </div>
                  ))}
                </div>
              )}
              <button onClick={() => setShowDirInput(!showDirInput)} className="text-zinc-500 hover:text-white transition-colors" title="Add Context Directory">
                <Folder size={14} />
              </button>
              {showDirInput && (
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Path..."
                    value={newDir}
                    onChange={e => setNewDir(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && newDir) {
                        setIncludeDirs(prev => [...prev, newDir]);
                        setNewDir('');
                        setShowDirInput(false);
                      }
                    }}
                    className="bg-[#0a0a0a] border border-white/10 text-white text-xs px-2 py-1 rounded w-32 outline-none"
                    autoFocus
                  />
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3">
            {isProcessing && (
              <button
                onClick={stopGeneration}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 text-[10px] font-bold uppercase tracking-tight hover:bg-red-500/20 transition-all"
              >
                <Square size={10} fill="currentColor" /> Stop
              </button>
            )}
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full ${accent.bg} border ${accent.border}`}>
              <div className={`w-1.5 h-1.5 rounded-full ${isProcessing ? 'bg-amber-500' : 'bg-emerald-500'} ${isProcessing ? 'animate-pulse' : ''}`} />
              <span className={`text-[10px] font-bold ${accent.text} uppercase tracking-tighter`}>
                {isProcessing ? 'Processing' : 'Ready'}
              </span>
            </div>
          </div>
        </header>

        {/* Messages area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-8 space-y-8 scrollbar-thin">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-zinc-800 to-zinc-900 flex items-center justify-center mb-6 shadow-2xl border border-white/5">
                <Sparkles size={32} className="text-zinc-400" />
              </div>
              <h2 className="text-xl font-bold text-white mb-2 tracking-tight">Ready to go.</h2>
              <p className="text-sm text-zinc-500 max-w-sm leading-relaxed mb-8">
                Ask anything using {AVAILABLE_MODELS.find(m => m.id === selectedModel)?.name}, or run system commands directly.
              </p>
              <div className="flex flex-wrap gap-2 max-w-md justify-center">
                {['Explain quantum computing', 'Write a Python script', 'git status', 'Summarize this folder'].map(suggestion => (
                  <button
                    key={suggestion}
                    onClick={() => { setInput(suggestion); inputRef.current?.focus(); }}
                    className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/5 text-xs text-zinc-400 hover:text-white hover:border-white/10 transition-all"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto w-full space-y-10 pb-12">
              {messages.map((m, i) => (
                <div key={i} className="group animate-in">
                  <div className="flex items-start gap-4">
                    <div className={`w-8 h-8 rounded-xl flex-shrink-0 flex items-center justify-center border shadow-lg ${m.role === 'user'
                      ? 'bg-zinc-800 border-zinc-700 text-zinc-300'
                      : m.role === 'error'
                        ? 'bg-red-900/30 border-red-500/30 text-red-400'
                        : `bg-gradient-to-br from-blue-600 to-indigo-700 border-blue-500 text-white`
                      }`}>
                      {m.role === 'user' ? <User size={14} /> : m.role === 'error' ? <X size={14} /> : <Cpu size={14} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1.5">
                        <span className="text-[11px] font-bold text-white uppercase tracking-tight">
                          {m.role === 'user' ? 'You' : m.role === 'error' ? 'Error' : 'Gemini'}
                        </span>
                        <span className="text-[10px] text-zinc-600 font-medium">
                          {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className={`text-[13px] leading-relaxed ${m.role === 'user'
                        ? 'font-mono bg-white/[0.02] p-3 rounded-lg border border-white/5 text-zinc-300'
                        : m.role === 'error'
                          ? 'text-red-400 bg-red-500/5 p-3 rounded-lg border border-red-500/10'
                          : 'text-zinc-300'
                        }`}>
                        {m.role === 'user' ? (
                          <span>{m.content}</span>
                        ) : (
                          <div className="prose prose-invert prose-sm max-w-none prose-pre:bg-transparent prose-pre:p-0">
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm]}
                              components={{
                                code({ node, inline, className, children, ...props }: any) {
                                  const match = /language-(\w+)/.exec(className || '');
                                  const codeString = String(children).replace(/\n$/, '');
                                  return !inline && match ? (
                                    <div className="relative my-4 rounded-xl overflow-hidden border border-white/5 shadow-xl bg-[#0d0d0d]">
                                      <div className="px-4 py-2 flex items-center justify-between bg-white/[0.02] border-b border-white/5">
                                        <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{match[1]}</span>
                                        <CopyButton text={codeString} size={12} />
                                      </div>
                                      <SyntaxHighlighter
                                        children={codeString}
                                        style={vscDarkPlus}
                                        language={match[1]}
                                        PreTag="div"
                                        customStyle={{ margin: 0, padding: '1rem', fontSize: '0.8rem', background: 'transparent' }}
                                        {...props}
                                      />
                                    </div>
                                  ) : (
                                    <code className="bg-white/10 px-1.5 py-0.5 rounded text-blue-400 text-xs font-mono" {...props}>
                                      {children}
                                    </code>
                                  );
                                }
                              }}
                            >
                              {m.content}
                            </ReactMarkdown>
                          </div>
                        )}
                      </div>

                      {m.role === 'assistant' && (
                        <div className="mt-3 pt-3 border-t border-white/[0.03] flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <ModelIcon icon={AVAILABLE_MODELS.find(mdl => mdl.id === m.model)?.icon || 'zap'} className={accent.text} />
                            <span className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">
                              {m.model || selectedModel}
                            </span>
                          </div>
                          <CopyButton text={m.content} size={12} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {isProcessing && messages[messages.length - 1]?.role !== 'assistant' && (
                <div className="flex items-center gap-4">
                  <div className={`w-8 h-8 rounded-xl ${accent.bg} border ${accent.border} flex items-center justify-center`}>
                    <Cpu size={14} className={accent.text} />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1">
                      <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '200ms' }} />
                      <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '400ms' }} />
                    </div>
                    <span className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest ml-2">Processing...</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Input area */}
        <div className="p-5 max-w-4xl mx-auto w-full relative z-30">
          {/* Attached Files Chips */}
          {attachedFiles.length > 0 && (
            <div className="flex gap-2 mb-2 px-1 flex-wrap">
              {attachedFiles.map((f, i) => (
                <div key={i} className="bg-white/10 border border-white/10 rounded-lg px-2 py-1 text-xs text-zinc-300 flex items-center gap-2">
                  <span className="truncate max-w-[200px]">{f.name}</span>
                  <button onClick={() => setAttachedFiles(prev => prev.filter((_, idx) => idx !== i))} className="hover:text-white"><X size={12} /></button>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className={`relative bg-[#0d0d0d] border rounded-2xl shadow-2xl transition-all duration-300 overflow-hidden group
                ${isProcessing ? 'border-amber-500/20 shadow-amber-900/10' : 'border-white/10 focus-within:border-blue-500/40 focus-within:shadow-blue-900/10'}
              `}
          >
            <textarea
              ref={inputRef as any}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey && settings.sendOnEnter) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              disabled={isProcessing}
              placeholder={`Message ${AVAILABLE_MODELS.find(m => m.id === selectedModel)?.name}...`}
              className="w-full bg-transparent text-[13.5px] text-white px-5 py-4 min-h-[50px] max-h-[200px] outline-none resize-none placeholder-zinc-600 leading-relaxed scrollbar-thin"
              rows={1}
              style={{ height: 'auto' }}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = 'auto';
                target.style.height = `${Math.min(target.scrollHeight, 200)}px`;
              }}
            />

            <div className="flex items-center justify-between px-3 pb-3 pt-0">
              <div className="flex items-center gap-1">
                {/* File Attachment */}
                <button
                  type="button"
                  onClick={() => {
                    const input = document.createElement('input');
                    input.type = 'file';
                    input.multiple = true;
                    input.onchange = (e) => {
                      const files = Array.from((e.target as HTMLInputElement).files || []);
                      setAttachedFiles(prev => [...prev, ...files]);
                    };
                    input.click();
                  }}
                  className="p-2 rounded-lg text-zinc-500 hover:text-zinc-300 hover:bg-white/5 transition-colors"
                  title="Attach files"
                >
                  <Paperclip size={16} />
                </button>

                <button
                  type="button"
                  onClick={() => setShowModelSelector(!showModelSelector)}
                  className={`text-xs px-2 py-1.5 rounded hover:bg-white/5 transition-colors flex items-center gap-1.5 ${accent.text} opacity-70 hover:opacity-100 font-medium`}
                >
                  <ModelIcon icon={AVAILABLE_MODELS.find(m => m.id === selectedModel)?.icon || 'zap'} className="" />
                  {AVAILABLE_MODELS.find(m => m.id === selectedModel)?.name}
                </button>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-[10px] text-zinc-600 font-medium hidden sm:block">
                  {settings.sendOnEnter ? 'Return to send' : 'Ctrl + Return to send'}
                </span>

                {isProcessing ? (
                  <button
                    type="button"
                    onClick={stopGeneration}
                    className="p-2 rounded-xl bg-red-600/10 text-red-400 hover:bg-red-600/20 transition-all border border-red-600/20"
                  >
                    <Square size={16} fill="currentColor" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    className={`p-2 rounded-xl transition-all ${!input.trim()
                      ? 'text-zinc-700 bg-zinc-900/50'
                      : `text-white ${accent.primary} hover:opacity-90 shadow-lg ${accent.shadow} scale-105 active:scale-95`
                      }`}
                  >
                    <Send size={16} />
                  </button>
                )}
              </div>
            </div>
          </form>
        </div>
      </div>

      <style>{`
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slide-up { from { transform: translateY(8px); } to { transform: translateY(0); } }
        .animate-in { animation: fade-in 0.4s ease-out forwards, slide-up 0.4s ease-out forwards; }
        .scrollbar-thin::-webkit-scrollbar { width: 5px; }
        .scrollbar-thin::-webkit-scrollbar-track { background: transparent; }
        .scrollbar-thin::-webkit-scrollbar-thumb { background: #222; border-radius: 3px; }
        .scrollbar-thin::-webkit-scrollbar-thumb:hover { background: #333; }
      `}</style>
    </div>
  );
};

export default App;