"use client";

import { useState } from "react";
import { ShieldCheck, Lock, Mail, Eye, EyeOff, ArrowRight } from "lucide-react";
import type { SessionPayload } from "@family-vault/shared";
import { createVaultApiClient } from "@family-vault/shared";

const api = createVaultApiClient("");

interface LoginStepProps {
  onSuccess: (session: SessionPayload) => void;
}

export function LoginStep({ onSuccess }: LoginStepProps) {
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [gmailPrivacyConsent, setGmailPrivacyConsent] = useState(true);

  // Gmail / Google flow
  const [showGoogleEmailInput, setShowGoogleEmailInput] = useState(false);
  const [googleEmail, setGoogleEmail] = useState("");
  const [googleName, setGoogleName] = useState("");

  // Email + Password flow
  const [authTab, setAuthTab] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogleContinue(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!termsAccepted || !gmailPrivacyConsent) {
      setError("Please check both consent boxes before continuing with Gmail.");
      return;
    }
    setLoading(true);
    try {
      const session = await api.login({
        mode: "google_demo",
        email: googleEmail,
        name: googleName,
        termsAccepted,
        gmailPrivacyConsent,
      });
      onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gmail sign-in failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!termsAccepted) {
      setError("Please accept the Terms & Privacy Policy.");
      return;
    }
    setLoading(true);
    try {
      const session = await api.login({
        mode: authTab === "signup" ? "email_signup" : "email_signin",
        email,
        password,
        termsAccepted,
        gmailPrivacyConsent,
      });
      onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-10 bg-gradient-to-b from-vault-50 to-white">
      <div className="w-full max-w-md">
        {/* Step Indicator (Max 4 steps) */}
        <div className="flex items-center justify-center gap-2 mb-6 text-xs font-medium text-vault-700">
          <span className="px-2.5 py-1 rounded-full bg-vault-600 text-white">
            1. Sign In
          </span>
          <span className="text-slate-300">→</span>
          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-500">
            2. Profile &amp; Nominee
          </span>
          <span className="text-slate-300">→</span>
          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-500">
            3. Upload &amp; AI Chat
          </span>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-11 w-11 rounded-xl bg-vault-600 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-slate-900">
                Family Vault
              </h1>
              <p className="text-sm text-slate-500">
                Insurance, land deeds &amp; emergency access for your loved ones
              </p>
            </div>
          </div>

          {/* Two explicit consent checkboxes */}
          <div className="rounded-xl bg-vault-50/70 border border-vault-100 p-3.5 mb-5 space-y-2.5 text-xs text-slate-700">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-vault-600 focus:ring-vault-500"
              />
              <span>
                I agree to the{" "}
                <span className="font-medium text-vault-700">
                  Terms &amp; Privacy Policy
                </span>{" "}
                (documents are encrypted at rest and only shared with my
                designated nominee).
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={gmailPrivacyConsent}
                onChange={(e) => setGmailPrivacyConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-vault-600 focus:ring-vault-500"
              />
              <span>
                <span className="font-medium text-vault-700">
                  Gmail Auth-Only Consent:
                </span>{" "}
                Use Gmail strictly for OTP/identity sign-in. Your vault files
                will <strong>never</strong> be sent to or read from Gmail.
              </span>
            </label>
          </div>

          {error && (
            <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Option 1: Continue with Gmail */}
          {!showGoogleEmailInput ? (
            <button
              type="button"
              onClick={() => setShowGoogleEmailInput(true)}
              className="w-full flex items-center justify-center gap-2.5 rounded-xl bg-vault-600 hover:bg-vault-700 text-white font-medium py-3 px-4 transition shadow-sm"
            >
              <Mail className="w-4 h-4" />
              Continue with Gmail
            </button>
          ) : (
            <form
              onSubmit={handleGoogleContinue}
              className="rounded-xl border border-vault-200 bg-vault-50/40 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-vault-700">
                  Gmail Sign-In
                </span>
                <button
                  type="button"
                  onClick={() => setShowGoogleEmailInput(false)}
                  className="text-xs text-slate-500 hover:text-slate-700"
                >
                  Cancel
                </button>
              </div>
              <input
                type="email"
                required
                value={googleEmail}
                onChange={(e) => setGoogleEmail(e.target.value)}
                placeholder="yourname@gmail.com"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-vault-500"
              />
              <input
                type="text"
                value={googleName}
                onChange={(e) => setGoogleName(e.target.value)}
                placeholder="Your name (optional)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-vault-500"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-vault-600 hover:bg-vault-700 disabled:opacity-60 text-white font-medium py-2.5 text-sm transition"
              >
                {loading ? "Verifying..." : "Verify & Continue"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs uppercase tracking-wider text-slate-400">
              or use email &amp; password
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          {/* Option 2: Email & Password */}
          <div className="flex rounded-lg bg-slate-100 p-1 mb-4 text-sm font-medium">
            <button
              type="button"
              onClick={() => {
                setAuthTab("signin");
                setError(null);
              }}
              className={`flex-1 py-1.5 rounded-md transition ${
                authTab === "signin"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab("signup");
                setError(null);
              }}
              className={`flex-1 py-1.5 rounded-md transition ${
                authTab === "signup"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-vault-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-vault-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-medium py-2.5 text-sm transition disabled:opacity-60"
            >
              <Lock className="w-4 h-4 text-vault-600" />
              {loading
                ? "Please wait..."
                : authTab === "signup"
                  ? "Create Account with Email"
                  : "Sign In with Email"}
            </button>
          </form>

          <p className="mt-5 text-[11px] text-center text-slate-500">
            Returning primary users and designated nominees are automatically
            routed based on their signed-in email.
          </p>
        </div>
      </div>
    </div>
  );
}
