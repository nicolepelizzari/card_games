# DeckOfSolitaire

Raccolta di giochi di carte single-player eseguiti interamente lato client (HTML5 + CSS3 + JavaScript vanilla, nessun framework e nessun build step). Le carte e il mazzo sono gestiti tramite la [Deck of Cards API](https://deckofcardsapi.com/); i record e lo stato di gioco sono persistiti nel browser tramite `localStorage`.

Interfaccia in lingua italiana (`<html lang="it">`).

---

## Indice

1. [Stato del progetto](#stato-del-progetto)
2. [Stack tecnologico](#stack-tecnologico)
3. [Struttura del repository](#struttura-del-repository)
4. [Avvio in locale](#avvio-in-locale)
5. [Architettura generale](#architettura-generale)
6. [Home page (menu)](#home-page-menu)
7. [Gioco: Red or Black](#gioco-red-or-black)
8. [Gioco: High-Low](#gioco-high-low)
9. [Giochi non ancora implementati](#giochi-non-ancora-implementati)
10. [Persistenza: chiavi `localStorage`](#persistenza-chiavi-localstorage)
11. [Integrazione con Deck of Cards API](#integrazione-con-deck-of-cards-api)
12. [Design system e CSS](#design-system-e-css)
13. [Accessibilità](#accessibilità)
14. [Problemi noti e miglioramenti proposti](#problemi-noti-e-miglioramenti-proposti)

---

## Stato del progetto

| Modulo      | Stato              | Note                                                      |
|-------------|--------------------|-----------------------------------------------------------|
| Menu        | Implementato       | `index.html`, `style.css`, `home_page.js`                 |
| Red or Black| Implementato       | Include tutorial interattivo e modalità prova             |
| High-Low    | Implementato       | Punteggio basato sulla serie                              |
| Black Jack  | **Placeholder**    | `blackJack.html` e `blackJack.js` sono file vuoti         |
| Klondike    | **Placeholder**    | `klondike.html` e `klondike.js` sono file vuoti           |

Le card di Black Jack e Klondike sono già presenti nel menu e puntano alle rispettive pagine, che al momento non hanno contenuto.

---

## Stack tecnologico

- **HTML5**: markup semantico, elemento `<dialog>` per il tutorial, attributi ARIA (`aria-live`, `aria-label`, `role="status"`).
- **CSS3**: custom properties, CSS Grid/Flexbox, transform 3D (`preserve-3d`, `backface-visibility`) per il flip delle carte, `@keyframes`, media query `max-width` e `prefers-reduced-motion`.
- **JavaScript (ES2017+)**: `async/await`, `fetch`, template literal, destructuring, spread; nessuna dipendenza esterna.
- **Web Storage API**: `localStorage` per record, crediti e flag del tutorial.
- **API esterna**: Deck of Cards API (`https://deckofcardsapi.com`), sia per i dati JSON sia per le immagini delle carte.

---

## Struttura del repository

La struttura è dedotta dai percorsi relativi usati nei file (`./redBlack/redBlack.html`, `../style.css`, `../index.html`, ecc.).

```
/
├── index.html            # Menu principale
├── style.css             # Stili globali e design token (condivisi da tutte le pagine)
├── home_page.js          # Logica del menu (record + reset)
│
├── redBlack/
│   ├── redBlack.html
│   ├── redBlack.css
│   └── redBlack.js
│
├── highLow/
│   ├── highLow.html
│   ├── highLow.css
│   └── highLow.js
│
├── blackJack/            # Placeholder (file vuoti)
│   ├── blackJack.html
│   └── blackJack.js
│
└── klondike/             # Placeholder (file vuoti)
    ├── klondike.html
    └── klondike.js
```

> Le pagine dei singoli giochi caricano `../style.css` e poi il proprio CSS. I link di ritorno al menu usano `../index.html`. Rispettare questa struttura di cartelle è necessario per il corretto funzionamento dei percorsi relativi.

---

## Avvio in locale

Non sono richiesti installazione né build. È sufficiente servire la cartella radice con un qualsiasi server statico:

```bash
# Python 3
python -m http.server 8000

# oppure Node.js
npx serve .
```

Poi aprire `http://localhost:8000/`.

È necessaria una **connessione internet attiva**: mazzo, estrazioni e immagini delle carte sono ottenute dalla Deck of Cards API. Aprire i file direttamente via `file://` funziona in genere, ma l'uso di un server locale è raccomandato per coerenza di comportamento di `localStorage` e dei percorsi.

---

## Architettura generale

- **Multi-page application (MPA)**: ogni gioco è una pagina HTML indipendente con il proprio CSS e JS. Non esiste router né stato condiviso in memoria.
- **Condivisione dati tramite `localStorage`**: il menu legge i record scritti dalle singole pagine di gioco usando le stesse chiavi.
- **Script a livello globale**: i file JS sono caricati con `<script src>` in fondo al `<body>` (nessun modulo ES); lo stato di gioco è mantenuto in variabili `let` a livello di script.
- **Pattern di rendering**: aggiornamento diretto del DOM (`textContent`, `innerHTML`, `classList`). Il rendering dell'interfaccia di Red or Black è centralizzato nella funzione `updateUI()`.

---

## Home page (menu)

**File:** `index.html`, `style.css`, `home_page.js`

Il menu mostra una griglia responsive (`grid-template-columns: repeat(auto-fit, minmax(290px, 1fr))`) di card-link verso i quattro giochi. Ogni card contiene: tag dei semi, difficoltà, titolo, descrizione e riga con il record e la call to action.

`home_page.js`:

- `loadRecords()` legge da `localStorage` i record e li scrive negli elementi `#best-red-black` e `#high_low_best_score` (fallback `"0"`).
- Il pulsante `#reset-records` rimuove le chiavi dei record e ricarica i valori mostrati.

> Vedere [Problemi noti](#problemi-noti-e-miglioramenti-proposti): le chiavi usate dal menu non coincidono con quelle effettivamente scritte dai giochi.

---

## Gioco: Red or Black

**File:** `redBlack/redBlack.html`, `redBlack.css`, `redBlack.js`

### Regole

1. Il giocatore parte con **100 crediti** (`START_CREDITS`).
2. Sceglie una puntata tra **5, 10, 25, 50** (chip `.chip[data-bet]`).
3. Prima che la carta venga girata, prevede il **colore** (Rosso/Nero) oppure il **seme** (♥ ♦ ♣ ♠).
4. Se indovina, il moltiplicatore della serie viene moltiplicato per il fattore della puntata scelta:

| Tipo di previsione | Probabilità teorica | Fattore (`MULTIPLIERS`) |
|--------------------|---------------------|--------------------------|
| Colore             | ~50%                | `x1,95`                  |
| Seme               | ~25%                | `x3,9`                   |

5. Dopo ogni successo il giocatore può **incassare** (`potential = floor(bet × multiplier)`) o **continuare** a rischiare.
6. Se sbaglia, perde l'intera vincita potenziale della serie e il moltiplicatore torna a `1,00x`.
7. Se i crediti scendono sotto `MIN_BET` (5) e non c'è una serie attiva, il gioco è terminato e compare il pulsante *Ricomincia*.

> Il pagamento della puntata avviene **alla prima previsione della serie**, non all'incasso. Durante una serie i chip di puntata sono disabilitati.

### Costanti di configurazione

| Costante          | Valore | Significato                                          |
|-------------------|--------|------------------------------------------------------|
| `START_CREDITS`   | `100`  | Crediti iniziali / dopo reset                        |
| `MIN_BET`         | `5`    | Puntata minima (soglia di game over)                 |
| `HISTORY_SIZE`    | `8`    | Numero massimo di carte nello storico                |
| `FLIP_MS`         | `700`  | Durata dell'animazione di flip (allineata al CSS)    |
| `PRACTICE_PAUSE_MS` | `1500` | Pausa in modalità prova per leggere la didascalia |

### Stato applicativo

| Variabile        | Tipo      | Descrizione                                                          |
|------------------|-----------|----------------------------------------------------------------------|
| `deckId`         | string    | ID del mazzo remoto (`"practice"` in modalità prova)                 |
| `remaining`      | number    | Carte rimanenti nel mazzo                                            |
| `credits`        | number    | Crediti correnti (persistiti)                                        |
| `bestCredits`    | number    | Record di crediti                                                    |
| `bestMultiplier` | number    | Record di moltiplicatore                                             |
| `bet`            | number    | Puntata selezionata                                                  |
| `multiplier`     | number    | Moltiplicatore della serie corrente (arrotondato a 2 decimali)       |
| `inSeries`       | boolean   | `true` se la puntata è stata pagata e la serie è in corso            |
| `busy`           | boolean   | Lock che blocca l'input durante animazioni e richieste di rete       |
| `history`        | Card[]    | Ultime carte uscite                                                  |
| `isFlipped`      | boolean   | Indica se la carta è scoperta                                        |
| `practice`       | boolean   | Modalità prova attiva                                                |
| `practiceDeck`   | Card[]    | Mazzo locale usato in modalità prova                                 |
| `snapshot`       | object    | Copia dello stato reale salvata all'ingresso in modalità prova       |

### Flusso di una partita (`makeGuess`)

```
click su colore/seme
   │
   ├─ se busy → return
   ├─ busy = true
   ├─ se nuova serie: credits -= bet; inSeries = true; multiplier = 1; saveCredits()
   ├─ (practice) didascalia + pausa
   ├─ coverCard()          → rigira la carta coperta (attende FLIP_MS)
   ├─ drawCard()           → fetch /draw (o pop dal mazzo locale)
   │     └─ se remaining === 0 → reshuffle() prima di pescare
   ├─ revealCard(card)     → preload immagine, flip, attende FLIP_MS
   ├─ valutazione:
   │     color → SUIT_COLOR[card.suit] === value
   │     suit  → card.suit === value
   │
   ├─ vittoria: multiplier = round(multiplier × fattore, 2); aggiorna record
   └─ sconfitta: inSeries = false; multiplier = 1; saveCredits(); controllo game over
   │
   ├─ catch: se la serie era appena iniziata → rimborso della puntata
   └─ busy = false; updateUI()
```

La funzione `cashOut()` aggiunge `potential()` ai crediti, salva, azzera serie e moltiplicatore.

### Gestione della concorrenza e degli errori

- Il flag `busy` impedisce click multipli durante flip e chiamate di rete.
- In caso di errore di rete durante la pesca di una **nuova serie**, la puntata viene **rimborsata** (`credits += bet`).
- Se `loadDeck()` fallisce, il pulsante di restart viene riutilizzato con etichetta *Riprova*.
- `preload()` risolve sia su `onload` sia su `onerror`, evitando blocchi se l'immagine non si carica.
- Quando il mazzo termina (`remaining === 0`), `drawCard()` richiama `reshuffle()` (endpoint `/shuffle/` sul mazzo esistente) e svuota lo storico.

### Animazione flip

La carta è composta da due facce (`.face-cover` e `.face-card`) dentro `.flipper` con `transform-style: preserve-3d`. La classe `.flipped` applica `rotateY(180deg)`; `backface-visibility: hidden` nasconde la faccia opposta. `FLIP_MS` in JavaScript deve restare sincronizzato con la durata della `transition` in `redBlack.css` (`0.7s`).

### Modalità prova e tutorial

**Tutorial** (`<dialog id="tutorial">`)

- 7 passi (`.tut-step`), navigazione con pulsanti, pallini (`.tut-dot`, generati dinamicamente) e tasti ← / →.
- Chiusura con il pulsante ✕, con `Esc` (comportamento nativo di `<dialog>`) o cliccando sul backdrop.
- Al primo accesso il pulsante `i` mostra l'animazione `ring` finché il tutorial non viene aperto (flag `red_black_tutorial_seen`).
- L'ultimo passo espone il pulsante *Prova il gioco*, che avvia la modalità prova.

**Modalità prova** (`startPractice` / `exitPractice`)

- Salva uno `snapshot` dello stato reale, quindi imposta crediti finti (100), mazzo generato localmente (`buildPracticeDeck`: 52 carte, shuffle Fisher-Yates) e `deckId = "practice"`.
- Non scrive su `localStorage` (`saveCredits()` e l'aggiornamento di `bestMultiplier` controllano `practice`).
- A ogni azione mostra una **didascalia** posizionata accanto all'elemento premuto (`showCaption`), con calcolo di posizione relativo al `#board` e variante laterale/sopra/sotto.
- `exitPractice()` ripristina integralmente lo `snapshot`; se non esisteva un mazzo reale (`deckId === null`) ne carica uno nuovo.

### Formattazione numerica

- `fmtNum(n)`: sostituisce il punto decimale con la virgola (es. `1,95`).
- `fmtMult(m)`: due decimali + suffisso `x` (es. `3,80x`).

---

## Gioco: High-Low

**File:** `highLow/highLow.html`, `highLow.css`, `highLow.js`

### Regole

1. Viene mostrata una carta scoperta.
2. Il giocatore indovina se la **successiva** sarà **più alta** (`▲`) o **più bassa** (`▼`).
3. L'Asso è il valore più alto (`ACE = 14`).
4. Risposta corretta: la serie (`streak`) aumenta di 1 e il punteggio cresce di `streak × 10`.
5. Risposta errata: la serie torna a 0 (il punteggio resta).
6. **Valori uguali**: la serie non viene azzerata né incrementata e non vengono assegnati punti.
7. Quando il mazzo è esaurito viene mostrato il punteggio finale e la miglior serie della partita.

### Mappa dei valori

```js
const CARD_VALUES = {
  "2": 2, ..., "10": 10,
  "JACK": 11, "QUEEN": 12, "KING": 13, "ACE": 14
};
```

I semi non influenzano il confronto.

### Stato applicativo

| Variabile          | Descrizione                                                 |
|--------------------|-------------------------------------------------------------|
| `deckId`           | ID del mazzo remoto                                         |
| `currentCard`      | Carta attualmente visibile                                  |
| `streak`           | Serie corrente di risposte corrette                         |
| `score`            | Punteggio della partita                                     |
| `game_best_streak` | Miglior serie della partita corrente (mostrata a fine mazzo)|
| `bestStreak`       | Record storico di serie (persistito)                        |
| `bestScore`        | Record storico di punteggio (persistito)                    |
| `scoreTimeout`     | Handle del timer che nasconde l'indicatore `+N`             |

### Funzioni principali

| Funzione                | Responsabilità                                                                 |
|-------------------------|--------------------------------------------------------------------------------|
| `initGame()`            | Crea un nuovo mazzo pescando subito 1 carta, azzera serie/punteggio           |
| `makeGuess(guess)`      | Pesca la carta successiva, confronta i valori, aggiorna stato e UI            |
| `updateBestRecords()`   | Aggiorna e persiste i record di serie e punteggio                              |
| `showScoreIncrement(n)` | Mostra per 1,5 s l'indicatore `+N` accanto al punteggio                        |
| `renderCard(card)`      | Inserisce l'immagine della carta in `#card-slot`                               |
| `setLoadingState(bool)` | Abilita/disabilita i pulsanti `▲` e `▼`                                        |

Il mazzo **non** viene rimescolato: la partita termina all'esaurimento delle 52 carte (nessuna ripetizione di carte).

---

## Giochi non ancora implementati

`blackJack/blackJack.html`, `blackJack/blackJack.js`, `klondike/klondike.html` e `klondike/klondike.js` sono attualmente vuoti. Le card nel menu mostrano già il contenuto descrittivo e un record segnaposto (`#best-black-jack`, `#best-klondike`), ma nessuna logica è collegata a questi elementi.

Per integrarli seguire la convenzione dei giochi esistenti: includere `../style.css` + CSS dedicato, link di ritorno `../index.html`, e salvare il record in `localStorage` con una chiave documentata nella tabella sotto.

---

## Persistenza: chiavi `localStorage`

| Chiave                         | Scritta da  | Tipo   | Descrizione                                  |
|--------------------------------|-------------|--------|----------------------------------------------|
| `red_black_credits`            | redBlack.js | int    | Crediti correnti (ripristinati al rientro)   |
| `red_black_best_credits`       | redBlack.js | int    | Record di crediti                            |
| `red_black_best_multiplier`    | redBlack.js | float  | Record di moltiplicatore                     |
| `red_black_tutorial_seen`      | redBlack.js | `"1"`  | Tutorial già aperto almeno una volta         |
| `high_low_best_streak`         | highLow.js  | int    | Record di serie                              |
| `high_low_best_score`          | highLow.js  | int    | Record di punteggio                          |

Chiavi **lette** dal menu (`home_page.js`): `red_or_black_best` e `high_low_best_score`.

---

## Integrazione con Deck of Cards API

Base URL: `https://deckofcardsapi.com/api/deck`

| Endpoint                                   | Usato da   | Scopo                                              |
|--------------------------------------------|------------|----------------------------------------------------|
| `/new/draw/?count=1`                       | High-Low   | Crea un mazzo e pesca la prima carta               |
| `/new/shuffle/?deck_count=1`               | Red/Black  | Crea e mescola un mazzo da 52 carte                |
| `/{deck_id}/draw/?count=1`                 | Entrambi   | Pesca una carta                                    |
| `/{deck_id}/shuffle/`                      | Red/Black  | Rimescola il mazzo esistente                       |

Oggetto carta restituito (campi utilizzati):

```json
{
  "code": "7H",
  "image": "https://deckofcardsapi.com/static/img/7H.png",
  "value": "7",
  "suit": "HEARTS"
}
```

`value` assume i valori `"2"`–`"10"`, `"JACK"`, `"QUEEN"`, `"KING"`, `"ACE"`; `suit` assume `HEARTS`, `DIAMONDS`, `CLUBS`, `SPADES`.

In modalità prova di Red or Black le carte sono generate localmente, con URL immagine costruito come `${IMG_BASE}/${code}.png`, dove `code` = codice valore (`A`, `0` per il 10, `J`, `Q`, `K`, oppure il numero) + iniziale del seme.

---

## Design system e CSS

`style.css` definisce i design token globali (`:root`):

| Variabile          | Valore    | Uso                          |
|--------------------|-----------|------------------------------|
| `--bg-dark`        | `#111e33` | Sfondo pagina                |
| `--bg-card`        | `#1b2d49` | Card e board                 |
| `--bg-card-hover`  | `#192b45` | Hover delle card del menu    |
| `--text-main`      | `#f8fafc` | Testo principale             |
| `--text-muted`     | `#94a3b8` | Testo secondario             |
| `--accent`         | `#38bdf8` | Colore d'accento             |
| `--accent-red`     | `#f87171` | Rosso / errore               |
| `--border`         | `rgba(148,163,184,.18)` | Bordi          |

Contiene inoltre reset globale, layout del body, griglia del menu e componenti condivisi (`.game-card`, `.secondary-btn`, ecc.).

I CSS dei giochi (`redBlack.css`, `highLow.css`) definiscono solo i componenti specifici (board, card-scene, bottoni, tutorial, didascalie). `redBlack.css` definisce `--win` e `--card-w` come variabili locali di `.game-container`. Il layout è responsive con breakpoint a `480px` (card più piccola, padding ridotti).

Convenzione trasversale: l'attributo `[hidden]` è forzato con `display: none !important` in `redBlack.css` per evitare conflitti con `display: flex`.

---

## Accessibilità

- Regioni live (`role="status"`, `aria-live="polite"`) per messaggi di stato e didascalie.
- `aria-label` su pulsanti icona (info, chiusura tutorial, semi, pallini del tutorial) e sulle immagini delle carte.
- Focus visibile (`:focus-visible`) su `.btn`, `.chip`, `.secondary-btn`, `.info-btn`.
- `<dialog>` nativo per il tutorial (focus trap e chiusura con `Esc` gestiti dal browser).
- `@media (prefers-reduced-motion: reduce)` riduce o disattiva flip, pop, ring, didascalie animate e animazioni del tutorial.
- I controlli non utilizzabili sono realmente `disabled` (non solo stilizzati).

---

## Problemi noti e miglioramenti proposti

Elementi emersi dall'analisi del codice:

1. **Chiavi `localStorage` non allineate tra menu e giochi.**
   - Il menu legge `red_or_black_best`, ma Red or Black scrive `red_black_best_credits` e `red_black_best_multiplier`: il record in home resta sempre `0`.
   - Il pulsante di reset rimuove `red_or_black_best` e `high_low_best`, mentre High-Low scrive `high_low_best_score` e `high_low_best_streak`: il reset non cancella nulla di reale. Anche `red_black_credits`, `red_black_best_credits` e `red_black_best_multiplier` non vengono azzerati.
   - **Fix suggerito:** centralizzare le chiavi in un oggetto costante condiviso e fare in modo che `resetBtn` rimuova tutte le chiavi elencate nella tabella di persistenza.

2. **Elementi del menu senza logica.** `#best-black-jack` e `#best-klondike` non sono aggiornati da `home_page.js` (e i giochi relativi non esistono ancora).

3. **High-Low, fine mazzo.** In `makeGuess`, quando `data.cards.length === 0` la funzione esce senza chiamare `setLoadingState(false)`: è voluto (partita finita), ma i pulsanti restano disabilitati e l'unica via è *Gioca di nuovo*. Inoltre il ramo non verifica `data.success`.

4. **High-Low, ID duplicati/markup.** L'elemento `#increment-score` è uno `<span>` dentro `.stats-panel` senza stile dedicato; il `<script>` ha corpo vuoto con whitespace (innocuo, ma ripulibile).

5. **Probabilità reali in Red or Black.** Le estrazioni sono senza reinserimento sullo stesso mazzo, quindi le probabilità effettive variano leggermente rispetto al 50%/25% teorici man mano che il mazzo si consuma. I fattori `x1,95` e `x3,9` corrispondono a un ritorno teorico del 97,5% su probabilità fisse.

6. **Dipendenza da servizio esterno.** Nessun fallback offline per High-Low (Red or Black ha già un generatore locale usato in modalità prova, riutilizzabile anche come fallback).

7. **Placeholder** per Black Jack e Klondike da implementare.

---

## Licenza

Da definire.
