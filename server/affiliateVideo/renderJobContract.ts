export interface RenderVideoJobInput {
  schema_version: 1;
  profile: "vertical_9_16" | "landscape_16_9" | "square_1_1";
  project_id?: string;
  scenes: Array<{ asset_id: string; duration_ms: number }>;
  voiceover_asset_id?: string;
  auto_post: false;
}

/**
 * Accept only owner-scoped media asset identifiers, never client filesystem
 * paths or public URLs. The worker must resolve each asset ID by owner_id.
 */
export function normalizeRenderVideoJobInput(value: unknown): RenderVideoJobInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("input_payload must be an object");
  }
  const input = value as Record<string, unknown>;
  const profiles = ["vertical_9_16", "landscape_16_9", "square_1_1"] as const;
  if (!profiles.includes(input.profile as (typeof profiles)[number])) {
    throw new Error("Unsupported video profile");
  }
  if (input.auto_post === true || input.auto_publish_immediately === true) {
    throw new Error("Automatic publishing is disabled");
  }
  if (!Array.isArray(input.scenes) || input.scenes.length < 1 || input.scenes.length > 12) {
    throw new Error("scenes must contain between 1 and 12 items");
  }

  let totalDurationMs = 0;
  const scenes = input.scenes.map((scene, index) => {
    if (!scene || typeof scene !== "object" || Array.isArray(scene)) {
      throw new Error(`Scene ${index + 1} must be an object`);
    }
    const item = scene as Record<string, unknown>;
    if (typeof item.asset_id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(item.asset_id)) {
      throw new Error(`Scene ${index + 1} requires a valid asset_id`);
    }
    if (!Number.isInteger(item.duration_ms) || Number(item.duration_ms) < 1_000 || Number(item.duration_ms) > 15_000) {
      throw new Error(`Scene ${index + 1} duration_ms must be between 1000 and 15000`);
    }
    totalDurationMs += Number(item.duration_ms);
    if (totalDurationMs > 60_000) {
      throw new Error("Total render duration cannot exceed 60000 milliseconds");
    }
    return { asset_id: item.asset_id, duration_ms: Number(item.duration_ms) };
  });

  const projectId = input.project_id;
  if (projectId !== undefined && (typeof projectId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(projectId))) {
    throw new Error("project_id must be a valid identifier");
  }
  const voiceoverAssetId = input.voiceover_asset_id;
  if (voiceoverAssetId !== undefined && (typeof voiceoverAssetId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(voiceoverAssetId))) {
    throw new Error("voiceover_asset_id must be a valid asset identifier");
  }

  return {
    schema_version: 1,
    profile: input.profile as RenderVideoJobInput["profile"],
    ...(typeof projectId === "string" ? { project_id: projectId } : {}),
    scenes,
    ...(typeof voiceoverAssetId === "string" ? { voiceover_asset_id: voiceoverAssetId } : {}),
    auto_post: false,
  };
}
