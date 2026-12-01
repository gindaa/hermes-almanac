# Hermes's Almanac

An offline-first, mobile-friendly multi-game scoreboard web app, starting with **Gaplek** (Indonesian dominoes).

**Live App:** https://game-scoreboard-dusky.vercel.app

## Features

- **Game Selection Hub:** Extensible game registry starting with Gaplek, ready for additional tabletop and card games.
- **Individual (2–4 Players) & 2v2 Partners:** Supports custom player/team names and optional partner names.
- **Tap-a-Player Quick Scoring:** Tap any player card to open a hero numeric score input that auto-focuses and brings up the mobile numeric keypad immediately.
- **Gaplek Multipliers & Jebol Limit:** Supports Normal (`1×`), Balak (`2×` default), and Double-Blank `0-0` (`3×` default) multipliers, plus configurable Jebol target limits (`100`, `150`, `200`, or custom).
- **Multi-Match Series Tracking:** Tracks match wins across consecutive matches (`Match #1`, `Match #2`, ...) with collapsible Match History.
- **Undo & Score Log Editing:** Undo the last entry or delete any score entry with full recalculation (including reopening a finished match).
- **Temporary Local Persistence:** Saves active matches in browser `localStorage` with a sliding 24-hour TTL and zero backend required.

## Local Development

```sh
npm install
npm run dev
```

### Testing & Build

```sh
npm test
npm run build
```
