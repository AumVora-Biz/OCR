/**
 * diff.js — Change detection engine
 * 
 * Compares today's scan with the most recent previous scan for a product.
 * Generates alerts for significant changes in price, ingredients, claims, etc.
 */

// Price change thresholds
const PRICE_CHANGE_THRESHOLD = 3; // Alert if price changes more than 3%
const RATING_CHANGE_THRESHOLD = 0.3; // Alert if rating changes more than 0.3 stars

/**
 * Compare two scan results and return an array of detected changes
 */
function detectChanges(currentScan, previousScan) {
  if (!previousScan) return []; // First scan — nothing to compare

  const changes = [];

  // ── Price changes ──
  if (currentScan.price_selling && previousScan.price_selling) {
    const priceDiff = currentScan.price_selling - previousScan.price_selling;
    const pctChange = (priceDiff / previousScan.price_selling) * 100;

    if (Math.abs(pctChange) >= PRICE_CHANGE_THRESHOLD) {
      changes.push({
        alert_type: priceDiff < 0 ? "price_drop" : "price_increase",
        field_changed: "price_selling",
        old_value: String(previousScan.price_selling),
        new_value: String(currentScan.price_selling),
        change_percentage: Math.round(pctChange * 10) / 10,
        severity: Math.abs(pctChange) >= 15 ? "high" : Math.abs(pctChange) >= 7 ? "medium" : "low",
      });
    }
  }

  // MRP change
  if (currentScan.price_mrp && previousScan.price_mrp && currentScan.price_mrp !== previousScan.price_mrp) {
    const pctChange = ((currentScan.price_mrp - previousScan.price_mrp) / previousScan.price_mrp) * 100;
    changes.push({
      alert_type: pctChange < 0 ? "price_drop" : "price_increase",
      field_changed: "price_mrp",
      old_value: String(previousScan.price_mrp),
      new_value: String(currentScan.price_mrp),
      change_percentage: Math.round(pctChange * 10) / 10,
      severity: "medium",
    });
  }

  // ── Ingredient changes ──
  const oldIngredients = (previousScan.key_ingredients || []).map((i) => i.toLowerCase().trim());
  const newIngredients = (currentScan.key_ingredients || []).map((i) => i.toLowerCase().trim());

  const addedIngredients = newIngredients.filter((i) => !oldIngredients.includes(i));
  const removedIngredients = oldIngredients.filter((i) => !newIngredients.includes(i));

  if (addedIngredients.length > 0) {
    changes.push({
      alert_type: "ingredient_change",
      field_changed: "key_ingredients_added",
      old_value: null,
      new_value: addedIngredients.join(", "),
      change_percentage: null,
      severity: "high",
    });
  }

  if (removedIngredients.length > 0) {
    changes.push({
      alert_type: "ingredient_change",
      field_changed: "key_ingredients_removed",
      old_value: removedIngredients.join(", "),
      new_value: null,
      change_percentage: null,
      severity: "high",
    });
  }

  // ── Claims changes ──
  const oldClaims = (previousScan.claims || []).map((c) => c.toLowerCase().trim());
  const newClaims = (currentScan.claims || []).map((c) => c.toLowerCase().trim());

  const addedClaims = newClaims.filter((c) => !oldClaims.includes(c));
  const removedClaims = oldClaims.filter((c) => !newClaims.includes(c));

  if (addedClaims.length > 0) {
    changes.push({
      alert_type: "new_claim",
      field_changed: "claims_added",
      old_value: null,
      new_value: addedClaims.join(", "),
      change_percentage: null,
      severity: "medium",
    });
  }

  if (removedClaims.length > 0) {
    changes.push({
      alert_type: "claim_removed",
      field_changed: "claims_removed",
      old_value: removedClaims.join(", "),
      new_value: null,
      change_percentage: null,
      severity: "medium",
    });
  }

  // ── Rating change ──
  if (currentScan.rating && previousScan.rating) {
    const ratingDiff = Math.abs(currentScan.rating - previousScan.rating);
    if (ratingDiff >= RATING_CHANGE_THRESHOLD) {
      changes.push({
        alert_type: currentScan.rating < previousScan.rating ? "rating_drop" : "rating_increase",
        field_changed: "rating",
        old_value: String(previousScan.rating),
        new_value: String(currentScan.rating),
        change_percentage: null,
        severity: ratingDiff >= 0.5 ? "high" : "medium",
      });
    }
  }

  // ── Protein content change ──
  if (currentScan.protein_per_serving && previousScan.protein_per_serving &&
      currentScan.protein_per_serving !== previousScan.protein_per_serving) {
    changes.push({
      alert_type: "formulation_change",
      field_changed: "protein_per_serving",
      old_value: previousScan.protein_per_serving,
      new_value: currentScan.protein_per_serving,
      change_percentage: null,
      severity: "high",
    });
  }

  return changes;
}

module.exports = { detectChanges };
