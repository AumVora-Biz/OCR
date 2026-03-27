/**
 * seed-dummy.js — Seed realistic scan data for dashboard development
 * Run: node src/seed-dummy.js
 */
require("dotenv").config();
const { createClient } = require("@supabase/supabase-js");
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

const now = new Date();
const yesterday = new Date(now - 86400000);
const twoDaysAgo = new Date(now - 2 * 86400000);

const products = [
  { product_id: "COMP-001", price_mrp: 2499, price_selling: 1799, protein_per_serving: "24g", serving_size: "30g", key_ingredients: ["Whey Protein Concentrate", "Cocoa Powder"], claims: ["No Amino Spiking", "Lab Tested"], certifications: ["FSSAI", "GMP"], rating: 4.3, review_count: 12450, flavor: "Unflavoured", veg_nonveg: "Veg", extraction_confidence: "high" },
  { product_id: "COMP-002", price_mrp: 2899, price_selling: 2299, protein_per_serving: "25g", serving_size: "32g", key_ingredients: ["Whey Protein Isolate", "DigeZyme", "Cocoa"], claims: ["Enhanced Absorption", "No Amino Spiking", "Labdoor USA Certified"], certifications: ["FSSAI", "Labdoor", "Informed Choice"], rating: 4.5, review_count: 34200, flavor: "Rich Chocolate", veg_nonveg: "Veg", extraction_confidence: "high" },
  { product_id: "COMP-003", price_mrp: 2199, price_selling: 1649, protein_per_serving: "22g", serving_size: "30g", key_ingredients: ["Whey Protein Concentrate", "Whey Protein Isolate"], claims: ["100% Whey", "No Added Sugar"], certifications: ["FSSAI", "GMP"], rating: 4.2, review_count: 8900, flavor: "Rich Milk Chocolate", veg_nonveg: "Veg", extraction_confidence: "high" },
  { product_id: "COMP-004", price_mrp: 4899, price_selling: 3473, protein_per_serving: "24g", serving_size: "30.4g", key_ingredients: ["Whey Protein Isolate", "Whey Protein Concentrate", "Whey Peptides"], claims: ["Gold Standard", "#1 Protein in the World"], certifications: ["FSSAI", "Informed Sport", "NSF"], rating: 4.7, review_count: 52100, flavor: "Double Rich Chocolate", veg_nonveg: "Veg", extraction_confidence: "high" },
  { product_id: "COMP-005", price_mrp: 2199, price_selling: 1599, protein_per_serving: "24g", serving_size: "34g", key_ingredients: ["Whey Protein Concentrate", "DigeZyme"], claims: ["Raw Whey", "Added Digestive Enzymes"], certifications: ["FSSAI"], rating: 4.2, review_count: 6700, flavor: "Chocolate", veg_nonveg: "Veg", extraction_confidence: "high" },
  { product_id: "COMP-006", price_mrp: 4599, price_selling: 3299, protein_per_serving: "24g", serving_size: "30.4g", key_ingredients: ["Whey Protein Isolate", "Whey Protein Concentrate", "Whey Peptides"], claims: ["Gold Standard", "RCB Edition"], certifications: ["FSSAI", "Informed Sport"], rating: 4.6, review_count: 1800, flavor: "Chocolate", veg_nonveg: "Veg", extraction_confidence: "high" },
  { product_id: "COMP-007", price_mrp: 2699, price_selling: 1886, protein_per_serving: "27g", serving_size: "30g", key_ingredients: ["Whey Protein Isolate", "DigeZyme"], claims: ["90% Protein", "Zero Fat"], certifications: ["FSSAI", "GMP"], rating: 4.3, review_count: 9400, flavor: "Chocolate", veg_nonveg: "Veg", extraction_confidence: "high" },
  { product_id: "COMP-008", price_mrp: 1799, price_selling: 1349, protein_per_serving: "24g", serving_size: "32g", key_ingredients: ["Whey Protein Concentrate"], claims: ["Raw Whey Concentrate", "No Amino Spiking"], certifications: ["FSSAI"], rating: 4.1, review_count: 4200, flavor: "Chocolate", veg_nonveg: "Veg", extraction_confidence: "medium" },
  { product_id: "COMP-009", price_mrp: 899, price_selling: 599, protein_per_serving: "0g", serving_size: "3g", key_ingredients: ["Creatine Monohydrate"], claims: ["Micronised", "CreAMP"], certifications: ["FSSAI", "Informed Choice"], rating: 4.4, review_count: 15600, flavor: "Unflavoured", veg_nonveg: "Veg", extraction_confidence: "high" },
  { product_id: "COMP-010", price_mrp: 1299, price_selling: 949, protein_per_serving: "0g", serving_size: "3g", key_ingredients: ["Creatine Monohydrate"], claims: ["Micronized", "Gold Standard Creatine"], certifications: ["FSSAI", "Informed Sport"], rating: 4.6, review_count: 8100, flavor: "Unflavoured", veg_nonveg: "Veg", extraction_confidence: "high" },
  { product_id: "COMP-011", price_mrp: 749, price_selling: 442, protein_per_serving: "0g", serving_size: "3g", key_ingredients: ["Creatine Monohydrate"], claims: ["Pure Creatine", "HPLC Tested"], certifications: ["FSSAI"], rating: 4.4, review_count: 11200, flavor: "Unflavoured", veg_nonveg: "Veg", extraction_confidence: "high" },
  { product_id: "COMP-012", price_mrp: 1599, price_selling: 1148, protein_per_serving: "0g", serving_size: "9g", key_ingredients: ["Caffeine", "Beta Alanine", "L-Citrulline", "Creatine"], claims: ["200mg Caffeine", "Explosive Energy"], certifications: ["FSSAI"], rating: 4.1, review_count: 3200, flavor: "Fruit Punch", veg_nonveg: "Veg", extraction_confidence: "medium" },
  { product_id: "COMP-013", price_mrp: 2499, price_selling: 1899, protein_per_serving: "0g", serving_size: "10.5g", key_ingredients: ["Caffeine", "Beta Alanine", "Creatine Monohydrate", "L-Citrulline"], claims: ["Gold Standard", "175mg Caffeine", "Naturally Flavored"], certifications: ["FSSAI", "Informed Sport"], rating: 4.3, review_count: 2100, flavor: "Fruit Punch", veg_nonveg: "Veg", extraction_confidence: "high" },
  { product_id: "COMP-014", price_mrp: 799, price_selling: 499, protein_per_serving: "0g", serving_size: "1 tablet", key_ingredients: ["Vitamin D3", "Vitamin B12", "Zinc", "Iron", "Ashwagandha", "Probiotics"], claims: ["42 Ingredients", "With Probiotics", "With Superfoods"], certifications: ["FSSAI"], rating: 4.2, review_count: 7800, flavor: null, veg_nonveg: "Veg", extraction_confidence: "high" },
  { product_id: "COMP-015", price_mrp: 599, price_selling: 379, protein_per_serving: "0g", serving_size: "1 tablet", key_ingredients: ["Vitamin D3", "Vitamin C", "Zinc", "Iron", "Vitamin B12", "Biotin"], claims: ["Multivitamin with Multimineral", "For Men & Women"], certifications: ["FSSAI"], rating: 4.1, review_count: 5400, flavor: null, veg_nonveg: "Veg", extraction_confidence: "high" },
];

const alerts = [
  { product_id: "COMP-002", alert_type: "price_drop", field_changed: "price_selling", old_value: "2399", new_value: "2299", change_percentage: -4.2, severity: "low" },
  { product_id: "COMP-004", alert_type: "price_drop", field_changed: "price_selling", old_value: "3699", new_value: "3473", change_percentage: -6.1, severity: "medium" },
  { product_id: "COMP-009", alert_type: "price_drop", field_changed: "price_selling", old_value: "649", new_value: "599", change_percentage: -7.7, severity: "medium" },
  { product_id: "COMP-011", alert_type: "price_drop", field_changed: "price_selling", old_value: "499", new_value: "442", change_percentage: -11.4, severity: "high" },
  { product_id: "COMP-005", alert_type: "new_claim", field_changed: "claims_added", old_value: null, new_value: "Added Digestive Enzymes", change_percentage: null, severity: "medium" },
  { product_id: "COMP-001", alert_type: "price_drop", field_changed: "price_selling", old_value: "1899", new_value: "1799", change_percentage: -5.3, severity: "low" },
  { product_id: "COMP-007", alert_type: "formulation_change", field_changed: "protein_per_serving", old_value: "26g", new_value: "27g", change_percentage: null, severity: "high" },
  { product_id: "COMP-012", alert_type: "price_increase", field_changed: "price_selling", old_value: "999", new_value: "1148", change_percentage: 14.9, severity: "high" },
];

async function seed() {
  const dates = [twoDaysAgo, yesterday, now];
  let inserted = 0;

  for (const date of dates) {
    const dayIdx = dates.indexOf(date);
    for (const p of products) {
      const priceMultiplier = dayIdx === 0 ? 1.05 : dayIdx === 1 ? 1.02 : 1;
      const ratingShift = dayIdx === 0 ? -0.1 : 0;

      const record = {
        product_id: p.product_id,
        scanned_at: date.toISOString(),
        price_mrp: p.price_mrp,
        price_selling: Math.round(p.price_selling * priceMultiplier),
        currency: "INR",
        protein_per_serving: p.protein_per_serving,
        serving_size: p.serving_size,
        key_ingredients: p.key_ingredients,
        claims: p.claims,
        certifications: p.certifications,
        rating: Math.round((p.rating + ratingShift) * 10) / 10,
        review_count: p.review_count,
        flavor: p.flavor,
        veg_nonveg: p.veg_nonveg,
        extraction_confidence: p.extraction_confidence,
        raw_response: p,
      };

      const { error } = await sb.from("scan_history").insert(record);
      if (error) {
        console.error("Scan insert error:", p.product_id, error.message);
      } else {
        inserted++;
      }
    }
  }

  // Insert alerts for today
  let alertCount = 0;
  for (const alert of alerts) {
    const { error } = await sb.from("scan_alerts").insert({
      ...alert,
      detected_at: now.toISOString(),
    });
    if (error) {
      console.error("Alert insert error:", alert.product_id, error.message);
    } else {
      alertCount++;
    }
  }

  console.log(`Seeded ${inserted} scan records across 3 days`);
  console.log(`Seeded ${alertCount} alerts for today`);
}

seed().catch(console.error);
