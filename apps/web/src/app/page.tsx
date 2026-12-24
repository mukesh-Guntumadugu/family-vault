"use client";

import { useEffect, useState } from "react";
import {
  createVaultApiClient,
  type SessionPayload,
} from "@family-vault/shared";
import { LoginStep } from "@/components/LoginStep";
import { ProfileStep } from "@/components/ProfileStep";
import { VaultDashboard } from "@/components/VaultDashboard";

const api = createVaultApiClient("");

export default function HomePage() {
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingProfile, setEditingProfile] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getSession()
      .then((res) => {
        if (!active) return;
        if ("user" in res && res.user) {
          setSession(res as SessionPayload);
        } else {
          setSession(null);
        }
      })
      .catch(() => {
        if (active) setSession(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleLogout() {
    await api.logout();
    setSession(null);
    setEditingProfile(false);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-vault-50 text-sm text-vault-700">
        Loading Family Vault...
      </div>
    );
  }

  // Step 1: Login / Create Account
  if (!session) {
    return (
      <LoginStep
        onSuccess={(next) => {
          setSession(next);
          setEditingProfile(false);
        }}
      />
    );
  }

  // Step 2: Profile & Nominee Setup (auto-shown for first-time primary users, or when editing)
  const needsProfileSetup =
    editingProfile ||
    (!session.user.profileCompleted && session.detectedRole !== "nominee");

  if (needsProfileSetup) {
    return (
      <ProfileStep
        session={session}
        onComplete={(next) => {
          setSession(next);
          setEditingProfile(false);
        }}
        onLogout={handleLogout}
      />
    );
  }

  // Step 3 & 4: Main Page (Upload + AI Chat + Nominee/Emergency)
  return (
    <VaultDashboard
      session={session}
      onSessionChange={setSession}
      onEditProfile={() => setEditingProfile(true)}
      onLogout={handleLogout}
    />
  );
}
