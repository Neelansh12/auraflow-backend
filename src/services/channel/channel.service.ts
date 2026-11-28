// Path: auraflow-backend/src/services/channel/channel.service.ts
// Purpose: Handles routing messages through simulated channel deliveries. Queues simulation lifecycle tasks asynchronously.

import { simulateLifecycle } from "./channelSimulator";
import { logger } from "../../utils/logger";

interface SendPayload {
  communicationId: string;
  campaignId: string;
  ownerId: string;
  customerId: string;
  channel: string;
  message: string;
}

export async function sendToChannel(payload: SendPayload) {
  logger.info({ communicationId: payload.communicationId }, "Channel Service: accepting message delivery request");

  // Run simulation asynchronously in a non-blocking fire-and-forget execution block
  simulateLifecycle(payload).catch((err) => {
    logger.error(
      { err: err instanceof Error ? err.message : String(err), communicationId: payload.communicationId },
      "Channel Service: simulation lifecycle tracking error"
    );
  });

  return {
    success: true,
    accepted: true,
  };
}
