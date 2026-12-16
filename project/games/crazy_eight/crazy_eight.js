const SUIT_LABELS = {
  HEARTS: "♥ Cuori",
  DIAMONDS: "♦ Quadri",
  CLUBS: "♣ Fiori",
  SPADES: "♠ Picche"
};

const INITIAL_HAND_SIZE = 7;

const state = {
  deckId: null,
  deck: [],
  discardPile: [],
  playerHand: [],
  botHand: [],
  activeSuit: null,
  currentTurn: "player",
  hasDrawnThisTurn: false,
  awaitingSuitChoice: false,
  pendingEightCard: null,
  isGameOver: false
};

const deckRemainingEl = document.getElementById("deck-remaining");
const botHandEl = document.getElementById("bot-hand");
const botCardCountEl = document.getElementById("bot-card-count");
const playerHandEl = document.getElementById("player-hand");
const playerCardCountEl = document.getElementById("player-card-count");
const discardSlotEl = document.getElementById("discard-slot");
const activeSuitEl = document.getElementById("active-suit");
const statusMsgEl = document.getElementById("status-msg");
const suitPickerEl = document.getElementById("suit-picker");
const btnDraw = document.getElementById("btn-draw");
const btnPass = document.getElementById("btn-pass");
const btnRestart = document.getElementById("btn-restart");
const suitBtns = document.querySelectorAll(".suit-btn");

function getTopDiscard() {
  return state.discardPile[state.discardPile.length - 1] || null;
}

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function fetchShuffledDeck(count = 52) {
  const newDeckRes = await fetch("https://deckofcardsapi.com/api/deck/new/shuffle/?deck_count=1");
  if (!newDeckRes.ok) throw new Error("Errore nella creazione del mazzo");
  const newDeckData = await newDeckRes.json();

  const drawRes = await fetch(`https://deckofcardsapi.com/api/deck/${newDeckData.deck_id}/draw/?count=${count}`);
  if (!drawRes.ok) throw new Error("Errore nel prelievo delle carte");
  const drawData = await drawRes.json();

  return {
    deckId: newDeckData.deck_id,
    cards: drawData.cards
  };
}

function isCardPlayable(card) {
  if (state.isGameOver || state.awaitingSuitChoice) return false;
  if (card.value === "8") return true;

  const top = getTopDiscard();
  if (!top) return true;

  const targetSuit = state.activeSuit || top.suit;
  return card.suit === targetSuit || card.value === top.value;
}

function ensureDeckHasCards() {
  if (state.deck.length > 0) return true;
  if (state.discardPile.length <= 1) return false;

  const topCard = state.discardPile.pop();
  state.deck = shuffleArray(state.discardPile);
  state.discardPile = [topCard];
  return state.deck.length > 0;
}

function drawCards(count) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (!ensureDeckHasCards()) break;
    drawn.push(state.deck.pop());
  }
  return drawn;
}

function checkWinner() {
  if (state.playerHand.length === 0) {
    state.isGameOver = true;
    statusMsgEl.textContent = "🎉 Hai vinto! Hai finito tutte le carte!";
    btnRestart.hidden = false;
    render();
    return true;
  }
  if (state.botHand.length === 0) {
    state.isGameOver = true;
    statusMsgEl.textContent = "🤖 Il Bot ha finito le carte e ha vinto la partita.";
    btnRestart.hidden = false;
    render();
    return true;
  }
  return false;
}

function applyCardEffect(card, actor) {
  const opponent = actor === "player" ? "bot" : "player";

  if (card.value === "2") {
    const penaltyCards = drawCards(2);
    if (opponent === "player") {
      state.playerHand.push(...penaltyCards);
    } else {
      state.botHand.push(...penaltyCards);
    }
    return ` (+2 carte pescate da ${opponent === "player" ? "te" : "il Bot"}!)`;
  }

  if (card.value === "JACK") {
    state.currentTurn = actor;
    return ` (Turno di ${opponent === "player" ? "te" : "il Bot"} saltato!)`;
  }

  return "";
}

function playCard(card, actor) {
  const hand = actor === "player" ? state.playerHand : state.botHand;
  const opponent = actor === "player" ? "bot" : "player";
  const idx = hand.findIndex((c) => c.code === card.code);
  if (idx === -1) return;

  const [played] = hand.splice(idx, 1);
  state.discardPile.push(played);
  state.activeSuit = played.suit;
  state.hasDrawnThisTurn = false;

  if (checkWinner()) return;

  if (played.value === "8" && actor === "player") {
    state.awaitingSuitChoice = true;
    state.pendingEightCard = played;
    statusMsgEl.textContent = "Hai calato un 8! Scegli il seme attivo.";
    render();
    return;
  }

  if (played.value === "8" && actor === "bot") {
    const chosenSuit = chooseBestBotSuit(state.botHand);
    state.activeSuit = chosenSuit;
    const extraMsg = applyCardEffect(played, "bot");
    if (played.value !== "JACK") {
      state.currentTurn = "player";
    }
    statusMsgEl.textContent = `Il Bot ha giocato 8 di ${SUIT_LABELS[played.suit]} e scelto ${SUIT_LABELS[chosenSuit]}${extraMsg}`;
    render();
    scheduleBotTurnIfNeeded();
    return;
  }

  const extraMsg = applyCardEffect(played, actor);
  if (played.value !== "JACK") {
    state.currentTurn = opponent;
  }

  const who = actor === "player" ? "Hai giocato" : "Il Bot ha giocato";
  statusMsgEl.textContent = `${who} ${played.value} di ${SUIT_LABELS[played.suit]}${extraMsg}`;
  render();
  scheduleBotTurnIfNeeded();
}

function chooseBestBotSuit(botHand) {
  const counts = { HEARTS: 0, DIAMONDS: 0, CLUBS: 0, SPADES: 0 };
  for (const c of botHand) {
    if (c.value !== "8" && counts[c.suit] !== undefined) {
      counts[c.suit]++;
    }
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}

function handlePlayerCardClick(card) {
  if (state.currentTurn !== "player" || state.isGameOver || state.awaitingSuitChoice) return;
  if (!isCardPlayable(card)) {
    statusMsgEl.textContent = "Non puoi giocare questa carta ora.";
    return;
  }
  playCard(card, "player");
}

function handlePlayerDraw() {
  if (state.currentTurn !== "player" || state.isGameOver || state.awaitingSuitChoice) return;
  if (state.hasDrawnThisTurn) {
    statusMsgEl.textContent = "Hai già pescato in questo turno: gioca una carta valida o passa.";
    return;
  }

  const [drawn] = drawCards(1);
  if (!drawn) {
    statusMsgEl.textContent = "Non ci sono più carte da pescare. Puoi passare il turno.";
    state.hasDrawnThisTurn = true;
    render();
    return;
  }

  state.playerHand.push(drawn);
  state.hasDrawnThisTurn = true;

  if (isCardPlayable(drawn)) {
    statusMsgEl.textContent = `Hai pescato ${drawn.value} di ${SUIT_LABELS[drawn.suit]}: puoi giocarla o passare.`;
  } else {
    statusMsgEl.textContent = `Hai pescato ${drawn.value} di ${SUIT_LABELS[drawn.suit]}: nessuna mossa valida, passa il turno.`;
  }
  render();
}

function handlePlayerPass() {
  if (state.currentTurn !== "player" || state.isGameOver || !state.hasDrawnThisTurn) return;
  state.hasDrawnThisTurn = false;
  state.currentTurn = "bot";
  statusMsgEl.textContent = "Hai passato il turno. Tocca al Bot...";
  render();
  scheduleBotTurnIfNeeded();
}

function handleSuitChoice(suit) {
  if (!state.awaitingSuitChoice) return;
  const eightCard = state.pendingEightCard;
  state.awaitingSuitChoice = false;
  state.pendingEightCard = null;
  state.activeSuit = suit;

  const extraMsg = applyCardEffect(eightCard || { value: "8" }, "player");
  statusMsgEl.textContent = `Seme impostato su ${SUIT_LABELS[suit]}${extraMsg}`;
  render();
  scheduleBotTurnIfNeeded();
}

function runBotTurn() {
  if (state.isGameOver || state.currentTurn !== "bot") return;

  const playableCards = state.botHand.filter(isCardPlayable);
  if (playableCards.length > 0) {
    const nonEight = playableCards.find((c) => c.value !== "8");
    const chosen = nonEight || playableCards[0];
    playCard(chosen, "bot");
    return;
  }

  const [drawn] = drawCards(1);
  if (drawn) {
    state.botHand.push(drawn);
    if (isCardPlayable(drawn)) {
      playCard(drawn, "bot");
      return;
    }
  }

  state.currentTurn = "player";
  statusMsgEl.textContent = "Il Bot ha pescato e passato il turno. Tocca a te!";
  render();
}

function scheduleBotTurnIfNeeded() {
  if (!state.isGameOver && state.currentTurn === "bot") {
    setTimeout(runBotTurn, 750);
  }
}

function render() {
  deckRemainingEl.textContent = `Mazzo: ${state.deck.length}`;
  botCardCountEl.textContent = `${state.botHand.length} ${state.botHand.length === 1 ? "carta" : "carte"}`;
  playerCardCountEl.textContent = `${state.playerHand.length} ${state.playerHand.length === 1 ? "carta" : "carte"}`;

  activeSuitEl.textContent = state.activeSuit ? SUIT_LABELS[state.activeSuit] : "--";

  const top = getTopDiscard();
  if (top) {
    discardSlotEl.innerHTML = `<img src="${top.image}" alt="${top.value} of ${top.suit}" />`;
  } else {
    discardSlotEl.innerHTML = `<span class="muted">Vuoto</span>`;
  }

  botHandEl.innerHTML = "";
  for (let i = 0; i < state.botHand.length; i++) {
    const back = document.createElement("div");
    back.className = "bot-card-back";
    back.setAttribute("aria-hidden", "true");
    botHandEl.appendChild(back);
  }

  playerHandEl.innerHTML = "";
  const isPlayerTurn = state.currentTurn === "player" && !state.isGameOver && !state.awaitingSuitChoice;

  state.playerHand.forEach((card) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "card-btn";
    const playable = isPlayerTurn && isCardPlayable(card);
    if (playable) btn.classList.add("playable");
    btn.disabled = !isPlayerTurn;
    btn.title = `${card.value} di ${SUIT_LABELS[card.suit] || card.suit}`;
    btn.innerHTML = `<img src="${card.image}" alt="${card.value} di ${card.suit}" />`;
    btn.addEventListener("click", () => handlePlayerCardClick(card));
    playerHandEl.appendChild(btn);
  });

  suitPickerEl.hidden = !state.awaitingSuitChoice;

  const canDraw =
    isPlayerTurn &&
    !state.hasDrawnThisTurn &&
    (state.deck.length > 0 || state.discardPile.length > 1);
  btnDraw.disabled = !canDraw;

  btnPass.disabled = !(isPlayerTurn && state.hasDrawnThisTurn);
}

async function initGame() {
  state.isGameOver = false;
  state.awaitingSuitChoice = false;
  state.pendingEightCard = null;
  state.hasDrawnThisTurn = false;
  state.currentTurn = "player";
  btnRestart.hidden = true;
  statusMsgEl.textContent = "Mescolando il mazzo...";
  btnDraw.disabled = true;
  btnPass.disabled = true;

  try {
    const { deckId, cards } = await fetchShuffledDeck(52);
    state.deckId = deckId;
    state.playerHand = cards.splice(0, INITIAL_HAND_SIZE);
    state.botHand = cards.splice(0, INITIAL_HAND_SIZE);

    // Evita di far partire gli scarti direttamente con un 8 per non complicare l'apertura
    let firstDiscardIndex = cards.findIndex((c) => c.value !== "8");
    if (firstDiscardIndex === -1) firstDiscardIndex = 0;
    const [firstDiscard] = cards.splice(firstDiscardIndex, 1);

    state.discardPile = [firstDiscard];
    state.activeSuit = firstDiscard.suit;
    state.deck = cards;

    statusMsgEl.textContent = "È il tuo turno! Gioca una carta compatibile o pesca dal mazzo.";
    render();
  } catch (err) {
    console.error(err);
    statusMsgEl.textContent = "Errore nel caricamento del mazzo. Riprova.";
    btnRestart.hidden = false;
  }
}

btnDraw.addEventListener("click", handlePlayerDraw);
btnPass.addEventListener("click", handlePlayerPass);
btnRestart.addEventListener("click", initGame);
suitBtns.forEach((btn) => {
  btn.addEventListener("click", () => handleSuitChoice(btn.dataset.suit));
});

initGame();