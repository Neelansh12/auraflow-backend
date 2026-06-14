// Path: src/routes/webhook.routes.ts
import { Router } from "express";
import { receiveWebhook } from "@/controllers/webhook.controller";

const router = Router();

router.post("/", receiveWebhook);

export default router;