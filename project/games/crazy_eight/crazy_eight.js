const SUIT_LABELS = {
  HEARTS: "♥ Cuori",
  DIAMONDS: "♦ Quadri",
  CLUBS: "♣ Fiori",
  SPADES: "♠ Picche"
};

const INITIAL_HAND_SIZE = 7;

// Lo stato centrale contiene mazzo, scarti, mani e turno corrente di entrambe i giocatori.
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
  // Ultimo elemento dell'array degli scarti: corrisponde alla carta attualmente in cima.
  return state.discardPile[state.discardPile.length - 1] || null;
}

function shuffleArray(items) {
  // Copia l'array originale e mescola i suoi elementi con l'algoritmo Fisher-Yates.
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function fetchShuffledDeck(count = 52) {
  // La prima chiamata crea il mazzo remoto, la seconda ne pesca la quantità iniziale.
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
  // Le mosse sono bloccate durante la fine partita, la scelta del seme o il turno del bot.
  if (state.isGameOver || state.awaitingSuitChoice) return false;
  // Un 8 è una carta jolly: può essere giocato indipendentemente dalla carta in cima.
  if (card.value === "8") return true;

  const top = getTopDiscard();
  if (!top) return true;

  // activeSuit conserva il seme scelto con un 8 e ha priorità sul seme originale della carta.
  const targetSuit = state.activeSuit || top.suit;
  return card.suit === targetSuit || card.value === top.value;
}

function ensureDeckHasCards() {
  // Usa direttamente le carte locali finché ne restano nel mazzo.
  if (state.deck.length > 0) return true;
  // Se negli scarti resta solo la carta superiore, non esistono carte da rimescolare.
  if (state.discardPile.length <= 1) return false;

  // Quando il mazzo finisce si ricrea dalle carte degli scarti, lasciando solo la carta superiore.
  const topCard = state.discardPile.pop();
  state.deck = shuffleArray(state.discardPile);
  state.discardPile = [topCard];
  return state.deck.length > 0;
}

function drawCards(count) {
  // Pesca dal mazzo locale rimescolato dagli scarti quando necessario.
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (!ensureDeckHasCards()) break;
    drawn.push(state.deck.pop());
  }
  return drawn;
}

function checkWinner() {
  // Vincitore umano: nessuna carta nella mano del giocatore.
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

  // Il 2 fa pescare due carte all'avversario.
  if (card.value === "2") {
    const penaltyCards = drawCards(2);
    if (opponent === "player") {
      state.playerHand.push(...penaltyCards);
    } else {
      state.botHand.push(...penaltyCards);
    }
    return ` (+2 carte pescate da ${opponent === "player" ? "te" : "il Bot"}!)`;
  }

  // Il Fante cambia il turno e salta il giocatore avversario.
  if (card.value === "JACK") {
    state.currentTurn = actor;
    return ` (Turno di ${opponent === "player" ? "te" : "il Bot"} saltato!)`;
  }

  return "";
}

function playCard(card, actor) {
  // Individua la carta nell'hand corretta usando il suo codice univoco.
  const hand = actor === "player" ? state.playerHand : state.botHand;
  const opponent = actor === "player" ? "bot" : "player";
  const idx = hand.findIndex((c) => c.code === card.code);
  if (idx === -1) return;

  const [played] = hand.splice(idx, 1);
  state.discardPile.push(played);
  // L'8 imposta temporaneamente il seme attivo; per ora mantiene il seme della carta giocata.
  state.activeSuit = played.suit;
  state.hasDrawnThisTurn = false;

  if (checkWinner()) return;

  if (played.value === "8" && actor === "player") {
    // Il giocatore umano deve scegliere esplicitamente il nuovo seme dopo aver giocato un 8.
    state.awaitingSuitChoice = true;
    state.pendingEightCard = played;
    statusMsgEl.textContent = "Hai calato un 8! Scegli il seme attivo.";
    render();
    return;
  }

  if (played.value === "8" && actor === "bot") {
    // Il bot calcola da solo il seme che gli dà il maggior numero di carte compatibili.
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
  // Tutte le carte, tranne il Fante, passano il turno all'avversario.
  if (played.value !== "JACK") {
    state.currentTurn = opponent;
  }

  const who = actor === "player" ? "Hai giocato" : "Il Bot ha giocato";
  statusMsgEl.textContent = `${who} ${played.value} di ${SUIT_LABELS[played.suit]}${extraMsg}`;
  render();
  scheduleBotTurnIfNeeded();
}

function chooseBestBotSuit(botHand) {
  // Il bot sceglie il seme più frequente nelle carte rimanenti.
  const counts = { HEARTS: 0, DIAMONDS: 0, CLUBS: 0, SPADES: 0 };
  for (const c of botHand) {
    if (c.value !== "8" && counts[c.suit] !== undefined) {
      counts[c.suit]++;
    }
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}

function handlePlayerCardClick(card) {
  // Blocca il clic se non è il turno umano o se sta già scegliendo il seme.
  if (state.currentTurn !== "player" || state.isGameOver || state.awaitingSuitChoice) return;
  if (!isCardPlayable(card)) {
    statusMsgEl.textContent = "Non puoi giocare questa carta ora.";
    return;
  }
  playCard(card, "player");
}

function handlePlayerDraw() {
  // Il giocatore può pescare una sola volta per turno.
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

  // Anche la carta appena pescata può essere giocata subito se è compatibile.
  if (isCardPlayable(drawn)) {
    statusMsgEl.textContent = `Hai pescato ${drawn.value} di ${SUIT_LABELS[drawn.suit]}: puoi giocarla o passare.`;
  } else {
    statusMsgEl.textContent = `Hai pescato ${drawn.value} di ${SUIT_LABELS[drawn.suit]}: nessuna mossa valida, passa il turno.`;
  }
  render();
}

function handlePlayerPass() {
  // Passare è consentito solo dopo che il giocatore ha già pescato una carta.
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
  // Il seme scelto diventa la nuova condizione di giocabilità fino alla prossima carta speciale.
  state.activeSuit = suit;

  const extraMsg = applyCardEffect(eightCard || { value: "8" }, "player");
  statusMsgEl.textContent = `Seme impostato su ${SUIT_LABELS[suit]}${extraMsg}`;
  render();
  scheduleBotTurnIfNeeded();
}

function runBotTurn() {
  if (state.isGameOver || state.currentTurn !== "bot") return;

  // Il bot gioca una carta valida, altrimenti pesca una volta e passa il turno.
  const playableCards = state.botHand.filter(isCardPlayable);
  if (playableCards.length > 0) {
    // Preferisce una carta normale anziché consumare subito un 8.
    const nonEight = playableCards.find((c) => c.value !== "8");
    const chosen = nonEight || playableCards[0];
    playCard(chosen, "bot");
    return;
  }

  const [drawn] = drawCards(1);
  if (drawn) {
    state.botHand.push(drawn);
    // Dopo la pesca il bot gioca la carta appena ottenuta solo se è compatibile.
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
  // Ritarda l'azione del bot di 750 ms per rendere leggibile l'avanzamento del turno.
  if (!state.isGameOver && state.currentTurn === "bot") {
    setTimeout(runBotTurn, 750);
  }
}

function render() {
  // Aggiorna i contatori ricavandoli direttamente dallo stato condiviso.
  deckRemainingEl.textContent = `Mazzo: ${state.deck.length}`;
  botCardCountEl.textContent = `${state.botHand.length} ${state.botHand.length === 1 ? "carta" : "carte"}`;
  playerCardCountEl.textContent = `${state.playerHand.length} ${state.playerHand.length === 1 ? "carta" : "carte"}`;

  activeSuitEl.textContent = state.activeSuit ? SUIT_LABELS[state.activeSuit] : "--";

  const top = getTopDiscard();
  if (top) {
    // Mostra la carta reale in cima agli scarti e ne usa il testo come descrizione accessibile.
    discardSlotEl.innerHTML = `<img src="${top.image}" alt="${top.value} of ${top.suit}" />`;
  } else {
    discardSlotEl.innerHTML = `<span class="muted">Vuoto</span>`;
  }

  botHandEl.innerHTML = "";
  // Le carte del bot restano coperte: il DOM contiene solo il retro, una volta per carta.
  for (let i = 0; i < state.botHand.length; i++) {
    const back = document.createElement("div");
    back.className = "bot-card-back";
    back.setAttribute("aria-hidden", "true");
    botHandEl.appendChild(back);
  }

  playerHandEl.innerHTML = "";
  const isPlayerTurn = state.currentTurn === "player" && !state.isGameOver && !state.awaitingSuitChoice;

  state.playerHand.forEach((card) => {
    // Crea un pulsante per ogni carta così le sue classi e il gestore clic sono coerenti.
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

  // Pesca è disponibile solo al turno umano, senza pesca precedente e con almeno una fonte di carte.
  const canDraw =
    isPlayerTurn &&
    !state.hasDrawnThisTurn &&
    (state.deck.length > 0 || state.discardPile.length > 1);
  btnDraw.disabled = !canDraw;

  btnPass.disabled = !(isPlayerTurn && state.hasDrawnThisTurn);
}

async function initGame() {
  // Resetta solo lo stato della partita senza richiedere il ricaricamento della pagina.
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
    // splice divide una mano dall'array creato dalla rete, senza modificare l'ordine delle altre carte.
    state.playerHand = cards.splice(0, INITIAL_HAND_SIZE);
    state.botHand = cards.splice(0, INITIAL_HAND_SIZE);

    // La prima carta degli scarti non può essere un 8: evita una scelta seme alla prima apertura.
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