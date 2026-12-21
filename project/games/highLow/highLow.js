// Valori delle carte in ordine crescente: l'Asso vale 14 e i semi vengono ignorati.
const CARD_VALUES = {
  "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, "10": 10,
  "JACK": 11, "QUEEN": 12, "KING": 13, "ACE": 14
};

let deckId = null;
let currentCard = null;
let streak = 0;
let game_best_streak = 0;
let score = 0;
let bestStreak = parseInt(localStorage.getItem("high_low_best_streak"), 10) || 0;
let bestScore = parseInt(localStorage.getItem("high_low_best_score"), 10) || 0;
let scoreTimeout = null;

// Riferimenti agli elementi della pagina utilizzati per mostrare carta, punteggi e controlli.
const cardSlotEl = document.getElementById("card-slot");
const statusMsgEl = document.getElementById("status-msg");
const deckRemainingEl = document.getElementById("deck-remaining");
const currentStreakEl = document.getElementById("current-streak");
const currentScoreEl = document.getElementById("current-score");
const bestStreakEl = document.getElementById("best-streak");
const bestScoreEl = document.getElementById("best-score");
const incrementScoreEl = document.getElementById("increment-score");
const btnHigh = document.getElementById("btn-high");
const btnLow = document.getElementById("btn-low");
const btnRestart = document.getElementById("btn-restart");

bestStreakEl.textContent = bestStreak;
bestScoreEl.textContent = bestScore;
incrementScoreEl.style.display = "none";

function showScoreIncrement(points) {
  incrementScoreEl.textContent = `+${points}`;
  incrementScoreEl.style.display = "inline-block";

  clearTimeout(scoreTimeout);
  scoreTimeout = setTimeout(() => {
    incrementScoreEl.style.display = "none";
  }, 1500);
}

function updateBestRecords() {
  // Le due serie di record vengono salvate separatamente nel browser.
  if (streak > bestStreak) {
    bestStreak = streak;
    localStorage.setItem("high_low_best_streak", bestStreak);
    bestStreakEl.textContent = bestStreak;
  }

  if (streak > game_best_streak) {
    game_best_streak = streak;
  }

  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem("high_low_best_score", bestScore);
    bestScoreEl.textContent = bestScore;
  }
}

async function initGame() {
  // Una nuova partita usa un mazzo da 52 carte e pesca subito la carta iniziale.
  setLoadingState(true);
  statusMsgEl.textContent = "Mescolando il mazzo...";
  incrementScoreEl.style.display = "none";
  clearTimeout(scoreTimeout);

  streak = 0;
  score = 0;
  currentStreakEl.textContent = streak;
  currentScoreEl.textContent = score;

  try {
    const response = await fetch("https://deckofcardsapi.com/api/deck/new/draw/?count=1");
    if (!response.ok) throw new Error("Errore di rete");
    const data = await response.json();

    deckId = data.deck_id;
    currentCard = data.cards[0];

    renderCard(currentCard);
    updateDeckRemaining(data.remaining);
    statusMsgEl.textContent = "La carta successiva sarà più alta o più bassa?";
    setLoadingState(false);
  } catch (error) {
    statusMsgEl.textContent = "Impossibile caricare il mazzo. Riprova.";
    console.error("Errore:", error);
  }
}

async function makeGuess(guess) {
  // Impedisce doppi clic finché la richiesta di pesca e il confronto non sono completati.
  setLoadingState(true);
  statusMsgEl.textContent = "Pescando la carta...";

  try {
    const response = await fetch(`https://deckofcardsapi.com/api/deck/${deckId}/draw/?count=1`);
    if (!response.ok) throw new Error("Errore di rete");
    const data = await response.json();

    if (data.cards.length === 0 ) {
      statusMsgEl.textContent = `Mazzo completato! Punteggio finale: ${score} | Miglior serie: ${game_best_streak}`;
      return;
    }

    const nextCard = data.cards[0];
    const curValue = CARD_VALUES[currentCard.value];
    const nextValue = CARD_VALUES[nextCard.value];

    renderCard(nextCard);
    updateDeckRemaining(data.remaining);

    // Carte dello stesso valore: non vengono assegnati punti e la serie resta invariata.
    if (nextValue === curValue) {
      statusMsgEl.textContent = `Stesso valore (${nextCard.value})! La serie continua.`;
    } else if ((guess === "HIGH" && nextValue > curValue) || (guess === "LOW" && nextValue < curValue)) {
      streak++;
      const gained = streak * 10;
      score += gained;

      currentStreakEl.textContent = streak;
      currentScoreEl.textContent = score;
      showScoreIncrement(gained);
      updateBestRecords();

      statusMsgEl.textContent = "✨ Esatto! Continua così.";
    } else {
      statusMsgEl.textContent = `❌ Sbagliato! Era ${nextCard.value}. Serie azzerata.`;
      streak = 0;
      currentStreakEl.textContent = streak;
    }

    currentCard = nextCard;
    setLoadingState(false);
  } catch (error) {
    statusMsgEl.textContent = "Errore durante la pesca. Riprova.";
    console.error("Errore:", error);
    setLoadingState(false);
  }
}

function renderCard(card) {
  cardSlotEl.innerHTML = `<img src="${card.image}" alt="${card.value} of ${card.suit}" />`;
}

function updateDeckRemaining(count) {
  deckRemainingEl.textContent = `Carte nel mazzo: ${count}`;
}

function setLoadingState(disabled) {
  btnHigh.disabled = disabled;
  btnLow.disabled = disabled;
}

btnHigh.addEventListener("click", () => makeGuess("HIGH"));
btnLow.addEventListener("click", () => makeGuess("LOW"));
btnRestart.addEventListener("click", initGame);

initGame();