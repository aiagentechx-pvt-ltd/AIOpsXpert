import { describe, it, expect } from 'vitest';
import { redact, restore } from './pii-redaction';

describe('redact()', () => {
  it('redacts an Indian mobile number with +91 prefix', () => {
    const r = redact('Call Ramesh at +91 98765 43210 about the WO');
    expect(r.redacted).not.toContain('98765');
    expect(r.counts.PHONE).toBe(1);
  });

  it('redacts an Indian mobile without country code', () => {
    const r = redact('contact 9876543210 for details');
    expect(r.redacted).toMatch(/\[REDACTED_PHONE_\d+\]/);
    expect(r.counts.PHONE).toBe(1);
  });

  it('redacts an email address case-insensitively', () => {
    const r = redact('reach out to Foo.Bar@example.com please');
    expect(r.redacted).not.toContain('Foo.Bar');
    expect(r.counts.EMAIL).toBe(1);
  });

  it('redacts a PAN', () => {
    const r = redact('PAN: ABCDE1234F here');
    expect(r.redacted).not.toContain('ABCDE1234F');
    expect(r.counts.PAN).toBe(1);
  });

  it('redacts a GSTIN', () => {
    const r = redact('GSTIN 27AAEPM1234C1Z5 belongs to vendor');
    expect(r.redacted).not.toContain('27AAEPM1234C1Z5');
    expect(r.counts.GSTIN).toBe(1);
  });

  it('redacts a 12-digit Aadhaar-shaped number', () => {
    const r = redact('Aadhaar 2345 6789 0123 of employee');
    expect(r.redacted).not.toContain('2345 6789 0123');
    expect(r.counts.AADHAAR).toBe(1);
  });

  it('does not redact Aadhaar starting with 0 (reserved)', () => {
    const r = redact('reference 0234 5678 9012 is not Aadhaar');
    // Should NOT count as Aadhaar
    expect(r.counts.AADHAAR ?? 0).toBe(0);
  });

  it('redacts a Luhn-valid credit card', () => {
    // Test card from Visa: 4111 1111 1111 1111 (Luhn-valid)
    const r = redact('card 4111 1111 1111 1111');
    expect(r.redacted).not.toContain('4111 1111 1111 1111');
    expect(r.counts.CARD).toBe(1);
  });

  it('does not redact 16-digit non-Luhn sequences', () => {
    const r = redact('id 1234567890123456 not a card');
    expect(r.counts.CARD ?? 0).toBe(0);
  });

  it('redacts an OpenAI-shaped secret', () => {
    const r = redact('paste sk_test_abcdefghijklmnopqrstuvwxyz1234');
    expect(r.redacted).not.toContain('sk_test_abcdefghijklmnopqrstuvwxyz1234');
    expect(r.counts.SECRET).toBe(1);
  });

  it('produces stable tokens for repeated occurrences', () => {
    const r = redact('+91 98765 43210 and again +91 98765 43210');
    const tokens = [...r.tokens.keys()];
    // Same phone appearing twice should share one token
    expect(tokens).toHaveLength(1);
  });

  it('counts each distinct value separately', () => {
    const r = redact('first 9876543210 then 9123456789');
    expect(r.counts.PHONE).toBe(2);
    expect(r.tokens.size).toBe(2);
  });

  it('redacts multiple categories in one pass', () => {
    const r = redact('Ramesh at ramesh@example.com phone 9876543210 PAN ABCDE1234F');
    expect(r.counts.EMAIL).toBe(1);
    expect(r.counts.PHONE).toBe(1);
    expect(r.counts.PAN).toBe(1);
  });
});

describe('restore()', () => {
  it('inverts redaction when the LLM echoes tokens', () => {
    const original = 'phone 9876543210';
    const r = redact(original);
    // Pretend the LLM's response includes the same token
    const llmResponse = `confirmed ${[...r.tokens.keys()][0]}`;
    const restored = restore(llmResponse, r.tokens);
    expect(restored).toContain('9876543210');
  });
});
