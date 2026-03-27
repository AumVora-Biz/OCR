const assert = require("node:assert");
const { describe, it, mock } = require("node:test");

describe("vision module", () => {
  it("exports required functions", () => {
    const vision = require("../src/vision");
    assert.strictEqual(typeof vision.extractFromImage, "function");
    assert.strictEqual(typeof vision.extractProductData, "function");
    assert.strictEqual(typeof vision.fetchImageAsBase64, "function");
  });

  it("fetchImageAsBase64 throws on bad URL", async () => {
    const { fetchImageAsBase64 } = require("../src/vision");
    await assert.rejects(
      () => fetchImageAsBase64("https://example.com/nonexistent-image-404.jpg"),
      (err) => {
        assert.ok(err.message.includes("fetch failed") || err.message.includes("404") || err.message.includes("error"),
          `Expected fetch error, got: ${err.message}`);
        return true;
      }
    );
  });

  it("extraction prompt contains required JSON fields", () => {
    // Read the source to verify the prompt structure
    const fs = require("fs");
    const path = require("path");
    const src = fs.readFileSync(path.join(__dirname, "../src/vision.js"), "utf8");

    const requiredFields = [
      "product_name",
      "brand",
      "price_mrp",
      "price_selling",
      "protein_per_serving",
      "key_ingredients",
      "claims",
      "certifications",
      "rating",
      "extraction_confidence",
    ];

    for (const field of requiredFields) {
      assert.ok(src.includes(`"${field}"`), `Extraction prompt missing field: ${field}`);
    }
  });

  it("extractProductData handles missing front URL", async () => {
    const { extractProductData } = require("../src/vision");
    // Should not throw when front URL is null
    const result = await extractProductData(null, null);
    assert.ok(typeof result === "object");
  });
});
