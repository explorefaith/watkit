export const DEFAULT_OTP_LENGTH = 8;
const MIN_OTP_LENGTH = 6;

/** Keeps pasted codes, rendered slots and the next focus target in sync. */
export function applyOtpInput(otp: string[], index: number, raw: string) {
  const digits = raw.replace(/\D/g, '').slice(0, DEFAULT_OTP_LENGTH);
  const count = Math.max(
    MIN_OTP_LENGTH,
    Math.min(DEFAULT_OTP_LENGTH, otp.length)
  );
  const next = Array.from({ length: count }, (_, i) => otp[i] ?? '');
  const start = Math.max(0, Math.min(count - 1, index));

  if (!digits) {
    next[start] = '';
    return { otp: next, focusIndex: start };
  }

  // A full code replaces the previous attempt, even in a later slot.
  if (digits.length >= MIN_OTP_LENGTH) {
    return { otp: digits.split(''), focusIndex: digits.length - 1 };
  }

  const length = Math.min(
    DEFAULT_OTP_LENGTH,
    Math.max(count, start + digits.length)
  );
  while (next.length < length) next.push('');
  for (let i = 0; i < digits.length && start + i < length; i += 1) {
    next[start + i] = digits[i];
  }
  return { otp: next, focusIndex: Math.min(start + digits.length, length - 1) };
}

export function isOtpComplete(otp: string[]) {
  return (
    otp.length >= MIN_OTP_LENGTH &&
    otp.length <= DEFAULT_OTP_LENGTH &&
    otp.every((digit) => /^\d$/.test(digit))
  );
}
