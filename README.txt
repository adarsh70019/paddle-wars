PADDLE WARS — arcade table tennis (HTML5)

A table-tennis game in the style of the classic browser ping-pong games:
you drag your paddle and rally against the computer. First to 10 points wins.

FILES
- index.html      : all three screens (title screen, difficulty screen, match)
- style.css       : themed neon design and layout
- script.js       : game engine (physics, AI, sound, rendering)
- assets/logo.png : the Paddle Wars logo artwork
- old-version-backup/ : the previous version of the project (safe to delete)

HOW TO RUN
1. Open this folder in VS Code.
2. Start a local server:
   - Live Server extension: right-click index.html -> "Open with Live Server"
   - or in a terminal:  python -m http.server 5500
     then open http://localhost:5500
3. You can also just double-click index.html — it works without a server.

SCREENS
1. Title screen  -> shows the game name and "LET'S PLAY THE GAME"
2. Difficulty    -> EASY / MEDIUM / DIFFICULT, then START MATCH
3. Match         -> drag your paddle and rally to 10 points

CONTROLS
- Mouse / finger : drag on the table to move your paddle
- Keyboard       : W A S D or arrow keys
- P or Esc       : pause / resume
- M              : sound on / off (or use the Sound button)
- Theme dots     : pick a background on the title screen (saved for next time)
- Background btn : cycles background themes during a match
- Buttons        : Pause, Sound, Background, Main menu, Play again

GAMEPLAY RULES
- The ball must land on the opponent's half (like real table tennis).
- Miss the ball, hit it into the net, or send it out -> point to the opponent.
- A ball that bounces twice on your side is also a point for the opponent.
- Where you hit the ball on the paddle decides the angle; a fast drag adds power.
- The raised 3D bat eases toward the ball; contact is shown with a glow/spin.
- Difficulty changes the computer's speed, accuracy and shot placement.
- Sounds are synthesized in the browser: bat hit, table bounce, net and score are all different.
- No sound files are needed; audio starts after the first click/touch/key press.

No backend and no internet connection is required. Google Fonts are optional;
the game falls back to system fonts when offline.
