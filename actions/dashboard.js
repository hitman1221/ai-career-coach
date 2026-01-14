"use server";

import { db } from "@/lib/prisma";
import { auth } from "@clerk/nextjs/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-3-flash-preview" });

export const generateAIInsights = async (industry) => {
  const prompt = `
          Analyze the current state of the ${industry} industry and provide insights in ONLY the following JSON format without any additional notes or explanations:
          {
            "salaryRanges": [
              { "role": "string", "min": number, "max": number, "median": number, "location": "string" }
            ],
            "growthRate": number,
            "demandLevel": "High" | "Medium" | "Low",
            "topSkills": ["skill1", "skill2"],
            "marketOutlook": "Positive" | "Neutral" | "Negative",
            "keyTrends": ["trend1", "trend2"],
            "recommendedSkills": ["skill1", "skill2"]
          }
          
          IMPORTANT: Return ONLY the JSON. No additional text, notes, or markdown formatting.
          Include at least 5 common roles for salary ranges.
          Growth rate should be a percentage.
          Include at least 5 skills and trends.
        `;

  const result = await model.generateContent(prompt);
  const response = result.response;
  const text = response.text();
  const cleanedText = text.replace(/```(?:json)?\n?/g, "").trim();

  return JSON.parse(cleanedText);
};

export async function getIndustryInsights() {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
    include: {
      industryInsight: true,
    },
  });

  if (!user) throw new Error("User not found");

  // If no insights exist, generate them
  if (!user.industryInsight) {
    const insights = await generateAIInsights(user.industry);

    const normalizeDemandLevel = (val) => {
      if (!val) return "MEDIUM";
      const s = String(val).toUpperCase();
      if (s.includes("HIGH")) return "HIGH";
      if (s.includes("LOW")) return "LOW";
      return "MEDIUM";
    };

    const normalizeMarketOutlook = (val) => {
      if (!val) return "NEUTRAL";
      const s = String(val).toUpperCase();
      if (s.includes("POSITIVE")) return "POSITIVE";
      if (s.includes("NEGATIVE")) return "NEGATIVE";
      return "NEUTRAL";
    };

    const parseGrowthRate = (val) => {
      if (val === undefined || val === null) return 0;
      if (typeof val === "number") return val;
      const s = String(val).replace("%", "").trim();
      const n = parseFloat(s);
      return Number.isFinite(n) ? n : 0;
    };

    const normalized = {
      industry: user.industry,
      salaryRanges: Array.isArray(insights.salaryRanges) ? insights.salaryRanges : [],
      growthRate: parseGrowthRate(insights.growthRate),
      demandLevel: normalizeDemandLevel(insights.demandLevel),
      topSkills: Array.isArray(insights.topSkills) ? insights.topSkills : [],
      marketOutlook: normalizeMarketOutlook(insights.marketOutlook),
      keyTrends: Array.isArray(insights.keyTrends) ? insights.keyTrends : [],
      recommendedSkills: Array.isArray(insights.recommendedSkills) ? insights.recommendedSkills : [],
      nextUpdate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    };

    const industryInsight = await db.industryInsight.create({
      data: normalized,
    });

    return industryInsight;
  }

  return user.industryInsight;
}
