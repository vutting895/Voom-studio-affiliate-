import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

// 1. Affiliate Deep Link Generation & Sub-ID Logic
function generateAffiliateDeepLink(rawUrl: string, marketplace: "shopee" | "lazada" | "tiktok", subId: string) {
  const trimmed = rawUrl.trim();
  if (!trimmed) throw new Error("URL cannot be empty");
  
  const cleanSubId = encodeURIComponent(subId.trim() || "voom_default");
  const separator = trimmed.includes("?") ? "&" : "?";
  
  if (marketplace === "shopee") {
    return `${trimmed}${separator}sub_id=${cleanSubId}&utm_source=voom_affiliate`;
  } else if (marketplace === "lazada") {
    return `${trimmed}${separator}sub_aff_id=${cleanSubId}&laz_source=voom_affiliate`;
  } else {
    return `${trimmed}${separator}sub_id=${cleanSubId}&tt_source=voom_affiliate`;
  }
}

test("Affiliate Deep Link: correctly appends custom sub_id and utm parameters", () => {
  const shopeeLink = generateAffiliateDeepLink(
    "https://shopee.co.th/product/12345/67890",
    "shopee",
    "campaign_winter_01"
  );
  assert.ok(shopeeLink.includes("sub_id=campaign_winter_01"));
  assert.ok(shopeeLink.includes("utm_source=voom_affiliate"));

  const lazadaLink = generateAffiliateDeepLink(
    "https://www.lazada.co.th/products/item-123.html?existing=true",
    "lazada",
    "creator_mark"
  );
  assert.ok(lazadaLink.includes("&sub_aff_id=creator_mark"));
  assert.ok(lazadaLink.includes("laz_source=voom_affiliate"));
  assert.ok(lazadaLink.includes("existing=true"));
});

test("Affiliate Deep Link: defaults sub_id when empty or whitespace", () => {
  const link = generateAffiliateDeepLink("https://shopee.co.th/pot", "shopee", "   ");
  assert.ok(link.includes("sub_id=voom_default"));
});

// 2. Strict Approval Queue State Machine & Publishing Safety
type WorkflowStage = "draft" | "pending_review" | "approved" | "rejected" | "scheduled" | "publishing" | "published" | "failed";

interface WorkflowItem {
  id: string;
  stage: WorkflowStage;
  approvedBy?: string;
  approvedAt?: string;
  scheduledTime?: string;
}

function advanceWorkflow(item: WorkflowItem, targetStage: WorkflowStage, actor: { userId: string; role: string }): WorkflowItem {
  // Safe Mode constraint: Auto-publishing is strictly prohibited without manual approval
  if (targetStage === "published" || targetStage === "publishing") {
    if (item.stage !== "approved" && item.stage !== "scheduled") {
      throw new Error(`Publishing Safety Violation: Cannot transition directly from '${item.stage}' to '${targetStage}' without prior approval.`);
    }
  }

  if (targetStage === "approved") {
    if (item.stage !== "pending_review") {
      throw new Error(`Invalid transition: Must be 'pending_review' before approving, got '${item.stage}'`);
    }
    return {
      ...item,
      stage: "approved",
      approvedBy: actor.userId,
      approvedAt: new Date().toISOString(),
    };
  }

  if (targetStage === "rejected") {
    return {
      ...item,
      stage: "rejected",
    };
  }

  if (targetStage === "scheduled") {
    if (item.stage !== "approved") {
      throw new Error("Must be 'approved' before scheduling");
    }
    return {
      ...item,
      stage: "scheduled",
    };
  }

  return { ...item, stage: targetStage };
}

test("Publishing Safety: blocks direct transition from draft to published", () => {
  const draftItem: WorkflowItem = { id: "wf_1", stage: "draft" };
  const actor = { userId: "user_owner", role: "owner" };

  assert.throws(
    () => advanceWorkflow(draftItem, "published", actor),
    /Publishing Safety Violation/
  );
  assert.throws(
    () => advanceWorkflow(draftItem, "publishing", actor),
    /Publishing Safety Violation/
  );
});

test("Publishing Safety: enforces complete lifecycle Draft -> Review -> Approved -> Scheduled", () => {
  let item: WorkflowItem = { id: "wf_2", stage: "draft" };
  const actor = { userId: "user_owner_01", role: "owner" };

  // 1. Submit for review
  item = advanceWorkflow(item, "pending_review", actor);
  assert.equal(item.stage, "pending_review");

  // 2. Approve
  item = advanceWorkflow(item, "approved", actor);
  assert.equal(item.stage, "approved");
  assert.equal(item.approvedBy, "user_owner_01");
  assert.ok(item.approvedAt);

  // 3. Schedule
  item = advanceWorkflow(item, "scheduled", actor);
  assert.equal(item.stage, "scheduled");
});

// 3. Campaign ROI & Conversion Calculations
function calculateCampaignRoi(revenue: number, spend: number): number {
  if (spend <= 0) return 0;
  return Number((((revenue - spend) / spend) * 100).toFixed(2));
}

function calculateConversionRate(orders: number, clicks: number): number {
  if (clicks <= 0) return 0;
  return Number(((orders / clicks) * 100).toFixed(2));
}

test("Campaign Metrics: correctly computes ROI and conversion rate", () => {
  // 50,000 revenue with 10,000 spend -> +400% ROI
  const roi = calculateCampaignRoi(50000, 10000);
  assert.equal(roi, 400);

  // Spend is 0 -> handles division by zero safely
  assert.equal(calculateCampaignRoi(15000, 0), 0);

  // 42 orders from 1,200 clicks -> 3.50% CVR
  const cvr = calculateConversionRate(42, 1200);
  assert.equal(cvr, 3.5);
  assert.equal(calculateConversionRate(0, 0), 0);
});

// 4. Social OAuth Connection Status Evaluation
function evaluateSocialAccountStatus(account: {
  hasValidToken: boolean;
  tokenExpiresAt?: number;
  isBackendAuthorized: boolean;
}): "connected" | "token_expired" | "authorization_required" | "disconnected" {
  if (!account.isBackendAuthorized) {
    return "disconnected";
  }
  if (!account.hasValidToken) {
    return "authorization_required";
  }
  if (account.tokenExpiresAt && account.tokenExpiresAt < Date.now()) {
    return "token_expired";
  }
  return "connected";
}

test("Social OAuth: accurately distinguishes connected vs expired vs disconnected states", () => {
  const now = Date.now();

  assert.equal(
    evaluateSocialAccountStatus({
      isBackendAuthorized: false,
      hasValidToken: false,
    }),
    "disconnected"
  );

  assert.equal(
    evaluateSocialAccountStatus({
      isBackendAuthorized: true,
      hasValidToken: false,
    }),
    "authorization_required"
  );

  assert.equal(
    evaluateSocialAccountStatus({
      isBackendAuthorized: true,
      hasValidToken: true,
      tokenExpiresAt: now - 1000, // expired
    }),
    "token_expired"
  );

  assert.equal(
    evaluateSocialAccountStatus({
      isBackendAuthorized: true,
      hasValidToken: true,
      tokenExpiresAt: now + 3600000, // valid for 1 hour
    }),
    "connected"
  );
});

// 5. Base44 Zero-Dependency Architecture Verification
test("Base44 Architecture: package.json has zero dependency on @base44/sdk", () => {
  const pkgPath = path.join(rootDir, "package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  
  const allDeps = {
    ...pkg.dependencies,
    ...pkg.devDependencies,
  };

  assert.equal(
    allDeps["@base44/sdk"],
    undefined,
    "@base44/sdk must not be in package.json dependencies"
  );
});
