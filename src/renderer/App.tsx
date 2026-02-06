import React, { useState, useRef, useEffect } from 'react';
import { Terminal, Send, History, Settings, Files, User, Sparkles, AlertCircle } from 'lucide-react';

const { ipcRenderer } = window.require('electron');

const App: React.FC = () => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<{role: 'user' | 'assistant' | 'system', content: string}[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isProcessing) return;

    const userMessage = input;
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setInput('');
    setIsProcessing(true);

    // Execute the command via Gemini CLI
    // We wrap the input in 'gemini' to ensure it uses the CLI
    ipcRenderer.send('execute-command', `gemini "${userMessage.replace(/"/g, '\\"')}"`);
  };

  useEffect(() => {
    const handleResult = (_event: any, response: any) => {
      setIsProcessing(false);
      if (response.error) {
        setMessages(prev => [...prev, { 
          role: 'system', 
          content: `Error: ${response.error}\n${response.stderr || ''}` 
        }]);
      } else {
        setMessages(prev => [...prev, { 
          role: 'assistant', 
          content: response.stdout || 'Command executed successfully with no output.' 
        }]);
      }
    };

    ipcRenderer.on('command-result', handleResult);
    return () => {
      ipcRenderer.removeListener('command-result', handleResult);
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isProcessing]);

  return (
    <div className="flex h-screen bg-background text-zinc-300 font-sans">
      {/* Sidebar */}
      <div className="w-16 flex flex-col items-center py-6 bg-sidebar border-r border-zinc-800">
        <div className="mb-8 text-accent">
          <Sparkles size={28} />
        </div>
        <div className="flex flex-col gap-6 flex-1">
          <div className="p-2 rounded-lg bg-zinc-800 text-white cursor-pointer" title="Terminal"><Terminal size={20} /></div>
          <div className="p-2 rounded-lg hover:bg-zinc-800 hover:text-white cursor-pointer transition-colors" title="History"><History size={20} /></div>
          <div className="p-2 rounded-lg hover:bg-zinc-800 hover:text-white cursor-pointer transition-colors" title="Files"><Files size={20} /></div>
        </div>
        <div className="flex flex-col gap-6">
          <div className="p-2 rounded-lg hover:bg-zinc-800 hover:text-white cursor-pointer transition-colors" title="Settings"><Settings size={20} /></div>
          <div className="p-2 rounded-lg hover:bg-zinc-800 hover:text-white cursor-pointer transition-colors" title="Profile"><User size={20} /></div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="h-14 border-b border-zinc-800 flex items-center px-6 justify-between flex-shrink-0">
          <h1 className="text-sm font-medium tracking-wide flex items-center gap-2">
            <span className="text-accent animate-pulse">•</span> AETHER SESSION
          </h1>
          <div className="text-xs text-zinc-500 font-mono truncate ml-4">C:\Users\pariz</div>
        </div>

        {/* Chat Area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-zinc-500 space-y-4">
              <Sparkles size={48} className="text-zinc-800" />
              <div className="text-center">
                <p className="text-sm font-medium text-zinc-400">Welcome to Aether</p>
                <p className="text-xs mt-1">Direct bridge to Gemini CLI</p>
              </div>
            </div>
          ) : (
            messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[90%] rounded-lg p-4 font-mono text-sm ${
                  m.role === 'user' 
                    ? 'bg-accent/10 border border-accent/20 text-accent-400' 
                    : m.role === 'system'
                    ? 'bg-red-950/20 border border-red-900/30 text-red-400'
                    : 'bg-zinc-900/50 border border-zinc-800 text-zinc-300'
                }`}>
                  <div className="flex items-center gap-2 mb-2 opacity-50 text-[10px] uppercase tracking-tighter">
                    {m.role === 'user' ? 'User Input' : m.role === 'system' ? 'System Error' : 'Gemini Output'}
                  </div>
                  <pre className="whitespace-pre-wrap break-words">{m.content}</pre>
                </div>
              </div>
            ))
          )}
          {isProcessing && (
            <div className="flex justify-start">
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 flex items-center gap-3">
                <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                <span className="text-xs text-zinc-500 ml-2 italic">Aether is thinking...</span>
              </div>
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="p-6 flex-shrink-0">
          <form onSubmit={handleSubmit} className="relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isProcessing}
              placeholder={isProcessing ? "Waiting for Gemini..." : "Type a command (e.g., 'list files in downloads')"}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl py-4 pl-4 pr-12 text-sm focus:outline-none focus:border-accent transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-2xl"
            />
            <button 
              type="submit"
              disabled={isProcessing || !input.trim()}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-accent text-white rounded-lg transition-all disabled:bg-zinc-800 disabled:text-zinc-600 shadow-lg"
            >
              <Send size={18} />
            </button>
          </form>
          <div className="mt-3 flex justify-between items-center text-[10px] text-zinc-600 uppercase tracking-widest px-1">
            <div className="flex gap-4">
              <span className="flex items-center gap-1"><Terminal size={10} /> CLI Mode</span>
              <span className="flex items-center gap-1"><AlertCircle size={10} /> Full System Access</span>
            </div>
            <span>v1.0.0</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;