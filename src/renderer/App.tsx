import React, { useState, useRef, useEffect } from 'react';
import { Terminal, Send, History, Settings, Files, User, Sparkles, AlertCircle, Copy, Check } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

const { ipcRenderer } = window.require('electron');

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

const App: React.FC = () => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const currentMessageRef = useRef<string>('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isProcessing) return;

    const userMessage = input;
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setInput('');
    setIsProcessing(true);
    currentMessageRef.current = '';

    // Execute the command via Gemini CLI
    ipcRenderer.send('execute-command', `gemini "${userMessage.replace(/"/g, '\\"')}"`);
  };

  useEffect(() => {
    const handleStdout = (_event: any, chunk: string) => {
      currentMessageRef.current += chunk;
      setMessages(prev => {
        const lastMessage = prev[prev.length - 1];
        if (lastMessage && lastMessage.role === 'assistant') {
          return [...prev.slice(0, -1), { ...lastMessage, content: currentMessageRef.current }];
        } else {
          return [...prev, { role: 'assistant', content: currentMessageRef.current }];
        }
      });
    };

    const handleStderr = (_event: any, chunk: string) => {
      setMessages(prev => [...prev, { role: 'system', content: chunk }]);
    };

    const handleClose = (_event: any, _code: number) => {
      setIsProcessing(false);
    };

    ipcRenderer.on('command-stdout', handleStdout);
    ipcRenderer.on('command-stderr', handleStderr);
    ipcRenderer.on('command-close', handleClose);

    return () => {
      ipcRenderer.removeAllListeners('command-stdout');
      ipcRenderer.removeAllListeners('command-stderr');
      ipcRenderer.removeAllListeners('command-close');
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isProcessing]);

  return (
    <div className="flex h-screen bg-background text-zinc-300 font-sans selection:bg-accent/30">
      {/* Sidebar */}
      <div className="w-16 flex flex-col items-center py-6 bg-sidebar border-r border-white/5">
        <div className="mb-10 text-accent drop-shadow-[0_0_8px_rgba(59,130,246,0.5)]">
          <Sparkles size={28} />
        </div>
        <div className="flex flex-col gap-8 flex-1">
          <div className="p-2 rounded-xl bg-accent/10 text-accent cursor-pointer border border-accent/20 transition-all shadow-lg shadow-accent/5" title="Terminal"><Terminal size={20} /></div>
          <div className="p-2 rounded-xl hover:bg-white/5 hover:text-white cursor-pointer transition-all" title="History"><History size={20} /></div>
          <div className="p-2 rounded-xl hover:bg-white/5 hover:text-white cursor-pointer transition-all" title="Files"><Files size={20} /></div>
        </div>
        <div className="flex flex-col gap-6">
          <div className="p-2 rounded-xl hover:bg-white/5 hover:text-white cursor-pointer transition-all" title="Settings"><Settings size={20} /></div>
          <div className="p-2 rounded-xl hover:bg-white/5 hover:text-white cursor-pointer transition-all" title="Profile"><User size={20} /></div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#080808]">
        {/* Header */}
        <div className="h-14 border-b border-white/5 flex items-center px-8 justify-between flex-shrink-0 backdrop-blur-md bg-background/50 sticky top-0 z-10">
          <h1 className="text-xs font-bold tracking-[0.2em] flex items-center gap-3 text-zinc-400">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-accent"></span>
            </span>
            AETHER SESSION
          </h1>
          <div className="flex items-center gap-4">
             <div className="text-[10px] text-zinc-500 font-mono bg-white/5 px-3 py-1 rounded-full border border-white/5">C:\Users\pariz</div>
          </div>
        </div>

        {/* Chat Area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-8 pt-8 space-y-8 scroll-smooth pb-12">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-zinc-600 space-y-6">
              <div className="relative">
                <Sparkles size={64} className="text-zinc-800 animate-pulse" />
                <div className="absolute -top-2 -right-2 bg-accent/20 p-1 rounded-full border border-accent/30">
                  <Terminal size={12} className="text-accent" />
                </div>
              </div>
              <div className="text-center space-y-2">
                <p className="text-sm font-semibold text-zinc-400 tracking-wide uppercase">Initiate Connection</p>
                <p className="text-xs text-zinc-500 italic max-w-xs">Ask anything, run system commands, or manage your project with Gemini CLI.</p>
              </div>
            </div>
          ) : (
            messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
                <div className={`max-w-[90%] rounded-2xl overflow-hidden shadow-2xl ${
                  m.role === 'user' 
                    ? 'bg-accent/5 border border-accent/20 text-accent-300' 
                    : m.role === 'system'
                    ? 'bg-red-950/20 border border-red-900/30 text-red-400'
                    : 'bg-zinc-900/40 border border-white/5 text-zinc-300'
                }`}>
                  <div className={`px-4 py-2 text-[9px] uppercase tracking-widest font-bold flex items-center justify-between border-b ${
                    m.role === 'user' ? 'border-accent/10 bg-accent/5' : 'border-white/5 bg-white/2'
                  }`}>
                    <span>{m.role === 'user' ? 'User Instruction' : m.role === 'system' ? 'System Warning' : 'Aether Response'}</span>
                    {m.role === 'assistant' && <div className="flex gap-2"><div className="w-1.5 h-1.5 rounded-full bg-zinc-700" /></div>}
                  </div>
                  <div className="p-5">
                    <ReactMarkdown 
                      remarkPlugins={[remarkGfm]}
                      className="prose prose-invert prose-sm max-w-none prose-pre:bg-transparent prose-pre:p-0"
                      components={{
                        code({node, inline, className, children, ...props}: any) {
                          const match = /language-(\w+)/.exec(className || '')
                          return !inline && match ? (
                            <div className="relative group my-4 rounded-xl overflow-hidden border border-white/10 shadow-lg">
                              <div className="bg-zinc-800/50 px-4 py-2 text-[10px] text-zinc-400 flex justify-between items-center border-b border-white/5 uppercase tracking-tighter">
                                {match[1]}
                                <button className="hover:text-accent transition-colors"><Copy size={12}/></button>
                              </div>
                              <SyntaxHighlighter
                                children={String(children).replace(/\n$/, '')}
                                style={vscDarkPlus}
                                language={match[1]}
                                PreTag="div"
                                customStyle={{ margin: 0, padding: '1.25rem', fontSize: '0.8rem', background: 'transparent' }}
                                {...props}
                              />
                            </div>
                          ) : (
                            <code className="bg-white/10 px-1.5 py-0.5 rounded text-accent-300 text-xs font-mono" {...props}>
                              {children}
                            </code>
                          )
                        },
                        p: ({children}) => <p className="mb-4 last:mb-0 leading-relaxed">{children}</p>,
                        ul: ({children}) => <ul className="mb-4 list-disc list-inside space-y-1 text-zinc-400">{children}</ul>,
                        li: ({children}) => <li className="text-zinc-300 ml-2">{children}</li>,
                      }}
                    >
                      {m.content}
                    </ReactMarkdown>
                  </div>
                </div>
              </div>
            ))
          )}
          {isProcessing && !currentMessageRef.current && (
            <div className="flex justify-start">
              <div className="bg-zinc-900/40 border border-white/5 rounded-2xl p-6 flex items-center gap-4 shadow-xl">
                <div className="flex gap-1.5">
                  <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '200ms' }} />
                  <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '400ms' }} />
                </div>
                <span className="text-xs font-bold text-zinc-500 uppercase tracking-widest animate-pulse">Computing Response...</span>
              </div>
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="p-8 flex-shrink-0 bg-gradient-to-t from-background via-background to-transparent">
          <form onSubmit={handleSubmit} className="relative group max-w-5xl mx-auto">
            <div className="absolute -inset-1 bg-accent/20 rounded-2xl blur opacity-0 group-focus-within:opacity-100 transition duration-500"></div>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isProcessing}
              placeholder={isProcessing ? "Aether is processing command..." : "Ask Aether anything or run system commands..."}
              className="relative w-full bg-zinc-900/80 backdrop-blur-xl border border-white/10 rounded-2xl py-5 pl-6 pr-16 text-sm focus:outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-2xl text-white placeholder:text-zinc-600"
            />
            <button 
              type="submit"
              disabled={isProcessing || !input.trim()}
              className="absolute right-4 top-1/2 -translate-y-1/2 p-2.5 bg-accent text-white rounded-xl transition-all hover:scale-105 active:scale-95 disabled:bg-zinc-800 disabled:text-zinc-600 disabled:scale-100 shadow-lg shadow-accent/20"
            >
              <Send size={20} />
            </button>
          </form>
          <div className="mt-4 flex justify-between items-center text-[10px] text-zinc-600 font-bold uppercase tracking-[0.2em] px-2 max-w-5xl mx-auto">
            <div className="flex gap-6">
              <span className="flex items-center gap-2 text-zinc-500"><Terminal size={10} className="text-accent" /> Bridge Active</span>
              <span className="flex items-center gap-2 text-zinc-500"><AlertCircle size={10} className="text-accent" /> System Access</span>
            </div>
            <span className="bg-white/5 px-2 py-0.5 rounded border border-white/5">Aether v1.1.0</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;