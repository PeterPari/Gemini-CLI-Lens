import React, { useState, useRef, useEffect } from 'react';
import { Terminal, Send, History, Settings, Files, User, Sparkles, AlertCircle, Copy, Check, ChevronRight, Command, Cpu } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

const { ipcRenderer } = window.require('electron');

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
}

const App: React.FC = () => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const currentMessageRef = useRef<string>('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isProcessing) return;

    const userMessage = input;
    setMessages(prev => [...prev, { role: 'user', content: userMessage, timestamp: new Date() }]);
    setInput('');
    setIsProcessing(true);
    currentMessageRef.current = '';

    // Execute via Gemini CLI - if it doesn't start with a known command, prepend gemini
    const finalCmd = userMessage.startsWith('gemini') || userMessage.startsWith('dir') || userMessage.startsWith('ls') 
      ? userMessage 
      : `gemini "${userMessage.replace(/"/g, '\\"')}"`;
      
    ipcRenderer.send('execute-command', finalCmd);
  };

  useEffect(() => {
    const handleStdout = (_event: any, chunk: string) => {
      currentMessageRef.current += chunk;
      setMessages(prev => {
        const lastMessage = prev[prev.length - 1];
        if (lastMessage && lastMessage.role === 'assistant') {
          return [...prev.slice(0, -1), { ...lastMessage, content: currentMessageRef.current }];
        } else {
          return [...prev, { role: 'assistant', content: currentMessageRef.current, timestamp: new Date() }];
        }
      });
    };

    const handleClose = (_event: any, _code: number) => {
      setIsProcessing(false);
    };

    ipcRenderer.on('command-stdout', handleStdout);
    ipcRenderer.on('command-close', handleClose);

    return () => {
      ipcRenderer.removeAllListeners('command-stdout');
      ipcRenderer.removeAllListeners('command-close');
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isProcessing]);

  return (
    <div className="flex h-screen bg-[#050505] text-zinc-300 font-sans selection:bg-blue-500/30 overflow-hidden">
      {/* Sidebar */}
      <div className={`${sidebarOpen ? 'w-64' : 'w-0'} transition-all duration-300 border-r border-white/5 bg-[#080808] flex flex-col overflow-hidden`}>
        <div className="p-6 border-b border-white/5 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center shadow-lg shadow-blue-900/20">
            <Cpu size={18} className="text-white" />
          </div>
          <span className="font-bold text-white tracking-tight">AETHER</span>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          <div className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest px-2 mb-4">Navigation</div>
          <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg bg-white/5 text-white text-sm transition-all border border-white/5">
            <Terminal size={16} className="text-blue-400" /> Terminal Session
          </button>
          <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 text-zinc-400 hover:text-white text-sm transition-all group">
            <History size={16} className="group-hover:text-blue-400 transition-colors" /> History
          </button>
          <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 text-zinc-400 hover:text-white text-sm transition-all group">
            <Files size={16} className="group-hover:text-blue-400 transition-colors" /> File Explorer
          </button>
          
          <div className="pt-6 text-[10px] font-bold text-zinc-600 uppercase tracking-widest px-2 mb-4">Recent Projects</div>
          <div className="px-3 py-1 text-xs text-zinc-500 hover:text-zinc-300 cursor-pointer flex items-center gap-2">
            <ChevronRight size={12} /> Gemini-CLI-GUI
          </div>
          <div className="px-3 py-1 text-xs text-zinc-500 hover:text-zinc-300 cursor-pointer flex items-center gap-2">
            <ChevronRight size={12} /> Aether-App
          </div>
        </div>
        <div className="p-4 border-t border-white/5 space-y-1">
          <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 text-zinc-400 hover:text-white text-sm transition-all group">
            <Settings size={16} /> Settings
          </button>
          <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 text-zinc-400 hover:text-white text-sm transition-all group">
            <User size={16} /> User Profile
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Top Header */}
        <header className="h-14 border-b border-white/5 flex items-center px-6 justify-between bg-[#050505]/80 backdrop-blur-xl z-20">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-1.5 hover:bg-white/5 rounded-md text-zinc-500 transition-colors"
            >
              <ChevronRight size={18} className={`${sidebarOpen ? 'rotate-180' : ''} transition-transform`} />
            </button>
            <div className="h-4 w-[1px] bg-white/10" />
            <div className="flex items-center gap-2 text-xs font-medium">
              <span className="text-zinc-500">Workspace</span>
              <ChevronRight size={12} className="text-zinc-700" />
              <span className="text-zinc-200">Session #01</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
              <span className="text-[10px] font-bold text-blue-400 uppercase tracking-tighter">Gemini-CLI Connected</span>
            </div>
          </div>
        </header>

        {/* Chat / Content */}
        <div 
          ref={scrollRef} 
          className="flex-1 overflow-y-auto px-6 py-8 space-y-8 scrollbar-hide"
        >
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-zinc-800 to-zinc-900 flex items-center justify-center mb-6 shadow-2xl border border-white/5">
                <Sparkles size={32} className="text-zinc-400" />
              </div>
              <h2 className="text-xl font-bold text-white mb-2 tracking-tight">How can I help you today?</h2>
              <p className="text-sm text-zinc-500 max-w-sm leading-relaxed">
                Run commands, analyze files, or chat with Gemini directly from your system.
              </p>
              <div className="mt-8 grid grid-cols-2 gap-3 max-w-md w-full">
                {['gemini "list files"', 'gemini "explain src/main.ts"', 'dir', 'npm test'].map(cmd => (
                  <button 
                    key={cmd}
                    onClick={() => setInput(cmd)}
                    className="p-3 rounded-xl bg-white/2 border border-white/5 text-[11px] text-zinc-400 hover:bg-white/5 hover:border-white/10 hover:text-zinc-200 transition-all text-left font-mono"
                  >
                    {cmd}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto w-full space-y-10">
              {messages.map((m, i) => (
                <div key={i} className="group animate-in fade-in slide-in-from-bottom-2 duration-500">
                  <div className="flex items-start gap-4">
                    <div className={`w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center border shadow-sm ${
                      m.role === 'user' 
                        ? 'bg-zinc-800 border-zinc-700 text-zinc-300' 
                        : 'bg-blue-600 border-blue-500 text-white'
                    }`}>
                      {m.role === 'user' ? <User size={14} /> : <Cpu size={14} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1.5">
                        <span className="text-xs font-bold text-white uppercase tracking-tight">
                          {m.role === 'user' ? 'You' : 'Aether'}
                        </span>
                        <span className="text-[10px] text-zinc-600">
                          {m.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className={`text-sm leading-relaxed text-zinc-300 ${m.role === 'user' ? 'font-mono' : ''}`}>
                        <ReactMarkdown 
                          remarkPlugins={[remarkGfm]}
                          className="prose prose-invert prose-sm max-w-none prose-pre:bg-transparent prose-pre:p-0"
                          components={{
                            code({node, inline, className, children, ...props}: any) {
                              const match = /language-(\w+)/.exec(className || '')
                              return !inline && match ? (
                                <div className="relative my-6 rounded-xl overflow-hidden border border-white/5 shadow-2xl bg-[#0d0d0d]">
                                  <div className="px-4 py-2 flex items-center justify-between bg-white/2 border-b border-white/5">
                                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{match[1]}</span>
                                    <button className="text-zinc-500 hover:text-white transition-colors"><Copy size={12} /></button>
                                  </div>
                                  <SyntaxHighlighter
                                    children={String(children).replace(/\n$/, '')}
                                    style={vscDarkPlus}
                                    language={match[1]}
                                    PreTag="div"
                                    customStyle={{ margin: 0, padding: '1.25rem', fontSize: '0.85rem', background: 'transparent' }}
                                    {...props}
                                  />
                                </div>
                              ) : (
                                <code className="bg-white/10 px-1.5 py-0.5 rounded text-blue-400 text-xs font-mono" {...props}>
                                  {children}
                                </code>
                              )
                            }
                          }}
                        >
                          {m.content}
                        </ReactMarkdown>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {isProcessing && (
                <div className="flex items-center gap-4 animate-pulse">
                  <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center">
                    <Cpu size={14} className="text-blue-500" />
                  </div>
                  <div className="flex gap-1">
                    <div className="w-1 h-1 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-1 h-1 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '200ms' }} />
                    <div className="w-1 h-1 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '400ms' }} />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Floating Input Area */}
        <div className="p-6 max-w-4xl mx-auto w-full relative z-30">
          <form 
            onSubmit={handleSubmit}
            className="relative bg-[#0d0d0d] border border-white/10 rounded-2xl shadow-2xl focus-within:border-blue-500/50 transition-all duration-300"
          >
            <div className="flex items-center px-4 py-3 gap-3">
              <Command size={18} className="text-zinc-600" />
              <input 
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={isProcessing}
                placeholder="Message Aether or run command..."
                className="flex-1 bg-transparent border-none outline-none text-sm text-white placeholder:text-zinc-600 py-1"
              />
              <button 
                type="submit"
                disabled={!input.trim() || isProcessing}
                className={`p-2 rounded-xl transition-all ${
                  !input.trim() || isProcessing 
                    ? 'text-zinc-700' 
                    : 'text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/20'
                }`}
              >
                <Send size={18} />
              </button>
            </div>
            <div className="flex items-center px-4 py-2 border-t border-white/5 bg-white/2 rounded-b-2xl justify-between">
              <div className="flex gap-4">
                <span className="text-[9px] font-bold text-zinc-600 uppercase tracking-tighter flex items-center gap-1.5 hover:text-zinc-400 cursor-pointer transition-colors">
                  <Files size={10} /> Attach Files
                </span>
                <span className="text-[9px] font-bold text-zinc-600 uppercase tracking-tighter flex items-center gap-1.5 hover:text-zinc-400 cursor-pointer transition-colors">
                  <Sparkles size={10} /> Model: Gemini-2.0
                </span>
              </div>
              <span className="text-[9px] font-bold text-zinc-700 uppercase tracking-[0.2em]">Aether v1.2.0</span>
            </div>
          </form>
        </div>
      </div>

      <style>{`
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slide-in-from-bottom-2 { from { transform: translateY(8px); } to { transform: translateY(0); } }
        .animate-in { animation: fade-in 0.5s ease-out forwards, slide-in-from-bottom-2 0.5s ease-out forwards; }
      `}</style>
    </div>
  );
};

export default App;