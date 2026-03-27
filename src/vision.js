/**
 * vision.js — Gemini 2.5 Flash Vision API integration
 * 
 * Takes a product image (as buffer or URL) and extracts structured
 * competitive intelligence data: price, ingredients, claims, certifications.
 */

const { GoogleGenerativeAI } = require("@google/generative-ai");
require("dotenv").config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

const EXTRACTION_PROMPT = `You are a competitive intelligence analyst for a D2C fitness & nutrition company.

Analyze this supplement product image carefully. Extract ALL visible information and return ONLY a valid JSON object with these fields:

{
  "product_name": "full product name visible on packaging",
  "brand": "brand name",
  "price_mrp": null or number (MRP/retail price if visible),
  "price_selling": null or number (current selling price if visible),
  "currency": "INR" or "USD",
  "weight_quantity": "e.g. 1kg, 2.2 lbs, 500g",
  "protein_per_serving": "e.g. 24g" or null,
  "serving_size": "e.g. 30g, 1 scoop (36g)" or null,
  "servings_per_container": null or number,
  "key_ingredients": ["list", "of", "main", "ingredients", "visible"],
  "claims": ["Sugar Free", "No Amino Spiking", "ISO Certified", "Labdoor Tested", etc.],
  "certifications": ["FSSAI", "GMP", "NSF", "Informed Sport", "Labdoor", etc.],
  "rating": null or number (star rating if visible),
  "review_count": null or number,
  "flavor": "Chocolate" or "Unflavoured" or null,
  "veg_nonveg": "Veg" or "Non-Veg" or null,
  "extraction_confidence": "high" if most fields extracted, "medium" if partial, "low" if mostly unreadable
}

Rules:
1. Return ONLY the JSON object. No explanation, no markdown fences, no extra text.
2. If a field is not visible in the image, set it to null (or empty array for arrays).
3. For prices: extract the number only (e.g., 1899 not "Rs. 1,899").
4. For ingredients: list what you can read from the supplement facts panel or ingredient list.
5. For claims: extract any marketing claims, certifications, or badges visible on the label.
6. Be precise — wrong data is worse than null.`;

/**
 * Fetch an image from URL and return as base64
 */
async function fetchImageAsBase64(imageUrl) {
  const response = await fetch(imageUrl, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    },
  });
  if (!response.ok) throw new Error(`Image fetch failed: HTTP ${response.status}`);
  const buffer = await response.arrayBuffer();
  return Buffer.from(buffer).toString("base64");
}

/**
 * Extract product data from a single image URL using Gemini Vision
 */
async function extractFromImage(imageUrl) {
  const base64 = await fetchImageAsBase64(imageUrl);

  const result = await model.generateContent([
    {
      inlineData: {
        mimeType: "image/jpeg",
        data: base64,
      },
    },
    { text: EXTRACTION_PROMPT },
  ]);

  const responseText = result.response.text();

  // Clean the response — strip markdown fences if present
  const cleaned = responseText
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (parseErr) {
    console.error("Failed to parse Gemini response:", cleaned.substring(0, 200));
    return {
      product_name: null,
      brand: null,
      price_mrp: null,
      price_selling: null,
      currency: "INR",
      weight_quantity: null,
      protein_per_serving: null,
      serving_size: null,
      servings_per_container: null,
      key_ingredients: [],
      claims: [],
      certifications: [],
      rating: null,
      review_count: null,
      flavor: null,
      veg_nonveg: null,
      extraction_confidence: "low",
    };
  }
}

/**
 * Extract from both front and nutrition images, merge results
 * Front image usually has: brand, product name, claims, weight, flavor
 * Nutrition image usually has: ingredients, serving size, protein content
 */
async function extractProductData(frontUrl, nutritionUrl) {
  const results = {};

  // Extract from front image
  if (frontUrl) {
    try {
      console.log("    Scanning front image...");
      const frontData = await extractFromImage(frontUrl);
      Object.assign(results, frontData);
    } catch (err) {
      console.error(`    Front image error: ${err.message}`);
    }
  }

  // Extract from nutrition image (if different from front)
  if (nutritionUrl && nutritionUrl !== frontUrl) {
    try {
      console.log("    Scanning nutrition image...");
      const nutritionData = await extractFromImage(nutritionUrl);
      // Merge — nutrition panel data takes priority for ingredient fields
      if (nutritionData.key_ingredients?.length > 0) {
        results.key_ingredients = nutritionData.key_ingredients;
      }
      if (nutritionData.protein_per_serving) {
        results.protein_per_serving = nutritionData.protein_per_serving;
      }
      if (nutritionData.serving_size) {
        results.serving_size = nutritionData.serving_size;
      }
      if (nutritionData.servings_per_container) {
        results.servings_per_container = nutritionData.servings_per_container;
      }
      // Boost confidence if both images were readable
      if (nutritionData.extraction_confidence !== "low" && results.extraction_confidence !== "low") {
        results.extraction_confidence = "high";
      }
    } catch (err) {
      console.error(`    Nutrition image error: ${err.message}`);
    }
  }

  return results;
}

module.exports = { extractFromImage, extractProductData, fetchImageAsBase64 };
