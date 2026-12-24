import type {
  DocumentCategory,
  ExtractedDocumentFields,
  ModelOption,
  VaultDocument,
} from "@family-vault/shared";

const OLLAMA_BASE_URL =
  process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434";

function extractPrintableText(buffer: Buffer, mimeType: string): string {
  if (
    mimeType.startsWith("text/") ||
    mimeType === "application/json" ||
    mimeType === "application/xml"
  ) {
    return buffer.toString("utf8").slice(0, 12000);
  }
  const ascii = buffer.toString("latin1").replace(/[^\x20-\x7E\n\r]/g, " ");
  const words = ascii.match(/[A-Za-z0-9][A-Za-z0-9:/.,\-@#₹$\s]{4,}/g) ?? [];
  return words.join(" ").replace(/\s+/g, " ").slice(0, 6000);
}

function guessCategoryFromText(
  fileName: string,
  text: string,
  explicitCategory?: DocumentCategory
): DocumentCategory {
  if (explicitCategory) return explicitCategory;
  const combined = `${fileName} ${text}`.toLowerCase();
  if (
    /insurance|policy|lic|health|term|sum assured|claim|premium|mediclaim/.test(
      combined
    )
  ) {
    return "insurance";
  }
  if (
    /land|deed|property|survey|patta|khata|sale deed|registry|plot|acre|sq\.?\s*ft/.test(
      combined
    )
  ) {
    return "land";
  }
  if (
    /aadhaar|pan|passport|voter|license|birth|certificate|id card/.test(
      combined
    )
  ) {
    return "identity";
  }
  if (
    /bank|account|fd|fixed deposit|mutual fund|demat|will|testament|ppf/.test(
      combined
    )
  ) {
    return "financial";
  }
  return "other";
}

function defaultActionSteps(category: DocumentCategory): string[] {
  switch (category) {
    case "insurance":
      return [
        "Keep the policy number and policyholder DOB ready before calling the insurer.",
        "Contact the insurer claim helpline and request the nominee claim checklist.",
        "Prepare ID proof, death/hospitalization record (if applicable), and bank details.",
      ];
    case "land":
      return [
        "Note the survey/deed registration number and Sub-Registrar office jurisdiction.",
        "Verify original physical deed location and latest property tax/encumbrance record.",
        "Consult a family lawyer or revenue office for mutation/succession transfer.",
      ];
    case "identity":
      return [
        "Use this ID number as supporting KYC for insurance and bank claims.",
        "Keep a copy handy when filing nominee verification requests.",
      ];
    case "financial":
      return [
        "Contact the branch or institution with the account/folio reference and nominee ID.",
        "Ask for the transmission / nominee claim form.",
      ];
    default:
      return [
        "Review the stored file details and share with your trusted family member or advisor if needed.",
      ];
  }
}

export async function listAvailableModels(): Promise<{
  models: ModelOption[];
  defaultModelId: string;
}> {
  const models: ModelOption[] = [];

  if (process.env.GEMINI_API_KEY) {
    models.push({
      id: "gemini:gemini-2.5-flash",
      provider: "gemini",
      label: "Gemini 2.5 Flash (Cloud)",
    });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (res.ok) {
      const data = (await res.json()) as {
        models?: Array<{ name: string }>;
      };
      const installed = data.models ?? [];
      for (const m of installed) {
        models.push({
          id: `ollama:${m.name}`,
          provider: "ollama",
          label: `Ollama · ${m.name}`,
        });
      }
    }
  } catch {
    // Ollama not reachable; continue with remaining options
  }

  models.push({
    id: "local:built-in",
    provider: "local",
    label: "Built-in Vault Extractor (Offline)",
  });

  const preferredOrder = [
    "gemini:gemini-2.5-flash",
    "ollama:qwen2.5:1.5b",
    "ollama:qwen2:1.5b",
    "ollama:llama3.1:8b",
    "ollama:qwen3:8b",
    "ollama:mistral:latest",
  ];
  const defaultModelId =
    preferredOrder.find((id) => models.some((m) => m.id === id)) ||
    models[0].id;

  return { models, defaultModelId };
}

function localExtractFields(params: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  category?: DocumentCategory;
  notes?: string;
}): { category: DocumentCategory; extracted: ExtractedDocumentFields } {
  const snippet = extractPrintableText(params.buffer, params.mimeType);
  const fullText = `${params.fileName}\n${params.notes ?? ""}\n${snippet}`;
  const category = guessCategoryFromText(
    params.fileName,
    fullText,
    params.category
  );

  const policyMatch = fullText.match(
    /(?:policy|deed|survey|account|folio|ref|id|no\.?)\s*[:#-]?\s*([A-Z0-9\-\/]{5,24})/i
  );
  const dobMatch = fullText.match(
    /(?:dob|date of birth|born)\s*[:\-]?\s*(\d{2}[\/\-]\d{2}[\/\-]\d{4}|\d{4}[\/\-]\d{2}[\/\-]\d{2})/i
  );
  const phoneMatch = fullText.match(
    /(?:\+?\d{1,3}[\s-]?)?(?:\d{3,4}[\s-]?\d{3}[\s-]?\d{4}|1800[\s-]?\d{3,4}[\s-]?\d{3,4})/
  );
  const amountMatch = fullText.match(
    /(?:₹|rs\.?|inr|\$|usd)\s?[\d,]+(?:\.\d{1,2})?(?:\s?(?:lakh|lakhs|cr|crore|k|m))?/i
  );

  const labelByCategory: Record<DocumentCategory, string> = {
    insurance: "Insurance Policy Document",
    land: "Land / Property Document",
    identity: "Identity / KYC Record",
    financial: "Financial / Banking Record",
    other: "Family Vault Document",
  };

  return {
    category,
    extracted: {
      documentType: labelByCategory[category],
      referenceNumber: policyMatch?.[1],
      extractedDob: dobMatch?.[1],
      coverageOrValue: amountMatch?.[0],
      helplineOrContact: phoneMatch?.[0],
      keyActionSteps: defaultActionSteps(category),
      summary:
        params.notes?.trim() ||
        `Encrypted ${labelByCategory[category]} stored from "${params.fileName}".${
          policyMatch?.[1] ? ` Detected reference: ${policyMatch[1]}.` : ""
        }${amountMatch?.[0] ? ` Amount/value detected: ${amountMatch[0]}.` : ""}`,
      rawTextSnippet: snippet.slice(0, 1200) || undefined,
    },
  };
}

function stripThinkBlocks(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

function normalizeExtractedResult(
  rawJsonText: string,
  fileName: string,
  explicitCategory?: DocumentCategory
): { category: DocumentCategory; extracted: ExtractedDocumentFields } | null {
  try {
    const cleaned = stripThinkBlocks(rawJsonText);
    const parsed = JSON.parse(cleaned) as Partial<
      ExtractedDocumentFields & { category: DocumentCategory }
    >;
    const validCategories: DocumentCategory[] = [
      "insurance",
      "land",
      "identity",
      "financial",
      "other",
    ];
    const resolvedCategory =
      explicitCategory ??
      (parsed.category && validCategories.includes(parsed.category)
        ? parsed.category
        : "other");

    return {
      category: resolvedCategory,
      extracted: {
        documentType: parsed.documentType || "Family Document",
        referenceNumber: parsed.referenceNumber || undefined,
        providerOrAuthority: parsed.providerOrAuthority || undefined,
        holderName: parsed.holderName || undefined,
        extractedDob: parsed.extractedDob || undefined,
        coverageOrValue: parsed.coverageOrValue || undefined,
        helplineOrContact: parsed.helplineOrContact || undefined,
        keyActionSteps:
          Array.isArray(parsed.keyActionSteps) &&
          parsed.keyActionSteps.length > 0
            ? parsed.keyActionSteps
            : defaultActionSteps(resolvedCategory),
        summary:
          parsed.summary ||
          `Analyzed and encrypted "${fileName}" in vault.`,
      },
    };
  } catch {
    return null;
  }
}

export async function analyzeUploadedDocument(params: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  category?: DocumentCategory;
  notes?: string;
}): Promise<{ category: DocumentCategory; extracted: ExtractedDocumentFields }> {
  const apiKey = process.env.GEMINI_API_KEY;
  const snippet = extractPrintableText(params.buffer, params.mimeType);
  const extractionPrompt = `You are extracting critical emergency & legacy metadata from a family document named "${params.fileName}". User notes: "${params.notes ?? ""}".
Return strictly valid JSON with keys:
{
  "category": "insurance" | "land" | "identity" | "financial" | "other",
  "documentType": string,
  "referenceNumber": string or null,
  "providerOrAuthority": string or null,
  "holderName": string or null,
  "extractedDob": string or null,
  "coverageOrValue": string or null,
  "helplineOrContact": string or null,
  "keyActionSteps": string[],
  "summary": string
}`;

  if (apiKey) {
    try {
      const isMediaSupported =
        params.mimeType.startsWith("image/") ||
        params.mimeType === "application/pdf";
      const parts: Array<Record<string, unknown>> = [{ text: extractionPrompt }];

      if (isMediaSupported && params.buffer.byteLength <= 8 * 1024 * 1024) {
        parts.push({
          inlineData: {
            mimeType: params.mimeType,
            data: params.buffer.toString("base64"),
          },
        });
      } else {
        parts.push({ text: `Document text snippet:\n${snippet}` });
      }

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );

      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
        const parsed = rawText
          ? normalizeExtractedResult(rawText, params.fileName, params.category)
          : null;
        if (parsed) return parsed;
      }
    } catch {
      // Fall through to Ollama / local
    }
  }

  // Try local Ollama if text snippet is available
  if (snippet.trim().length > 10) {
    try {
      const { defaultModelId } = await listAvailableModels();
      if (defaultModelId.startsWith("ollama:")) {
        const ollamaModel = defaultModelId.replace(/^ollama:/, "");
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 12000);
        const res = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            model: ollamaModel,
            format: "json",
            think: false,
            stream: false,
            prompt: `${extractionPrompt}\n\nDocument text:\n${snippet.slice(0, 3500)}`,
          }),
        });
        clearTimeout(timeout);
        if (res.ok) {
          const data = (await res.json()) as { response?: string };
          const parsed = data.response
            ? normalizeExtractedResult(
                data.response,
                params.fileName,
                params.category
              )
            : null;
          if (parsed) {
            parsed.extracted.rawTextSnippet = snippet.slice(0, 1200);
            return parsed;
          }
        }
      }
    } catch {
      // Fallback to local extractor
    }
  }

  return localExtractFields(params);
}

export async function generateVaultChatReply(params: {
  question: string;
  ownerName: string;
  documents: VaultDocument[];
  nomineeEmails: string[];
  modelId?: string;
}): Promise<{
  content: string;
  citedDocumentIds: string[];
  modelUsed: string;
}> {
  const { question, ownerName, documents, nomineeEmails } = params;

  if (documents.length === 0) {
    return {
      content: `There are no documents uploaded in ${ownerName}'s vault yet. Upload an insurance policy, land deed, or ID document on the left, and I can immediately extract policy numbers, contacts, and emergency claim steps for you.`,
      citedDocumentIds: [],
      modelUsed: "system",
    };
  }

  const available = await listAvailableModels();
  const activeModelId = params.modelId || available.defaultModelId;

  const vaultContext = documents.map((d) => ({
    id: d.id,
    fileName: d.fileName,
    category: d.category,
    extracted: d.extracted,
  }));

  const systemAndContextPrompt = `You are the Family Vault Emergency & Legacy Assistant for ${ownerName}'s vault.
Configured nominee(s): ${nomineeEmails.join(", ") || "None yet"}.
Vault documents JSON:
${JSON.stringify(vaultContext, null, 2)}

Answer the user's question clearly, calmly, and concisely using ONLY facts in the documents above. Cite document filenames. If a detail is missing from the stored files, state what is missing.`;

  // 1. Gemini provider
  if (activeModelId.startsWith("gemini:") && process.env.GEMINI_API_KEY) {
    const modelName = activeModelId.replace(/^gemini:/, "");
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelName
        )}:generateContent?key=${encodeURIComponent(
          process.env.GEMINI_API_KEY
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [{ text: `${systemAndContextPrompt}\n\nQuestion: ${question}` }],
              },
            ],
          }),
        }
      );

      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const answer = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (answer) {
          const cited = documents
            .filter((d) =>
              answer.toLowerCase().includes(d.fileName.toLowerCase())
            )
            .map((d) => d.id);
          return {
            content: answer,
            citedDocumentIds: cited.length > 0 ? cited : [documents[0].id],
            modelUsed: activeModelId,
          };
        }
      }
    } catch {
      // Fall through
    }
  }

  // 2. Local Ollama provider
  if (activeModelId.startsWith("ollama:")) {
    const ollamaModel = activeModelId.replace(/^ollama:/, "");
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 60000);
      const res = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          model: ollamaModel,
          think: false,
          stream: false,
          messages: [
            { role: "system", content: systemAndContextPrompt },
            { role: "user", content: question },
          ],
        }),
      });
      clearTimeout(timeout);
      if (res.ok) {
        const data = (await res.json()) as {
          message?: { content?: string };
        };
        const answer = data.message?.content
          ? stripThinkBlocks(data.message.content)
          : "";
        if (answer) {
          const cited = documents
            .filter((d) =>
              answer.toLowerCase().includes(d.fileName.toLowerCase())
            )
            .map((d) => d.id);
          return {
            content: answer,
            citedDocumentIds: cited.length > 0 ? cited : [documents[0].id],
            modelUsed: activeModelId,
          };
        }
      }
    } catch {
      // Fall through to deterministic fallback
    }
  }

  // 3. Deterministic grounded vault Q&A fallback
  const q = question.toLowerCase();
  const scored = documents.map((doc) => {
    const haystack = JSON.stringify(doc).toLowerCase();
    let score = 0;
    for (const token of q.split(/\W+/).filter((t) => t.length > 2)) {
      if (haystack.includes(token)) score += 2;
    }
    if (q.includes("insur") && doc.category === "insurance") score += 5;
    if (
      (q.includes("land") || q.includes("property") || q.includes("deed")) &&
      doc.category === "land"
    ) {
      score += 5;
    }
    if (q.includes("emergency") || q.includes("all") || q.includes("summary")) {
      score += 1;
    }
    return { doc, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const relevant = scored.filter((s) => s.score > 0).map((s) => s.doc);
  const targets = relevant.length > 0 ? relevant.slice(0, 4) : documents.slice(0, 4);

  const lines: string[] = [
    `Here is what I found in **${ownerName}'s Vault** (${documents.length} total document${
      documents.length === 1 ? "" : "s"
    }):`,
    "",
  ];

  for (const doc of targets) {
    const ex = doc.extracted;
    const details = [
      `Type: ${ex.documentType}`,
      ex.referenceNumber ? `Ref/Policy #: ${ex.referenceNumber}` : null,
      ex.providerOrAuthority ? `Provider: ${ex.providerOrAuthority}` : null,
      ex.coverageOrValue ? `Value/Coverage: ${ex.coverageOrValue}` : null,
      ex.helplineOrContact ? `Contact: ${ex.helplineOrContact}` : null,
      ex.extractedDob ? `DOB in doc: ${ex.extractedDob}` : null,
    ]
      .filter(Boolean)
      .join(" | ");

    lines.push(`• **${doc.fileName}** (${doc.category})`);
    if (details) lines.push(`  ${details}`);
    lines.push(`  Summary: ${ex.summary}`);
    if (ex.keyActionSteps.length > 0) {
      lines.push(`  Next step: ${ex.keyActionSteps[0]}`);
    }
  }

  if (q.includes("nominee") || q.includes("share")) {
    lines.push("");
    lines.push(
      `Configured nominee email(s): ${
        nomineeEmails.length > 0 ? nomineeEmails.join(", ") : "Not set yet"
      }.`
    );
  }

  return {
    content: lines.join("\n"),
    citedDocumentIds: targets.map((d) => d.id),
    modelUsed: "local:built-in",
  };
}
