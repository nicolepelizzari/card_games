document.addEventListener("DOMContentLoaded", () => {
  const KEYS = {
    showRecords: "deck_show_records",
    confirmReset: "deck_confirm_reset",
    sort: "deck_card_sort"
  };

  const showRecords = document.getElementById("opt-show-records");
  const confirmReset = document.getElementById("opt-confirm-reset");
  const sortSelect = document.getElementById("opt-sort");
  const resetBtn = document.getElementById("opt-reset");

  const load = () => {
    const rawShow = localStorage.getItem(KEYS.showRecords);
    if (showRecords) showRecords.checked = rawShow === null ? true : rawShow === "true";

    const rawConfirm = localStorage.getItem(KEYS.confirmReset);
    if (confirmReset) confirmReset.checked = rawConfirm === null ? true : rawConfirm === "true";

    if (sortSelect) sortSelect.value = localStorage.getItem(KEYS.sort) || "default";
  };

  showRecords?.addEventListener("change", () => {
    localStorage.setItem(KEYS.showRecords, String(showRecords.checked));
  });

  confirmReset?.addEventListener("change", () => {
    localStorage.setItem(KEYS.confirmReset, String(confirmReset.checked));
  });

  sortSelect?.addEventListener("change", () => {
    localStorage.setItem(KEYS.sort, sortSelect.value);
  });

  resetBtn?.addEventListener("click", () => {
    Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
    load();
  });

  load();
});