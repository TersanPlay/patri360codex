import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { config } from "../config.js";
import { auditLog } from "./audit.js";
import { getSettingValue } from "./settings.js";

export type EmailProfile = "institutional" | "hotmail";

export type EmailInput = {
  tenantId?: string;
  userId?: string;
  profile?: EmailProfile;
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  entity?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
};

export type EmailResult = {
  sent: boolean;
  profile: EmailProfile;
  provider: "graph" | "smtp";
  status: "sent" | "skipped" | "failed";
  reason?: string;
};

export function hashResetToken(token: string) {
  return cryptoHash(token);
}

export function emailStatus() {
  const institutionalConfigured = Boolean(
    config.email.graph.tenantId && config.email.graph.clientId && config.email.graph.clientSecret && config.email.graph.from
  );
  const hotmailConfigured = Boolean(config.email.smtp.user && config.email.smtp.password);

  return {
    enabled: config.email.enabled,
    defaultProfile: normalizeProfile(config.email.defaultProfile),
    profiles: [
      {
        profile: "institutional" as const,
        provider: "graph" as const,
        configured: institutionalConfigured,
        from: maskEmail(config.email.graph.from),
        auth: "Microsoft Graph Mail.Send"
      },
      {
        profile: "hotmail" as const,
        provider: "smtp" as const,
        configured: hotmailConfigured,
        from: maskEmail(config.email.smtp.from ?? config.email.smtp.user),
        host: config.email.smtp.host ?? "smtp-mail.outlook.com",
        port: config.email.smtp.port,
        auth: "app password"
      }
    ]
  };
}

export async function sendEmail(input: EmailInput): Promise<EmailResult> {
  const profile = normalizeProfile(input.profile ?? config.email.defaultProfile);
  const provider = providerForProfile(profile);

  if (!config.email.enabled) {
    return auditAndReturn(input, { sent: false, profile, provider, status: "skipped", reason: "Email desativado." });
  }

  if (input.tenantId) {
    const tenantEmailEnabled = await getSettingValue(input.tenantId, "notificacoes", "email");
    if (tenantEmailEnabled !== "ativo") {
      return auditAndReturn(input, { sent: false, profile, provider, status: "skipped", reason: "Email inativo nas configuracoes." });
    }
  }

  try {
    if (profile === "institutional") {
      await sendWithGraph(input);
      return auditAndReturn(input, { sent: true, profile, provider, status: "sent" });
    }

    await sendWithSmtp(input);
    return auditAndReturn(input, { sent: true, profile, provider, status: "sent" });
  } catch (error) {
    return auditAndReturn(input, {
      sent: false,
      profile,
      provider,
      status: "failed",
      reason: sanitizeError(error)
    });
  }
}

async function sendWithGraph(input: EmailInput) {
  const { tenantId, clientId, clientSecret, from } = config.email.graph;
  if (!tenantId || !clientId || !clientSecret || !from) {
    throw new Error("Perfil Graph institucional incompleto.");
  }

  const tokenResponse = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "client_credentials",
      scope: "https://graph.microsoft.com/.default"
    })
  });

  if (!tokenResponse.ok) {
    throw new Error(`Falha ao autenticar Microsoft Graph (${tokenResponse.status}).`);
  }

  const tokenPayload = (await tokenResponse.json()) as { access_token?: string };
  if (!tokenPayload.access_token) throw new Error("Microsoft Graph nao retornou access token.");

  const recipients = normalizeRecipients(input.to).map((address) => ({ emailAddress: { address } }));
  const sendResponse = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(from)}/sendMail`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${tokenPayload.access_token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      message: {
        subject: input.subject,
        body: {
          contentType: input.html ? "HTML" : "Text",
          content: input.html ?? input.text
        },
        toRecipients: recipients,
        replyTo: input.replyTo ? [{ emailAddress: { address: input.replyTo } }] : undefined
      },
      saveToSentItems: false
    })
  });

  if (!sendResponse.ok) {
    throw new Error(`Falha ao enviar via Microsoft Graph (${sendResponse.status}).`);
  }
}

async function sendWithSmtp(input: EmailInput) {
  const user = config.email.smtp.user;
  const from = config.email.smtp.from ?? user;
  if (!user || !from) throw new Error("Perfil SMTP incompleto.");

  if (config.email.smtp.authMode !== "password") {
    throw new Error("Perfil Hotmail deve usar EMAIL_SMTP_AUTH_MODE=password com app password.");
  }

  if (!config.email.smtp.password) throw new Error("App password SMTP nao configurada.");

  const transporter = nodemailer.createTransport({
    host: config.email.smtp.host ?? "smtp-mail.outlook.com",
    port: config.email.smtp.port,
    secure: false,
    requireTLS: true,
    auth: { user, pass: config.email.smtp.password }
  });

  await transporter.sendMail({
    from: formatAddress(config.email.fromName, from),
    to: normalizeRecipients(input.to).join(", "),
    replyTo: input.replyTo,
    subject: input.subject,
    text: input.text,
    html: input.html
  });
}

async function auditAndReturn(input: EmailInput, result: EmailResult) {
  if (input.tenantId) {
    await auditLog({
      tenantId: input.tenantId,
      userId: input.userId,
      action:
        result.status === "sent" ? "EMAIL_SEND_SUCCESS" : result.status === "failed" ? "EMAIL_SEND_FAILURE" : "EMAIL_SKIPPED",
      entity: input.entity ?? "Email",
      entityId: input.entityId,
      metadata: {
        profile: result.profile,
        provider: result.provider,
        to: normalizeRecipients(input.to).map(maskEmail),
        subject: input.subject,
        reason: result.reason,
        ...input.metadata
      }
    });
  }
  return result;
}

function normalizeProfile(value: string): EmailProfile {
  if (value === "hotmail" || value === "institutional") return value;
  return "institutional";
}

function providerForProfile(profile: EmailProfile): EmailResult["provider"] {
  if (profile === "institutional") return "graph";
  return "smtp";
}

function normalizeRecipients(value: string | string[]) {
  return (Array.isArray(value) ? value : [value]).map((item) => item.trim().toLowerCase()).filter(Boolean);
}

function formatAddress(name: string, email: string) {
  return `"${name.replace(/"/g, "")}" <${email}>`;
}

function maskEmail(value?: string) {
  if (!value) return null;
  const [name, domain] = value.split("@");
  if (!domain) return "***";
  return `${name.slice(0, 2)}***@${domain}`;
}

function sanitizeError(error: unknown) {
  const message = error instanceof Error ? error.message : "Falha desconhecida.";
  return message.replace(/(password|secret|token|authorization)=?[^,\s]*/gi, "$1=[redacted]").slice(0, 180);
}

function cryptoHash(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
