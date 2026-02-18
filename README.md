# Sakinah

A simple Qur'an recitation web app with optional natural ambience (rain, waves, forest) to support focus and calm listening.

## Features

- **Qur'an recitation** — Full surah audio from [mp3quran.net](https://mp3quran.net) with multiple reciters
- **Natural ambience** — Procedural rain, waves, and forest sounds via Web Audio API
- **Sleep timer** — Stop playback after 15, 30, 45, 60, or 90 minutes
- **Repeat mode** — Loop the current surah
- **Playback speed** — 0.75×, 1×, 1.25×, 1.5×
- **Dark mode** — Toggle for night listening
- **Keyboard shortcuts** — Space: play/pause, ←/→: seek 10 seconds
- **Persistence** — Remembers last surah, reciter, volume, and preferences

## Run locally

Open `index.html` in a browser, or serve the folder with any static server:

```bash
npx serve .
# or
python -m http.server 8000
```

Then visit `http://localhost:3000` (or `http://localhost:8000`).

## Data sources

- **Qur'an chapters** — [api.quran.com](https://api.quran.com)
- **Qur'an audio** — [mp3quran.net API](https://mp3quran.net/api/v3)
- **Ambience** — Procedural Web Audio API (no external files)
