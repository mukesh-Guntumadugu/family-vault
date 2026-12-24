"use client";

import { useState } from "react";
import { UserCheck, Users, PhoneCall, ArrowRight, LogOut } from "lucide-react";
import {
  createVaultApiClient,
  type SessionPayload,
} from "@family-vault/shared";

const api = createVaultApiClient("");

interface ProfileStepProps {
  session: SessionPayload;
  onComplete: (next: SessionPayload) => void;
  onLogout: () => void;
}

export function ProfileStep({
  session,
  onComplete,
  onLogout,
}: ProfileStepProps) {
  const { user } = session;
  const firstNominee = user.nominees[0];

  const [name, setName] = useState(user.name || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [dob, setDob] = useState(user.dob || "");
  const [nomineeEmail, setNomineeEmail] = useState(firstNominee?.email || "");
  const [nomineeName, setNomineeName] = useState(firstNominee?.name || "");
  const [nomineePhone, setNomineePhone] = useState(firstNominee?.phone || "");
  const [notifyByVoiceCall, setNotifyByVoiceCall] = useState(
    firstNominee?.notifyByVoiceCall ?? true
  );
  const [showOptionalNomineeFields, setShowOptionalNomineeFields] = useState(
    Boolean(firstNominee?.name || firstNominee?.phone)
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const updated = await api.saveProfile({
        name,
        phone,
        dob: dob || undefined,
        nomineeEmail,
        nomineeName: nomineeName || undefined,
        nomineePhone: nomineePhone || undefined,
        notifyByVoiceCall,
      });
      onComplete(updated);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save profile details."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-10 bg-gradient-to-b from-vault-50 to-white">
      <div className="w-full max-w-lg">
        {/* Step Indicator */}
        <div className="flex items-center justify-center gap-2 mb-6 text-xs font-medium">
          <span className="px-2.5 py-1 rounded-full bg-vault-100 text-vault-700">
            ✓ 1. Sign In
          </span>
          <span className="text-slate-300">→</span>
          <span className="px-2.5 py-1 rounded-full bg-vault-600 text-white">
            2. Profile &amp; Nominee
          </span>
          <span className="text-slate-300">→</span>
          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-500">
            3. Upload &amp; AI Chat
          </span>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h1 className="text-xl font-semibold text-slate-900">
                Complete Your Profile
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">
                Quick 1-minute setup so your vault knows who to protect and who
                to notify.
              </p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>

          {session.sharedVaultsForNominee.length > 0 && (
            <div className="mb-5 rounded-xl bg-amberwarm-50 border border-amberwarm-100 p-3.5 text-xs text-amber-900">
              You are already listed as a <strong>Nominee</strong> on{" "}
              {session.sharedVaultsForNominee.length} family vault(s). Complete
              this profile if you also want your own vault, or jump straight to
              the dashboard after saving.
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Primary Owner Details */}
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <UserCheck className="w-4 h-4 text-vault-600" />
                <span>Your Details</span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ramesh Kumar"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-vault-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Mobile Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-vault-500"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Primary Email
                  </label>
                  <input
                    type="email"
                    readOnly
                    value={user.primaryEmail}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Date of Birth{" "}
                    <span className="text-slate-400 font-normal">
                      (optional)
                    </span>
                  </label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-vault-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Can also be auto-extracted when you upload documents.
                  </p>
                </div>
              </div>
            </div>

            {/* Nominee Header */}
            <div className="border-t border-slate-200 pt-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Users className="w-4 h-4 text-vault-600" />
                  <span>Nominee</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOptionalNomineeFields((v) => !v)}
                  className="text-xs text-vault-700 hover:underline"
                >
                  {showOptionalNomineeFields
                    ? "Hide optional phone/name"
                    : "+ Add nominee phone for AI call alert"}
                </button>
              </div>

              <p className="text-xs text-slate-500">
                Add one trusted family member&apos;s email for now. They will
                receive access only when an emergency or legacy release is
                triggered.
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nominee Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={nomineeEmail}
                  onChange={(e) => setNomineeEmail(e.target.value)}
                  placeholder="spouse.or.parent@gmail.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-vault-500"
                />
              </div>

              {showOptionalNomineeFields && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-3">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Nominee Name (optional)
                      </label>
                      <input
                        type="text"
                        value={nomineeName}
                        onChange={(e) => setNomineeName(e.target.value)}
                        placeholder="e.g. Lakshmi Devi"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-vault-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Nominee Phone (optional)
                      </label>
                      <input
                        type="tel"
                        value={nomineePhone}
                        onChange={(e) => setNomineePhone(e.target.value)}
                        placeholder="+91 98765 00000"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-vault-500"
                      />
                    </div>
                  </div>
                  <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={notifyByVoiceCall}
                      onChange={(e) => setNotifyByVoiceCall(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-vault-600"
                    />
                    <span className="inline-flex items-center gap-1.5">
                      <PhoneCall className="w-3.5 h-3.5 text-vault-600 shrink-0" />
                      Allow AI voice-call summary for elderly nominees who don&apos;t
                      regularly check email
                    </span>
                  </label>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-vault-600 hover:bg-vault-700 disabled:opacity-60 text-white font-medium py-3 px-4 transition shadow-sm"
            >
              {saving ? "Saving Profile..." : "Continue to My Vault"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
