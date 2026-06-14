// Path: src/routes/analytics.routes.ts
import { Router } from "express";
import {
  campaignAnalytics,
  globalAnalytics,
} from "@/controllers/analytics.controller";

const router = Router();

router.get("/global", globalAnalytics);
router.get("/:campaignId", campaignAnalytics);

export default router;