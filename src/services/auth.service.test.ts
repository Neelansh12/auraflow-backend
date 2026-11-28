import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { User } from "../models/User";
import { Customer } from "../models/Customer";
import { Order } from "../models/Order";
import { Campaign } from "../models/Campaign";
import { Communication } from "../models/Communication";
import { InsightReport } from "../models/InsightReport";
import { hashPassword, verifyPassword } from "./auth.service";

describe("auth password handling", () => {
  it("stores password hashes that verify without storing the original password", async () => {
    const password = "AuraFlow-test-pass-92";
    const passwordHash = await hashPassword(password);

    assert.notEqual(passwordHash, password);
    assert.equal(await verifyPassword(password, passwordHash), true);
    assert.equal(await verifyPassword("incorrect-password", passwordHash), false);
  });

  it("rejects malformed stored password hashes", async () => {
    assert.equal(await verifyPassword("any-password", "not-a-valid-hash"), false);
  });

  it("enforces unique usernames and email addresses in MongoDB", () => {
    assert.equal(User.schema.path("username").options.unique, true);
    assert.equal(User.schema.path("username").options.lowercase, true);
    assert.equal(User.schema.path("email").options.unique, true);
  });

  it("requires ownership on every account-specific data model", () => {
    for (const model of [Customer, Order, Campaign, Communication, InsightReport]) {
      assert.equal(model.schema.path("ownerId").options.required, true);
    }
  });

  it("enforces customer and order identifiers per account rather than globally", () => {
    assert.deepEqual(
      Customer.schema.indexes()
        .filter((index: [Record<string, number>, { unique?: boolean }]) => index[1]?.unique)
        .map((index: [Record<string, number>, { unique?: boolean }]) => index[0]),
      [
        { ownerId: 1, customerId: 1 },
        { ownerId: 1, email: 1 },
      ]
    );
    assert.deepEqual(
      Order.schema.indexes()
        .filter((index: [Record<string, number>, { unique?: boolean }]) => index[1]?.unique)
        .map((index: [Record<string, number>, { unique?: boolean }]) => index[0]),
      [{ ownerId: 1, orderId: 1 }]
    );
  });
});
