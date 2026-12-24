import React, { useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import {
  createVaultApiClient,
  type ChatMessage,
  type SessionPayload,
} from "@family-vault/shared";

// Point to your local Next.js backend or deployed API URL
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000";
const api = createVaultApiClient(API_BASE_URL);

export default function App() {
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Auth
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [gmailConsent, setGmailConsent] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Step 2: Profile & Nominee
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [dob, setDob] = useState("");
  const [nomineeEmail, setNomineeEmail] = useState("");

  // Step 3: Chat
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  async function handleGmailLogin() {
    setError(null);
    try {
      const next = await api.login({
        mode: "google_demo",
        email,
        termsAccepted,
        gmailPrivacyConsent: gmailConsent,
      });
      setSession(next);
      setChatMessages(next.chatHistory);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    }
  }

  async function handleEmailSignup() {
    setError(null);
    try {
      const next = await api.login({
        mode: "email_signup",
        email,
        password,
        termsAccepted,
        gmailPrivacyConsent: gmailConsent,
      });
      setSession(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign up failed");
    }
  }

  async function handleSaveProfile() {
    setError(null);
    try {
      const next = await api.saveProfile({
        name,
        phone,
        dob: dob || undefined,
        nomineeEmail,
      });
      setSession(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile");
    }
  }

  async function handlePickAndUpload() {
    setError(null);
    const result = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];

    const formData = new FormData();
    formData.append("file", {
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType || "application/octet-stream",
    } as unknown as Blob);

    try {
      const res = await api.uploadDocument(formData);
      setSession(res.session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    }
  }

  async function handleSendChat() {
    if (!chatInput.trim()) return;
    try {
      const res = await api.sendChat(chatInput.trim());
      setChatMessages(res.messages);
      setChatInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chat failed");
    }
  }

  // Step 1: Login Screen
  if (!session) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.card}>
          <Text style={styles.stepBadge}>Step 1 of 3 · Sign In</Text>
          <Text style={styles.title}>Family Vault</Text>
          <Text style={styles.subtitle}>
            Secure insurance &amp; land document vault for emergencies.
          </Text>

          <View style={styles.consentBox}>
            <View style={styles.row}>
              <Switch value={termsAccepted} onValueChange={setTermsAccepted} />
              <Text style={styles.consentText}>
                I accept the Terms &amp; Privacy Policy.
              </Text>
            </View>
            <View style={styles.row}>
              <Switch value={gmailConsent} onValueChange={setGmailConsent} />
              <Text style={styles.consentText}>
                Use Gmail only for OTP/sign-in (vault data never goes to Gmail).
              </Text>
            </View>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <TextInput
            style={styles.input}
            placeholder="Email / Gmail address"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <TouchableOpacity style={styles.primaryBtn} onPress={handleGmailLogin}>
            <Text style={styles.primaryBtnText}>Continue with Gmail</Text>
          </TouchableOpacity>

          <TextInput
            style={[styles.input, { marginTop: 12 }]}
            placeholder="Password (for Email Sign-Up)"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={handleEmailSignup}
          >
            <Text style={styles.secondaryBtnText}>Create Account with Email</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Step 2: Profile & Nominee Screen
  if (!session.user.profileCompleted) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.card}>
          <Text style={styles.stepBadge}>Step 2 of 3 · Profile &amp; Nominee</Text>
          <Text style={styles.title}>Profile Setup</Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <TextInput
            style={styles.input}
            placeholder="Full Name"
            value={name}
            onChangeText={setName}
          />
          <TextInput
            style={styles.input}
            placeholder="Mobile Number"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />
          <TextInput
            style={styles.input}
            placeholder="Date of Birth (YYYY-MM-DD, optional)"
            value={dob}
            onChangeText={setDob}
          />

          <Text style={styles.sectionHeader}>Nominee</Text>
          <TextInput
            style={styles.input}
            placeholder="Nominee Email Address"
            autoCapitalize="none"
            keyboardType="email-address"
            value={nomineeEmail}
            onChangeText={setNomineeEmail}
          />

          <TouchableOpacity style={styles.primaryBtn} onPress={handleSaveProfile}>
            <Text style={styles.primaryBtnText}>Save &amp; Open Vault</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Step 3: Upload + AI Chat
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.card}>
        <Text style={styles.stepBadge}>Step 3 of 3 · Vault &amp; AI Chat</Text>
        <Text style={styles.title}>Welcome, {session.user.name}</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={handlePickAndUpload}
        >
          <Text style={styles.primaryBtnText}>Upload Insurance / Land Document</Text>
        </TouchableOpacity>

        <Text style={styles.sectionHeader}>
          Documents ({session.documents.length})
        </Text>
        {session.documents.map((doc) => (
          <View key={doc.id} style={styles.docItem}>
            <Text style={styles.docTitle}>{doc.fileName}</Text>
            <Text style={styles.docMeta}>{doc.extracted.summary}</Text>
          </View>
        ))}

        <Text style={styles.sectionHeader}>AI Assistant</Text>
        {chatMessages.map((msg) => (
          <View key={msg.id} style={styles.docItem}>
            <Text style={styles.docTitle}>
              {msg.role === "user" ? "You" : "Vault AI"}
            </Text>
            <Text style={styles.docMeta}>{msg.content}</Text>
          </View>
        ))}
        <TextInput
          style={styles.input}
          placeholder="Ask about policies, deeds, or contacts..."
          value={chatInput}
          onChangeText={setChatInput}
        />
        <TouchableOpacity style={styles.secondaryBtn} onPress={handleSendChat}>
          <Text style={styles.secondaryBtnText}>Send Question</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f3f7f6" },
  card: { padding: 20, gap: 12 },
  stepBadge: { fontSize: 12, fontWeight: "600", color: "#1f554e" },
  title: { fontSize: 22, fontWeight: "700", color: "#0f2c28" },
  subtitle: { fontSize: 14, color: "#475569", marginBottom: 8 },
  sectionHeader: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0f2c28",
    marginTop: 10,
  },
  consentBox: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  consentText: { flex: 1, fontSize: 12, color: "#334155" },
  input: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
  },
  primaryBtn: {
    backgroundColor: "#1f554e",
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
  },
  primaryBtnText: { color: "#ffffff", fontWeight: "600", fontSize: 14 },
  secondaryBtn: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    padding: 12,
    alignItems: "center",
  },
  secondaryBtnText: { color: "#0f2c28", fontWeight: "600", fontSize: 14 },
  docItem: {
    backgroundColor: "#ffffff",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  docTitle: { fontSize: 13, fontWeight: "600", color: "#0f2c28" },
  docMeta: { fontSize: 12, color: "#475569", marginTop: 4 },
  error: { color: "#b91c1c", fontSize: 13 },
});
