import { Schema, model, Document, Types } from "mongoose";

export type CampaignStatus = "ACTIVE" | "COMPLETED" | "FAILED";
export type CampaignChannel = "EMAIL" | "SMS" | "WHATSAPP" | "PUSH";

export interface ICampaign extends Document {
  ownerId: Types.ObjectId;
  campaignName: string;
  objective: string;
  naturalLanguageQuery?: string;
  audienceSize: number;
  audienceFilter?: Record<string, any>;
  mongoFilter?: Record<string, any>;
  channel: CampaignChannel;
  message: string;
  subject?: string;
  status: CampaignStatus;
  aiReasoning?: string;
  createdAt: Date;
  updatedAt: Date;
}

const campaignSchema = new Schema<ICampaign>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    campaignName: {
      type: String,
      required: true,
    },
    objective: {
      type: String,
      required: true,
    },
    naturalLanguageQuery: {
      type: String,
    },
    audienceSize: {
      type: Number,
      required: true,
      default: 0,
    },
    audienceFilter: {
      type: Schema.Types.Mixed,
    },
    mongoFilter: {
      type: Schema.Types.Mixed,
    },
    channel: {
      type: String,
      enum: ["EMAIL", "SMS", "WHATSAPP", "PUSH"],
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    subject: {
      type: String,
    },
    status: {
      type: String,
      enum: ["ACTIVE", "COMPLETED", "FAILED"],
      required: true,
      default: "ACTIVE",
    },
    aiReasoning: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

export const Campaign = model<ICampaign>("Campaign", campaignSchema);
