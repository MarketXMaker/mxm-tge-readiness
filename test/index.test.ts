import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateReadinessChecklist,
  formatLadderCsv,
  generateOrderLadder,
} from "../src/index.js";

test("generateOrderLadder preserves bid budget and spread symmetry", () => {
  const plan = generateOrderLadder({
    midPrice: 1,
    spreadPct: 0.4,
    depthBandPct: 2,
    levelsPerSide: 5,
    bidQuoteBudgetUsd: 10_000,
    profile: "tapered",
  });

  assert.ok(Math.abs(plan.bestBid - 0.998) < 1e-9);
  assert.ok(Math.abs(plan.bestAsk - 1.002) < 1e-9);
  const bidSum = plan.bids.reduce((acc, b) => acc + b.quoteNotionalUsd, 0);
  assert.ok(Math.abs(bidSum - 10_000) < 1e-6);
  assert.equal(plan.bids.length, 5);
  assert.equal(plan.asks.length, 5);
});

test("formatLadderCsv emits header and bid+ask rows", () => {
  const plan = generateOrderLadder({
    midPrice: 0.5,
    spreadPct: 0.2,
    depthBandPct: 2,
    levelsPerSide: 3,
    bidQuoteBudgetUsd: 3000,
  });
  const lines = formatLadderCsv(plan).split("\n");
  assert.equal(lines.length, 7);
  assert.ok(lines[0].startsWith("side,level,price"));
});

test("evaluateReadinessChecklist flags wide spread and skewed inventory", () => {
  const report = evaluateReadinessChecklist({
    targetSpreadPct: 1.2,
    bidBudgetUsd: 10_000,
    askTokenValueUsd: 2_000,
    usesTradeOnlyApiKeys: false,
    circulatingSupplyVerified: true,
    hasContractAuditOrReport: true,
  });
  assert.equal(report.totalChecks, 5);
  assert.equal(report.readyCount, 2);
});
