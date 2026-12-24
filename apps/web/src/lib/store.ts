import fs from "fs";
import path from "path";
import crypto from "crypto";
import {
  normalizeEmail,
  type ChatMessage,
  type SessionPayload,
  type SharedVaultSummary,
  type UserProfile,
  type UserRoleView,
  type VaultDocument,
} from "@family-vault/shared";
import { decryptBuffer, encryptBuffer } from "./crypto";

export interface StoredUser extends UserProfile {
  passwordHash?: string;
}

interface VaultDatabase {
  users: Record<string, StoredUser>;
  documents: VaultDocument[];
  chats: Record<string, ChatMessage[]>;
}

const DATA_DIR = path.join(process.cwd(), "data");
const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
const DB_FILE = path.join(DATA_DIR, "vault-db.json");

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR))
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function readDb(): VaultDatabase {
  ensureDirs();
  if (!fs.existsSync(DB_FILE)) {
    const initial: VaultDatabase = { users: {}, documents: [], chats: {} };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as VaultDatabase;
    return {
      users: parsed.users ?? {},
      documents: parsed.documents ?? [],
      chats: parsed.chats ?? {},
    };
  } catch {
    return { users: {}, documents: [], chats: {} };
  }
}

function writeDb(db: VaultDatabase) {
  ensureDirs();
  const tmpFile = `${DB_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmpFile, DB_FILE);
}

export function sanitizeUser(user: StoredUser): UserProfile {
  const { passwordHash: _ignored, ...safe } = user;
  return safe;
}

export function findUserByEmail(email: string): StoredUser | null {
  const target = normalizeEmail(email);
  const db = readDb();
  return (
    Object.values(db.users).find(
      (u) => normalizeEmail(u.primaryEmail) === target
    ) ?? null
  );
}

export function findUserById(id: string): StoredUser | null {
  const db = readDb();
  return db.users[id] ?? null;
}

export function upsertUser(user: StoredUser): StoredUser {
  const db = readDb();
  db.users[user.id] = user;
  writeDb(db);
  return user;
}

export function addDocumentRecord(
  doc: VaultDocument,
  rawBuffer: Buffer
): VaultDocument {
  ensureDirs();
  const encryptedBlob = encryptBuffer(rawBuffer);
  fs.writeFileSync(path.join(UPLOADS_DIR, `${doc.id}.enc`), encryptedBlob);

  const db = readDb();
  db.documents.unshift(doc);
  writeDb(db);
  return doc;
}

export function readDocumentBytes(docId: string): Buffer | null {
  const filePath = path.join(UPLOADS_DIR, `${docId}.enc`);
  if (!fs.existsSync(filePath)) return null;
  const enc = fs.readFileSync(filePath);
  return decryptBuffer(enc);
}

export function getDocumentById(docId: string): VaultDocument | null {
  const db = readDb();
  return db.documents.find((d) => d.id === docId) ?? null;
}

export function updateDocumentCategory(
  docId: string,
  ownerId: string,
  category: VaultDocument["category"]
): VaultDocument | null {
  const db = readDb();
  const target = db.documents.find(
    (d) => d.id === docId && d.ownerId === ownerId
  );
  if (!target) return null;
  target.category = category;
  writeDb(db);
  return target;
}

export function deleteDocumentRecord(docId: string, ownerId: string): boolean {
  const db = readDb();
  const idx = db.documents.findIndex(
    (d) => d.id === docId && d.ownerId === ownerId
  );
  if (idx === -1) return false;
  db.documents.splice(idx, 1);
  writeDb(db);

  const filePath = path.join(UPLOADS_DIR, `${docId}.enc`);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  return true;
}

export function appendChatMessages(
  chatKey: string,
  ...messages: ChatMessage[]
): ChatMessage[] {
  const db = readDb();
  const existing = db.chats[chatKey] ?? [];
  const next = [...existing, ...messages];
  db.chats[chatKey] = next;
  writeDb(db);
  return next;
}

export function getChatMessages(chatKey: string): ChatMessage[] {
  const db = readDb();
  return db.chats[chatKey] ?? [];
}

export function canUserReadOwnerVault(
  viewerId: string,
  ownerId: string
): boolean {
  if (viewerId === ownerId) return true;
  const db = readDb();
  const viewer = db.users[viewerId];
  const owner = db.users[ownerId];
  if (!viewer || !owner) return false;
  const viewerEmail = normalizeEmail(viewer.primaryEmail);
  const isNominee = owner.nominees.some(
    (n) => normalizeEmail(n.email) === viewerEmail
  );
  return isNominee && owner.emergencyRelease.status === "released";
}

export function buildSessionPayload(userId: string): SessionPayload | null {
  const db = readDb();
  const stored = db.users[userId];
  if (!stored) return null;

  const user = sanitizeUser(stored);
  const userEmail = normalizeEmail(user.primaryEmail);
  const documents = db.documents.filter((d) => d.ownerId === user.id);

  const sharedVaultsForNominee: SharedVaultSummary[] = Object.values(db.users)
    .filter(
      (other) =>
        other.id !== user.id &&
        other.nominees.some((n) => normalizeEmail(n.email) === userEmail)
    )
    .map((owner) => {
      const ownerDocs = db.documents.filter((d) => d.ownerId === owner.id);
      const isReleased = owner.emergencyRelease.status === "released";
      return {
        ownerId: owner.id,
        ownerName: owner.name || owner.primaryEmail,
        ownerEmail: owner.primaryEmail,
        ownerPhone: owner.phone,
        releaseStatus: owner.emergencyRelease.status,
        documentCount: ownerDocs.length,
        documents: isReleased ? ownerDocs : [],
      };
    });

  let detectedRole: UserRoleView = "primary";
  if (sharedVaultsForNominee.length > 0) {
    detectedRole =
      user.profileCompleted || documents.length > 0 ? "both" : "nominee";
  }

  return {
    user,
    detectedRole,
    sharedVaultsForNominee,
    documents,
    chatHistory: db.chats[user.id] ?? [],
  };
}
