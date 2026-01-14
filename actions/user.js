"use server";

import { db } from "@/lib/prisma";
import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { generateAIInsights } from "./dashboard";

export async function updateUser(data) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
  });

  if (!user) throw new Error("User not found");

  try {
    // Start a transaction to handle both operations
    const result = await db.$transaction(
      async (tx) => {
        // First check if industry exists
        let industryInsight = await tx.industryInsight.findUnique({
          where: {
            industry: data.industry,
          },
        });

        // If industry doesn't exist, create it with default values
        if (!industryInsight) {
          const insights = await generateAIInsights(data.industry);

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
            industry: data.industry,
            salaryRanges: Array.isArray(insights.salaryRanges) ? insights.salaryRanges : [],
            growthRate: parseGrowthRate(insights.growthRate),
            demandLevel: normalizeDemandLevel(insights.demandLevel),
            topSkills: Array.isArray(insights.topSkills) ? insights.topSkills : [],
            marketOutlook: normalizeMarketOutlook(insights.marketOutlook),
            keyTrends: Array.isArray(insights.keyTrends) ? insights.keyTrends : [],
            recommendedSkills: Array.isArray(insights.recommendedSkills) ? insights.recommendedSkills : [],
            nextUpdate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          };

          industryInsight = await tx.industryInsight.create({
            data: normalized,
          });
        }

        // Now update the user
        const updatedUser = await tx.user.update({
          where: {
            id: user.id,
          },
          data: {
            industry: data.industry,
            experience: data.experience,
            bio: data.bio,
            skills: data.skills,
          },
        });

        return { updatedUser, industryInsight };
      },
      {
        timeout: 50000, // default: 5000
      }
    );

    revalidatePath("/");
    return result.user;
  } catch (error) {
    console.error("Error updating user and industry:", error.message);
  
  }
}

export async function getUserOnboardingStatus() {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
  });

  if (!user) throw new Error("User not found");

  try {
    const user = await db.user.findUnique({
      where: {
        clerkUserId: userId,
      },
      select: {
        industry: true,
      },
    });

    return {
      isOnboarded: !!user?.industry,
    };
  } catch (error) {
    console.error("Error checking onboarding status:", error);
    throw new Error("Failed to check onboarding status");
  }
}
