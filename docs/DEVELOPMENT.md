# Development

## Prerequisites

- Node.js 20+
- npm

## Install and run

```bash
npm install
npm run dev
```

## Build extension output

```bash
npm run build
```

Build output is written to `build/`.

## Load unpacked in Chrome

1. Open `chrome://extensions`
2. Enable `Developer mode`
3. Click `Load unpacked`
4. Select the `build` directory

## Build for Firefox

```bash
npm run build:firefox
```

Firefox output is written to `build-firefox/`.

## Load temporary add-on in Firefox

1. Open `about:debugging#/runtime/this-firefox`
2. Click `Load Temporary Add-on...`
3. Select `build-firefox/manifest.json`
