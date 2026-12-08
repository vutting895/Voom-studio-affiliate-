import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { test } from "node:test";

test("production server refuses startup when Supabase rejects persistence credentials", async () => {
  const supabase = createServer((_req, res) => {
    res.writeHead(401, { "content-type": "application/json" });
    res.end(JSON.stringify({ message: "Invalid API key" }));
  });
  await new Promise<void>((resolve) => supabase.listen(0, "127.0.0.1", resolve));

  const address = supabase.address();
  assert.ok(address && typeof address !== "string");
  const output: string[] = [];
  const child = spawn(
    process.execPath,
    ["--import", "tsx", "server.ts"],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: "production",
        PORT: "0",
        SUPABASE_URL: `http://127.0.0.1:${address.port}`,
        SUPABASE_SERVICE_ROLE_KEY: "integration-test-invalid-key",
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );

  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (chunk) => output.push(String(chunk)));
  child.stderr.on("data", (chunk) => output.push(String(chunk)));

  try {
    const [code] = await once(child, "exit") as [number | null, string | null];
    const logs = output.join("");
    assert.notEqual(code, 0, "server must not start with rejected database credentials");
    assert.match(logs, /Supabase state read unauthorized \(HTTP 401\)/);
    assert.equal(logs.includes("integration-test-invalid-key"), false, "credentials must not appear in logs");
    assert.equal(logs.includes("voom API Server running"), false, "HTTP listener must not start");
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
    await new Promise<void>((resolve) => supabase.close(() => resolve()));
  }
});
