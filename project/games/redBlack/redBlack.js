const API = "https://deckofcardsapi.com/api/deck";
const IMG_BASE = "https://deckofcardsapi.com/static/img";
const START_CREDITS = 100;
const MIN_BET = 5;
const HISTORY_SIZE = 8;
const FLIP_MS = 700;
const PRACTICE_PAUSE_MS = 1500;

// La puntata viene moltiplicata in serie: colore 1,95x, seme 3,90x.
const MULTIPLIERS = { color: 1.95, suit: 3.9 };

const SUIT_COLOR = { HEARTS: "RED", DIAMONDS: "RED", CLUBS: "BLACK", SPADES: "BLACK" };

const NAMES = {
  RED: "Rosso", BLACK: "Nero",
  HEARTS: "Cuori ♥", DIAMONDS: "Quadri ♦", CLUBS: "Fiori ♣", SPADES: "Picche ♠"
};

const VALUE_NAMES = { ACE: "Asso", JACK: "Fante", QUEEN: "Regina", KING: "Re" };
const VALUE_CODES = { ACE: "A", "10": "0", JACK: "J", QUEEN: "Q", KING: "K" };
const SUITS = ["HEARTS", "DIAMONDS", "CLUBS", "SPADES"];
const VALUES = ["ACE", "2", "3", "4", "5", "6", "7", "8", "9", "10", "JACK", "QUEEN", "KING"];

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

let practice = false;
let practiceDeck = [];
let snapshot = null;

// Cache dei nodi HTML usati da interfaccia, controlli e tavolo di gioco.
const $ = (id) => document.getElementById(id);
const boardEl = $("board");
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
const btnInfo = $("btn-info");
const btnExitPractice = $("btn-exit-practice");
const practiceBannerEl = $("practice-banner");
const colorGroupEl = $("color-group");
const captionEl = $("caption");
const chips = document.querySelectorAll(".chip");
const choiceBtns = document.querySelectorAll("[data-type]");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fmtNum = (n) => String(n).replace(".", ",");
const fmtMult = (m) => m.toFixed(2).replace(".", ",") + "x";
const potential = () => (inSeries ? Math.floor(bet * multiplier) : 0);
const cardLabel = (c) => `${VALUE_NAMES[c.value] || c.value} di ${NAMES[c.suit]}`;

function pop(el) {
  el.classList.remove("pop");
  void el.offsetWidth;
  el.classList.add("pop");
}

function flash(el) {
  if (!el) return;
  el.classList.remove("clicked");
  void el.offsetWidth;
  el.classList.add("clicked");
  el.addEventListener("animationend", () => el.classList.remove("clicked"), { once: true });
}

function preload(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = resolve;
    img.src = src;
  });
}

function saveCredits() {
  // In modalità prova i crediti restano separati dal punteggio salvato nel browser.
  if (practice) {
    if (credits > bestCredits) bestCredits = credits;
    return;
  }
  localStorage.setItem("red_black_credits", credits);
  if (credits > bestCredits) {
    bestCredits = credits;
    localStorage.setItem("red_black_best_credits", bestCredits);
  }
}

function showCaption(target, html, kind = "", preferSide = false) {
  const board = boardEl.getBoundingClientRect();
  const t = target.getBoundingClientRect();

  captionEl.hidden = false;
  captionEl.className = `caption ${kind}`;
  captionEl.innerHTML = html;
  captionEl.style.left = "0px";
  captionEl.style.top = "0px";

  let side = false;
  if (preferSide) {
    captionEl.classList.add("side");
    if (board.right - t.right >= captionEl.offsetWidth + 24) side = true;
    else captionEl.classList.remove("side");
  }

  const w = captionEl.offsetWidth;
  const h = captionEl.offsetHeight;
  let left, top;

  if (side) {
    left = t.right - board.left + 14;
    top = t.top - board.top + t.height / 2 - h / 2;
    captionEl.style.setProperty("--arrow-y", `${h / 2}px`);
  } else {
    left = t.left + t.width / 2 - board.left - w / 2;
    left = Math.max(8, Math.min(left, board.width - w - 8));
    const below = window.innerHeight - t.bottom >= h + 24;
    top = below ? t.bottom - board.top + 12 : t.top - board.top - h - 12;
    if (!below) captionEl.classList.add("above");
    captionEl.style.setProperty("--arrow-x", `${t.left + t.width / 2 - board.left - left}px`);
  }

  captionEl.style.left = `${left}px`;
  captionEl.style.top = `${top}px`;
  captionEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function hideCaption() {
  captionEl.hidden = true;
}

function renderHistory() {
  if (history.length === 0) {
    historyEl.innerHTML = '<span class="history-empty">Nessuna carta ancora</span>';
    return;
  }
  historyEl.innerHTML = history
    .map((c) => `<img src="${c.image}" alt="${cardLabel(c)}" title="${cardLabel(c)}" />`)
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

function buildPracticeDeck() {
  const deck = [];
  // Genera internamente tutte le 52 carte quando la modalità prova non usa la rete.
  for (const suit of SUITS) {
    for (const value of VALUES) {
      const code = (VALUE_CODES[value] || value) + suit[0];
      deck.push({ value, suit, code, image: `${IMG_BASE}/${code}.png` });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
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
  if (practice) {
    practiceDeck = buildPracticeDeck();
    remaining = practiceDeck.length;
  } else {
    const res = await fetch(`${API}/${deckId}/shuffle/`);
    if (!res.ok) throw new Error("Errore di rete");
    const data = await res.json();
    remaining = data.remaining;
  }
  history = [];
  renderHistory();
}

async function drawCard() {
  // In rete rimescola quando necessario; in prova ricrea e mescola il mazzo locale.
  if (remaining === 0) {
    statusEl.textContent = "Mazzo finito: mescolo di nuovo...";
    await reshuffle();
  }
  if (practice) {
    const card = practiceDeck.pop();
    remaining = practiceDeck.length;
    return card;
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
  cardImgEl.alt = cardLabel(card);
  flipperEl.classList.add("flipped");
  isFlipped = true;
  await sleep(FLIP_MS);
}

async function makeGuess(type, value, sourceBtn) {
  if (busy) return;
  busy = true;

  const startedNow = !inSeries;
  const creditsBefore = credits;
  if (startedNow) {
    // La prima previsione paga subito la puntata; continuare usa la vincita accumulata.
    credits -= bet;
    inSeries = true;
    multiplier = 1;
    saveCredits();
  }
  updateUI();

  if (practice) {
    flash(sourceBtn);
    const factor = fmtNum(MULTIPLIERS[type]);
    const html = startedNow
      ? `Hai scelto <b>${NAMES[value]}</b>. Puntata di <b>${bet}</b> pagata: crediti ${creditsBefore} → ${credits}. Se indovini il moltiplicatore diventa x${factor}.`
      : `Hai scelto <b>${NAMES[value]}</b> e rischi la vincita di <b>${potential()}</b>. Se indovini il moltiplicatore viene moltiplicato per ${factor}.`;
    showCaption(sourceBtn, html);
    await sleep(PRACTICE_PAUSE_MS);
  }

  statusEl.textContent = "Pescando la carta...";

  try {
    await coverCard();
    const card = await drawCard();
    await revealCard(card);

    const won = type === "color" ? SUIT_COLOR[card.suit] === value : card.suit === value;
    history.push(card);
    if (history.length > HISTORY_SIZE) history.shift();
    renderHistory();

    const label = cardLabel(card);

    if (won) {
      multiplier = Math.round(multiplier * MULTIPLIERS[type] * 100) / 100;
      sceneEl.classList.add("win");
      if (multiplier > bestMultiplier) {
        bestMultiplier = multiplier;
        if (!practice) localStorage.setItem("red_black_best_multiplier", bestMultiplier);
      }
      statusEl.textContent = `✨ Esatto! Era ${label}. Incassa ${potential()} o continua a rischiare.`;
      pop(multiplierEl);
      pop(potentialEl);
      if (practice) {
        showCaption(
          sceneEl,
          `<b>Esatto!</b> Era ${label}. Il moltiplicatore sale a <b>${fmtMult(multiplier)}</b> e la vincita potenziale è <b>${potential()}</b>. Ora puoi <b>incassare</b> o continuare.`,
          "win",
          true
        );
      }
    } else {
      const lost = startedNow ? bet : potential();
      sceneEl.classList.add("lose");
      statusEl.textContent = `❌ Sbagliato! Era ${label}. Hai perso ${lost} crediti.`;
      inSeries = false;
      multiplier = 1;
      saveCredits();
      clampBet();
      const broke = credits < MIN_BET;
      if (broke) {
        statusEl.textContent += " Crediti esauriti!";
        btnRestart.textContent = "Ricomincia";
      }
      if (practice) {
        showCaption(
          sceneEl,
          `<b>Sbagliato.</b> Era ${label}, non ${NAMES[value]}. Hai perso <b>${lost}</b> crediti e il moltiplicatore torna a 1,00x.${broke ? " Crediti esauriti: premi Ricomincia." : " Scegli una nuova puntata."}`,
          "lose",
          true
        );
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
  const mult = multiplier;
  credits += win;
  saveCredits();
  statusEl.textContent = `💰 Hai incassato ${win} crediti (${fmtMult(mult)}). Nuova serie!`;
  inSeries = false;
  multiplier = 1;
  clampBet();
  updateUI();
  pop(creditsEl);
  if (practice) {
    flash(btnCashout);
    showCaption(
      btnCashout,
      `Hai incassato <b>${win}</b> crediti (${fmtMult(mult)}): ora ne hai <b>${credits}</b>. La serie è finita, puoi cambiare puntata.`,
      "win"
    );
  }
}

async function restart() {
  if (practice) {
    credits = START_CREDITS;
    inSeries = false;
    multiplier = 1;
    hideCaption();
    busy = true;
    updateUI();
    await coverCard();
    practiceDeck = buildPracticeDeck();
    remaining = practiceDeck.length;
    history = [];
    renderHistory();
    clampBet();
    statusEl.textContent = "Prova ricominciata con 100 crediti.";
    busy = false;
    updateUI();
    showCaption(colorGroupEl, "Crediti riportati a <b>100</b> e mazzo rimescolato. Puoi riprovare.");
    return;
  }
  if (credits < MIN_BET) credits = START_CREDITS;
  saveCredits();
  inSeries = false;
  multiplier = 1;
  await coverCard();
  await loadDeck();
}

async function startPractice() {
  while (busy) await sleep(100);
  busy = true;
  if (!practice) {
    // Conserva stato e record completi per ripristinarli quando si esce dalla modalità prova.
    snapshot = {
      credits, bet, multiplier, inSeries, deckId, remaining,
      history: [...history], bestCredits, bestMultiplier,
      status: statusEl.textContent
    };
  }
  practice = true;
  credits = START_CREDITS;
  bet = 10;
  multiplier = 1;
  inSeries = false;
  history = [];
  deckId = "practice";
  practiceDeck = buildPracticeDeck();
  remaining = practiceDeck.length;
  bestCredits = START_CREDITS;
  bestMultiplier = 1;
  hideCaption();
  updateUI();
  await coverCard();
  renderHistory();
  practiceBannerEl.hidden = false;
  boardEl.classList.add("practice");
  statusEl.textContent = "Modalità prova: scegli un colore o un seme per girare la carta.";
  btnRestart.textContent = "Ricomincia";
  busy = false;
  updateUI();
  boardEl.scrollIntoView({ block: "start", behavior: "smooth" });
  showCaption(
    colorGroupEl,
    "Sei in <b>modalità prova</b>: i crediti non sono veri. Clicca un pulsante e ti spiego cosa succede."
  );
}

async function exitPractice() {
  if (!practice || busy) return;
  busy = true;
  hideCaption();
  const s = snapshot;
  practice = false;
  snapshot = null;
  practiceDeck = [];
  credits = s.credits;
  bet = s.bet;
  multiplier = s.multiplier;
  inSeries = s.inSeries;
  deckId = s.deckId;
  remaining = s.remaining;
  history = s.history;
  bestCredits = s.bestCredits;
  bestMultiplier = s.bestMultiplier;
  practiceBannerEl.hidden = true;
  boardEl.classList.remove("practice");
  updateUI();
  await coverCard();
  renderHistory();
  if (deckId === null) {
    await loadDeck();
    return;
  }
  statusEl.textContent = inSeries
    ? `Serie in corso: incassa ${potential()} o continua.`
    : "Sei tornato al gioco vero. Scegli un colore o un seme.";
  busy = false;
  updateUI();
}

const tutorialEl = $("tutorial");
const tutSteps = [...tutorialEl.querySelectorAll(".tut-step")];
const tutDotsEl = $("tut-dots");
const tutProgressEl = $("tut-progress");
const btnPrev = $("tut-prev");
const btnNext = $("tut-next");
const btnTry = $("tut-try");
const btnTutClose = $("tut-close");
let stepIndex = 0;

tutSteps.forEach((_, i) => {
  const dot = document.createElement("button");
  dot.className = "tut-dot";
  dot.setAttribute("aria-label", `Vai al passo ${i + 1}`);
  dot.addEventListener("click", () => showStep(i));
  tutDotsEl.appendChild(dot);
});

function showStep(i) {
  stepIndex = Math.max(0, Math.min(i, tutSteps.length - 1));
  const last = stepIndex === tutSteps.length - 1;
  tutSteps.forEach((s, k) => (s.hidden = k !== stepIndex));
  tutDotsEl.querySelectorAll(".tut-dot").forEach((d, k) => d.classList.toggle("active", k === stepIndex));
  tutProgressEl.textContent = `Passo ${stepIndex + 1} di ${tutSteps.length}`;
  btnPrev.disabled = stepIndex === 0;
  btnNext.hidden = last;
  btnTry.hidden = !last;
}

function openTutorial() {
  hideCaption();
  if (!tutorialEl.open) tutorialEl.showModal();
  showStep(0);
  localStorage.setItem("red_black_tutorial_seen", "1");
  btnInfo.classList.remove("attention");
}

btnInfo.addEventListener("click", openTutorial);
btnTutClose.addEventListener("click", () => tutorialEl.close());
btnPrev.addEventListener("click", () => showStep(stepIndex - 1));
btnNext.addEventListener("click", () => showStep(stepIndex + 1));
btnTry.addEventListener("click", () => {
  tutorialEl.close();
  startPractice();
});
tutorialEl.addEventListener("click", (e) => {
  if (e.target === tutorialEl) tutorialEl.close();
});
tutorialEl.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") showStep(stepIndex + 1);
  if (e.key === "ArrowLeft") showStep(stepIndex - 1);
});

if (!localStorage.getItem("red_black_tutorial_seen")) btnInfo.classList.add("attention");

choiceBtns.forEach((btn) =>
  btn.addEventListener("click", () => makeGuess(btn.dataset.type, btn.dataset.value, btn))
);

chips.forEach((chip) =>
  chip.addEventListener("click", () => {
    if (busy || inSeries) return;
    bet = parseInt(chip.dataset.bet, 10);
    updateUI();
    if (practice) {
      flash(chip);
      showCaption(chip, `Puntata impostata a <b>${bet}</b>. Verrà pagata alla prima previsione della serie.`);
    }
  })
);

btnCashout.addEventListener("click", cashOut);
btnRestart.addEventListener("click", restart);
btnExitPractice.addEventListener("click", exitPractice);

clampBet();
loadDeck();