# @marketxmaker/tge-readiness

Pre-listing CEX operational readiness checklist and symmetric Day-1 bid/ask order-ladder planner (`table`, `json`, `csv`) for token founders.

> For interactive candlestick & book simulation, exchange indexing, or direct CEX listing introductions, visit **[MXM Chart Studio](https://marketxmaker.com/chart-studio)**, **[Exchange Index](https://marketxmaker.com/exchanges)**, and **[Direct CEX Listings](https://marketxmaker.com/cex-listings)**.

---

## Features

- Generates balanced symmetric bid/ask price ladders within a target `±band%` around planned TGE mid-price (`uniform` or `tapered` weighting).
- Outputs USDT quote capital + base token inventory needed across levels in `table`, `json`, or `csv` format.
- Includes a quick pre-listing operational checklist (spread sanity, two-sided inventory balance, trade-only API readiness, circulating supply disclosure, contract verification).
- Zero runtime dependencies; runs offline locally.

## Quick Start

```bash
npm install
npm run build

# Generate a 6-level +/-2% Day-1 order ladder for a $10,000 bid budget
node dist/src/cli.js --mid 0.10 --spread 0.30 --band 2 --levels 6 --budget 10000

# Export as CSV
node dist/src/cli.js --mid 0.10 --spread 0.30 --band 2 --levels 6 --budget 10000 --format csv

# Run operational readiness check
node dist/src/cli.js --checklist --spread 0.30 --budget 10000 --ask-value 10000
```

## Library Usage

```ts
import { generateOrderLadder, formatLadderCsv } from "@marketxmaker/tge-readiness";

const plan = generateOrderLadder({
  midPrice: 0.25,
  spreadPct: 0.3,
  depthBandPct: 2,
  levelsPerSide: 8,
  bidQuoteBudgetUsd: 15_000,
  profile: "tapered",
});

console.log(formatLadderCsv(plan));
```

## Testing

```bash
npm test
```

## About MXM (Market X Maker)

- **Website:** [marketxmaker.com](https://marketxmaker.com)
- **Chart Studio:** [marketxmaker.com/chart-studio](https://marketxmaker.com/chart-studio)
- **Direct CEX Listings:** [marketxmaker.com/cex-listings](https://marketxmaker.com/cex-listings)
- **Telegram:** [@MXM_official](https://t.me/MXM_official)

## License

MIT © 2026 MXM — Market X Maker
