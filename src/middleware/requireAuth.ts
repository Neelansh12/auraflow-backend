import { RequestHandler } from "express";
import { clearSessionCookie, getSessionUserId } from "../services/auth-session.service";

export const requireAuth: RequestHandler = (request, response, next) => {
  const userId = getSessionUserId(request);
  if (!userId) {
    clearSessionCookie(response);
    response.status(401).json({ success: false, error: "Authentication required" });
    return;
  }

  response.locals.authUserId = userId;
  next();
};
