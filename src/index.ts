import express from "express";
import cors from "cors";
import helmet from "helmet";
import { connectDB } from "./config/db";
import { env } from "./config/env";
import { logger } from "./utils/logger";
import { errorHandler } from "./middleware/errorHandler";
import { requireAuth } from "./middleware/requireAuth";
import { requireInternalChannel } from "./middleware/requireInternalChannel";

// Routes
import customerRoutes  from "./routes/customer.routes";
import audienceRoutes  from "./routes/audience.routes";
import campaignRoutes  from "./routes/campaign.routes";
import analyticsRoutes from "./routes/analytics.routes";
import advisorRoutes   from "./routes/advisor.routes";
import webhookRoutes   from "./routes/webhook.routes";
import channelRoutes   from "./routes/channel.routes";
import insightRoutes   from "./routes/insight.routes";
import authRoutes      from "./routes/auth.routes";

const app = express();

// Security & parsing
app.use(helmet());
const allowedOrigins = [
  "http://localhost:3000",
  ...env.FRONTEND_URL.split(",").map(o => o.trim())
];
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: "10mb" }));

// Health check — Railway uses this
app.get("/health", (_, res) => {
  res.json({ status: "ok", project: "AuraFlow AI", timestamp: new Date().toISOString() });
});

// Mount routes
app.use("/api/auth", authRoutes);
app.use("/api/webhook", webhookRoutes);
app.use("/api/customers", requireAuth, customerRoutes);
app.use("/api/audience", requireAuth, audienceRoutes);
app.use("/api/campaigns", requireAuth, campaignRoutes);
app.use("/api/analytics", requireAuth, analyticsRoutes);
app.use("/api/advisor", requireAuth, advisorRoutes);
app.use("/api/channel", requireInternalChannel, channelRoutes);
app.use("/api/insights", requireAuth, insightRoutes);

// Global error handler — must be last
app.use(errorHandler);

async function bootstrap() {
  await connectDB();
  app.listen(Number(env.PORT), () => {
    logger.info(`🚀 AuraFlow API running on port ${env.PORT}`);
  });
}

bootstrap();