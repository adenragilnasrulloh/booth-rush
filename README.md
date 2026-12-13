# Booth Rush

A 60-second tap-the-target arcade minigame built for event booths. One round takes under a minute, needs no login, no backend, and no external data — just a browser. It was designed to be played standing up, on a big screen, from across a booth.

Built with Vite + vanilla JS. Fully static site.

**Play it live:** https://adenragilnasrulloh.github.io/booth-rush/

## How to Play

1. The attract screen shows the title and "Tap to Play" while the booth is idle.
2. Hit the big **Start** button — the round lasts exactly **60 seconds**.
3. Targets appear at random positions in the arena. Click/tap them fast:
   - **Normal target: +10 points**
   - **Gold target: +25 points** — rare and disappears fast, grab it when you see it
   - **Trap: −15 points** — do *not* click it
4. **Combo multiplier:** every correct click in a row builds your streak (x2, x3, ... up to x5). Clicking empty arena space or hitting a trap resets the combo.
5. **Difficulty ramps every 15 seconds.** The round is split into four phases; each phase spawns targets faster and gives you less time to click them.
6. When time runs out you get your final score, accuracy, best combo, and a **rank**:
   - **Bronze** — up to 399 points
   - **Silver** — 400+ points
   - **Gold** — 800+ points
   - **Cloud9** — 1200+ points
7. Save your name or initials to the **local top-10 leaderboard** (stored in the browser's localStorage — nothing leaves the machine).

## Running Locally

Requires Node.js (any recent LTS) and npm.

```bash
# install dependencies
npm install

# start the dev server (Vite) with hot reload
npm run dev

# produce a production build in dist/
npm run build
```

The production build lands in `dist/` and can be served from any static host.

## Project Structure

```
index.html        — markup for attract / game / end screens
src/main.js       — game logic (spawn, scoring, combo, timer, leaderboard)
src/styles.css    — booth-friendly high-contrast styling
```

## License

Apache License 2.0 — see [LICENSE](LICENSE).
