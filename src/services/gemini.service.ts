import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from "@google/generative-ai";
import { env } from "@/config/env";
import { logger } from "@/utils/logger";
import { Prompts } from "@/utils/promptBuilder";

const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);

// Cost optimization: Use Flash for everything — it's 10x cheaper than Pro
// and fast enough for all CRM use cases
const getModel = () =>
  genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    safetySettings: [
      { category: HarmCategory.HARM_CATEGORY_HARASSMENT,      threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,     threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
    ],
  });

const getJsonModel = () =>
  genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    safetySettings: [
      { category: HarmCategory.HARM_CATEGORY_HARASSMENT,      threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,     threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
    ],
    generationConfig: { responseMimeType: "application/json" }
  });

// Generic retry wrapper — 3 attempts with exponential backoff
async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: Error | undefined;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < maxAttempts) {
        const delay = Math.pow(2, attempt) * 500; // 1s, 2s, 4s
        logger.warn({ attempt, delay, err: lastError.message }, "Gemini retry");
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }
  throw lastError;
}

// Safely parse JSON from Gemini — strips markdown fences if present
function parseGeminiJson<T>(text: string): T {
  const cleaned = text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw new Error(`Gemini returned invalid JSON: ${cleaned.slice(0, 200)}`);
  }
}

// ── 1. Segment Query Builder ──────────────────────────────────────────────
export async function buildMongoFilter(naturalLanguage: string): Promise<object> {
  return withRetry(async () => {
    const model = getJsonModel();
    const result = await model.generateContent(Prompts.segmentQuery(naturalLanguage, new Date().toISOString()));
    const text = result.response.text();
    logger.info({ naturalLanguage, rawResponse: text.slice(0, 300) }, "Gemini: segment query built");
    return parseGeminiJson<object>(text);
  });
}

// ── 2. Segment Explanation ────────────────────────────────────────────────
export async function explainSegment(
  naturalLanguage: string,
  audienceSize: number,
  mongoFilter: object
): Promise<string> {
  return withRetry(async () => {
    const model = getModel();
    const result = await model.generateContent(
      Prompts.segmentExplanation(naturalLanguage, audienceSize, new Date().toISOString())
    );
    return result.response.text().trim();
  });
}

// ── 3. Campaign Message Generator ─────────────────────────────────────────
interface GeneratedMessage {
  subject: string | null;
  message: string;
  callToAction: string;
  tone: string;
  personalizationNote?: string;
}

export async function generateCampaignMessage(
  objective: string,
  channel: string,
  audienceDescription: string,
  audienceSize: number
): Promise<GeneratedMessage> {
  return withRetry(async () => {
    const model = getJsonModel();
    const result = await model.generateContent(
      Prompts.campaignMessage(objective, channel, audienceDescription, new Date().toISOString())
    );
    const text = result.response.text();
    logger.info({ channel, objective: objective.slice(0, 50) }, "Gemini: campaign message generated");
    const raw = parseGeminiJson<any>(text);
    return {
      subject: raw.subject ?? null,
      message: raw.message ?? "",
      callToAction: raw.cta ?? raw.callToAction ?? "",
      tone: raw.tone ?? "friendly",
      personalizationNote: raw.personalizationNote ?? "",
    };
  });
}

// ── 4. Customer Intelligence Report ───────────────────────────────────────
interface IntelligenceReport {
  insights: { title: string; description: string; metric: string; trend: string }[];
  recommendations: { action: string; reason: string; priority: string }[];
  riskAlert: string | null;
}

export async function generateIntelligenceReport(stats: {
  totalCustomers: number;
  totalRevenue: number;
  avgOrderValue: number;
  tierBreakdown: Record<string, number>;
  topCategories: string[];
  inactiveCount: number;
  avgDaysSinceOrder: number;
}): Promise<IntelligenceReport> {
  return withRetry(async () => {
    const model = getJsonModel();
    const result = await model.generateContent(Prompts.intelligenceReport(JSON.stringify(stats), new Date().toISOString()));
    const text = result.response.text();
    logger.info({ totalCustomers: stats.totalCustomers }, "Gemini: intelligence report generated");
    return parseGeminiJson<IntelligenceReport>(text);
  });
}

// ── 5. AI Advisor ──────────────────────────────────────────────────────────
export async function generateAdvisorAnswer(question: string, context: string): Promise<string> {
  return withRetry(async () => {
    const model = getModel();
    const result = await model.generateContent(
      Prompts.advisor(question, context, new Date().toISOString())
    );
    return result.response.text().trim();
  });
}

export async function askAdvisor(
  question: string,
  recentCampaigns: string,
  customerStats: string
): Promise<string> {
  const context = `Recent Campaigns:\n${recentCampaigns}\n\nCustomer Stats:\n${customerStats}`;
  return generateAdvisorAnswer(question, context);
}

// ── 6. Campaign Summary ───────────────────────────────────────────────────
export async function generateCampaignSummary(
  campaign: { campaignName: string; objective: string; channel: string },
  stats: { deliveryRate: number; openRate: number; clickRate: number; failureRate: number; stats: Record<string, number> }
): Promise<string> {
  return withRetry(async () => {
    const model = getModel();
    // Use campaignSummary prompt dynamically with actual stats
    const result = await model.generateContent(
      (Prompts as any).campaignSummary(
        JSON.stringify(campaign),
        JSON.stringify(stats),
        new Date().toISOString()
      )
    );
    return result.response.text().trim();
  });
}