
    const bestRedBlackEl = document.getElementById("best-red-black");
    const bestHighLowEl = document.getElementById("high_low_best_score");
    const bestBlackJackEl = document.getElementById("best-black-jack");
    const resetBtn = document.getElementById("reset-records");

    function loadRecords() {
      bestRedBlackEl.textContent = localStorage.getItem("red_black_best_credits") || "0";
      bestHighLowEl.textContent = localStorage.getItem("high_low_best_score") || "0";
      bestBlackJackEl.textContent = localStorage.getItem("black_jack_best_credits") || "0";
    }

    resetBtn.addEventListener("click", () => {
      localStorage.removeItem("red_black_best_credits");
      localStorage.removeItem("red_black_best_multiplier");
      localStorage.removeItem("high_low_best_score");
      localStorage.removeItem("high_low_best_streak");
      localStorage.removeItem("black_jack_best_credits");
      localStorage.removeItem("black_jack_best_streak");
      loadRecords();
    });

    loadRecords();

