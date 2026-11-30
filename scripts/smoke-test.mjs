import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const host = "127.0.0.1";
const port = 4173;
const origin = `http://${host}:${port}`;
const server = spawn(
  process.execPath,
  ["node_modules/vite/bin/vite.js", "preview", "--host", host, "--port", String(port), "--strictPort"],
  { stdio: "ignore" },
);

try {
  let response;
  let lastError;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (server.exitCode !== null) {
      throw new Error(`Vite preview exited early with code ${server.exitCode}`);
    }
    try {
      response = await fetch(origin);
      if (response.ok) break;
    } catch (error) {
      lastError = error;
    }
    await delay(100);
  }

  assert.ok(response?.ok, `Production preview did not respond: ${lastError ?? response?.status}`);
  const html = await response.text();
  assert.match(html, /<div id="root"><\/div>/, "The production page must contain the React mount point");

  const scriptPath = html.match(/<script[^>]+src="([^"]+\.js)"/)?.[1];
  assert.ok(scriptPath, "The production page must reference its JavaScript bundle");
  const bundleResponse = await fetch(new URL(scriptPath, origin));
  assert.equal(bundleResponse.status, 200, "The JavaScript bundle must be served successfully");
  const bundle = await bundleResponse.text();
  assert.match(bundle, /Tower Bastion/, "The bundle must contain the Tower Bastion application");

  const cssPath = html.match(/<link[^>]+href="([^"]+\.css)"/)?.[1];
  if (cssPath) {
    const cssResponse = await fetch(new URL(cssPath, origin));
    assert.equal(cssResponse.status, 200, "The stylesheet must be served successfully");
  }

  console.log("Production smoke test passed: HTML, app bundle, and stylesheet are served.");
} finally {
  server.kill();
}
