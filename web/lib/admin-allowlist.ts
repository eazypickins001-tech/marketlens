/**
 * Admin allowlist.
 *
 * Pure so it can be unit-tested without Next. The rule: an empty allowlist means
 * nobody is an admin, the same way an empty customer allowlist locks everyone out.
 */

export function parseAdminEmails(value: string | undefined | null): string[] {
  return (value ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string, value: string | undefined | null): boolean {
  const list = parseAdminEmails(value);
  if (list.length === 0) return false;
  return list.includes(email.trim().toLowerCase());
}
