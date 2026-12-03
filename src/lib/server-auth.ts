import "server-only";

import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { betterAuth } from "better-auth";
import { getSessionCookie } from "better-auth/cookies";
import { MongoClient } from "mongodb";
import { headers } from "next/headers";
import { after } from "next/server";
import { sendAuthEmail } from "./auth-email";

function requireEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Set ${name} in .env.local.`);
  return value;
}

const mongoGlobal = globalThis as typeof globalThis & {
  cmnexaMongoConnection?: Promise<MongoClient>;
};
const databaseName = "cmnexa_invoice_studio";

function getMongoClient() {
  if (mongoGlobal.cmnexaMongoConnection) {
    return mongoGlobal.cmnexaMongoConnection;
  }

  const client = new MongoClient(requireEnv("MONGODB_URI"), {
    serverSelectionTimeoutMS: 5000,
    maxPoolSize: 10,
  });

  // Discard a failed client so the next request can establish a new connection.
  const connection = client.connect().catch((error: unknown) => {
    forgetConnection();
    throw error;
  });

  function forgetConnection() {
    if (mongoGlobal.cmnexaMongoConnection === connection) {
      mongoGlobal.cmnexaMongoConnection = undefined;
    }
  }

  client.once("topologyClosed", forgetConnection);
  mongoGlobal.cmnexaMongoConnection = connection;
  return connection;
}

export async function getDatabase() {
  const client = await getMongoClient();
  return client.db(databaseName);
}

function googleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) return null;

  return {
    clientId,
    clientSecret,
    prompt: "select_account" as const,
    requireEmailVerification: true,
  };
}

export function isGoogleEnabled() {
  return googleConfig() !== null;
}

function createAuth(client: MongoClient) {
  const secret = requireEnv("BETTER_AUTH_SECRET");

  if (secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET must contain at least 32 characters.");
  }

  const google = googleConfig();

  return betterAuth({
    appName: "CMNexa Invoice Studio",
    baseURL: requireEnv("BETTER_AUTH_URL"),
    secret,
    database: mongodbAdapter(client.db(databaseName), { client }),
    user: { modelName: "auth_users" },
    session: { modelName: "auth_sessions" },
    verification: { modelName: "auth_verifications" },
    account: {
      modelName: "auth_accounts",
      encryptOAuthTokens: true,
      accountLinking: {
        enabled: true,
        requireLocalEmailVerified: true,
      },
    },
    socialProviders: google ? { google } : {},
    emailAndPassword: {
      enabled: true,
      autoSignIn: false,
      requireEmailVerification: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 1800,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url }) =>
        sendAuthEmail("reset", user.email, url),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: false,
      autoSignInAfterVerification: false,
      expiresIn: 3600,
      sendVerificationEmail: ({ user, url }) =>
        sendAuthEmail("verify", user.email, url),
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      modelName: "auth_rate_limits",
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-up/email": { window: 600, max: 5 },
        "/send-verification-email": { window: 300, max: 3 },
        "/request-password-reset": { window: 300, max: 3 },
      },
    },
    advanced: {
      backgroundTasks: { handler: (task) => after(task) },
    },
  });
}

let auth: { client: MongoClient; instance: ReturnType<typeof createAuth> } | undefined;

export async function getAuth() {
  const client = await getMongoClient();

  if (auth?.client !== client) {
    auth = { client, instance: createAuth(client) };
  }

  return auth.instance;
}

export async function getStudioUser() {
  const requestHeaders = await headers();
  if (!getSessionCookie(requestHeaders)) return null;

  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: requestHeaders });

  return session?.user.emailVerified ? session.user : null;
}