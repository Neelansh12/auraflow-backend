// Path: auraflow-backend/src/utils/csvParser.ts
// Purpose: Parse CSV buffers to records using stream interface

import { parse } from "csv-parse";
import { Readable } from "stream";

export interface ParsedCustomer {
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
  loyaltyTier?: string;
  customFields?: Record<string, any>;
}

export interface ParsedOrder {
  orderId: string;
  customerId?: string;
  customerEmail?: string;
  productName?: string;
  category?: string;
  amount: number;
  status: string;
  purchaseDate: Date;
}

const CUSTOMER_STANDARD_KEYS = new Set([
  "customerid",
  "name", "fullname", "customername", "firstandlastname", "firstlastname", "contactname",
  "email", "emailaddress",
  "phone", "phonenumber", "mobile", "tel",
  "city",
  "age",
  "gender",
  "preferredcategory", "category",
  "totalspend", "spend", "spent", "totalspent", "amountspent",
  "totalorders", "orders", "ordercount", "numberoforders",
  "lastorderdate", "lastpurchasedate", "lastpurchase", "date",
  "loyaltytier", "tier", "loyalty"
]);

function normalizeKeys(row: Record<string, any>): Record<string, any> {
  const normalized: Record<string, any> = {};
  for (const key of Object.keys(row)) {
    const cleanKey = key.toLowerCase().replace(/[^a-z0-9]/g, "");
    normalized[cleanKey] = row[key];
  }
  return normalized;
}

function getFieldValue(normalized: Record<string, any>, possibleKeys: string[]): any {
  for (const k of possibleKeys) {
    if (normalized[k] !== undefined && normalized[k] !== null) {
      return normalized[k];
    }
  }
  return undefined;
}

function isValidEmail(email: any): boolean {
  if (typeof email !== "string") return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
}

function computeLoyaltyTier(spend: number): string {
  if (spend >= 15000) return "Platinum";
  if (spend >= 5000) return "Gold";
  if (spend >= 1500) return "Silver";
  return "Bronze";
}

function parseOptionalNumber(value: any): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const parsed = parseInt(String(value).replace(/[^0-9-]/g, ""), 10);
  return Number.isNaN(parsed) ? undefined : parsed;
}

function normalizeGender(value: any): string | undefined {
  if (typeof value !== "string") return undefined;
  const gender = value.trim();
  return ["Male", "Female", "Other"].includes(gender) ? gender : undefined;
}

// Uses csv-parse stream and returns Promise<Record[]>
export function parseCSVStream(buffer: Buffer): Promise<Record<string, any>[]> {
  return new Promise((resolve, reject) => {
    const records: Record<string, any>[] = [];
    const parser = parse({
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });
    
    parser.on("data", (record) => {
      records.push(record);
    });
    parser.on("end", () => {
      resolve(records);
    });
    parser.on("error", (err) => {
      reject(err);
    });

    Readable.from(buffer).pipe(parser);
  });
}

export async function parseCustomerCSV(buffer: Buffer): Promise<ParsedCustomer[]> {
  const records = await parseCSVStream(buffer);
  const parsedCustomers: ParsedCustomer[] = [];

  for (const record of records) {
    const normalized = normalizeKeys(record);

    const name = getFieldValue(normalized, ["name", "fullname", "customername", "firstandlastname", "firstlastname", "contactname"]) || "Unknown";
    const email = getFieldValue(normalized, ["email", "emailaddress"]);

    // Skip rows with no valid email
    if (!isValidEmail(email)) {
      continue;
    }

    const customerId =
      getFieldValue(normalized, ["customerid"]) ||
      `CUST-${email.trim().toLowerCase().replace(/[^a-z0-9]/g, "-")}`;
    const phone = getFieldValue(normalized, ["phone", "phonenumber", "mobile", "tel"]);
    const city = getFieldValue(normalized, ["city"]);
    const age = parseOptionalNumber(getFieldValue(normalized, ["age"]));
    const gender = normalizeGender(getFieldValue(normalized, ["gender"]));
    const preferredCategory = getFieldValue(normalized, ["preferredcategory", "category"]);
    
    const spendRaw = getFieldValue(normalized, ["totalspend", "spend", "spent", "totalspent", "amountspent"]);
    const totalSpend = spendRaw !== undefined ? parseFloat(spendRaw) || 0 : 0;

    const ordersRaw = getFieldValue(normalized, ["totalorders", "orders", "ordercount", "numberoforders"]);
    const orderCount = ordersRaw !== undefined ? parseInt(ordersRaw, 10) || 0 : 0;

    const dateRaw = getFieldValue(normalized, ["lastorderdate", "lastpurchasedate", "lastpurchase", "date"]);
    let lastOrderDate: Date | undefined;
    if (dateRaw) {
      const d = new Date(dateRaw);
      if (!isNaN(d.getTime())) {
        lastOrderDate = d;
      }
    }

    let loyaltyTier = getFieldValue(normalized, ["loyaltytier", "tier", "loyalty"]);
    if (typeof loyaltyTier === "string") {
      loyaltyTier = loyaltyTier.trim();
    }
    if (!loyaltyTier) {
      loyaltyTier = computeLoyaltyTier(totalSpend);
    }

    // Capture extra fields into customFields
    const customFields: Record<string, any> = {};
    for (const key of Object.keys(record)) {
      const cleanKey = key.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (!CUSTOMER_STANDARD_KEYS.has(cleanKey)) {
        customFields[key] = record[key];
      }
    }

    parsedCustomers.push({
      customerId: String(customerId).trim(),
      name: name.trim(),
      email: email.trim(),
      phone: phone ? phone.trim() : undefined,
      city: city ? String(city).trim() : undefined,
      age,
      gender,
      preferredCategory: preferredCategory ? String(preferredCategory).trim() : undefined,
      totalSpend,
      orderCount,
      lastOrderDate,
      loyaltyTier,
      customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
    });
  }

  return parsedCustomers;
}

export async function parseOrderCSV(buffer: Buffer): Promise<ParsedOrder[]> {
  const records = await parseCSVStream(buffer);
  const parsedOrders: ParsedOrder[] = [];

  for (const record of records) {
    const normalized = normalizeKeys(record);

    const orderId = getFieldValue(normalized, ["orderid", "id"]);
    const customerId = getFieldValue(normalized, ["customerid"]);
    const customerEmail = getFieldValue(normalized, ["customeremail", "email", "customeremailaddress"]);

    // Skip rows with neither a customer id nor a valid email
    if (!customerId && !isValidEmail(customerEmail)) {
      continue;
    }

    // Skip if orderId is missing
    if (!orderId) {
      continue;
    }

    const amountRaw = getFieldValue(normalized, ["amount", "price", "total", "orderamount"]);
    const amount = amountRaw !== undefined ? parseFloat(amountRaw) || 0 : 0;

    const productName = getFieldValue(normalized, ["productname", "product", "item"]);
    const category = getFieldValue(normalized, ["category", "productcategory"]);
    const statusRaw = getFieldValue(normalized, ["status"]);
    const status = statusRaw ? statusRaw.trim() : "completed";

    const dateRaw = getFieldValue(normalized, ["purchasedate", "date", "createdat"]);
    let purchaseDate = new Date();
    if (dateRaw) {
      const d = new Date(dateRaw);
      if (!isNaN(d.getTime())) {
        purchaseDate = d;
      }
    }

    parsedOrders.push({
      orderId: String(orderId).trim(),
      customerId: customerId ? String(customerId).trim() : undefined,
      customerEmail: customerEmail ? customerEmail.trim() : undefined,
      productName: productName ? String(productName).trim() : undefined,
      category: category ? String(category).trim() : undefined,
      amount,
      status,
      purchaseDate,
    });
  }

  return parsedOrders;
}
