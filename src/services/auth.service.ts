import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { User } from "../models/User";

const signupSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80, "Name must be 80 characters or fewer"),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Username must be at least 3 characters")
    .max(32, "Username must be 32 characters or fewer")
    .regex(/^[a-z0-9][a-z0-9._-]*$/, "Username can contain letters, numbers, dots, underscores, and hyphens"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128, "Password must be 128 characters or fewer"),
});

const loginSchema = z.object({
  identifier: z.string().trim().toLowerCase().min(1, "Enter your username or email").max(254),
  password: z.string().min(1, "Password is required").max(128),
});

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  username: string;
}

export class AuthError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "AuthError";
  }
}

function parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new AuthError(400, parsed.error.issues[0]?.message ?? "Invalid request");
  }
  return parsed.data;
}

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, 64, (error, key) => {
      if (error) {
        reject(error);
      } else {
        resolve(key);
      }
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);
  return `${salt.toString("hex")}:${key.toString("hex")}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [saltHex, keyHex, ...extra] = storedHash.split(":");
  if (
    extra.length > 0 ||
    !/^[a-f0-9]{32}$/i.test(saltHex ?? "") ||
    !/^[a-f0-9]{128}$/i.test(keyHex ?? "")
  ) {
    return false;
  }

  const expectedKey = Buffer.from(keyHex, "hex");
  const actualKey = await deriveKey(password, Buffer.from(saltHex, "hex"));
  return timingSafeEqual(actualKey, expectedKey);
}

function toAuthUser(user: { _id: { toString(): string }; name: string; email: string; username: string }): AuthUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    username: user.username,
  };
}

function duplicateKeyField(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error) || error.code !== 11000) {
    return undefined;
  }

  const duplicateError = error as {
    keyPattern?: Record<string, unknown>;
    keyValue?: Record<string, unknown>;
  };
  return Object.keys(duplicateError.keyPattern ?? duplicateError.keyValue ?? {})[0];
}

export async function registerUser(input: unknown): Promise<AuthUser> {
  const details = parseInput(signupSchema, input);
  const { password, ...userDetails } = details;

  try {
    const user = await User.create({
      ...userDetails,
      passwordHash: await hashPassword(password),
    });
    return toAuthUser(user);
  } catch (error) {
    const field = duplicateKeyField(error);
    if (field === "username") {
      throw new AuthError(409, "That username is already taken");
    }
    if (field === "email") {
      throw new AuthError(409, "An account with that email already exists");
    }
    throw error;
  }
}

export async function authenticateUser(input: unknown): Promise<AuthUser> {
  const details = parseInput(loginSchema, input);
  const user = await User.findOne({
    $or: [{ username: details.identifier }, { email: details.identifier }],
  }).select("+passwordHash");

  if (!user || !(await verifyPassword(details.password, user.passwordHash))) {
    throw new AuthError(401, "Invalid username/email or password");
  }

  return toAuthUser(user);
}

export async function findAuthUser(userId: string): Promise<AuthUser | null> {
  const user = await User.findById(userId);
  return user ? toAuthUser(user) : null;
}
