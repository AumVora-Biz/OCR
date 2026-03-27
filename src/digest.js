/**
 * digest.js — Daily competitive intelligence email digest
 * 
 * Reads today's scans and alerts from Supabase, builds a professional
 * HTML email, and sends via Gmail SMTP.
 * 
 * Usage: node src/digest.js
 */

const nodemailer = require("nodemailer");
const { getTodaysScans, getTodaysAlerts } = require("./db");
require("dotenv").config();

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

function formatDate(date) {
  return new Date(date).toLocaleDateString("en-IN", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
}

function buildAlertRow(alert) {
  const severityColors = { high: "#DC2626", medium: "#D97706", low: "#059669" };
  const color = severityColors[alert.severity] || "#64748B";
  const compName = alert.competitors?.competitor_name || "Unknown";
  const prodName = alert.competitors?.product_name || "";

  let detail = "";
  if (alert.alert_type === "price_drop" || alert.alert_type === "price_increase") {
    const arrow = alert.alert_type === "price_drop" ? "↓" : "↑";
    detail = `${alert.field_changed}: ₹${alert.old_value} → ₹${alert.new_value} (${alert.change_percentage > 0 ? "+" : ""}${alert.change_percentage}%) ${arrow}`;
  } else if (alert.alert_type === "ingredient_change") {
    detail = alert.old_value
      ? `Removed: ${alert.old_value}`
      : `Added: ${alert.new_value}`;
  } else if (alert.alert_type === "new_claim") {
    detail = `New claim: ${alert.new_value}`;
  } else if (alert.alert_type === "formulation_change") {
    detail = `${alert.field_changed}: ${alert.old_value} → ${alert.new_value}`;
  } else {
    detail = `${alert.field_changed}: ${alert.old_value || "—"} → ${alert.new_value || "—"}`;
  }

  return `
    <tr>
      <td style="padding:10px 14px;border-bottom:1px solid #E2E8F0;">
        <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${color};margin-right:8px;"></span>
        <strong>${compName}</strong> — ${prodName}
      </td>
      <td style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#334155;font-size:13px;">${detail}</td>
      <td style="padding:10px 14px;border-bottom:1px solid #E2E8F0;">
        <span style="background:${color}15;color:${color};padding:2px 8px;border-radius:10px;font-size:11px;font-weight:600;">${alert.severity.toUpperCase()}</span>
      </td>
    </tr>`;
}

function buildScanSummaryRow(scan) {
  const compName = scan.competitors?.competitor_name || "Unknown";
  const prodName = scan.competitors?.product_name || "";
  const price = scan.price_selling ? `₹${scan.price_selling}` : "—";
  const protein = scan.protein_per_serving || "—";
  const confidence = scan.extraction_confidence || "—";

  return `
    <tr>
      <td style="padding:8px 14px;border-bottom:1px solid #E2E8F0;font-size:13px;"><strong>${compName}</strong></td>
      <td style="padding:8px 14px;border-bottom:1px solid #E2E8F0;font-size:13px;">${prodName}</td>
      <td style="padding:8px 14px;border-bottom:1px solid #E2E8F0;font-size:13px;font-weight:600;">${price}</td>
      <td style="padding:8px 14px;border-bottom:1px solid #E2E8F0;font-size:13px;">${protein}</td>
      <td style="padding:8px 14px;border-bottom:1px solid #E2E8F0;font-size:13px;">${confidence}</td>
    </tr>`;
}

function buildEmailHTML(scans, alerts) {
  const today = formatDate(new Date());
  const totalScanned = scans.length;
  const totalAlerts = alerts.length;
  const highAlerts = alerts.filter((a) => a.severity === "high").length;
  const priceChanges = alerts.filter((a) => a.alert_type === "price_drop" || a.alert_type === "price_increase").length;

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#F8FAFC;">
  <div style="max-width:680px;margin:0 auto;background:#FFFFFF;">
    
    <!-- Header -->
    <div style="background:#0F172A;padding:28px 32px;">
      <h1 style="margin:0;color:#FFFFFF;font-size:20px;font-weight:600;">Competitor Intelligence Digest</h1>
      <p style="margin:6px 0 0;color:#94A3B8;font-size:13px;">${today}</p>
    </div>

    <!-- Stats Bar -->
    <div style="display:flex;background:#F1F5F9;padding:16px 32px;gap:32px;">
      <div>
        <div style="font-size:24px;font-weight:700;color:#0F172A;">${totalScanned}</div>
        <div style="font-size:11px;color:#64748B;text-transform:uppercase;letter-spacing:0.5px;">Products scanned</div>
      </div>
      <div>
        <div style="font-size:24px;font-weight:700;color:${totalAlerts > 0 ? "#D97706" : "#059669"};">${totalAlerts}</div>
        <div style="font-size:11px;color:#64748B;text-transform:uppercase;letter-spacing:0.5px;">Alerts detected</div>
      </div>
      <div>
        <div style="font-size:24px;font-weight:700;color:${highAlerts > 0 ? "#DC2626" : "#059669"};">${highAlerts}</div>
        <div style="font-size:11px;color:#64748B;text-transform:uppercase;letter-spacing:0.5px;">High severity</div>
      </div>
      <div>
        <div style="font-size:24px;font-weight:700;color:#0891B2;">${priceChanges}</div>
        <div style="font-size:11px;color:#64748B;text-transform:uppercase;letter-spacing:0.5px;">Price changes</div>
      </div>
    </div>

    ${alerts.length > 0 ? `
    <!-- Alerts Section -->
    <div style="padding:24px 32px;">
      <h2 style="margin:0 0 16px;font-size:16px;color:#0F172A;">Alerts</h2>
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr style="background:#F8FAFC;">
            <th style="padding:8px 14px;text-align:left;font-size:11px;color:#64748B;text-transform:uppercase;border-bottom:2px solid #E2E8F0;">Product</th>
            <th style="padding:8px 14px;text-align:left;font-size:11px;color:#64748B;text-transform:uppercase;border-bottom:2px solid #E2E8F0;">Change</th>
            <th style="padding:8px 14px;text-align:left;font-size:11px;color:#64748B;text-transform:uppercase;border-bottom:2px solid #E2E8F0;">Severity</th>
          </tr>
        </thead>
        <tbody>
          ${alerts.map(buildAlertRow).join("")}
        </tbody>
      </table>
    </div>
    ` : `
    <div style="padding:24px 32px;">
      <div style="background:#D1FAE5;padding:16px;border-radius:8px;color:#059669;font-size:14px;">
        No changes detected today. All competitor products are stable.
      </div>
    </div>
    `}

    <!-- Scan Summary -->
    <div style="padding:24px 32px;">
      <h2 style="margin:0 0 16px;font-size:16px;color:#0F172A;">Today's scan results</h2>
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr style="background:#F8FAFC;">
            <th style="padding:8px 14px;text-align:left;font-size:11px;color:#64748B;text-transform:uppercase;border-bottom:2px solid #E2E8F0;">Brand</th>
            <th style="padding:8px 14px;text-align:left;font-size:11px;color:#64748B;text-transform:uppercase;border-bottom:2px solid #E2E8F0;">Product</th>
            <th style="padding:8px 14px;text-align:left;font-size:11px;color:#64748B;text-transform:uppercase;border-bottom:2px solid #E2E8F0;">Price</th>
            <th style="padding:8px 14px;text-align:left;font-size:11px;color:#64748B;text-transform:uppercase;border-bottom:2px solid #E2E8F0;">Protein</th>
            <th style="padding:8px 14px;text-align:left;font-size:11px;color:#64748B;text-transform:uppercase;border-bottom:2px solid #E2E8F0;">Confidence</th>
          </tr>
        </thead>
        <tbody>
          ${scans.map(buildScanSummaryRow).join("")}
        </tbody>
      </table>
    </div>

    <!-- Footer -->
    <div style="background:#F8FAFC;padding:20px 32px;text-align:center;">
      <p style="margin:0;font-size:12px;color:#94A3B8;">
        Powered by AI Competitor Intelligence Scanner — Gemini 2.5 Flash Vision AI<br>
        Zero-cost competitive intelligence for D2C Fitness & Nutrition brands
      </p>
    </div>

  </div>
</body>
</html>`;
}

async function sendDigest() {
  console.log("=== Building Daily Digest ===\n");

  const scans = await getTodaysScans();
  const alerts = await getTodaysAlerts();

  console.log(`Scans today: ${scans.length}`);
  console.log(`Alerts today: ${alerts.length}`);

  if (scans.length === 0) {
    console.log("No scans found for today. Run the scanner first.");
    return;
  }

  const html = buildEmailHTML(scans, alerts);
  const recipients = process.env.DIGEST_RECIPIENTS || process.env.GMAIL_USER;

  const info = await transporter.sendMail({
    from: `"Competitor Intel Scanner" <${process.env.GMAIL_USER}>`,
    to: recipients,
    subject: `Competitor Intel Digest — ${alerts.length} alerts | ${scans.length} products scanned`,
    html: html,
  });

  console.log(`\nDigest sent: ${info.messageId}`);
  console.log(`Recipients: ${recipients}`);
}

// Run directly
if (require.main === module) {
  sendDigest().catch(console.error);
}

module.exports = { sendDigest, buildEmailHTML };
