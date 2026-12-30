# Marketscreener / Pulse Dashboard

The static dashboard reads market snapshots from `data.json`. To preview the
same set of files GitHub Pages serves, run this from the repository root with
Node.js 22 and Python 3:

```sh
site="$(mktemp -d)/site"
node scripts/stage-pages.mjs "$site"
python3 -m http.server 8787 --bind 127.0.0.1 --directory "$site"
```

Open `http://127.0.0.1:8787`. Use `npm test` for a market-data mock build and
smoke checks; the mock build does not overwrite the checked-in snapshot.
After a change to `index.html`, `app.js`, `chat.js`, the manifest, or the
icons, run `npm run build:shell`. `npm ci` points Git at `.githooks`, so a
commit rewrites that hash and stops if the files still need staging. The
deploy step runs the same smoke check before it packages the site.

The universe is the S&P 500, the Nasdaq 100 and the DAX. Relative strength
is ranked separately for the US and for Europe. A ticker opens a detail
card with EMA9, a tight base, drying volume, anchored VWAP and Yahoo
fundamentals. The Marktlage tab sits second and reads money supply, yields, the Fed funds future and the ECB from the snapshot. The Krypto tab opens with a daily reading: breadth, US spot ETF flows, OKX liquidations, open interest, macro tiles and linked headlines. The On-Chain block adds MVRV, exchange reserve and net flow, supply in profit, realized losses, the stablecoin supply ratio, Bitfinex longs and the weekly MACD. Wallet cohorts and exchange stablecoin balances have no free daily source and are listed as gaps. It also shows dominance, market cap without Bitcoin, Fear and Greed, and Bitcoin, Ether plus ten altcoins with a seven-day market-cap change as a flow hint. The crypto screener lists the 40 largest coins. Playbook texts live on playbook-martin.html, playbook-qulla.html and playbook-gcr.html. Token unlock
dates have no free source; circulating supply against total supply is only
a dilution hint. The episodic backtest subtracts 0.1R per trade and cannot
include delisted names, so it stays limited to today's index members.

The screener tab **Episodic Pivot** lists gaps of at least 10% from the
snapshot, with the buy stop at the gap day's high and the sell stop at its
low. A second card on the Qullamaggie section opens the same tab. The
backtest is a daily stand-in for the first 30-minute candle: it fills the
next session only if that high breaks. A gap through the sell stop is filled
at the open and can lose more than 1R. Trades that do not complete the hold
stay open and are left out of the win rate. It reports the plain gap rule
beside this site's approximations (volume at least 2× and a stop no wider
than 1.5× ADR). Kullamägi's blog states no numeric cap, only “big volume”
and the stop at the day's low. It is
not investment advice, and it covers this site's universe rather than every
US stock. Historical earnings beats are not in the snapshot; a row is marked
only when the forward earnings calendar is within three days.

The Fragen button answers from the loaded snapshot and, when a Gemini key is
saved in the browser, adds a short note from Gemini Flash-Lite. It asks with
web search first. The free tier does not include Google Search grounding, so
a rejection is answered again without search and the source line says so.
If Gemini 3.5 Flash-Lite is unavailable, the chat tries Gemini 3.1 Flash-Lite
and then the Flash-Lite alias. Each part names its source. `chat.js`
loads on the first open and is not part of the service-worker precache.

## Futures

ES and NQ use one quarterly contract (`ESZ26.CME` and the same pattern). The build picks the contract whose daily close matches the continuous bar on the cash-index date, within 0.15%. Day and week returns end at the NYSE cash close: 16:00 ET, or 13:00 ET on a half day. The July half day is July 3 only when both July 3 and July 4 are weekdays. Overnight is the move after that close, and only while the latest price is still that same contract. Around a quarterly roll the evening price is already the next contract, so overnight stays empty.

If no contract matches, the quote is marked `continuous`. When that miss falls in a roll week, the week return is left blank. Gold and silver stay on the continuous series and are labeled as such. Crude oil does too (`CLF27.NYM`); a detected roll blanks the week, and the day as well when the roll is on the last session. `meta.quoteExtra`, `meta.quoteMiss` and `meta.quoteFallback` count the extra Yahoo requests, missing candles, and real degradations. `meta.quoteRoll` counts an expected crude-oil roll and a foreign session that has not closed yet; the banner shows that as info and stays green. `meta.quoteSymbols` names the symbols behind a real fallback or an expected roll. `meta.sectionFallback` counts a chart, tape, or momentum map that could not be rebuilt and was kept from the previous file. The status banner and `verify-pages` warn when a miss, a real fallback, or a kept section is present. A failed `data.json` shows an error and retries; the built-in sample numbers appear only with `?demo=1`. Every upstream request aborts after 15 seconds. The 0.15% match stays tight on purpose: a near miss is safer as a visible fallback than as a wrong contract.

## GitHub Pages pipeline

- **A normal push to `main`** packages the current site and checked-in data
  without calling the market APIs.
- **A scheduled `update-data` run** happens on weekdays before the US open
  (12:00 and 13:00 UTC) and after the cash close (20:30 and 21:30 UTC), so
  winter and summer time are both covered. The stock filters use daily closes.
  The session script still skips weekends and NYSE holidays. A **manual** `update-data` run refreshes
  by default; uncheck **Refresh market data before deploying** to simply
  publish the current `main`. The optional `FINNHUB_KEY` and `TWELVE_DATA_KEY`
  secrets are available only to the data generator step. `GEMINI_API_KEY` is
  stored the same way and is not written into the public site. The chat reads
  a Gemini key only from the browser.
- A successful refresh validates `data.json` before committing a change.
  Packaging and deployment happen in the **same workflow**, since a push
  made with `GITHUB_TOKEN` does not start a new `push` workflow or a
  branch-source Pages build. An unchanged refresh still packages the current
  snapshot so it can recover a previously missed deployment.
- All publications share a queue. The workflow takes current `main` once
  it starts, uses the exact resulting commit for the artifact, and checks
  the tip again immediately before deploying. It skips a superseded
  artifact, and a refresh that loses a push race fails rather than rebasing
  generated data onto someone else's changes. Check the build log for the
  packaged commit and data digest; the workflow's event SHA may be older.
- The artifact contains only `index.html`, `app.js`, `chat.js`, `data.json`,
  `manifest.webmanifest`, `sw.js`, and the three PWA icons. `chat.js` loads
  when the Fragen button is opened. A failed
  generation or validation leaves the committed snapshot alone; a failed
  or skipped build does not replace the live site. A successful data commit
  can therefore be ahead of the live site after a later deployment failure.
- After deployment, the workflow retries the public `data.json` request
  until the bytes match the artifact or the retry limit is reached. The
  independent `verify-pages` schedule still checks age (72 hours during
  the extended market week, 96 hours otherwise), reports partial data,
  and warns when futures quotes missed a candle or used a fallback.
  To run the age check locally: `npm run verify:pages`.

## Rollout from `main` / `(root)` to GitHub Actions

1. Land these changes on `main` while **Settings → Pages → Build and
   deployment → Source** is still **Deploy from a branch**, with branch
   `main` and folder `/(root)`. Wait for any old `update-data` runs and
   branch-source Pages deployments to finish. The new workflow skips its
   native deployment while the Pages API reports `legacy`.
2. In **Settings → Pages → Build and deployment**, change **Source** to
   **GitHub Actions**. Use the existing workflow in this repository; don't
   add a starter workflow. If **Settings → Environments → `github-pages`**
   already has deployment protections, make sure it permits `main`.
   Required reviewers will hold scheduled deployments for approval.
3. Go to **Actions → update-data → Run workflow**, select `main`, and
   uncheck **Refresh market data before deploying** for the first publish
   if the committed snapshot is current. Leave it checked to generate new
   data first. Confirm the run's `build`, `deploy`, and `verify` jobs
   succeed, then open the environment URL. The `verify` job confirms the
   public endpoint serves the artifact's `data.json`; use **Actions →
   verify-pages → Run workflow** to check freshness separately.

If publication fails after a valid snapshot was committed, start a new
`update-data` run on `main` with the refresh option unchecked. This
republishes the latest snapshot without another market-data build.

### Rollback

Let any in-progress custom deployment finish, then set **Settings → Pages →
Build and deployment → Source** back to **Deploy from a branch**, select
`main` and `/(root)`, and click **Save**. Confirm that GitHub's branch-source
deployment completes. If it doesn't start automatically, make a regular
maintainer push to `main`. The static root and `.nojekyll` have been kept
intact, so no revert or data reset is required to switch sources. Scheduled
refreshes can still commit data in legacy mode, but their `GITHUB_TOKEN`
pushes will not deploy it until a regular push or a return to Actions
publishing.
