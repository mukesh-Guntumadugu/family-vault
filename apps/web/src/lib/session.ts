import { cookies } from "next/headers";
import { signSessionToken, verifySessionToken } from "./crypto";
import { findUserById, type StoredUser } from "./store";

export const SESSION_COOKIE_NAME = "family_vault_session";

export async function getAuthenticatedUser(): Promise<StoredUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const userId = verifySessionToken(token);
  if (!userId) return null;
  return findUserById(userId);
}

export async function setSessionCookie(userId: string) {
  const cookieStore = await cookies();
  const token = signSessionToken(userId);
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
