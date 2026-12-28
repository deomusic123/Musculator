import type { NextRequest } from "next/server";
import { updateSession } from "./src/lib/platform/supabase-middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Refresh the Supabase session cookie on app pages (not on static assets or API calls).
  matcher: ["/", "/train", "/progress", "/nutrition", "/live", "/sign-in"],
};