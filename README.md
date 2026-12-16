# DeckOfSolitaire

Una piccola raccolta di giochi di carte da giocare da soli, direttamente nel browser. È fatta solo con HTML, CSS e JavaScript "puro": niente framework, niente installazioni, niente build. Le carte arrivano dalla [Deck of Cards API](https://deckofcardsapi.com/), mentre record e crediti restano salvati nel tuo browser (`localStorage`), quindi non serve nessun account.

L'interfaccia è tutta in italiano.

## I giochi

| Gioco        | Stato            | In breve                                                       |
|--------------|------------------|----------------------------------------------------------------|
| Red or Black | Pronto           | Indovina colore o seme della prossima carta. C'è un tutorial.  |
| High-Low     | Pronto           | Indovina se la carta successiva sarà più alta o più bassa.     |
| Black Jack   | Pronto           | Avvicinati a 21 e batti il banco, con raddoppio e serie vincente. |
| Klondike     | Da fare          | La card è nel menu, ma la pagina è ancora vuota.               |

## Come si avvia

Non c'è niente da installare. Basta servire la cartella `project` con un server statico qualsiasi:

```bash
cd project

# con Python 3
python -m http.server 8000

# oppure con Node.js
npx serve .
```

Poi apri `http://localhost:8000/`.

Serve una connessione a internet, perché mazzo, estrazioni e immagini delle carte vengono dalla Deck of Cards API. Aprire i file con un doppio clic (`file://`) di solito funziona, ma con un server locale i percorsi e il `localStorage` si comportano in modo più affidabile.

## Come è organizzato il progetto

```
/
├── README.md
└── project/
    ├── index.html          # il menu
    ├── style.css           # stili e colori condivisi da tutte le pagine
    ├── home_page.js        # record nel menu e pulsante di reset
    │
    ├── redBlack/           # redBlack.html, redBlack.css, redBlack.js
    ├── highLow/            # highLow.html, highLow.css, highLow.js
    ├── blackJack/          # blackJack.html, blackJack.css, blackJack.js
    └── klondike/           # klondike.html, klondike.js (ancora vuoti)
```

Ogni gioco è una pagina a sé, con il suo CSS e il suo JS. Le pagine caricano prima `../style.css` e poi il proprio foglio di stile, e il link "Torna al menu" punta a `../index.html`: se sposti le cartelle, ricordati di aggiornare questi percorsi.

Le pagine non condividono nulla in memoria. L'unico ponte è il `localStorage`: i giochi scrivono i record, il menu li legge e li mostra.

## Il menu

Il menu è una griglia di card, una per gioco, con difficoltà, descrizione e record personale. Il file `home_page.js` fa due cose:

- legge dal `localStorage` i record di Red or Black, High-Low e Black Jack (se non c'è niente mostra `0`);
- collega il pulsante di reset, che cancella i record salvati.

## Red or Black

**Regole**

1. Si parte con 100 crediti.
2. Scegli una puntata tra 5, 10, 25 e 50.
3. Prima che la carta si giri, prevedi il **colore** (rosso o nero) oppure il **seme**.
4. Se indovini, il moltiplicatore della serie cresce:

| Previsione | Probabilità | Moltiplicatore |
|------------|-------------|----------------|
| Colore     | circa 50%   | x1,95          |
| Seme       | circa 25%   | x3,9           |

5. Dopo ogni vittoria puoi **incassare** oppure **continuare** a rischiare.
6. Se sbagli perdi la vincita della serie e il moltiplicatore torna a 1,00x.
7. Se i crediti scendono sotto 5 e non hai una serie in corso, la partita è finita e compare *Ricomincia*.

La puntata viene pagata alla prima previsione della serie, non quando incassi, e durante una serie non puoi cambiarla.

**Tutorial e modalità prova.** Il pulsante `i` apre un tutorial di 7 passi, che si sfoglia con i pulsanti, con i pallini o con le frecce ← e →, e si chiude con ✕, con `Esc` o cliccando fuori. La prima volta il pulsante pulsa per farsi notare. Alla fine del tutorial c'è *Prova il gioco*: una modalità di prova con crediti finti e un mazzo generato sul tuo computer. Non tocca i tuoi record, e quando esci ritrovi la partita com'era.

**Dettagli tecnici utili**

- Un controllo impedisce di cliccare più volte mentre la carta si gira o è in corso una richiesta di rete.
- Se la rete cade proprio all'inizio di una serie, la puntata ti viene restituita.
- Se il caricamento del mazzo fallisce, il pulsante diventa *Riprova*.
- Quando il mazzo finisce, viene rimescolato in automatico.
- Il flip della carta dura 0,7 secondi: la costante `FLIP_MS` in `redBlack.js` deve restare allineata alla `transition` in `redBlack.css`.

## High-Low

**Regole**

1. Vedi una carta scoperta.
2. Indovina se la prossima sarà più alta (▲) o più bassa (▼). L'Asso vale più di tutte (14) e i semi non contano.
3. Se indovini, la serie sale di 1 e guadagni `serie × 10` punti.
4. Se sbagli, la serie riparte da 0, ma il punteggio resta.
5. Se le due carte hanno lo stesso valore, non succede nulla: niente punti e la serie non cambia.
6. La partita finisce quando le 52 carte sono state pescate: vedi il punteggio finale e la tua serie migliore. Il mazzo non viene mai rimescolato, quindi nessuna carta esce due volte.

## Black Jack

**Regole**

1. Parti con 100 crediti e scegli una puntata tra 5, 10, 25 e 50.
2. Ricevi due carte scoperte. Il banco ne riceve due, una delle quali coperta.
3. Avvicinati a 21 senza superarlo. Le figure valgono 10, l'asso vale 1 oppure 11, a seconda di cosa ti conviene.
4. Puoi chiedere **Carta**, fermarti con **Stai**, oppure **Raddoppiare**: puntata doppia, una sola carta in più e poi tocca al banco. Il raddoppio è possibile solo con le prime due carte e se hai crediti a sufficienza.
5. Il banco pesca finché non arriva almeno a 17.
6. Un Black Jack (21 con le prime due carte) paga 3:2. Il pareggio restituisce la puntata.
7. Il mazzo viene rimescolato quando restano meno di 15 carte.

In più il gioco tiene il conto della **serie vincente** e ne salva il record. Il Black Jack qui è volutamente semplice: non ci sono split né assicurazione.

Come negli altri giochi, se la rete fallisce a metà mano la puntata viene restituita (o il raddoppio annullato), e se il banco non riesce a pescare puoi semplicemente premere di nuovo *Stai*.

## Cosa viene salvato nel browser

| Chiave                        | Scritta da   | Cosa contiene                         |
|-------------------------------|--------------|---------------------------------------|
| `red_black_credits`           | redBlack.js  | Crediti attuali                       |
| `red_black_best_credits`      | redBlack.js  | Record di crediti                     |
| `red_black_best_multiplier`   | redBlack.js  | Record di moltiplicatore              |
| `red_black_tutorial_seen`     | redBlack.js  | `"1"` se hai già aperto il tutorial   |
| `high_low_best_streak`        | highLow.js   | Record di serie                       |
| `high_low_best_score`         | highLow.js   | Record di punteggio                   |
| `black_jack_credits`          | blackJack.js | Crediti attuali                       |
| `black_jack_best_credits`     | blackJack.js | Record di crediti                     |
| `black_jack_best_streak`      | blackJack.js | Record di serie vincente              |

Il menu legge `red_black_best_credits`, `high_low_best_score` e `black_jack_best_credits`.

Il pulsante di reset cancella i record, ma **non** i crediti attuali: `red_black_credits`, `black_jack_credits` e il flag del tutorial restano dove sono.

## Le carte: Deck of Cards API

Indirizzo di base: `https://deckofcardsapi.com/api/deck`

| Chiamata                       | Usata da                   | A cosa serve                          |
|--------------------------------|----------------------------|---------------------------------------|
| `/new/draw/?count=1`           | High-Low                   | Crea un mazzo e pesca la prima carta  |
| `/new/shuffle/?deck_count=1`   | Red or Black, Black Jack   | Crea e mescola un mazzo da 52 carte   |
| `/{deck_id}/draw/?count=N`     | Tutti                      | Pesca una o più carte                 |
| `/{deck_id}/shuffle/`          | Red or Black, Black Jack   | Rimescola il mazzo che hai già        |

Di ogni carta usiamo quattro campi:

```json
{
  "code": "7H",
  "image": "https://deckofcardsapi.com/static/img/7H.png",
  "value": "7",
  "suit": "HEARTS"
}
```

`value` va da `"2"` a `"10"`, più `"JACK"`, `"QUEEN"`, `"KING"` e `"ACE"`. `suit` può essere `HEARTS`, `DIAMONDS`, `CLUBS` o `SPADES`.

Nella modalità prova di Red or Black le carte sono create in locale e l'immagine ha l'indirizzo `${IMG_BASE}/${code}.png`. Il codice è formato dal valore (`A`, `0` per il 10, `J`, `Q`, `K` o il numero) e dall'iniziale del seme.

## Aspetto grafico

`style.css` contiene i colori e le regole comuni a tutte le pagine:

| Variabile         | Valore                  | Dove si usa                  |
|-------------------|-------------------------|------------------------------|
| `--bg-dark`       | `#111e33`               | Sfondo della pagina          |
| `--bg-card`       | `#1b2d49`               | Card e tavolo di gioco       |
| `--bg-card-hover` | `#192b45`               | Card del menu al passaggio   |
| `--text-main`     | `#f8fafc`               | Testo principale             |
| `--text-muted`    | `#94a3b8`               | Testo secondario             |
| `--accent`        | `#38bdf8`               | Colore d'accento             |
| `--accent-red`    | `#f87171`               | Rosso ed errori              |
| `--border`        | `rgba(148,163,184,.18)` | Bordi                        |

I CSS dei singoli giochi definiscono solo ciò che è specifico di quel gioco (tavolo, carte, pulsanti, tutorial). Il layout si adatta agli schermi piccoli, con un punto di rottura a 480px.

## Accessibilità

- I messaggi di stato e le didascalie sono "regioni live", così gli screen reader li leggono quando cambiano.
- I pulsanti con sole icone hanno un `aria-label`.
- Il focus da tastiera è sempre visibile.
- Il tutorial usa il `<dialog>` nativo, quindi `Esc` e la gestione del focus li fa il browser.
- Chi ha attivato "riduci animazioni" nel sistema trova flip, effetti e tutorial senza movimento.
- I pulsanti che non si possono usare sono davvero disabilitati, non solo grigi.

## Cose da sistemare

- **Klondike non esiste ancora.** La card nel menu e il suo record (`#best-klondike`) sono solo segnaposto.
- **Il reset non azzera i crediti attuali** di Red or Black e Black Jack, solo i record.
- **High-Low a fine mazzo:** quando le carte finiscono i pulsanti ▲ e ▼ restano disabilitati. Succede di proposito, ma l'unica uscita è *Gioca di nuovo*. Inoltre, in quel punto non viene controllato `data.success` della risposta.
- **High-Low, piccoli ritocchi:** l'indicatore `#increment-score` non ha uno stile suo e il `<script>` ha un corpo con soli spazi bianchi. Niente di grave, ma si può ripulire.
- **Probabilità in Red or Black:** le carte si pescano senza reinserimento, quindi con il mazzo che si consuma le probabilità reali si spostano un po' dal 50% e dal 25% teorici. I moltiplicatori x1,95 e x3,9 corrispondono a un ritorno teorico del 97,5% solo con probabilità fisse.
- **Dipendenza da un servizio esterno:** senza connessione High-Low e Black Jack non partono. Il generatore locale di Red or Black (usato nella modalità prova) potrebbe diventare un piano B per tutti.
- **Chiavi del `localStorage` sparse nel codice:** sarebbe più comodo tenerle in un unico oggetto condiviso, così menu, reset e giochi non rischiano di disallinearsi di nuovo.
