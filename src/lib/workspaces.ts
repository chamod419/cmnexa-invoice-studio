import "server-only";

import { MongoServerError } from "mongodb";
import { redirect } from "next/navigation";
import { categoryGroups } from "./business-categories";
import { currencies, type Currency } from "./quotation";
import type { Contact } from "./quotation-studio";
import { getDatabase, getStudioUser } from "./server-auth";

export type WorkspaceProfile = {
  name: string;
  categoryId: string;
  currency: Currency;
  business?: Contact;
  logo?: string | null;
  templateId?: string;
};

type WorkspaceDocument = WorkspaceProfile & {
  _id: string;
  createdAt: Date;
};

async function workspaces() {
  const db = await getDatabase();
  return db.collection<WorkspaceDocument>("workspaces");
}

function isCurrency(value: unknown): value is Currency {
  return currencies.some((currency) => currency === value);
}

export async function findWorkspaceForUser(
  userId: string,
): Promise<WorkspaceProfile | null> {
  const collection = await workspaces();
  const workspace = await collection.findOne({ _id: userId });

  if (!workspace) return null;

  return {
    name: workspace.name,
    categoryId: workspace.categoryId,
    currency: workspace.currency,
    business: workspace.business,
    logo: workspace.logo,
    templateId: workspace.templateId,
  };
}

export async function updateWorkspaceForUser(userId: string, profile: WorkspaceProfile) {
  const collection = await workspaces();
  const result = await collection.updateOne({ _id: userId }, { $set: profile });
  return result.matchedCount > 0;
}

export async function createWorkspace(formData: FormData) {
  "use server";

  const user = await getStudioUser();
  if (!user) redirect("/");

  const name = String(formData.get("name") ?? "").trim();
  const categoryId = String(formData.get("categoryId") ?? "");
  const currency = formData.get("currency");

  const validCategory = categoryGroups.some((group) =>
    group.categories.some((category) => category.id === categoryId),
  );

  if (
    name.length < 2 ||
    name.length > 120 ||
    !validCategory ||
    !isCurrency(currency)
  ) {
    redirect("/?setupError=invalid");
  }

  try {
    const collection = await workspaces();
    await collection.updateOne(
      { _id: user.id },
      { $setOnInsert: { name, categoryId, currency, createdAt: new Date() } },
      { upsert: true },
    );
  } catch (error) {
    if (!(error instanceof MongoServerError && error.code === 11000)) {
      throw error;
    }
  }

  redirect("/");
}
