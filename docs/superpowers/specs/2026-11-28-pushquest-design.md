# Pushquest — documento di design

Data: 2026-11-28 · Stato: approvato in brainstorming, in attesa di piano

## Intento e perché

Pushquest è un GitHub Action gemello di commitchi: ogni giorno ridisegna nel
README del profilo una **mappa di dungeon in stile pixel/16-bit** che cresce
man mano che l'utente raggiunge milestone di attività su GitHub. La mappa è
**infinita**: ogni traguardo fa diradere la nebbia e rivela nuovi territori.
A differenza di commitchi (creatura con umori), qui la pressione a tornare è
più gentile: la mappa non si cancella mai, ma se smetti di contribuire le
luci si abbassano finché non torni.

Perché: rendere visibile e giocoso il proprio costanza di commit, nello
stesso spirito di commitchi — un pezzo di gioco personale nel profilo GitHub.

## Obiettivi, non-obiettivi, anti-obiettivi

**Obiettivi**
- Dungeon a vista dall'alto in pixel art, renderizzato come SVG nel README
  del profilo, aggiornato giornalmente da GitHub Action.
- Le stanze si sbloccano per milestone: totale commit, streak giorni, numero
  linguaggi usati, ecc.
- Mappa infinita: catalogo prefissato di camere-sfida per i primi sblocchi,
  generazione procedurale quando il catalogo è esaurito.
- Nebbia di guerra: il bordo della mappa è coperto da nebbia; la percentuale
  esplorata è visibile.
- Degrado morbido: dopo giorni senza contributi le torce si abbassano e una
  scritta richiama il tempo passato; mai perdita di stato o stanze chiuse.

**Non-obiettivi**
- Nessuna interattività: l'SVG è statico, si aggiorna a workflow run.
- Non dipendere da servizi esterni oltre alle API di GitHub.
- Non gestire utenti multipli: un profilo, un dungeon.

**Anti-obiettivi** (fallirebbe anche se funzionasse)
- Una mappa che cresce a caso senza stanze riconoscibili: ogni stanza deve
  raccontare un traguardo (almeno nel catalogo).
- Perdere i progressi dopo una pausa: punirebbe l'utente che torna.

## Vincoli

- Stessa piattaforma e stack di commitchi: Node ≥ 20, TypeScript, esbuild
  bundle in `dist/` committato, vitest, Action richiamabile via
  `uses: <owner>/pushquest@v1` con input `token`.
- L'SVG vive nel README del profilo tra marker
  `<!-- pushquest:start -->` / `<!-- pushquest:end -->`.
- I dati arrivano dall'API GitHub: contribution graph (streak e conteggi) e
  lista repository/linguaggi per la milestone "nuovo linguaggio usato".
- Contatore = "green days" del contribution graph (contributi: commit, PR,
  issue, review), come commitchi — non i commit letterali.
- Finestra: **storico completo** — al primo avvio si paginano gli anni
  passati del contribution graph, così un account con storia dietro di sé
  trova già parecchie stanze aperte al primo render; da lì in poi cresce
  giorno per giorno.
- **Coesistenza con commitchi**: entrambi vivono nel README del profilo, ognuno
  nel suo blocco marker. Cron sfalsati (commitchi 06:23 UTC, pushquest 06:47
  UTC) per non far collidere i push sullo stesso repo profilo.
- Lo stato vive in `pushquest-state.json` nel repo profilo (come commitchi):
  se cancellato, la mappa si rigenera dalla storia del contribution graph,
  ma i record e le stanze procedurali sono persi.
- Configurazione opzionale via `pushquest.yml` nel repo profilo: palette,
  soglie del catalogo, posizione del blocco nel README.

## Approcci considerati

**Struttura della mappa** — tre opzioni mostrate come mockup:
- *Strada lineare*: corridoio con una camera per milestone. Semplice ma il
  disegno è fisso e la richiesta "nuovo linguaggio" resta solo una tappa.
- *Dungeon ramificato (hub + ali)*: più simile a un gioco, ma il disegno
  cresce in complessità e non ha "fine" naturale.
- **Mappa che cresce nella nebbia (scelta)**: il dungeon non è mai finito;
  ogni milestone rivela un'area nuova. Scelta perché l'utente vuole la
  sorpresa continuativa e la mappa infinita.

**Riempimento delle stanze**:
- *Catalogo prefissato*: ogni stanza è un traguardo riconoscibile, ma la
  lista finisce.
- *Procedura pura*: mondo infinito ma le stanze rischiano di essere
  decorazione senza senso.
- **Ibrido (scelta)**: catalogo per i primi sblocchi (stanze sempre
  significative), generazione procedurale dopo l'esaurimento del catalogo.

**Degrado in caso di inattività**:
- *La mappa muore*: più fedele a Tamagotchi ma cancella il lavoro fatto.
- *Congelamento*: gentile ma senza rimprobero, non spinge a tornare.
- **Luci abbassate (scelta)**: la mappa resta, il "tempo passa" si vede
  (torce più fiache, scritta di richiamo) senza mai cancellare nulla.

**Stile visivo** (mockup mostrati): *pixel/16-bit* (scelto), flat/pulito,
pergamena. Scelto il pixel art per la massima personalità e coerenza col
soggetto videogame.

## Il catalogo iniziale (proposta, modificabile)

1. **Ingresso** — il primo commit nel periodo osservato (sempre aperta)
2. **Stanza del tesoro** — 100 commit totali
3. **Stanza della fiamma** — streak di 30 giorni
4. **Stanza dei cinqueElementi** — 5 linguaggi usati nei repo
5. **Passaggio segreto** — streak di 100 giorni
6. **Cripta** — 500 commit totali
7. **Libreria** — 10 linguaggi
8. **Sala del trono** — 1000 commit totali
…poi generazione procedurale: stanze con sfide derivate (più commit, più
streak, più linguaggi, milestone combinate) e layout casuale.

## Come è fatto (alto livello, stesso schema di commitchi)

- `src/fetchContributions.ts` — contribution graph via GraphQL (streak,
  conteggio contributi, paginazione all'indietro per lo storico al primo run).
- `src/fetchLanguages.ts` — linguaggi dell'utente: una query GraphQL sui repo
  recenti (con un tetto di repo interrogati), rinfrescata una volta a
  settimana e messa in cache nello stato, non ricalcolata ogni giorno.
- `src/state.ts` — carica/salva `pushquest-state.json`, calcola sblocchi
  nuovi e applica il degrado "luci abbassate" (giorni dall'ultimo contributo).
- `src/catalog.ts` — il catalogo di camere-sfida con le loro soglie.
- `src/generate.ts` — generazione procedurale delle stanze oltre il catalogo
  (seed deterministico dallo stato, così la mappa è stabile tra i run).
- `src/render.ts` + `src/sprites/` — l'SVG pixel-art del dungeon: stanze
  aperte/chiuse/nebbia, torce, percentuale esplorata, stato "luci abbassate".
  L'SVG ha **dimensione fissa** con una camera che segue le zone appena
  scoperte: l'immagine non cresce all'infinito. Finché si è in fase catalogo
  la percentuale mostrata è sul catalogo completo; entrata la fase
  procedurale, diventa un conteggio di camere aperte.
- `src/readme.ts` — aggiorna il README tra i marker.
- `src/main.ts` — orchestrazione + commit diary (un commit al giorno per
  mantenere attivo il workflow, come commitchi).
- Test vitest per stato, catalogo, generazione e rendering.

## Lasciato al builder

- Dettaglio della grafica degli sprite pixel (coerenza col mockup scelto).
- Definizione esatta di "linguaggio usato" (ipersemplificazione proposta:
  linguaggi dei repository dell'utente, top N per byte).
- Soglie di degrado: quante ore/giorni di buio per ogni livello di luci.
- Strategia di layout procedurale (griglia, reticolo, vincoli di adiacenza).
- Come la camera sceglie la zona da inquadrare e cosa entra nel riquadro fisso.
