
const API = "https://deckofcardsapi.com/api/deck";
const START_CREDITS = 100;
const MIN_BET = 5;
const HISTORY_SIZE = 8;     
const FLIP_MS = 700;        

const MULTIPLIERS = { color: 1.95, suit: 3.9 };

const SUIT_COLOR = { HEARTS: "RED", DIAMONDS: "RED", CLUBS: "BLACK", SPADES: "BLACK" };

const NAMES = {
  RED: "Rosso", BLACK: "Nero",
  HEARTS: "Cuori ♥", DIAMONDS: "Quadri ♦", CLUBS: "Fiori ♣", SPADES: "Picche ♠"
};

let deckId = null;
let remaining = 52;
let credits = parseInt(localStorage.getItem("red_black_credits"), 10);
if (isNaN(credits) || credits < 0) credits = START_CREDITS;
let bestCredits = parseInt(localStorage.getItem("red_black_best_credits"), 10) || START_CREDITS;
let bestMultiplier = parseFloat(localStorage.getItem("red_black_best_multiplier")) || 1;

let bet = 10;               
let multiplier = 1;         
let inSeries = false;       
let busy = false;           
let history = [];           
let isFlipped = false;      

const $ = (id) => document.getElementById(id);
const deckRemainingEl = $("deck-remaining");
const statusEl = $("status-msg");
const flipperEl = $("flipper");
const sceneEl = document.querySelector(".card-scene");
const cardImgEl = $("card-img");
const historyEl = $("history");
const creditsEl = $("credits");
const betDisplayEl = $("bet-display");
const multiplierEl = $("multiplier");
const potentialEl = $("potential");
const bestCreditsEl = $("best-credits");
const bestMultiplierEl = $("best-multiplier");
const btnCashout = $("btn-cashout");
const btnRestart = $("btn-restart");
const chips = document.querySelectorAll(".chip");
const choiceBtns = document.querySelectorAll("[data-type]");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fmtMult = (m) => m.toFixed(2).replace(".", ",") + "x";
const potential = () => (inSeries ? Math.floor(bet * multiplier) : 0);

function pop(el) {
  el.classList.remove("pop");
  void el.offsetWidth;           
  el.classList.add("pop");
}

function preload(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = resolve;
    img.src = src;
  });
}

function saveCredits() {
  localStorage.setItem("red_black_credits", credits);
  if (credits > bestCredits) {
    bestCredits = credits;
    localStorage.setItem("red_black_best_credits", bestCredits);
  }
}

function renderHistory() {
  if (history.length === 0) {
    historyEl.innerHTML = '<span class="history-empty">Nessuna carta ancora</span>';
    return;
  }
  historyEl.innerHTML = history
    .map((c) => `<img src="${c.image}" alt="${c.value} di ${c.suit}" title="${c.value} - ${NAMES[c.suit]}" />`)
    .join("");
}

function updateUI() {
  creditsEl.textContent = credits;
  betDisplayEl.textContent = bet;
  multiplierEl.textContent = fmtMult(multiplier);
  potentialEl.textContent = potential();
  bestCreditsEl.textContent = bestCredits;
  bestMultiplierEl.textContent = fmtMult(bestMultiplier);
  deckRemainingEl.textContent = `Carte nel mazzo: ${remaining}`;

  const gameOver = !inSeries && credits < MIN_BET;
  const canPlay = !busy && !gameOver && deckId !== null;

  chips.forEach((chip) => {
    const value = parseInt(chip.dataset.bet, 10);
    chip.classList.toggle("selected", value === bet);
    chip.disabled = busy || inSeries || value > credits;
  });

  choiceBtns.forEach((btn) => (btn.disabled = !canPlay));
  btnCashout.disabled = !(canPlay && inSeries);
  btnCashout.textContent = inSeries ? `Incassa ${potential()}` : "Incassa";

  btnRestart.style.display = gameOver ? "inline-block" : "none";
}

function clampBet() {
  const allowed = [...chips].map((c) => parseInt(c.dataset.bet, 10)).filter((v) => v <= credits);
  if (allowed.length && !allowed.includes(bet)) bet = Math.max(...allowed);
}

async function loadDeck() {
  busy = true;
  statusEl.textContent = "Mescolando il mazzo...";
  updateUI();
  try {
    const res = await fetch(`${API}/new/shuffle/?deck_count=1`);
    if (!res.ok) throw new Error("Errore di rete");
    const data = await res.json();
    deckId = data.deck_id;
    remaining = data.remaining;
    history = [];
    renderHistory();
    statusEl.textContent = credits >= MIN_BET
      ? "Scegli un colore o un seme per girare la carta."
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
  const res = await fetch(`${API}/${deckId}/shuffle/`);
  if (!res.ok) throw new Error("Errore di rete");
  const data = await res.json();
  remaining = data.remaining;
  history = [];
  renderHistory();
}

async function drawCard() {
  if (remaining === 0) {
    statusEl.textContent = "Mazzo finito: mescolo di nuovo...";
    await reshuffle();
  }
  const res = await fetch(`${API}/${deckId}/draw/?count=1`);
  if (!res.ok) throw new Error("Errore di rete");
  const data = await res.json();
  if (!data.success || data.cards.length === 0) throw new Error("Nessuna carta");
  remaining = data.remaining;
  return data.cards[0];
}

async function coverCard() {
  if (!isFlipped) return;
  flipperEl.classList.remove("flipped");
  sceneEl.classList.remove("win", "lose");
  isFlipped = false;
  await sleep(FLIP_MS);
}

async function revealCard(card) {
  await preload(card.image);
  cardImgEl.src = card.image;
  cardImgEl.alt = `${card.value} di ${card.suit}`;
  flipperEl.classList.add("flipped");
  isFlipped = true;
  await sleep(FLIP_MS);
}

/**
 * @param {"color"|"suit"} type  tipo di previsione
 * @param {string} value         RED|BLACK oppure HEARTS|DIAMONDS|CLUBS|SPADES
 */
async function makeGuess(type, value) {
  if (busy) return;
  busy = true;

  const startedNow = !inSeries;
  if (startedNow) {
    credits -= bet;
    inSeries = true;
    multiplier = 1;
    saveCredits();
  }
  updateUI();
  statusEl.textContent = "Pescando la carta...";

  try {
    await coverCard();                   
    const card = await drawCard();
    await revealCard(card);

    const won = type === "color" ? SUIT_COLOR[card.suit] === value : card.suit === value;
    history.push(card);
    if (history.length > HISTORY_SIZE) history.shift();
    renderHistory();

    const label = `${card.value} di ${NAMES[card.suit]}`;

    if (won) {
      multiplier = Math.round(multiplier * MULTIPLIERS[type] * 100) / 100;
      sceneEl.classList.add("win");
      if (multiplier > bestMultiplier) {
        bestMultiplier = multiplier;
        localStorage.setItem("red_black_best_multiplier", bestMultiplier);
      }
      statusEl.textContent = `✨ Esatto! Era ${label}. Incassa ${potential()} o continua a rischiare.`;
      pop(multiplierEl);
      pop(potentialEl);
    } else {
      const lost = startedNow ? bet : potential();
      sceneEl.classList.add("lose");
      statusEl.textContent = `❌ Sbagliato! Era ${label}. Hai perso ${lost} crediti.`;
      inSeries = false;
      multiplier = 1;
      saveCredits();
      clampBet();
      if (credits < MIN_BET) {
        statusEl.textContent += " Crediti esauriti!";
        btnRestart.textContent = "Ricomincia";
      }
    }
  } catch (err) {
    console.error("Errore:", err);
    statusEl.textContent = "Errore durante la pesca. Riprova.";
    if (startedNow) {
      credits += bet;
      inSeries = false;
      saveCredits();
    }
  }

  busy = false;
  updateUI();
}

function cashOut() {
  if (busy || !inSeries) return;
  const win = potential();
  credits += win;
  saveCredits();
  statusEl.textContent = `💰 Hai incassato ${win} crediti (${fmtMult(multiplier)}). Nuova serie!`;
  inSeries = false;
  multiplier = 1;
  clampBet();
  updateUI();
  pop(creditsEl);
}

async function restart() {
  if (credits < MIN_BET) credits = START_CREDITS;
  saveCredits();
  inSeries = false;
  multiplier = 1;
  await coverCard();
  await loadDeck();
}

choiceBtns.forEach((btn) =>
  btn.addEventListener("click", () => makeGuess(btn.dataset.type, btn.dataset.value))
);

chips.forEach((chip) =>
  chip.addEventListener("click", () => {
    if (busy || inSeries) return;
    bet = parseInt(chip.dataset.bet, 10);
    updateUI();
  })
);

btnCashout.addEventListener("click", cashOut);
btnRestart.addEventListener("click", restart);

clampBet();
loadDeck();
