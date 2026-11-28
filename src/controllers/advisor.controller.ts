import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/asyncHandler";
import { askAdvisor } from "../services/advisor.service";
import { getCustomerStats } from "../services/customer.service";

const askSchema = z.object({
  question: z.string().min(3, "Question must be at least 3 characters"),
});

export const askAdvisorHandler = asyncHandler(async (req: Request, res: Response) => {
  const { question } = askSchema.parse(req.body);
  const stats = await getCustomerStats(res.locals.authUserId);
  const answer = await askAdvisor(question, res.locals.authUserId);
  res.status(200).json({ success: true, data: { answer, stats } });
});

