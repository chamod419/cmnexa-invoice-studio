import "server-only";

import nodemailer, { type Transporter } from "nodemailer";

let transport: Transporter | undefined;

function requiredMailSetting(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Set ${name} in .env.local.`);
  return value;
}

function mailTransport() {
  if (transport) return transport;

  const port = Number(requiredMailSetting("SMTP_PORT"));

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Set SMTP_PORT to the port from your email provider.");
  }

  transport = nodemailer.createTransport({
    host: requiredMailSetting("SMTP_HOST"),
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: {
      user: requiredMailSetting("SMTP_USER"),
      pass: requiredMailSetting("SMTP_PASSWORD"),
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });

  return transport;
}

export async function sendAuthEmail(
  type: "verify" | "reset",
  email: string,
  url: string,
) {
  const action = type === "verify" ? "Verify your email" : "Reset your password";

  try {
    await mailTransport().sendMail({
      from: requiredMailSetting("SMTP_FROM"),
      to: { address: email },
      subject: `${action} | CMNexa Invoice Studio`,
      text: `${action} for CMNexa Invoice Studio:\n\n${url}\n\nIf you did not request this, you can ignore this email.`,
    });
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? String(error.code)
        : "CONFIG_OR_SMTP_ERROR";

    console.error("Could not send Studio account email.", { type, code });
  }
}