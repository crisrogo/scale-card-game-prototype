// The game screen: lobby, scale mat, played pile, rows of cards, and controls. Plain DOM, no framework.
// Every word comes from js/i18n.js, in English or Spanish.
import { newGame, decide, viewFor, seatToBot, seatToRemote } from "./engine.js?v=21";
import { botDecide, LEVEL_POOL } from "./bots.js?v=21";
import { RUNGS, PHYS, NEXT_BEAT, MAX_CHAIN, MOLECULE } from "./cards.js?v=21";
import * as net from "./net.js?v=21";
import { LANGS, getLang, setLang, t, logText, cheatHTML, rungName, sizeOf, physName, physWords, levelName, cardName, cardDesc } from "./i18n.js?v=21";

const VERSION = "21"; // bump_version.py keeps this in step with the ?v= of every file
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
  // The cheat sheet starts open on wide screens and folded on phones; then it stays as the player leaves it
  cheatOpen: window.innerWidth > 640,
};

function setHints(on) {
  S.hints = on;
  localStorage.setItem("scalecg-hints", on ? "on" : "off");
}
const myTurn = (v) => v && v.phase === "play" && v.turn && v.turn.p === v.you;

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
// The other language, as a button
const langButton = (id) => {
  const other = getLang() === "es" ? "en" : "es";
  return `<button id="${id}" lang="${other}">${LANGS[other]}</button>`;
};
function switchLang() {
  setLang(getLang() === "es" ? "en" : "es");
  document.title = t("title");
  if (S.mode === "lobby") renderLobby();
  else if (S.mode === "host-wait") renderHostWait();
  else if (S.mode === "guest-wait") renderGuestWait();
  else render();
}

// ---------------- lobby ----------------
function you() {
  const name = (document.getElementById("name")?.value || "").trim().slice(0, 24) || t("defaultName");
  localStorage.setItem("scalecg-name", name);
  return name;
}

function renderLobby() {
  const saved = localStorage.getItem("scalecg-name") || "";
  app.innerHTML = `
  <h1>${t("title")} <span class="right">${langButton("langLobby")}</span></h1>
  <p class="sub">${esc(t("sub", { v: VERSION }))}</p>
  <section class="panel">
    <label>${t("yourName")} <input id="name" value="${esc(saved)}" placeholder="${t("yourName")}"></label>
    <label><input type="checkbox" id="hintsBox" ${S.hints ? "checked" : ""}> ${t("hintsLabel")}</label>
    <p class="hint">${t("hintsHelp")}</p>
  </section>
  <section class="panel">
    <h2>${t("botsTitle")}</h2>
    <label>${t("bots")} <select id="nbots">${[1, 2, 3, 4, 5].map((n) => `<option ${n === 2 ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <p class="hint">${t("botsHelp")}</p>
    <button id="startBots">${t("start")}</button>
  </section>
  <section class="panel">
    <h2>${t("onlineTitle")}</h2>
    <p>${t("onlineHelp")}</p>
    <button id="create">${t("create")}</button>
    <span class="or">${t("or")}</span>
    <label class="inline">${t("roomCode")} <input id="code" maxlength="4" size="5" style="text-transform:uppercase"></label>
    <button id="join">${t("join")}</button>
    <p class="status">${esc(S.msg)}</p>
  </section>
  <details class="panel"><summary>${t("cheatSummary")}</summary>${cheatHTML()}</details>`;
  document.getElementById("langLobby").onclick = switchLang;
  document.getElementById("hintsBox").onchange = (e) => setHints(e.target.checked);
  document.getElementById("startBots").onclick = startLocal;
  document.getElementById("create").onclick = createRoom;
  document.getElementById("join").onclick = joinRoomUI;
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
  S.msg = t("opening");
  renderLobby();
  try {
    S.conn = await net.hostRoom(S.code, {
      onOpen: () => { S.mode = "host-wait"; S.me = 0; S.hostName = name; renderHostWait(); },
      onGuest: () => { S.msg = t("guestConnected"); },
      onData: (m) => hostReceive(m),
      onClose: () => {
        if (S.mode === "host" && S.st) {
          // A bot takes the guest's seat, so the game never waits for someone who has gone
          if (S.st.players[S.guestIdx].kind === "remote") seatToBot(S.st, S.guestIdx);
          S.settings.players[S.guestIdx] = botPlayer(1 + S.settings.players.filter((p) => p.kind === "bot").length);
          S.guestGone = true;
          S.error = t("guestLeftGame", { who: S.guest });
          refresh();
        } else {
          S.guest = null;
          S.error = t("otherLeft");
          if (S.mode === "host-wait") renderHostWait();
        }
      },
      onError: (e) => {
        if (e.type === "unavailable-id") { S.conn?.close(); createRoom(); return; }
        S.msg = t("connProblem", { m: e.message || e.type });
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
  <h1>${esc(t("room", { code: S.code }))} <span class="right">${langButton("langWait")}</span></h1>
  <section class="panel">
    <p class="big">${t("roomCodeBig")} <b>${esc(S.code)}</b></p>
    <p>${S.guest ? `<b>${esc(S.guest)}</b> ${t("hasJoined")}` : t("waitingGuest")}</p>
    <label>${t("extraBots")} <select id="nbots">${[0, 1, 2, 3, 4].map((n) => `<option>${n}</option>`).join("")}</select></label>
    <button id="startOnline" ${S.guest ? "" : "disabled"}>${t("startGame")}</button>
    <button id="leave">${t("leave")}</button>
    <p class="status">${esc(S.error)}</p>
  </section>`;
  document.getElementById("langWait").onclick = switchLang;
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
    if (!r.ok) S.conn.send({ t: "error", error: r.error });   // a key: the guest reads it in their language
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

function renderGuestWait() {
  app.innerHTML = `<h1>${esc(t("room", { code: S.code }))} <span class="right">${langButton("langWait")}</span></h1><section class="panel"><p>${t("connectedWaiting")}</p><button id="leave">${t("leave")}</button></section>`;
  document.getElementById("langWait").onclick = switchLang;
  document.getElementById("leave").onclick = leave;
}

async function joinRoomUI() {
  const name = you();
  const code = document.getElementById("code").value.trim().toUpperCase();
  if (code.length !== 4) { S.msg = t("typeCode"); renderLobby(); return; }
  S.code = code;
  S.msg = t("connecting");
  renderLobby();
  const timeout = setTimeout(() => { if (S.mode === "lobby") { S.msg = t("noAnswer"); renderLobby(); } }, 20000);
  try {
    S.conn = await net.joinRoom(code, {
      onOpen: () => {
        clearTimeout(timeout);
        S.conn.send({ t: "hello", name });
        S.mode = "guest-wait";
        renderGuestWait();
      },
      onData: (m) => {
        if (m.t === "view") { S.mode = "guest"; S.view = m.view; S.me = m.view.you; S.error = ""; if (S.selected !== null && !S.view.players[S.me].hand.some((c) => c.id === S.selected)) S.selected = null; render(); }
        else if (m.t === "error") { S.error = t(m.error); render(); }
        else if (m.t === "full") { S.mode = "lobby"; S.msg = t("roomFull"); S.conn?.close(); S.conn = null; renderLobby(); }
      },
      onClose: () => {
        if (S.mode === "lobby") return;   // already back in the lobby, with its own message
        S.error = t("hostLeft");
        if (S.mode === "guest") render(); else { S.mode = "lobby"; S.msg = S.error; renderLobby(); }
      },
      onError: (e) => {
        clearTimeout(timeout);
        S.msg = e.type === "peer-unavailable" ? t("noRoom", { code }) : t("connProblem", { m: e.message || e.type });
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
  if (!r.ok) S.error = t(r.error);
  refresh();
}

// ---------------- drawing the table ----------------
const band = (ph) => (ph ? `<div class="band">${[...ph].map((c) => `<span class="ph-${c}"></span>`).join("")}</div>` : `<div class="band blank"></div>`);
const chip = (ph) => `<span class="chip ph-${ph}">${physName(ph)}</span>`;

function statusFor(v, c) {
  if (!S.hints) return null;
  const tg = v.targets[c.id];
  if (!tg) return null;
  if (!tg.ok) return { ok: false, text: "✗ " + t(tg.reason) };
  if (c.kind === "element" && c.rung !== null) {
    // Everyone has seen this card's size: say whether its own rung is within reach
    if (tg.rungs.includes(c.rung)) return { ok: true, text: t("stSeenIn", { rung: rungName(c.rung) }) };
    return { ok: false, text: t("stSeenOut", { rung: rungName(c.rung) }) };
  }
  if (c.kind === "element") {
    // A guess: the size is unknown until the card is turned over, so no tick
    if (tg.any) return { ok: true, text: t("stAny", { phys: physName(v.phys) }) };
    const list = tg.rungs.map(rungName).join(", ");
    return { ok: true, text: t(tg.chain ? "stChainTry" : "stTry", { list }) };
  }
  if (c.kind === "twin") return { ok: true, text: t("stTwin") };
  if (c.kind === "drug") return { ok: true, text: t("stDrug") };
  if (c.kind === "heartbeat") return { ok: true, text: t("stHeartbeat", { phys: physName(NEXT_BEAT[v.phys]) }) };
  if (c.kind === "block") return { ok: true, text: t("stBlock") };
  if (c.kind === "echo") return { ok: true, text: t("stEcho") };
  return { ok: true, text: t("stArr") };
}

function cardHTML(v, c, opts = {}) {
  const st = opts.mine ? statusFor(v, c) : null;
  const cls = ["card"];
  if (c.kind !== "element") cls.push("special", "k-" + c.kind);
  if (opts.mine && st) cls.push(st.ok ? "ok" : "no");
  if (opts.click && (S.hints ? st && st.ok : myTurn(v))) cls.push("click");
  if (S.selected === c.id) cls.push("selected");
  if (opts.top) cls.push("top");
  if (opts.echoTarget) cls.push("click", "echo-target");
  const isNew = opts.newCard === c.id ? ` <span class="new">${t("newCard")}</span>` : "";
  const desc = c.kind === "element" && cardDesc(c.name) ? `<div class="desc">${esc(cardDesc(c.name))}</div>` : "";
  const sub = c.kind === "element" ? `${desc}<div class="small">${physWords(c.phys)}</div>` : opts.top ? "" : `<div class="small">${esc(t("rule." + c.kind))}</div>`;
  // A size you saw (hints on), or looked at with an Echo (only you know it)
  const seenKey = c.peeked ? "echoSeen" : "seen";
  const seen = !opts.top && (S.hints || c.peeked) && c.kind === "element" && c.rung !== null ? `<div class="seen">${esc(t(seenKey, { rung: rungName(c.rung), size: sizeOf(c.rung) }))}</div>` : "";
  const size = opts.top && c.kind === "element" && c.rung !== null ? `<div class="seen">${esc(t("topSize", { size: sizeOf(c.rung) }))}</div>` : "";
  const stat = st ? `<div class="st ${st.ok ? "ok" : "no"}">${esc(st.text)}</div>` : "";
  return `<div class="${cls.join(" ")}" data-card="${c.id}">${c.kind === "element" ? band(c.phys) : ""}<div class="ct">${esc(cardName(c.name))}${isNew}</div>${sub}${seen}${size}${stat}</div>`;
}

function matHTML(v) {
  const sel = S.selected !== null ? v.targets[S.selected] : null;
  const selCard = S.selected !== null ? v.players[v.you].hand.find((x) => x.id === S.selected) : null;
  const rungsOk = sel && sel.ok ? new Set(sel.rungs) : new Set();
  // Hints off: every rung can be picked for a card that needs one; the rules judge the move
  const pickAll = !S.hints && selCard && (selCard.kind === "element" || selCard.kind === "twin");
  const rungs = RUNGS.map((_, r) => {
    const on = r === v.marker;
    const tgt = S.hints && rungsOk.has(r);
    return `<div class="rung ${on ? "on" : ""} ${tgt ? "target" : ""} ${pickAll ? "pick" : ""}" data-rung="${r}">
      <div class="rn">${rungName(r)}</div><div class="rs">${sizeOf(r)}</div>
      ${on ? `<div class="mk">${t("marker")}</div>${chip(v.phys)}` : ""}
      ${tgt ? `<div class="here">${t("placeHere")}</div>` : ""}</div>`;
  }).join("");
  // The played pile, as in Uno: only the top card shows
  const pile = v.top
    ? `${cardHTML(v, v.top, { top: true })}<p class="small">${esc(t("pileCount", { n: v.playedCount }))}</p>`
    : `<p class="small">${t("pileEmpty")}</p>`;
  return `<section class="panel matpanel"><h2>${t("matTitle")}</h2><div class="mat">${rungs}</div>
  <div class="pilerow">
    <div class="pile"><h3>${t("pileTitle")}</h3>${pile}</div>
    <p class="small">${orderText(v)} ${esc(t("drawPile", { n: v.pile }))}</p>
  </div></section>`;
}

// The order of play by name, from the player whose turn it is
function orderText(v) {
  if (!v.turn) return "";
  const n = v.players.length;
  const names = [];
  for (let k = 0; k < n; k++) names.push(v.players[(v.turn.p + k * v.dir + k * n) % n].name);
  return esc(t("order", { rev: v.dir !== 1, names }));
}

function lastHTML(v) {
  const l = v.last;
  if (!l || !l.card) return "";
  const who = v.players[l.who].name;
  const c = l.card;
  const card = cardName(c.name);
  if (l.special) {
    // What your own Echo showed you (other players do not get it)
    if (l.peek && l.peek.rung !== null) return `<div class="lastres">${esc(t("lastEchoMine", { card: cardName(l.peek.name), rung: rungName(l.peek.rung), size: sizeOf(l.peek.rung) }))}</div>`;
    return `<div class="lastres">${esc(t("lastSpecial", { who, card }))}</div>`;
  }
  if (l.illegal) {
    const rung = l.claim !== null && c.kind !== "drug" ? rungName(l.claim) : "";
    return `<div class="lastres wrong">${esc(t("lastIllegal", { who, card, rung, why: t(l.why) }))}</div>`;
  }
  const via = l.via ? t("via", { phys: physName(l.via) }) : "";
  const p = { who, card, claim: rungName(l.claim), via, real: rungName(c.rung), size: sizeOf(c.rung) };
  return l.right
    ? `<div class="lastres right">${esc(t("lastRight", p))}</div>`
    : `<div class="lastres wrong">${esc(t("lastWrong", p))}</div>`;
}

function actionsHTML(v) {
  if (v.phase === "over") {
    const w = v.players[v.winner];
    const canAgain = S.mode === "local" || S.mode === "host";
    return `<section class="panel actions actpanel"><p class="big">${esc(t("wins", { who: w.name }))}</p>
      <p>${t("cardsLeft")} ${v.players.map((p) => `${esc(p.name)} ${p.count ?? p.hand.length}`).join(", ")}.</p>
      ${canAgain ? `<button id="again">${t("again")}</button>` : `<p class="hint">${t("hostCanStart")}</p>`}
      <button id="lobby">${t("backLobby")}</button></section>`;
  }
  const tn = v.turn;
  const mine = tn && tn.p === v.you;
  if (!mine) return `<section class="panel actpanel"><p>${t("waitingFor")} <b>${esc(v.players[tn.p].name)}</b>${v.players[tn.p].kind === "bot" ? " (bot)" : ""}...</p></section>`;
  const okCards = v.players[v.you].hand.filter((c) => v.targets[c.id]?.ok);
  const physBtns = (list) => list.map((p) => `<button class="phbtn ${S.phys === p ? "hl" : ""}" data-ph="${p}">${physName(p)}</button>`).join("");
  let sel = "";
  if (S.selected !== null) {
    const c = v.players[v.you].hand.find((x) => x.id === S.selected);
    if (c && (c.kind === "element" && c.phys.length > 1)) {
      sel = `<p>${t("physBecomes")} ${physBtns([...c.phys])}</p><p>${t(S.hints ? "thenGreen" : "thenRung")}</p>`;
    } else if (c && c.kind === "element") {
      sel = `<p>${t(S.hints ? "nowGreen" : "nowRung")}</p>`;
    } else if (c && c.kind === "twin") {
      sel = `<p>${t("physLabel")} ${physBtns(PHYS)}
        ${v.players.length > 2 ? `<label class="inline"><input type="checkbox" id="rev" ${S.reverse ? "checked" : ""}> ${t("reverse")}</label>` : ""}</p><p>${t("thenAny")}</p>`;
    } else if (c && c.kind === "drug") {
      sel = S.hints ? `<p>${t("drugHint")} <button id="playsel">${t("playIt")}</button></p>` : `<p><button id="playsel">${t("playOnMol")}</button></p>`;
    } else if (c && c.kind === "echo" && v.players[v.you].hand.some((x) => x.kind === "element")) {
      sel = `<p>${t("echoPick")}</p>`;
    } else if (c) {
      sel = `<p><button id="playsel">${esc(t("playCard", { card: cardName(c.name) }))}</button></p>`;
    }
  }
  return `<section class="panel actions actpanel">
    <h2>${t("yourTurn", { k: tn.placed + 1, max: MAX_CHAIN })}</h2>
    ${tn.placed === 0
      ? (S.hints
        ? `<p>${t("pickGreen")} ${okCards.length ? "" : t("noneFits")}</p>`
        : `<p>${t("pickNoHints")}</p>`)
        + `<p class="hint">${t("learnSize")}</p>`
      : `<p>${t("another")}</p>`}
    ${sel}
    <p>${tn.placed === 0 ? `<button id="draw">${t("drawPass")}</button>` : `<button id="end">${t("endTurn")}</button>`}
    ${S.selected !== null ? `<button id="unsel">${t("cancel")}</button>` : ""}</p>
  </section>`;
}

function rowHTML(v, i) {
  const p = v.players[i];
  const me = i === v.you;
  const turn = v.turn && v.turn.p === i;
  const label = p.kind === "bot" ? `${esc(p.name)} ${esc(t("botTag", { level: levelName(p.level) }))}` : me ? `${esc(p.name)} ${t("youTag")}` : esc(p.name);
  const n = p.count ?? p.hand.length;
  // With an Echo chosen, your element cards are what you can look at
  const selKind = me && S.selected !== null ? p.hand.find((x) => x.id === S.selected)?.kind : null;
  // Other players' cards are hidden during the game: only how many they hold
  const cards = p.hand.length || n === 0
    ? p.hand.map((c) => cardHTML(v, c, { mine: me, click: me, newCard: p.newCard, echoTarget: selKind === "echo" && c.kind === "element" })).join("")
    : Array.from({ length: n }, () => `<div class="cardback" title="${t("hidden")}"></div>`).join("");
  return `<section class="panel row ${me ? "mine" : "other"} ${turn ? "turn" : ""}">
    <h3>${label}: ${t("nCards", { n })}${turn ? t("playingNow") : ""}</h3>
    <div class="flex">${cards}</div></section>`;
}

function render() {
  if (S.mode === "lobby") return renderLobby();
  const v = S.view;
  if (!v) return;
  const others = v.players.map((_, i) => i).filter((i) => i !== v.you);
  const where = S.mode === "local" ? t("againstBots") : t("roomTag", { code: S.code });
  app.innerHTML = `
  <header>${esc(t("header", { v: VERSION, where }))}
    <span class="right">${langButton("langGame")}<button id="hintsBtn">${t("hintsBtn", { on: S.hints })}</button><button id="leave2">${t("leave")}</button></span></header>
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
      <details id="cheatBox" class="panel" ${S.cheatOpen ? "open" : ""}><summary>${t("cheatSummary")}</summary>${cheatHTML()}</details>
      <section class="panel log"><h3>${t("logTitle")}</h3><ul>${v.log.slice().reverse().map((e) => `<li class="${e.cls}">${esc(logText(e))}</li>`).join("")}</ul></section>
    </aside>
  </div>`;
  wire(v);
}

function wire(v) {
  const $ = (id) => document.getElementById(id);
  $("leave2").onclick = leave;
  $("langGame").onclick = switchLang;
  $("cheatBox").ontoggle = (e) => { S.cheatOpen = e.target.open; };
  $("hintsBtn").onclick = () => { setHints(!S.hints); render(); };
  if ($("again")) $("again").onclick = () => (S.mode === "guest" ? S.conn.send({ t: "again" }) : begin());
  if ($("lobby")) $("lobby").onclick = leave;
  if ($("draw")) $("draw").onclick = () => send({ a: "draw" });
  if ($("end")) $("end").onclick = () => send({ a: "end" });
  if ($("unsel")) $("unsel").onclick = () => { S.selected = null; render(); };
  if ($("rev")) $("rev").onchange = (e) => { S.reverse = e.target.checked; };
  if ($("playsel")) $("playsel").onclick = () => {
    const c = v.players[v.you].hand.find((x) => x.id === S.selected);
    send({ a: "place", card: S.selected, rung: c.kind === "drug" ? MOLECULE : v.marker });
  };
  document.querySelectorAll(".phbtn").forEach((b) => (b.onclick = () => { S.phys = b.dataset.ph; render(); }));
  document.querySelectorAll(".card.click").forEach((el) => (el.onclick = () => {
    const id = parseInt(el.dataset.card, 10);
    const c = v.players[v.you].hand.find((x) => x.id === id);
    const selCard = S.selected !== null ? v.players[v.you].hand.find((x) => x.id === S.selected) : null;
    if (selCard && selCard.kind === "echo" && c.kind === "element") { send({ a: "place", card: S.selected, target: id }); return; }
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

document.title = t("title");
renderLobby();
