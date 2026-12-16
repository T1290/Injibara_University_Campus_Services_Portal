import crypto from "node:crypto";

export function generateResetCode(length: number): string {
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += crypto.randomInt(0, 10).toString();
  }
  return code;
}

export function resetCodeExpiry(ttlMinutes: number): Date {
  return new Date(Date.now() + ttlMinutes * 60_000);
}
