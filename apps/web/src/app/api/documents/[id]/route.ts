import { NextResponse } from "next/server";
import type { DocumentCategory } from "@family-vault/shared";
import { getAuthenticatedUser } from "@/lib/session";
import {
  canUserReadOwnerVault,
  deleteDocumentRecord,
  getDocumentById,
  readDocumentBytes,
  updateDocumentCategory,
} from "@/lib/store";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const doc = getDocumentById(id);
  if (!doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  if (!canUserReadOwnerVault(user.id, doc.ownerId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const bytes = readDocumentBytes(doc.id);
  if (!bytes) {
    return NextResponse.json(
      { error: "Encrypted blob missing" },
      { status: 404 }
    );
  }

  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": doc.mimeType || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${encodeURIComponent(
        doc.fileName
      )}"`,
    },
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const body = (await req.json()) as { category?: DocumentCategory };
  if (
    !body.category ||
    !["insurance", "land", "identity", "financial", "other"].includes(
      body.category
    )
  ) {
    return NextResponse.json({ error: "Invalid category" }, { status: 400 });
  }

  const updated = updateDocumentCategory(id, user.id, body.category);
  if (!updated) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ document: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const ok = deleteDocumentRecord(id, user.id);
  if (!ok) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
