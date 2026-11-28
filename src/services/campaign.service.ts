// Path: auraflow-backend/src/services/campaign.service.ts
// Purpose: Campaign creation, message generation, launching, and listing.

import axios from "axios";
import { Types } from "mongoose";
import { env } from "../config/env";
import { Campaign, ICampaign } from "../models/Campaign";
import { Communication } from "../models/Communication";
import { Customer } from "../models/Customer";
import { generateCampaignMessage, generateCampaignSummary } from "../services/gemini.service";
import { buildAudience } from "../services/audience.service";
import { logger } from "../utils/logger";
import { getInternalChannelToken } from "../utils/internalChannelToken";

export async function generateMessage(args: {
  objective: string;
  channel: string;
  audienceDescription: string;
  audienceSize: number;
}) {
  return generateCampaignMessage(
    args.objective,
    args.channel,
    args.audienceDescription,
    args.audienceSize
  );
}

function personalizeMessage(template: string, customer: {
  name?: string;
  preferredCategory?: string;
  city?: string;
  loyaltyTier?: string;
}): string {
  return template
    .replace(/\{\{name\}\}/gi, customer.name || "there")
    .replace(/\{\{preferredCategory\}\}/gi, customer.preferredCategory || "beauty products")
    .replace(/\{\{city\}\}/gi, customer.city || "your city")
    .replace(/\{\{loyaltyTier\}\}/gi, customer.loyaltyTier || "Bronze");
}

async function sendCampaignCommsToChannel(
  campaignId: string,
  ownerId: string,
  comms: { _id: any; customerId: string; message: string }[],
  channel: string
) {
  const isLocal = !env.WEBHOOK_BASE_URL || env.WEBHOOK_BASE_URL.includes("localhost") || env.WEBHOOK_BASE_URL.includes("127.0.0.1");
  const baseUrl = isLocal ? `http://127.0.0.1:${env.PORT}` : env.WEBHOOK_BASE_URL;
  const channelUrl = `${baseUrl}/api/channel/send`;
  logger.info({ campaignId, count: comms.length }, "Campaign Service: sending communications to Channel API");

  // Chunk concurrent requests to avoid node socket starvation while maintaining speed
  const chunkSize = 50;
  for (let i = 0; i < comms.length; i += chunkSize) {
    const chunk = comms.slice(i, i + chunkSize);
    await Promise.all(
      chunk.map(async (comm) => {
        try {
          await axios.post(channelUrl, {
            communicationId: String(comm._id),
            campaignId,
            ownerId,
            customerId: comm.customerId,
            channel,
            message: comm.message,
          }, {
            headers: {
              "x-auraflow-internal-channel": getInternalChannelToken(),
            },
          });
        } catch (err: any) {
          logger.error({ err: err.message, commId: comm._id }, "Failed to call Channel API for communication");
        }
      })
    );
  }

  // Start campaign completion timer
  const completionDelay = Math.min(comms.length * 500 + 10000, 60000);
  setTimeout(async () => {
    try {
      await Campaign.findOneAndUpdate({ _id: campaignId, ownerId }, { status: "COMPLETED" });
      logger.info({ campaignId }, "Campaign completion timer: campaign marked COMPLETED");
    } catch (err: any) {
      logger.error({ campaignId, err: err.message }, "Failed to update campaign status to COMPLETED");
    }
  }, completionDelay);
}

async function runLaunchProcessInBackground(campaignId: string, ownerId: string, payload: {
  naturalLanguageQuery: string;
  channel: ICampaign["channel"];
  message: string;
  audienceFilter?: Record<string, any>;
  aiReasoning?: string;
}) {
  logger.info({ campaignId }, "Starting background campaign launch resolution...");
  
  let audience: {
    audienceSize: number;
    filter: Record<string, any>;
    reasoning?: string;
  };

  if (payload.audienceFilter && Object.keys(payload.audienceFilter).length > 0) {
    logger.info({ campaignId }, "Reusing persisted preview audienceFilter for campaign launch");
    const audienceFilter = { $and: [{ ownerId }, payload.audienceFilter] };
    const audienceSize = await Customer.countDocuments(audienceFilter);
    audience = {
      audienceSize,
      filter: audienceFilter,
      reasoning: payload.aiReasoning || "Reused filter matching preview count",
    };
  } else {
    logger.info({ campaignId }, "Fallback: building audience via Gemini");
    const built = await buildAudience(payload.naturalLanguageQuery, ownerId);
    audience = {
      audienceSize: built.audienceSize,
      filter: built.filter,
      reasoning: built.reasoning,
    };
  }
  
  // Update campaign details in the DB with resolved filter and final audience size
  await Campaign.findOneAndUpdate({ _id: campaignId, ownerId }, {
    audienceSize:   audience.audienceSize,
    audienceFilter: audience.filter,
    mongoFilter:    audience.filter,
    aiReasoning:    audience.reasoning,
  });

  if (audience.audienceSize === 0) {
    await Campaign.findOneAndUpdate({ _id: campaignId, ownerId }, { status: "FAILED" });
    logger.warn({ campaignId }, "Background Launch: resolved audience is empty, campaign status set to FAILED");
    return;
  }

  // Fetch all matching customer docs with required fields for personalization
  const customerDocs = await Customer.find({ $and: [{ ownerId }, audience.filter] })
    .select("customerId name preferredCategory city loyaltyTier")
    .lean();

  // Bulk-insert PENDING communications with personalized messages
  const commDocs = customerDocs.map((customer) => {
    const personalizedMessage = personalizeMessage(payload.message, customer);
    return {
      ownerId,
      customerId: customer.customerId,
      campaignId: campaignId,
      channel:    payload.channel,
      message:    personalizedMessage,
      status:     "PENDING" as const,
      events:     [],
    };
  });

  const insertedComms = await Communication.insertMany(commDocs, { ordered: false });

  logger.info(
    { campaignId, audienceSize: audience.audienceSize },
    "Background Campaign: communications initialized as PENDING"
  );

  // Trigger Channel API calls with personalized messages
  const commsForChannel = insertedComms.map((c) => ({
    _id: c._id,
    customerId: c.customerId,
    message: c.message
  }));
  await sendCampaignCommsToChannel(campaignId, ownerId, commsForChannel, payload.channel);
}

export async function createAndLaunchCampaign(payload: {
  campaignName: string;
  objective: string;
  naturalLanguageQuery: string;
  channel: ICampaign["channel"];
  message: string;
  subject?: string;
  audienceSize?: number;
  audienceFilter?: Record<string, any>;
  aiReasoning?: string;
}, ownerId: string) {
  const audienceSize = payload.audienceSize || 0;

  // Create campaign record (always starts ACTIVE)
  const campaign = await Campaign.create({
    ownerId,
    campaignName:         payload.campaignName,
    objective:            payload.objective,
    naturalLanguageQuery: payload.naturalLanguageQuery,
    audienceSize:         audienceSize,
    audienceFilter:       payload.audienceFilter,
    mongoFilter:          payload.audienceFilter,
    channel:              payload.channel,
    message:              payload.message,
    subject:              payload.subject,
    status:               "ACTIVE",
    aiReasoning:          payload.aiReasoning,
  });

  // Kick off the launch flow in the background
  runLaunchProcessInBackground(String(campaign._id), ownerId, payload).catch((err) => {
    logger.error({ err: err.message, campaignId: campaign._id }, "Error in background campaign launch");
  });

  return campaign;
}

export async function getCampaigns(ownerId: string) {
  const ownerObjectId = new Types.ObjectId(ownerId);
  const campaigns = await Campaign.find({ ownerId }).sort({ createdAt: -1 }).lean();

  // Run a single aggregation to group counts by event types for all campaigns
  const statsAgg = await Communication.aggregate([
    { $match: { ownerId: ownerObjectId } },
    {
      $group: {
        _id: "$campaignId",
        total: { $sum: 1 },
        sent: {
          $sum: {
            $cond: [{ $gt: [{ $size: { $filter: { input: "$events", as: "e", cond: { $eq: ["$$e.eventType", "SENT"] } } } }, 0] }, 1, 0]
          }
        },
        delivered: {
          $sum: {
            $cond: [{ $gt: [{ $size: { $filter: { input: "$events", as: "e", cond: { $eq: ["$$e.eventType", "DELIVERED"] } } } }, 0] }, 1, 0]
          }
        },
        opened: {
          $sum: {
            $cond: [{ $gt: [{ $size: { $filter: { input: "$events", as: "e", cond: { $eq: ["$$e.eventType", "OPENED"] } } } }, 0] }, 1, 0]
          }
        },
        clicked: {
          $sum: {
            $cond: [{ $gt: [{ $size: { $filter: { input: "$events", as: "e", cond: { $eq: ["$$e.eventType", "CLICKED"] } } } }, 0] }, 1, 0]
          }
        },
        purchased: {
          $sum: {
            $cond: [{ $gt: [{ $size: { $filter: { input: "$events", as: "e", cond: { $eq: ["$$e.eventType", "PURCHASED"] } } } }, 0] }, 1, 0]
          }
        },
        failed: {
          $sum: {
            $cond: [{ $gt: [{ $size: { $filter: { input: "$events", as: "e", cond: { $eq: ["$$e.eventType", "FAILED"] } } } }, 0] }, 1, 0]
          }
        }
      }
    }
  ]);

  const statsMap = new Map<string, any>();
  statsAgg.forEach((row: any) => {
    statsMap.set(String(row._id), row);
  });

  const campaignsWithMetrics = campaigns.map((c) => {
    const s = statsMap.get(String(c._id)) || { total: 0, sent: 0, delivered: 0, opened: 0, clicked: 0, purchased: 0, failed: 0 };
    
    const deliveryRate = s.sent > 0 ? (s.delivered / s.sent) * 100 : 0;
    const clickRate = s.opened > 0 ? (s.clicked / s.opened) * 100 : 0;
    const failureRate = s.sent > 0 ? (s.failed / s.sent) * 100 : 0;

    let health = "Healthy";
    let healthColor = "text-green-600 bg-green-50 dark:bg-green-950/20";
    if (failureRate > 20) {
      health = "Unhealthy";
      healthColor = "text-red-600 bg-red-50 dark:bg-red-950/20";
    } else if (failureRate > 5) {
      health = "Warning";
      healthColor = "text-amber-600 bg-amber-50 dark:bg-amber-950/20";
    }

    return {
      ...c,
      metrics: {
        deliveryRate: Math.round(deliveryRate * 10) / 10,
        failureRate: Math.round(failureRate * 10) / 10,
        clickRate: Math.round(clickRate * 10) / 10,
        health,
        healthColor,
      },
    };
  });

  return campaignsWithMetrics;
}

export async function getCampaignDetails(campaignId: string, ownerId: string) {
  const ownerObjectId = new Types.ObjectId(ownerId);
  const campaign = await Campaign.findOne({ _id: campaignId, ownerId }).lean();
  if (!campaign) {
    throw Object.assign(new Error("Campaign not found"), { statusCode: 404 });
  }

  // Run database aggregations to retrieve status and cumulative event counts in just 2 queries
  const [statusCounts, eventCounts] = await Promise.all([
    Communication.aggregate([
      { $match: { ownerId: ownerObjectId, campaignId: campaign._id } },
      { $group: { _id: "$status", count: { $sum: 1 } } }
    ]),
    Communication.aggregate([
      { $match: { ownerId: ownerObjectId, campaignId: campaign._id } },
      { $unwind: "$events" },
      { $group: { _id: "$events.eventType", count: { $sum: 1 } } }
    ])
  ]);

  const statusMap = Object.fromEntries(statusCounts.map((c: any) => [c._id, c.count]));
  const eventMap = Object.fromEntries(eventCounts.map((c: any) => [c._id, c.count]));

  const pendingStatus = statusMap["PENDING"] || 0;
  const sentStatus = statusMap["SENT"] || 0;
  const deliveredStatus = statusMap["DELIVERED"] || 0;
  const openedStatus = statusMap["OPENED"] || 0;
  const readStatus = statusMap["READ"] || 0;
  const clickedStatus = statusMap["CLICKED"] || 0;
  const failedStatus = statusMap["FAILED"] || 0;
  const purchasedStatus = statusMap["PURCHASED"] || 0;

  const sentCumulative = eventMap["SENT"] || 0;
  const deliveredCumulative = eventMap["DELIVERED"] || 0;
  const openedCumulative = eventMap["OPENED"] || 0;
  const clickedCumulative = eventMap["CLICKED"] || 0;
  const failedCumulative = eventMap["FAILED"] || 0;
  const purchasedCumulative = eventMap["PURCHASED"] || 0;

  const stats = {
    PENDING: pendingStatus,
    SENT: sentStatus,
    DELIVERED: deliveredStatus,
    OPENED: openedStatus,
    READ: readStatus,
    CLICKED: clickedStatus,
    FAILED: failedStatus,
    PURCHASED: purchasedStatus,
  };

  const deliveryRate = sentCumulative > 0 ? (deliveredCumulative / sentCumulative) * 100 : 0;
  const openRate = deliveredCumulative > 0 ? (openedCumulative / deliveredCumulative) * 100 : 0;
  const clickRate = openedCumulative > 0 ? (clickedCumulative / openedCumulative) * 100 : 0;
  const failureRate = sentCumulative > 0 ? (failedCumulative / sentCumulative) * 100 : 0;
  const conversionRate = clickedCumulative > 0 ? (purchasedCumulative / clickedCumulative) * 100 : 0;

  const analytics = {
    campaignId,
    campaignName: campaign.campaignName,
    audienceSize: campaign.audienceSize,
    channel: campaign.channel,
    status: campaign.status,
    stats,
    deliveryRate: Math.round(deliveryRate * 10) / 10,
    openRate: Math.round(openRate * 10) / 10,
    clickRate: Math.round(clickRate * 10) / 10,
    failureRate: Math.round(failureRate * 10) / 10,
    conversionRate: Math.round(conversionRate * 10) / 10,
  };

  // 2. Fetch the Event Timeline (unwound events joined with customer name/email)
  const timeline = await Communication.aggregate([
    { $match: { ownerId: ownerObjectId, campaignId: campaign._id } },
    { $unwind: "$events" },
    {
      $lookup: {
        from: "customers",
        let: { customerId: "$customerId", ownerId: "$ownerId" },
        pipeline: [{
          $match: {
            $expr: {
              $and: [
                { $eq: ["$customerId", "$$customerId"] },
                { $eq: ["$ownerId", "$$ownerId"] },
              ],
            },
          },
        }],
        as: "customerInfo"
      }
    },
    { $unwind: "$customerInfo" },
    {
      $project: {
        _id: 0,
        communicationId: "$_id",
        customerId: "$customerId",
        customerName: "$customerInfo.name",
        customerEmail: "$customerInfo.email",
        eventType: "$events.eventType",
        timestamp: "$events.timestamp"
      }
    },
    { $sort: { timestamp: -1 } },
    { $limit: 20 }
  ]);

  // 3. Fetch Recent Communications
  const communications = await Communication.aggregate([
    { $match: { ownerId: ownerObjectId, campaignId: campaign._id } },
    {
      $lookup: {
        from: "customers",
        let: { customerId: "$customerId", ownerId: "$ownerId" },
        pipeline: [{
          $match: {
            $expr: {
              $and: [
                { $eq: ["$customerId", "$$customerId"] },
                { $eq: ["$ownerId", "$$ownerId"] },
              ],
            },
          },
        }],
        as: "customerInfo"
      }
    },
    { $unwind: "$customerInfo" },
    {
      $project: {
        _id: 1,
        customerId: 1,
        customerName: "$customerInfo.name",
        customerEmail: "$customerInfo.email",
        loyaltyTier: "$customerInfo.loyaltyTier",
        status: 1,
        updatedAt: 1
      }
    },
    { $sort: { updatedAt: -1 } },
    { $limit: 20 }
  ]);

  // 4. Fetch Top Performing Segments by grouping by loyaltyTier
  const segmentsStats = await Communication.aggregate([
    { $match: { ownerId: ownerObjectId, campaignId: campaign._id } },
    {
      $lookup: {
        from: "customers",
        let: { customerId: "$customerId", ownerId: "$ownerId" },
        pipeline: [{
          $match: {
            $expr: {
              $and: [
                { $eq: ["$customerId", "$$customerId"] },
                { $eq: ["$ownerId", "$$ownerId"] },
              ],
            },
          },
        }],
        as: "customerInfo"
      }
    },
    { $unwind: "$customerInfo" },
    {
      $group: {
        _id: "$customerInfo.loyaltyTier",
        sent: {
          $sum: {
            $cond: [{ $gt: [{ $size: { $filter: { input: "$events", as: "e", cond: { $eq: ["$$e.eventType", "SENT"] } } } }, 0] }, 1, 0]
          }
        },
        delivered: {
          $sum: {
            $cond: [{ $gt: [{ $size: { $filter: { input: "$events", as: "e", cond: { $eq: ["$$e.eventType", "DELIVERED"] } } } }, 0] }, 1, 0]
          }
        },
        opened: {
          $sum: {
            $cond: [{ $gt: [{ $size: { $filter: { input: "$events", as: "e", cond: { $eq: ["$$e.eventType", "OPENED"] } } } }, 0] }, 1, 0]
          }
        },
        clicked: {
          $sum: {
            $cond: [{ $gt: [{ $size: { $filter: { input: "$events", as: "e", cond: { $eq: ["$$e.eventType", "CLICKED"] } } } }, 0] }, 1, 0]
          }
        },
        failed: {
          $sum: {
            $cond: [{ $gt: [{ $size: { $filter: { input: "$events", as: "e", cond: { $eq: ["$$e.eventType", "FAILED"] } } } }, 0] }, 1, 0]
          }
        }
      }
    }
  ]);

  const topSegments = segmentsStats.map((tier) => {
    const total = tier.sent;
    const deliveredRate = total > 0 ? (tier.delivered / total) * 100 : 0;
    const openRate = tier.delivered > 0 ? (tier.opened / tier.delivered) * 100 : 0;
    const clickRate = tier.opened > 0 ? (tier.clicked / tier.opened) * 100 : 0;
    
    return {
      tier: tier._id,
      sentCount: total,
      openRate: Math.round(openRate * 10) / 10,
      clickRate: Math.round(clickRate * 10) / 10,
      deliveredRate: Math.round(deliveredRate * 10) / 10,
    };
  }).sort((a, b) => b.clickRate - a.clickRate);

  // 5. Dynamic AI Campaign Summary using Gemini
  let aiSummary = "No metrics gathered to compile a summary yet.";
  if (sentCumulative > 0) {
    try {
      aiSummary = await generateCampaignSummary(
        { campaignName: campaign.campaignName, objective: campaign.objective, channel: campaign.channel },
        {
          deliveryRate: Math.round(deliveryRate * 10) / 10,
          openRate: Math.round(openRate * 10) / 10,
          clickRate: Math.round(clickRate * 10) / 10,
          failureRate: Math.round(failureRate * 10) / 10,
          stats
        }
      );
    } catch (err: any) {
      logger.error({ err: err.message, campaignId }, "Failed to generate campaign performance AI summary");
      aiSummary = "Error generating dynamic campaign performance AI summary.";
    }
  }

  return {
    campaign,
    analytics,
    timeline,
    communications,
    topSegments,
    aiSummary,
  };
}
