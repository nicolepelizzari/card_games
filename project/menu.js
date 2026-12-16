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

  // Se la pagina è dentro una sottocartella (es. /statistiche/statistiche.html),
  // adatta i link relativi con "../" se non iniziano già con "../" o "/" o "http".
  const parts = window.location.pathname.split("/").filter(Boolean);
  const isInSubfolder = parts.length > 1;
  const currentFile = parts[parts.length - 1] || "index.html";

  drawer.querySelectorAll("a[href]").forEach((link) => {
    const rawHref = link.getAttribute("href");
    if (
      isInSubfolder &&
      !rawHref.startsWith("../") &&
      !rawHref.startsWith("/") &&
      !rawHref.startsWith("http")
    ) {
      link.setAttribute("href", `../${rawHref}`);
    }

    const targetFile = link.getAttribute("href").split("/").pop();
    if (targetFile === currentFile) {
      link.classList.add("is-current");
      link.setAttribute("aria-current", "page");
    }
  });
});