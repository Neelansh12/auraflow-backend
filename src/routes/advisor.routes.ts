// Path: src/routes/advisor.routes.ts
import { Router } from "express";
import { askAdvisorHandler } from "@/controllers/advisor.controller";
import { rateLimiter } from "../middleware/rateLimiter";

const router = Router();

// Limit advisor queries to 10 requests per minute
router.post("/ask", rateLimiter(60000, 10), askAdvisorHandler);

export default router;