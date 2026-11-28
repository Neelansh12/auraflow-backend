// Path: auraflow-backend/src/controllers/insight.controller.ts
import { Request, Response } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import { generateIntelligenceReport } from "../services/gemini.service";
import { getCustomerStats } from "../services/customer.service";
import { InsightReport } from "../models/InsightReport";

export const generateReport = asyncHandler(async (req: Request, res: Response) => {
  const ownerId = res.locals.authUserId;
  const stats = await getCustomerStats(ownerId);
  const reportData = await generateIntelligenceReport({
    totalCustomers: stats.totalCustomers,
    totalRevenue: Math.round(stats.totalRevenue),
    avgOrderValue: Math.round(stats.avgOrderValue),
    tierBreakdown: stats.tierBreakdown,
    topCategories: stats.topCategories,
    inactiveCount: stats.inactiveCount ?? 0,
    avgDaysSinceOrder: Math.round(stats.avgDaysSinceOrder),
  });

  const report = await InsightReport.create({
    ownerId,
    generatedAt: new Date(),
    reportData: stats,
    insights: reportData.insights.map((ins) => ({
      title: ins.title,
      description: ins.description,
      metric: ins.metric,
      trend: ins.trend as "up" | "down" | "stable",
    })),
    recommendations: reportData.recommendations.map((rec) => ({
      action: rec.action,
      reason: rec.reason,
      priority: rec.priority as "high" | "medium" | "low",
    })),
    riskAlert: reportData.riskAlert,
  });

  res.status(201).json({ success: true, data: report });
});

export const getRecentReport = asyncHandler(async (_req: Request, res: Response) => {
  const report = await InsightReport.findOne({ ownerId: res.locals.authUserId }).sort({ generatedAt: -1 }).lean();
  res.status(200).json({ success: true, data: report });
});

export const getReportById = asyncHandler(async (req: Request, res: Response) => {
  const report = await InsightReport.findOne({ _id: req.params.id, ownerId: res.locals.authUserId }).lean();
  if (!report) {
    res.status(404).json({ success: false, message: "Report not found" });
    return;
  }
  res.status(200).json({ success: true, data: report });
});

export const listReports = asyncHandler(async (_req: Request, res: Response) => {
  const reports = await InsightReport.find({ ownerId: res.locals.authUserId })
    .select("_id generatedAt")
    .sort({ generatedAt: -1 })
    .limit(10)
    .lean();
  res.status(200).json({ success: true, data: reports });
});
