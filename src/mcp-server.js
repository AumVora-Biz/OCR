#!/usr/bin/env node
/**
 * mcp-server.js — MCP Server for Competitor Intelligence Scanner
 * 
 * Provides Claude Desktop with tools to query competitive intelligence:
 *   - get_competitor_prices: Current pricing for all tracked products
 *   - get_price_history: Price trend for a specific product over time
 *   - get_price_changes: Recent price changes across all products
 *   - compare_competitors: Side-by-side comparison within a category
 *   - get_alerts: Recent alerts (price drops, ingredient changes, etc.)
 * 
 * Add to Claude Desktop config:
 * {
 *   "mcpServers": {
 *     "competitor-intel": {
 *       "command": "node",
 *       "args": ["/path/to/competitor-scanner/src/mcp-server.js"]
 *     }
 *   }
 * }
 */

const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} = require("@modelcontextprotocol/sdk/types.js");

const {
  getActiveCompetitors,
  getPriceHistory,
  getRecentAlerts,
  getCategoryPricing,
  getTodaysScans,
} = require("./db");

require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });

const server = new Server(
  { name: "competitor-intel", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

// ── Tool Definitions ──
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "get_competitor_prices",
      description: "Get current pricing for all tracked competitor supplement products. Shows brand, product name, selling price, MRP, protein content, and last scan date. Filter by category: whey_protein, creatine, pre_workout, multivitamin.",
      inputSchema: {
        type: "object",
        properties: {
          category: {
            type: "string",
            description: "Filter by category: whey_protein, creatine, pre_workout, multivitamin, or 'all' for everything",
          },
        },
      },
    },
    {
      name: "get_price_history",
      description: "Get the price trend for a specific competitor product over time. Shows how the selling price has changed day by day. Use product_id like COMP-001.",
      inputSchema: {
        type: "object",
        properties: {
          product_id: { type: "string", description: "Product ID (e.g., COMP-001)" },
          days: { type: "number", description: "Number of days of history (default 30)" },
        },
        required: ["product_id"],
      },
    },
    {
      name: "get_price_changes",
      description: "Get all recent price changes and alerts across tracked competitors. Shows which products changed price, by how much, and when. Includes ingredient changes and new claims.",
      inputSchema: {
        type: "object",
        properties: {
          days: { type: "number", description: "Look back N days (default 7)" },
          severity: { type: "string", description: "Filter by severity: high, medium, low, or 'all'" },
        },
      },
    },
    {
      name: "compare_competitors",
      description: "Side-by-side comparison of all competitors in a specific category. Shows pricing, protein content, key ingredients, claims, and certifications for each product.",
      inputSchema: {
        type: "object",
        properties: {
          category: {
            type: "string",
            description: "Category to compare: whey_protein, creatine, pre_workout, multivitamin",
          },
        },
        required: ["category"],
      },
    },
    {
      name: "get_tracked_products",
      description: "List all products currently being tracked by the scanner with their IDs, brands, categories, and scan status.",
      inputSchema: { type: "object", properties: {} },
    },
  ],
}));

// ── Tool Handlers ──
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "get_competitor_prices": {
        const category = args?.category || "all";
        const competitors = await getActiveCompetitors();
        const scans = await getTodaysScans();

        let filtered = competitors;
        if (category !== "all") {
          filtered = competitors.filter((c) => c.category === category);
        }

        // Map latest scan data to each competitor
        const results = filtered.map((comp) => {
          const latestScan = scans.find((s) => s.product_id === comp.product_id);
          return {
            product_id: comp.product_id,
            brand: comp.competitor_name,
            product: comp.product_name,
            category: comp.category,
            price_selling: latestScan?.price_selling || "Not scanned yet",
            price_mrp: latestScan?.price_mrp || null,
            protein: latestScan?.protein_per_serving || null,
            last_scanned: comp.last_scanned_at || "Never",
          };
        });

        return {
          content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
        };
      }

      case "get_price_history": {
        const history = await getPriceHistory(args.product_id, args.days || 30);
        const comp = (await getActiveCompetitors()).find((c) => c.product_id === args.product_id);
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              product: comp ? `${comp.competitor_name} — ${comp.product_name}` : args.product_id,
              history: history.map((h) => ({
                date: new Date(h.scanned_at).toLocaleDateString("en-IN"),
                price: h.price_selling,
                mrp: h.price_mrp,
                rating: h.rating,
              })),
            }, null, 2),
          }],
        };
      }

      case "get_price_changes": {
        const days = args?.days || 7;
        const alerts = await getRecentAlerts(days);
        let filtered = alerts;
        if (args?.severity && args.severity !== "all") {
          filtered = alerts.filter((a) => a.severity === args.severity);
        }

        const results = filtered.map((a) => ({
          brand: a.competitors?.competitor_name,
          product: a.competitors?.product_name,
          type: a.alert_type,
          field: a.field_changed,
          old: a.old_value,
          new: a.new_value,
          change_pct: a.change_percentage,
          severity: a.severity,
          when: new Date(a.detected_at).toLocaleDateString("en-IN"),
        }));

        return {
          content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
        };
      }

      case "compare_competitors": {
        const category = args.category;
        const pricing = await getCategoryPricing(category);

        const comparison = pricing.map((p) => ({
          brand: p.competitors?.competitor_name,
          product: p.competitors?.product_name,
          price: p.price_selling,
          mrp: p.price_mrp,
          protein: p.protein_per_serving,
          serving_size: p.serving_size,
          ingredients: p.key_ingredients,
          claims: p.claims,
          certifications: p.certifications,
          rating: p.rating,
        }));

        return {
          content: [{ type: "text", text: JSON.stringify(comparison, null, 2) }],
        };
      }

      case "get_tracked_products": {
        const competitors = await getActiveCompetitors();
        const summary = competitors.map((c) => ({
          id: c.product_id,
          brand: c.competitor_name,
          product: c.product_name,
          category: c.category,
          marketplace: c.marketplace,
          has_images: !!(c.image_url_front),
          last_scanned: c.last_scanned_at || "Never",
        }));

        return {
          content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
        };
      }

      default:
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }] };
    }
  } catch (err) {
    return { content: [{ type: "text", text: `Error: ${err.message}` }] };
  }
});

// ── Start Server ──
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch(console.error);
