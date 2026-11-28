import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/asyncHandler";
import { buildAudience } from "../services/audience.service";

const buildSchema = z.object({
  query: z.string().min(5, "Query must be at least 5 characters"),
});

export const buildAudienceHandler = asyncHandler(async (req: Request, res: Response) => {
  const { query } = buildSchema.parse(req.body);
  const result = await buildAudience(query, res.locals.authUserId);
  res.status(200).json({ success: true, data: result });
});
