import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/asyncHandler";
import { Communication } from "../models/Communication";
import { logger } from "../utils/logger";
import { env } from "../config/env";

const EVENT_TYPES = [
  "SENT", "DELIVERED", "OPENED", "READ",
  "CLICKED", "FAILED", "PURCHASED",
] as const;

const webhookSchema = z.object({
  communicationId: z.string().min(1),
  ownerId:         z.string().min(1),
  eventType:       z.enum(EVENT_TYPES),
  timestamp:       z.string().datetime().optional(),
});

export const receiveWebhook = asyncHandler(async (req: Request, res: Response) => {
  const signature = req.headers["x-webhook-signature"];
  const expectedSignature = env.WEBHOOK_SECRET;
  if (signature !== expectedSignature) {
    logger.warn({ signature }, "Unauthorized webhook signature check failed");
    res.status(401).json({ success: false, message: "Unauthorized webhook token check failed" });
    return;
  }

  const { communicationId, ownerId, eventType, timestamp } = webhookSchema.parse(req.body);
  const ts = timestamp ? new Date(timestamp) : new Date();

  // Check if communication document exists
  const exists = await Communication.exists({ _id: communicationId, ownerId });
  if (!exists) {
    res.status(404).json({ success: false, message: "Communication record not found" });
    return;
  }

  // Update atomically: only push event if it doesn't already exist in events array
  const result = await Communication.updateOne(
    {
      _id: communicationId,
      ownerId,
      "events.eventType": { $ne: eventType },
    },
    {
      $push: { events: { eventType, timestamp: ts } },
      $set: { status: eventType },
    }
  );

  const isDuplicate = result.modifiedCount === 0;
  if (isDuplicate) {
    // If it is duplicate, ensure status is still correct
    await Communication.updateOne(
      { _id: communicationId, ownerId },
      { $set: { status: eventType } }
    );
  }

  logger.info({ communicationId, eventType, isDuplicate }, "Webhook event processed successfully");
  res.status(200).json({ success: true, message: "Event recorded" });
});
