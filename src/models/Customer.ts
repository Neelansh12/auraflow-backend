import { Schema, model, Document, Types } from "mongoose";

export interface ICustomer extends Document {
  ownerId: Types.ObjectId;
  customerId: string;
  name: string;
  email: string;
  phone?: string;
  city?: string;
  age?: number;
  gender?: string;
  preferredCategory?: string;
  totalSpend: number;
  orderCount: number;
  lastOrderDate?: Date;
  loyaltyTier: string;
  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema<ICustomer>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    customerId: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
    },
    phone: {
      type: String,
    },
    city: {
      type: String,
    },
    age: {
      type: Number,
    },
    gender: {
      type: String,
      enum: ["Male", "Female", "Other"],
    },
    preferredCategory: {
      type: String,
    },
    totalSpend: {
      type: Number,
      required: true,
      default: 0,
    },
    orderCount: {
      type: Number,
      required: true,
      default: 0,
    },
    lastOrderDate: {
      type: Date,
    },
    loyaltyTier: {
      type: String,
      enum: ["Bronze", "Silver", "Gold", "Platinum"],
      required: true,
      default: "Bronze",
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes
customerSchema.index({ ownerId: 1, customerId: 1 }, { unique: true });
customerSchema.index({ ownerId: 1, email: 1 }, { unique: true });
customerSchema.index({ ownerId: 1, totalSpend: -1, lastOrderDate: -1 });
customerSchema.index({ ownerId: 1, loyaltyTier: 1, preferredCategory: 1 });

export const Customer = model<ICustomer>("Customer", customerSchema);
