import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const baseline = JSON.parse(readFileSync(new URL("./release-baseline.json", import.meta.url), "utf8"));
const run = (command, args, options = {}) => {
  const output = execFileSync(command, args, {
    cwd: new URL(".", import.meta.url),
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    ...options,
  });
  return typeof output === "string" ? output.trim() : "";
};

assert.equal(run("git", ["status", "--porcelain"]), "", "Refusing to deploy a dirty Bí Mật candidate");
const aliasBefore = JSON.parse(run("vercel", ["inspect", baseline.productionAlias, "--json"]));
assert.equal(aliasBefore.id, baseline.baselineDeploymentId, "Production alias changed from the pinned Bí Mật baseline");
assert.equal(aliasBefore.readyState, "READY");
run("node", ["qa-contract.mjs"], { stdio: ["ignore", "inherit", "inherit"] });
run("node", ["qa-api.mjs"], { stdio: ["ignore", "inherit", "inherit"] });

const sourceCommit = run("git", ["rev-parse", "HEAD"]);
const deploymentOutput = run("vercel", [
  "deploy",
  "--target=production",
  "--skip-domain",
  "--yes",
  "--format=json",
  "--meta", `releaseScope=bimat-above-fold-clb-avatar`,
  "--meta", `baselineDeploymentId=${baseline.baselineDeploymentId}`,
  "--meta", `sourceCommit=${sourceCommit}`,
]);
let deployment = {};
try {
  deployment = JSON.parse(deploymentOutput);
} catch {
  const urls = deploymentOutput.match(/https:\/\/[^\s]+\.vercel\.app/g) || [];
  deployment = { url: urls.at(-1) || "" };
}

const deploymentUrl = String(deployment.url || deployment.deploymentUrl || "").replace(/^https?:\/\//, "");
assert.ok(deploymentUrl, "Vercel did not return a candidate deployment URL");
const candidate = JSON.parse(run("vercel", ["inspect", deploymentUrl, "--json"]));
assert.ok(candidate.id && candidate.readyState === "READY", "Vercel candidate did not become READY");
const aliasAfter = JSON.parse(run("vercel", ["inspect", baseline.productionAlias, "--json"]));
assert.equal(aliasAfter.id, baseline.baselineDeploymentId, "Candidate deployment unexpectedly changed the production alias");

console.log(JSON.stringify({
  candidateDeploymentId: candidate.id,
  candidateUrl: `https://${deploymentUrl}`,
  productionAliasStillPinnedTo: aliasAfter.id,
  sourceCommit,
}, null, 2));
