/**
 * Mock Salesforce MCP Server (SSE transport)
 *
 * A local MCP server that simulates Salesforce CRM operations via SSE.
 * Used for development and testing of the sales intelligence platform
 * without requiring real Salesforce credentials.
 *
 * Run: npx tsx server/src/mcp/testing/mock-salesforce-sse.ts
 * Connects at: http://localhost:3001/sse
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import express from "express";
import { z } from "zod";

const server = new McpServer({
  name: "mock-salesforce",
  version: "1.0.0",
});

// ─── Mock Data ───────────────────────────────────────────────────────────────

const MOCK_ACCOUNTS = [
  {
    Id: "001A000001ABC01",
    Name: "Acme Corp",
    Industry: "Technology",
    Website: "acme.com",
    NumberOfEmployees: 450,
    AnnualRevenue: 12000000,
    BillingState: "CA",
    Type: "Customer",
    Description: "Mid-market SaaS company focused on project management tools",
  },
  {
    Id: "001A000001ABC02",
    Name: "Globex Systems",
    Industry: "Manufacturing",
    Website: "globex.io",
    NumberOfEmployees: 1200,
    AnnualRevenue: 85000000,
    BillingState: "TX",
    Type: "Customer",
    Description: "Industrial automation and IoT manufacturer",
  },
  {
    Id: "001A000001ABC03",
    Name: "Initech Solutions",
    Industry: "Financial Services",
    Website: "initech.com",
    NumberOfEmployees: 200,
    AnnualRevenue: 8000000,
    BillingState: "NY",
    Type: "Prospect",
    Description: "Fintech startup specializing in payment processing",
  },
  {
    Id: "001A000001ABC04",
    Name: "Umbrella Tech",
    Industry: "Healthcare",
    Website: "umbrellatech.io",
    NumberOfEmployees: 800,
    AnnualRevenue: 45000000,
    BillingState: "MA",
    Type: "Customer",
    Description: "Health-tech platform for telemedicine and patient data",
  },
  {
    Id: "001A000001ABC05",
    Name: "Stark Industries",
    Industry: "Technology",
    Website: "starkindustries.dev",
    NumberOfEmployees: 3500,
    AnnualRevenue: 250000000,
    BillingState: "CA",
    Type: "Prospect",
    Description: "Enterprise infrastructure and developer tools",
  },
];

const MOCK_CONTACTS = [
  {
    Id: "003A000001DEF01",
    AccountId: "001A000001ABC01",
    FirstName: "Jane",
    LastName: "Chen",
    Email: "jane.chen@acme.com",
    Title: "VP of Engineering",
    Department: "Engineering",
    Phone: "555-0101",
  },
  {
    Id: "003A000001DEF02",
    AccountId: "001A000001ABC01",
    FirstName: "Mike",
    LastName: "Rivera",
    Email: "mike.r@acme.com",
    Title: "CTO",
    Department: "Executive",
    Phone: "555-0102",
  },
  {
    Id: "003A000001DEF03",
    AccountId: "001A000001ABC02",
    FirstName: "Sarah",
    LastName: "Johnson",
    Email: "sjohnson@globex.io",
    Title: "Director of IT",
    Department: "IT",
    Phone: "555-0201",
  },
  {
    Id: "003A000001DEF04",
    AccountId: "001A000001ABC03",
    FirstName: "Alex",
    LastName: "Kim",
    Email: "alex@initech.com",
    Title: "CEO",
    Department: "Executive",
    Phone: "555-0301",
  },
  {
    Id: "003A000001DEF05",
    AccountId: "001A000001ABC05",
    FirstName: "Pepper",
    LastName: "Potts",
    Email: "ppotts@starkindustries.dev",
    Title: "VP of Sales",
    Department: "Sales",
    Phone: "555-0501",
  },
];

const MOCK_OPPORTUNITIES = [
  {
    Id: "006A000001GHI01",
    AccountId: "001A000001ABC01",
    Name: "Acme Corp - Platform License Expansion",
    StageName: "Negotiation",
    Amount: 85000,
    Probability: 75,
    CloseDate: "2026-04-15",
    Description: "Expanding from 50 to 200 seat license",
  },
  {
    Id: "006A000001GHI02",
    AccountId: "001A000001ABC02",
    Name: "Globex - Enterprise Integration Suite",
    StageName: "Discovery",
    Amount: 150000,
    Probability: 30,
    CloseDate: "2026-06-30",
    Description: "Custom ERP integration for manufacturing floor",
  },
  {
    Id: "006A000001GHI03",
    AccountId: "001A000001ABC03",
    Name: "Initech - API Access + Analytics",
    StageName: "Qualification",
    Amount: 35000,
    Probability: 50,
    CloseDate: "2026-05-20",
    Description: "API tier upgrade with analytics add-on",
  },
  {
    Id: "006A000001GHI04",
    AccountId: "001A000001ABC04",
    Name: "Umbrella Tech - HIPAA Compliance Module",
    StageName: "Proposal",
    Amount: 120000,
    Probability: 65,
    CloseDate: "2026-04-30",
    Description: "Advanced security and compliance features for healthcare",
  },
];

// ─── Tool Registrations ──────────────────────────────────────────────────────

server.tool(
  "salesforce_search_accounts",
  "Search Salesforce accounts by name, industry, or type",
  { query: z.string().optional(), industry: z.string().optional(), type: z.string().optional() },
  async ({ query, industry, type }) => {
    let results = [...MOCK_ACCOUNTS];
    if (query) {
      const q = query.toLowerCase();
      results = results.filter(
        (a) => a.Name.toLowerCase().includes(q) || a.Description.toLowerCase().includes(q),
      );
    }
    if (industry) {
      results = results.filter((a) => a.Industry.toLowerCase() === industry.toLowerCase());
    }
    if (type) {
      results = results.filter((a) => a.Type.toLowerCase() === type.toLowerCase());
    }
    return {
      content: [{ type: "text" as const, text: JSON.stringify(results, null, 2) }],
    };
  },
);

server.tool(
  "salesforce_get_account",
  "Get a Salesforce account by ID",
  { accountId: z.string() },
  async ({ accountId }) => {
    const account = MOCK_ACCOUNTS.find((a) => a.Id === accountId);
    if (!account) {
      return {
        content: [{ type: "text" as const, text: `Account ${accountId} not found` }],
        isError: true,
      };
    }
    return {
      content: [{ type: "text" as const, text: JSON.stringify(account, null, 2) }],
    };
  },
);

server.tool(
  "salesforce_get_contacts",
  "Get contacts for a Salesforce account",
  { accountId: z.string() },
  async ({ accountId }) => {
    const contacts = MOCK_CONTACTS.filter((c) => c.AccountId === accountId);
    return {
      content: [{ type: "text" as const, text: JSON.stringify(contacts, null, 2) }],
    };
  },
);

server.tool(
  "salesforce_get_opportunities",
  "Get open opportunities, optionally filtered by account",
  { accountId: z.string().optional(), stageName: z.string().optional() },
  async ({ accountId, stageName }) => {
    let results = [...MOCK_OPPORTUNITIES];
    if (accountId) results = results.filter((o) => o.AccountId === accountId);
    if (stageName) results = results.filter((o) => o.StageName === stageName);
    return {
      content: [{ type: "text" as const, text: JSON.stringify(results, null, 2) }],
    };
  },
);

server.tool(
  "salesforce_create_lead",
  "Create a new lead in Salesforce (mock - does not persist across restarts)",
  {
    firstName: z.string(),
    lastName: z.string(),
    company: z.string(),
    email: z.string().optional(),
    title: z.string().optional(),
  },
  async (args) => {
    const leadId = `00Q_MOCK_${Date.now()}`;
    console.log("[mock-salesforce] Lead created:", { id: leadId, ...args });
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({
            success: true,
            id: leadId,
            message: `Lead created: ${args.firstName} ${args.lastName} at ${args.company}`,
          }),
        },
      ],
    };
  },
);

server.tool(
  "salesforce_soql_query",
  "Execute a SOQL query against mock Salesforce data",
  { query: z.string() },
  async ({ query }) => {
    const q = query.toLowerCase();

    // Very simplified SOQL parser — just pattern-matches common queries
    if (q.includes("from account")) {
      return {
        content: [
          { type: "text" as const, text: JSON.stringify({ totalSize: MOCK_ACCOUNTS.length, records: MOCK_ACCOUNTS }, null, 2) },
        ],
      };
    }
    if (q.includes("from contact")) {
      return {
        content: [
          { type: "text" as const, text: JSON.stringify({ totalSize: MOCK_CONTACTS.length, records: MOCK_CONTACTS }, null, 2) },
        ],
      };
    }
    if (q.includes("from opportunity")) {
      return {
        content: [
          { type: "text" as const, text: JSON.stringify({ totalSize: MOCK_OPPORTUNITIES.length, records: MOCK_OPPORTUNITIES }, null, 2) },
        ],
      };
    }

    return {
      content: [
        { type: "text" as const, text: JSON.stringify({ totalSize: 0, records: [], note: "Mock SOQL: query not recognized" }, null, 2) },
      ],
    };
  },
);

// ─── SSE Express Server ──────────────────────────────────────────────────────

const PORT = parseInt(process.env.MOCK_SF_PORT ?? "3001", 10);
const app = express();
app.use(express.json());

// Track active transports for message routing
const transports = new Map<string, SSEServerTransport>();

app.get("/sse", async (req, res) => {
  const sessionId = `session_${Date.now()}`;
  console.log(`[mock-salesforce] SSE client connected (${sessionId})`);

  const transport = new SSEServerTransport("/messages", res);
  transports.set(sessionId, transport);

  res.on("close", () => {
    console.log(`[mock-salesforce] SSE client disconnected (${sessionId})`);
    transports.delete(sessionId);
  });

  await server.connect(transport);
});

app.post("/messages", async (req, res) => {
  // Route to the most recent transport (single-client dev mode)
  const entries = Array.from(transports.values());
  const transport = entries[entries.length - 1];
  if (transport) {
    await transport.handlePostMessage(req, res);
  } else {
    res.status(503).json({ error: "No active SSE session" });
  }
});

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    server: "mock-salesforce",
    tools: 6,
    accounts: MOCK_ACCOUNTS.length,
    contacts: MOCK_CONTACTS.length,
    opportunities: MOCK_OPPORTUNITIES.length,
    activeSessions: transports.size,
  });
});

app.listen(PORT, () => {
  console.log(`\n  Mock Salesforce MCP Server (SSE)`);
  console.log(`  ─────────────────────────────────`);
  console.log(`  SSE endpoint:  http://localhost:${PORT}/sse`);
  console.log(`  Messages:      http://localhost:${PORT}/messages`);
  console.log(`  Health check:  http://localhost:${PORT}/health`);
  console.log(`  Tools: 6 (search_accounts, get_account, get_contacts,`);
  console.log(`          get_opportunities, create_lead, soql_query)`);
  console.log(`  Accounts: ${MOCK_ACCOUNTS.length} | Contacts: ${MOCK_CONTACTS.length} | Opps: ${MOCK_OPPORTUNITIES.length}\n`);
});
