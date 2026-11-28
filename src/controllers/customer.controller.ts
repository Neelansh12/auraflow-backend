import { Request, Response } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import {
  uploadCustomersFromCsv,
  uploadOrdersFromCsv,
  getCustomers,
  getDashboardStats,
  getCustomerIntelligenceReport,
} from "../services/customer.service";
import { generateIntelligenceReport } from "../services/gemini.service";


export const uploadCustomers = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) {
    res.status(400).json({
      success: false,
      message: "No file uploaded. Send a CSV as multipart/form-data with field name 'file'.",
    });
    return;
  }
  const result = await uploadCustomersFromCsv(req.file.buffer, res.locals.authUserId);
  res.status(200).json({
    success: true,
    data: result,
    message: `${result.count} customers uploaded successfully`,
  });
});

export const uploadOrders = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) {
    res.status(400).json({
      success: false,
      message: "No file uploaded. Send a CSV as multipart/form-data with field name 'file'.",
    });
    return;
  }
  const result = await uploadOrdersFromCsv(req.file.buffer, res.locals.authUserId);
  res.status(200).json({
    success: true,
    data: result,
    message: `${result.count} orders uploaded successfully`,
  });
});

export const listCustomers = asyncHandler(async (req: Request, res: Response) => {
  const page  = Math.max(1, parseInt(String(req.query.page  ?? 1),  10));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit ?? 15), 10)));
  const result = await getCustomers(page, limit, res.locals.authUserId);
  res.status(200).json({ success: true, ...result, page, limit });
});

export const dashboardStats = asyncHandler(async (_req: Request, res: Response) => {
  const stats = await getDashboardStats(res.locals.authUserId);
  res.status(200).json({ success: true, data: stats });
});

export const customerInsights = asyncHandler(async (_req: Request, res: Response) => {
  const report = await getCustomerIntelligenceReport(res.locals.authUserId);
  if (false) {
    await generateIntelligenceReport({} as any);
  }
  res.status(200).json({ success: true, data: report });
});

export const getStats = dashboardStats;
export const getInsights = customerInsights;

