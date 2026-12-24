"use client";

import { useEffect, useRef, useState } from "react";
import {
  ShieldCheck,
  Upload,
  FileText,
  MessageSquare,
  Send,
  Trash2,
  Download,
  Users,
  PhoneCall,
  AlertTriangle,
  Lock,
  Unlock,
  LogOut,
  Sparkles,
} from "lucide-react";
import {
  buildAiVoiceBriefScript,
  createVaultApiClient,
  type ChatMessage,
  type DocumentCategory,
  type ModelOption,
  type SessionPayload,
  type VaultDocument,
} from "@family-vault/shared";

const api = createVaultApiClient("");

const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  insurance: "Insurance",
  land: "Land & Property",
  identity: "Identity / KYC",
  financial: "Financial / Will",
  other: "Other",
};

interface VaultDashboardProps {
  session: SessionPayload;
  onSessionChange: (next: SessionPayload) => void;
  onEditProfile: () => void;
  onLogout: () => void;
}

export function VaultDashboard({
  session,
  onSessionChange,
  onEditProfile,
  onLogout,
}: VaultDashboardProps) {
  const { user, documents, sharedVaultsForNominee } = session;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<"vault" | "nominee">("vault");
  const [selectedVaultOwnerId, setSelectedVaultOwnerId] = useState<string>(
    user.id
  );

  // Upload state
  const [selectedCategory, setSelectedCategory] = useState<string>("auto");
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(
    session.chatHistory
  );
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<string>("");

  useEffect(() => {
    let active = true;
    api
      .getModels()
      .then((res) => {
        if (!active) return;
        setModels(res.models);
        setSelectedModelId(res.defaultModelId);
      })
      .catch(() => {
        // Ignore if offline
      });
    return () => {
      active = false;
    };
  }, []);

  const viewingNomineeVault = sharedVaultsForNominee.find(
    (v) => v.ownerId === selectedVaultOwnerId
  );
  const activeDocuments: VaultDocument[] = viewingNomineeVault
    ? viewingNomineeVault.documents
    : documents;
  const isViewingOwnVault = !viewingNomineeVault;

  const firstNominee = user.nominees[0];
  const voiceBriefPreview = buildAiVoiceBriefScript({
    ownerName: user.name || user.primaryEmail,
    nomineeName: firstNominee?.name,
    documentCount: documents.length,
    categories: Array.from(
      new Set(documents.map((d) => CATEGORY_LABELS[d.category]))
    ),
  });

  async function handleFileUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploadError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", files[0]);
      if (selectedCategory !== "auto") {
        formData.append("category", selectedCategory);
      }
      if (notes.trim()) {
        formData.append("notes", notes.trim());
      }
      const res = await api.uploadDocument(formData);
      onSessionChange(res.session);
      setNotes("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to upload document."
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(docId: string) {
    try {
      await api.deleteDocument(docId);
      const next = await api.getSession();
      if ("user" in next && next.user) {
        onSessionChange(next as SessionPayload);
      }
    } catch {
      // Ignore transient error
    }
  }

  async function handleSendChat(presetQuestion?: string) {
    const q = (presetQuestion ?? chatInput).trim();
    if (!q || chatLoading) return;

    setChatInput("");
    setChatLoading(true);
    const optimisticUserMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: q,
      createdAt: new Date().toISOString(),
    };
    setChatMessages((prev) => [...prev, optimisticUserMsg]);

    try {
      const res = await api.sendChat(
        q,
        viewingNomineeVault ? viewingNomineeVault.ownerId : undefined,
        selectedModelId || undefined
      );
      setChatMessages(res.messages);
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content:
            err instanceof Error
              ? err.message
              : "Could not answer right now. Please try again.",
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  async function handleEmergencyAction(
    action: "request" | "release" | "lock",
    ownerId?: string
  ) {
    try {
      const updated = await api.triggerEmergency(action, ownerId);
      onSessionChange(updated);
    } catch {
      // Ignore
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8f7]">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-vault-600 text-white flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-900">
                  Family Vault
                </span>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-vault-50 text-vault-700 border border-vault-200">
                  {session.detectedRole === "both"
                    ? "Owner & Nominee"
                    : session.detectedRole === "nominee"
                      ? "Nominee View"
                      : "Primary Owner"}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {user.name} · {user.primaryEmail}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-lg bg-slate-100 p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setActiveTab("vault")}
                className={`px-3 py-1.5 rounded-md transition ${
                  activeTab === "vault"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                3. Upload &amp; AI Chat
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("nominee")}
                className={`px-3 py-1.5 rounded-md transition ${
                  activeTab === "nominee"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                4. Nominee &amp; Emergency
              </button>
            </div>

            <button
              type="button"
              onClick={onEditProfile}
              className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
            >
              Profile
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="text-xs px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      {/* Optional Switcher if user is also a Nominee for someone else */}
      {sharedVaultsForNominee.length > 0 && (
        <div className="bg-amberwarm-50 border-b border-amberwarm-100">
          <div className="max-w-6xl mx-auto px-4 py-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-amber-900">Active Vault:</span>
            <button
              type="button"
              onClick={() => setSelectedVaultOwnerId(user.id)}
              className={`px-2.5 py-1 rounded-md font-medium ${
                isViewingOwnVault
                  ? "bg-vault-600 text-white"
                  : "bg-white text-slate-700 border border-slate-200"
              }`}
            >
              My Vault ({documents.length})
            </button>
            {sharedVaultsForNominee.map((sv) => (
              <button
                key={sv.ownerId}
                type="button"
                onClick={() => setSelectedVaultOwnerId(sv.ownerId)}
                className={`px-2.5 py-1 rounded-md font-medium ${
                  selectedVaultOwnerId === sv.ownerId
                    ? "bg-vault-600 text-white"
                    : "bg-white text-slate-700 border border-slate-200"
                }`}
              >
                {sv.ownerName}&apos;s Vault ({sv.releaseStatus})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">
        {activeTab === "vault" ? (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Left: File Upload & Stored Documents */}
            <section className="lg:col-span-7 space-y-5">
              {isViewingOwnVault ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        Upload Family Documents
                      </h2>
                      <p className="text-xs text-slate-500">
                        Insurance policies, land deeds, IDs, or bank records
                        (AES-256 encrypted)
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md bg-vault-50 text-vault-700">
                      <Lock className="w-3 h-3" /> Encrypted
                    </span>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3 mb-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Category
                      </label>
                      <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-vault-500"
                      >
                        <option value="auto">Auto-detect from file</option>
                        <option value="insurance">Insurance</option>
                        <option value="land">Land &amp; Property</option>
                        <option value="identity">Identity / KYC</option>
                        <option value="financial">Financial / Will</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Quick Note for Nominee (optional)
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="e.g. Term policy with LIC, original in locker"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-vault-500"
                      />
                    </div>
                  </div>

                  {uploadError && (
                    <div className="mb-3 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                      {uploadError}
                    </div>
                  )}

                  <label className="flex flex-col items-center justify-center border-2 border-dashed border-vault-200 hover:border-vault-500 bg-vault-50/40 rounded-xl p-6 cursor-pointer transition text-center">
                    <Upload className="w-7 h-7 text-vault-600 mb-2" />
                    <span className="text-sm font-medium text-slate-800">
                      {uploading
                        ? "Encrypting & extracting details..."
                        : "Click to choose a PDF, image, or document"}
                    </span>
                    <span className="text-xs text-slate-500 mt-1">
                      AI extracts policy numbers, contacts &amp; emergency claim
                      steps automatically
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      disabled={uploading}
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.json,.md"
                      onChange={(e) => handleFileUpload(e.target.files)}
                      className="hidden"
                    />
                  </label>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        {viewingNomineeVault.ownerName}&apos;s Shared Vault
                      </h2>
                      <p className="text-xs text-slate-500">
                        Status:{" "}
                        <strong className="uppercase">
                          {viewingNomineeVault.releaseStatus}
                        </strong>{" "}
                        · {viewingNomineeVault.documentCount} document(s) stored
                      </p>
                    </div>
                    {viewingNomineeVault.releaseStatus !== "released" && (
                      <div className="flex gap-2">
                        {viewingNomineeVault.releaseStatus === "locked" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleEmergencyAction(
                                "request",
                                viewingNomineeVault.ownerId
                              )
                            }
                            className="text-xs px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-medium"
                          >
                            Request Emergency Access
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleEmergencyAction(
                              "release",
                              viewingNomineeVault.ownerId
                            )
                          }
                          className="text-xs px-3 py-2 rounded-lg bg-vault-600 hover:bg-vault-700 text-white font-medium"
                        >
                          Simulate Unlock
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Stored Documents List */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Stored Documents ({activeDocuments.length})
                  </h3>
                  {user.dob && isViewingOwnVault && (
                    <span className="text-[11px] text-slate-500">
                      DOB on profile: {user.dob}
                    </span>
                  )}
                </div>

                {activeDocuments.length === 0 ? (
                  <div className="text-center py-8 text-sm text-slate-500">
                    <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    {isViewingOwnVault
                      ? "No documents uploaded yet. Upload your first insurance policy or land document above."
                      : "Vault documents will appear here once emergency release is approved."}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {activeDocuments.map((doc) => (
                      <div
                        key={doc.id}
                        className="rounded-xl border border-slate-200 p-4 hover:border-vault-200 transition"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900 truncate">
                                {doc.fileName}
                              </span>
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-vault-50 text-vault-700 font-medium">
                                {CATEGORY_LABELS[doc.category]}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-1">
                              {doc.extracted.summary}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <a
                              href={`/api/documents/${doc.id}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-vault-700 hover:bg-vault-50"
                              title="Download decrypted file"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                            {isViewingOwnVault && (
                              <button
                                type="button"
                                onClick={() => handleDelete(doc.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                                title="Delete document"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-600">
                          {doc.extracted.referenceNumber && (
                            <span className="px-2 py-0.5 rounded bg-slate-100">
                              Ref: <strong>{doc.extracted.referenceNumber}</strong>
                            </span>
                          )}
                          {doc.extracted.coverageOrValue && (
                            <span className="px-2 py-0.5 rounded bg-slate-100">
                              Value:{" "}
                              <strong>{doc.extracted.coverageOrValue}</strong>
                            </span>
                          )}
                          {doc.extracted.helplineOrContact && (
                            <span className="px-2 py-0.5 rounded bg-slate-100">
                              Contact:{" "}
                              <strong>{doc.extracted.helplineOrContact}</strong>
                            </span>
                          )}
                          {doc.extracted.extractedDob && (
                            <span className="px-2 py-0.5 rounded bg-slate-100">
                              DOB:{" "}
                              <strong>{doc.extracted.extractedDob}</strong>
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Right: Multimodal AI Chat Option */}
            <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[560px]">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="h-8 w-8 rounded-lg bg-vault-50 text-vault-700 flex items-center justify-center shrink-0">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Vault AI Assistant
                    </h2>
                    <p className="text-[11px] text-slate-500 truncate">
                      Ask about policies, land deeds, or emergency steps
                    </p>
                  </div>
                </div>
                {models.length > 0 ? (
                  <select
                    value={selectedModelId}
                    onChange={(e) => setSelectedModelId(e.target.value)}
                    aria-label="Select AI Model"
                    className="max-w-[165px] rounded-lg border border-slate-200 bg-vault-50/70 px-2 py-1 text-[11px] font-medium text-vault-800 focus:outline-none focus:ring-2 focus:ring-vault-500"
                  >
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Sparkles className="w-4 h-4 text-vault-600 shrink-0" />
                )}
              </div>

              {/* Quick Prompts */}
              <div className="px-4 py-2.5 border-b border-slate-100 flex flex-wrap gap-1.5">
                {[
                  "Summarize all insurance policies",
                  "Find land documents & deed numbers",
                  "What should my nominee do in an emergency?",
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSendChat(prompt)}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-vault-50 hover:bg-vault-100 text-vault-700 transition"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              {/* Chat Thread */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {chatMessages.length === 0 ? (
                  <div className="text-xs text-slate-500 bg-slate-50 rounded-xl p-4 leading-relaxed">
                    Upload a policy or land document and ask me anything—for
                    example: <em>&ldquo;What is our policy number and claim helpline?&rdquo;</em>{" "}
                    or <em>&ldquo;Give a simple checklist for my family.&rdquo;</em>
                  </div>
                ) : (
                  chatMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${
                        msg.role === "user" ? "justify-end" : "justify-start"
                      }`}
                    >
                        <div
                          className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs whitespace-pre-wrap leading-relaxed ${
                            msg.role === "user"
                              ? "bg-vault-600 text-white"
                              : "bg-slate-100 text-slate-800"
                          }`}
                        >
                          <div>{msg.content}</div>
                          {msg.role === "assistant" && msg.modelUsed && (
                            <div className="mt-1.5 text-[10px] text-slate-400">
                              Model: {msg.modelUsed}
                            </div>
                          )}
                        </div>
                    </div>
                  ))
                )}
              </div>

              {/* Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendChat();
                }}
                className="p-3 border-t border-slate-200 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask about your uploaded documents..."
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-vault-500"
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  className="h-9 w-9 rounded-xl bg-vault-600 hover:bg-vault-700 disabled:opacity-50 text-white flex items-center justify-center shrink-0"
                  aria-label="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </section>
          </div>
        ) : (
          /* Step 4: Nominee & Emergency Release */
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-vault-600" />
                  <h2 className="text-base font-semibold text-slate-900">
                    Nominee Details
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onEditProfile}
                  className="text-xs font-medium text-vault-700 hover:underline"
                >
                  Edit Nominee
                </button>
              </div>

              {firstNominee ? (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
                  <div>
                    <span className="text-xs text-slate-500">Nominee Email</span>
                    <p className="font-medium text-slate-900">
                      {firstNominee.email}
                    </p>
                  </div>
                  {firstNominee.name && (
                    <div>
                      <span className="text-xs text-slate-500">Name</span>
                      <p className="font-medium text-slate-900">
                        {firstNominee.name}
                      </p>
                    </div>
                  )}
                  {firstNominee.phone && (
                    <div>
                      <span className="text-xs text-slate-500">Phone</span>
                      <p className="font-medium text-slate-900">
                        {firstNominee.phone}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No nominee set yet.</p>
              )}

              {/* AI Voice Call Preview for Elderly Family Members */}
              <div className="rounded-xl bg-vault-50 border border-vault-100 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-vault-800">
                  <PhoneCall className="w-4 h-4" />
                  <span>AI Voice Call Summary Preview (For Elderly Nominees)</span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed italic">
                  &ldquo;{voiceBriefPreview}&rdquo;
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <h2 className="text-base font-semibold text-slate-900">
                  Emergency Access Control
                </h2>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                By default, your vault is <strong>locked</strong>. If your
                nominee signs in with{" "}
                <strong>{firstNominee?.email || "their email"}</strong> and
                requests emergency access, you have a{" "}
                <strong>{user.emergencyRelease.delayHours}-hour</strong> window
                to cancel/veto—or you can release access immediately.
              </p>

              <div className="rounded-xl border border-slate-200 p-4 flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-500">
                    Current Vault State
                  </span>
                  <p className="text-sm font-semibold uppercase text-slate-900">
                    {user.emergencyRelease.status}
                  </p>
                </div>
                <div className="flex gap-2">
                  {user.emergencyRelease.status !== "released" ? (
                    <button
                      type="button"
                      onClick={() => handleEmergencyAction("release")}
                      className="inline-flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-vault-600 hover:bg-vault-700 text-white font-medium"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      Test Release to Nominee
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleEmergencyAction("lock")}
                      className="inline-flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-medium"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Re-Lock Vault
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
