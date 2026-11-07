import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("Affiliate server starts without seeded customer, product, trend, or media data", () => {
  const server = read("../server.ts");
  assert.match(server, /let videoProjects: VideoProject\[\] = \[\];/);
  assert.match(server, /let users: UserRecord\[\] = \[\];/);
  assert.match(server, /let verticalSeriesProjects: VerticalSeriesRecord\[\] = \[\];/);
  for (const marker of [
    "dailyTrendIdeationPool",
    "sampleVideos",
    "new GoogleGenAI",
    "getGenAI",
    "GEMINI_API_KEY",
    "ai.models.generateContent",
    "ai.interactions.create",
    "ai.live.connect",
  ]) {
    assert.equal(server.includes(marker), false, `Unexpected synthetic/provider marker: ${marker}`);
  }
  assert.match(server, /legacyDemoVideoProjectIds/);
  assert.match(server, /legacyDemoUserIds/);
  assert.match(server, /legacyDemoSeriesIds/);
});

test("Affiliate UI does not invent prices, engagement metrics, or connected creator identity", () => {
  const pipeline = read("../src/components/PipelineStudio.tsx");
  const portfolio = read("../src/components/PortfolioLibrary.tsx");
  const landing = read("../src/components/LandingShowcase.tsx");
  const app = read("../src/App.tsx");
  for (const source of [pipeline, portfolio]) {
    assert.equal(source.includes("฿990"), false);
    assert.equal(source.includes("฿1,990"), false);
    assert.equal(source.includes("perfMultiplier"), false);
  }
  for (const marker of [
    "signInWithFirebaseGoogle",
    "onAuthStateChanged",
    "subscribeToUserNovaCreations",
    "deleteNovaCreationFromFirestore",
    "onGoToMediaStudio",
    "NovaMediaStudio",
  ]) {
    assert.equal(portfolio.includes(marker), false, `Unexpected cross-system integration: ${marker}`);
  }
  assert.equal(app.includes("media_studio"), false);
  assert.equal(app.includes("NovaMediaStudio"), false);
  assert.equal(app.includes("Nova Neural Grid: Online"), false);
  for (const marker of ["GoogleDriveManager", 'setActiveView("drive")', "activeView === \"drive\"", "Google Drive"]) {
    assert.equal(app.includes(marker), false, `Unexpected Google Drive OAuth surface: ${marker}`);
  }


  for (const marker of ["245K", "4.2K", "18K", "AI_Sales_Agent", "tiktok_creator_showcase_1793450028275.jpg"]) {
    assert.equal(landing.includes(marker), false, `Unexpected synthetic showcase marker: ${marker}`);
  }
});
