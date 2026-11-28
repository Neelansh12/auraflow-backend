import { Customer } from "../models/Customer";
import { Order } from "../models/Order";
import { Campaign } from "../models/Campaign";
import { Communication } from "../models/Communication";
import { InsightReport } from "../models/InsightReport";
import { User } from "../models/User";

export async function migrateLegacyTenantData(): Promise<void> {
  const testUser = await User.findOne({ username: "test_user" }).select("_id").lean();
  const legacyRecordCounts = await Promise.all([
    Customer.countDocuments({ ownerId: null }),
    Order.countDocuments({ ownerId: null }),
    Campaign.countDocuments({ ownerId: null }),
    Communication.countDocuments({ ownerId: null }),
    InsightReport.countDocuments({ ownerId: null }),
  ]);
  const legacyRecordCount = legacyRecordCounts.reduce((sum, count) => sum + count, 0);

  if (!testUser && legacyRecordCount > 0) {
    throw new Error(
      "Legacy tenant data exists but the test_user account was not found; create test_user before starting the API."
    );
  }

  if (testUser) {
    const ownerFilter = { ownerId: null };
    const ownerUpdate = { $set: { ownerId: testUser._id } };
    await Promise.all([
      Customer.updateMany(ownerFilter, ownerUpdate),
      Order.updateMany(ownerFilter, ownerUpdate),
      Campaign.updateMany(ownerFilter, ownerUpdate),
      Communication.updateMany(ownerFilter, ownerUpdate),
      InsightReport.updateMany(ownerFilter, ownerUpdate),
    ]);
  }

  await Customer.collection.createIndex(
    { ownerId: 1, customerId: 1 },
    { unique: true, name: "ownerId_1_customerId_1" }
  );
  await Customer.collection.createIndex(
    { ownerId: 1, email: 1 },
    { unique: true, name: "ownerId_1_email_1" }
  );
  await Order.collection.createIndex(
    { ownerId: 1, orderId: 1 },
    { unique: true, name: "ownerId_1_orderId_1" }
  );

  for (const [collection, field] of [
    [Customer.collection, "customerId"],
    [Customer.collection, "email"],
    [Order.collection, "orderId"],
  ] as const) {
    const indexes = await collection.indexes();
    const legacyIndex = indexes.find(
      (index) => index.unique && Object.keys(index.key).length === 1 && index.key[field] === 1
    );
    if (legacyIndex?.name) {
      await collection.dropIndex(legacyIndex.name);
    }
  }
}
