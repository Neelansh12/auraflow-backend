// Path: auraflow-backend/src/routes/insight.routes.ts
import { Router } from "express";
import {
  generateReport,
  getRecentReport,
  getReportById,
  listReports,
} from "../controllers/insight.controller";
import { rateLimiter } from "../middleware/rateLimiter";

const router = Router();

// Limit insights generation to 5 requests per minute
router.post("/generate", rateLimiter(60000, 5), generateReport);
router.get("/recent", getRecentReport);
router.get("/history", listReports);
router.get("/:id", getReportById);

export default router;
