export type DistributionProfile = "uniform" | "tapered";

export interface LadderPlanInput {
  midPrice: number;
  spreadPct: number;
  depthBandPct: number;
  levelsPerSide: number;
  bidQuoteBudgetUsd: number;
  profile?: DistributionProfile;
}

export interface PlannedOrderLevel {
  side: "bid" | "ask";
  levelIndex: number;
  price: number;
  distanceFromMidPct: number;
  baseAmount: number;
  quoteNotionalUsd: number;
}

export interface LadderPlan {
  midPrice: number;
  bestBid: number;
  bestAsk: number;
  spreadPct: number;
  depthBandPct: number;
  profile: DistributionProfile;
  totalBidQuoteUsd: number;
  totalAskBaseTokens: number;
  totalAskQuoteUsd: number;
  bids: PlannedOrderLevel[];
  asks: PlannedOrderLevel[];
}

export interface ReadinessCheckInput {
  targetSpreadPct: number;
  bidBudgetUsd: number;
  askTokenValueUsd: number;
  usesTradeOnlyApiKeys: boolean;
  circulatingSupplyVerified: boolean;
  hasContractAuditOrReport: boolean;
}

export interface ReadinessCheckItem {
  id: string;
  label: string;
  status: "pass" | "warn";
  note: string;
}

export interface ReadinessReport {
  readyCount: number;
  totalChecks: number;
  checks: ReadinessCheckItem[];
}

/**
 * Generates a simple symmetric bid/ask order ladder within +/- depthBandPct
 * to help token teams visualize Day-1 USDT and token inventory requirements.
 */
export function generateOrderLadder(input: LadderPlanInput): LadderPlan {
  const {
    midPrice,
    spreadPct,
    depthBandPct,
    levelsPerSide,
    bidQuoteBudgetUsd,
    profile = "uniform",
  } = input;

  if (!Number.isFinite(midPrice) || midPrice <= 0) {
    throw new Error("midPrice must be positive.");
  }
  if (!Number.isFinite(spreadPct) || spreadPct <= 0 || spreadPct >= 20) {
    throw new Error("spreadPct must be between 0 and 20.");
  }
  if (!Number.isFinite(depthBandPct) || depthBandPct <= spreadPct / 2 || depthBandPct > 50) {
    throw new Error("depthBandPct must exceed spreadPct / 2 and be <= 50.");
  }
  if (!Number.isInteger(levelsPerSide) || levelsPerSide < 1 || levelsPerSide > 50) {
    throw new Error("levelsPerSide must be an integer between 1 and 50.");
  }
  if (!Number.isFinite(bidQuoteBudgetUsd) || bidQuoteBudgetUsd <= 0) {
    throw new Error("bidQuoteBudgetUsd must be positive.");
  }

  const halfSpreadPct = spreadPct / 2;
  const stepPct =
    levelsPerSide === 1 ? 0 : (depthBandPct - halfSpreadPct) / (levelsPerSide - 1);

  const rawWeights = Array.from({ length: levelsPerSide }, (_, idx) =>
    profile === "tapered" ? 1 / (1 + idx * 0.35) : 1
  );
  const weightSum = rawWeights.reduce((acc, w) => acc + w, 0);
  const weights = rawWeights.map((w) => w / weightSum);

  const bids: PlannedOrderLevel[] = [];
  const asks: PlannedOrderLevel[] = [];
  let totalAskBaseTokens = 0;
  let totalAskQuoteUsd = 0;

  for (let i = 0; i < levelsPerSide; i++) {
    const distPct = halfSpreadPct + stepPct * i;
    const quoteNotionalUsd = bidQuoteBudgetUsd * weights[i];

    const bidPrice = midPrice * (1 - distPct / 100);
    const bidBase = quoteNotionalUsd / bidPrice;
    bids.push({
      side: "bid",
      levelIndex: i + 1,
      price: bidPrice,
      distanceFromMidPct: -distPct,
      baseAmount: bidBase,
      quoteNotionalUsd,
    });

    const askPrice = midPrice * (1 + distPct / 100);
    const askBase = quoteNotionalUsd / askPrice;
    totalAskBaseTokens += askBase;
    totalAskQuoteUsd += askBase * askPrice;
    asks.push({
      side: "ask",
      levelIndex: i + 1,
      price: askPrice,
      distanceFromMidPct: distPct,
      baseAmount: askBase,
      quoteNotionalUsd: askBase * askPrice,
    });
  }

  return {
    midPrice,
    bestBid: bids[0].price,
    bestAsk: asks[0].price,
    spreadPct,
    depthBandPct,
    profile,
    totalBidQuoteUsd: bidQuoteBudgetUsd,
    totalAskBaseTokens,
    totalAskQuoteUsd,
    bids,
    asks,
  };
}

export function formatLadderCsv(plan: LadderPlan): string {
  const header = "side,level,price,distance_pct,base_amount,quote_usd";
  const rows = [...plan.bids, ...plan.asks].map(
    (lvl) =>
      `${lvl.side},${lvl.levelIndex},${lvl.price.toFixed(6)},${lvl.distanceFromMidPct.toFixed(3)},${lvl.baseAmount.toFixed(4)},${lvl.quoteNotionalUsd.toFixed(2)}`
  );
  return [header, ...rows].join("\n");
}

/**
 * Evaluates standard operational readiness items before a CEX spot launch.
 */
export function evaluateReadinessChecklist(input: ReadinessCheckInput): ReadinessReport {
  const ratio =
    input.bidBudgetUsd > 0 ? input.askTokenValueUsd / input.bidBudgetUsd : 0;

  const checks: ReadinessCheckItem[] = [
    {
      id: "spread_target",
      label: "Tight Inside Spread Target",
      status: input.targetSpreadPct <= 0.5 ? "pass" : "warn",
      note:
        input.targetSpreadPct <= 0.5
          ? `Target spread (${input.targetSpreadPct.toFixed(2)}%) keeps initial slippage controlled.`
          : `Target spread (${input.targetSpreadPct.toFixed(2)}%) is wide; consider <= 0.50% for healthy spot execution.`,
    },
    {
      id: "inventory_balance",
      label: "Two-Sided Bid/Ask Balance",
      status: ratio >= 0.7 && ratio <= 1.4 ? "pass" : "warn",
      note:
        ratio >= 0.7 && ratio <= 1.4
          ? "Quote USDT and base token inventory are balanced near 1:1."
          : "Bid USDT vs. Ask token value is skewed; imbalanced books invite sharp Day-1 volatility.",
    },
    {
      id: "trade_only_custody",
      label: "Trade-Only API Custody",
      status: input.usesTradeOnlyApiKeys ? "pass" : "warn",
      note: input.usesTradeOnlyApiKeys
        ? "Withdrawals disabled; funds remain under project control."
        : "Enable trade-only API permissions with withdrawals disabled before connecting liquidity bots.",
    },
    {
      id: "supply_transparency",
      label: "Circulating Supply Disclosure",
      status: input.circulatingSupplyVerified ? "pass" : "warn",
      note: input.circulatingSupplyVerified
        ? "Unlock schedule and circulating supply figures prepared for exchange review."
        : "Finalize unlock schedule and circulating supply docs before submitting CEX applications.",
    },
    {
      id: "security_audit",
      label: "Smart Contract Review",
      status: input.hasContractAuditOrReport ? "pass" : "warn",
      note: input.hasContractAuditOrReport
        ? "Contract verification / security report ready for venue due diligence."
        : "Most exchanges request verified contracts or an independent audit report during listing review.",
    },
  ];

  const readyCount = checks.filter((c) => c.status === "pass").length;
  return { readyCount, totalChecks: checks.length, checks };
}
