import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  isValidEmail,
  normalizeEmail,
  type AuthRequest,
} from "@family-vault/shared";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { setSessionCookie } from "@/lib/session";
import {
  buildSessionPayload,
  findUserByEmail,
  upsertUser,
  type StoredUser,
} from "@/lib/store";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Partial<AuthRequest>;
    const email = normalizeEmail(body.email ?? "");
    const mode = body.mode;

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (!body.termsAccepted) {
      return NextResponse.json(
        { error: "Please accept the Terms & Privacy Policy to continue." },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    let user = findUserByEmail(email);

    if (mode === "google_demo") {
      if (!body.gmailPrivacyConsent) {
        return NextResponse.json(
          {
            error:
              "Please confirm Gmail authentication-only consent so we can verify your email without accessing your inbox.",
          },
          { status: 400 }
        );
      }

      if (!user) {
        const newUser: StoredUser = {
          id: crypto.randomUUID(),
          primaryEmail: email,
          authProvider: "google",
          name: body.name?.trim() || email.split("@")[0],
          phone: "",
          termsAcceptedAt: now,
          gmailPrivacyConsent: true,
          profileCompleted: false,
          nominees: [],
          emergencyRelease: {
            status: "locked",
            delayHours: 48,
          },
          createdAt: now,
          updatedAt: now,
        };
        user = upsertUser(newUser);
      } else {
        user = upsertUser({
          ...user,
          gmailPrivacyConsent: true,
          updatedAt: now,
        });
      }
    } else if (mode === "email_signup") {
      if (user) {
        return NextResponse.json(
          { error: "An account with this email already exists. Please sign in." },
          { status: 409 }
        );
      }
      if (!body.password || body.password.length < 6) {
        return NextResponse.json(
          { error: "Password must be at least 6 characters long." },
          { status: 400 }
        );
      }
      const newUser: StoredUser = {
        id: crypto.randomUUID(),
        primaryEmail: email,
        authProvider: "email",
        passwordHash: hashPassword(body.password),
        name: body.name?.trim() || email.split("@")[0],
        phone: "",
        termsAcceptedAt: now,
        gmailPrivacyConsent: Boolean(body.gmailPrivacyConsent),
        profileCompleted: false,
        nominees: [],
        emergencyRelease: {
          status: "locked",
          delayHours: 48,
        },
        createdAt: now,
        updatedAt: now,
      };
      user = upsertUser(newUser);
    } else if (mode === "email_signin") {
      if (!user || !user.passwordHash) {
        return NextResponse.json(
          {
            error:
              "Invalid email or password (or this account uses Gmail sign-in).",
          },
          { status: 401 }
        );
      }
      if (!body.password || !verifyPassword(body.password, user.passwordHash)) {
        return NextResponse.json(
          { error: "Invalid email or password." },
          { status: 401 }
        );
      }
    } else {
      return NextResponse.json({ error: "Invalid login mode." }, { status: 400 });
    }

    await setSessionCookie(user.id);
    const payload = buildSessionPayload(user.id);
    return NextResponse.json(payload);
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
