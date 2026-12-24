const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/[^\d+]/g, "");
  return digits.length >= 7 && digits.length <= 16;
}

export function validateProfileSetupInput(input: {
  name: string;
  phone: string;
  primaryEmail: string;
  nomineeEmail: string;
  dob?: string;
}): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (!input.name.trim() || input.name.trim().length < 2) {
    errors.name = "Please enter your full name.";
  }
  if (!isValidPhone(input.phone)) {
    errors.phone = "Please enter a valid mobile number.";
  }
  if (!isValidEmail(input.nomineeEmail)) {
    errors.nomineeEmail = "Please enter a valid nominee email address.";
  } else if (
    normalizeEmail(input.nomineeEmail) === normalizeEmail(input.primaryEmail)
  ) {
    errors.nomineeEmail =
      "Nominee email must be different from your primary email.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function buildAiVoiceBriefScript(params: {
  ownerName: string;
  nomineeName?: string;
  documentCount: number;
  categories: string[];
}): string {
  const greeting = params.nomineeName
    ? `Hello ${params.nomineeName}`
    : "Hello";
  const categoryList =
    params.categories.length > 0
      ? params.categories.join(", ")
      : "important family records";

  return `${greeting}. This is an automated family vault notification. ${params.ownerName} has created a secure Family Vault and listed you as their trusted nominee. There are currently ${params.documentCount} important document(s) stored (${categoryList}) so you can access policy numbers, land records, and emergency contacts whenever needed.`;
}
