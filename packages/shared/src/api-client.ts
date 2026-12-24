import type {
  AuthRequest,
  ChatMessage,
  DocumentCategory,
  ModelOption,
  ProfileSetupRequest,
  SessionPayload,
  VaultDocument,
} from "./types";

export class VaultApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function createVaultApiClient(baseUrl = "") {
  async function request<T>(
    path: string,
    init?: RequestInit
  ): Promise<T> {
    const res = await fetch(`${baseUrl}${path}`, {
      credentials: "include",
      ...init,
      headers: {
        ...(init?.body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        ...(init?.headers ?? {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new VaultApiError(
        data?.error || `Request failed (${res.status})`,
        res.status
      );
    }
    return data as T;
  }

  return {
    getSession: () => request<SessionPayload | { user: null }>("/api/auth/session"),
    login: (body: AuthRequest) =>
      request<SessionPayload>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    logout: () => request<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),
    saveProfile: (body: ProfileSetupRequest) =>
      request<SessionPayload>("/api/profile", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    uploadDocument: (formData: FormData) =>
      request<{ document: VaultDocument; session: SessionPayload }>(
        "/api/documents",
        {
          method: "POST",
          body: formData,
        }
      ),
    deleteDocument: (id: string) =>
      request<{ ok: boolean }>(`/api/documents/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    updateCategory: (id: string, category: DocumentCategory) =>
      request<{ document: VaultDocument }>(
        `/api/documents/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ category }),
        }
      ),
    getModels: () =>
      request<{ models: ModelOption[]; defaultModelId: string }>("/api/models"),
    sendChat: (message: string, targetOwnerId?: string, modelId?: string) =>
      request<{ messages: ChatMessage[]; reply: ChatMessage }>("/api/chat", {
        method: "POST",
        body: JSON.stringify({ message, targetOwnerId, modelId }),
      }),
    triggerEmergency: (action: "request" | "release" | "lock", ownerId?: string) =>
      request<SessionPayload>("/api/emergency", {
        method: "POST",
        body: JSON.stringify({ action, ownerId }),
      }),
  };
}
