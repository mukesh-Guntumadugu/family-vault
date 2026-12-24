import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/session";
import { buildSessionPayload } from "@/lib/store";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({
      user: null,
      googleOAuthConfigured: Boolean(
        process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ),
    });
  }
  const payload = buildSessionPayload(user.id);
  return NextResponse.json(payload);
}
