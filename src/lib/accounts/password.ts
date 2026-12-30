import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(
      password,
      salt,
      KEY_LENGTH,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P },
      (error, key) => {
        if (error) reject(error);
        else resolve(key);
      },
    );
  });
}

function decodeBase64(value: string): Buffer | null {
  if (!BASE64_PATTERN.test(value)) return null;
  const buffer = Buffer.from(value, "base64");
  return buffer.length > 0 ? buffer : null;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const key = await deriveKey(password, salt);
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (typeof storedHash !== "string" || typeof password !== "string") return false;

  const parts = storedHash.split("$");
  if (parts.length !== 6) return false;
  const [algorithm, n, r, p, saltEncoded, keyEncoded] = parts;
  if (algorithm !== "scrypt") return false;
  if (Number(n) !== SCRYPT_N || Number(r) !== SCRYPT_R || Number(p) !== SCRYPT_P) return false;

  const salt = decodeBase64(saltEncoded);
  const expected = decodeBase64(keyEncoded);
  if (!salt || !expected) return false;
  if (salt.length !== SALT_LENGTH || expected.length !== KEY_LENGTH) return false;

  try {
    const actual = await deriveKey(password, salt);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
