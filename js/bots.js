// Scripted players (no AI models): the planner of scale_game/simulation/simulate_physics.py.
// A bot plays a card only where it believes the card fits. Its knowledge level (novice, middle,
// expert) sets how many sizes it knows at the start; it learns every card that is turned over.
import { TOP, MOLECULE, ORGAN, PHYS, NEXT_BEAT, MAX_CHAIN } from "./cards.js?v=21";
import { targets } from "./engine.js?v=21";

export const LEVEL_POOL = ["novice", "middle", "expert"];

function cmpKey(a, b) {
  // the same order as Python's sorted() on (kind, rung, sure, physics)
  if (a[0] !== b[0]) return a[0] < b[0] ? -1 : 1;
  if (a[1] !== b[1]) return a[1] - b[1];
  if (a[2] !== b[2]) return a[2] ? 1 : -1;
  return a[3] < b[3] ? -1 : a[3] > b[3] ? 1 : 0;
}

// Best sequence of [card id, rung, physics after it] by the bot's beliefs
export function bestPlan(st, p, first = true, depth0 = 0) {
  const me = st.players[p];
  const groups = new Map();
  for (const id of me.hand) {
    const c = st.cards[id];
    let key;
    if (c.kind === "element") {
      const [b, sure] = me.belief[id];
      key = ["element", b, sure, [...c.phys].sort().join("")];
    } else key = [c.kind, 0, false, ""];
    const ks = JSON.stringify(key);
    if (!groups.has(ks)) groups.set(ks, { key, ids: [] });
    groups.get(ks).ids.push(id);
  }
  const keys = [...groups.values()].sort((x, y) => cmpKey(x.key, y.key));
  const memo = new Map();

  const physBonus = (counts, ph) => {
    let s = 0;
    keys.forEach((g, j) => { if (g.key[0] === "element" && g.key[3].includes(ph)) s += counts[j]; });
    return 0.01 * s;
  };

  function solve(pos, ph, first, counts, depth) {
    const sk = `${pos}|${ph}|${first ? 1 : 0}|${counts.join(",")}|${depth}`;
    if (memo.has(sk)) return memo.get(sk);
    let best = [0, []];
    if (depth < MAX_CHAIN) {
      keys.forEach((g, i) => {
        if (!counts[i]) return;
        const nc = counts.slice();
        nc[i]--;
        const [kind, b, sure, phs] = g.key;
        const opts = [];
        if (kind === "element") {
          const rungOk = first ? Math.abs(b - pos) <= 1 : Math.abs(b - pos) === 1;
          const physOk = first && phs.includes(ph);
          if (rungOk || physOk) {
            for (const nph of phs) {
              const [v, s] = solve(b, nph, false, nc, depth + 1);
              opts.push([v + (sure ? 1.0 : 0.6) + physBonus(nc, nph), [[i, b, nph], ...s]]);
            }
          }
        } else if (kind === "drug") {
          if (first ? Math.abs(MOLECULE - pos) <= 1 : Math.abs(MOLECULE - pos) === 1) {
            const [v, s] = solve(ORGAN, "E", false, nc, depth + 1);
            opts.push([v + 1.0, [[i, MOLECULE, "E"], ...s]]);
          }
        } else if (kind === "twin") {
          const tg = new Set([pos]);
          keys.forEach((kk, j) => {
            if (nc[j] && kk.key[0] === "element") for (const t of [kk.key[1] - 1, kk.key[1], kk.key[1] + 1]) if (t >= 0 && t <= TOP) tg.add(t);
          });
          for (const t of [...tg].sort((x, y) => x - y)) {
            for (const nph of PHYS) {
              const [v, s] = solve(t, nph, false, nc, depth + 1);
              opts.push([v + 0.5 + physBonus(nc, nph), [[i, t, nph], ...s]]);
            }
          }
        } else if (kind === "heartbeat") {
          const nph = NEXT_BEAT[ph];
          const [v, s] = solve(pos, nph, false, nc, depth + 1);
          opts.push([v + 0.4 + physBonus(nc, nph), [[i, pos, nph], ...s]]);
        } else if (kind === "block" || kind === "echo") {
          // Rules v0.10: the marker and the physics stay, and the turn goes on
          const [v, s] = solve(pos, ph, false, nc, depth + 1);
          opts.push([v + (kind === "block" ? 0.5 : 0.4), [[i, pos, ph], ...s]]);
        } else if (kind === "arrhythmia") {
          // Rules v0.6: the turn goes on after an Arrhythmia
          const [v, s] = solve(pos, "E", false, nc, depth + 1);
          opts.push([v + 0.8, [[i, pos, "E"], ...s]]);
        }
        for (const o of opts) if (o[0] > best[0] + 1e-9) best = o;
      });
    }
    memo.set(sk, best);
    return best;
  }

  const [, seq] = solve(st.marker, st.phys, first, keys.map((g) => g.ids.length), depth0);
  const pools = keys.map((g) => g.ids.slice());
  return seq.map(([i, rung, phys]) => ({ card: pools[i].pop(), rung, phys }));
}

// The bot's next move
export function botDecide(st, p) {
  const me = st.players[p], t = st.turn;
  if (t.placed === 0 || me.planTurn !== st.turns || me.replan) {
    // After an Echo, plan the rest of the turn again with what it showed
    me.plan = bestPlan(st, p, t.placed === 0, t.placed);
    me.planTurn = st.turns;
    me.replan = false;
  }
  while (me.plan.length) {
    const step = me.plan.shift();
    if (!me.hand.includes(step.card)) continue;
    const tg = targets(st, p, step.card);
    const c = st.cards[step.card];
    if (!tg.ok || (tg.rungs.length && !tg.rungs.includes(step.rung))) continue;
    const d = { a: "place", card: step.card, rung: step.rung, phys: step.phys };
    if (c.kind === "twin") {
      const n = st.players.length;
      const nxt = st.players[(p + st.dir + n) % n], aft = st.players[(p + 2 * st.dir + 2 * n) % n];
      d.reverse = n > 2 && nxt.hand.length < aft.hand.length;
    }
    if (c.kind === "echo") {
      // Look at the card the bot is least sure of, nearest the marker first
      const els = me.hand.filter((id) => st.cards[id].kind === "element");
      els.sort((a, b) => (me.belief[a][1] - me.belief[b][1]) || (Math.abs(me.belief[a][0] - st.marker) - Math.abs(me.belief[b][0] - st.marker)));
      if (els.length) d.target = els[0];
      me.replan = true;
    }
    return d;
  }
  return t.placed === 0 ? { a: "draw" } : { a: "end" };
}
