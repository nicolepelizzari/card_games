
    const bestRedBlackEl = document.getElementById("best-red-black");
    const bestHighLowEl = document.getElementById("high_low_best_score");
    const resetBtn = document.getElementById("reset-records");

    function loadRecords() {
      bestRedBlackEl.textContent = localStorage.getItem("red_or_black_best") || "0";
      bestHighLowEl.textContent = localStorage.getItem("high_low_best_score") || "0";
    }

    resetBtn.addEventListener("click", () => {
      localStorage.removeItem("red_or_black_best");
      localStorage.removeItem("high_low_best");
      loadRecords();
    });

    loadRecords();
