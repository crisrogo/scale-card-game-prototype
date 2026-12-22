# Heart scale card game: online prototype

A bare-minimum browser prototype of a public-engagement card game about the heart at every scale (rules v0.8; the name of the game is still a placeholder). It exists to try out the dynamics before a paper prototype.

Each card is a part of the heart, from a molecule (10 nm) to a person (1.7 m). Players race to place their cards at their true size on an 8-rung scale mat; a card placed on its own rung goes on the played pile, where only the top card shows, as in Uno. Every card's size is on its back, so nobody knows it until it is turned over. Each card also has one, two or three physics, shown as colour: Electrical, Mechanical and Fluid. Your first card each turn may go on the marker's rung or one rung up or down, or on any rung if it shares the current physics. It must land on its own rung. The first player with no cards left wins.

## Play

- **Against bots:** choose 1 to 5 bots. Each bot knows a random share of the sizes (novice, middle or expert) and learns every card that is turned over. No AI models: fixed rules of thumb, the same as the Python simulator. Every game has a new random shuffle.
- **With one more person:** one player creates a room and shares the 4-letter code; the other joins with it. The host's browser runs the game; bots can fill more seats. The connection uses [PeerJS](https://peerjs.com/) (WebRTC); the public PeerJS server is used only to connect the two browsers, and nothing is stored. Some strict networks block WebRTC.

The cheat sheet sits beside the game while you play (under it on screens narrower than 1240px). On a phone the mat becomes one ladder, with body at the top, and your cards come right under it. With hints on, every card in your row says where it can go now, or why it cannot.

**English or Spanish:** the button at the top switches the language at any time, also during a game. Each player of an online game reads it in their own language.

## Run it locally

```
python -m http.server 8766
```

then open http://localhost:8766. (The page uses JavaScript modules, so it must be served, not opened as a file.)

## Files

- `js/cards.js`: the cards, their draft names and physics.
- `js/i18n.js`: every word on screen in English and Spanish, with the Spanish card names. The engine stores keys and plain values, and this file turns them into text.
- `js/engine.js`: the rules engine (seeded, so a game can be replayed from its seed).
- `js/bots.js`: the scripted players.
- `js/net.js`: online play.
- `js/ui.js`, `index.html`, `style.css`: the screen.
- `js/sim.js`: bot-only games for checking balance against the Python simulator. In the browser console: `const m = await import("./js/sim.js"); m.runBatch(1000, 3)`.

## Changing it

After changing any file, run `python bump_version.py` before you commit and push. It gives every file a new version number (`?v=N` in each address, and the version shown in the lobby), so browsers load the new copies at once.

## Differences from a real table

- You see only how many cards the other players hold, never which cards; every hand is shown when the game ends.
- The screen remembers every size that has been turned over ("Seen" on a card, for every copy of it), even after the draw pile is reshuffled. Players at a real table may forget.
- The bots remember each card that is turned over, but not that the other copies of it (several hearts, for example) share its size. This matches the Python simulator.
- If the online guest leaves, a bot plays their seat until they rejoin with the same code.

## Not in this prototype

The Junior variant (5 cards; no chains; a card matches the rung or the colour; a wrong card goes back with no draw) and any art.
