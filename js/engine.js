// The rules engine for [Scale game], rules v0.7 (design_notes.md, section 6).
// Seeded, so a game can be replayed from its seed. Moves go through decide(state, player, move).
import {
  RUNGS, SIZES, TOP, MOLECULE, ORGAN, PHYS, PHYS_NAME, NEXT_BEAT, HAND, MAX_CHAIN,
  LEVELS, EASY, FAMILIAR, makeDeck,
} from "./cards.js?v=14";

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
    played: [],
    mat: RUNGS.map(() => []),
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
  log(st, `New game. The marker starts on ${RUNGS[st.marker]}, and the physics token shows ${PHYS_NAME[st.phys]}. ${st.players[first].name} starts.`);
  startTurn(st, first);
  return st;
}

function log(st, text, cls = "") {
  st.log.push({ text, cls });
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
  startTurn(st, (t.p + st.dir + n) % n);
}

function draw(st, p) {
  if (!st.pile.length && st.played.length > 1) {
    // Reshuffle every played card but the card under the marker (the newest card on its rung).
    const under = st.mat[st.marker];
    const keep = under.length ? under[under.length - 1] : st.played[st.played.length - 1];
    st.pile = shuffle(st.played.filter((id) => id !== keep), st.rng);
    st.played = keep === undefined ? [] : [keep];
    st.mat = RUNGS.map((_, r) => st.mat[r].filter((id) => id === keep));
    log(st, "The draw pile ran out: the played cards are shuffled into a new one.");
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
  p.plan = null;
  log(st, `${p.name} has left: a bot plays the seat from now on.`);
}

// The player came back: the seat is theirs again.
export function seatToRemote(st, i) {
  const p = st.players[i];
  p.kind = "remote";
  delete p.belief;
  delete p.level;
  log(st, `${p.name} is back and plays the seat again.`);
}

const all = () => RUNGS.map((_, r) => r);
const ok = () => ({ ok: true });
const err = (error) => ({ ok: false, error });

// Where can player p put card id now? { ok, rungs, any, reason }
export function targets(st, p, id) {
  const c = st.cards[id], t = st.turn;
  if (st.phase !== "play") return { ok: false, reason: "The game is over." };
  if (!t || t.p !== p) return { ok: false, reason: "Wait for your turn." };
  if (t.placed >= MAX_CHAIN) return { ok: false, reason: "You have placed 3 cards: your turn is over." };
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
    return { ok: false, reason: t.first ? "The marker must be on molecule or organelle." : "In a chain it must come right after organelle." };
  }
  return { ok: true, rungs: [] };   // arrhythmia, heartbeat
}

const cardName = (c) => (c.kind === "element" ? c.name : c.name);

function checkWin(st, p) {
  if (st.players[p].hand.length) return false;
  st.phase = "over";
  st.winner = p;
  st.turn = null;
  log(st, `${st.players[p].name} has no cards left and wins!`, "win");
  return true;
}

// move: { a: "place", card, rung, phys, reverse } | { a: "draw" } | { a: "end" }
export function decide(st, p, d) {
  if (st.phase !== "play") return err("The game is over.");
  const t = st.turn;
  if (t.p !== p) return err("It is not your turn.");
  const me = st.players[p];
  if (d.a === "draw") {
    if (t.placed > 0) return err("You have already placed a card this turn, so end your turn.");
    const got = draw(st, p);
    st.zero++;
    st.last = null;
    log(st, `${me.name} cannot or will not play, and draws 1${got === null ? " (the pile is empty)" : ""}.`);
    endTurn(st);
    return ok();
  }
  if (d.a === "end") {
    if (t.placed === 0) return err("Place a card first, or draw 1 and pass.");
    log(st, `${me.name} ends the turn.`);
    endTurn(st);
    return ok();
  }
  if (d.a !== "place") return err("Unknown move.");
  if (!me.hand.includes(d.card)) return err("That card is not in your row.");
  const c = st.cards[d.card];
  const tg = targets(st, p, d.card);
  const needsRung = ["element", "twin", "drug"].includes(c.kind);
  if (needsRung && !(Number.isInteger(d.rung) && d.rung >= 0 && d.rung < RUNGS.length)) return err("Pick a rung for that card.");
  if (!tg.ok && t.placed >= MAX_CHAIN) return err(tg.reason);
  if (!tg.ok || (needsRung && !tg.rungs.includes(d.rung))) {
    if (!d.mistakes) return err(tg.ok ? "That card cannot go on that rung now." : tg.reason);
    // Hints off: a move the rules do not allow is a mistake. The card is not turned over.
    const why = c.kind === "drug" ? tg.reason
      : t.first ? "a first card goes on the marker’s rung or one up or down, or on any rung if it shares the physics"
      : "in a chain, a card goes one rung up or down from the marker";
    const wasFirstTry = t.placed === 0;
    draw(st, p);
    st.last = { who: p, card: c.id, claim: needsRung ? d.rung : null, illegal: true, why };
    log(st, `${me.name} tries ${c.name}${needsRung && c.kind !== "drug" ? ` on ${RUNGS[d.rung]}` : ""}: not allowed now (${why}). Back to the row, draw 1, and the turn ends.`, "wrong");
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
    const via = Math.abs(d.rung - st.marker) > 1 ? PHYS_NAME[st.phys] : null;
    const why = via ? ` (it shares ${via}, so it may go on any rung)` : "";
    if (c.rung !== d.rung) {
      me.hand.push(c.id);
      const got = draw(st, p);
      st.last = { who: p, card: c.id, claim: d.rung, right: false, via };
      log(st, `${me.name} places ${c.name} on ${RUNGS[d.rung]}${why}. Turned over: it is ${RUNGS[c.rung]} (${SIZES[c.rung]}). Back to the row, draw 1, and the turn ends.`, "wrong");
      if (wasFirst) st.zero++;
      endTurn(st);
      return ok();
    }
    st.mat[d.rung].push(c.id);
    st.played.push(c.id);
    st.marker = d.rung;
    st.phys = c.phys.includes(d.phys) ? d.phys : c.phys[0];
    st.last = { who: p, card: c.id, claim: d.rung, right: true, via };
    log(st, `${me.name} places ${c.name} on ${RUNGS[d.rung]}${why}: right (${SIZES[c.rung]}). Physics: ${PHYS_NAME[st.phys]}.`, "right");
  } else if (c.kind === "twin") {
    st.mat[d.rung].push(c.id);
    st.played.push(c.id);
    st.marker = d.rung;
    if (PHYS.includes(d.phys)) st.phys = d.phys;
    if (d.reverse) st.dir *= -1;
    st.last = { who: p, card: c.id, special: true };
    log(st, `${me.name} plays the Digital Twin: marker to ${RUNGS[d.rung]}, physics ${PHYS_NAME[st.phys]}${d.reverse ? ", and the order of play reverses" : ""}.`);
  } else if (c.kind === "drug") {
    st.mat[MOLECULE].push(c.id);
    st.played.push(c.id);
    st.marker = ORGAN;
    st.phys = "E";
    st.last = { who: p, card: c.id, special: true };
    log(st, `${me.name} plays the ${c.name} on molecule: the marker jumps to organ, and the physics becomes Electrical.`);
  } else if (c.kind === "heartbeat") {
    st.mat[st.marker].push(c.id);
    st.played.push(c.id);
    st.phys = NEXT_BEAT[st.phys];
    st.last = { who: p, card: c.id, special: true };
    log(st, `${me.name} plays Heartbeat: the physics becomes ${PHYS_NAME[st.phys]}.`);
  } else if (c.kind === "arrhythmia") {
    st.mat[st.marker].push(c.id);
    st.played.push(c.id);
    st.dir *= -1;
    st.phys = "E";
    st.last = { who: p, card: c.id, special: true };
    log(st, `${me.name} plays Arrhythmia: the order of play reverses, and the physics becomes Electrical.`);
  }
  if (checkWin(st, p)) return ok();
  if (t.placed >= MAX_CHAIN) {
    log(st, `${me.name} has placed 3 cards: the turn ends.`);
    endTurn(st);
  }
  return ok();
}

// What player p may see. Nobody knows a card's rung until it is turned over.
export function viewFor(st, p) {
  // Copies of a card share a size: once one heart is turned over, every heart is known
  const seenNames = new Set(Object.values(st.cards).filter((c) => c.revealed && c.kind === "element").map((c) => c.name));
  const cv = (id) => {
    const c = st.cards[id];
    const known = c.revealed || (c.kind === "element" && seenNames.has(c.name));
    return { id, kind: c.kind, name: cardName(c), phys: c.phys, rung: known ? c.rung : null };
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
    mat: st.mat.map((ids) => ids.map(cv)),
    marker: st.marker, phys: st.phys, dir: st.dir,
    turn: st.turn ? { p: st.turn.p, placed: st.turn.placed, first: st.turn.first } : null,
    phase: st.phase, winner: st.winner,
    // A card turned over shows its size; a move that was not allowed did not turn the card over
    last: st.last ? { ...st.last, card: st.last.card !== undefined ? { ...cv(st.last.card), rung: st.last.illegal ? cv(st.last.card).rung : st.cards[st.last.card].rung } : null } : null,
    pile: st.pile.length,
    log: st.log.slice(-80),
    targets: tg,
    seed: st.seed,
  };
}
