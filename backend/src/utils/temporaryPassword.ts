import crypto from "node:crypto";

const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghijkmnopqrstuvwxyz";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%&*";
const ALL = UPPER + LOWER + DIGITS + SYMBOLS;

function pick(characters: string): string {
  return characters[crypto.randomInt(0, characters.length)];
}

/**
 * Generates a random initial credential using the cryptographic RNG.
 * It is never derived from names, emails, IDs or dates, and contains at least
 * one uppercase letter, lowercase letter, digit and symbol.
 */
export function generateTemporaryPassword(length = 16): string {
  if (length < 8) {
    throw new Error("Temporary password length must be at least 8");
  }

  const required = [pick(UPPER), pick(LOWER), pick(DIGITS), pick(SYMBOLS)];
  const rest = Array.from({ length: length - required.length }, () => pick(ALL));
  const characters = [...required, ...rest];

  // Fisher-Yates shuffle with a cryptographic source.
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swapWith = crypto.randomInt(0, index + 1);
    [characters[index], characters[swapWith]] = [characters[swapWith], characters[index]];
  }

  return characters.join("");
}
