import { z } from "zod";
import { getBusinessCategory } from "@/lib/business-categories";
import { currencies } from "@/lib/quotation";
import { logoInput } from "@/lib/quotation-logo";
import { resolveTemplate } from "@/lib/quotation-studio";
import { readBoundedJson } from "@/lib/read-bounded-json";
import { getStudioUser } from "@/lib/server-auth";
import { updateWorkspaceForUser } from "@/lib/workspaces";

const profileInput = z.object({
  name: z.string().trim().min(2).max(120),
  categoryId: z.string().max(64).refine((id) => getBusinessCategory(id).id === id),
  currency: z.enum(currencies),
  templateId: z.string().max(64).refine((id) => resolveTemplate(id).id === id),
  business: z.object({
    address: z.string().trim().max(1000),
    email: z.string().trim().max(254).refine((email) => !email || z.email().safeParse(email).success),
    phone: z.string().trim().max(254),
    taxId: z.string().trim().max(254),
  }),
  logo: logoInput,
});

export async function PUT(request: Request) {
  const baseUrl = process.env.BETTER_AUTH_URL;
  if (!baseUrl || request.headers.get("origin") !== new URL(baseUrl).origin) {
    return Response.json({ error: "Open the app at its configured URL and try again." }, { status: 403 });
  }

  const user = await getStudioUser();
  if (!user) {
    return Response.json({ error: "Sign in to save business defaults." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await readBoundedJson(request, 1_500_000);
  } catch (error) {
    return error instanceof RangeError
      ? Response.json({ error: "Choose a logo up to 1 MB." }, { status: 413 })
      : Response.json({ error: "Could not read the business details." }, { status: 400 });
  }

  const profile = profileInput.safeParse(body);
  if (!profile.success) {
    return Response.json({ error: "Check your business name, email, and logo." }, { status: 400 });
  }

  if (!(await updateWorkspaceForUser(user.id, profile.data))) {
    return Response.json({ error: "Create your business workspace first." }, { status: 404 });
  }

  return Response.json({ profile: profile.data }, { headers: { "Cache-Control": "private, no-store" } });
}
