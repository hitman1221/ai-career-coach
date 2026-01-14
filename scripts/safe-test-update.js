// Safe test: update then restore one IndustryInsight record
const { PrismaClient } = require("@prisma/client");
const db = new PrismaClient();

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

(async () => {
  let original = null;
  try {
    const first = await db.industryInsight.findFirst({ select: { industry: true } });
    const industry = process.env.TEST_INDUSTRY || (first && first.industry);
    if (!industry) {
      console.error("No IndustryInsight records found. Aborting.");
      await db.$disconnect();
      process.exit(1);
    }

    original = await db.industryInsight.findUnique({ where: { industry } });
    if (!original) {
      console.error(`IndustryInsight not found for industry=${industry}`);
      await db.$disconnect();
      process.exit(1);
    }

    console.log(`Testing update for industry=${industry}. Will restore original after test.`);

    const insights = {
      salaryRanges: [
        { role: "Blockchain Developer", min: 120000, max: 200000, median: 160000, location: "Remote/Global" },
        { role: "Solidity Engineer", min: 130000, max: 220000, median: 175000, location: "United States" },
      ],
      growthRate: 28.5,
      demandLevel: "High",
      topSkills: ["Solidity", "Rust", "Cryptography"],
      marketOutlook: "Positive",
      keyTrends: ["Layer 2 Scaling", "RWA Tokenization"],
      recommendedSkills: ["Zero-Knowledge Proofs", "Go Programming"],
    };

    const data = {
      salaryRanges: insights.salaryRanges,
      growthRate: insights.growthRate,
      demandLevel: mapDemandLevel(insights.demandLevel),
      topSkills: insights.topSkills,
      marketOutlook: mapMarketOutlook(insights.marketOutlook),
      keyTrends: insights.keyTrends,
      recommendedSkills: insights.recommendedSkills,
      lastUpdated: new Date(),
      nextUpdate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    };

    const updated = await db.industryInsight.update({ where: { industry }, data });
    console.log("Update successful. Updated record:", { industry: updated.industry, demandLevel: updated.demandLevel, marketOutlook: updated.marketOutlook });
  } catch (err) {
    console.error("Error during test update:", err);
  } finally {
    if (original) {
      try {
        await db.industryInsight.update({
          where: { industry: original.industry },
          data: {
            salaryRanges: original.salaryRanges,
            growthRate: original.growthRate,
            demandLevel: original.demandLevel,
            topSkills: original.topSkills,
            marketOutlook: original.marketOutlook,
            keyTrends: original.keyTrends,
            recommendedSkills: original.recommendedSkills,
            lastUpdated: original.lastUpdated,
            nextUpdate: original.nextUpdate,
          },
        });
        console.log("Original record restored.");
      } catch (restoreErr) {
        console.error("Failed to restore original record:", restoreErr);
      }
    }
    await db.$disconnect();
    process.exit(0);
  }
})();
