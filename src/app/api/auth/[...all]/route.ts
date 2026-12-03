import { getAuth } from "@/lib/server-auth";

function handleAuth(request: Request) {
  return getAuth().handler(request);
}

export const GET = handleAuth;
export const POST = handleAuth;