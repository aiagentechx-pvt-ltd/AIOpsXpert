import { canConfirmBankAccount, nextPayoutStatus, toPaise, VendorBankAccountStatus, VendorPayoutStatus } from './vendor-payout';

const { Requested, Processing, Processed, Failed, Rejected, Reversed } = VendorPayoutStatus;

/** What each of the provider's words means here. */
const REPORTS = [
  { reported: 'queued', meaning: Processing },
  { reported: 'pending', meaning: Processing },
  { reported: 'scheduled', meaning: Processing },
  { reported: 'processing', meaning: Processing },
  { reported: 'processed', meaning: Processed },
  { reported: 'failed', meaning: Failed },
  { reported: 'rejected', meaning: Rejected },
  { reported: 'cancelled', meaning: Rejected },
  { reported: 'reversed', meaning: Reversed },
];

/** The statuses each stored status may change to. Every other report changes nothing. */
const ALLOWED_CHANGES = [
  { current: Requested, allowed: [Processing, Processed, Failed, Rejected, Reversed] },
  { current: Processing, allowed: [Processed, Failed, Rejected, Reversed] },
  { current: Processed, allowed: [Reversed] },
  { current: Failed, allowed: [Processed, Reversed] },
  { current: Rejected, allowed: [Processed, Reversed] },
  { current: Reversed, allowed: [] },
];

const everyReport = ALLOWED_CHANGES.flatMap(({ current, allowed }) =>
  REPORTS.map(({ reported, meaning }) => ({
    current,
    reported,
    expected: allowed.includes(meaning) ? meaning : null,
  })),
);

describe('nextPayoutStatus', () => {
  it.each(everyReport)(
    '#282 TC1 a reported status changes the payout only where the rules allow it: $current to $reported',
    ({ current, reported, expected }) => {
      expect(nextPayoutStatus(current, reported)).toBe(expected);
    },
  );

  it.each(Object.values(VendorPayoutStatus).map((status) => ({ status })))(
    '#282 TC2 a repeated report changes nothing: $status',
    ({ status }) => {
      expect(nextPayoutStatus(status, status)).toBeNull();
    },
  );

  it.each(['on_hold', '', 'constructor'])('#282 a word the provider does not document changes nothing: "%s"', (word) => {
    expect(nextPayoutStatus(Requested, word)).toBeNull();
  });
});

describe('toPaise', () => {
  it.each([
    { amount: 1, paise: 100 },
    { amount: 1.15, paise: 115 },
    { amount: 4.35, paise: 435 },
    { amount: 1234567.89, paise: 123456789 },
    // The largest amount an invoice column can hold.
    { amount: 999999999999.99, paise: 99999999999999 },
  ])('#282 TC3 rupees become whole paise: $amount', ({ amount, paise }) => {
    expect(toPaise(amount)).toBe(paise);
  });

  it.each([0.99, 0.29, 0, -5, 1.005, 10.999, NaN, Infinity].map((amount) => ({ amount })))(
    '#282 TC4 an amount below one rupee or with more than two decimals is refused: $amount',
    ({ amount }) => {
      expect(() => toPaise(amount)).toThrow(
        expect.objectContaining({ name: 'ValidationError', message: expect.stringContaining(String(amount)) }),
      );
    },
  );
});

describe('canConfirmBankAccount', () => {
  const { Pending, Active, Rejected: RejectedAccount, Replaced } = VendorBankAccountStatus;

  it.each([
    { status: Pending, userId: 'second-admin', expected: true },
    { status: Pending, userId: 'first-admin', expected: false },
    { status: Pending, userId: undefined, expected: false },
    { status: Active, userId: 'second-admin', expected: false },
    { status: RejectedAccount, userId: 'second-admin', expected: false },
    { status: Replaced, userId: 'second-admin', expected: false },
  ])('#288 $userId can confirm a $status account of first-admin: $expected', ({ status, userId, expected }) => {
    expect(canConfirmBankAccount({ status, enteredBy: 'first-admin' }, userId)).toBe(expected);
  });
});
