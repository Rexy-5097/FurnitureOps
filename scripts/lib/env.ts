import { randomBytes } from 'crypto';

/**
 * Read a required environment variable, or exit with a clear message.
 * Credentials must never be hard-coded in scripts: this repo is public.
 */
export function requireEnv(name: string, hint?: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`❌ Missing required environment variable ${name}.`);
    if (hint) console.error(`   ${hint}`);
    console.error('   Set it in .env.local (git-ignored) or in your shell. See .env.example.');
    process.exit(1);
  }
  return value;
}

/** A random password for throwaway test users (never reused, never committed). */
export function randomPassword(bytes = 24): string {
  return randomBytes(bytes).toString('base64url');
}
