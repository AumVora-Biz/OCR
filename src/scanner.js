/**
 * scanner.js — Main entry point for the Competitor Intelligence Scanner
 * 
 * Orchestrates the full pipeline:
 *   1. Read active competitors from Supabase
 *   2. Fetch product images
 *   3. Send to Gemini Vision for extraction
 *   4. Compare with previous scan (change detection)
 *   5. Log results and alerts to Supabase
 *   6. Send daily digest email
 * 
 * Usage:
 *   node src/scanner.js          # Start cron scheduler (runs daily)
 *   node src/scanner.js --once   # Run one full scan cycle immediately
 */

const cron = require("node-cron");
const nodemailer = require("nodemailer");
const { getActiveCompetitors, getLatestScan, insertScan, insertAlert, markScanned } = require("./db");
const { extractProductData } = require("./vision");
const { detectChanges } = require("./diff");
const { sendDigest } = require("./digest");
require("dotenv").config();

async function sendFailureAlert(error, context = "scan") {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) return;
  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
    });
    const recipients = process.env.DIGEST_RECIPIENTS || process.env.GMAIL_USER;
    await transporter.sendMail({
      from: `"Sentinel ALERT" <${process.env.GMAIL_USER}>`,
      to: recipients,
      subject: `[SCANNER FAILURE] ${context} crashed at ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`,
      html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;background:#1a1a2e;color:#e4e1e9;padding:32px;border-radius:12px;">
        <h2 style="color:#ff4444;margin:0 0 16px;">Scanner Failure Alert</h2>
        <p style="color:#bcc9cd;font-size:14px;">The competitor intelligence scanner encountered a fatal error.</p>
        <div style="background:#0a0a0f;padding:16px;border-radius:8px;margin:16px 0;font-family:monospace;font-size:13px;color:#ffb4ab;white-space:pre-wrap;">${error.stack || error.message || String(error)}</div>
        <p style="color:#bcc9cd;font-size:13px;">Context: <strong>${context}</strong><br>Time: ${new Date().toISOString()}</p>
        <p style="color:#64748b;font-size:11px;margin-top:24px;">This is an automated alert from the Competitor Intelligence Scanner.</p>
      </div>`,
    });
    console.error("  Failure alert email sent to:", recipients);
  } catch (emailErr) {
    console.error("  Could not send failure alert:", emailErr.message);
  }
}

async function scanProduct(competitor) {
  const productLabel = `${competitor.competitor_name} — ${competitor.product_name}`;
  console.log(`\n  Scanning: ${productLabel}`);

  // Skip if no image URLs
  if (!competitor.image_url_front) {
    console.log(`    Skipping — no image URLs. Run: npm run onboard`);
    return null;
  }

  try {
    // Step 1: Extract data using Gemini Vision
    const extracted = await extractProductData(
      competitor.image_url_front,
      competitor.image_url_nutrition
    );

    if (!extracted || extracted.extraction_confidence === "low") {
      console.log(`    Low confidence extraction — logging but skipping alerts`);
    }

    // Step 2: Get previous scan for comparison
    const previousScan = await getLatestScan(competitor.product_id);

    // Step 3: Detect changes
    const changes = detectChanges(extracted, previousScan);
    if (changes.length > 0) {
      console.log(`    ${changes.length} change(s) detected!`);
      changes.forEach((c) => {
        console.log(`      ${c.alert_type}: ${c.field_changed} ${c.old_value || ""} → ${c.new_value || ""}`);
      });
    } else if (previousScan) {
      console.log(`    No changes since last scan`);
    } else {
      console.log(`    First scan — baseline recorded`);
    }

    // Step 4: Save scan to history
    const scanRecord = {
      product_id: competitor.product_id,
      scanned_at: new Date().toISOString(),
      price_mrp: extracted.price_mrp,
      price_selling: extracted.price_selling,
      currency: extracted.currency || "INR",
      protein_per_serving: extracted.protein_per_serving,
      serving_size: extracted.serving_size,
      key_ingredients: extracted.key_ingredients || [],
      claims: extracted.claims || [],
      certifications: extracted.certifications || [],
      rating: extracted.rating,
      review_count: extracted.review_count,
      flavor: extracted.flavor,
      veg_nonveg: extracted.veg_nonveg,
      extraction_confidence: extracted.extraction_confidence || "medium",
      raw_response: extracted,
    };

    await insertScan(scanRecord);

    // Step 5: Save alerts (only if not first scan and confidence isn't low)
    if (previousScan && extracted.extraction_confidence !== "low") {
      for (const change of changes) {
        await insertAlert({
          product_id: competitor.product_id,
          detected_at: new Date().toISOString(),
          ...change,
        });
      }
    }

    // Step 6: Mark as scanned
    await markScanned(competitor.product_id);

    return { product_id: competitor.product_id, changes: changes.length, confidence: extracted.extraction_confidence };
  } catch (err) {
    console.error(`    Error scanning ${productLabel}: ${err.message}`);
    return null;
  }
}

async function runFullScan() {
  const startTime = Date.now();
  console.log("╔══════════════════════════════════════════════╗");
  console.log("║   COMPETITOR INTELLIGENCE SCANNER — RUNNING  ║");
  console.log("╚══════════════════════════════════════════════╝");
  console.log(`  Time: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`);

  const competitors = await getActiveCompetitors();
  console.log(`  Active products: ${competitors.length}`);

  let scanned = 0;
  let alertsTotal = 0;
  let errors = 0;

  for (const comp of competitors) {
    const result = await scanProduct(comp);
    if (result) {
      scanned++;
      alertsTotal += result.changes;
    } else {
      errors++;
    }

    // Respectful delay between API calls (Gemini free tier rate limits)
    await new Promise((r) => setTimeout(r, 2000));
  }

  const duration = Math.round((Date.now() - startTime) / 1000);

  console.log("\n══════════════════════════════════════════════");
  console.log(`  SCAN COMPLETE`);
  console.log(`  Products scanned: ${scanned}/${competitors.length}`);
  console.log(`  Alerts generated: ${alertsTotal}`);
  console.log(`  Errors: ${errors}`);
  console.log(`  Duration: ${duration}s`);
  console.log("══════════════════════════════════════════════\n");

  // Send digest email
  try {
    if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
      await sendDigest();
    } else {
      console.log("  Email not configured — skipping digest. Set GMAIL_USER and GMAIL_APP_PASSWORD in .env");
    }
  } catch (emailErr) {
    console.error(`  Digest email failed: ${emailErr.message}`);
  }

  return { scanned, alertsTotal, errors, duration };
}

// ── Entry point ──
const args = process.argv.slice(2);

if (args.includes("--once")) {
  // Single run mode
  runFullScan()
    .then((stats) => {
      console.log("Single scan complete. Exiting.");
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("Scan failed:", err);
      await sendFailureAlert(err, "single-run scan");
      process.exit(1);
    });
} else {
  // Cron mode
  const schedule = process.env.SCAN_CRON || "0 6 * * *";
  console.log(`Competitor Intelligence Scanner — Cron mode`);
  console.log(`Schedule: ${schedule} (IST)`);
  console.log(`Waiting for next scheduled run... (or use --once for immediate scan)\n`);

  cron.schedule(schedule, () => {
    runFullScan().catch(async (err) => {
      console.error("Scheduled scan failed:", err);
      await sendFailureAlert(err, "scheduled cron scan");
    });
  }, {
    timezone: "Asia/Kolkata",
  });

  // Keep process alive
  process.on("SIGINT", () => {
    console.log("\nScanner stopped.");
    process.exit(0);
  });
}

module.exports = { runFullScan, scanProduct };
