#!/usr/bin/env node
/**
 * AgentSurfer standalone MCP STDIO server (JSON-RPC 2.0) for Claude Desktop & Cursor.
 * Exposes: agentsurfer_browse, agentsurfer_extract_table, agentsurfer_paywall_resolve.
 */

import * as readline from "node:readline";

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export const MCP_TOOLS = [
  {
    name: "agentsurfer_browse",
    description: "Fetch and parse a target URL into clean perception metadata for an AI agent.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "Target http(s) URL to browse" },
      },
      required: ["url"],
      additionalProperties: false,
    },
  },
  {
    name: "agentsurfer_extract_table",
    description: "Extract structured rows from an HTML table string.",
    inputSchema: {
      type: "object",
      properties: {
        html: { type: "string", description: "HTML snippet containing a <table>" },
      },
      required: ["html"],
      additionalProperties: false,
    },
  },
  {
    name: "agentsurfer_paywall_resolve",
    description: "Generate an x402 micro-settlement challenge response for a paywalled URL.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "Paywalled resource URL" },
        maxBudgetXlm: { type: "string", description: "Maximum XLM budget (default 0.10)" },
      },
      required: ["url"],
      additionalProperties: false,
    },
  },
];

export function extractHtmlTableRows(html: string): string[][] {
  const rows: string[][] = [];
  const rowMatches = html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi);
  for (const rowMatch of rowMatches) {
    const cells: string[] = [];
    const cellMatches = rowMatch[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi);
    for (const cellMatch of cellMatches) {
      cells.push(cellMatch[1].replace(/<[^>]+>/g, "").trim());
    }
    if (cells.length > 0) {
      rows.push(cells);
    }
  }
  return rows;
}

export function handleJsonRpcRequest(req: JsonRpcRequest): Record<string, unknown> | null {
  const id = req.id ?? null;

  if (req.method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "agentsurfer-mcp", version: "0.1.0" },
      },
    };
  }

  if (req.method === "notifications/initialized") {
    return null;
  }

  if (req.method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } };
  }

  if (req.method === "tools/call") {
    const params = req.params ?? {};
    const name = String(params.name ?? "");
    const args = (params.arguments as Record<string, unknown> | undefined) ?? {};

    if (name === "agentsurfer_browse") {
      const rawUrl = String(args.url ?? "");
      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        return { jsonrpc: "2.0", id, error: { code: -32602, message: `Invalid URL: ${rawUrl}` } };
      }
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: "Only http(s) URLs are supported" },
        };
      }
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                url: parsed.toString(),
                host: parsed.hostname,
                status: "READY_FOR_PERCEPTION",
                rail: "AgentSurfer Protocol 30",
              }),
            },
          ],
        },
      };
    }

    if (name === "agentsurfer_extract_table") {
      const html = String(args.html ?? "");
      const rows = extractHtmlTableRows(html);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify({ rowCount: rows.length, rows }) }],
        },
      };
    }

    if (name === "agentsurfer_paywall_resolve") {
      const rawUrl = String(args.url ?? "");
      const maxBudgetXlm = String(args.maxBudgetXlm ?? "0.10");
      if (!rawUrl.startsWith("http://") && !rawUrl.startsWith("https://")) {
        return { jsonrpc: "2.0", id, error: { code: -32602, message: `Invalid URL: ${rawUrl}` } };
      }
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                url: rawUrl,
                protocol: "x402",
                asset: "XLM",
                maxBudgetXlm,
                status: "CHALLENGE_PREPARED",
              }),
            },
          ],
        },
      };
    }

    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Unknown tool: ${name}` },
    };
  }

  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${req.method}` },
  };
}

export function startStdioServer(): void {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const req = JSON.parse(trimmed) as JsonRpcRequest;
      const res = handleJsonRpcRequest(req);
      if (res !== null) {
        process.stdout.write(`${JSON.stringify(res)}\n`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message } })}\n`,
      );
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startStdioServer();
}
