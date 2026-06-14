import express from "express";
import cors from "cors";
import helmet from "helmet";
import { connectDB } from "./config/db";
import { env } from "./config/env";
import { logger } from "./utils/logger";
import { errorHandler } from "./middleware/errorHandler";

// Routes
import customerRoutes  from "./routes/customer.routes";
import audienceRoutes  from "./routes/audience.routes";
import campaignRoutes  from "./routes/campaign.routes";
import analyticsRoutes from "./routes/analytics.routes";
import advisorRoutes   from "./routes/advisor.routes";
import webhookRoutes   from "./routes/webhook.routes";
import channelRoutes   from "./routes/channel.routes";
import insightRoutes   from "./routes/insight.routes";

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
app.use("/api/customers",  customerRoutes);
app.use("/api/audience",   audienceRoutes);
app.use("/api/campaigns",  campaignRoutes);
app.use("/api/analytics",  analyticsRoutes);
app.use("/api/advisor",    advisorRoutes);
app.use("/api/webhook",    webhookRoutes);
app.use("/api/channel",    channelRoutes);
app.use("/api/insights",   insightRoutes);

// Global error handler — must be last
app.use(errorHandler);

async function bootstrap() {
  await connectDB();
  app.listen(Number(env.PORT), () => {
    logger.info(`🚀 AuraFlow API running on port ${env.PORT}`);
  });
}

bootstrap();