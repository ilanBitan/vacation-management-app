const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// PostgreSQL fails on a malformed uuid, so ids are checked before any query.
export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}
