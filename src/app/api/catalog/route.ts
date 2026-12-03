import { MongoBulkWriteError } from "mongodb";
import {
  catalogKey,
  isCurrency,
  maxCatalogRows,
  validateCatalogRows,
  type CatalogItem,
} from "@/lib/catalog";
import { getDatabase, getStudioUser } from "@/lib/server-auth";
import { findWorkspaceForUser } from "@/lib/workspaces";

import { readBoundedJson } from "@/lib/read-bounded-json";

type CatalogDocument = CatalogItem & {
  workspaceId: string;
  skuKey: string;
  nameKey: string;
  createdAt: Date;
};

const maxBodyBytes = 1024 * 1024;
const resultLimit = 24;

async function catalog() {
  const db = await getDatabase();
  return db.collection<CatalogDocument>("catalog_items");
}

let indexes: Promise<unknown> | undefined;

function ensureCatalogIndexes(collection: Awaited<ReturnType<typeof catalog>>) {
  indexes ??= Promise.all([
    collection.createIndex({ workspaceId: 1, skuKey: 1 }, { unique: true }),
    collection.createIndex({ workspaceId: 1, currency: 1, nameKey: 1, skuKey: 1 }),
  ]).catch((error: unknown) => {
    indexes = undefined;
    throw error;
  });

  return indexes;
}

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

async function catalogAccess() {
  const user = await getStudioUser();

  if (!user) {
    return { error: json({ error: "Sign in to use your catalog." }, 401) };
  }

  const workspace = await findWorkspaceForUser(user.id);

  if (!workspace) {
    return { error: json({ error: "Create your business workspace first." }, 403) };
  }

  return { workspaceId: user.id, currency: workspace.currency };
}



export async function GET(request: Request) {
  const access = await catalogAccess();
  if (access.error) return access.error;

  const params = new URL(request.url).searchParams;
  const currency = params.get("currency") ?? access.currency;

  if (!isCurrency(currency)) {
    return json({ error: "Select a supported currency." }, 400);
  }

  const search = catalogKey((params.get("q") ?? "").slice(0, 80));
  const literal = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const filter = search
    ? { $or: [{ nameKey: { $regex: literal } }, { skuKey: { $regex: literal } }] }
    : {};

  const collection = await catalog();
  await ensureCatalogIndexes(collection);

  const results = await collection
    .find(
      { workspaceId: access.workspaceId, currency, ...filter },
      { projection: { _id: 0, sku: 1, name: 1, price: 1, unit: 1, currency: 1 } },
    )
    .sort({ nameKey: 1, skuKey: 1 })
    .limit(resultLimit + 1)
    .toArray();

  return json({
    items: results.slice(0, resultLimit),
    hasMore: results.length > resultLimit,
  });
}

export async function POST(request: Request) {
  const baseUrl = process.env.BETTER_AUTH_URL;

  if (!baseUrl || request.headers.get("origin") !== new URL(baseUrl).origin) {
    return json({ error: "Open the app at its configured URL and try again." }, 403);
  }

  const access = await catalogAccess();
  if (access.error) return access.error;

  let body: unknown;

  try {
    body = await readBoundedJson(request, maxBodyBytes);
  } catch (error) {
    return error instanceof RangeError
      ? json({ error: "This batch is too large. Split it into smaller files." }, 413)
      : json({ error: "Could not read the import data." }, 400);
  }

  const payload = body as { mode?: unknown; rows?: unknown } | null;

  if (
    !payload ||
    (payload.mode !== "preview" && payload.mode !== "import") ||
    !Array.isArray(payload.rows) ||
    payload.rows.length === 0 ||
    payload.rows.length > maxCatalogRows
  ) {
    return json({ error: `Select a sheet with 1–${maxCatalogRows} item rows.` }, 400);
  }

  const { items, issues } = validateCatalogRows(payload.rows, access.currency);
  const workspaceId = access.workspaceId;

  const collection = await catalog();
  await ensureCatalogIndexes(collection);

  if (payload.mode === "preview") {
    const existing = await collection.distinct("skuKey", {
      workspaceId,
      skuKey: { $in: items.map((item) => catalogKey(item.sku)) },
    });

    const existingKeys = new Set(existing);
    const fresh = items.filter((item) => !existingKeys.has(catalogKey(item.sku)));

    return json({
      newCount: fresh.length,
      existingCount: items.length - fresh.length,
      examples: fresh.slice(0, 8),
      issues,
    });
  }

  if (!items.length) {
    return json({ error: "There are no valid items to import." }, 422);
  }

  const createdAt = new Date();
  let inserted: number;

  try {
    const result = await collection.bulkWrite(
      items.map((item) => {
        const skuKey = catalogKey(item.sku);

        return {
          updateOne: {
            filter: { workspaceId, skuKey },
            update: {
              $setOnInsert: {
                ...item,
                workspaceId,
                skuKey,
                nameKey: catalogKey(item.name),
                createdAt,
              },
            },
            upsert: true,
          },
        };
      }),
      { ordered: false },
    );

    inserted = result.upsertedCount;
  } catch (error) {
    if (!(error instanceof MongoBulkWriteError)) throw error;

    const writeErrors = error.result.getWriteErrors();

    if (
      !writeErrors.length ||
      !writeErrors.every((entry) => entry.code === 11000) ||
      error.result.getWriteConcernError()
    ) {
      throw error;
    }

    inserted = error.result.upsertedCount;
  }

  return json({
    inserted,
    skipped: items.length - inserted,
    invalid: issues.length,
  });
}