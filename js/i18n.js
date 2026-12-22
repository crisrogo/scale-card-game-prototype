// Every word on screen, in English and Spanish. The engine stores keys and plain values
// (card names in English, rung numbers, physics letters); this file turns them into text,
// so each player reads the game in their own language, online too.

export const LANGS = { en: "English", es: "Español" };
let lang = localStorage.getItem("scalecg-lang") || ((navigator.language || "").toLowerCase().startsWith("es") ? "es" : "en");
if (!LANGS[lang]) lang = "en";
document.documentElement.lang = lang;

export const getLang = () => lang;
export function setLang(l) {
  if (!LANGS[l]) return;
  lang = l;
  localStorage.setItem("scalecg-lang", l);
  document.documentElement.lang = l;
}

const RUNG = {
  en: ["molecule", "cell", "tissue", "structure", "chamber", "organ", "body"],
  es: ["molécula", "célula", "tejido", "estructura", "cavidad", "órgano", "cuerpo"],
};
const SIZE = {
  en: ["10 nm", "100 µm", "1 mm", "1 to 2 cm", "5 cm", "12 cm", "1.7 m"],
  es: ["10 nm", "100 µm", "1 mm", "1 a 2 cm", "5 cm", "12 cm", "1,7 m"],
};
const PHYS = {
  en: { E: "Electrical", M: "Mechanical", F: "Fluid" },
  es: { E: "Electricidad", M: "Mecánica", F: "Fluidos" },
};
const LEVEL = {
  en: { novice: "novice", middle: "middle", expert: "expert" },
  es: { novice: "novato", middle: "intermedio", expert: "experto" },
};
// Card names: the English name is the key everywhere else
const CARD_ES = {
  "Nav1.5 channel": "canal Nav1.5", "hERG channel": "canal hERG", "connexin 43": "conexina 43",
  "ryanodine receptor": "receptor de rianodina", "myosin": "miosina",
  "cardiomyocyte": "cardiomiocito", "pacemaker cell": "célula marcapasos", "endothelial cell": "célula endotelial",
  "smooth muscle cell": "célula muscular lisa", "white blood cell": "glóbulo blanco",
  "cardiac muscle fibre": "fibra muscular cardiaca", "Purkinje fibre": "fibra de Purkinje", "scar tissue": "tejido cicatricial",
  "endocardium": "endocardio", "artery wall": "pared arterial",
  "SA node": "nodo sinusal", "AV node": "nodo AV", "mitral valve": "válvula mitral", "aortic valve": "válvula aórtica",
  "coronary artery": "arteria coronaria",
  "left atrium": "aurícula izquierda", "right atrium": "aurícula derecha",
  "left ventricle": "ventrículo izquierdo", "right ventricle": "ventrículo derecho",
  "heart": "corazón", "you!": "¡tú!",
  "Digital Twin": "Gemelo Digital", "hERG blocker": "bloqueante hERG", "sodium channel blocker": "bloqueante de canales de sodio",
  "Arrhythmia": "Arritmia", "Heartbeat": "Latido", "Heart block": "Bloqueo cardiaco", "Echo": "Eco",
};

// What each part does, in plain words with no size or rung words (design_notes.md, "Card texts")
const DESC = {
  en: {
    "Nav1.5 channel": "Lets sodium in to start each heartbeat.",
    "hERG channel": "Lets potassium out so each beat can end.",
    "connexin 43": "Forms the tunnels that pass the electrical signal on.",
    "ryanodine receptor": "Opens to release calcium, the trigger to squeeze.",
    "myosin": "The motor that pulls to make the squeeze.",
    "cardiomyocyte": "Fires and squeezes with every heartbeat.",
    "pacemaker cell": "Fires on its own and sets the pace.",
    "endothelial cell": "Lines the blood vessels and helps the blood flow smoothly.",
    "smooth muscle cell": "Tightens or relaxes the walls of blood vessels.",
    "white blood cell": "Fights germs and cleans up damage.",
    "cardiac muscle fibre": "Heart muscle that squeezes as one.",
    "Purkinje fibre": "Fast wiring that spreads the signal through the heart walls.",
    "scar tissue": "Forms after a heart attack and blocks the signal.",
    "endocardium": "The smooth inner lining that the blood touches.",
    "artery wall": "Stretches and springs back with every pulse.",
    "SA node": "The heart's natural pacemaker: it starts every beat.",
    "AV node": "Holds the signal back for a moment, so the atria empty first.",
    "mitral valve": "A one-way door between the left atrium and left ventricle.",
    "aortic valve": "A one-way door from the heart to the rest of the body.",
    "coronary artery": "Brings blood to the heart muscle itself.",
    "left atrium": "Collects blood coming back from the lungs.",
    "right atrium": "Collects blood coming back from the body.",
    "left ventricle": "Pumps blood out to the whole body.",
    "right ventricle": "Pumps blood to the lungs.",
    "heart": "Pumps blood around your body, day and night.",
    "you!": "Every part of this game, working together.",
  },
  es: {
    "Nav1.5 channel": "Deja entrar el sodio para iniciar cada latido.",
    "hERG channel": "Deja salir el potasio para que cada latido pueda terminar.",
    "connexin 43": "Forma los túneles que pasan la señal eléctrica.",
    "ryanodine receptor": "Se abre para liberar calcio, la señal para contraerse.",
    "myosin": "El motor que tira para producir la contracción.",
    "cardiomyocyte": "Se activa y se contrae en cada latido.",
    "pacemaker cell": "Se activa sola y marca el ritmo.",
    "endothelial cell": "Recubre los vasos sanguíneos y ayuda a que la sangre fluya.",
    "smooth muscle cell": "Tensa o relaja las paredes de los vasos sanguíneos.",
    "white blood cell": "Combate los microbios y limpia los daños.",
    "cardiac muscle fibre": "Músculo del corazón que se contrae a la vez.",
    "Purkinje fibre": "Cableado rápido que reparte la señal por las paredes del corazón.",
    "scar tissue": "Se forma tras un infarto y bloquea la señal.",
    "endocardium": "El revestimiento interior liso que toca la sangre.",
    "artery wall": "Se estira y recupera su forma con cada pulso.",
    "SA node": "El marcapasos natural del corazón: inicia cada latido.",
    "AV node": "Retiene la señal un momento para que las aurículas se vacíen primero.",
    "mitral valve": "Una puerta de un solo sentido entre la aurícula y el ventrículo izquierdos.",
    "aortic valve": "Una puerta de un solo sentido del corazón al resto del cuerpo.",
    "coronary artery": "Lleva sangre al propio músculo del corazón.",
    "left atrium": "Recoge la sangre que vuelve de los pulmones.",
    "right atrium": "Recoge la sangre que vuelve del cuerpo.",
    "left ventricle": "Bombea la sangre a todo el cuerpo.",
    "right ventricle": "Bombea la sangre a los pulmones.",
    "heart": "Bombea sangre por todo tu cuerpo, día y noche.",
    "you!": "Todas las partes de este juego, trabajando juntas.",
  },
};
export const cardDesc = (name) => DESC[lang][name] ?? DESC.en[name] ?? "";

export const rungName = (r) => RUNG[lang][r] ?? "?";
export const sizeOf = (r) => SIZE[lang][r] ?? "?";
export const physName = (ph) => PHYS[lang][ph] ?? ph;
export const physWords = (phs) => [...phs].map(physName).join(", ");
export const levelName = (l) => LEVEL[lang][l] ?? l;
export const cardName = (name) => (lang === "es" ? CARD_ES[name] ?? name : name);

const D = {
  en: {
    // lobby
    title: "Heart scale card game: online prototype",
    sub: (p) => `Rules v0.10. A bare-minimum prototype for trying the dynamics; the name of the game is still a placeholder. Prototype version ${p.v}.`,
    language: "Language",
    yourName: "Your name",
    defaultName: "You",
    hintsLabel: "Show hints: green outlines, where each card may go, and the sizes already seen",
    hintsHelp: "With hints off you play from memory, as at a real table: a card placed where the rules do not allow it also goes back, and you draw 1. You can switch hints during a game.",
    botsTitle: "Play against bots",
    bots: "Bots",
    botsHelp: "Each bot knows a random share of the sizes (novice, middle or expert), and it learns every card that is turned over.",
    start: "Start",
    onlineTitle: "Play online with one more player",
    onlineHelp: "One of you creates a room and shares the code; the other joins with it. Bots can fill more seats.",
    create: "Create a room",
    or: "or",
    roomCode: "Room code",
    join: "Join",
    cheatSummary: "How to play: the cheat sheet",
    // online
    opening: "Opening a room...",
    guestConnected: "A player connected.",
    guestLeftGame: (p) => `${p.who} has left the room: a bot plays the seat. They can rejoin with the same code.`,
    otherLeft: "The other player has left the room.",
    connProblem: (p) => `Connection problem: ${p.m}`,
    room: (p) => `Room ${p.code}`,
    roomCodeBig: "Room code:",
    hasJoined: "has joined.",
    waitingGuest: "Waiting for the other player to join with this code...",
    extraBots: "Extra bots",
    startGame: "Start the game",
    leave: "Leave",
    typeCode: "Type the 4-letter room code.",
    connecting: "Connecting...",
    noAnswer: "No answer from that room. Check the code, or ask the host to create a new room.",
    connectedWaiting: "Connected. Waiting for the host to start the game...",
    roomFull: "That room already has two players.",
    hostLeft: "The host has left the room.",
    noRoom: (p) => `There is no room ${p.code}. Check the code.`,
    // header and table
    header: (p) => `Heart scale card game · prototype version ${p.v} · ${p.where}`,
    againstBots: "against bots",
    roomTag: (p) => `room ${p.code}`,
    hintsBtn: (p) => `Hints: ${p.on ? "on" : "off"}`,
    logTitle: "What happened",
    matTitle: "The scale mat",
    marker: "Marker",
    placeHere: "Place here",
    pileTitle: "Played pile",
    pileCount: (p) => (p.n === 1 ? "1 card in the pile." : `${p.n} cards in the pile; only the top one shows.`),
    pileEmpty: "No card played yet.",
    topSize: (p) => `Size: ${p.size}`,
    drawPile: (p) => `Draw pile: ${p.n} cards.`,
    order: (p) => `Order of play${p.rev ? " (reversed)" : ""}: ${p.names.join(", then ")}, and round again.`,
    // cards
    newCard: "New",
    seen: (p) => `Seen: ${p.rung} (${p.size})`,
    hidden: "Hidden card",
    youTag: "(you)",
    botTag: (p) => `(bot, ${p.level})`,
    nCards: (p) => (p.n === 1 ? "1 card" : `${p.n} cards`),
    playingNow: " · playing now",
    // statuses (hints on)
    stSeenIn: (p) => `✓ Seen: it goes on ${p.rung}, within reach`,
    stSeenOut: (p) => `✗ Seen: it goes on ${p.rung}, out of reach now`,
    stAny: (p) => `It shares ${p.phys}: try it on any rung (it must be its own)`,
    stChainTry: (p) => `Next in the chain, try: ${p.list}`,
    stTry: (p) => `Try it on: ${p.list}`,
    stTwin: "✓ Any rung and any physics",
    stDrug: "✓ On molecule: the marker jumps to organ",
    stHeartbeat: (p) => `✓ The physics becomes ${p.phys}`,
    stArr: "✓ Reverses the order; the physics becomes Electrical",
    stBlock: "✓ The next player misses their turn",
    stEcho: "✓ Look at the size of one of your cards",
    echoPick: "Now click one of your cards to look at its size.",
    echoSeen: (p) => `Echo: ${p.rung} (${p.size}), only you know`,
    lastEchoMine: (p) => `You looked at ${p.card}: it is ${p.rung} (${p.size}). Only you know it.`,
    // last move
    lastSpecial: (p) => `${p.who} played ${p.card}.`,
    lastIllegal: (p) => `✗ ${p.who} tried ${p.card}${p.rung ? ` on ${p.rung}` : ""}: not allowed now (${p.why}). Back to the row, and draw 1.`,
    lastRight: (p) => `✓ ${p.who} placed ${p.card} on ${p.claim}${p.via}: right (${p.size}).`,
    lastWrong: (p) => `✗ ${p.who} placed ${p.card} on ${p.claim}${p.via}: wrong. It is ${p.real} (${p.size}).`,
    via: (p) => ` (it shares ${p.phys}, so it may go on any rung)`,
    // actions
    wins: (p) => `${p.who} wins!`,
    cardsLeft: "Cards left:",
    again: "Play again",
    hostCanStart: "The host can start a new game.",
    backLobby: "Back to the lobby",
    waitingFor: "Waiting for",
    physBecomes: "If it is right, the physics becomes:",
    thenGreen: "Then click a green rung on the mat.",
    thenRung: "Then click a rung on the mat.",
    nowGreen: "Now click a green rung on the mat.",
    nowRung: "Now click a rung on the mat.",
    physLabel: "Physics:",
    reverse: "Reverse the order of play",
    thenAny: "Then click any rung on the mat.",
    drugHint: "Click the molecule rung, or",
    playIt: "Play it",
    playOnMol: "Play it on molecule",
    playCard: (p) => `Play ${p.card}`,
    yourTurn: (p) => `Your turn: card ${p.k} of up to ${p.max}`,
    pickGreen: "Pick a card with a green outline, then a rung.",
    noneFits: "No card can go anywhere now.",
    pickNoHints: "Pick a card, then a rung. Hints are off: a card placed where the rules do not allow it also goes back, and you draw 1.",
    learnSize: "You only learn a card’s size when it is turned over. On the wrong rung it comes back to your row, and you draw 1.",
    another: "You may place another card, one rung up or down from the marker, or end your turn.",
    drawPass: "Draw 1 and pass",
    endTurn: "End my turn",
    cancel: "Cancel",
    // engine: log lines
    "log.new": (p) => `New game. The marker starts on ${p.rung}, and the physics token shows ${p.phys}. ${p.who} starts.`,
    "log.reshuffle": "The draw pile ran out: the played cards are shuffled into a new one, except the top card of the played pile.",
    "log.left": (p) => `${p.who} has left: a bot plays the seat from now on.`,
    "log.back": (p) => `${p.who} is back and plays the seat again.`,
    "log.win": (p) => `${p.who} has no cards left and wins!`,
    "log.draw": (p) => `${p.who} cannot or will not play, and draws 1${p.empty ? " (the pile is empty)" : ""}.`,
    "log.end": (p) => `${p.who} ends the turn.`,
    "log.illegal": (p) => `${p.who} tries ${p.card}${p.rung ? ` on ${p.rung}` : ""}: not allowed now (${p.why}). Back to the row, draw 1, and the turn ends.`,
    "log.wrong": (p) => `${p.who} places ${p.card} on ${p.claim}${p.via}. Turned over: it is ${p.real} (${p.size}). Back to the row, draw 1, and the turn ends.`,
    "log.right": (p) => `${p.who} places ${p.card} on ${p.claim}${p.via}: right (${p.size}). Physics: ${p.phys}.`,
    "log.twin": (p) => `${p.who} plays the Digital Twin: marker to ${p.rung}, physics ${p.phys}${p.rev ? ", and the order of play reverses" : ""}.`,
    "log.drug": (p) => `${p.who} plays the ${p.card} on molecule: the marker jumps to organ, and the physics becomes Electrical.`,
    "log.heartbeat": (p) => `${p.who} plays Heartbeat: the physics becomes ${p.phys}.`,
    "log.arr": (p) => `${p.who} plays Arrhythmia: the order of play reverses, and the physics becomes Electrical.`,
    "log.three": (p) => `${p.who} has placed 3 cards: the turn ends.`,
    "log.block": (p) => `${p.who} plays Heart block: the next player misses their turn.`,
    "log.skipped": (p) => `${p.who} misses the turn (Heart block).`,
    "log.echo": (p) => `${p.who} plays Echo and secretly looks at the size of one card.`,
    // engine: reasons and errors
    "r.over": "The game is over.",
    "r.wait": "Wait for your turn.",
    "r.three": "You have placed 3 cards: your turn is over.",
    "r.drugFirst": "The marker must be on molecule or cell.",
    "r.drugChain": "In a chain it must come right after cell.",
    "w.first": "a first card goes on the marker’s rung or one up or down, or on any rung if it shares the physics",
    "w.chain": "in a chain, a card goes one rung up or down from the marker",
    "e.notTurn": "It is not your turn.",
    "e.placedEnd": "You have already placed a card this turn, so end your turn.",
    "e.placeFirst": "Place a card first, or draw 1 and pass.",
    "e.unknown": "Unknown move.",
    "e.notInRow": "That card is not in your row.",
    "e.pickRung": "Pick a rung for that card.",
    "e.cannotThere": "That card cannot go on that rung now.",
    "e.pickEcho": "Pick one of your cards to look at.",
    // special cards
    "rule.twin": "Any rung and any physics; you may also reverse the order of play (with 2 players this changes nothing).",
    "rule.drug": "Counts as a molecule card: play it when the marker is on molecule or cell (in a chain, right after cell). Then the marker jumps to organ and the physics becomes Electrical: the effect shows on the ECG.",
    "rule.arrhythmia": "Play it at any time; the marker stays. The order of play reverses and the physics becomes Electrical. Your turn goes on.",
    "rule.heartbeat": "The physics moves one step: Electrical to Mechanical, Mechanical to Fluid, Fluid back to Electrical. The marker stays.",
    "rule.block": "Play it at any time; the marker and the physics stay. The next player misses their turn. Your turn goes on.",
    "rule.echo": "Play it at any time: look at the size on the back of one of your cards, and keep it secret. Your turn goes on.",
  },
  es: {
    title: "Juego de cartas del corazón a escala: prototipo en línea",
    sub: (p) => `Reglas v0.10. Un prototipo mínimo para probar la dinámica; el nombre del juego aún es provisional. Versión del prototipo: ${p.v}.`,
    language: "Idioma",
    yourName: "Tu nombre",
    defaultName: "Tú",
    hintsLabel: "Mostrar ayudas: bordes verdes, dónde puede ir cada carta y los tamaños ya vistos",
    hintsHelp: "Sin ayudas juegas de memoria, como en una mesa de verdad: una carta colocada donde las reglas no lo permiten también vuelve a tu fila, y robas 1. Puedes activar o desactivar las ayudas durante la partida.",
    botsTitle: "Jugar contra bots",
    bots: "Bots",
    botsHelp: "Cada bot conoce al azar una parte de los tamaños (novato, intermedio o experto) y aprende cada carta a la que se da la vuelta.",
    start: "Empezar",
    onlineTitle: "Jugar en línea con otra persona",
    onlineHelp: "Uno de los dos crea una sala y comparte el código; el otro se une con él. Los bots pueden ocupar más asientos.",
    create: "Crear una sala",
    or: "o",
    roomCode: "Código de sala",
    join: "Unirse",
    cheatSummary: "Cómo se juega: la chuleta",
    opening: "Abriendo una sala...",
    guestConnected: "Se ha conectado un jugador.",
    guestLeftGame: (p) => `${p.who} ha salido de la sala: un bot ocupa su asiento. Puede volver con el mismo código.`,
    otherLeft: "El otro jugador ha salido de la sala.",
    connProblem: (p) => `Problema de conexión: ${p.m}`,
    room: (p) => `Sala ${p.code}`,
    roomCodeBig: "Código de sala:",
    hasJoined: "se ha unido.",
    waitingGuest: "Esperando a que el otro jugador se una con este código...",
    extraBots: "Bots extra",
    startGame: "Empezar la partida",
    leave: "Salir",
    typeCode: "Escribe el código de sala de 4 letras.",
    connecting: "Conectando...",
    noAnswer: "Esa sala no responde. Comprueba el código o pide al anfitrión que cree una sala nueva.",
    connectedWaiting: "Conectado. Esperando a que el anfitrión empiece la partida...",
    roomFull: "Esa sala ya tiene dos jugadores.",
    hostLeft: "El anfitrión ha salido de la sala.",
    noRoom: (p) => `No existe la sala ${p.code}. Comprueba el código.`,
    header: (p) => `Juego de cartas del corazón a escala · prototipo, versión ${p.v} · ${p.where}`,
    againstBots: "contra bots",
    roomTag: (p) => `sala ${p.code}`,
    hintsBtn: (p) => `Ayudas: ${p.on ? "sí" : "no"}`,
    logTitle: "Qué ha pasado",
    matTitle: "El tapete de escalas",
    marker: "Marcador",
    placeHere: "Colócala aquí",
    pileTitle: "Pila de descarte",
    pileCount: (p) => (p.n === 1 ? "1 carta en la pila." : `${p.n} cartas en la pila; solo se ve la de arriba.`),
    pileEmpty: "Aún no se ha jugado ninguna carta.",
    topSize: (p) => `Tamaño: ${p.size}`,
    drawPile: (p) => `Mazo: ${p.n} cartas.`,
    order: (p) => `Orden de juego${p.rev ? " (invertido)" : ""}: ${p.names.join(", luego ")}, y vuelta a empezar.`,
    newCard: "Nueva",
    seen: (p) => `Vista: ${p.rung} (${p.size})`,
    hidden: "Carta oculta",
    youTag: "(tú)",
    botTag: (p) => `(bot, ${p.level})`,
    nCards: (p) => (p.n === 1 ? "1 carta" : `${p.n} cartas`),
    playingNow: " · jugando ahora",
    stSeenIn: (p) => `✓ Vista: va en ${p.rung}, a tu alcance`,
    stSeenOut: (p) => `✗ Vista: va en ${p.rung}, fuera de tu alcance ahora`,
    stAny: (p) => `Comparte ${p.phys}: pruébala en cualquier peldaño (debe ser el suyo)`,
    stChainTry: (p) => `Siguiente en la cadena, prueba: ${p.list}`,
    stTry: (p) => `Pruébala en: ${p.list}`,
    stTwin: "✓ Cualquier peldaño y cualquier física",
    stDrug: "✓ En molécula: el marcador salta a órgano",
    stHeartbeat: (p) => `✓ La física pasa a ser ${p.phys}`,
    stArr: "✓ Invierte el orden; la física pasa a ser Electricidad",
    stBlock: "✓ El siguiente jugador pierde su turno",
    stEcho: "✓ Mira el tamaño de una de tus cartas",
    echoPick: "Ahora pulsa una de tus cartas para ver su tamaño.",
    echoSeen: (p) => `Eco: ${p.rung} (${p.size}), solo lo sabes tú`,
    lastEchoMine: (p) => `Has mirado ${p.card}: es ${p.rung} (${p.size}). Solo tú lo sabes.`,
    lastSpecial: (p) => `${p.who} ha jugado ${p.card}.`,
    lastIllegal: (p) => `✗ ${p.who} ha intentado jugar ${p.card}${p.rung ? ` en ${p.rung}` : ""}: ahora no está permitido (${p.why}). Vuelve a la fila, y roba 1.`,
    lastRight: (p) => `✓ ${p.who} ha colocado ${p.card} en ${p.claim}${p.via}: ¡correcto! (${p.size}).`,
    lastWrong: (p) => `✗ ${p.who} ha colocado ${p.card} en ${p.claim}${p.via}: error. Es ${p.real} (${p.size}).`,
    via: (p) => ` (comparte ${p.phys}, así que puede ir en cualquier peldaño)`,
    wins: (p) => `¡Gana ${p.who}!`,
    cardsLeft: "Cartas restantes:",
    again: "Jugar otra vez",
    hostCanStart: "El anfitrión puede empezar una partida nueva.",
    backLobby: "Volver al inicio",
    waitingFor: "Esperando a",
    physBecomes: "Si acierta, la física pasa a ser:",
    thenGreen: "Después pulsa un peldaño verde del tapete.",
    thenRung: "Después pulsa un peldaño del tapete.",
    nowGreen: "Ahora pulsa un peldaño verde del tapete.",
    nowRung: "Ahora pulsa un peldaño del tapete.",
    physLabel: "Física:",
    reverse: "Invertir el orden de juego",
    thenAny: "Después pulsa cualquier peldaño del tapete.",
    drugHint: "Pulsa el peldaño de molécula, o",
    playIt: "Jugarla",
    playOnMol: "Jugarla en molécula",
    playCard: (p) => `Jugar ${p.card}`,
    yourTurn: (p) => `Tu turno: carta ${p.k} de un máximo de ${p.max}`,
    pickGreen: "Elige una carta con borde verde y después un peldaño.",
    noneFits: "Ahora ninguna carta puede ir a ningún sitio.",
    pickNoHints: "Elige una carta y después un peldaño. Las ayudas están desactivadas: una carta colocada donde las reglas no lo permiten también vuelve a tu fila, y robas 1.",
    learnSize: "Solo sabes el tamaño de una carta cuando se le da la vuelta. En el peldaño equivocado vuelve a tu fila, y robas 1.",
    another: "Puedes colocar otra carta, un peldaño por encima o por debajo del marcador, o terminar tu turno.",
    drawPass: "Robar 1 y pasar",
    endTurn: "Terminar mi turno",
    cancel: "Cancelar",
    "log.new": (p) => `Partida nueva. El marcador empieza en ${p.rung}, y la ficha de física muestra ${p.phys}. Empieza ${p.who}.`,
    "log.reshuffle": "Se ha acabado el mazo: las cartas jugadas se barajan para formar uno nuevo, salvo la carta de arriba de la pila de descarte.",
    "log.left": (p) => `${p.who} se ha ido: a partir de ahora un bot ocupa su asiento.`,
    "log.back": (p) => `${p.who} ha vuelto y juega de nuevo en su asiento.`,
    "log.win": (p) => `¡${p.who} se queda sin cartas y gana!`,
    "log.draw": (p) => `${p.who} no puede o no quiere jugar, y roba 1${p.empty ? " (el mazo está vacío)" : ""}.`,
    "log.end": (p) => `${p.who} termina el turno.`,
    "log.illegal": (p) => `${p.who} intenta jugar ${p.card}${p.rung ? ` en ${p.rung}` : ""}: ahora no está permitido (${p.why}). Vuelve a la fila, roba 1 y termina el turno.`,
    "log.wrong": (p) => `${p.who} coloca ${p.card} en ${p.claim}${p.via}. Al darle la vuelta: es ${p.real} (${p.size}). Vuelve a la fila, roba 1 y termina el turno.`,
    "log.right": (p) => `${p.who} coloca ${p.card} en ${p.claim}${p.via}: ¡correcto! (${p.size}). Física: ${p.phys}.`,
    "log.twin": (p) => `${p.who} juega el Gemelo Digital: marcador a ${p.rung}, física ${p.phys}${p.rev ? ", y el orden de juego se invierte" : ""}.`,
    "log.drug": (p) => `${p.who} juega el ${p.card} en molécula: el marcador salta a órgano, y la física pasa a ser Electricidad.`,
    "log.heartbeat": (p) => `${p.who} juega Latido: la física pasa a ser ${p.phys}.`,
    "log.arr": (p) => `${p.who} juega Arritmia: el orden de juego se invierte, y la física pasa a ser Electricidad.`,
    "log.three": (p) => `${p.who} ha colocado 3 cartas: termina el turno.`,
    "log.block": (p) => `${p.who} juega Bloqueo cardiaco: el siguiente jugador pierde su turno.`,
    "log.skipped": (p) => `${p.who} pierde el turno (Bloqueo cardiaco).`,
    "log.echo": (p) => `${p.who} juega Eco y mira en secreto el tamaño de una carta.`,
    "r.over": "La partida ha terminado.",
    "r.wait": "Espera tu turno.",
    "r.three": "Ya has colocado 3 cartas: tu turno ha terminado.",
    "r.drugFirst": "El marcador debe estar en molécula o célula.",
    "r.drugChain": "En una cadena debe ir justo después de célula.",
    "w.first": "la primera carta va en el peldaño del marcador o uno por encima o por debajo, o en cualquier peldaño si comparte la física",
    "w.chain": "en una cadena, la carta va un peldaño por encima o por debajo del marcador",
    "e.notTurn": "No es tu turno.",
    "e.placedEnd": "Ya has colocado una carta este turno, así que termina tu turno.",
    "e.placeFirst": "Coloca primero una carta, o roba 1 y pasa.",
    "e.unknown": "Jugada desconocida.",
    "e.notInRow": "Esa carta no está en tu fila.",
    "e.pickRung": "Elige un peldaño para esa carta.",
    "e.cannotThere": "Ahora esa carta no puede ir en ese peldaño.",
    "e.pickEcho": "Elige una de tus cartas para mirarla.",
    "rule.twin": "Cualquier peldaño y cualquier física; además puedes invertir el orden de juego (con 2 jugadores no cambia nada).",
    "rule.drug": "Cuenta como una carta de molécula: juégala cuando el marcador esté en molécula o célula (en una cadena, justo después de célula). Después el marcador salta a órgano y la física pasa a ser Electricidad: el efecto se ve en el ECG.",
    "rule.arrhythmia": "Juégala en cualquier momento; el marcador no se mueve. El orden de juego se invierte y la física pasa a ser Electricidad. Tu turno continúa.",
    "rule.heartbeat": "La física avanza un paso: de Electricidad a Mecánica, de Mecánica a Fluidos y de Fluidos otra vez a Electricidad. El marcador no se mueve.",
    "rule.block": "Juégala en cualquier momento; el marcador y la física no cambian. El siguiente jugador pierde su turno. Tu turno continúa.",
    "rule.echo": "Juégala en cualquier momento: mira el tamaño en el reverso de una de tus cartas y guárdalo en secreto. Tu turno continúa.",
  },
};

// t(key, params): the text for a key in the current language (English if a key is missing)
export function t(key, p = {}) {
  const s = D[lang][key] ?? D.en[key];
  if (s === undefined) return key;
  return typeof s === "function" ? s(p) : s;
}

// A log line from the engine ({ k, p }), in the current language. Values in p: who (a name),
// card (an English card name), rung/claim/real (rung numbers), phys/via (physics letters),
// why (a key), rev and empty (true or false).
export function logText(e) {
  if (e.text) return e.text;   // older form
  const p = e.p || {};
  const q = { ...p };
  if (p.card !== undefined) q.card = cardName(p.card);
  for (const k of ["rung", "claim", "real"]) if (p[k] !== undefined && p[k] !== null) q[k] = rungName(p[k]);
  if (p.real !== undefined) q.size = sizeOf(p.real);
  if (p.phys !== undefined) q.phys = physName(p.phys);
  q.via = p.via ? t("via", { phys: physName(p.via) }) : "";
  if (p.why) q.why = t(p.why);
  return t(e.k, q);
}

// The cheat sheet, as HTML (no player-made text in it)
export function cheatHTML() {
  const chip = (ph) => `<span class="chip ph-${ph}">${physName(ph)}</span>`;
  if (lang === "es") return `<div class="cheat">
  <h3>Chuleta</h3>
  <p><b>Objetivo:</b> ser el primero en jugar todas tus cartas. Cada carta es una parte del corazón; su tamaño está en el reverso, así que nadie lo sabe hasta que se le da la vuelta.</p>
  <p><b>Tu primera carta:</b> en el peldaño del marcador o uno por encima o por debajo, <b>o</b> en cualquier peldaño si comparte la física actual (su color). Aun así, debe ir en su propio peldaño.</p>
  <p><b>Dale la vuelta</b> al colocarla:</p>
  <ul>
  <li><b>Peldaño correcto:</b> va encima de la pila de descarte, el marcador pasa a su peldaño y eliges una de sus físicas para la ficha.</li>
  <li><b>Peldaño equivocado:</b> vuelve a tu fila, robas 1 y termina tu turno.</li>
  </ul>
  <p><b>Cadena:</b> después, hasta 2 cartas más, cada una exactamente un peldaño por encima o por debajo del marcador. O termina tu turno. Como mucho 3 cartas por turno, incluidas las especiales. Solo la primera carta del turno puede coincidir por la física.</p>
  <p><b>Si no puedes o no quieres jugar:</b> roba 1 y pasa. Cuando se acaba el mazo, las cartas jugadas se barajan para formar uno nuevo, salvo la carta de arriba de la pila de descarte.</p>
  <p><b>Física:</b> ${chip("E")} la onda eléctrica, ${chip("M")} la contracción, ${chip("F")} el flujo de sangre.</p>
  <p><b>Cartas especiales</b> (no se les da la vuelta; también van a la pila de descarte):</p>
  <ul>
  <li><b>Gemelo Digital:</b> ${t("rule.twin")}</li>
  <li><b>Fármaco:</b> ${t("rule.drug")}</li>
  <li><b>Arritmia:</b> ${t("rule.arrhythmia")}</li>
  <li><b>Latido:</b> ${t("rule.heartbeat")}</li>
  <li><b>Bloqueo cardiaco:</b> ${t("rule.block")}</li>
  <li><b>Eco:</b> ${t("rule.echo")}</li>
  </ul>
  <p><b>El final:</b> gana el primer jugador que se queda sin cartas.</p></div>`;
  return `<div class="cheat">
  <h3>Cheat sheet</h3>
  <p><b>Goal:</b> be the first to play all your cards. Each card is a part of the heart; its size is on the back, so nobody knows it until it is turned over.</p>
  <p><b>Your first card:</b> on the marker’s rung or one rung up or down, <b>or</b> on any rung if it shares the current physics (its colour). It must still go on its own rung.</p>
  <p><b>Turn it over</b> as you place it:</p>
  <ul>
  <li><b>Right rung:</b> it goes on top of the played pile, the marker moves to its rung, and you pick one of its physics for the token.</li>
  <li><b>Wrong rung:</b> back to your row, draw 1, and your turn ends.</li>
  </ul>
  <p><b>Chain:</b> then up to 2 more cards, each exactly one rung up or down from the marker. Or end your turn. At most 3 cards a turn, special cards included. Only a turn’s first card may match the physics.</p>
  <p><b>Cannot or will not play:</b> draw 1 and pass. When the draw pile runs out, the played cards are shuffled into a new one, except the top card of the played pile.</p>
  <p><b>Physics:</b> ${chip("E")} the electrical wave, ${chip("M")} the squeeze, ${chip("F")} the blood flow.</p>
  <p><b>Special cards</b> (not turned over; they go on the played pile too):</p>
  <ul>
  <li><b>Digital Twin:</b> ${t("rule.twin")}</li>
  <li><b>Drug:</b> ${t("rule.drug")}</li>
  <li><b>Arrhythmia:</b> ${t("rule.arrhythmia")}</li>
  <li><b>Heartbeat:</b> ${t("rule.heartbeat")}</li>
  <li><b>Heart block:</b> ${t("rule.block")}</li>
  <li><b>Echo:</b> ${t("rule.echo")}</li>
  </ul>
  <p><b>The end:</b> the first player with no cards left wins.</p></div>`;
}
