document.addEventListener("DOMContentLoaded", () => {
  const toggleBtn = document.getElementById("menu-toggle");
  const closeBtn = document.getElementById("menu-close");
  const drawer = document.getElementById("side-menu");
  const backdrop = document.getElementById("menu-backdrop");

  if (!toggleBtn || !closeBtn || !drawer || !backdrop) return;

  const setOpen = (open) => {
    drawer.classList.toggle("is-open", open);
    toggleBtn.setAttribute("aria-expanded", String(open));
    backdrop.hidden = !open;
  };

  toggleBtn.addEventListener("click", () => {
    setOpen(!drawer.classList.contains("is-open"));
  });

  closeBtn.addEventListener("click", () => setOpen(false));
  backdrop.addEventListener("click", () => setOpen(false));

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && drawer.classList.contains("is-open")) {
      setOpen(false);
    }
  });

  const currentFile = window.location.pathname.split("/").pop() || "index.html";

  drawer.querySelectorAll("a[href]").forEach((link) => {
    const targetFile = link.getAttribute("href").split("/").pop();
    if (targetFile === currentFile) {
      link.classList.add("is-current");
      link.setAttribute("aria-current", "page");
    }
  });
});