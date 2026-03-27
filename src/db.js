const { createClient } = require("@supabase/supabase-js");
require("dotenv").config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

// ── COMPETITORS TABLE ──

async function getActiveCompetitors() {
  const { data, error } = await supabase
    .from("competitors")
    .select("*")
    .eq("is_active", true)
    .order("product_id");
  if (error) throw new Error(`Failed to fetch competitors: ${error.message}`);
  return data;
}

async function updateCompetitorImages(productId, frontUrl, nutritionUrl) {
  const { error } = await supabase
    .from("competitors")
    .update({
      image_url_front: frontUrl,
      image_url_nutrition: nutritionUrl,
    })
    .eq("product_id", productId);
  if (error) throw new Error(`Failed to update images for ${productId}: ${error.message}`);
}

async function markScanned(productId) {
  const { error } = await supabase
    .from("competitors")
    .update({ last_scanned_at: new Date().toISOString() })
    .eq("product_id", productId);
  if (error) console.error(`Failed to mark ${productId} as scanned:`, error.message);
}

// ── SCAN HISTORY TABLE ──

async function insertScan(scanData) {
  const { data, error } = await supabase
    .from("scan_history")
    .insert(scanData)
    .select()
    .single();
  if (error) throw new Error(`Failed to insert scan: ${error.message}`);
  return data;
}

async function getLatestScan(productId) {
  const { data, error } = await supabase
    .from("scan_history")
    .select("*")
    .eq("product_id", productId)
    .order("scanned_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Failed to get latest scan for ${productId}: ${error.message}`);
  return data;
}

async function getTodaysScans() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const { data, error } = await supabase
    .from("scan_history")
    .select("*, competitors!inner(competitor_name, product_name, category)")
    .gte("scanned_at", today.toISOString())
    .order("scanned_at", { ascending: false });
  if (error) throw new Error(`Failed to get today's scans: ${error.message}`);
  return data;
}

async function getPriceHistory(productId, days = 30) {
  const since = new Date();
  since.setDate(since.getDate() - days);
  const { data, error } = await supabase
    .from("scan_history")
    .select("scanned_at, price_selling, price_mrp, rating")
    .eq("product_id", productId)
    .gte("scanned_at", since.toISOString())
    .order("scanned_at", { ascending: true });
  if (error) throw new Error(`Failed to get price history: ${error.message}`);
  return data;
}

// ── ALERTS TABLE ──

async function insertAlert(alertData) {
  const { data, error } = await supabase
    .from("scan_alerts")
    .insert(alertData)
    .select()
    .single();
  if (error) throw new Error(`Failed to insert alert: ${error.message}`);
  return data;
}

async function getTodaysAlerts() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const { data, error } = await supabase
    .from("scan_alerts")
    .select("*, competitors!inner(competitor_name, product_name, category)")
    .gte("detected_at", today.toISOString())
    .order("detected_at", { ascending: false });
  if (error) throw new Error(`Failed to get today's alerts: ${error.message}`);
  return data;
}

async function getRecentAlerts(days = 7) {
  const since = new Date();
  since.setDate(since.getDate() - days);
  const { data, error } = await supabase
    .from("scan_alerts")
    .select("*, competitors!inner(competitor_name, product_name, category)")
    .gte("detected_at", since.toISOString())
    .order("detected_at", { ascending: false });
  if (error) throw new Error(`Failed to get recent alerts: ${error.message}`);
  return data;
}

// ── ANALYTICS QUERIES ──

async function getCategoryPricing(category) {
  const { data, error } = await supabase.rpc("get_latest_prices_by_category", {
    cat: category,
  });
  // Fallback if RPC doesn't exist — use raw query via scan_history
  if (error) {
    const { data: fallback, error: fbError } = await supabase
      .from("scan_history")
      .select("product_id, price_selling, price_mrp, scanned_at, competitors!inner(competitor_name, product_name, category)")
      .eq("competitors.category", category)
      .order("scanned_at", { ascending: false });
    if (fbError) throw new Error(`Failed to get category pricing: ${fbError.message}`);
    // Deduplicate to latest scan per product
    const latest = {};
    for (const row of fallback || []) {
      if (!latest[row.product_id]) latest[row.product_id] = row;
    }
    return Object.values(latest);
  }
  return data;
}

module.exports = {
  supabase,
  getActiveCompetitors,
  updateCompetitorImages,
  markScanned,
  insertScan,
  getLatestScan,
  getTodaysScans,
  getPriceHistory,
  insertAlert,
  getTodaysAlerts,
  getRecentAlerts,
  getCategoryPricing,
};
