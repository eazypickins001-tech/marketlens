/**
 * Bank transfer details. The rail that works before any processor account is
 * approved: the customer pays, the operator marks the request paid in admin.
 */

export interface BankDetails {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch: string;
  swift: string;
}

export function bankDetails(): BankDetails {
  return {
    bankName: process.env.BANK_NAME?.trim() ?? '',
    accountName: process.env.BANK_ACCOUNT_NAME?.trim() ?? '',
    accountNumber: process.env.BANK_ACCOUNT_NUMBER?.trim() ?? '',
    branch: process.env.BANK_BRANCH?.trim() ?? '',
    swift: process.env.BANK_SWIFT?.trim() ?? '',
  };
}

export function bankConfigured(): boolean {
  const details = bankDetails();
  return Boolean(details.bankName && details.accountName && details.accountNumber);
}
