// Path: src/routes/audience.routes.ts
import { Router } from "express";
import { buildAudienceHandler } from "@/controllers/audience.controller";

const router = Router();

router.post("/build", buildAudienceHandler);

export default router;