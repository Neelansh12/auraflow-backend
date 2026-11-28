// Path: auraflow-backend/src/services/analytics.service.ts
// Purpose: Campaign and global analytics aggregations derived from event timeline arrays.

import { Communication } from "../models/Communication";
import { Campaign } from "../models/Campaign";
import { Types } from "mongoose";

function round(n: number): number {
  return Math.round(n * 10) / 10; // One decimal place
}

export async function getCampaignAnalytics(campaignId: string, ownerId: string) {
  const ownerObjectId = new Types.ObjectId(ownerId);
  const campaign = await Campaign.findOne({ _id: campaignId, ownerId }).lean();
  if (!campaign) throw Object.assign(new Error("Campaign not found"), { statusCode: 404 });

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

  const deliveryRate = sentCumulative > 0 ? round((deliveredCumulative / sentCumulative) * 100) : 0;
  const openRate = deliveredCumulative > 0 ? round((openedCumulative / deliveredCumulative) * 100) : 0;
  const clickRate = openedCumulative > 0 ? round((clickedCumulative / openedCumulative) * 100) : 0;
  const conversionRate = clickedCumulative > 0 ? round((purchasedCumulative / clickedCumulative) * 100) : 0;
  const failureRate = sentCumulative > 0 ? round((failedCumulative / sentCumulative) * 100) : 0;

  return {
    campaignId,
    campaignName:  campaign.campaignName,
    audienceSize:  campaign.audienceSize,
    channel:       campaign.channel,
    status:        campaign.status,
    stats,
    deliveryRate,
    openRate,
    clickRate,
    conversionRate,
    failureRate,
  };
}

export async function getGlobalAnalytics(ownerId: string) {
  const ownerObjectId = new Types.ObjectId(ownerId);
  // Run global database aggregations to retrieve status and cumulative event counts in just 2 queries
  const [statusCounts, eventCounts] = await Promise.all([
    Communication.aggregate([
      { $match: { ownerId: ownerObjectId } },
      { $group: { _id: "$status", count: { $sum: 1 } } }
    ]),
    Communication.aggregate([
      { $match: { ownerId: ownerObjectId } },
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

  const deliveryRate = sentCumulative > 0 ? round((deliveredCumulative / sentCumulative) * 100) : 0;
  const openRate = deliveredCumulative > 0 ? round((openedCumulative / deliveredCumulative) * 100) : 0;
  const clickRate = openedCumulative > 0 ? round((clickedCumulative / openedCumulative) * 100) : 0;
  const conversionRate = clickedCumulative > 0 ? round((purchasedCumulative / clickedCumulative) * 100) : 0;
  const failureRate = sentCumulative > 0 ? round((failedCumulative / sentCumulative) * 100) : 0;

  return {
    stats,
    deliveryRate,
    openRate,
    clickRate,
    conversionRate,
    failureRate,
  };
}