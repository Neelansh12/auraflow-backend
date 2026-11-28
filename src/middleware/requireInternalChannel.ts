import { timingSafeEqual } from "node:crypto";
import { RequestHandler } from "express";
import { getInternalChannelToken } from "../utils/internalChannelToken";

const HEADER_NAME = "x-auraflow-internal-channel";

export const requireInternalChannel: RequestHandler = (request, response, next) => {
  const providedToken = request.get(HEADER_NAME);
  const expectedToken = Buffer.from(getInternalChannelToken(), "hex");
  const receivedToken = Buffer.from(providedToken ?? "", "hex");

  if (
    receivedToken.length !== expectedToken.length ||
    !timingSafeEqual(receivedToken, expectedToken)
  ) {
    response.status(401).json({ success: false, error: "Internal authorization required" });
    return;
  }

  next();
};
