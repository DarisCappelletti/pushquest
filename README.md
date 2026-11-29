# 🗺️ Pushquest

A pixel-art dungeon that lives in your GitHub profile README. The map starts
in fog and grows as you hit milestones — 100 contributions, a 30-day streak,
new languages used — room by room, like a video game. It never gets smaller:
stop committing and the torches dim until you come back.

## The map

Three moments of the same adventure, rendered by the engine the Action uses
(`npm run gallery` regenerates them):

**Beginning** — the fog lifts after your first steps:

![beginning of the dungeon](docs/previews/beginning.svg)

**Deep in the dungeon** — trophies, the opening log and the next door:

![deep dungeon](docs/previews/deep-dungeon.svg)

**Dark days** — after 12 silent days the torches dim, the rooms stay yours:

![dark days](docs/previews/dark-days.svg)

## Install

1. **Profile repository**: make a public repo named exactly
   `<username>/<username>` with a `README.md` (GitHub shows it on your
   profile). Enable "Private contributions" in your profile settings so
   private work counts.
2. **Add the workflow**: create `.github/workflows/pushquest.yml` with:

   ```yaml
   name: Pushquest
   on:
     schedule:
       - cron: "47 6 * * *"
     workflow_dispatch:

   permissions:
     contents: write

   jobs:
     update:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v4
         - uses: <owner>/pushquest@v1
           with:
             token: ${{ secrets.GITHUB_TOKEN }}
   ```

3. **Run it once** (Actions tab → Pushquest → Run workflow). The dungeon
   reveals itself in your README — the full contribution history counts — and
   updates every morning at 06:47 UTC.

## Living alongside Commitchi

Pushquest and Commitchi can share the same profile README: each keeps its own
marker block (`<!-- pushquest:start -->` / `<!-- commitchi:start -->`), and
their crons are staggered (06:23 vs 06:47 UTC) so their diary commits never
collide.

## How it works

- **Milestones**: contributions from the GitHub contribution graph (commits,
  PRs, issues, reviews — a "green day"). The catalog unlocks the entrance,
  the treasure room (100 contributions), the flame (30-day streak), the five
  elements (5 languages) and more; past the catalog, procedural rooms keep
  the dungeon growing forever, deterministically.
- **Languages**: fetched from your owned repositories via GraphQL, cached in
  state and refreshed weekly.
- **The map never loses progress**: after 5 days without contributions the
  scene dims ("il tempo passa…") but rooms stay open. Delete
  `pushquest-state.json` and the map rebuilds from your contribution history.
- **Diary commits**: the workflow commits to your profile repo daily. If
  GitHub auto-disables it (after ~60 days of inactivity on other repos, this
  one stays active thanks to those commits), re-enable from the Actions tab.

## Configuration

Optional `pushquest.yml` in your profile repo: sprite palette override and
block position (`top`/`bottom`).

## Development

```bash
npm install
npm test        # vitest
npm run build   # esbuild → dist/index.cjs (committed, the Action runs it)
npm run gallery # regenerate docs/previews/*.svg (the README cards)
npm run typecheck
```
