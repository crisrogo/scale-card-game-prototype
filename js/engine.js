// The rules engine for [Scale game], rules v0.10 (design_notes.md, section 6).
// Seeded, so a game can be replayed from its seed. Moves go through decide(state, player, move).
// It holds no words: log lines, reasons and errors are keys with plain values, and js/i18n.js
// turns them into English or Spanish on each player's screen.
import {
  RUNGS, TOP, MOLECULE, ORGAN, PHYS, NEXT_BEAT, HAND, MAX_CHAIN,
  LEVELS, EASY, FAMILIAR, makeDeck,
} from "./cards.js?v=21";

export function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(a, rng) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const offByOne = (r, rng) => (r === 0 ? 1 : r === TOP ? TOP - 1 : r + (rng() < 0.5 ? -1 : 1));
const difficulty = (name) => (EASY.has(name) ? 0.1 : FAMILIAR.has(name) ? 0.5 : 1.0);

// What a bot believes about each element card: [rung, sure]
function makeBeliefs(level, cards, rng) {
  const [k0, m0] = LEVELS[level];
  const b = {};
  for (const c of cards) {
    if (c.kind !== "element") continue;
    const d = difficulty(c.name);
    const k = 1 - (1 - k0) * d, m = m0 * d;
    const u = rng();
    if (u < k) b[c.id] = [c.rung, true];
    else if (u < k + m) b[c.id] = [offByOne(c.rung, rng), true];
    else b[c.id] = [rng() < 1 / 3 ? c.rung : offByOne(c.rung, rng), false];
  }
  return b;
}

// cfg.players: [{ name, kind: "human" | "remote" | "bot", level }]; cfg.seed optional
export function newGame(cfg) {
  const seed = cfg.seed ?? Math.floor(Math.random() * 2 ** 31);
  const rng = rngFrom(seed);
  // Number the cards in a random order, so an id says nothing about a card's rung
  const deck = shuffle(makeDeck(), rng);
  deck.forEach((c, i) => (c.id = i));
  const cards = {};
  deck.forEach((c) => (cards[c.id] = { ...c, revealed: false }));
  const st = {
    seed, rng, cards,
    pile: shuffle(deck.map((c) => c.id), rng),
    played: [],   // the played pile: the last card is on top
    marker: 0, phys: "E", dir: 1,
    players: cfg.players.map((p) => ({ ...p, hand: [], newCard: null })),
    turn: null, phase: "play", winner: null, last: null,
    log: [], turns: 0, zero: 0,
  };
  for (let k = 0; k < HAND; k++) for (const p of st.players) p.hand.push(st.pile.pop());
  st.marker = Math.floor(rng() * RUNGS.length);
  st.phys = PHYS[Math.floor(rng() * PHYS.length)];
  st.players.forEach((p) => { if (p.kind === "bot") p.belief = makeBeliefs(p.level, deck, rng); });
  const first = Math.floor(rng() * st.players.length);
  log(st, "log.new", { rung: st.marker, phys: st.phys, who: st.players[first].name });
  startTurn(st, first);
  return st;
}

function log(st, k, p = {}, cls = "") {
  st.log.push({ k, p, cls });
  if (st.log.length > 200) st.log.shift();
}

function startTurn(st, p) {
  st.turn = { p, placed: 0, first: true, drew: false };
  st.turns++;
}

function endTurn(st) {
  const t = st.turn;
  const me = st.players[t.p];
  if (!t.drew) me.newCard = null;
  const n = st.players.length;
  let next = (t.p + st.dir + n) % n;
  if (st.skipNext) {
    // A Heart block: the next player misses the turn (a turn with no card played)
    st.skipNext = false;
    st.turns++;
    st.zero++;
    log(st, "log.skipped", { who: st.players[next].name });
    next = (next + st.dir + n) % n;
  }
  startTurn(st, next);
}

function draw(st, p) {
  if (!st.pile.length && st.played.length > 1) {
    // Reshuffle every played card but the top card of the played pile
    const keep = st.played[st.played.length - 1];
    st.pile = shuffle(st.played.slice(0, -1), st.rng);
    st.played = [keep];
    log(st, "log.reshuffle");
  }
  if (!st.pile.length) return null;
  const id = st.pile.pop();
  st.players[p].hand.push(id);
  st.players[p].newCard = id;
  st.turn.drew = true;
  return id;
}

function learnAll(st, c) {
  c.revealed = true;
  for (const p of st.players) if (p.belief) p.belief[c.id] = [c.rung, true];
}

// A player left an online game: a bot (middle level) takes the seat. It knows what has been turned over.
export function seatToBot(st, i) {
  const p = st.players[i];
  p.kind = "bot";
  p.level = "middle";
  p.belief = makeBeliefs("middle", Object.values(st.cards), st.rng);
  for (const c of Object.values(st.cards)) if (c.revealed && c.kind === "element") p.belief[c.id] = [c.rung, true];
  for (const id of p.peeked || []) p.belief[id] = [st.cards[id].rung, true];
  p.plan = null;
  log(st, "log.left", { who: p.name });
}

// The player came back: the seat is theirs again.
export function seatToRemote(st, i) {
  const p = st.players[i];
  p.kind = "remote";
  delete p.belief;
  delete p.level;
  log(st, "log.back", { who: p.name });
}

const all = () => RUNGS.map((_, r) => r);
const ok = () => ({ ok: true });
const err = (error) => ({ ok: false, error });

// Where can player p put card id now? { ok, rungs, any, reason }
export function targets(st, p, id) {
  const c = st.cards[id], t = st.turn;
  if (st.phase !== "play") return { ok: false, reason: "r.over" };
  if (!t || t.p !== p) return { ok: false, reason: "r.wait" };
  if (t.placed >= MAX_CHAIN) return { ok: false, reason: "r.three" };
  const pos = st.marker;
  if (c.kind === "element") {
    if (t.first) {
      if (c.phys.includes(st.phys)) return { ok: true, rungs: all(), any: true };
      return { ok: true, rungs: [pos - 1, pos, pos + 1].filter((r) => r >= 0 && r <= TOP) };
    }
    return { ok: true, rungs: [pos - 1, pos + 1].filter((r) => r >= 0 && r <= TOP), chain: true };
  }
  if (c.kind === "twin") return { ok: true, rungs: all(), any: true };
  if (c.kind === "drug") {
    const fits = t.first ? Math.abs(MOLECULE - pos) <= 1 : Math.abs(MOLECULE - pos) === 1;
    if (fits) return { ok: true, rungs: [MOLECULE] };
    return { ok: false, reason: t.first ? "r.drugFirst" : "r.drugChain" };
  }
  return { ok: true, rungs: [] };   // arrhythmia, heartbeat
}

function checkWin(st, p) {
  if (st.players[p].hand.length) return false;
  st.phase = "over";
  st.winner = p;
  st.turn = null;
  log(st, "log.win", { who: st.players[p].name }, "win");
  return true;
}

// move: { a: "place", card, rung, phys, reverse } | { a: "draw" } | { a: "end" }
export function decide(st, p, d) {
  if (st.phase !== "play") return err("r.over");
  const t = st.turn;
  if (t.p !== p) return err("e.notTurn");
  const me = st.players[p];
  if (d.a === "draw") {
    if (t.placed > 0) return err("e.placedEnd");
    const got = draw(st, p);
    st.zero++;
    st.last = null;
    log(st, "log.draw", { who: me.name, empty: got === null });
    endTurn(st);
    return ok();
  }
  if (d.a === "end") {
    if (t.placed === 0) return err("e.placeFirst");
    log(st, "log.end", { who: me.name });
    endTurn(st);
    return ok();
  }
  if (d.a !== "place") return err("e.unknown");
  if (!me.hand.includes(d.card)) return err("e.notInRow");
  const c = st.cards[d.card];
  const tg = targets(st, p, d.card);
  const needsRung = ["element", "twin", "drug"].includes(c.kind);
  if (c.kind === "echo") {
    // An Echo looks at one of your own element cards (if you have any)
    const els = me.hand.filter((id) => st.cards[id].kind === "element");
    if (els.length && !els.includes(d.target)) return err("e.pickEcho");
  }
  if (needsRung && !(Number.isInteger(d.rung) && d.rung >= 0 && d.rung < RUNGS.length)) return err("e.pickRung");
  if (!tg.ok && t.placed >= MAX_CHAIN) return err(tg.reason);
  if (!tg.ok || (needsRung && !tg.rungs.includes(d.rung))) {
    if (!d.mistakes) return err(tg.ok ? "e.cannotThere" : tg.reason);
    // Hints off: a move the rules do not allow is a mistake. The card is not turned over.
    const why = c.kind === "drug" ? tg.reason : t.first ? "w.first" : "w.chain";
    const wasFirstTry = t.placed === 0;
    draw(st, p);
    st.last = { who: p, card: c.id, claim: needsRung ? d.rung : null, illegal: true, why };
    log(st, "log.illegal", { who: me.name, card: c.name, rung: needsRung && c.kind !== "drug" ? d.rung : null, why }, "wrong");
    if (wasFirstTry) st.zero++;
    endTurn(st);
    return ok();
  }

  me.hand.splice(me.hand.indexOf(d.card), 1);
  t.placed++;
  const wasFirst = t.first;
  t.first = false;

  if (c.kind === "element") {
    learnAll(st, c);
    // More than one rung from the marker: only a first card that shares the physics may go there
    const via = Math.abs(d.rung - st.marker) > 1 ? st.phys : null;
    if (c.rung !== d.rung) {
      me.hand.push(c.id);
      const got = draw(st, p);
      st.last = { who: p, card: c.id, claim: d.rung, right: false, via };
      log(st, "log.wrong", { who: me.name, card: c.name, claim: d.rung, via, real: c.rung }, "wrong");
      if (wasFirst) st.zero++;
      endTurn(st);
      return ok();
    }
    st.played.push(c.id);
    st.marker = d.rung;
    st.phys = c.phys.includes(d.phys) ? d.phys : c.phys[0];
    st.last = { who: p, card: c.id, claim: d.rung, right: true, via };
    log(st, "log.right", { who: me.name, card: c.name, claim: d.rung, via, real: c.rung, phys: st.phys }, "right");
  } else if (c.kind === "twin") {
    st.played.push(c.id);
    st.marker = d.rung;
    if (PHYS.includes(d.phys)) st.phys = d.phys;
    if (d.reverse) st.dir *= -1;
    st.last = { who: p, card: c.id, special: true };
    log(st, "log.twin", { who: me.name, rung: d.rung, phys: st.phys, rev: !!d.reverse });
  } else if (c.kind === "drug") {
    st.played.push(c.id);
    st.marker = ORGAN;
    st.phys = "E";
    st.last = { who: p, card: c.id, special: true };
    log(st, "log.drug", { who: me.name, card: c.name });
  } else if (c.kind === "heartbeat") {
    st.played.push(c.id);
    st.phys = NEXT_BEAT[st.phys];
    st.last = { who: p, card: c.id, special: true };
    log(st, "log.heartbeat", { who: me.name, phys: st.phys });
  } else if (c.kind === "arrhythmia") {
    st.played.push(c.id);
    st.dir *= -1;
    st.phys = "E";
    st.last = { who: p, card: c.id, special: true };
    log(st, "log.arr", { who: me.name });
  } else if (c.kind === "block") {
    st.played.push(c.id);
    st.skipNext = true;
    st.last = { who: p, card: c.id, special: true };
    log(st, "log.block", { who: me.name });
  } else if (c.kind === "echo") {
    st.played.push(c.id);
    const tid = me.hand.includes(d.target) && st.cards[d.target].kind === "element" ? d.target : null;
    if (tid !== null) {
      // Only this player learns the size
      me.peeked = me.peeked || [];
      if (!me.peeked.includes(tid)) me.peeked.push(tid);
      if (me.belief) me.belief[tid] = [st.cards[tid].rung, true];
    }
    st.last = { who: p, card: c.id, special: true, peek: tid };
    log(st, "log.echo", { who: me.name });
  }
  if (checkWin(st, p)) return ok();
  if (t.placed >= MAX_CHAIN) {
    log(st, "log.three", { who: me.name });
    endTurn(st);
  }
  return ok();
}

// What player p may see. Nobody knows a card's rung until it is turned over.
export function viewFor(st, p) {
  // Copies of a card share a size: once one heart is turned over, every heart is known
  const seenNames = new Set(Object.values(st.cards).filter((c) => c.revealed && c.kind === "element").map((c) => c.name));
  // Cards this player looked at with an Echo: only they know these sizes
  const peeked = new Set(st.players[p].peeked || []);
  const cv = (id) => {
    const c = st.cards[id];
    const known = c.revealed || (c.kind === "element" && seenNames.has(c.name)) || peeked.has(id);
    return { id, kind: c.kind, name: c.name, phys: c.phys, rung: known ? c.rung : null, peeked: peeked.has(id) && !c.revealed };
  };
  const tg = {};
  if (st.phase === "play" && st.turn && st.turn.p === p) for (const id of st.players[p].hand) tg[id] = targets(st, p, id);
  return {
    you: p,
    // Other players' cards stay hidden (only how many they hold) until the game ends
    players: st.players.map((q, i) => {
      const open = i === p || st.phase !== "play";
      return { name: q.name, kind: q.kind, level: q.level || null, count: q.hand.length,
        hand: open ? q.hand.map(cv) : [], newCard: open ? q.newCard : null };
    }),
    // The played pile: only the top card shows
    top: st.played.length ? cv(st.played[st.played.length - 1]) : null,
    playedCount: st.played.length,
    marker: st.marker, phys: st.phys, dir: st.dir,
    turn: st.turn ? { p: st.turn.p, placed: st.turn.placed, first: st.turn.first } : null,
    phase: st.phase, winner: st.winner,
    // A card turned over shows its size; a move that was not allowed did not turn the card over
    last: st.last ? { ...st.last, card: st.last.card !== undefined ? { ...cv(st.last.card), rung: st.last.illegal ? cv(st.last.card).rung : st.cards[st.last.card].rung } : null,
      // What an Echo showed is for its player only
      peek: st.last.peek != null && st.last.who === p ? cv(st.last.peek) : null } : null,
    pile: st.pile.length,
    log: st.log.slice(-80),
    targets: tg,
    seed: st.seed,
  };
}
