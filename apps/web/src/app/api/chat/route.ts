import crypto from "crypto";
import { NextResponse } from "next/server";
import type { ChatMessage } from "@family-vault/shared";
import { generateVaultChatReply } from "@/lib/ai";
import { getAuthenticatedUser } from "@/lib/session";
import {
  appendChatMessages,
  buildSessionPayload,
  canUserReadOwnerVault,
  findUserById,
} from "@/lib/store";

export async function POST(req: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      message?: string;
      targetOwnerId?: string;
      modelId?: string;
    };
    const question = (body.message ?? "").trim();
    if (!question) {
      return NextResponse.json(
        { error: "Please enter a question." },
        { status: 400 }
      );
    }

    const ownerId = body.targetOwnerId || user.id;
    if (!canUserReadOwnerVault(user.id, ownerId)) {
      return NextResponse.json(
        {
          error:
            "This vault is still locked. Emergency release must be approved first.",
        },
        { status: 403 }
      );
    }

    const owner = findUserById(ownerId);
    const ownerSession = owner ? buildSessionPayload(owner.id) : null;
    if (!owner || !ownerSession) {
      return NextResponse.json({ error: "Vault not found" }, { status: 404 });
    }

    const now = new Date().toISOString();
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: question,
      createdAt: now,
    };

    const generated = await generateVaultChatReply({
      question,
      ownerName: owner.name || owner.primaryEmail,
      documents: ownerSession.documents,
      nomineeEmails: owner.nominees.map((n) => n.email),
      modelId: body.modelId,
    });

    const assistantMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: generated.content,
      citedDocumentIds: generated.citedDocumentIds,
      modelUsed: generated.modelUsed,
      createdAt: new Date().toISOString(),
    };

    const chatKey =
      ownerId === user.id ? user.id : `nominee:${user.id}:${ownerId}`;
    const messages = appendChatMessages(chatKey, userMsg, assistantMsg);

    return NextResponse.json({ messages, reply: assistantMsg });
  } catch (err) {
    console.error("Chat error:", err);
    return NextResponse.json(
      { error: "Chat assistant failed to respond." },
      { status: 500 }
    );
  }
}
