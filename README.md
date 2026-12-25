# 🏓 PADDLE WARS

> Neon arcade table tennis — play vs Computer, with a friend on the same device, or online over Wi-Fi / the internet.

[![HTML5](https://img.shields.io/badge/HTML5-Canvas-orange?logo=html5)](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
[![CSS3](https://img.shields.io/badge/CSS3-Responsive-blue?logo=css3)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-yellow?logo=javascript)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![WebRTC](https://img.shields.io/badge/Multiplayer-PeerJS%20%2B%20WebRTC-green)](https://peerjs.com/)
[![Live Demo](https://img.shields.io/badge/LIVE-https%3A%2F%2Fpaddle--wars.onrender.com-1f6feb)](https://paddle-wars.onrender.com/)

---

## 🔗 Live Demo

**https://paddle-wars.onrender.com** — open and play directly, no installation or account required.

---

## 📸 Preview

<p align="center">
  <img src="preview.png" alt="Paddle Wars Home Screen" width="460">
</p>

---

## ✨ Features

### Game Modes
| Mode | Description |
| --- | --- |
| **VS Computer** | 3 difficulty levels (Easy / Medium / Difficult) with predictive AI |
| **2 Players · Local** | Same laptop with WASD + Arrow keys, or **two-finger multi-touch on one phone**; uses a flat 2D top-down board so both players get an equal view |
| **2 Players · Online** | Create a room → share the 6-character code or invite link → friend joins from any device over Wi-Fi / internet; guest sees the board rotated 180° so their bat is always at the bottom |

### Gameplay & Feel
- Real table-tennis rules: serve alternates every 2 points, ball must bounce on the opponent's half, out / net / double bounce / miss awards the point.
- **Tap to serve** — the ball never auto-launches for a human player.
- **Swing-speed shots** — faster bat swing = faster ball; swing direction controls angle, depth and spin.
- Each bat is locked to its own side of the net in all modes.
- Selectable match length: **5 / 10 / 15 / 21 points**.
- Automatic fullscreen on match start (where supported by the browser).

### Customization & Extras
- **4 superhero themes** with character art in the theme selectors and in-match decorations:
  - 🕷️ **Spider-Man** — corner webs + spider
  - 🟢 **Hulk** — gamma splash + fist
  - ⚡ **Thor** — lightning + hammer
  - 🤖 **Iron Man** — glowing arc reactors
- **4 bat designs**: Classic, Neon, Carbon, Retro.
- **Synthesized sound effects** (Web Audio API): separate bat hit, table bounce, net, score and UI click sounds, with mute toggle.
- **Player statistics** (matches / wins / streak) saved in `localStorage`.
- Preferences (theme, bat design, match length) are remembered across visits.

---

## 🛠️ Tech Stack

| Layer | Technology |
| --- | --- |
| UI | HTML5, CSS3 custom properties, Flexbox/Grid, keyframe animations |
| Rendering | HTML5 Canvas 2D (cached offscreen static layer + 3D-shaded dynamic objects) |
| Logic | Vanilla JavaScript (fixed-substep physics, state machine, AI) |
| Audio | Web Audio API (oscillators + filtered noise, zero audio files) |
| Multiplayer | PeerJS cloud signalling + WebRTC DataChannel (STUN + TURN relay fallback) |
| Local input | Pointer Events (multi-touch) + Keyboard Events |
| Storage | `localStorage` |
| Hosting | GitHub + Render Free Static Site |

---

## 📁 Project Structure

```text
Paddle-Wars/
├── index.html            # Title, mode select, difficulty, match HUD & overlays
├── style.css             # Theme palettes, responsive layout, animations
├── script.js             # Physics, AI, rendering, sound, local + online multiplayer
├── logo.png              # Game logo
├── preview.png           # Home screen preview
├── theme-spiderman.jpg   # Character art (theme dot + cover)
├── theme-hulk.jpg
├── theme-thor.jpg
├── theme-ironman.jpg
├── Paddle-Wars-Report.pdf # Complete project report
└── README.txt / README.md
```

---

## ▶️ How to Run Locally

1. Download / extract this repository (or `Paddle War.zip`).
2. Double-click `index.html`, **or** start a local server:
   ```bash
   python -m http.server 5500
   ```
   then open `http://localhost:5500`.
3. No backend, build step or dependencies are needed for local play. Online rooms need an internet connection.

---

## 🎮 Controls

| Player | Controls |
| --- | --- |
| Player 1 (bottom) | Drag / touch the table, or `W A S D` |
| Player 2 (top, local) | `← ↑ ↓ →` or `I J K L` |
| Phone (2P local) | Two fingers at once: lower finger = P1, upper finger = P2 |
| Serve | Tap the table or press `Space` / a movement key |
| Pause | `P` or `Esc` (offline modes) |
| Sound | `M` or the Sound button |
| Theme / Bat | Buttons on Home screen and in match; saved automatically |

---

## 📄 Project Report

Full architecture, technologies, working explanation, testing and future scope:
**[Paddle-Wars-Report.pdf](Paddle-Wars-Report.pdf)** (also available as DOCX in the submission zip).

---

## 🚀 Deployment

Deployed as a **Render Free Static Site** from this GitHub repository:
- Build command: *(empty)*
- Publish directory: `./`
- Permanent URL: **https://paddle-wars.onrender.com**
