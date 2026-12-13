const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isPublicApiRoute(method: string, path: string): boolean {
  return (
    method.toUpperCase() === "GET" && path === "/health/persistence"
  );
}

/**
 * Synthetic identity is permitted only in explicitly named non-production
 * environments. Unknown, missing, staging, and production values fail closed.
 */
export function isSyntheticAuthAllowed(nodeEnv: string | undefined): boolean {
  return nodeEnv === "development" || nodeEnv === "test";
}

export function isConfiguredWorkspaceOwner(userId: string | undefined, ownerId: string | undefined): boolean {
  return Boolean(
    userId &&
    ownerId &&
    UUID_PATTERN.test(ownerId) &&
    UUID_PATTERN.test(userId) &&
    userId.toLowerCase() === ownerId.toLowerCase()
  );
}
