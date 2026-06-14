// Path: auraflow-backend/src/routes/channel.routes.ts
// Purpose: Maps routes for simulated external channel gateway requests.

import { Router } from "express";
import { handleSend } from "../controllers/channel.controller";

const router = Router();

router.post("/send", handleSend);

export default router;
