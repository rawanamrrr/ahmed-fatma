// Shared Gmail setup, used by the server and by the `npm run test-email` script.
// Needs in .env.local: SMTP_USER, SMTP_PASS (Gmail App Password), CONTACT_EMAIL
import dns from "node:dns/promises";
import nodemailer from "nodemailer";

export const { SMTP_USER, SMTP_PASS, CONTACT_EMAIL, NEXT_PUBLIC_SITE_URL } = process.env;

export const missingEnv = ["SMTP_USER", "SMTP_PASS", "CONTACT_EMAIL"].filter((key) => !process.env[key]);

const insecure = process.env.SMTP_INSECURE === "true";
if (insecure) {
  console.warn("SMTP_INSECURE=true - certificate verification is DISABLED. For local debugging only.");
}

const GMAIL_HOST = "smtp.gmail.com";
const SMTP_PORT = Number(process.env.SMTP_PORT || 587);

const getTransport = async () => {
  const { address } = await dns.lookup(GMAIL_HOST, { family: 4 });
  return nodemailer.createTransport({
    host: address,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    requireTLS: SMTP_PORT !== 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    tls: { servername: GMAIL_HOST, ...(insecure ? { rejectUnauthorized: false } : {}) },
  });
};

export const transporter = {
  verify: async () => (await getTransport()).verify(),
  sendMail: async (message) => (await getTransport()).sendMail(message),
};

export const explainMailError = (error) => {
  const text = `${error.code || ""} ${error.message || ""}`;
  if (/certificate|CERT_|self.signed/i.test(text)) {
    return "TLS certificate problem: something on this computer/network (antivirus 'Mail Shield' or a proxy) is intercepting the connection to Gmail.";
  }
  if (/EAUTH|Invalid login|Username and Password not accepted|535/i.test(text)) {
    return "Gmail rejected the login. SMTP_PASS must be a Gmail App Password (16 letters, needs 2-Step Verification on), not your normal password.";
  }
  if (/ETIMEDOUT|ECONNREFUSED|ECONNRESET|ENETUNREACH|EHOSTUNREACH|ESOCKET|Connection closed/i.test(text)) {
    return "Could not keep a connection to smtp.gmail.com open. Check firewall/antivirus or outgoing SMTP port policy.";
  }
  return "Unknown mail error - see the message above.";
};
