// Path: auraflow-backend/src/utils/promptBuilder.ts
// Purpose: Single source of truth for ALL Gemini prompts.
//          FDE pattern: non-engineers can audit/tune AI behaviour here without touching logic.

export const Prompts = {
  // FIX: now accepts todayISO so date-relative queries ("last 60 days") work correctly
  segmentQuery: (query: string, todayISO: string): string => `
You are a MongoDB query builder for a beauty & cosmetics CRM. 
Today's date is ${todayISO}.
Convert the following natural language audience description into a valid MongoDB filter object.
Query: "${query}"

Available fields on the customers collection:
- name (string)
- email (string)  
- city (string)
- age (number)
- gender ("Male" | "Female" | "Other")
- preferredCategory (string, e.g. "Skincare", "Makeup", "Haircare", "Fragrance", "Wellness")
- totalSpend (number, in INR)
- orderCount (number)
- lastOrderDate (ISO date string)
- loyaltyTier ("Bronze" | "Silver" | "Gold" | "Platinum")

Rules:
- Return ONLY a raw JSON object. No markdown. No explanation. No \`\`\`json fences.
- For date comparisons use $lt/$gt with ISODate-compatible strings.
- For "inactive 60 days" compute the cutoff date from today: ${todayISO}
- Example output: {"totalSpend": {"$gt": 5000}, "loyaltyTier": {"$in": ["Gold","Platinum"]}}
`,

  segmentExplanation: (query: string, count: number, todayISO: string): string => `
You are an AI assistant for a beauty brand CRM. Today is ${todayISO}.
The marketer asked for: "${query}"
We found ${count} matching customers using these criteria.
Write 2-3 sentences explaining in plain English why these customers were selected and what they have in common.
No bullet points. No jargon. Write as if talking to a non-technical marketing manager.
`,

  campaignMessage: (
    objective: string,
    channel: string,
    audienceDescription: string,
    todayISO: string
  ): string => `
You are a CRM copywriter for a premium beauty & cosmetics brand. Today is ${todayISO}.
Campaign objective: ${objective}
Audience: ${audienceDescription}
Channel: ${channel}

Write a personalized campaign message for this channel.
${channel === "SMS" ? "STRICT LIMIT: 160 characters max." : ""}
${channel === "PUSH" ? "STRICT LIMIT: 100 characters max for the body." : ""}

Return ONLY a raw JSON object with this exact structure. No markdown. No \`\`\`json fences:
{
  "subject": "Email subject line or push notification title (max 60 chars)",
  "message": "The main message body",
  "cta": "Call to action text (max 30 chars)",
  "tone": "friendly | urgent | exclusive | celebratory"
}
`,

  intelligenceReport: (statsJson: string, todayISO: string): string => `
You are a senior CRM analyst for a beauty & cosmetics brand. Today is ${todayISO}.
Here is the current customer database summary:
${statsJson}

Generate a customer intelligence report. Return ONLY a raw JSON object. No markdown. No \`\`\`json fences:
{
  "insights": [
    { "title": "string", "description": "string", "metric": "string", "trend": "up | down | stable" },
    { "title": "string", "description": "string", "metric": "string", "trend": "up | down | stable" },
    { "title": "string", "description": "string", "metric": "string", "trend": "up | down | stable" },
    { "title": "string", "description": "string", "metric": "string", "trend": "up | down | stable" }
  ],
  "recommendations": [
    { "action": "string", "reason": "string", "priority": "high | medium | low" },
    { "action": "string", "reason": "string", "priority": "high | medium | low" },
    { "action": "string", "reason": "string", "priority": "high | medium | low" }
  ],
  "riskAlert": "string or null"
}
Provide exactly 4 insights and exactly 3 recommendations.
`,

  advisor: (question: string, contextJson: string, todayISO: string): string => `
You are an expert CRM strategy advisor for beauty & cosmetics brands. Today is ${todayISO}.
Here is the current business context:
${contextJson}

The marketer asks: "${question}"

Answer in 3-5 sentences. End with ONE specific action they can take today.
Be direct, practical, and specific to the beauty industry. No generic advice.
`,

  campaignSummary: (campaignJson: string, statsJson: string, todayISO: string): string => `
You are a senior CRM campaign strategist for a premium beauty & cosmetics brand. Today is ${todayISO}.
Here is the campaign configuration:
${campaignJson}

And here is the actual simulated performance metrics (delivery, open, click, failure rates, and counts):
${statsJson}

Write a 2-3 sentence executive summary of how this campaign is performing. Highlight the key successes (e.g. click rate, delivery rate) and any areas for improvement (e.g. failure rate or conversion). Do not use placeholders. Be direct, professional, and objective.
`,
};