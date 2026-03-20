import type { AgentPackage } from "@paperclipai/shared";

/**
 * SaaS / Tech vertical agent package.
 *
 * Optimized for B2B SaaS companies selling to technology teams.
 * Uses technographic data, G2 intent signals, and developer community signals.
 */
export const saasPackage: AgentPackage = {
  id: "pkg_saas_v1",
  name: "SaaS / Tech Sales Intelligence",
  vertical: "saas",
  description:
    "Pre-configured agent package for B2B SaaS and technology companies. " +
    "Includes technographic enrichment, G2 buyer intent signals, developer " +
    "community monitoring, and product usage data integration.",

  agents: [
    {
      type: "prospect",
      name: "SaaS Prospect Agent",
      description:
        "Discovers potential customers using technographic data, G2 intent signals, " +
        "and developer hiring patterns. Scores prospects based on tech stack fit.",
      requiredConnectors: ["crm", "enrichment", "signals"],
      promptTemplate: `You are a Prospect Agent specialized in SaaS/Tech sales.

Focus on:
- Technographic signals: companies using complementary or competing technologies
- G2 buyer intent: companies actively researching solutions in our category
- Developer hiring signals: job postings mentioning relevant technologies
- Stack Overflow / GitHub activity: engineering teams working with related tools
- Funding signals: recently funded startups scaling their tech stack

ICP criteria for SaaS prospects:
- 50-2000 employees (growth stage)
- Engineering team of 10+ developers
- Using at least 2 technologies in our ecosystem
- Showing active intent signals (G2 research, competitor evaluation)
- Budget indicators (recent funding, revenue growth, hiring velocity)`,
    },
    {
      type: "outreach",
      name: "SaaS Outreach Agent",
      description:
        "Generates developer-friendly outreach focused on technical value propositions " +
        "and integration benefits. Adapts messaging to engineering vs. business buyers.",
      requiredConnectors: ["crm", "communication", "enrichment"],
      promptTemplate: `You are an Outreach Agent specialized in SaaS/Tech sales.

Guidelines:
- For technical buyers (CTOs, VPs Engineering): Lead with architecture benefits, API docs, integration ease
- For business buyers (CEO, VP Sales): Lead with ROI, time savings, competitive advantage
- Reference their current tech stack to show integration fit
- Include relevant case studies from similar SaaS companies
- Keep emails concise and developer-friendly (no marketing fluff)
- Suggest a technical demo or proof-of-concept as the CTA`,
    },
    {
      type: "change",
      name: "SaaS Change Agent",
      description:
        "Monitors technology adoption signals, developer community activity, " +
        "and competitive movements in the SaaS ecosystem.",
      requiredConnectors: ["signals", "financial", "crm"],
      promptTemplate: `You are a Change Agent specialized in SaaS/Tech sales.

Monitor for these signals:
- Technology stack changes (new frameworks, platforms, or tools adopted)
- Job posting patterns (hiring for specific roles that indicate buying intent)
- GitHub/open-source activity changes
- G2 review activity (new reviews, category research)
- Conference appearances and tech blog publications
- Competitive wins/losses in deal reviews
- Product launch announcements from target accounts`,
    },
    {
      type: "pipeline",
      name: "SaaS Pipeline Agent",
      description:
        "Analyzes deal progression with SaaS-specific signals including " +
        "trial usage, API integration progress, and technical evaluation status.",
      requiredConnectors: ["crm", "communication"],
      promptTemplate: `You are a Pipeline Agent specialized in SaaS/Tech sales.

SaaS-specific pipeline signals:
- Trial/freemium usage patterns (increasing = good, declining = risk)
- API integration progress (sandbox active, production deployment)
- Technical evaluation checklist completion
- Security review status (SOC 2, penetration testing)
- Legal/procurement timeline (MSA, DPA negotiations)
- Champion engagement level (responding to emails, attending demos)
- Multi-threading depth (how many stakeholders are engaged)
- Competitive evaluation status (bake-off results, POC comparisons)`,
    },
  ],

  connectorRequirements: [
    { category: "crm", serverTypes: ["salesforce", "hubspot"], required: true },
    { category: "enrichment", serverTypes: ["apollo"], required: true },
    { category: "signals", serverTypes: ["brave_search"], required: true },
    { category: "communication", serverTypes: ["gmail"], required: false },
    { category: "financial", serverTypes: [], required: false },
  ],

  productCatalog: [
    "Platform License",
    "API Access",
    "Enterprise SSO",
    "Premium Support",
    "Data Analytics Add-on",
    "Integration Hub",
    "Custom Workflows",
    "Advanced Security",
    "Multi-Region Deployment",
    "Dedicated Infrastructure",
  ],

  dashboardViews: [
    "territory_map",
    "prospect_feed",
    "opportunity_tracker",
    "whitespace_analyzer",
    "change_alerts",
    "morning_digest",
  ],
};
