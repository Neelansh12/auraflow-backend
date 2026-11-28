import { generateAdvisorAnswer } from "../services/gemini.service";
import { getDashboardStats } from "../services/customer.service";
import { getCampaigns } from "../services/campaign.service";

async function buildContextSummary(ownerId: string): Promise<string> {
  const [stats, campaigns] = await Promise.all([getDashboardStats(ownerId), getCampaigns(ownerId)]);
  const tierInfo = Object.entries(stats.tierBreakdown)
    .map(([tier, count]) => `${tier}: ${count}`)
    .join(", ");
  const active    = campaigns.filter((c) => c.status === "ACTIVE").length;
  const completed = campaigns.filter((c) => c.status === "COMPLETED").length;
  return [
    `Total customers: ${stats.totalCustomers.toLocaleString()}`,
    `Total orders: ${stats.totalOrders.toLocaleString()}`,
    `Total revenue: INR ${stats.totalRevenue.toLocaleString()}`,
    `Average lifetime spend per customer: INR ${stats.avgSpend.toFixed(0)}`,
    `Inactive customers (90+ days no purchase): ${stats.inactiveCustomers.toLocaleString()}`,
    `Loyalty tier breakdown: ${tierInfo}`,
    `Total campaigns: ${campaigns.length} | Active: ${active} | Completed: ${completed}`,
  ].join("\n");
}

export async function askAdvisor(question: string, ownerId: string): Promise<string> {
  if (!question?.trim()) throw new Error("Question cannot be empty");
  const context = await buildContextSummary(ownerId);
  return generateAdvisorAnswer(question, context);
}
