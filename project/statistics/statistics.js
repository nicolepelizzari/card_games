const STAT_FIELDS = [
  // Red or Black
  { elId: "rb-best", keys: ["red_or_black_best"] },
  { elId: "rb-wins", keys: ["red_or_black_best_multiplier", "red_or_black_wins"] },
  { elId: "rb-played", keys: ["red_or_black_played"] },

  // High-Low
  { elId: "high_low_best_score", keys: ["high_low_best_score", "high_low_best"] },
  { elId: "high_low_best_streak", keys: ["high_low_best_streak"] },
  { elId: "hl-played", keys: ["high_low_played"] },

  // Black Jack
  { elId: "bj-played", keys: ["black_jack_played"] },
  { elId: "bj-wins", keys: ["black_jack_wins"] },

  // Crazy eight
  { elId: "ce-best", keys: ["crazy_eight_best"] },
  { elId: "ce-played", keys: ["crazy_eight_played"] },
  { elId: "ce-wins", keys: ["crazy_eight_wins"] }
];

function getSavedValue(keys) {
  for (const key of keys) {
    const val = localStorage.getItem(key);
    if (val !== null && val !== "") {
      return val;
    }
  }
  return "0";
}

function renderStatistics() {
  STAT_FIELDS.forEach(({ elId, keys }) => {
    const el = document.getElementById(elId);
    if (el) {
      el.textContent = getSavedValue(keys);
    }
  });
}

function resetStatistics() {
  STAT_FIELDS.forEach(({ keys }) => {
    keys.forEach((key) => localStorage.removeItem(key));
  });
  renderStatistics();
}

document.getElementById("reset-stats")?.addEventListener("click", resetStatistics);

renderStatistics();