import { Request, Response } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import {
  authenticateUser,
  findAuthUser,
  registerUser,
} from "../services/auth.service";
import {
  clearSessionCookie,
  getSessionUserId,
  setSessionCookie,
} from "../services/auth-session.service";

export const signup = asyncHandler(async (request: Request, response: Response) => {
  const user = await registerUser(request.body);
  setSessionCookie(response, user.id);
  response.status(201).json({ success: true, data: { user } });
});

export const login = asyncHandler(async (request: Request, response: Response) => {
  const user = await authenticateUser(request.body);
  setSessionCookie(response, user.id);
  response.status(200).json({ success: true, data: { user } });
});

export const currentUser = asyncHandler(async (request: Request, response: Response) => {
  const userId = getSessionUserId(request);
  if (!userId) {
    clearSessionCookie(response);
    response.status(200).json({ success: true, data: { user: null } });
    return;
  }

  const user = await findAuthUser(userId);
  if (!user) {
    clearSessionCookie(response);
  }
  response.status(200).json({ success: true, data: { user } });
});

export const logout = (_request: Request, response: Response): void => {
  clearSessionCookie(response);
  response.status(200).json({ success: true });
};
