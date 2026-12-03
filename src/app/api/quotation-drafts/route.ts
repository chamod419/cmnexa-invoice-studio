import { createHash } from "node:crypto";
import { MongoServerError, type Filter } from "mongodb";
import { z } from "zod";
import type {
  DraftMeta,
  DraftSnapshot,
  DraftSummary,
} from "@/lib/draft-types";
import { currencies } from "@/lib/quotation";
import { readBoundedJson } from "@/lib/read-bounded-json";
import { getDatabase, getStudioUser } from "@/lib/server-auth";
import { findWorkspaceForUser } from "@/lib/workspaces";

type DraftDocument = DraftSnapshot & {
  _id: string;
  workspaceId: string;
  version: number;
  contentHash: string;
  createdAt: Date;
  updatedAt: Date;
};

const contact = z.object({
  address: z.string().max(1000),
  email: z.string().max(254),
  phone: z.string().max(254),
  taxId: z.string().max(254),
});

const line = z.object({
  id: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER - 100_000),
  description: z.string().max(240),
  quantity: z.string().max(11),
  price: z.string().max(10),
  unit: z.string().max(24),
  reference: z.string().max(80),
  referenceLabel: z.string().max(80),
});

const maxLogoBytes = 1024 * 1024;

function isSupportedLogo(logo: string) {
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(logo);

  if (!match || match[2].length % 4 !== 0) return false;

  const bytes = Buffer.from(match[2], "base64");
  if (!bytes.length || bytes.length > maxLogoBytes) return false;

  if (match[1] === "png") {
    return bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
  }

  if (match[1] === "jpeg") {
    return bytes.subarray(0, 3).toString("hex") === "ffd8ff";
  }

  return (
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

const draftInput = z.object({
  id: z.uuid(),
  version: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER - 1),
  quote: z.object({
    businessName: z.string().max(120),
    customerName: z.string().max(120),
    title: z.string().max(140),
    issueDate: z.string().max(10),
    validUntil: z.string().max(10),
    currency: z.enum(currencies),
    items: z.array(line).min(1).max(50).refine(
      (items) => new Set(items.map((item) => item.id)).size === items.length,
    ),
    discount: z.string().max(6),
    tax: z.string().max(6),
    notes: z.string().max(1000),
    categoryId: z.string().min(1).max(64),
    templateId: z.string().min(1).max(64),
    details: z.object({
      number: z.string().max(40),
      reference: z.string().max(80),
      scope: z.string().max(1000),
      delivery: z.string().max(1000),
      payment: z.string().max(1000),
      deposit: z.string().max(6),
      business: contact,
      customer: contact,
      showAcceptance: z.boolean(),
    }),
  }),
  logo: z
    .string()
    .max(Math.ceil(maxLogoBytes / 3) * 4 + 32)
    .refine(isSupportedLogo)
    .nullable(),
});

async function draftCollection() {
  const db = await getDatabase();
  return db.collection<DraftDocument>("quotation_drafts");
}

let listIndex: Promise<string> | undefined;

function ensureListIndex(collection: Awaited<ReturnType<typeof draftCollection>>) {
  listIndex ??= collection
    .createIndex({ workspaceId: 1, updatedAt: -1, _id: -1 })
    .catch((error: unknown) => {
      listIndex = undefined;
      throw error;
    });

  return listIndex;
}

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

async function draftAccess() {
  const user = await getStudioUser();

  if (!user) {
    return { error: json({ error: "Sign in to use saved drafts." }, 401) };
  }

  const workspace = await findWorkspaceForUser(user.id);

  if (!workspace) {
    return { error: json({ error: "Create your business workspace first." }, 403) };
  }

  return { workspaceId: user.id };
}

function metadata(draft: DraftDocument): DraftMeta {
  return {
    id: draft._id,
    version: draft.version,
    updatedAt: draft.updatedAt.toISOString(),
  };
}

export async function GET(request: Request) {
  const access = await draftAccess();
  if (access.error) return access.error;

  const params = new URL(request.url).searchParams;
  const id = params.get("id");

  if (id !== null) {
    if (!z.uuid().safeParse(id).success) {
      return json({ error: "Invalid draft ID." }, 400);
    }

    const collection = await draftCollection();
    const draft = await collection.findOne({
      _id: id,
      workspaceId: access.workspaceId,
    });

    if (!draft) return json({ error: "Draft not found." }, 404);

    return json({
      draft: { ...metadata(draft), quote: draft.quote, logo: draft.logo },
    });
  }

  const filter: Filter<DraftDocument> = { workspaceId: access.workspaceId };
  const before = params.get("before");

  if (before !== null) {
    const [date, cursorId, extra] = before.split("|");
    const updatedAt = new Date(date);

    if (
      extra !== undefined ||
      Number.isNaN(updatedAt.getTime()) ||
      !z.uuid().safeParse(cursorId).success
    ) {
      return json({ error: "Invalid draft cursor." }, 400);
    }

    filter.$or = [
      { updatedAt: { $lt: updatedAt } },
      { updatedAt, _id: { $lt: cursorId } },
    ];
  }

  const collection = await draftCollection();
  await ensureListIndex(collection);

  const pageSize = 20;
  const found = await collection
    .find(filter, {
      projection: {
        version: 1,
        updatedAt: 1,
        "quote.title": 1,
        "quote.customerName": 1,
        "quote.details.number": 1,
      },
    })
    .sort({ updatedAt: -1, _id: -1 })
    .limit(pageSize + 1)
    .toArray();

  const docs = found.slice(0, pageSize);

  const drafts: DraftSummary[] = docs.map((doc) => ({
    ...metadata(doc),
    title: doc.quote.title,
    customer: doc.quote.customerName,
    number: doc.quote.details.number,
  }));

  const last = docs.at(-1);

  return json({
    drafts,
    nextCursor:
      found.length > pageSize && last
        ? `${last.updatedAt.toISOString()}|${last._id}`
        : null,
  });
}

export async function PUT(request: Request) {
  const baseUrl = process.env.BETTER_AUTH_URL;

  if (!baseUrl || request.headers.get("origin") !== new URL(baseUrl).origin) {
    return json({ error: "Open the app at its configured URL and try again." }, 403);
  }

  const access = await draftAccess();
  if (access.error) return access.error;

  let body: unknown;

  try {
    body = await readBoundedJson(request, 1_700_000);
  } catch (error) {
    return error instanceof RangeError
      ? json({ error: "This draft is too large to save." }, 413)
      : json({ error: "Could not read this draft." }, 400);
  }

  const parsed = draftInput.safeParse(body);

  if (!parsed.success) {
    return json(
      { error: "Check the draft fields or choose a supported logo up to 1 MB." },
      400,
    );
  }

  const { id, version, quote, logo } = parsed.data;
  const owner = { _id: id, workspaceId: access.workspaceId };
  const contentHash = createHash("sha256")
    .update(JSON.stringify({ quote, logo }))
    .digest("hex");

  const updatedAt = new Date();
  const content = { quote, logo, contentHash, updatedAt };
  const collection = await draftCollection();

  if (version === 0) {
    const draft = { ...owner, ...content, createdAt: updatedAt, version: 1 };

    try {
      await collection.insertOne(draft);
      return json({ draft: metadata(draft) }, 201);
    } catch (error) {
      if (!(error instanceof MongoServerError && error.code === 11000)) {
        throw error;
      }
    }
  } else {
    const draft = await collection.findOneAndUpdate(
      { ...owner, version },
      { $set: content, $inc: { version: 1 } },
      { returnDocument: "after" },
    );

    if (draft) return json({ draft: metadata(draft) });
  }

  const existing = await collection.findOne(owner);

  if (!existing) return json({ error: "Draft not found." }, 404);

  if (existing.version === version + 1 && existing.contentHash === contentHash) {
    return json({ draft: metadata(existing) });
  }

  return json(
    { error: "This draft changed elsewhere. Open the saved version or save a copy." },
    409,
  );
}