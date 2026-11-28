import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/asyncHandler";
import {
  generateMessage,
  createAndLaunchCampaign,
  getCampaigns,
  getCampaignDetails,
} from "../services/campaign.service";

const CHANNELS = ["EMAIL", "SMS", "WHATSAPP", "PUSH"] as const;

const generateMsgSchema = z.object({
  objective:            z.string().min(5),
  channel:              z.enum(CHANNELS),
  audienceDescription:  z.string().min(5),
  audienceSize:         z.number().min(0).default(0),
});

const createSchema = z.object({
  campaignName:         z.string().min(1),
  objective:            z.string().min(5),
  naturalLanguageQuery: z.string().min(5),
  channel:              z.enum(CHANNELS),
  message:              z.string().min(10),
  subject:              z.string().optional(),
  audienceSize:         z.number().optional(),
  audienceFilter:       z.record(z.string(), z.any()).optional(),
  aiReasoning:          z.string().optional(),
});

export const generateCampaignMessage = asyncHandler(async (req: Request, res: Response) => {
  const body = generateMsgSchema.parse(req.body);
  const result = await generateMessage(body);
  res.status(200).json({ success: true, data: result });
});

export const createCampaign = asyncHandler(async (req: Request, res: Response) => {
  const body = createSchema.parse(req.body);
  const campaign = await createAndLaunchCampaign(body, res.locals.authUserId);
  res.status(201).json({
    success: true,
    data: campaign,
    message: "Campaign launched successfully",
  });
});

export const listCampaigns = asyncHandler(async (_req: Request, res: Response) => {
  const campaigns = await getCampaigns(res.locals.authUserId);
  res.status(200).json({ success: true, data: campaigns, total: campaigns.length });
});

export const getCampaign = asyncHandler(async (req: Request, res: Response) => {
  const campaignIdParam = req.params.campaignId;
  const campaignId = Array.isArray(campaignIdParam) ? campaignIdParam[0] : campaignIdParam;

  if (!campaignId) {
    res.status(400).json({ success: false, message: "campaignId param is required" });
    return;
  }

  const details = await getCampaignDetails(campaignId, res.locals.authUserId);
  res.status(200).json({ success: true, data: details });
});
