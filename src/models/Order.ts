import { Schema, model, Document } from "mongoose";

export interface IOrder extends Document {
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
    orderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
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
orderSchema.index({ customerId: 1, purchaseDate: -1 });
orderSchema.index({ category: 1, purchaseDate: -1 });

export const Order = model<IOrder>("Order", orderSchema);
