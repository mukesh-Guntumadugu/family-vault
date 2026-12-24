import crypto from "crypto";
import { NextResponse } from "next/server";
import type { DocumentCategory, VaultDocument } from "@family-vault/shared";
import { analyzeUploadedDocument } from "@/lib/ai";
import { getAuthenticatedUser } from "@/lib/session";
import {
  addDocumentRecord,
  buildSessionPayload,
  upsertUser,
} from "@/lib/store";

const MAX_BYTES = 15 * 1024 * 1024; // 15MB

export async function POST(req: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const categoryRaw = formData.get("category");
    const notesRaw = formData.get("notes");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a document file." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "File must be between 1 byte and 15 MB." },
        { status: 400 }
      );
    }

    const explicitCategory =
      typeof categoryRaw === "string" &&
      ["insurance", "land", "identity", "financial", "other"].includes(
        categoryRaw
      )
        ? (categoryRaw as DocumentCategory)
        : undefined;

    const notes = typeof notesRaw === "string" ? notesRaw.trim() : undefined;
    const buffer = Buffer.from(await file.arrayBuffer());

    const analysis = await analyzeUploadedDocument({
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      buffer,
      category: explicitCategory,
      notes,
    });

    const doc: VaultDocument = {
      id: crypto.randomUUID(),
      ownerId: user.id,
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      sizeBytes: file.size,
      category: analysis.category,
      notes,
      encrypted: true,
      extracted: analysis.extracted,
      uploadedAt: new Date().toISOString(),
    };

    addDocumentRecord(doc, buffer);

    // If user didn't provide DOB during profile setup and the document has one, auto-populate it
    if (!user.dob && analysis.extracted.extractedDob) {
      upsertUser({
        ...user,
        dob: analysis.extracted.extractedDob,
        updatedAt: new Date().toISOString(),
      });
    }

    const session = buildSessionPayload(user.id);
    return NextResponse.json({ document: doc, session });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json(
      { error: "Failed to process and encrypt document." },
      { status: 500 }
    );
  }
}
