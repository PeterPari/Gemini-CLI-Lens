# Aether

Aether is a modern, high-performance desktop GUI for the Gemini CLI, inspired by the minimalist and powerful interface of Claude Code. It provides a native Windows experience with full system access, allowing you to interact with your local environment through Gemini's intelligence.

## Features

- **Terminal-First Design:** A sleek, dark-mode interface optimized for command-line interactions.
- **Native Windows Integration:** Built with Electron for seamless access to your file system and local tools.
- **Gemini CLI Power:** Full integration with the Gemini CLI, supporting all its native capabilities.
- **Fast & Responsive:** Powered by React, Vite, and Tailwind CSS.

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- Gemini CLI installed and configured on your system (`npm install -g @google/gemini-cli`)

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/Aether.git
   cd Aether
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

### Running the App

To start the development environment (Vite + Electron):

```bash
./run-aether.ps1
```

Or manually:

1. Start the Vite server: `npm run dev`
2. Launch Electron: `npm run dev:electron`

## Project Structure

- `src/main`: Electron main process logic and system integration.
- `src/renderer`: React frontend components and UI styling.
- `dist`: Compiled assets and distribution files.

## License

ISC
