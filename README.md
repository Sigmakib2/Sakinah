# Sakinah

A simple Qur'an recitation web app. Available as a **lightweight desktop app** (Tauri) for Windows with **Discord Rich Presence** support.

## Download & Install (Windows)

| Installer | Description |
|-----------|-------------|
| **[Sakinah_1.0.0_x64-setup.exe](https://github.com/Sigmakib2/Sakinah/releases/latest)** | NSIS installer — recommended for most users |
| **[Sakinah_1.0.0_x64_en-US.msi](https://github.com/Sigmakib2/Sakinah/releases/latest)** | MSI installer — for enterprise/deployment |

1. Go to [Releases](https://github.com/Sigmakib2/Sakinah/releases/latest)
2. Download either the `.exe` or `.msi` file
3. Run the installer and follow the prompts
4. Launch **Sakinah** from the Start menu or desktop shortcut

**Requirements:** Windows 10/11 (64-bit), [WebView2](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) (usually pre-installed)

## Features

- **Qur'an recitation** — Full surah audio from [mp3quran.net](https://mp3quran.net) with multiple reciters
- **Discord Rich Presence** — Show what you're listening to on Discord (desktop app only)
- **Sleep timer** — Stop playback after 15, 30, 45, 60, or 90 minutes
- **Repeat mode** — Loop the current surah
- **Playback speed** — 0.75×, 1×, 1.25×, 1.5×
- **Dark mode** — Toggle for night listening
- **Keyboard shortcuts** — Space: play/pause, ←/→: seek 10 seconds
- **Persistence** — Remembers last surah, reciter, volume, and preferences

## Run in browser

Open `index.html` in a browser, or serve the folder with any static server:

```bash
npx serve .
# or
python -m http.server 8000
```

Then visit `http://localhost:3000` (or `http://localhost:8000`).

## Desktop app (Windows)

Sakinah can run as a native desktop app using [Tauri](https://tauri.app/) — a lightweight alternative to Electron that uses the system WebView.

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Rust](https://rustup.rs/) — install via `rustup` (required for Tauri)
- [WebView2](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) (usually pre-installed on Windows 10/11)

### Run in development

```bash
npm install
npm run tauri:dev
```

### Build installer

```bash
npm run tauri:build
```

Installers are copied to the `releases/` folder:
- `releases/Sakinah_1.0.0_x64-setup.exe` (NSIS)
- `releases/Sakinah_1.0.0_x64_en-US.msi` (MSI)

To publish: create a [GitHub Release](https://github.com/Sigmakib2/Sakinah/releases/new), upload the files from `releases/`, and tag the version.

### Discord Rich Presence

To show your current recitation on Discord:

1. Create an application at [Discord Developer Portal](https://discord.com/developers/applications)
2. Copy your **Application ID** (Client ID)
3. Open `src-tauri/src/lib.rs` and replace `YOUR_DISCORD_CLIENT_ID` with your ID:

```rust
const DISCORD_CLIENT_ID: &str = "1234567890123456789";
```

4. Rebuild the app. Discord must be running for presence to appear.
5. Use the **Discord** toggle in the player toolbar to enable/disable presence.

## Data sources

- **Qur'an chapters** — [api.quran.com](https://api.quran.com)
- **Qur'an audio** — [mp3quran.net API](https://mp3quran.net/api/v3)
