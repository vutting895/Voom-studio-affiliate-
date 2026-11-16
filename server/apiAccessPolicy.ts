const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isPublicApiRoute(method: string, path: string): boolean {
  return (
    method.toUpperCase() === "GET" && path === "/health/persistence"
  );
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


export type OwnerAccessDecision = "public" | "owner_not_configured" | "owner" | "forbidden";

/**
 * Resolve the single-owner API policy without granting development-mode bypasses.
 * Authentication must be verified separately before passing a userId.
 */
export function getOwnerAccessDecision(
  method: string,
  path: string,
  userId: string | undefined,
  ownerId: string | undefined
): OwnerAccessDecision {
  if (isPublicApiRoute(method, path)) return "public";
  if (!ownerId || !UUID_PATTERN.test(ownerId)) return "owner_not_configured";
  if (!userId) return "forbidden";
  return isConfiguredWorkspaceOwner(userId, ownerId) ? "owner" : "forbidden";
}


export function getRuntimeGitSyncDisabledResponse() {
  return {
    status: 410 as const,
    body: {
      ok: false as const,
      error: "Runtime Git mutation is disabled. Use a reviewed GitHub branch and pull request.",
      code: "RUNTIME_GIT_MUTATION_DISABLED" as const,
    },
  };
}
