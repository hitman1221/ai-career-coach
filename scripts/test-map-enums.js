// Quick test harness for mapping AI-provided strings to Prisma enum values

const mapDemandLevel = (val) => {
  if (val === null || val === undefined) return undefined;
  const v = String(val).trim().toUpperCase();
  if (v.startsWith("HIGH")) return "HIGH";
  if (v.includes("MED") || v === "M" || v === "MODERATE") return "MEDIUM";
  if (v.startsWith("LOW")) return "LOW";
  return undefined;
};

const mapMarketOutlook = (val) => {
  if (val === null || val === undefined) return undefined;
  const v = String(val).trim().toUpperCase();
  if (v.startsWith("POS")) return "POSITIVE";
  if (v.startsWith("NEU")) return "NEUTRAL";
  if (v.startsWith("NEG")) return "NEGATIVE";
  return undefined;
};

const tests = [
  { d: "High", m: "Positive" },
  { d: "high", m: "positive" },
  { d: "HIGH", m: "POSITIVE" },
  { d: "Medium", m: "Neutral" },
  { d: "medium", m: "NEUTRAL" },
  { d: "Low", m: "Negative" },
  { d: "low", m: "negative" },
  { d: "Very High", m: "Strongly Positive" },
  { d: "HIGHEST", m: "POS" },
  { d: "", m: "" },
  { d: null, m: null },
  { d: "unknown", m: "mixed" },
];

const results = tests.map((t) => ({
  input: t,
  demandMapped: mapDemandLevel(t.d),
  marketMapped: mapMarketOutlook(t.m),
}));

console.log(JSON.stringify(results, null, 2));
process.exit(0);
