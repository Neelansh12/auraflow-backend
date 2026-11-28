// Path: auraflow-backend/src/services/channel/channelSimulator.ts
// Purpose: Asynchronously simulates the delivery lifecycle of a message (SENT, DELIVERED, OPENED, CLICKED, PURCHASED, FAILED)
//          using configurable probabilities, loyalty tier modifiers, and random delays. Calls the CRM Webhook endpoint to sync status.

import axios from "axios";
import { env } from "../../config/env";
import { logger } from "../../utils/logger";
import { Customer } from "../../models/Customer";

function randomDelay(min: number, max: number): Promise<void> {
  return new Promise((r) => setTimeout(r, Math.random() * (max - min) + min));
}

// Configurable global defaults
const PROB_SENT = 0.95;       // 95% chance to transition to SENT, 5% FAILED immediately
const PROB_DELIVERED = 0.90;  // of SENT, 90% chance to be DELIVERED, 10% FAILED
const PROB_OPENED = 0.70;     // of DELIVERED, 70% chance to be OPENED (fallback)
const PROB_CLICKED = 0.45;    // of OPENED, 45% chance to be CLICKED (fallback)

async function triggerWebhook(communicationId: string, ownerId: string, eventType: string) {
  try {
    const isLocal = !env.WEBHOOK_BASE_URL || env.WEBHOOK_BASE_URL.includes("localhost") || env.WEBHOOK_BASE_URL.includes("127.0.0.1");
    const baseUrl = isLocal ? `http://127.0.0.1:${env.PORT}` : env.WEBHOOK_BASE_URL;
    const webhookUrl = `${baseUrl}/api/webhook`;
    logger.info({ communicationId, eventType, webhookUrl }, "Channel Simulator: triggering webhook callback");
    await axios.post(
      webhookUrl,
      {
        communicationId,
        ownerId,
        eventType,
        timestamp: new Date().toISOString(),
      },
      {
        headers: {
          "x-webhook-signature": env.WEBHOOK_SECRET,
        },
      }
    );
  } catch (err: any) {
    logger.error(
      { err: err.message, communicationId, eventType },
      "Channel Simulator: failed to post webhook callback"
    );
  }
}

export async function simulateLifecycle(payload: {
  communicationId: string;
  campaignId: string;
  ownerId: string;
  customerId: string;
  channel: string;
  message: string;
}): Promise<void> {
  const { communicationId, customerId, ownerId } = payload;

  try {
    // Determine segment-specific probabilities (Safe mode)
    let probOpened = PROB_OPENED;
    let probClicked = PROB_CLICKED;

    try {
      const customer = await Customer.findOne({ ownerId, customerId }).lean();
      if (customer) {
        const ninetyDaysAgo = new Date(Date.now() - 90 * 86400000);
        const isInactive = customer.lastOrderDate && new Date(customer.lastOrderDate) < ninetyDaysAgo;

        if (isInactive) {
          probOpened = 0.25;
          probClicked = 0.10;
        } else if (customer.loyaltyTier === "Platinum") {
          probOpened = 0.85;
          probClicked = 0.60;
        } else if (customer.loyaltyTier === "Gold") {
          probOpened = 0.75;
          probClicked = 0.50;
        } else if (customer.loyaltyTier === "Silver") {
          probOpened = 0.60;
          probClicked = 0.35;
        } else if (customer.loyaltyTier === "Bronze") {
          probOpened = 0.45;
          probClicked = 0.20;
        }
      }
    } catch (dbErr: any) {
      logger.warn({ dbErr: dbErr.message, customerId }, "Channel Simulator: failed to load customer segment info, falling back to defaults");
    }

    // ── SENT ─────────────────────────────────────────────────────────
    await randomDelay(1000, 3000);
    if (Math.random() < PROB_SENT) {
      await triggerWebhook(communicationId, ownerId, "SENT");
    } else {
      await triggerWebhook(communicationId, ownerId, "FAILED");
      return;
    }

    // ── DELIVERED ─────────────────────────────────────────────────────
    await randomDelay(2000, 5000);
    if (Math.random() < PROB_DELIVERED) {
      await triggerWebhook(communicationId, ownerId, "DELIVERED");
    } else {
      await triggerWebhook(communicationId, ownerId, "FAILED");
      return;
    }

    // ── OPENED ────────────────────────────────────────────────────────
    if (Math.random() < probOpened) {
      await randomDelay(2000, 6000);
      await triggerWebhook(communicationId, ownerId, "OPENED");

      // ── CLICKED ──────────────────────────────────────────────────────
      if (Math.random() < probClicked) {
        await randomDelay(1000, 4000);
        await triggerWebhook(communicationId, ownerId, "CLICKED");

        // ── PURCHASED ────────────────────────────────────────────────────
        const PROB_PURCHASED = 0.18; // 18% of clicked convert to purchase
        if (Math.random() < PROB_PURCHASED) {
          await randomDelay(2000, 5000);
          await triggerWebhook(communicationId, ownerId, "PURCHASED");
        }
      }
    }
  } catch (err: any) {
    logger.error({ communicationId, err: err.message }, "Channel Simulator: error in lifecycle simulation");
  }
}
