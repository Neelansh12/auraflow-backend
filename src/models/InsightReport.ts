// Path: auraflow-backend/src/models/InsightReport.ts
import { Schema, model, Document, Types } from "mongoose";

export interface IInsightReport extends Document {
  ownerId: Types.ObjectId;
  generatedAt: Date;
  reportData: Record<string, any>;
  summary?: string;
  insights: Array<{
    title: string;
    description: string;
    metric: string;
    trend: "up" | "down" | "stable";
  }>;
  recommendations: Array<{
    action: string;
    reason: string;
    priority: "high" | "medium" | "low";
  }>;
  riskAlert?: string | null;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const insightReportSchema = new Schema<IInsightReport>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    generatedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    reportData: {
      type: Schema.Types.Mixed,
      required: true,
    },
    summary: {
      type: String,
    },
    insights: [
      {
        title: { type: String, required: true },
        description: { type: String, required: true },
        metric: { type: String, required: true },
        trend: { type: String, enum: ["up", "down", "stable"], required: true },
      },
    ],
    recommendations: [
      {
        action: { type: String, required: true },
        reason: { type: String, required: true },
        priority: { type: String, enum: ["high", "medium", "low"], required: true },
      },
    ],
    riskAlert: {
      type: String,
      default: null,
    },
    createdBy: {
      type: String,
      default: "System",
    },
  },
  {
    timestamps: true,
  }
);

export const InsightReport = model<IInsightReport>("InsightReport", insightReportSchema);
