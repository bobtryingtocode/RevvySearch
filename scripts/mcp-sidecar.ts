#!/usr/bin/env tsx
/**
 * Multi-Tenant MCP Sidecar Template
 *
 * Wraps any stdio-based MCP server and exposes it as a shared SSE endpoint.
 * Each incoming request carries a tenant's credentials in the Authorization
 * header, which are injected as environment variables into the MCP subprocess.
 *
 * Usage:
 *   MCP_COMMAND="npx" MCP_ARGS="-y,@salesforce/mcp" PORT=4001 tsx scripts/mcp-sidecar.ts
 *
 * This is the Docker sidecar pattern: one container per MCP server type,
 * shared across all tenants. Credentials are injected per-request, not
 * at startup, enabling true multi-tenant isolation.
 */

import { spawn, type ChildProcess } from "node:child_process";
import express from "express";

const PORT = parseInt(process.env.SIDECAR_PORT ?? process.env.PORT ?? "4001", 10);
const MCP_COMMAND = process.env.MCP_COMMAND ?? "npx";
const MCP_ARGS = (process.env.MCP_ARGS ?? "").split(",").filter(Boolean);
const SERVER_TYPE = process.env.SERVER_TYPE ?? "unknown";

const app = express();
app.use(express.json());

interface SidecarSession {
  process: ChildProcess;
  createdAt: Date;
  tenantId: string;
}

const activeSessions = new Map<string, SidecarSession>();

/**
 * Health check endpoint — used by ConnectorManager.healthCheck()
 * and Docker health checks.
 */
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    serverType: SERVER_TYPE,
    command: MCP_COMMAND,
    args: MCP_ARGS,
    activeSessions: activeSessions.size,
    uptime: process.uptime(),
  });
});

/**
 * SSE endpoint — initiates a session with tenant-specific credentials.
 *
 * The client must pass:
 *   - Authorization header (Bearer token = the tenant's API key/OAuth token)
 *   - X-Tenant-Id header (the companyId for session tracking)
 *
 * The sidecar spawns the MCP server subprocess with the token injected
 * as the appropriate environment variable.
 */
app.get("/sse", (req, res) => {
  const authHeader = req.header("authorization");
  const tenantId = req.header("x-tenant-id") ?? "anonymous";

  if (!authHeader) {
    res.status(401).json({ error: "Authorization header required" });
    return;
  }

  const token = authHeader.replace(/^Bearer\s+/i, "");

  // Set SSE headers
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });

  // Spawn the MCP subprocess with injected credentials
  const env: Record<string, string> = {
    ...(process.env as Record<string, string>),
    // Inject the tenant's token under a standard env var name
    MCP_AUTH_TOKEN: token,
    // Also set provider-specific env vars based on server type
    ...(SERVER_TYPE === "salesforce" ? { SALESFORCE_ACCESS_TOKEN: token } : {}),
    ...(SERVER_TYPE === "hubspot" ? { HUBSPOT_ACCESS_TOKEN: token } : {}),
    ...(SERVER_TYPE === "apollo" ? { APOLLO_API_KEY: token } : {}),
    ...(SERVER_TYPE === "gmail" ? { GMAIL_OAUTH_TOKEN: token } : {}),
    ...(SERVER_TYPE === "brave_search" ? { BRAVE_API_KEY: token } : {}),
  };

  const child = spawn(MCP_COMMAND, MCP_ARGS, {
    env,
    stdio: ["pipe", "pipe", "pipe"],
  });

  const sessionId = `${tenantId}_${Date.now()}`;
  activeSessions.set(sessionId, {
    process: child,
    createdAt: new Date(),
    tenantId,
  });

  console.log(`[sidecar:${SERVER_TYPE}] Session started: ${sessionId} for tenant ${tenantId}`);

  // Pipe MCP stdout → SSE stream
  child.stdout?.on("data", (data: Buffer) => {
    const lines = data.toString().split("\n").filter(Boolean);
    for (const line of lines) {
      res.write(`data: ${line}\n\n`);
    }
  });

  child.stderr?.on("data", (data: Buffer) => {
    console.error(`[sidecar:${SERVER_TYPE}:${sessionId}] stderr: ${data.toString()}`);
  });

  child.on("close", (code) => {
    console.log(`[sidecar:${SERVER_TYPE}] Session ended: ${sessionId} (code: ${code})`);
    activeSessions.delete(sessionId);
    res.end();
  });

  // Client disconnect → kill subprocess
  req.on("close", () => {
    child.kill("SIGTERM");
    activeSessions.delete(sessionId);
  });
});

/**
 * Message forwarding — passes JSON-RPC messages to the MCP subprocess stdin.
 */
app.post("/messages", (req, res) => {
  const tenantId = req.header("x-tenant-id") ?? "anonymous";

  // Find the active session for this tenant
  const session = Array.from(activeSessions.values()).find(
    (s) => s.tenantId === tenantId,
  );

  if (!session) {
    res.status(404).json({ error: "No active session for this tenant" });
    return;
  }

  const message = JSON.stringify(req.body);
  session.process.stdin?.write(message + "\n");
  res.status(202).json({ status: "forwarded" });
});

app.listen(PORT, () => {
  console.log(`\n  MCP Sidecar (${SERVER_TYPE})`);
  console.log(`  ─────────────────────────────`);
  console.log(`  SSE endpoint:  http://localhost:${PORT}/sse`);
  console.log(`  Messages:      http://localhost:${PORT}/messages`);
  console.log(`  Health:        http://localhost:${PORT}/health`);
  console.log(`  Command:       ${MCP_COMMAND} ${MCP_ARGS.join(" ")}`);
  console.log();
});
