// The game screen: lobby, scale mat, rows of cards, and controls. Plain DOM, no framework.
import { newGame, decide, viewFor, seatToBot, seatToRemote } from "./engine.js?v=14";
import { botDecide, LEVEL_POOL } from "./bots.js?v=14";
import { RUNGS, SIZES, PHYS, PHYS_NAME, NEXT_BEAT, SPECIAL_RULE, MAX_CHAIN } from "./cards.js?v=14";
import * as net from "./net.js?v=14";

const VERSION = "14"; // bump_version.py keeps this in step with the ?v= of every file
const BOT_SPEED = 900; // ms between bot moves
const app = document.getElementById("app");
const S = {
  mode: "lobby",   // lobby | local | host-wait | host | guest-wait | guest
  st: null, me: 0, view: null,
  selected: null, phys: null, reverse: false,
  timer: null, conn: null, code: "", guest: null, guestIdx: 1,
  settings: null, msg: "", error: "",
  // Hints: green outlines, where each card may go, and sizes already seen. Off by default, so
  // you play from memory, and a move the rules do not allow costs a card like a wrong rung.
  hints: localStorage.getItem("scalecg-hints") === "on",
};

function setHints(on) {
  S.hints = on;
  localStorage.setItem("scalecg-hints", on ? "on" : "off");
}
const myTurn = (v) => v && v.phase === "play" && v.turn && v.turn.p === v.you;

const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const physWords = (ph) => [...ph].map((c) => PHYS_NAME[c]).join(", ");

// ---------------- lobby ----------------
function you() {
  const name = (document.getElementById("name")?.value || "").trim().slice(0, 24) || "You";
  localStorage.setItem("scalecg-name", name);
  return name;
}

function renderLobby() {
  const saved = localStorage.getItem("scalecg-name") || "";
  app.innerHTML = `
  <h1>Heart scale card game: online prototype</h1>
  <p class="sub">Rules v0.7. A bare-minimum prototype for trying the dynamics; the name of the game is still a placeholder. Prototype version ${VERSION}.</p>
  <section class="panel">
    <label>Your name <input id="name" value="${esc(saved)}" placeholder="Your name"></label>
    <label><input type="checkbox" id="hintsBox" ${S.hints ? "checked" : ""}> Show hints: green outlines, where each card may go, and the sizes already seen</label>
    <p class="hint">With hints off you play from memory, as at a real table: a card placed where the rules do not allow it also goes back, and you draw 1. You can switch hints during a game.</p>
  </section>
  <section class="panel">
    <h2>Play against bots</h2>
    <label>Bots <select id="nbots">${[1, 2, 3, 4, 5].map((n) => `<option ${n === 2 ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <p class="hint">Each bot knows a random share of the sizes (novice, middle or expert), and it learns every card that is turned over.</p>
    <button id="startBots">Start</button>
  </section>
  <section class="panel">
    <h2>Play online with one more player</h2>
    <p>One of you creates a room and shares the code; the other joins with it. Bots can fill more seats.</p>
    <button id="create">Create a room</button>
    <span class="or">or</span>
    <label class="inline">Room code <input id="code" maxlength="4" size="5" style="text-transform:uppercase"></label>
    <button id="join">Join</button>
    <p class="status">${esc(S.msg)}</p>
  </section>
  <details class="panel"><summary>How to play: the cheat sheet</summary>${cheatBody()}</details>`;
  document.getElementById("hintsBox").onchange = (e) => setHints(e.target.checked);
  document.getElementById("startBots").onclick = startLocal;
  document.getElementById("create").onclick = createRoom;
  document.getElementById("join").onclick = joinRoomUI;
}

function cheatBody() {
  return `<div class="cheat">
  <h3>Cheat sheet</h3>
  <p><b>Goal:</b> be the first to play all your cards onto the scale mat. Each card is a part of the heart; its size is on the back, so nobody knows it until it is turned over.</p>
  <p><b>Your first card:</b> on the marker’s rung or one rung up or down, <b>or</b> on any rung if it shares the current physics (its colour). It must still go on its own rung.</p>
  <p><b>Turn it over</b> as you place it:</p>
  <ul>
  <li><b>Right rung:</b> it stays, the marker moves there, and you pick one of its physics for the token.</li>
  <li><b>Wrong rung:</b> back to your row, draw 1, and your turn ends.</li>
  </ul>
  <p><b>Chain:</b> then up to 2 more cards, each exactly one rung up or down from the marker. Or end your turn. At most 3 cards a turn, special cards included. Only a turn’s first card may match the physics.</p>
  <p><b>Cannot or will not play:</b> draw 1 and pass. When the draw pile runs out, the played cards are shuffled into a new one, except the card under the marker.</p>
  <p><b>Physics:</b> <span class="chip ph-E">Electrical</span> the electrical wave, <span class="chip ph-M">Mechanical</span> the squeeze, <span class="chip ph-F">Fluid</span> the blood flow.</p>
  <p><b>Special cards</b> (not turned over):</p>
  <ul>
  <li><b>Digital Twin:</b> ${esc(SPECIAL_RULE.twin)}</li>
  <li><b>Drug:</b> ${esc(SPECIAL_RULE.drug)}</li>
  <li><b>Arrhythmia:</b> ${esc(SPECIAL_RULE.arrhythmia)}</li>
  <li><b>Heartbeat:</b> ${esc(SPECIAL_RULE.heartbeat)}</li>
  </ul>
  <p><b>The end:</b> the first player with no cards left wins.</p></div>`;
}

// ---------------- starting games ----------------
const botLevel = () => LEVEL_POOL[Math.floor(Math.random() * LEVEL_POOL.length)];
const botPlayer = (k) => ({ name: `Bot ${k}`, kind: "bot", level: botLevel() });

function startLocal() {
  const name = you();
  const nbots = parseInt(document.getElementById("nbots").value, 10);
  const players = [{ name, kind: "human" }];
  for (let k = 1; k <= nbots; k++) players.push(botPlayer(k));
  S.settings = { players };
  S.mode = "local";
  S.me = 0;
  begin();
}

// Every game: a new random seed and new random bot levels
function begin() {
  const players = S.settings.players.map((p) => (p.kind === "bot" ? botPlayer(p.name.split(" ")[1]) : p));
  S.st = newGame({ players });
  S.selected = null;
  S.error = "";
  refresh();
}

// ---------------- online ----------------
async function createRoom() {
  const name = you();
  S.code = net.newCode();
  S.msg = "Opening a room...";
  renderLobby();
  try {
    S.conn = await net.hostRoom(S.code, {
      onOpen: () => { S.mode = "host-wait"; S.me = 0; S.hostName = name; renderHostWait(); },
      onGuest: () => { S.msg = "A player connected."; },
      onData: (m) => hostReceive(m),
      onClose: () => {
        if (S.mode === "host" && S.st) {
          // A bot takes the guest's seat, so the game never waits for someone who has gone
          if (S.st.players[S.guestIdx].kind === "remote") seatToBot(S.st, S.guestIdx);
          S.settings.players[S.guestIdx] = botPlayer(1 + S.settings.players.filter((p) => p.kind === "bot").length);
          S.guestGone = true;
          S.error = `${S.guest} has left the room: a bot plays the seat. They can rejoin with the same code.`;
          refresh();
        } else {
          S.guest = null;
          S.error = "The other player has left the room.";
          if (S.mode === "host-wait") renderHostWait();
        }
      },
      onError: (e) => {
        if (e.type === "unavailable-id") { S.conn?.close(); createRoom(); return; }
        S.msg = "Connection problem: " + (e.message || e.type);
        if (S.mode === "lobby") renderLobby(); else { S.error = S.msg; render(); }
      },
    });
  } catch (e) {
    S.msg = e.message;
    renderLobby();
  }
}

function renderHostWait() {
  app.innerHTML = `
  <h1>Room ${esc(S.code)}</h1>
  <section class="panel">
    <p class="big">Room code: <b>${esc(S.code)}</b></p>
    <p>${S.guest ? `<b>${esc(S.guest)}</b> has joined.` : "Waiting for the other player to join with this code..."}</p>
    <label>Extra bots <select id="nbots">${[0, 1, 2, 3, 4].map((n) => `<option>${n}</option>`).join("")}</select></label>
    <button id="startOnline" ${S.guest ? "" : "disabled"}>Start the game</button>
    <button id="leave">Leave</button>
    <p class="status">${esc(S.error)}</p>
  </section>`;
  document.getElementById("startOnline").onclick = startOnline;
  document.getElementById("leave").onclick = leave;
}

function hostReceive(m) {
  if (m.t === "hello") {
    if (S.mode === "host" && S.st) {
      // The guest rejoined a running game: give the seat back and send what they may see
      if (S.guestGone && S.st.players[S.guestIdx].kind === "bot") seatToRemote(S.st, S.guestIdx);
      S.settings.players[S.guestIdx] = { name: S.st.players[S.guestIdx].name, kind: "remote" };
      S.guestGone = false;
      S.error = "";
      refresh();
      return;
    }
    S.guest = String(m.name || "Guest").slice(0, 24);
    S.error = "";
    if (S.mode === "host-wait") renderHostWait();
  } else if (m.t === "decide" && S.mode === "host" && S.st && S.st.phase === "play" && S.st.turn.p === S.guestIdx) {
    const r = decide(S.st, S.guestIdx, m.d);
    if (!r.ok) S.conn.send({ t: "error", error: r.error });
    refresh();
  } else if (m.t === "again" && S.mode === "host" && S.st && S.st.phase === "over") {
    begin();
  }
}

function startOnline() {
  const nbots = parseInt(document.getElementById("nbots").value, 10);
  const players = [{ name: S.hostName, kind: "human" }, { name: S.guest, kind: "remote" }];
  for (let k = 1; k <= nbots; k++) players.push(botPlayer(k));
  S.settings = { players };
  S.mode = "host";
  S.me = 0;
  S.guestIdx = 1;
  begin();
}

async function joinRoomUI() {
  const name = you();
  const code = document.getElementById("code").value.trim().toUpperCase();
  if (code.length !== 4) { S.msg = "Type the 4-letter room code."; renderLobby(); return; }
  S.code = code;
  S.msg = "Connecting...";
  renderLobby();
  const timeout = setTimeout(() => { if (S.mode === "lobby") { S.msg = "No answer from that room. Check the code, or ask the host to create a new room."; renderLobby(); } }, 20000);
  try {
    S.conn = await net.joinRoom(code, {
      onOpen: () => {
        clearTimeout(timeout);
        S.conn.send({ t: "hello", name });
        S.mode = "guest-wait";
        app.innerHTML = `<h1>Room ${esc(code)}</h1><section class="panel"><p>Connected. Waiting for the host to start the game...</p><button id="leave">Leave</button></section>`;
        document.getElementById("leave").onclick = leave;
      },
      onData: (m) => {
        if (m.t === "view") { S.mode = "guest"; S.view = m.view; S.me = m.view.you; S.error = ""; if (S.selected !== null && !S.view.players[S.me].hand.some((c) => c.id === S.selected)) S.selected = null; render(); }
        else if (m.t === "error") { S.error = m.error; render(); }
        else if (m.t === "full") { S.mode = "lobby"; S.msg = "That room already has two players."; S.conn?.close(); S.conn = null; renderLobby(); }
      },
      onClose: () => {
        if (S.mode === "lobby") return;   // already back in the lobby, with its own message
        S.error = "The host has left the room.";
        if (S.mode === "guest") render(); else { S.mode = "lobby"; S.msg = S.error; renderLobby(); }
      },
      onError: (e) => {
        clearTimeout(timeout);
        S.msg = e.type === "peer-unavailable" ? `There is no room ${code}. Check the code.` : "Connection problem: " + (e.message || e.type);
        if (S.mode === "guest") { S.error = S.msg; render(); } else { S.mode = "lobby"; renderLobby(); }
      },
    });
  } catch (e) {
    S.msg = e.message;
    renderLobby();
  }
}

function leave() {
  S.conn?.close();
  S.conn = null;
  S.guest = null;
  S.mode = "lobby";
  S.msg = "";
  S.error = "";
  clearTimeout(S.timer);
  S.timer = null;
  renderLobby();
}

// ---------------- the game loop ----------------
function refresh() {
  S.view = viewFor(S.st, S.me);
  if (S.mode === "host") S.conn?.send({ t: "view", view: viewFor(S.st, S.guestIdx) });
  if (S.selected !== null && !(S.view.targets[S.selected])) S.selected = null;
  render();
  pumpBots();
}

function pumpBots() {
  const st = S.st;
  if (!st || st.phase !== "play" || S.timer) return;
  const i = st.turn.p;
  if (st.players[i].kind !== "bot") return;
  S.timer = setTimeout(() => {
    S.timer = null;
    if (S.st !== st || st.phase !== "play" || st.turn.p !== i) return;
    const r = decide(st, i, botDecide(st, i));
    if (!r.ok) console.error("Bot move refused:", r.error);
    refresh();
  }, BOT_SPEED);
}

function send(d) {
  S.error = "";
  S.selected = null;
  S.reverse = false;
  if (d.a === "place") d.mistakes = !S.hints;   // hints off: a move the rules do not allow costs a card
  if (S.mode === "guest") { S.conn.send({ t: "decide", d }); render(); return; }
  const r = decide(S.st, S.me, d);
  if (!r.ok) S.error = r.error;
  refresh();
}

// ---------------- drawing the table ----------------
const band = (ph) => (ph ? `<div class="band">${[...ph].map((c) => `<span class="ph-${c}"></span>`).join("")}</div>` : `<div class="band blank"></div>`);
const chip = (ph) => `<span class="chip ph-${ph}">${PHYS_NAME[ph]}</span>`;

function statusFor(v, c) {
  if (!S.hints) return null;
  const tg = v.targets[c.id];
  if (!tg) return null;
  if (!tg.ok) return { ok: false, text: "✗ " + tg.reason };
  if (c.kind === "element" && c.rung !== null) {
    // Everyone has seen this card's size: say whether its own rung is within reach
    if (tg.rungs.includes(c.rung)) return { ok: true, text: `✓ Seen: it goes on ${RUNGS[c.rung]}, within reach` };
    return { ok: false, text: `✗ Seen: it goes on ${RUNGS[c.rung]}, out of reach now` };
  }
  if (c.kind === "element") {
    // A guess: the size is unknown until the card is turned over, so no tick
    if (tg.any) return { ok: true, text: `It shares ${PHYS_NAME[v.phys]}: try it on any rung (it must be its own)` };
    return { ok: true, text: `${tg.chain ? "Next in the chain, try" : "Try it on"}: ${tg.rungs.map((r) => RUNGS[r]).join(", ")}` };
  }
  if (c.kind === "twin") return { ok: true, text: "✓ Any rung and any physics" };
  if (c.kind === "drug") return { ok: true, text: "✓ On molecule: the marker jumps to organ" };
  if (c.kind === "heartbeat") return { ok: true, text: `✓ The physics becomes ${PHYS_NAME[NEXT_BEAT[v.phys]]}` };
  return { ok: true, text: "✓ Reverses the order; the physics becomes Electrical" };
}

function cardHTML(v, c, opts = {}) {
  const st = opts.mine ? statusFor(v, c) : null;
  const cls = ["card"];
  if (c.kind !== "element") cls.push("special", "k-" + c.kind);
  if (opts.mine && st) cls.push(st.ok ? "ok" : "no");
  if (opts.click && (S.hints ? st && st.ok : myTurn(v))) cls.push("click");
  if (S.selected === c.id) cls.push("selected");
  const isNew = opts.newCard === c.id ? ` <span class="new">New</span>` : "";
  const sub = c.kind === "element" ? `<div class="small">${physWords(c.phys)}</div>` : `<div class="small">${esc(SPECIAL_RULE[c.kind])}</div>`;
  const seen = S.hints && c.kind === "element" && c.rung !== null ? `<div class="seen">Seen: ${RUNGS[c.rung]} (${SIZES[c.rung]})</div>` : "";
  const stat = st ? `<div class="st ${st.ok ? "ok" : "no"}">${esc(st.text)}</div>` : "";
  return `<div class="${cls.join(" ")}" data-card="${c.id}">${c.kind === "element" ? band(c.phys) : ""}<div class="ct">${esc(c.name)}${isNew}</div>${sub}${seen}${stat}</div>`;
}

function matHTML(v) {
  const sel = S.selected !== null ? v.targets[S.selected] : null;
  const selCard = S.selected !== null ? v.players[v.you].hand.find((x) => x.id === S.selected) : null;
  const rungsOk = sel && sel.ok ? new Set(sel.rungs) : new Set();
  // Hints off: every rung can be picked for a card that needs one; the rules judge the move
  const pickAll = !S.hints && selCard && (selCard.kind === "element" || selCard.kind === "twin");
  return `<section class="panel"><h2>The scale mat</h2><div class="mat">${RUNGS.map((name, r) => {
    const on = r === v.marker;
    const tgt = S.hints && rungsOk.has(r);
    const pick = pickAll;
    const placed = v.mat[r].slice(-3).map((c) => `<div class="mini">${c.kind === "element" ? band(c.phys) : ""}${esc(c.name)}</div>`).join("");
    const more = v.mat[r].length > 3 ? `<div class="small">+${v.mat[r].length - 3} more</div>` : "";
    return `<div class="rung ${on ? "on" : ""} ${tgt ? "target" : ""} ${pick ? "pick" : ""}" data-rung="${r}">
      <div class="rn">${name}</div><div class="rs">${SIZES[r]}</div>
      ${on ? `<div class="mk">Marker</div>${chip(v.phys)}` : ""}
      ${tgt ? `<div class="here">Place here</div>` : ""}
      <div class="placed">${placed}${more}</div></div>`;
  }).join("")}</div>
  <p class="small">${orderText(v)}Draw pile: ${v.pile} cards.</p></section>`;
}

// The order of play by name, from the player whose turn it is
function orderText(v) {
  if (!v.turn) return "";
  const n = v.players.length;
  const names = [];
  for (let k = 0; k < n; k++) names.push(esc(v.players[(v.turn.p + k * v.dir + k * n) % n].name));
  return `Order of play${v.dir === 1 ? "" : " (reversed)"}: ${names.join(", then ")}, and round again. `;
}

function lastHTML(v) {
  const l = v.last;
  if (!l || !l.card) return "";
  const who = v.players[l.who].name;
  if (l.special) return `<div class="lastres">${esc(who)} played ${esc(l.card.name)}.</div>`;
  const c = l.card;
  if (l.illegal) return `<div class="lastres wrong">✗ ${esc(who)} tried ${esc(c.name)}${l.claim !== null && c.kind !== "drug" ? ` on ${RUNGS[l.claim]}` : ""}: not allowed now (${esc(l.why)}). Back to the row, and draw 1.</div>`;
  const via = l.via ? ` (it shares ${l.via}, so it may go on any rung)` : "";
  return l.right
    ? `<div class="lastres right">✓ ${esc(who)} placed ${esc(c.name)} on ${RUNGS[l.claim]}${via}: right (${SIZES[c.rung]}).</div>`
    : `<div class="lastres wrong">✗ ${esc(who)} placed ${esc(c.name)} on ${RUNGS[l.claim]}${via}: wrong. It is ${RUNGS[c.rung]} (${SIZES[c.rung]}).</div>`;
}

function actionsHTML(v) {
  if (v.phase === "over") {
    const w = v.players[v.winner];
    const canAgain = S.mode === "local" || S.mode === "host";
    return `<section class="panel actions"><p class="big">${esc(w.name)} wins!</p>
      <p>Cards left: ${v.players.map((p) => `${esc(p.name)} ${p.count ?? p.hand.length}`).join(", ")}.</p>
      ${canAgain ? `<button id="again">Play again</button>` : `<p class="hint">The host can start a new game.</p>`}
      <button id="lobby">Back to the lobby</button></section>`;
  }
  const t = v.turn;
  const mine = t && t.p === v.you;
  if (!mine) return `<section class="panel"><p>Waiting for <b>${esc(v.players[t.p].name)}</b>${v.players[t.p].kind === "bot" ? " (bot)" : ""}...</p></section>`;
  const okCards = v.players[v.you].hand.filter((c) => v.targets[c.id]?.ok);
  let sel = "";
  if (S.selected !== null) {
    const c = v.players[v.you].hand.find((x) => x.id === S.selected);
    if (c && (c.kind === "element" && c.phys.length > 1)) {
      sel = `<p>If it is right, the physics becomes: ${[...c.phys].map((p) => `<button class="phbtn ${S.phys === p ? "hl" : ""}" data-ph="${p}">${PHYS_NAME[p]}</button>`).join("")}</p><p>Then click ${S.hints ? "a green rung" : "a rung"} on the mat.</p>`;
    } else if (c && c.kind === "element") {
      sel = `<p>Now click ${S.hints ? "a green rung" : "a rung"} on the mat.</p>`;
    } else if (c && c.kind === "twin") {
      sel = `<p>Physics: ${PHYS.map((p) => `<button class="phbtn ${S.phys === p ? "hl" : ""}" data-ph="${p}">${PHYS_NAME[p]}</button>`).join("")}
        ${v.players.length > 2 ? `<label class="inline"><input type="checkbox" id="rev" ${S.reverse ? "checked" : ""}> Reverse the order of play</label>` : ""}</p><p>Then click any rung on the mat.</p>`;
    } else if (c && c.kind === "drug") {
      sel = S.hints ? `<p>Click the molecule rung, or <button id="playsel">Play it</button></p>` : `<p><button id="playsel">Play it on molecule</button></p>`;
    } else if (c) {
      sel = `<p><button id="playsel">Play ${esc(c.name)}</button></p>`;
    }
  }
  return `<section class="panel actions">
    <h2>Your turn: card ${t.placed + 1} of up to ${MAX_CHAIN}</h2>
    ${t.placed === 0
      ? (S.hints
        ? `<p>Pick a card with a green outline, then a rung. ${okCards.length ? "" : "No card can go anywhere now."}</p>`
        : `<p>Pick a card, then a rung. Hints are off: a card placed where the rules do not allow it also goes back, and you draw 1.</p>`)
        + `<p class="hint">You only learn a card’s size when it is turned over. On the wrong rung it comes back to your row, and you draw 1.</p>`
      : `<p>You may place another card, one rung up or down from the marker, or end your turn.</p>`}
    ${sel}
    <p>${t.placed === 0 ? `<button id="draw">Draw 1 and pass</button>` : `<button id="end">End my turn</button>`}
    ${S.selected !== null ? `<button id="unsel">Cancel</button>` : ""}</p>
  </section>`;
}

function rowHTML(v, i) {
  const p = v.players[i];
  const me = i === v.you;
  const turn = v.turn && v.turn.p === i;
  const label = p.kind === "bot" ? `${esc(p.name)} (bot, ${p.level})` : me ? `${esc(p.name)} (you)` : esc(p.name);
  const n = p.count ?? p.hand.length;
  // Other players' cards are hidden during the game: only how many they hold
  const cards = p.hand.length || n === 0
    ? p.hand.map((c) => cardHTML(v, c, { mine: me, click: me, newCard: p.newCard })).join("")
    : Array.from({ length: n }, () => `<div class="cardback" title="Hidden card"></div>`).join("");
  return `<section class="panel row ${turn ? "turn" : ""}">
    <h3>${label}: ${n} card${n === 1 ? "" : "s"}${turn ? " · playing now" : ""}</h3>
    <div class="flex">${cards}</div></section>`;
}

function render() {
  if (S.mode === "lobby") return renderLobby();
  const v = S.view;
  if (!v) return;
  const others = v.players.map((_, i) => i).filter((i) => i !== v.you);
  app.innerHTML = `
  <header>Heart scale card game · prototype version ${VERSION} · ${S.mode === "local" ? "against bots" : `room ${esc(S.code)}`}
    <span class="right"><button id="hintsBtn">Hints: ${S.hints ? "on" : "off"}</button><button id="leave2">Leave</button></span></header>
  ${S.error ? `<p class="error banner">${esc(S.error)}</p>` : ""}
  <div class="layout">
    <div class="main">
      ${lastHTML(v)}
      ${matHTML(v)}
      ${actionsHTML(v)}
      ${rowHTML(v, v.you)}
      ${others.map((i) => rowHTML(v, i)).join("")}
    </div>
    <aside class="side">
      <section class="panel">${cheatBody()}</section>
      <section class="panel log"><h3>What happened</h3><ul>${v.log.slice().reverse().map((e) => `<li class="${e.cls}">${esc(e.text)}</li>`).join("")}</ul></section>
    </aside>
  </div>`;
  wire(v);
}

function wire(v) {
  const $ = (id) => document.getElementById(id);
  $("leave2").onclick = leave;
  $("hintsBtn").onclick = () => { setHints(!S.hints); render(); };
  if ($("again")) $("again").onclick = () => (S.mode === "guest" ? S.conn.send({ t: "again" }) : begin());
  if ($("lobby")) $("lobby").onclick = leave;
  if ($("draw")) $("draw").onclick = () => send({ a: "draw" });
  if ($("end")) $("end").onclick = () => send({ a: "end" });
  if ($("unsel")) $("unsel").onclick = () => { S.selected = null; render(); };
  if ($("rev")) $("rev").onchange = (e) => { S.reverse = e.target.checked; };
  if ($("playsel")) $("playsel").onclick = () => {
    const c = v.players[v.you].hand.find((x) => x.id === S.selected);
    send({ a: "place", card: S.selected, rung: c.kind === "drug" ? 1 : v.marker });
  };
  document.querySelectorAll(".phbtn").forEach((b) => (b.onclick = () => { S.phys = b.dataset.ph; render(); }));
  document.querySelectorAll(".card.click").forEach((el) => (el.onclick = () => {
    const id = parseInt(el.dataset.card, 10);
    const c = v.players[v.you].hand.find((x) => x.id === id);
    S.selected = S.selected === id ? null : id;
    S.phys = c.kind === "element" ? (c.phys.includes(v.phys) ? v.phys : c.phys[0]) : v.phys;
    S.reverse = false;
    render();
  }));
  document.querySelectorAll(".rung.target, .rung.pick").forEach((el) => (el.onclick = () => {
    const rung = parseInt(el.dataset.rung, 10);
    send({ a: "place", card: S.selected, rung, phys: S.phys, reverse: S.reverse });
  }));
}

renderLobby();
