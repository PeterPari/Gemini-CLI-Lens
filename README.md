# Gemini CLI Lens

A modern, fast, and beautiful GUI for the Google Gemini CLI.

![Gemini CLI Lens](./public/screenshot.png)

## Features

- **Native Speed**: Runs directly on top of `gemini-cli`.
- **Multimodal**: Drag & drop images and files.
- **Session Management**: Manage your CLI sessions visually.
- **Settings**: Toggle Screen Reader, Raw Output, and more.
- **System Command Support**: Run `git`, `npm`, etc. alongside your AI chats.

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
