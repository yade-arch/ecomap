/** "abcdef@gmail.com" -> "abc*****@gmail.com": first 3 characters and the domain stay readable.
 *  The number of stars is fixed so it does not give away the length; a short name keeps at least one hidden. */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return '—';
  const at = email.lastIndexOf('@');
  const name = at < 0 ? email : email.slice(0, at);
  const domain = at < 0 ? '' : email.slice(at);
  const shown = name.slice(0, Math.max(0, Math.min(3, name.length - 1)));
  return `${shown}*****${domain}`;
}
