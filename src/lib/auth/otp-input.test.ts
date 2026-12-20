import { describe, expect, it } from 'vitest';
import { applyOtpInput, DEFAULT_OTP_LENGTH, isOtpComplete } from './otp-input';

const empty = () => Array<string>(DEFAULT_OTP_LENGTH).fill('');

describe('applyOtpInput', () => {
  it('advances focus after a single digit and preserves leading zeroes', () => {
    const result = applyOtpInput(empty(), 0, '0');
    expect(result.otp).toEqual(['0', '', '', '', '', '', '', '']);
    expect(result.focusIndex).toBe(1);
  });

  it('shrinks a previous eight-digit attempt to the pasted six-digit code', () => {
    const result = applyOtpInput('87654321'.split(''), 0, '012345');
    expect(result.otp).toEqual('012345'.split(''));
    expect(result.focusIndex).toBe(5);
    expect(isOtpComplete(result.otp)).toBe(true);
  });

  it('replaces the full code pasted into a later slot and grows back to eight', () => {
    const result = applyOtpInput('654321'.split(''), 4, '0123 4567');
    expect(result.otp).toEqual('01234567'.split(''));
    expect(result.focusIndex).toBe(7);
  });

  it('caps overflow and never keeps stale trailing digits', () => {
    const result = applyOtpInput(empty(), 7, '123456789012');
    expect(result.otp).toEqual('12345678'.split(''));
    expect(result.focusIndex).toBe(7);
  });

  it('distributes a partial paste and clamps focus at the final slot', () => {
    const result = applyOtpInput(empty(), 6, '123');
    expect(result.otp.slice(6)).toEqual(['1', '2']);
    expect(result.otp).toHaveLength(8);
    expect(result.focusIndex).toBe(7);
  });

  it('clears only the edited slot for empty or nondigit input', () => {
    expect(applyOtpInput('123456'.split(''), 2, 'abc')).toEqual({
      otp: ['1', '2', '', '4', '5', '6'],
      focusIndex: 2,
    });
  });
});

describe('isOtpComplete', () => {
  it('accepts complete six- and eight-digit codes', () => {
    expect(isOtpComplete('012345'.split(''))).toBe(true);
    expect(isOtpComplete('01234567'.split(''))).toBe(true);
  });

  it('rejects gaps, invalid characters and unsupported lengths', () => {
    expect(isOtpComplete(empty())).toBe(false);
    expect(isOtpComplete(['1', '2', '', '4', '5', '6'])).toBe(false);
    expect(isOtpComplete(['12', '2', '3', '4', '5', '6'])).toBe(false);
    expect(isOtpComplete('12345x'.split(''))).toBe(false);
    expect(isOtpComplete('12345'.split(''))).toBe(false);
    expect(isOtpComplete('123456789'.split(''))).toBe(false);
  });
});
