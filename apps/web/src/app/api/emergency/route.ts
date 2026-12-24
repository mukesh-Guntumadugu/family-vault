import { NextResponse } from "next/server";
import { normalizeEmail } from "@family-vault/shared";
import { getAuthenticatedUser } from "@/lib/session";
import { buildSessionPayload, findUserById, upsertUser } from "@/lib/store";

export async function POST(req: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      action?: "request" | "release" | "lock";
      ownerId?: string;
    };
    const action = body.action;
    const targetOwnerId = body.ownerId || user.id;
    const owner = findUserById(targetOwnerId);

    if (!owner) {
      return NextResponse.json({ error: "Vault not found" }, { status: 404 });
    }

    const isOwner = owner.id === user.id;
    const isNominee = owner.nominees.some(
      (n) => normalizeEmail(n.email) === normalizeEmail(user.primaryEmail)
    );

    if (!isOwner && !isNominee) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const now = new Date().toISOString();

    if (action === "request") {
      upsertUser({
        ...owner,
        emergencyRelease: {
          ...owner.emergencyRelease,
          status: "requested",
          requestedAt: now,
        },
        updatedAt: now,
      });
    } else if (action === "release") {
      // Owner can immediately grant release, or in demo mode nominee can test-unlock after request
      upsertUser({
        ...owner,
        emergencyRelease: {
          ...owner.emergencyRelease,
          status: "released",
          releasedAt: now,
        },
        updatedAt: now,
      });
    } else if (action === "lock") {
      if (!isOwner) {
        return NextResponse.json(
          { error: "Only the vault owner can re-lock access." },
          { status: 403 }
        );
      }
      upsertUser({
        ...owner,
        emergencyRelease: {
          ...owner.emergencyRelease,
          status: "locked",
          requestedAt: undefined,
          releasedAt: undefined,
        },
        updatedAt: now,
      });
    } else {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const payload = buildSessionPayload(user.id);
    return NextResponse.json(payload);
  } catch (err) {
    console.error("Emergency route error:", err);
    return NextResponse.json(
      { error: "Failed to update emergency access state." },
      { status: 500 }
    );
  }
}
