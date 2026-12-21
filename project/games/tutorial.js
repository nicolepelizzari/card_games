// Tutorial "Come si gioca" condiviso da High-Low, Black Jack e Crazy Eight.
// I passi stanno nell'HTML di ogni gioco, dentro <dialog id="tutorial">:
// ogni <section class="tut-step"> è un passo.
// L'attributo data-seen-key del dialog è la chiave di localStorage che ricorda
// se il tutorial è già stato aperto (finché non lo è, il pulsante "i" pulsa).
(() => {
  const tutorialEl = document.getElementById("tutorial");
  const btnInfo = document.getElementById("btn-info");
  if (!tutorialEl || !btnInfo) return;

  const steps = [...tutorialEl.querySelectorAll(".tut-step")];
  const dotsEl = document.getElementById("tut-dots");
  const progressEl = document.getElementById("tut-progress");
  const btnPrev = document.getElementById("tut-prev");
  const btnNext = document.getElementById("tut-next");
  const btnPlay = document.getElementById("tut-play");
  const btnClose = document.getElementById("tut-close");
  const seenKey = tutorialEl.dataset.seenKey;
  let stepIndex = 0;

  steps.forEach((_, i) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "tut-dot";
    dot.setAttribute("aria-label", `Vai al passo ${i + 1}`);
    dot.addEventListener("click", () => showStep(i));
    dotsEl.appendChild(dot);
  });

  function showStep(i) {
    stepIndex = Math.max(0, Math.min(i, steps.length - 1));
    const last = stepIndex === steps.length - 1;
    steps.forEach((s, k) => (s.hidden = k !== stepIndex));
    dotsEl.querySelectorAll(".tut-dot").forEach((d, k) => d.classList.toggle("active", k === stepIndex));
    progressEl.textContent = `Passo ${stepIndex + 1} di ${steps.length}`;
    btnPrev.disabled = stepIndex === 0;
    btnNext.hidden = last;
    btnPlay.hidden = !last;
  }

  function openTutorial() {
    if (!tutorialEl.open) tutorialEl.showModal();
    showStep(0);
    if (seenKey) localStorage.setItem(seenKey, "1");
    btnInfo.classList.remove("attention");
  }

  btnInfo.addEventListener("click", openTutorial);
  btnClose.addEventListener("click", () => tutorialEl.close());
  btnPlay.addEventListener("click", () => tutorialEl.close());
  btnPrev.addEventListener("click", () => showStep(stepIndex - 1));
  btnNext.addEventListener("click", () => showStep(stepIndex + 1));

  // Clic sullo sfondo scuro fuori dal riquadro: chiude
  tutorialEl.addEventListener("click", (e) => {
    if (e.target === tutorialEl) tutorialEl.close();
  });

  tutorialEl.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") showStep(stepIndex + 1);
    if (e.key === "ArrowLeft") showStep(stepIndex - 1);
  });

  if (seenKey && !localStorage.getItem(seenKey)) btnInfo.classList.add("attention");
})();
