// Punto base delle API pubbliche usate per creare e pescare dal mazzo.
const API = "https://deckofcardsapi.com/api/deck";
// Immagine locale fornita dal server remoto, usata come retro delle carte.
const BACK_IMG = "https://deckofcardsapi.com/static/img/back.png";
// Valori iniziali e limiti principali della partita.
const START_CREDITS = 100;
const MIN_BET = 5;
const RESHUFFLE_AT = 15;
const DEAL_MS = 350;
const DEALER_MS = 700;
const DEALER_STANDS_ON = 17;

// Il totale delle mani usa valori numerici; gli Assi vengono poi ridotti da 11 a 1.
const CARD_VALUES = {
  "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, "10": 10,
  "JACK": 10, "QUEEN": 10, "KING": 10, "ACE": 11
};

const SUIT_NAMES = { HEARTS: "Cuori", DIAMONDS: "Quadri", CLUBS: "Fiori", SPADES: "Picche" };
const VALUE_NAMES = { ACE: "Asso", JACK: "Fante", QUEEN: "Regina", KING: "Re" };

let deckId = null;
let remaining = 52;
// Legge i crediti salvati dal browser; se il valore non è valido usa il totale iniziale.
let credits = parseInt(localStorage.getItem("black_jack_credits"), 10);
if (isNaN(credits) || credits < 0) credits = START_CREDITS;
// I record vengono letti separatamente dalla partita corrente.
let bestCredits = parseInt(localStorage.getItem("black_jack_best_credits"), 10) || START_CREDITS;
let bestStreak = parseInt(localStorage.getItem("black_jack_best_streak"), 10) || 0;

let bet = 10;        // puntata scelta con le fiches
let handBet = 0;     // puntata della mano in corso (raddoppia con "Raddoppia")
let streak = 0;
let player = [];
let dealer = [];
let holeHidden = false;
let phase = "bet";   // "bet" | "player" | "dealer" | "over"
let standLocked = false; // dopo un errore di rete nel turno del banco si può solo ripremere "Stai"
let busy = false;

// Abbreviazioni per leggere gli elementi della pagina una sola volta.
const $ = (id) => document.getElementById(id);
const deckRemainingEl = $("deck-remaining");
const statusEl = $("status-msg");
const dealerHandEl = $("dealer-hand");
const playerHandEl = $("player-hand");
const dealerTotalEl = $("dealer-total");
const playerTotalEl = $("player-total");
const dealerAreaEl = $("dealer-area");
const playerAreaEl = $("player-area");
const creditsEl = $("credits");
const betDisplayEl = $("bet-display");
const streakEl = $("streak");
const bestCreditsEl = $("best-credits");
const bestStreakEl = $("best-streak");
const betControlsEl = $("bet-controls");
const actionBtnsEl = $("action-btns");
const btnDeal = $("btn-deal");
const btnHit = $("btn-hit");
const btnStand = $("btn-stand");
const btnDouble = $("btn-double");
const btnRestart = $("btn-restart");
const chips = document.querySelectorAll(".chip");

// Semplice attesa utilizzata per mostrare una carta alla volta.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Costruisce una descrizione leggibile della carta per alt e title.
const cardLabel = (c) => `${VALUE_NAMES[c.value] || c.value} di ${SUIT_NAMES[c.suit]}`;
// Il Black Jack naturale richiede esattamente due carte dal totale pari a 21.
const isBlackjack = (hand) => hand.length === 2 && handValue(hand).total === 21;

// Calcola il valore della mano e distingue i totali morbidi.
function handValue(hand) {
  let total = 0;
  let aces = 0;
  // Somma prima tutti i valori delle carte; gli Assi valgono 11.
  for (const card of hand) {
    total += CARD_VALUES[card.value];
    if (card.value === "ACE") aces++;
  }
  // Trasforma gli Assi da 11 a 1 finché il totale supera 21.
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return { total, soft: aces > 0 };
}

// Forza il browser a scaricare un'immagine prima di mostrarla.
function preload(src) {
  return new Promise((resolve) => {
    const img = new Image();
    // Risolve sia in caso di successo sia in caso di errore: il gioco può proseguire.
    img.onload = img.onerror = resolve;
    img.src = src;
  });
}

// Riavvia l'animazione pop senza modificarne il contenuto.
function pop(el) {
  el.classList.remove("pop");
  void el.offsetWidth;
  el.classList.add("pop");
}

// Salva i crediti e aggiorna il record personale se necessario.
function saveCredits() {
  localStorage.setItem("black_jack_credits", credits);
  if (credits > bestCredits) {
    bestCredits = credits;
    localStorage.setItem("black_jack_best_credits", bestCredits);
  }
}

// Impedisce che la puntata superi i crediti disponibili o una fiche non selezionabile.
function clampBet() {
  const allowed = [...chips].map((c) => parseInt(c.dataset.bet, 10)).filter((v) => v <= credits);
  if (allowed.length && !allowed.includes(bet)) bet = Math.max(...allowed);
}

// Aggiorna i numeri mostrati sopra le due mani.
function updateTotals() {
  playerTotalEl.textContent = player.length ? handValue(player).total : "--";
  if (dealer.length === 0) {
    dealerTotalEl.textContent = "--";
  } else if (holeHidden) {
    // Durante il turno del giocatore resta nascosta solo la seconda carta del banco.
    const shown = handValue([dealer[0]]).total;
    dealerTotalEl.textContent = dealer.length > 1 ? `${shown} + ?` : shown;
  } else {
    dealerTotalEl.textContent = handValue(dealer).total;
  }
}

// Sincronizza testi, pulsanti e selezioni con lo stato corrente del gioco.
function updateUI() {
  const inHand = phase === "player" || phase === "dealer";
  const gameOver = !inHand && credits < MIN_BET;

  // Aggiorna i punteggi e lo stato della partita.
  creditsEl.textContent = credits;
  betDisplayEl.textContent = inHand ? handBet : bet;
  streakEl.textContent = streak;
  bestCreditsEl.textContent = bestCredits;
  bestStreakEl.textContent = bestStreak;
  deckRemainingEl.textContent = `Carte nel mazzo: ${remaining}`;
  updateTotals();

  betControlsEl.hidden = inHand;
  actionBtnsEl.hidden = !inHand;

  // Ogni fiche viene disattivata quando costa più dei crediti rimasti.
  chips.forEach((chip) => {
    const value = parseInt(chip.dataset.bet, 10);
    chip.classList.toggle("selected", value === bet);
    chip.disabled = busy || inHand || value > credits;
  });

  // Il pulsante di distribuzione cambia testo dopo una partita conclusa.
  btnDeal.disabled = busy || inHand || gameOver || deckId === null || bet > credits;
  btnDeal.textContent = phase === "over" ? "Nuova mano" : "Distribuisci";

  // Le azioni sono disponibili solo durante il turno effettivo del giocatore.
  const canAct = !busy && phase === "player";
  btnHit.disabled = !canAct || standLocked;
  btnStand.disabled = !canAct;
  // Il raddoppio richiede due carte, crediti sufficienti e nessun errore precedente.
  btnDouble.disabled = !canAct || standLocked || player.length !== 2 || credits < handBet;

  // Il pulsante di riavvio rimane visibile solo nelle situazioni appropriate.
  if (deckId !== null) {
    btnRestart.textContent = "Ricomincia";
    btnRestart.style.display = gameOver ? "inline-block" : "none";
  }
}

// Crea un elemento immagine per una carta e ne imposta accessibilità e descrizione.
function addCard(handEl, card, faceDown = false) {
  const img = document.createElement("img");
  img.className = "card";
  // Se è coperta non espone il valore né il seme della carta.
  img.src = faceDown ? BACK_IMG : card.image;
  img.alt = faceDown ? "Carta coperta" : cardLabel(card);
  if (!faceDown) img.title = cardLabel(card);
  handEl.appendChild(img);
  return img;
}

// Svuota le mani, gli indicatori visivi e gli stati della mano precedente.
function clearTable() {
  player = [];
  dealer = [];
  holeHidden = false;
  dealerHandEl.innerHTML = "";
  playerHandEl.innerHTML = "";
  dealerAreaEl.classList.remove("win", "lose");
  playerAreaEl.classList.remove("win", "lose");
}

// Mostra due spazi vuoti mentre viene preparata una nuova mano.
function showPlaceholders() {
  const html = '<div class="card-placeholder"></div><div class="card-placeholder"></div>';
  dealerHandEl.innerHTML = html;
  playerHandEl.innerHTML = html;
}

// Rivela la carta coperta del banco e ne aggiorna il totale visualizzato.
function revealHole() {
  if (!holeHidden) return;
  holeHidden = false;
  const img = dealerHandEl.children[1];
  const card = dealer[1];
  img.src = card.image;
  img.alt = cardLabel(card);
  img.title = cardLabel(card);
  img.classList.add("reveal");
  updateTotals();
}

// Crea un nuovo mazzo mescolato tramite la Deck of Cards API.
async function loadDeck() {
  busy = true;
  statusEl.textContent = "Mescolando il mazzo...";
  btnRestart.style.display = "none";
  updateUI();
  try {
    // La richiesta richiede un unico mazzo mescolato.
    const res = await fetch(`${API}/new/shuffle/?deck_count=1`);
    if (!res.ok) throw new Error("Errore di rete");
    const data = await res.json();
    // Memorizza l'identificatore necessario a tutte le richieste successive.
    deckId = data.deck_id;
    remaining = data.remaining;
    // Precarica il retro per evitare ritardi durante la distribuzione.
    preload(BACK_IMG);
    statusEl.textContent = credits >= MIN_BET
      ? "Scegli la puntata e distribuisci le carte."
      : "Crediti esauriti.";
  } catch (err) {
    console.error("Errore:", err);
    statusEl.textContent = "Impossibile caricare il mazzo. Controlla la connessione e riprova.";
    btnRestart.textContent = "Riprova";
    btnRestart.style.display = "inline-block";
  }
  busy = false;
  clampBet();
  updateUI();
}

async function reshuffle() {
  // Il gioco rimescola lo stesso mazzo quando le carte rimaste scendono sotto la soglia.
  const res = await fetch(`${API}/${deckId}/shuffle/`);
  if (!res.ok) throw new Error("Errore di rete");
  const data = await res.json();
  // Dopo il rimescolamento il mazzo torna a contenere tutte le carte disponibili.
  remaining = data.remaining;
}

async function draw(count) {
  // La risposta contiene sia le carte pescate sia il numero aggiornato di carte rimaste.
  const res = await fetch(`${API}/${deckId}/draw/?count=${count}`);
  if (!res.ok) throw new Error("Errore di rete");
  const data = await res.json();
  // Verifica sia il successo dell'API sia la quantità realmente ricevuta.
  if (!data.success || data.cards.length < count) throw new Error("Carte insufficienti");
  remaining = data.remaining;
  // Attende il caricamento delle immagini prima di restituire le nuove carte.
  await Promise.all(data.cards.map((c) => preload(c.image)));
  return data.cards;
}

async function deal() {
  // Blocca distribuzioni duplicate o azioni senza crediti o mazzo valido.
  if (busy || phase === "player" || phase === "dealer" || credits < bet) return;
  busy = true;
  // Sottraiamo la puntata all'inizio della mano e la restituiamo automaticamente se la pesca fallisce.
  handBet = bet;
  credits -= handBet;
  saveCredits();
  // Prepara una tabella vuota prima di ricevere le carte dal server.
  clearTable();
  showPlaceholders();
  statusEl.textContent = "Distribuendo le carte...";
  updateUI();

  try {
    // Rimescola preventivamente se rimangono poche carte.
    if (remaining < RESHUFFLE_AT) {
      statusEl.textContent = "Mazzo quasi finito: mescolo di nuovo...";
      await reshuffle();
    }
    // Richiede quattro carte: due per il giocatore e due per il banco.
    const cards = await draw(4);

    // Rimuove i segnaposto e attiva il turno del giocatore.
    dealerHandEl.innerHTML = "";
    playerHandEl.innerHTML = "";
    phase = "player";
    holeHidden = true;
    updateUI();

    // Distribuzione alternata: giocatore, banco, giocatore, banco (coperta)
    const order = [
      [player, playerHandEl, false],
      [dealer, dealerHandEl, false],
      [player, playerHandEl, false],
      [dealer, dealerHandEl, true]
    ];
    for (let i = 0; i < order.length; i++) {
      const [hand, el, faceDown] = order[i];
      hand.push(cards[i]);
      addCard(el, cards[i], faceDown);
      updateUI();
      await sleep(DEAL_MS);
    }

    if (isBlackjack(player) || isBlackjack(dealer)) {
      settle();
    } else {
      statusEl.textContent = "Carta o stai?";
    }
  } catch (err) {
    console.error("Errore:", err);
    // Restituisce integralmente la puntata perché la mano non è stata completata.
    credits += handBet;
    saveCredits();
    clearTable();
    showPlaceholders();
    phase = "bet";
    statusEl.textContent = "Errore durante la distribuzione. Puntata restituita, riprova.";
  }

  busy = false;
  updateUI();
}

async function hit() {
  // "Carta" è disponibile solo nel turno del giocatore e fuori dallo stato di blocco.
  if (busy || phase !== "player" || standLocked) return;
  busy = true;
  updateUI();

  let total = 0;
  try {
    // Pesca una sola carta e la aggiunge alla mano del giocatore.
    const [card] = await draw(1);
    player.push(card);
    addCard(playerHandEl, card);
    total = handValue(player).total;
    statusEl.textContent = total < 21 ? "Carta o stai?" : "";
  } catch (err) {
    console.error("Errore:", err);
    statusEl.textContent = "Errore durante la pesca. Riprova.";
  }

  busy = false;
  updateUI();

  if (total > 21) settle();
  else if (total === 21) stand();
}

async function doubleDown() {
  // Il raddoppio è consentito esclusivamente con due carte e crediti sufficienti.
  if (busy || phase !== "player" || standLocked || player.length !== 2 || credits < handBet) return;
  busy = true;
  // Sposta la stessa quantità della puntata iniziale dagli altri crediti alla mano.
  const extra = handBet;
  credits -= extra;
  handBet += extra;
  saveCredits();
  updateUI();

  try {
    // Dopo il raddoppio il giocatore riceve una sola carta e passa automaticamente al banco.
    const [card] = await draw(1);
    player.push(card);
    addCard(playerHandEl, card);
  } catch (err) {
    console.error("Errore:", err);
    // In caso di errore annulla sia il prelievo sia l'aumento della puntata.
    credits += extra;
    handBet -= extra;
    saveCredits();
    statusEl.textContent = "Errore durante la pesca. Raddoppio annullato, riprova.";
    busy = false;
    updateUI();
    return;
  }

  busy = false;
  updateUI();

  if (handValue(player).total > 21) settle();
  else stand();
}

async function stand() {
  // Impedisce di avviare più volte il turno del banco.
  if (busy || phase !== "player") return;
  busy = true;
  phase = "dealer";
  statusEl.textContent = "Tocca al banco...";
  updateUI();

  try {
    await sleep(DEAL_MS);
    // La carta coperta viene mostrata prima delle possibili pescate del banco.
    revealHole();
    await sleep(DEALER_MS);
    // Il banco pesca fino a raggiungere almeno 17 punti.
    while (handValue(dealer).total < DEALER_STANDS_ON) {
      const [card] = await draw(1);
      dealer.push(card);
      addCard(dealerHandEl, card);
      updateUI();
      await sleep(DEALER_MS);
    }
    busy = false;
    settle();
  } catch (err) {
    console.error("Errore:", err);
    // Mantiene aperto il turno del giocatore in modo che "Stai" possa riprovare.
    phase = "player";
    standLocked = true;
    statusEl.textContent = "Errore durante la pesca del banco. Premi Stai per riprovare.";
    busy = false;
    updateUI();
  }
}

function settle() {
  // Questa funzione conclude definitivamente la mano e calcola il risultato.
  revealHole();
  phase = "over";
  standLocked = false;

  const p = handValue(player).total;
  const d = handValue(dealer).total;
  const playerBJ = isBlackjack(player);
  const dealerBJ = isBlackjack(dealer);

  let payout = 0;
  let result; // "win" | "lose" | "push"

  // L'ordine dei controlli determina priorità di sballo, Black Jack e pareggio.
  if (p > 21) {
    result = "lose";
    statusEl.textContent = `💥 Hai sballato con ${p}! Hai perso ${handBet} crediti.`;
  } else if (playerBJ && dealerBJ) {
    result = "push";
    payout = handBet;
    statusEl.textContent = "🤝 Black Jack per entrambi: pareggio, puntata restituita.";
  } else if (playerBJ) {
    result = "win";
    payout = handBet + Math.floor(handBet * 1.5);
    statusEl.textContent = `🃏 Black Jack! Hai vinto ${payout - handBet} crediti.`;
  } else if (dealerBJ) {
    result = "lose";
    statusEl.textContent = `❌ Il banco ha Black Jack. Hai perso ${handBet} crediti.`;
  } else if (d > 21) {
    result = "win";
    payout = handBet * 2;
    statusEl.textContent = `✨ Il banco sballa con ${d}! Hai vinto ${handBet} crediti.`;
  } else if (p > d) {
    result = "win";
    payout = handBet * 2;
    statusEl.textContent = `✨ ${p} contro ${d}: hai vinto ${handBet} crediti!`;
  } else if (p === d) {
    result = "push";
    payout = handBet;
    statusEl.textContent = `🤝 Pareggio a ${p}: puntata restituita.`;
  } else {
    result = "lose";
    statusEl.textContent = `❌ ${p} contro ${d}: vince il banco. Hai perso ${handBet} crediti.`;
  }

  // Aggiunge solo il premio netto della mano, se previsto.
  credits += payout;
  saveCredits();

  if (result === "win") {
    // Una vittoria incrementa la serie e può aggiornare il record persistente.
    streak++;
    if (streak > bestStreak) {
      bestStreak = streak;
      localStorage.setItem("black_jack_best_streak", bestStreak);
    }
    playerAreaEl.classList.add("win");
    dealerAreaEl.classList.add("lose");
    pop(creditsEl);
  } else if (result === "lose") {
    // Una sconfitta azzera la serie di vittorie consecutive.
    streak = 0;
    playerAreaEl.classList.add("lose");
    dealerAreaEl.classList.add("win");
  }

  if (credits < MIN_BET) statusEl.textContent += " Crediti esauriti!";

  clampBet();
  updateUI();
}

async function restart() {
  if (busy) return;
  // Se il mazzo non è stato mai caricato, "Ricomincia" prova prima il caricamento.
  if (deckId === null) {
    await loadDeck();
    return;
  }
  credits = START_CREDITS;
  streak = 0;
  saveCredits();
  clearTable();
  showPlaceholders();
  phase = "bet";
  clampBet();
  statusEl.textContent = "Si ricomincia con 100 crediti. Scegli la puntata e distribuisci le carte.";
  updateUI();
}

chips.forEach((chip) =>
  chip.addEventListener("click", () => {
    // Le fiche cambiano puntata solo fuori dai turni attivi.
    if (busy || phase === "player" || phase === "dealer") return;
    bet = parseInt(chip.dataset.bet, 10);
    updateUI();
  })
);

btnDeal.addEventListener("click", deal);
btnHit.addEventListener("click", hit);
btnStand.addEventListener("click", stand);
btnDouble.addEventListener("click", doubleDown);
btnRestart.addEventListener("click", restart);

clampBet();
loadDeck();
