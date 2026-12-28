# Needle & Groove

Needle & Groove is a React and TypeScript vinyl-collection app built with Vite and Tailwind CSS. It hydrates album artwork, metadata, and 30-second previews through the iTunes API, stores custom records locally, and provides search, filtering, album details, and browser audio playback.

**[Open the live demo](https://vinyl-collection-rose.vercel.app/#about)**

## Screenshots

### Listening room hero

![Needle & Groove listening room hero](./docs/collection-hero.png)

### Animated turntable tonearm

![Animated turntable tonearm](./docs/turntable-tonearm.png)

## Features

- Responsive, minimalist listening-room interface with a high-contrast gallery layout
- Album cards with artwork, artist, pressing details, and interactive vinyl pop-out effects
- Hero turntable with a spinning LP, tonearm cue drop, groove tracking, and return-to-rest motion
- iTunes Search API integration for artwork, release metadata, tracklists, and 30-second previews
- Global audio playback state with play, pause, previous, next, seek, and volume controls
- Album detail drawer with track-level preview controls
- Search by album or artist, plus quick artist filters
- Add-record flow that hydrates new albums and persists custom records in `localStorage`
- Graceful fallback UI when artwork or preview audio is unavailable

## Tech stack

- React 18
- TypeScript
- Vite
- Tailwind CSS
- Lucide React icons
- iTunes Search API

## Getting started

### Requirements

- Node.js 18+
- npm

### Install and run locally

```bash
npm install
npm run dev
```

Vite will print a local URL, usually `http://localhost:5173`.

### Create a production build

```bash
npm run build
```

### Preview the production build

```bash
npm run preview
```

## Project structure

```text
src/
  context/       Global audio playback context
  data/          Seed vinyl collection data
  services/      iTunes API client and hydration helpers
  App.tsx        Main application UI and interactions
  index.css      Visual system and turntable animations
```

The initial collection lives in `src/data/records.json`, so new seed records can be added without changing the main UI code.

## Notes

Album artwork, metadata, and preview availability depend on the iTunes Search API and the selected storefront. Custom additions are stored in the browser that created them and are not synced between devices.

