// Path: auraflow-backend/src/services/audience.service.ts
// Purpose: Build audience segment by calling Gemini API to convert query to MongoDB filter, and then explaining why the segment is valuable.

import { Customer } from "../models/Customer";
import { Types } from "mongoose";
import { buildMongoFilter, explainSegment } from "../services/gemini.service";
import { logger } from "../utils/logger";

async function buildStats(ownerId: string) {
  const ownerObjectId = new Types.ObjectId(ownerId);
  const [total, spendAgg, tierAgg, categoryAgg, cityAgg] = await Promise.all([
    Customer.countDocuments({ ownerId }),
    Customer.aggregate([
      { $match: { ownerId: ownerObjectId } },
      { $group: { _id: null, avg: { $avg: "$totalSpend" } } },
    ]),
    Customer.aggregate([
      { $match: { ownerId: ownerObjectId } },
      { $group: { _id: "$loyaltyTier", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Customer.aggregate([
      { $match: { ownerId: ownerObjectId, preferredCategory: { $exists: true, $ne: null } } },
      { $group: { _id: "$preferredCategory", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 6 },
    ]),
    Customer.aggregate([
      { $match: { ownerId: ownerObjectId, city: { $exists: true, $ne: null } } },
      { $group: { _id: "$city" } },
      { $limit: 12 },
    ]),
  ]);
  return {
    totalCustomers: total,
    avgSpend: spendAgg[0]?.avg ?? 0,
    topTiers: tierAgg.map((t: { _id: string }) => t._id),
    topCategories: categoryAgg.map((c: { _id: string }) => c._id),
    cities: cityAgg.map((c: { _id: string }) => c._id),
  };
}

function resolveDateObjects(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "object" && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    if ("$date" in obj && typeof obj["$date"] === "string") {
      return new Date(obj["$date"]);
    }
    const resolved: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      resolved[k] = resolveDateObjects(v);
    }
    return resolved;
  }
  if (Array.isArray(value)) {
    return value.map(resolveDateObjects);
  }
  return value;
}

function sanitizeFilter(filter: Record<string, unknown>): Record<string, unknown> {
  const BLOCKED = new Set(["$where", "$function", "$accumulator"]);
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(filter)) {
    if (BLOCKED.has(key)) {
      logger.warn({ key }, "Blocked unsafe MongoDB operator from Gemini");
      continue;
    }
    out[key] = resolveDateObjects(value);
  }
  return out;
}

export async function buildAudience(query: string, ownerId: string) {
  if (!query?.trim()) throw new Error("Query cannot be empty");
  const stats = await buildStats(ownerId);
  if (stats.totalCustomers === 0) {
    throw new Error("No customers found. Please upload customer data first.");
  }
  
  // Call buildMongoFilter to convert natural language to filter object
  const filter = await buildMongoFilter(query) as Record<string, unknown>;
  logger.debug({ filter }, "Raw filter from Gemini");
  const safeFilter = sanitizeFilter(filter);
  logger.debug({ safeFilter }, "Sanitized MongoDB filter");
  const ownedFilter = { $and: [{ ownerId }, safeFilter] };

  // Get matching count and sample customers
  const [audienceSize, sampleCustomers] = await Promise.all([
    Customer.countDocuments(ownedFilter),
    Customer.find(ownedFilter)
      .limit(5)
      .select("name email loyaltyTier totalSpend city")
      .lean(),
  ]);

  // Call explainSegment to explain the selected cohort
  const naturalLanguageExplanation = await explainSegment(query, audienceSize, safeFilter);
  const reasoning = naturalLanguageExplanation;

  return { audienceSize, sampleCustomers, filter: ownedFilter, reasoning, naturalLanguageExplanation };
}
