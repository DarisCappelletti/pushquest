# Pushquest Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** GitHub Action che ogni giorno ridisegna nel README del profilo una mappa di dungeon pixel-art che cresce per milestone, gemella di commitchi.

**Architecture:** Stesso schema di commitchi: fetch dati GitHub → calcolo metriche → aggiornamento stato JSON → render SVG → update README → commit. Il dungeon vive in `pushquest-state.json` (camere sbloccate + griglia); il catalogo di camere-sfida copre i primi sblocchi, poi generazione procedurale deterministica.

**Tech Stack:** Node ≥ 20, TypeScript, esbuild (bundle CJS in `dist/`), vitest, API GraphQL GitHub.

**Spec:** `docs/superpowers/specs/2026-11-28-pushquest-design.md`

## Global Constraints

- Node ≥ 20, TypeScript strict, bundle `esbuild src/main.ts → dist/index.cjs` (committed, `node20`).
- Test: `vitest run`. Typecheck: `tsc --noEmit`.
- Niente commenti nel codice (regola utente): solo righe singole di "perché" quando davvero necessarie.
- Metrica = "green days" del contribution graph (contributi: commit, PR, issue, review), non commit letterali.
- Finestra storica: primo run pagina `contributionsCollection` a ritroso di anni per coprire tutto lo storico dell'utente.
- Linguaggi: una query GraphQL sui repo recenti (max 100), cache nello stato con refresh settimanale.
- SVG a dimensione fissa (viewBox fisso), camera sulle camere appena scoperte.
- Deagrado: nessun dato mai cancellato; solo luci abbassate in base ai giorni dall'ultimo contributo.
- README tra marker `<!-- pushquest:start -->` / `<!-- pushquest:end -->`; coesistenza con commitchi (nessun conflitto di marker).
- Commit diary: `chore(pushquest): update map [skip ci]`; mai righe Co-Authored-By (regola utente).

## Review Focus

1. **Stato perso** (`pushquest-state.json` cancellato): le metriche cumulative (contributi totali, peak streak oltre la finestra) si ricalcolano dal grafico recuperato — il primo run dopo la perdita deve ricostruire il più possibile. Test: ricostruzione dallo storico in Task 3.
2. **Oggi in UTC**: `today` deriva sempre da `new Date().toISOString().slice(0,10)`; mai fusi locali. Test in Task 4.
3. **Primo run senza README marker**: il blocco viene appeso, non deve mai duplicarsi se i marker esistono già. Test in Task 10.
4. **Cache linguaggi scaduta/non valida**: se `languagesUpdatedAt` ha più di 7 giorni (o manca), refresh; se la query fallisce, si usa la cache e il workflow non fallisce. Test in Task 6.
5. **Determinismo procedurale**: stesso stato → stessa mappa, sempre (seed derivato dallo stato, non dal tempo). Test in Task 7.

---

### Task 1: Scaffold del progetto

**Files:**
- Create: `package.json`, `tsconfig.json`, `action.yml`, `.gitignore`, `src/main.ts`
- Test: `tests/scaffold.test.ts`

**Interfaces:**
- Produces: comandi `npm test`, `npm run build`, `npm run typecheck`; entrypoint `src/main.ts` che chiama `run(process.env).catch(...)` da `src/index.ts` (stub vuoto per ora).

- [ ] **Step 1: Scrivi il test di fumo**

```ts
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

describe("scaffold", () => {
  it("has an action.yml running node20 on dist/index.cjs", () => {
    const yml = readFileSync("action.yml", "utf8");
    expect(yml).toContain("using: 'node20'");
    expect(yml).toContain("main: 'dist/index.cjs'");
  });
});
```

- [ ] **Step 2: Verifica che fallisca**

Run: `npm test`
Expected: FAIL (action.yml manca).

- [ ] **Step 3: Crea i file**

`package.json` specchia commitchi: `type: "module"`, scripts `test/build/typecheck` (stessi comandi di commitchi, outfile `dist/index.cjs`), devDeps `typescript@^5.8`, `vitest@^3`, `esbuild@^0.25`, `@types/node@^24`, dep `yaml@^2`. `action.yml` copia la struttura di commitchi (name `Pushquest`, input `token` e `config-path`, branding icon `map`, color `purple`). `tsconfig.json` uguale a commitchi. `src/main.ts`:

```ts
import { run } from "./index.js";

run(process.env).catch((err) => {
  console.error(err);
  process.exit(1);
});
```

In `src/index.ts` per ora: `export async function run(_env: NodeJS.ProcessEnv): Promise<void> {}`.
`.gitignore`: `node_modules/`, `dist/` **no** (dist va committato), `.superpowers/`.

- [ ] **Step 4: Verifica che passi**

Run: `npm test && npm run typecheck && npm run build`
Expected: PASS, `dist/index.cjs` generato.

- [ ] **Step 5: git init e commit**

```bash
git init
git add -A && git commit -m "chore: scaffold pushquest action"
```

---

### Task 2: Stato del quest

**Files:**
- Create: `src/state.ts`
- Test: `tests/state.test.ts`

**Interfaces:**
- Produces:

```ts
export interface RoomRecord { id: string; x: number; y: number; }
export interface QuestState {
  version: 1;
  startedAt: string;
  totalContributions: number;
  peakStreak: number;
  languages: string[];
  languagesUpdatedAt: string | null;
  unlockedRooms: string[];   // id in ordine di sblocco
  map: RoomRecord[];         // tutte le camere posizionate finora
}
export function loadState(path: string): QuestState | undefined;
export function saveState(path: string, state: QuestState): void;
```

- [ ] **Step 1: Test — loadState su file assente/corrotto torna undefined**

```ts
import { loadState, saveState, type QuestState } from "../src/state.js";

const valid: QuestState = {
  version: 1, startedAt: "2026-11-28", totalContributions: 0, peakStreak: 0,
  languages: [], languagesUpdatedAt: null, unlockedRooms: [], map: [],
};

it("returns undefined for missing or corrupt file", () => {
  expect(loadState("nope.json")).toBeUndefined();
  writeFileSync(tmp, "not json");
  expect(loadState(tmp)).toBeUndefined();
});
it("round-trips a valid state", () => {
  saveState(tmp, valid);
  expect(loadState(tmp)).toEqual(valid);
});
```

- [ ] **Step 2: Verifica che fallisca**

Run: `npm test -- tests/state.test.ts`
Expected: FAIL (modulo assente).

- [ ] **Step 3: Implementa `src/state.ts`**

Stesso schema di `commitchi/src/state.ts`: `readFileSync` in try/catch, validazione `version === 1 && typeof startedAt === "string"`, `saveState` scrive `JSON.stringify(state, null, 2) + "\n"`.

- [ ] **Step 4: Verifica che passi**

Run: `npm test -- tests/state.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/state.ts tests/state.test.ts
git commit -m "feat: quest state load/save"
```

---

### Task 3: Storico contributi (paginato a ritroso)

**Files:**
- Create: `src/fetchContributions.ts`
- Test: `tests/fetchContributions.test.ts`

**Interfaces:**
- Consumes: niente di interno.
- Produces:

```ts
export interface Day { date: string; count: number }
export function buildQuery(login: string, from: string, to: string): { query: string; variables: Record<string, string> };
export async function fetchDays(token: string, login: string, get?: typeof fetch): Promise<Day[]>;
```

- [ ] **Step 1: Test — una sola chiamata per l'anno corrente, poi paginazione a ritroso fino a un anno senza contributi**

Mock di `fetch` (iniettato, come in commitchi) che risponde con `{ data: { user: { contributionsCollection: { contributionCalendar: { weeks: [...] } } } } }`: il test alimenta finestre annue (2026 → 2025 → 2024 vuota) e asserisce che `fetchDays` ferma la paginazione sull'anno vuoto e restituisce i giorni concatenati e ordinati per data.

- [ ] **Step 2: Verifica che fallisca**

Run: `npm test -- tests/fetchContributions.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa in `src/fetchContributions.ts`**

Copia la struttura di `commitchi/src/fetchContributions.ts` (endpoint GraphQL, retry con `RETRY_DELAYS_MS`, `User-Agent: "pushquest-action"`). Cambia: la query usa `contributionsCollection(from: $from, to: $to)`; la prima finestra va da `1 gen anno corrente` a `oggi`; dopo ogni risposta, se la finestra precedente conteneva almeno un giorno con `count > 0`, si prosegue con la finestra dell'anno prima (`from = 1 gen anno-1`, `to = 31 dic anno-1`); ci si ferma alla prima finestra tutta a zero (o dopo 15 anni, tetto di sicurezza). User-Agent e titolo errori cambiati in pushquest.

- [ ] **Step 4: Verifica che passi**

Run: `npm test -- tests/fetchContributions.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/fetchContributions.ts tests/fetchContributions.test.ts
git commit -m "feat: fetch full contribution history from GraphQL"
```

---

### Task 4: Metriche (streak, peak, totale, giorni di buio)

**Files:**
- Create: `src/metrics.ts`
- Test: `tests/metrics.test.ts`

**Interfaces:**
- Consumes: `Day` da `src/fetchContributions.ts`.
- Produces:

```ts
export function currentStreak(days: Day[], today: string): number;
export function peakStreak(days: Day[]): number;
export function totalContributions(days: Day[]): number;
export function daysSinceLastContribution(days: Day[], today: string): number | undefined;
```

- [ ] **Step 1: Test — casi bordo del conteggio**

Assert (tutte le date ISO, `today` costruito con `new Date(...).toISOString().slice(0,10)`):
- `currentStreak` conta i giorni consecutivi con `count > 0` fino a `today`; un buio oggi non azzera lo streak di ieri (finestra di tolleranza di 1 giorno, come "ieri c'ero"): `[{g:-1:1}]` con today=g → 1... precisazione: streak = giorni consecutivi terminanti a oggi o ieri.
- `peakStreak` trova il massimo storico anche in mezzo all'array.
- `totalContributions` somma i `count`, non i giorni.
- `daysSinceLastContribution` torna `undefined` su array vuoto, altrimenti `diffDays(today, lastGreen)`.

- [ ] **Step 2: Verifica che fallisca**

Run: `npm test -- tests/metrics.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa `src/metrics.ts`**

Copia da `commitchi/src/streak.ts` le funzioni `diffDays`, `shiftDate`, `currentStreak`, `daysSinceLastContribution` (stessa semantica); aggiungi `peakStreak` e `totalContributions`.

- [ ] **Step 4: Verifica che passi**

Run: `npm test -- tests/metrics.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/metrics.ts tests/metrics.test.ts
git commit -m "feat: streak and contribution metrics"
```

---

### Task 5: Catalogo delle camere-sfida

**Files:**
- Create: `src/catalog.ts`
- Test: `tests/catalog.test.ts`

**Interfaces:**
- Consumes: metriche di Task 4, `QuestState` di Task 2.
- Produces:

```ts
export type Milestone =
  | { kind: "totalContributions"; threshold: number }
  | { kind: "peakStreak"; threshold: number }
  | { kind: "languages"; threshold: number };

export interface RoomDef {
  id: string;
  title: string;           // usa nel render del tooltip/label
  sprite: string;          // chiave sprite pixel
  milestone: Milestone;
}
export const CATALOG: RoomDef[];
export function firstUnlocked(def: RoomDef, metrics: { totalContributions: number; peakStreak: number; languageCount: number }): boolean;
export function nextLocked(defs: RoomDef[], unlocked: string[]): RoomDef | undefined;
```

- [ ] **Step 1: Test — il catalogo sblocca in ordine e mai due camere in un giorno senza doppia milestone**

Valori dal design: `ingresso` (totalContributions ≥ 1), `tesoro` (100), `fiamma` (peakStreak 30), `cinque-elementi` (languages 5), `passaggio-segreto` (peakStreak 100), `cripta` (500), `libreria` (languages 10), `sala-del-trono` (1000). Assert: `firstUnlocked` è vero per `ingresso` con totalContributions=1; falso con 0; `sala-del-trono` sblocca con totalContributions=1000; `nextLocked` con `unlocked: ["ingresso","tesoro"]` torna `fiamma`.

- [ ] **Step 2: Verifica che fallisca**

Run: `npm test -- tests/catalog.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa `src/catalog.ts`**

`CATALOG` è l'array delle 8 `RoomDef` sopra, in ordine di difficoltà. `firstUnlocked` è uno switch su `milestone.kind`. Nessuna dipendenza dal tempo.

- [ ] **Step 4: Verifica che passi**

Run: `npm test -- tests/catalog.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/catalog.ts tests/catalog.test.ts
git commit -m "feat: milestone room catalog"
```

---

### Task 6: Linguaggi (GraphQL + cache settimanale)

**Files:**
- Create: `src/fetchLanguages.ts`
- Test: `tests/fetchLanguages.test.ts`

**Interfaces:**
- Consumes: `QuestState` (campi `languages`, `languagesUpdatedAt`).
- Produces:

```ts
export async function fetchLanguages(
  token: string, login: string, state: QuestState, today: string, get?: typeof fetch,
): Promise<string[]>;   // lista nomi linguaggi distinti, ordinata
export function needsRefresh(state: QuestState, today: string): boolean; // true se mai fatto o >7 giorni
```

- [ ] **Step 1: Test — refresh solo quando serve, errore API → cache**

Casi: (a) `languagesUpdatedAt: null` → chiama GraphQL; (b) aggiornato 3 giorni fa → **nessuna** chiamata, torna `state.languages`; (c) aggiornato 10 giorni fa → chiama; (d) la chiamata lancia → torna `state.languages` (cache) senza propagare l'errore. Mock GraphQL: `repositories(first: 100, ownerAffiliations: OWNER, orderBy: PUSHED_AT) { nodes { primaryLanguage { name } languages(first: 10) { edges { size node { name } } } } }` — il test conta quante volte viene chiamato `get`.

- [ ] **Step 2: Verifica che fallisca**

Run: `npm test -- tests/fetchLanguages.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa `src/fetchLanguages.ts`**

Query GraphQL singola con la shape del test (primaryLanguage + primary languages pesate per size, union dei nomi, distinti, ordinati per nome). `needsRefresh`: `languagesUpdatedAt === null` oppure `diffDays(today, languagesUpdatedAt) > 7`. Il catch sull'errore API logga su stderr e torna la cache.

- [ ] **Step 4: Verifica che passi**

Run: `npm test -- tests/fetchLanguages.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/fetchLanguages.ts tests/fetchLanguages.test.ts
git commit -m "feat: languages fetch with weekly cache"
```

---

### Task 7: Generazione procedurale oltre il catalogo

**Files:**
- Create: `src/generate.ts`
- Test: `tests/generate.test.ts`

**Interfaces:**
- Consumes: `RoomDef`, `Milestone` da Task 5; `QuestState` da Task 2.
- Produces:

```ts
export function proceduralRooms(count: number, seed: number): RoomDef[];
export function seedFrom(state: QuestState): number; // hash deterministico di startedAt+unlockedRooms.length
```

- [ ] **Step 1: Test — determinismo e progressione**

Assert: `proceduralRooms(5, 42)` chiamata due volte produce array `toEqual`; soglie strettamente crescenti rispetto alla camere precedente dello stesso `kind`; `seedFrom` stesso stato → stesso numero, stato con `unlockedRooms` più lunga → numero diverso.

- [ ] **Step 2: Verifica che fallisca**

Run: `npm test -- tests/generate.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa `src/generate.ts`**

PRNG mulberry32 con `seed`. Ogni camera procedurale ripete gli stessi tre `kind` del catalogo con soglia = ultima soglia del kind nel catalogo × (1 + passo del PRNG) arrotondata al successivo multiplo "round" (100 per contributi, 10 per streak, 2 per linguaggi). `title` generato da due liste (aggettivi + stanze: "Cripta", "Sotterraneo", "Santuario"… × "dimenticata", "ardente", "profonda"…), sprite scelto a rotazione.

- [ ] **Step 4: Verifica che passi**

Run: `npm test -- tests/generate.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/generate.ts tests/generate.test.ts
git commit -m "feat: deterministic procedural rooms"
```

---

### Task 8: Mappa — sblocco, layout e camera

**Files:**
- Create: `src/map.ts`
- Test: `tests/map.test.ts`

**Interfaces:**
- Consumes: `CATALOG`/`firstUnlocked` (Task 5), `proceduralRooms`/`seedFrom` (Task 7), `QuestState` (Task 2).
- Produces:

```ts
export interface MapUpdate {
  state: QuestState;
  newlyUnlocked: RoomDef[];
}
export function advanceMap(
  state: QuestState | undefined,
  metrics: { totalContributions: number; peakStreak: number; languageCount: number },
  today: string,
): MapUpdate;
```

- [ ] **Step 1: Test — sblocco, posizionamento, determinismo, primo run dallo storico**

Assert:
- Stato vuoto + metriche da veteran (es. totalContributions 750, peakStreak 40, languages 6) → `newlyUnlocked` contiene `ingresso`, `tesoro`, `fiamma`, `cinque-elementi` (tutte le sbloccabili), in ordine di catalogo.
- Ogni nuova camera riceve `(x, y)` adiacente a una camera esistente (piena cella di 40px, nessuna sovrapposizione: `map` non ha due record con stesso `(x,y)`).
- Chiamata ripetuta con stesso stato e metriche → `MapUpdate` identico.
- Stato già aggiornato + stesse metriche → `newlyUnlocked` vuoto.
- Dopo l'esaurimento del catalogo (`unlockedRooms.length === CATALOG.length`), la prossima chiamata che aggiunge camere ne preleva da `proceduralRooms`.

- [ ] **Step 2: Verifica che fallisca**

Run: `npm test -- tests/map.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa `src/map.ts`**

`advanceMap`: carica/crea lo stato (`startedAt: today`), calcola le metriche su tutte le `RoomDef` candidate (catalogo +, se serve, `proceduralRooms` in overflow), sblocca in ordine quelle con `firstUnlocked` non ancora in `unlockedRooms`, posiziona ogni nuova camera adiacente (nord/est/sud/ovest libero, scelto col seed di `seedFrom`), aggiorna `totalContributions`/`peakStreak`/`languages`/`languagesUpdatedAt` nello stato. Il posizionamento è l'unico punto che tocca `map`.

- [ ] **Step 4: Verifica che passi**

Run: `npm test -- tests/map.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/map.ts tests/map.test.ts
git commit -m "feat: map advance, layout and camera"
```

---

### Task 9: Render SVG pixel-art e luci

**Files:**
- Create: `src/render.ts`, `src/sprites.ts`
- Test: `tests/render.test.ts`

**Interfaces:**
- Consumes: `QuestState`, `RoomDef` (Tasks 2, 5, 8), `daysSinceLastContribution` (Task 4).
- Produces:

```ts
export function renderMapSvg(state: QuestState, defs: Map<string, RoomDef>, daysSince: number | undefined, today: string): string;
export function svgContentHash(svg: string): string;
```

- [ ] **Step 1: Test — cosa deve avere l'SVG per forza**

Assert su `renderMapSvg`:
- radice `<svg` con `viewBox` **fisso** (es. `0 0 640 320`) qualunque sia `map.length`.
- ogni camera in `unlockedRooms` compare con il suo sprite; le camere adiacenti non sbloccate compaiono come outline tratteggiata + `🔒`-pixel; il resto è nebbia (pattern di rettangoli dither).
- `dimming`: con `daysSince = 0` le stanze hanno `opacity` piena; con `daysSince ≥ 5` un gruppo `data-dim="true"` avvolge la scena con un rettangolo scuro semitrasparente; `daysSince = undefined` = mai contribuito → stesso dim.
- la percentuale: mentre `unlockedRooms.length < CATALOG.length` la scritta contiene `esplorato`; dopo, contiene `camere aperte: N`.
- `svgContentHash` è stabile a parità di input.

- [ ] **Step 2: Verifica che fallisca**

Run: `npm test -- tests/render.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa `src/render.ts` e `src/sprites.ts`**

`src/sprites.ts`: disegno pixel via rettangoli con `shape-rendering="crispEdges"` — una funzione per sprite (`chest`, `flame`, `door`, `book`, `crown`, `lock`, `fog-tile`) che torna stringa SVG, palette scura su `#1a1a2e` come nel mockup scelto. `src/render.ts`: calcola il bounding box delle camere, centra la camera più recente (ultima di `unlockedRooms`) nel viewBox fisso, disegna camere e nebbia, in fondo la status line (`34% del dungeon esplorato` / `camere aperte: N`), dim group secondo `daysSince`. `svgContentHash` = hash FNV-1a esadecimale del contenuto.

- [ ] **Step 4: Verifica che passi**

Run: `npm test -- tests/render.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/render.ts src/sprites.ts tests/render.test.ts
git commit -m "feat: pixel-art dungeon renderer with dim state"
```

---

### Task 10: README block e config

**Files:**
- Create: `src/readme.ts`, `src/config.ts`
- Test: `tests/readme.test.ts`, `tests/config.test.ts`

**Interfaces:**
- Consumes: SVG di Task 9.
- Produces:

```ts
export const MARKER_START = "<!-- pushquest:start -->";
export const MARKER_END = "<!-- pushquest:end -->";
export function renderBlock(svgPath: string, label: string): string;   // immagine + status label
export function updateReadme(old: string, block: string): string;      // replace tra marker o append
export function loadConfig(yamlPath: string | undefined, inputs: Record<string, string>): {
  palette: Record<string, string>;
  blockPosition: "top" | "bottom";
};
```

- [ ] **Step 1: Test — marker, idempotenza, config opzionale**

`updateReadme`: (a) README senza marker → blocco appeso in fondo; (b) con marker → contenuto tra loro rimpiazzato, resto intatto; (c) due chiamate consecutive con lo stesso blocco → README identico (no duplicati). `loadConfig`: file assente → default; `pushquest.yml` con `palette: {wall: "#123456"}` → override; input `block_position: top` → top.

- [ ] **Step 2: Verifica che fallisca**

Run: `npm test -- tests/readme.test.ts tests/config.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa `src/readme.ts` e `src/config.ts`**

Struttura speculare a `commitchi/src/readme.ts` e `commitchi/src/config.ts` (parse `yaml` con default sicuri, palette merge, blockPosition top|bottom).

- [ ] **Step 4: Verifica che passi**

Run: `npm test -- tests/readme.test.ts tests/config.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/readme.ts src/config.ts tests/readme.test.ts tests/config.test.ts
git commit -m "feat: readme block and optional config"
```

---

### Task 11: Orchestrazione (index.ts) e installazione

**Files:**
- Create: `src/index.ts` (riempie lo stub), `README.md`
- Modify: `action.yml` (solo se serve un input extra)
- Test: `tests/index.test.ts`

**Interfaces:**
- Consumes: tutto il resto.
- Produces: `export async function run(env: NodeJS.ProcessEnv, fetchFn?: typeof fetch): Promise<void>` — firma identica a commitchi.

- [ ] **Step 1: Test — il run gioca la sequenza intera su file temporanei**

In un workspace temporaneo con `README.md` vuoto, `GITHUB_WORKSPACE`, `INPUT_TOKEN`, `GITHUB_REPOSITORY: "user/user"` e `fetch` mockato (storico + linguaggi): dopo `run(env, fakeFetch)` —
- `pushquest-state.json` esiste con `unlockedRooms.length ≥ 1`;
- `pushquest.svg` esiste e contiene `<svg`;
- `README.md` contiene i marker e l'`<img>` dell'SVG;
- secondo `run` con stessi dati → nessun file cambia (idempotente, nessun commit);
- `git.ts` è copiato da `commitchi/src/git.ts` (funzioni `syncFromOrigin`, `commitIfChanged` adattate al messaggio `chore(pushquest): update map [skip ci]`); nel test `syncFromOrigin` viene bypassato (workspace non-git è tollerato con warning, come in commitchi).

- [ ] **Step 2: Verifica che fallisca**

Run: `npm test -- tests/index.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementa `src/index.ts`**

Sequenza (specchiata su `commitchi/src/index.ts`): `syncFromOrigin` → `loadConfig` → login da `GITHUB_REPOSITORY` → `fetchDays` → metriche → `fetchLanguages` → `advanceMap` → carica `defs` (catalogo + procedurali per gli id in `map`) → `renderMapSvg` con `daysSinceLastContribution` → scrive solo i file cambiati (`README.md`, `pushquest.svg`, `pushquest-state.json`) → `commitIfChanged` se almeno uno è cambiato. Copia `src/git.ts` da commitchi.

- [ ] **Step 4: Verifica che passi tutto**

Run: `npm test && npm run typecheck && npm run build`
Expected: tutti PASS, `dist/index.cjs` rigenerato e **committato**.

- [ ] **Step 5: README del progetto e commit finale**

`README.md` del repo pushquest: installazione (workflow nel repo profilo con cron `47 6 * * *`, `uses: <owner>/pushquest@v1`, input `token`), note su coesistenza con commitchi (cron sfalsati), perdita di stato, configurazione. Commit:

```bash
git add -A
git commit -m "feat: wire up pushquest action"
```
