// Structured logger. Redacts fields likely to contain personal data; never log request bodies wholesale.
const REDACT = /phone|mobile|name|attendant|patient|email|notes|token|authorization|password|secret/i;
function scrub(v: unknown, depth = 0): unknown {
  if (depth > 4 || v == null) return v;
  if (Array.isArray(v)) return v.slice(0, 20).map((x) => scrub(x, depth + 1));
  if (typeof v === 'object') return Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, REDACT.test(k) ? '[redacted]' : scrub(x, depth + 1)]));
  return v;
}
export const log = {
  info: (msg: string, f: Record<string, unknown> = {}) => console.log(JSON.stringify({ level: 'info', msg, ...(scrub(f) as object) })),
  warn: (msg: string, f: Record<string, unknown> = {}) => console.warn(JSON.stringify({ level: 'warn', msg, ...(scrub(f) as object) })),
  error: (msg: string, f: Record<string, unknown> = {}) => console.error(JSON.stringify({ level: 'error', msg, ...(scrub(f) as object) })),
};
export { scrub };
