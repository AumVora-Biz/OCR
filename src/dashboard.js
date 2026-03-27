/**
 * dashboard.js — Live dashboard server connected to Supabase
 *
 * Serves the Intelligence Sentinel dashboard with real data.
 * Run: node src/dashboard.js
 */
const express = require("express");
const path = require("path");
const {
  getActiveCompetitors,
  getTodaysScans,
  getTodaysAlerts,
  getRecentAlerts,
  getPriceHistory,
  getCategoryPricing,
} = require("./db");
require("dotenv").config();

const app = express();
const PORT = process.env.DASHBOARD_PORT || 3000;

// Serve static files
app.use(express.static(path.join(__dirname, "../public")));

// ── API Routes ──

// Get all competitors with their latest scan data
app.get("/api/competitors", async (req, res) => {
  try {
    const competitors = await getActiveCompetitors();
    res.json(competitors);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get latest scans (today or most recent)
app.get("/api/scans", async (req, res) => {
  try {
    let scans = await getTodaysScans();
    // If no scans today, get most recent
    if (scans.length === 0) {
      const { supabase } = require("./db");
      const { data } = await supabase
        .from("scan_history")
        .select("*, competitors!inner(competitor_name, product_name, category)")
        .not("price_selling", "is", null)
        .order("scanned_at", { ascending: false })
        .limit(15);
      scans = data || [];
    }
    res.json(scans);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get alerts (recent 7 days)
app.get("/api/alerts", async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 7;
    const alerts = await getRecentAlerts(days);
    res.json(alerts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get price history for a specific product
app.get("/api/price-history/:productId", async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 30;
    const history = await getPriceHistory(req.params.productId, days);
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get dashboard summary stats
app.get("/api/stats", async (req, res) => {
  try {
    const { supabase } = require("./db");

    // Total active products
    const { count: totalProducts } = await supabase
      .from("competitors")
      .select("*", { count: "exact", head: true })
      .eq("is_active", true);

    // Latest scans with price data
    const { data: latestScans } = await supabase
      .from("scan_history")
      .select("product_id, price_selling, scanned_at")
      .not("price_selling", "is", null)
      .order("scanned_at", { ascending: false })
      .limit(15);

    // Deduplicate to latest per product
    const seen = new Set();
    const uniqueScans = [];
    for (const s of latestScans || []) {
      if (!seen.has(s.product_id)) {
        seen.add(s.product_id);
        uniqueScans.push(s);
      }
    }

    // Time since last scan
    const lastScanTime = uniqueScans[0]?.scanned_at;
    const minAgo = lastScanTime
      ? Math.round((Date.now() - new Date(lastScanTime).getTime()) / 60000)
      : null;

    // Recent alerts
    const alerts = await getRecentAlerts(7);
    const highSeverity = alerts.filter((a) => a.severity === "high").length;

    // Average price across whey protein
    const wheyScans = uniqueScans.filter((s) => s.price_selling);
    const avgPrice =
      wheyScans.length > 0
        ? Math.round(
            wheyScans.reduce((sum, s) => sum + s.price_selling, 0) /
              wheyScans.length
          )
        : 0;

    res.json({
      totalProducts: totalProducts || 0,
      productsScanned: uniqueScans.length,
      lastScanMinAgo: minAgo,
      alertCount7d: alerts.length,
      highSeverityAlerts: highSeverity,
      avgPrice,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get category breakdown
app.get("/api/categories", async (req, res) => {
  try {
    const { supabase } = require("./db");
    const { data } = await supabase
      .from("scan_history")
      .select(
        "product_id, price_selling, rating, extraction_confidence, scanned_at, competitors!inner(competitor_name, product_name, category)"
      )
      .not("price_selling", "is", null)
      .order("scanned_at", { ascending: false });

    // Group by category, deduplicate to latest scan per product
    const categories = {};
    const seen = new Set();
    for (const row of data || []) {
      if (seen.has(row.product_id)) continue;
      seen.add(row.product_id);
      const cat = row.competitors.category;
      if (!categories[cat]) categories[cat] = { products: [], totalPrice: 0, totalRating: 0 };
      categories[cat].products.push(row);
      categories[cat].totalPrice += row.price_selling;
      categories[cat].totalRating += row.rating || 0;
    }

    const result = Object.entries(categories).map(([cat, info]) => ({
      category: cat,
      skuCount: info.products.length,
      avgPrice: Math.round(info.totalPrice / info.products.length),
      avgRating: Math.round((info.totalRating / info.products.length) * 10) / 10,
    }));

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fallback to index.html for SPA
app.get("/{*splat}", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/index.html"));
});

app.listen(PORT, () => {
  console.log(`\n  Intelligence Sentinel Dashboard`);
  console.log(`  http://localhost:${PORT}\n`);
});
