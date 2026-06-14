// Path: src/routes/campaign.routes.ts
import { Router } from "express";
import {
  generateCampaignMessage,
  createCampaign,
  listCampaigns,
  getCampaign,
} from "../controllers/campaign.controller";
import { rateLimiter } from "../middleware/rateLimiter";

const router = Router();

router.get("/", listCampaigns);
router.get("/:campaignId", getCampaign);
// Limit campaign copy generation to 10 requests per minute
router.post("/generate-message", rateLimiter(60000, 10), generateCampaignMessage);
router.post("/", createCampaign);
router.post("/create", createCampaign);

export default router;