import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  normalizeEmail,
  validateProfileSetupInput,
  type ProfileSetupRequest,
} from "@family-vault/shared";
import { getAuthenticatedUser } from "@/lib/session";
import { buildSessionPayload, upsertUser } from "@/lib/store";

export async function POST(req: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Partial<ProfileSetupRequest>;
    const name = (body.name ?? "").trim();
    const phone = (body.phone ?? "").trim();
    const dob = body.dob?.trim() || undefined;
    const nomineeEmail = normalizeEmail(body.nomineeEmail ?? "");

    const check = validateProfileSetupInput({
      name,
      phone,
      primaryEmail: user.primaryEmail,
      nomineeEmail,
      dob,
    });

    if (!check.valid) {
      const firstError = Object.values(check.errors)[0];
      return NextResponse.json(
        { error: firstError, errors: check.errors },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const existingFirstNominee = user.nominees[0];

    const updated = upsertUser({
      ...user,
      name,
      phone,
      dob,
      profileCompleted: true,
      nominees: [
        {
          id: existingFirstNominee?.id ?? crypto.randomUUID(),
          email: nomineeEmail,
          name: body.nomineeName?.trim() || existingFirstNominee?.name,
          phone: body.nomineePhone?.trim() || existingFirstNominee?.phone,
          notifyByVoiceCall:
            body.notifyByVoiceCall ??
            existingFirstNominee?.notifyByVoiceCall ??
            Boolean(body.nomineePhone?.trim()),
          addedAt: existingFirstNominee?.addedAt ?? now,
        },
        ...user.nominees.slice(1),
      ],
      updatedAt: now,
    });

    const payload = buildSessionPayload(updated.id);
    return NextResponse.json(payload);
  } catch (err) {
    console.error("Profile setup error:", err);
    return NextResponse.json(
      { error: "Failed to save profile." },
      { status: 500 }
    );
  }
}
