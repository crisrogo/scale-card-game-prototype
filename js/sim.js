// Bot-only games, to check the engine and bots against the Python simulator.
// In the browser console:  const m = await import("./js/sim.js"); m.runBatch(1000, 3)
// Compare with scale_game/simulation/results_physics.txt, rules v0.5 ("with 2 Heartbeat cards").
import { newGame, decide } from "./engine.js?v=5";
import { botDecide, LEVEL_POOL } from "./bots.js?v=5";

export function runBatch(games = 1000, n = 3, seed = 1) {
  const turns = [];
  let zero = 0, total = 0, capped = 0, byRound2 = 0;
  const wins = { novice: 0, middle: 0, expert: 0 }, seats = { novice: 0, middle: 0, expert: 0 };
  for (let g = 0; g < games; g++) {
    // mixed tables: novice, middle and expert seats in turn, as in the Python runs
    const levels = Array.from({ length: n }, (_, i) => LEVEL_POOL[(i + g) % 3]);
    for (let i = levels.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [levels[i], levels[j]] = [levels[j], levels[i]]; }
    const st = newGame({ seed: seed * 100003 + g, players: levels.map((lv, i) => ({ name: `Bot ${i + 1}`, kind: "bot", level: lv })) });
    let guard = 0;
    while (st.phase === "play" && st.turns <= 400 && guard++ < 5000) {
      const p = st.turn.p;
      const r = decide(st, p, botDecide(st, p));
      if (!r.ok) throw new Error("Bot move refused: " + r.error);
    }
    if (st.phase !== "over") { capped++; continue; }
    turns.push(st.turns);
    total += st.turns;
    zero += st.zero;
    if (st.turns <= 2 * n) byRound2++;
    wins[levels[st.winner]]++;
    levels.forEach((lv) => seats[lv]++);
  }
  turns.sort((a, b) => a - b);
  const done = turns.length;
  const ratio = (lv) => (seats[lv] ? (wins[lv] / done) / (seats[lv] / done / n) : 0);
  const out = {
    games, players: n, capped,
    turnsMean: +(total / done).toFixed(1),
    turnsMedian: turns[Math.floor(done / 2)],
    noCardTurnsPct: +(100 * zero / total).toFixed(1),
    wonByRound2Pct: +(100 * byRound2 / done).toFixed(1),
    novice: +ratio("novice").toFixed(2), middle: +ratio("middle").toFixed(2), expert: +ratio("expert").toFixed(2),
  };
  console.log(out);
  return out;
}
