# PROGMON

PROGMON is a programmable meditation studio. Build a personal practice from voice prompts, breathing, silence, bells, and timers; then save a private text or audio reflection.

The MVP is a client-only Expo Router application targeting mobile web. There is no account, server, analytics, or cloud storage. IndexedDB stores all meditations, recordings, sessions, and reflections in the current browser.

Current verified preview: [progmon--l8l11zuzdn.expo.app](https://progmon--l8l11zuzdn.expo.app)

## Run locally

Requirements: Node.js 24+ and npm.

```powershell
npm install
npm run web
```

Microphone access works on `localhost`. Phone testing must use an HTTPS preview deployment because mobile browsers require a secure origin for recording.

## Release gate

```powershell
npm run verify
```

This runs strict TypeScript checking, the Vitest suite, and an Expo static web export. The deployable artifact is written to `dist/`.

## Deploy with EAS Hosting

Production promotion is intentionally manual for the MVP:

```powershell
npx eas-cli@latest login
npx eas-cli@latest deploy
```

Test the resulting immutable preview URL on iOS Safari and Android Chrome. Once that exact build passes, promote it from the EAS dashboard or deploy it to the production alias:

```powershell
npx eas-cli@latest deploy --prod
```

Retain the previous deployment ID so the production alias can be rolled back immediately. The static `dist/` directory can also be hosted on any HTTPS static host.

## MVP behavior

- Three-screen, skippable and replayable introduction.
- Meditation library with create, rename, duplicate, and guarded delete.
- Vertical editor with all five block types and accessible move controls.
- Foreground playback with preflight validation, pause/resume, breathing phases, wake lock, and safe pause when hidden.
- Text and audio reflections attached to saved sessions.
- Versioned, transactional IndexedDB persistence.
- Installable manifest without a service worker, preventing stale app-shell caches during the hackathon.

## Privacy and limitations

Data never leaves the browser. Clearing site data or uninstalling the web app can permanently remove it. The MVP does not provide sync, backup/export, speech-to-text, background playback, or native app-store builds.

## Project layout

- `src/domain`: models, timing helpers, playback reducer, and ports.
- `src/data`: IndexedDB repository and schema migration.
- `src/services`: Expo audio playback and browser wake-lock adapters.
- `src/components`: calm UI primitives, recording, and audio preview controls.
- `src/app`: Expo Router screens for onboarding/library, editor, player, journal, reflection, and about.
