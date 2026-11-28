import { Request, Response } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import {
  getCampaignAnalytics,
  getGlobalAnalytics,
} from "../services/analytics.service";

export const campaignAnalytics = asyncHandler(async (req: Request, res: Response) => {
  const campaignIdParam = req.params.campaignId;
  const campaignId = Array.isArray(campaignIdParam) ? campaignIdParam[0] : campaignIdParam;

  if (!campaignId) {
    res.status(400).json({ success: false, message: "campaignId param is required" });
    return;
  }

  const data = await getCampaignAnalytics(campaignId, res.locals.authUserId);
  res.status(200).json({ success: true, data });
});

export const globalAnalytics = asyncHandler(async (_req: Request, res: Response) => {
  const data = await getGlobalAnalytics(res.locals.authUserId);
  res.status(200).json({ success: true, data });
});
