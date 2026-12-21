const API = "https://deckofcardsapi.com/api/deck";
const BACK_IMG = "https://deckofcardsapi.com/static/img/back.png";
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
let credits = parseInt(localStorage.getItem("black_jack_credits"), 10);
if (isNaN(credits) || credits < 0) credits = START_CREDITS;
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cardLabel = (c) => `${VALUE_NAMES[c.value] || c.value} di ${SUIT_NAMES[c.suit]}`;
const isBlackjack = (hand) => hand.length === 2 && handValue(hand).total === 21;

function handValue(hand) {
  let total = 0;
  let aces = 0;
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

function preload(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = resolve;
    img.src = src;
  });
}

function pop(el) {
  el.classList.remove("pop");
  void el.offsetWidth;
  el.classList.add("pop");
}

function saveCredits() {
  localStorage.setItem("black_jack_credits", credits);
  if (credits > bestCredits) {
    bestCredits = credits;
    localStorage.setItem("black_jack_best_credits", bestCredits);
  }
}

function clampBet() {
  const allowed = [...chips].map((c) => parseInt(c.dataset.bet, 10)).filter((v) => v <= credits);
  if (allowed.length && !allowed.includes(bet)) bet = Math.max(...allowed);
}

function updateTotals() {
  playerTotalEl.textContent = player.length ? handValue(player).total : "--";
  if (dealer.length === 0) {
    dealerTotalEl.textContent = "--";
  } else if (holeHidden) {
    const shown = handValue([dealer[0]]).total;
    dealerTotalEl.textContent = dealer.length > 1 ? `${shown} + ?` : shown;
  } else {
    dealerTotalEl.textContent = handValue(dealer).total;
  }
}

function updateUI() {
  const inHand = phase === "player" || phase === "dealer";
  const gameOver = !inHand && credits < MIN_BET;

  creditsEl.textContent = credits;
  betDisplayEl.textContent = inHand ? handBet : bet;
  streakEl.textContent = streak;
  bestCreditsEl.textContent = bestCredits;
  bestStreakEl.textContent = bestStreak;
  deckRemainingEl.textContent = `Carte nel mazzo: ${remaining}`;
  updateTotals();

  betControlsEl.hidden = inHand;
  actionBtnsEl.hidden = !inHand;

  chips.forEach((chip) => {
    const value = parseInt(chip.dataset.bet, 10);
    chip.classList.toggle("selected", value === bet);
    chip.disabled = busy || inHand || value > credits;
  });

  btnDeal.disabled = busy || inHand || gameOver || deckId === null || bet > credits;
  btnDeal.textContent = phase === "over" ? "Nuova mano" : "Distribuisci";

  const canAct = !busy && phase === "player";
  btnHit.disabled = !canAct || standLocked;
  btnStand.disabled = !canAct;
  btnDouble.disabled = !canAct || standLocked || player.length !== 2 || credits < handBet;

  if (deckId !== null) {
    btnRestart.textContent = "Ricomincia";
    btnRestart.style.display = gameOver ? "inline-block" : "none";
  }
}

function addCard(handEl, card, faceDown = false) {
  const img = document.createElement("img");
  img.className = "card";
  img.src = faceDown ? BACK_IMG : card.image;
  img.alt = faceDown ? "Carta coperta" : cardLabel(card);
  if (!faceDown) img.title = cardLabel(card);
  handEl.appendChild(img);
  return img;
}

function clearTable() {
  player = [];
  dealer = [];
  holeHidden = false;
  dealerHandEl.innerHTML = "";
  playerHandEl.innerHTML = "";
  dealerAreaEl.classList.remove("win", "lose");
  playerAreaEl.classList.remove("win", "lose");
}

function showPlaceholders() {
  const html = '<div class="card-placeholder"></div><div class="card-placeholder"></div>';
  dealerHandEl.innerHTML = html;
  playerHandEl.innerHTML = html;
}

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

async function loadDeck() {
  busy = true;
  statusEl.textContent = "Mescolando il mazzo...";
  btnRestart.style.display = "none";
  updateUI();
  try {
    const res = await fetch(`${API}/new/shuffle/?deck_count=1`);
    if (!res.ok) throw new Error("Errore di rete");
    const data = await res.json();
    deckId = data.deck_id;
    remaining = data.remaining;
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
  remaining = data.remaining;
}

async function draw(count) {
  // La risposta contiene sia le carte pescate sia il numero aggiornato di carte rimaste.
  const res = await fetch(`${API}/${deckId}/draw/?count=${count}`);
  if (!res.ok) throw new Error("Errore di rete");
  const data = await res.json();
  if (!data.success || data.cards.length < count) throw new Error("Carte insufficienti");
  remaining = data.remaining;
  await Promise.all(data.cards.map((c) => preload(c.image)));
  return data.cards;
}

async function deal() {
  if (busy || phase === "player" || phase === "dealer" || credits < bet) return;
  busy = true;
  // Sottraiamo la puntata all'inizio della mano e la restituiamo automaticamente se la pesca fallisce.
  handBet = bet;
  credits -= handBet;
  saveCredits();
  clearTable();
  showPlaceholders();
  statusEl.textContent = "Distribuendo le carte...";
  updateUI();

  try {
    if (remaining < RESHUFFLE_AT) {
      statusEl.textContent = "Mazzo quasi finito: mescolo di nuovo...";
      await reshuffle();
    }
    const cards = await draw(4);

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
  if (busy || phase !== "player" || standLocked) return;
  busy = true;
  updateUI();

  let total = 0;
  try {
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
  if (busy || phase !== "player" || standLocked || player.length !== 2 || credits < handBet) return;
  busy = true;
  const extra = handBet;
  credits -= extra;
  handBet += extra;
  saveCredits();
  updateUI();

  try {
    const [card] = await draw(1);
    player.push(card);
    addCard(playerHandEl, card);
  } catch (err) {
    console.error("Errore:", err);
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
  if (busy || phase !== "player") return;
  busy = true;
  phase = "dealer";
  statusEl.textContent = "Tocca al banco...";
  updateUI();

  try {
    await sleep(DEAL_MS);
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
    phase = "player";
    standLocked = true;
    statusEl.textContent = "Errore durante la pesca del banco. Premi Stai per riprovare.";
    busy = false;
    updateUI();
  }
}

function settle() {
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

  credits += payout;
  saveCredits();

  if (result === "win") {
    streak++;
    if (streak > bestStreak) {
      bestStreak = streak;
      localStorage.setItem("black_jack_best_streak", bestStreak);
    }
    playerAreaEl.classList.add("win");
    dealerAreaEl.classList.add("lose");
    pop(creditsEl);
  } else if (result === "lose") {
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
