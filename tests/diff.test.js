const { detectChanges } = require("../src/diff");
const assert = require("node:assert");
const { describe, it } = require("node:test");

describe("detectChanges", () => {
  it("returns empty array for first scan (no previous)", () => {
    const current = { price_selling: 1999, rating: 4.5 };
    assert.deepStrictEqual(detectChanges(current, null), []);
  });

  it("returns empty array when nothing changed", () => {
    const scan = { price_selling: 1999, price_mrp: 2499, rating: 4.5, key_ingredients: ["whey"], claims: ["tested"] };
    assert.deepStrictEqual(detectChanges(scan, scan), []);
  });

  // Price changes
  it("detects price drop above threshold", () => {
    const prev = { price_selling: 2000 };
    const curr = { price_selling: 1800 }; // -10%
    const changes = detectChanges(curr, prev);
    assert.strictEqual(changes.length, 1);
    assert.strictEqual(changes[0].alert_type, "price_drop");
    assert.strictEqual(changes[0].severity, "medium"); // 10% is medium
    assert.strictEqual(changes[0].change_percentage, -10);
  });

  it("detects price increase above threshold", () => {
    const prev = { price_selling: 1000 };
    const curr = { price_selling: 1200 }; // +20%
    const changes = detectChanges(curr, prev);
    assert.strictEqual(changes[0].alert_type, "price_increase");
    assert.strictEqual(changes[0].severity, "high"); // 20% is high
  });

  it("ignores price change below 3% threshold", () => {
    const prev = { price_selling: 1000 };
    const curr = { price_selling: 1020 }; // +2%
    const changes = detectChanges(curr, prev);
    assert.strictEqual(changes.length, 0);
  });

  it("classifies price severity correctly (low < 7% < medium < 15% < high)", () => {
    // Low: 4%
    const low = detectChanges({ price_selling: 960 }, { price_selling: 1000 });
    assert.strictEqual(low[0].severity, "low");

    // Medium: 10%
    const med = detectChanges({ price_selling: 900 }, { price_selling: 1000 });
    assert.strictEqual(med[0].severity, "medium");

    // High: 20%
    const high = detectChanges({ price_selling: 800 }, { price_selling: 1000 });
    assert.strictEqual(high[0].severity, "high");
  });

  // MRP changes
  it("detects MRP change", () => {
    const prev = { price_mrp: 2499 };
    const curr = { price_mrp: 2999 };
    const changes = detectChanges(curr, prev);
    assert.strictEqual(changes.length, 1);
    assert.strictEqual(changes[0].field_changed, "price_mrp");
  });

  // Ingredient changes
  it("detects added ingredients", () => {
    const prev = { key_ingredients: ["Whey", "Cocoa"] };
    const curr = { key_ingredients: ["Whey", "Cocoa", "DigeZyme"] };
    const changes = detectChanges(curr, prev);
    assert.strictEqual(changes.length, 1);
    assert.strictEqual(changes[0].alert_type, "ingredient_change");
    assert.strictEqual(changes[0].field_changed, "key_ingredients_added");
    assert.ok(changes[0].new_value.includes("digezyme"));
    assert.strictEqual(changes[0].severity, "high");
  });

  it("detects removed ingredients", () => {
    const prev = { key_ingredients: ["Whey", "Cocoa", "Soy"] };
    const curr = { key_ingredients: ["Whey", "Cocoa"] };
    const changes = detectChanges(curr, prev);
    assert.strictEqual(changes[0].field_changed, "key_ingredients_removed");
    assert.ok(changes[0].old_value.includes("soy"));
  });

  // Claims changes
  it("detects new claims", () => {
    const prev = { claims: ["Lab Tested"] };
    const curr = { claims: ["Lab Tested", "NSF Certified"] };
    const changes = detectChanges(curr, prev);
    assert.strictEqual(changes[0].alert_type, "new_claim");
    assert.strictEqual(changes[0].severity, "medium");
  });

  it("detects removed claims", () => {
    const prev = { claims: ["Lab Tested", "Organic"] };
    const curr = { claims: ["Lab Tested"] };
    const changes = detectChanges(curr, prev);
    assert.strictEqual(changes[0].alert_type, "claim_removed");
  });

  // Rating changes
  it("detects rating drop above threshold", () => {
    const prev = { rating: 4.5 };
    const curr = { rating: 4.0 };
    const changes = detectChanges(curr, prev);
    assert.strictEqual(changes[0].alert_type, "rating_drop");
    assert.strictEqual(changes[0].severity, "high"); // 0.5 is high
  });

  it("ignores small rating changes below 0.3 threshold", () => {
    const prev = { rating: 4.5 };
    const curr = { rating: 4.3 };
    assert.strictEqual(detectChanges(curr, prev).length, 0);
  });

  // Protein changes
  it("detects protein per serving change", () => {
    const prev = { protein_per_serving: "24g" };
    const curr = { protein_per_serving: "27g" };
    const changes = detectChanges(curr, prev);
    assert.strictEqual(changes[0].alert_type, "formulation_change");
    assert.strictEqual(changes[0].severity, "high");
  });

  // Multiple changes at once
  it("detects multiple simultaneous changes", () => {
    const prev = { price_selling: 2000, rating: 4.5, claims: ["Tested"] };
    const curr = { price_selling: 1500, rating: 3.9, claims: ["Tested", "New Badge"] };
    const changes = detectChanges(curr, prev);
    assert.ok(changes.length >= 3); // price + rating + claim
  });

  // Edge cases
  it("handles null/undefined fields gracefully", () => {
    const prev = { price_selling: null, key_ingredients: null, claims: undefined };
    const curr = { price_selling: 1999, key_ingredients: ["Whey"], claims: ["Tested"] };
    // Should not throw
    const changes = detectChanges(curr, prev);
    assert.ok(Array.isArray(changes));
  });
});
