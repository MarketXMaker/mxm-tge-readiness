#!/usr/bin/env node
import {
  evaluateReadinessChecklist,
  formatLadderCsv,
  generateOrderLadder,
  type DistributionProfile,
} from "./index.js";

function printHelp(): void {
  console.log(`@marketxmaker/tge-readiness — Pre-Listing Order Ladder & Readiness CLI

Usage:
  mxm-tge-readiness --mid 0.10 --spread 0.30 --band 2 --levels 6 --budget 10000 [--profile uniform|tapered] [--format table|json|csv]
  mxm-tge-readiness --checklist --spread 0.30 --budget 10000 --ask-value 10000

Options:
  --mid <price>        Planned opening mid-price in USD (default: 0.10)
  --spread <pct>       Target bid-ask spread percentage (default: 0.30)
  --band <pct>         Book band percentage +/- around mid (default: 2)
  --levels <count>     Price levels per side (default: 6)
  --budget <usd>       Bid-side quote budget in USD (default: 10000)
  --profile <mode>     uniform or tapered (default: uniform)
  --format <type>      table, json, or csv (default: table)
  --checklist          Print pre-listing readiness checklist evaluation
  --ask-value <usd>    Planned ask token USD value for checklist balance check
  -h, --help           Show help

Interactive TGE simulator, Exchange Index, & Direct CEX Listings:
  https://marketxmaker.com/chart-studio
  https://marketxmaker.com/exchanges
  https://marketxmaker.com/cex-listings`);
}

function getArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : undefined;
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.includes("-h") || args.includes("--help")) {
    printHelp();
    process.exit(0);
  }

  const midPrice = Number(getArg(args, "--mid") ?? "0.10");
  const spreadPct = Number(getArg(args, "--spread") ?? "0.30");
  const depthBandPct = Number(getArg(args, "--band") ?? "2");
  const levelsPerSide = Number(getArg(args, "--levels") ?? "6");
  const bidQuoteBudgetUsd = Number(getArg(args, "--budget") ?? "10000");
  const profile = (getArg(args, "--profile")?.toLowerCase() ?? "uniform") as DistributionProfile;
  const format = (getArg(args, "--format")?.toLowerCase() ?? "table") as "table" | "json" | "csv";
  const checklistMode = args.includes("--checklist");

  if (checklistMode) {
    const askTokenValueUsd = Number(getArg(args, "--ask-value") ?? String(bidQuoteBudgetUsd));
    const report = evaluateReadinessChecklist({
      targetSpreadPct: spreadPct,
      bidBudgetUsd: bidQuoteBudgetUsd,
      askTokenValueUsd,
      usesTradeOnlyApiKeys: true,
      circulatingSupplyVerified: true,
      hasContractAuditOrReport: true,
    });
    if (format === "json") {
      console.log(JSON.stringify(report, null, 2));
      return;
    }
    console.log(`\nMXM Pre-Listing Readiness (${report.readyCount}/${report.totalChecks} checks passing)`);
    console.log("────────────────────────────────────────────────────────");
    for (const c of report.checks) {
      const icon = c.status === "pass" ? "[PASS]" : "[WARN]";
      console.log(`  ${icon} ${c.label}: ${c.note}`);
    }
    console.log("────────────────────────────────────────────────────────");
    console.log("Direct CEX Listing Advisory: https://marketxmaker.com/cex-listings\n");
    return;
  }

  const plan = generateOrderLadder({
    midPrice,
    spreadPct,
    depthBandPct,
    levelsPerSide,
    bidQuoteBudgetUsd,
    profile,
  });

  if (format === "json") {
    console.log(JSON.stringify(plan, null, 2));
    return;
  }
  if (format === "csv") {
    console.log(formatLadderCsv(plan));
    return;
  }

  console.log(`\nMXM TGE Order Ladder Plan (${plan.profile}, ±${plan.depthBandPct}% band)`);
  console.log("────────────────────────────────────────────────────────");
  console.log(`  Mid Price       : $${plan.midPrice.toFixed(6)}`);
  console.log(`  Best Bid / Ask  : $${plan.bestBid.toFixed(6)} / $${plan.bestAsk.toFixed(6)} (${plan.spreadPct.toFixed(2)}% spread)`);
  console.log(`  Bid Budget      : $${plan.totalBidQuoteUsd.toLocaleString("en-US", { maximumFractionDigits: 2 })} USDT`);
  console.log(`  Ask Inventory   : ${plan.totalAskBaseTokens.toLocaleString("en-US", { maximumFractionDigits: 2 })} tokens (~$${plan.totalAskQuoteUsd.toLocaleString("en-US", { maximumFractionDigits: 2 })})`);
  console.log("────────────────────────────────────────────────────────");
  console.log("  Bids:");
  for (const b of plan.bids) {
    console.log(`    L${b.levelIndex}  $${b.price.toFixed(6)} (${b.distanceFromMidPct.toFixed(2)}%)  |  $${b.quoteNotionalUsd.toFixed(2)} (${b.baseAmount.toFixed(2)} base)`);
  }
  console.log("  Asks:");
  for (const a of plan.asks) {
    console.log(`    L${a.levelIndex}  $${a.price.toFixed(6)} (+${a.distanceFromMidPct.toFixed(2)}%) |  $${a.quoteNotionalUsd.toFixed(2)} (${a.baseAmount.toFixed(2)} base)`);
  }
  console.log("────────────────────────────────────────────────────────");
  console.log("Interactive Chart Studio: https://marketxmaker.com/chart-studio");
  console.log("Direct CEX Listings:      https://marketxmaker.com/cex-listings\n");
}

main();
