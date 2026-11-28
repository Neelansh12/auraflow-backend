import { Schema, model, Document, Types } from "mongoose";

export interface IOrder extends Document {
  ownerId: Types.ObjectId;
  orderId: string;
  customerId: string;
  productName: string;
  category: string;
  amount: number;
  purchaseDate: Date;
  createdAt: Date;
  updatedAt: Date;
}

const orderSchema = new Schema<IOrder>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    orderId: {
      type: String,
      required: true,
    },
    customerId: {
      type: String,
      required: true,
      index: true,
    },
    productName: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    purchaseDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes
orderSchema.index({ ownerId: 1, orderId: 1 }, { unique: true });
orderSchema.index({ ownerId: 1, customerId: 1, purchaseDate: -1 });
orderSchema.index({ ownerId: 1, category: 1, purchaseDate: -1 });

export const Order = model<IOrder>("Order", orderSchema);
