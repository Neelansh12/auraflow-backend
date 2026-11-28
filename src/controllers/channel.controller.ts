// Path: auraflow-backend/src/controllers/channel.controller.ts
// Purpose: Validates incoming POST requests to /api/channel/send and executes sendToChannel service.

import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/asyncHandler";
import { sendToChannel } from "../services/channel/channel.service";

const sendPayloadSchema = z.object({
  communicationId: z.string().min(1, "communicationId is required"),
  campaignId:      z.string().min(1, "campaignId is required"),
  ownerId:         z.string().min(1, "ownerId is required"),
  customerId:      z.string().min(1, "customerId is required"),
  channel:         z.string().min(1, "channel is required"),
  message:         z.string().min(1, "message is required"),
});

export const handleSend = asyncHandler(async (req: Request, res: Response) => {
  const payload = sendPayloadSchema.parse(req.body);
  const result = await sendToChannel(payload);
  res.status(200).json(result);
});
