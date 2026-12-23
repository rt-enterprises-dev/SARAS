// Shared by the commands in this folder: reads the .env file and connects to the database safely.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const say = (s = "") => console.log(s);
export const stop = (s) => {
  console.error(`\n${s}\n`);
  process.exit(1);
};

export function readEnv() {
  const file = path.join(root, ".env");
  for (const line of fs.existsSync(file) ? fs.readFileSync(file, "utf8").split(/\r?\n/) : []) {
    const m = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
  }
}

/** The connection details from .env. Outside this computer, the server's certificate is always checked. */
export function databaseSettings() {
  readEnv();
  const url = process.env.DATABASE_URL;
  if (!url || url.includes("[YOUR-PASSWORD]")) stop("DATABASE_URL is missing. Copy .env.example to .env and paste your Supabase connection string.");
  let address;
  try {
    address = new URL(url);
  } catch {
    stop("DATABASE_URL in .env could not be read. If your password has symbols such as @ # / : ? then reset it in Supabase to one with only letters and numbers.");
  }
  address.searchParams.delete("sslmode");
  const connectionString = address.toString();
  if (["localhost", "127.0.0.1", "[::1]"].includes(address.hostname)) return { connectionString };
  const file = path.join(root, "certs", "supabase-ca.crt");
  if (!fs.existsSync(file)) stop("To connect safely, download the certificate from Supabase:\n  Project Settings, Database, SSL Configuration, Download certificate\nand save it in this project as certs/supabase-ca.crt");
  return { connectionString, ssl: { ca: fs.readFileSync(file, "utf8"), rejectUnauthorized: true } };
}

/** SITE_ORIGIN from wrangler.jsonc, so the address has to be written in one place only. */
export function siteOrigin() {
  const text = fs.readFileSync(path.join(root, "wrangler.jsonc"), "utf8");
  const value = /"SITE_ORIGIN"\s*:\s*"([^"]*)"/.exec(text)?.[1] ?? "";
  return /^https?:\/\/[^/\s]+$/.test(value) && !value.includes("YOUR-SITE-ADDRESS") ? value : null;
}
