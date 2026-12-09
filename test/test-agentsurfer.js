import assert from "node:assert";
import fs from "node:fs";
import { filterTableRows, sortTableRows, tableToJson, tableToTsv } from "../dist/engine/table-exporter.js";
import { DomPerceptionEngine } from "../dist/engine/dom-perception.js";
import { PaywallSurfer } from "../dist/engine/paywall-surfer.js";
import { AgentSurferCore } from "../dist/engine/surfer-core.js";

console.log("================================================================================");
console.log("🧪 RUNNING AGENTSURFER PROTOCOL ENGINE TESTS (ZERO-API WEB PERCEPTION)");
console.log("================================================================================\n");

// Test 1: DOM Perception Engine
console.log("▶️  [TEST 1/4] Parsing raw HTML and extracting structured tables & links...");
const domEngine = new DomPerceptionEngine();
const sampleHtml = `
  <html>
    <head><title>Stellar Soroban AMM Pools</title></head>
    <body>
      <p>Decentralized pools on Stellar Mainnet</p>
      <table>
        <tr><th>Pool Name</th><th>TVL</th><th>APY</th></tr>
        <tr><td>XLM-USDC Pool</td><td>$1.2M</td><td>14.2%</td></tr>
        <tr><td>AQUA-XLM Pool</td><td>$450K</td><td>22.5%</td></tr>
      </table>
      <a href="https://stellar.org">Stellar Foundation</a>
    </body>
  </html>
`;
const parsed = domEngine.parseHtml("https://soroswap.finance", sampleHtml);
assert.strictEqual(parsed.title, "Stellar Soroban AMM Pools");
assert.strictEqual(parsed.tables.length, 1);
assert.strictEqual(parsed.tables[0].rows.length, 2);
assert.strictEqual(parsed.links.length, 1);
assert.strictEqual(parsed.isPaywalled, false);
console.log(`   ✅ Extracted Title: "${parsed.title}"`);
console.log(`   ✅ Extracted Table: ${parsed.tables[0].headers.join(" | ")} (${parsed.tables[0].rows.length} rows)`);

// Test 2: Paywall detection
console.log("\n▶️  [TEST 2/4] Detecting paywall restriction in raw HTML...");
const paywallHtml = `<html><body><h1>Premium Market Intel</h1><div class="paywall">Payment Required: HTTP 402. Subscribe to continue reading.</div></body></html>`;
const paywallParsed = domEngine.parseHtml("https://premium-intel.com", paywallHtml);
assert.strictEqual(paywallParsed.isPaywalled, true);
console.log(`   ✅ Paywall Correctly Detected (isPaywalled: true)`);

// Test 3: Paywall Surfer Envelope
console.log("\n▶️  [TEST 3/4] Generating x402 on-the-fly micro-settlement envelope...");
const paywallSurfer = new PaywallSurfer();
const envelope = paywallSurfer.generatePaymentEnvelope("https://premium-intel.com", 100_000);
assert.strictEqual(envelope.headerName, "X-402-Payment-Signature");
assert.strictEqual(envelope.amountPaidXlm, "0.0100");
console.log(`   ✅ Micro-Settlement Envelope Generated: ${envelope.amountPaidXlm} XLM (Saved: $${envelope.equivalentApiSavingsUsd})`);

// Test 4: Full Surfer Core Execution
console.log("\n▶️  [TEST 4/4] Orchestrating End-to-End Zero-API Web Surf Task...");
const surfer = new AgentSurferCore();
const result = await surfer.surfUrl("https://stellar.expert/explorer/public");
assert.strictEqual(result.status, "SUCCESS");
assert.ok(result.savingsPct.includes("99.998%"));
console.log(`   ✅ Task #${result.taskId} Complete: ${result.savingsPct} vs centralized Web2 API`);

// Test 5: Interactive DOM Table Sorting, Search Filtering, and JSON/TSV Export
console.log("\n▶️  [TEST 5/5] Verifying DOM Table Inspector & JSON/TSV Exporter...");
const sampleTable = {
  headers: ["Asset", "Price", "Spread"],
  rows: [
    ["XLM/USDC", "0.1225", "+0.09%"],
    ["BTC/USDC", "94210.50", "+1.42%"],
    ["SOL/USDC", "218.40", "+2.15%"],
  ],
};
assert.strictEqual(filterTableRows(sampleTable, "xlm").length, 1);
const sortedDesc = sortTableRows(sampleTable.rows, 1, false);
assert.strictEqual(sortedDesc[0][0], "BTC/USDC");
const jsonOut = JSON.parse(tableToJson(sampleTable));
assert.strictEqual(jsonOut.length, 3);
assert.strictEqual(jsonOut[0].Asset, "XLM/USDC");
const tsvOut = tableToTsv(sampleTable);
assert.ok(tsvOut.startsWith("Asset\tPrice\tSpread\n"));
const uiHtml = fs.readFileSync(new URL("../docs/index.html", import.meta.url), "utf8");
assert.ok(uiHtml.includes("copyExtractedData('json')"), "JSON copy button missing");
assert.ok(uiHtml.includes("copyExtractedData('tsv')"), "TSV copy button missing");
console.log("   ✅ DOM Table Inspector, sorting, filtering, and JSON/TSV export verified");

console.log("\n================================================================================");
console.log("🎉 ALL AGENTSURFER TESTS PASSED CLEANLY!");
console.log("================================================================================\n");
