import assert from "node:assert/strict";
import { handleJsonRpcRequest } from "../dist/cli/mcp-stdio.js";

const initRes = handleJsonRpcRequest({ jsonrpc: "2.0", id: 1, method: "initialize" });
assert.equal(initRes.result.serverInfo.name, "agentsurfer-mcp");

const listRes = handleJsonRpcRequest({ jsonrpc: "2.0", id: 2, method: "tools/list" });
const names = listRes.result.tools.map((t) => t.name);
assert.deepEqual(names, ["agentsurfer_browse", "agentsurfer_extract_table", "agentsurfer_paywall_resolve"]);

const browseRes = handleJsonRpcRequest({
  jsonrpc: "2.0",
  id: 3,
  method: "tools/call",
  params: { name: "agentsurfer_browse", arguments: { url: "https://stellar.org" } },
});
assert.equal(JSON.parse(browseRes.result.content[0].text).host, "stellar.org");

const tableRes = handleJsonRpcRequest({
  jsonrpc: "2.0",
  id: 4,
  method: "tools/call",
  params: {
    name: "agentsurfer_extract_table",
    arguments: { html: "<table><tr><th>Asset</th><th>Price</th></tr><tr><td>XLM</td><td>0.12</td></tr></table>" },
  },
});
const tableData = JSON.parse(tableRes.result.content[0].text);
assert.equal(tableData.rowCount, 2);
assert.deepEqual(tableData.rows[1], ["XLM", "0.12"]);

const paywallRes = handleJsonRpcRequest({
  jsonrpc: "2.0",
  id: 5,
  method: "tools/call",
  params: { name: "agentsurfer_paywall_resolve", arguments: { url: "https://api.example.com/pro", maxBudgetXlm: "0.25" } },
});
assert.equal(JSON.parse(paywallRes.result.content[0].text).status, "CHALLENGE_PREPARED");

console.log("PASS: test-mcp-stdio.js (5 MCP JSON-RPC tests passed, 0 failed)");
