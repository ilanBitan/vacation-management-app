import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const keyLength = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = (await scrypt(password, salt, keyLength)) as Buffer;
  return `${salt}:${derivedKey.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const separator = storedHash.indexOf(":");
  if (separator < 1) {
    return false;
  }

  const salt = storedHash.slice(0, separator);
  const expectedHex = storedHash.slice(separator + 1);
  const expected = Buffer.from(expectedHex, "hex");
  if (expected.length !== keyLength) {
    return false;
  }

  const actual = (await scrypt(password, salt, keyLength)) as Buffer;
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
