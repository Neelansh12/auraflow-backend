import { Schema, model, Document, Types } from "mongoose";

export type EventType =
  | "SENT"
  | "DELIVERED"
  | "OPENED"
  | "READ"
  | "CLICKED"
  | "FAILED"
  | "PURCHASED";

export interface IEvent {
  eventType: EventType;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface ICommunication extends Document {
  ownerId: Types.ObjectId;
  customerId: string;
  campaignId: Types.ObjectId;
  channel: string;
  message: string;
  status: string;
  events: IEvent[];
  createdAt: Date;
  updatedAt: Date;
}

const eventSchema = new Schema<IEvent>(
  {
    eventType: {
      type: String,
      enum: ["SENT", "DELIVERED", "OPENED", "READ", "CLICKED", "FAILED", "PURCHASED"],
      required: true,
    },
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },
    metadata: {
      type: Schema.Types.Mixed,
    },
  },
  {
    _id: false,
  }
);

const communicationSchema = new Schema<ICommunication>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    customerId: {
      type: String,
      ref: "Customer",
      required: true,
      index: true,
    },
    campaignId: {
      type: Schema.Types.ObjectId,
      ref: "Campaign",
      required: true,
      index: true,
    },
    channel: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["PENDING", "SENT", "DELIVERED", "OPENED", "READ", "CLICKED", "FAILED", "PURCHASED"],
      required: true,
      default: "SENT",
    },
    events: [eventSchema],
  },
  {
    timestamps: true,
  }
);

// Critical index for analytics $unwind
communicationSchema.index({ campaignId: 1, "events.eventType": 1 });

export const Communication = model<ICommunication>("Communication", communicationSchema);
