import { BadRequestException } from "@nestjs/common";
import { hash, verify } from "@node-rs/argon2";
import type { Options } from "@node-rs/argon2";

const commonPasswords = new Set([
  "password1234",
  "password12345",
  "qwerty123456",
  "qwertyuiop123",
  "123456789012",
  "12345678901234",
  "iloveyou1234",
  "letmein12345",
  "contraseña123",
  "senha1234567",
  "administrator",
  "changeme1234",
  "correct horse battery staple",
]);
// The native module's ambient const enum cannot be imported with isolatedModules.
const options = { algorithm: 2, memoryCost: 19_456, timeCost: 2, parallelism: 1 } satisfies Options;

export function validatePassword(password: string, confirmation: string, email: string) {
  const normalized = password.normalize("NFKC").trim().toLowerCase();
  if (password !== confirmation) throw new BadRequestException("PASSWORD_MISMATCH");
  if (
    normalized.length < 12 ||
    normalized === email ||
    commonPasswords.has(normalized) ||
    /^(.)\1+$/u.test(normalized)
  ) {
    throw new BadRequestException("PASSWORD_WEAK");
  }
}

export function hashPassword(password: string) {
  return hash(password, options);
}

export function verifyPassword(digest: string, password: string) {
  return verify(digest, password);
}
