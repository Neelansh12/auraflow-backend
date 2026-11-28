import { Customer } from "../models/Customer";
import { Order } from "../models/Order";
import { Types } from "mongoose";
import { parseCustomerCSV, ParsedCustomer, parseOrderCSV, ParsedOrder } from "../utils/csvParser";
import { generateIntelligenceReport } from "../services/gemini.service";
import { logger } from "../utils/logger";

export async function uploadCustomersFromCsv(buffer: Buffer, ownerId: string): Promise<{ count: number }> {
  const ownerObjectId = new Types.ObjectId(ownerId);
  const rows = await parseCustomerCSV(buffer);
  if (rows.length === 0) {
    throw new Error("No valid rows found in CSV. Ensure name and email columns exist.");
  }
  const ops = rows.map((row: ParsedCustomer) => ({
    updateOne: {
      filter: { ownerId: ownerObjectId, email: row.email },
      update: { $set: { ...row, ownerId: ownerObjectId } },
      upsert: true,
    },
  }));
  const result = await Customer.bulkWrite(ops, { ordered: false });
  const count = result.upsertedCount + result.modifiedCount;
  logger.info({ count, total: rows.length }, "Customers upserted");
  return { count };
}

export async function getCustomers(page: number, limit: number, ownerId: string) {
  const skip = (page - 1) * limit;
  const [data, total] = await Promise.all([
    Customer.find({ ownerId }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Customer.countDocuments({ ownerId }),
  ]);
  return { data, total };
}

export async function getDashboardStats(ownerId: string) {
  const ownerObjectId = new Types.ObjectId(ownerId);
  const ninetyDaysAgo = new Date(Date.now() - 90 * 86400000);
  const [totalCustomers, totalOrders, spendAgg, tierAgg, inactiveCount] = await Promise.all([
    Customer.countDocuments({ ownerId }),
    Order.countDocuments({ ownerId }),
    Customer.aggregate([
      { $match: { ownerId: ownerObjectId } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$totalSpend" },
          avgSpend: { $avg: "$totalSpend" },
        },
      },
    ]),
    Customer.aggregate([
      { $match: { ownerId: ownerObjectId } },
      { $group: { _id: "$loyaltyTier", count: { $sum: 1 } } },
    ]),
    Customer.countDocuments({ ownerId, lastOrderDate: { $lt: ninetyDaysAgo } }),
  ]);
  return {
    totalCustomers,
    totalOrders,
    totalRevenue: spendAgg[0]?.totalRevenue ?? 0,
    avgSpend: spendAgg[0]?.avgSpend ?? 0,
    tierBreakdown: Object.fromEntries(tierAgg.map((t: { _id: string; count: number }) => [t._id, t.count])),
    inactiveCustomers: inactiveCount,
  };
}

export async function getCustomerIntelligenceReport(ownerId: string) {
  const ownerObjectId = new Types.ObjectId(ownerId);
  const ninetyDaysAgo = new Date(Date.now() - 90 * 86400000);
  const [totalCustomers, spendAgg, tierAgg, categoryAgg, inactiveCount, daysAgg] = await Promise.all([
    Customer.countDocuments({ ownerId }),
    Customer.aggregate([
      { $match: { ownerId: ownerObjectId } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$totalSpend" },
          avgSpend: { $avg: "$totalSpend" },
          avgOrders: { $avg: "$orderCount" },
        },
      },
    ]),
    Customer.aggregate([
      { $match: { ownerId: ownerObjectId } },
      { $group: { _id: "$loyaltyTier", count: { $sum: 1 } } },
    ]),
    Order.aggregate([
      { $match: { ownerId: ownerObjectId } },
      { $group: { _id: "$category", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Customer.countDocuments({ ownerId, lastOrderDate: { $lt: ninetyDaysAgo } }),
    Customer.aggregate([
      { $match: { ownerId: ownerObjectId, lastOrderDate: { $exists: true, $ne: null } } },
      {
        $group: {
          _id: null,
          avgDays: {
            $avg: {
              $divide: [
                { $subtract: [new Date(), "$lastOrderDate"] },
                1000 * 60 * 60 * 24
              ]
            }
          }
        }
      }
    ]),
  ]);

  const totalRevenue = spendAgg[0]?.totalRevenue ?? 0;
  const avgDaysSinceOrder = daysAgg[0]?.avgDays ?? 0;

  const totalOrders = await Order.countDocuments({ ownerId });
  const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  const stats = {
    totalCustomers,
    totalRevenue: Math.round(totalRevenue),
    avgOrderValue: Math.round(avgOrderValue),
    tierBreakdown: Object.fromEntries(
      tierAgg.map((t: { _id: string; count: number }) => [t._id, t.count])
    ),
    topCategories: categoryAgg.map((c: { _id: string }) => c._id),
    inactiveCount,
    avgDaysSinceOrder: Math.round(avgDaysSinceOrder),
  };

  return generateIntelligenceReport(stats);
}

export const processCustomerCSV = uploadCustomersFromCsv;

export async function getCustomerStats(ownerId: string) {
  const ownerObjectId = new Types.ObjectId(ownerId);
  const ninetyDaysAgo = new Date(Date.now() - 90 * 86400000);
  const [totalCustomers, spendAgg, tierAgg, categoryAgg, inactiveCount, daysAgg] = await Promise.all([
    Customer.countDocuments({ ownerId }),
    Customer.aggregate([
      { $match: { ownerId: ownerObjectId } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$totalSpend" },
          avgOrderCount: { $avg: "$orderCount" },
        },
      },
    ]),
    Customer.aggregate([
      { $match: { ownerId: ownerObjectId } },
      { $group: { _id: "$loyaltyTier", count: { $sum: 1 } } },
    ]),
    Order.aggregate([
      { $match: { ownerId: ownerObjectId } },
      { $group: { _id: "$category", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Customer.countDocuments({ ownerId, lastOrderDate: { $lt: ninetyDaysAgo } }),
    Customer.aggregate([
      { $match: { ownerId: ownerObjectId, lastOrderDate: { $exists: true, $ne: null } } },
      {
        $group: {
          _id: null,
          avgDays: {
            $avg: {
              $divide: [
                { $subtract: [new Date(), "$lastOrderDate"] },
                1000 * 60 * 60 * 24
              ]
            }
          }
        }
      }
    ]),
  ]);

  const totalRevenue = spendAgg[0]?.totalRevenue ?? 0;
  const avgOrderCount = spendAgg[0]?.avgOrderCount ?? 0;
  const avgDaysSinceOrder = daysAgg[0]?.avgDays ?? 0;

  const totalOrders = await Order.countDocuments({ ownerId });
  const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  return {
    totalCustomers,
    totalRevenue,
    avgOrderValue: Math.round(avgOrderValue),
    avgOrderCount: Math.round(avgOrderCount * 10) / 10,
    tierBreakdown: Object.fromEntries(
      tierAgg.map((t: { _id: string; count: number }) => [t._id, t.count])
    ),
    topCategories: categoryAgg.map((c: { _id: string }) => c._id),
    inactiveCount,
    avgDaysSinceOrder: Math.round(avgDaysSinceOrder),
  };
}

async function recalculateCustomerMetrics(customerIds: string[], ownerId: string) {
  for (const customerId of customerIds) {
    try {
      const customer = await Customer.findOne({ ownerId, customerId });
      if (!customer) continue;

      const customerOrders = await Order.find({ ownerId, customerId }).lean();
      if (customerOrders.length === 0) continue;

      const totalSpend = customerOrders.reduce((sum, o) => sum + o.amount, 0);
      const orderCount = customerOrders.length;
      const lastOrderDate = new Date(Math.max(...customerOrders.map(o => o.purchaseDate.getTime())));

      // Recompute loyalty tier based on updated spend
      let loyaltyTier = "Bronze";
      if (totalSpend >= 15000) loyaltyTier = "Platinum";
      else if (totalSpend >= 5000) loyaltyTier = "Gold";
      else if (totalSpend >= 1500) loyaltyTier = "Silver";

      await Customer.updateOne(
        { ownerId, customerId },
        { $set: { totalSpend, orderCount, lastOrderDate, loyaltyTier } }
      );
    } catch (err: any) {
      logger.error({ err: err.message, customerId }, "Failed to recalculate metrics for customer");
    }
  }
}

export async function uploadOrdersFromCsv(buffer: Buffer, ownerId: string): Promise<{ count: number }> {
  const ownerObjectId = new Types.ObjectId(ownerId);
  const rows = await parseOrderCSV(buffer);
  if (rows.length === 0) {
    throw new Error("No valid rows found in CSV. Ensure orderId and either customerId or customerEmail exist.");
  }

  const emails = Array.from(
    new Set(rows.map((r) => r.customerEmail).filter((email): email is string => Boolean(email)))
  );
  const customers = emails.length > 0
    ? await Customer.find({ ownerId, email: { $in: emails } }).select("email customerId").lean()
    : [];
  const customerMap = new Map(customers.map((c) => [c.email, c.customerId]));

  const ops = rows.map((row: ParsedOrder) => {
    const customerId = row.customerId || (row.customerEmail ? customerMap.get(row.customerEmail) || row.customerEmail : undefined);
    return {
      updateOne: {
        filter: { ownerId: ownerObjectId, orderId: row.orderId },
        update: {
          $set: {
            ownerId: ownerObjectId,
            orderId: row.orderId,
            customerId,
            productName: row.productName || "Cosmetics Purchase",
            category: row.category || "Makeup",
            amount: row.amount,
            purchaseDate: row.purchaseDate,
          },
        },
        upsert: true,
      },
    };
  });

  const result = await Order.bulkWrite(ops, { ordered: false });
  const count = result.upsertedCount + result.modifiedCount;
  logger.info({ count, total: rows.length }, "Orders upserted");

  // Asynchronously recalculate customer metrics
  const customerIds = Array.from(
    new Set(rows.map((row) => row.customerId || (row.customerEmail ? customerMap.get(row.customerEmail) : undefined)).filter((id): id is string => Boolean(id)))
  );
  recalculateCustomerMetrics(customerIds, ownerId).catch((err) =>
    logger.error({ err }, "Failed to trigger background recalculation of customer metrics")
  );

  return { count };
}
