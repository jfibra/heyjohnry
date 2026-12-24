/**
 * Detects credentials, API keys, private keys, tokens, passwords and JWTs
 * in Group C text utility inputs/outputs so we never email sensitive secrets.
 */

export interface SecretScanResult {
  hasSecret: boolean;
  reasons: string[];
}

const RULES: { label: string; pattern: RegExp }[] = [
  {
    label: "JWT token",
    pattern: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/,
  },
  {
    label: "private key block",
    pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----/i,
  },
  {
    label: "AWS access key",
    pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/,
  },
  {
    label: "Stripe or OpenAI secret key",
    pattern: /\b(?:sk_live_|sk_test_|rk_live_|sk-proj-|sk-[A-Za-z0-9]{20,})[A-Za-z0-9_-]*/,
  },
  {
    label: "GitHub personal access token",
    pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
  },
  {
    label: "Google API key",
    pattern: /\bAIza[0-9A-Za-z_-]{35}\b/,
  },
  {
    label: "Slack token",
    pattern: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/,
  },
  {
    label: "Supabase / webhook / SendGrid secret",
    pattern: /\b(?:sb_secret_|whsec_|mdk_live_|SG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,})/,
  },
  {
    label: "Authorization header token",
    pattern: /\bauthorization\s*[:=]\s*["']?(?:bearer|basic)\s+[A-Za-z0-9._~+/=-]{8,}/i,
  },
  {
    label: "database or service connection string with password",
    pattern: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|rediss|amqp|amqps|smtp|smtps):\/\/[^:\s/@]+:[^@\s]+@[^\s]+/i,
  },
  {
    label: "password, secret, or API key field",
    pattern:
      /(?:["']?(?:password|passwd|pwd|secret|api_?key|access_?token|refresh_?token|private_?key|client_?secret|auth_?token|smtp_?pass(?:word)?|db_?pass(?:word)?)["']?)\s*[:=]\s*["']?([^\s"',;}{]{6,})["']?/i,
  },
];

export function detectSecretsInText(...texts: (string | null | undefined)[]): SecretScanResult {
  const combined = texts.filter((t): t is string => Boolean(t)).join("\n");
  if (!combined) return { hasSecret: false, reasons: [] };

  const reasons: string[] = [];
  for (const rule of RULES) {
    if (rule.pattern.test(combined)) {
      reasons.push(rule.label);
    }
  }
  return { hasSecret: reasons.length > 0, reasons };
}
