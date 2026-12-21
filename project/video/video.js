document.addEventListener("DOMContentLoaded", () => {
  const container = document.getElementById("videos-list");
  if (!container) return;

  const VIDEOS = [
    {
      title: "Red or Black",
      desc: "Meccanica del turno, moltiplicatore e incasso.",
      url: "https://youtu.be/cn5NquGpAwQ",
      embed: "https://www.youtube.com/embed/cn5NquGpAwQ"
    },
    {
      title: "High-Low",
      desc: "Confronto tra carte e gestione della serie.",
      url: "https://youtu.be/H2x75q1jafU",
      embed: "https://www.youtube.com/embed/H2x75q1jafU"
    },
    {
      title: "Black Jack",
      desc: "Valore delle carte, punteggio 21 e gioco contro il banco.",
      url: "https://youtu.be/eyoh-Ku9TCI",
      embed: "https://www.youtube.com/embed/eyoh-Ku9TCI"
    },
    {
      title: "Crazy eight",
      desc: "Scarto per seme o valore e uso delle carte speciali.",
      url: "https://youtu.be/JMoPIH9tav0",
      embed: "https://www.youtube.com/embed/JMoPIH9tav0"
    }
  ];

  container.innerHTML = "";
  VIDEOS.forEach((v) => {
    const card = document.createElement("article");
    card.className = "video-item";

    const media = v.embed
      ? `<iframe src="${v.embed}" title="Video ${v.title}" loading="lazy" allowfullscreen></iframe>`
      : `<div class="video-box-empty">Inserisci un link embed YouTube in video.js</div>`;

    card.innerHTML = `
      <div>
        <h2>${v.title}</h2>
        <p>${v.desc}</p>
      </div>
      <div class="video-box">${media}</div>
      <div class="video-link-row">
        <span>YouTube</span>
        <a class="cta" href="${v.url}" target="_blank" rel="noopener noreferrer">Apri video →</a>
      </div>
    `;
    container.appendChild(card);
  });
});