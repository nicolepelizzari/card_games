const bestRedBlackEl = document.getElementById("best-red-black");
const bestHighLowEl = document.getElementById("high_low_best_score");
const resetBtn = document.getElementById("reset-records");

const menuToggle = document.getElementById("menu-toggle");
const menuClose = document.getElementById("menu-close");
const sideMenu = document.getElementById("side-menu");
const menuBackdrop = document.getElementById("menu-backdrop");

function loadRecords() {
  bestRedBlackEl.textContent = localStorage.getItem("red_or_black_best") || "0";
  bestHighLowEl.textContent = localStorage.getItem("high_low_best_score") || "0";
}

function setMenuOpen(isOpen) {
  sideMenu.classList.toggle("is-open", isOpen);
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuBackdrop.hidden = !isOpen;
}

resetBtn.addEventListener("click", () => {
  localStorage.removeItem("red_or_black_best");
  localStorage.removeItem("high_low_best");
  localStorage.removeItem("high_low_best_score");
  loadRecords();
});

menuToggle.addEventListener("click", () => setMenuOpen(true));
menuClose.addEventListener("click", () => setMenuOpen(false));
menuBackdrop.addEventListener("click", () => setMenuOpen(false));

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") setMenuOpen(false);
});

loadRecords();