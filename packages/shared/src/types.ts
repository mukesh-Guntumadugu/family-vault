export type AuthProvider = "google" | "email";

export type UserRoleView = "primary" | "nominee" | "both";

export type DocumentCategory =
  | "insurance"
  | "land"
  | "identity"
  | "financial"
  | "other";

export type ReleaseStatus = "locked" | "requested" | "released";

export interface NomineeInfo {
  id: string;
  email: string;
  name?: string;
  phone?: string;
  relationship?: string;
  notifyByVoiceCall?: boolean;
  addedAt: string;
}

export interface UserProfile {
  id: string;
  primaryEmail: string;
  authProvider: AuthProvider;
  name: string;
  phone: string;
  dob?: string;
  termsAcceptedAt: string;
  gmailPrivacyConsent: boolean;
  profileCompleted: boolean;
  nominees: NomineeInfo[];
  emergencyRelease: {
    status: ReleaseStatus;
    requestedAt?: string;
    releasedAt?: string;
    delayHours: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ExtractedDocumentFields {
  documentType: string;
  referenceNumber?: string;
  providerOrAuthority?: string;
  holderName?: string;
  extractedDob?: string;
  coverageOrValue?: string;
  helplineOrContact?: string;
  keyActionSteps: string[];
  summary: string;
  rawTextSnippet?: string;
}

export interface VaultDocument {
  id: string;
  ownerId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  category: DocumentCategory;
  notes?: string;
  encrypted: boolean;
  extracted: ExtractedDocumentFields;
  uploadedAt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citedDocumentIds?: string[];
  modelUsed?: string;
  createdAt: string;
}

export interface ModelOption {
  id: string;
  provider: "gemini" | "ollama" | "local";
  label: string;
}

export interface SharedVaultSummary {
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  releaseStatus: ReleaseStatus;
  documentCount: number;
  documents: VaultDocument[];
}

export interface SessionPayload {
  user: UserProfile;
  detectedRole: UserRoleView;
  sharedVaultsForNominee: SharedVaultSummary[];
  documents: VaultDocument[];
  chatHistory: ChatMessage[];
}

export interface AuthRequest {
  mode: "google_demo" | "email_signin" | "email_signup";
  email: string;
  password?: string;
  name?: string;
  termsAccepted: boolean;
  gmailPrivacyConsent: boolean;
}

export interface ProfileSetupRequest {
  name: string;
  phone: string;
  dob?: string;
  nomineeEmail: string;
  nomineeName?: string;
  nomineePhone?: string;
  notifyByVoiceCall?: boolean;
}
