/**
 * onboard-browser.js — Puppeteer-based image URL fetcher for Amazon.in products
 *
 * Uses a real headless browser to avoid Amazon's anti-bot 404s.
 * Reads competitors missing images from Supabase, visits each product page,
 * extracts image URLs, and updates the database.
 */

const puppeteer = require("puppeteer");
const { getActiveCompetitors, updateCompetitorImages } = require("./db");
require("dotenv").config();

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function extractImages(productUrl) {
  const browser = await puppeteer.launch({
    headless: "new",
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-blink-features=AutomationControlled"],
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent(USER_AGENT);
    await page.setViewport({ width: 1366, height: 768 });

    // Block unnecessary resources to speed up loading
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      const type = req.resourceType();
      if (["stylesheet", "font", "media"].includes(type)) {
        req.abort();
      } else {
        req.continue();
      }
    });

    await page.goto(productUrl, { waitUntil: "domcontentloaded", timeout: 30000 });

    // Wait for the main product image
    await page.waitForSelector("#landingImage, #imgTagWrapperId img", { timeout: 15000 }).catch(() => {});

    // Small delay to let lazy-loaded images populate
    await sleep(2000);

    // Extract image URLs from the page
    const images = await page.evaluate(() => {
      const result = { front: null, nutrition: null };

      // Try #landingImage first (most common)
      const landing = document.querySelector("#landingImage");
      if (landing) {
        // data-old-hires has the highest resolution version
        result.front = landing.getAttribute("data-old-hires") || landing.src;
      }

      // Fallback: #imgTagWrapperId img
      if (!result.front) {
        const wrapper = document.querySelector("#imgTagWrapperId img");
        if (wrapper) {
          result.front = wrapper.getAttribute("data-old-hires") || wrapper.src;
        }
      }

      // Get thumbnail list for nutrition label (2nd or 3rd image)
      const thumbs = document.querySelectorAll("#altImages .a-spacing-small.item img, #altImages .imageThumbnail img");
      const hiResUrls = [];
      thumbs.forEach((thumb) => {
        let src = thumb.src || "";
        // Convert thumbnail URL to high-res by replacing size tokens
        if (src.includes("._")) {
          src = src.replace(/\._[^.]*_\./, ".");
        }
        if (src && !src.includes("play-button") && !src.includes("video")) {
          hiResUrls.push(src);
        }
      });

      // The 2nd or 3rd image is often the nutrition/supplement facts label
      if (hiResUrls.length >= 2) {
        result.nutrition = hiResUrls[1];
      } else if (hiResUrls.length === 1 && !result.front) {
        result.front = hiResUrls[0];
      }

      // If front is still null, try first thumbnail
      if (!result.front && hiResUrls.length > 0) {
        result.front = hiResUrls[0];
      }

      return result;
    });

    return images;
  } finally {
    await browser.close();
  }
}

async function main() {
  console.log("=== Browser-Based Image Onboarding ===\n");

  const competitors = await getActiveCompetitors();
  const forceAll = process.argv.includes("--all");
  const missing = forceAll ? competitors : competitors.filter((c) => !c.image_url_front);

  console.log(`${forceAll ? "Re-onboarding ALL" : "Found"} ${missing.length} products ${forceAll ? "" : "missing images "}(${competitors.length} total)\n`);

  let succeeded = 0;
  let failed = 0;

  for (const product of missing) {
    const { product_id, competitor_name, product_name, product_url } = product;
    console.log(`Processing: ${product_id} — ${competitor_name} ${product_name}`);
    console.log(`  URL: ${product_url}`);

    if (!product_url) {
      console.log("  Skipping — no product URL\n");
      failed++;
      continue;
    }

    try {
      const images = await extractImages(product_url);

      if (images.front) {
        await updateCompetitorImages(product_id, images.front, images.nutrition || images.front);
        console.log(`  Front: ${images.front.substring(0, 80)}...`);
        console.log(`  Nutrition: ${(images.nutrition || "same as front").substring(0, 80)}...`);
        console.log("  Saved to Supabase\n");
        succeeded++;
      } else {
        console.log("  No images found on page (captcha or blocked)\n");
        failed++;
      }
    } catch (err) {
      console.log(`  Error: ${err.message}\n`);
      failed++;
    }

    // Delay between products to avoid rate limiting
    if (missing.indexOf(product) < missing.length - 1) {
      const delay = 3000 + Math.random() * 2000;
      console.log(`  Waiting ${(delay / 1000).toFixed(1)}s before next product...\n`);
      await sleep(delay);
    }
  }

  const totalWithImages = competitors.filter((c) => c.image_url_front).length + succeeded;
  console.log(`=== Done: ${succeeded} succeeded, ${failed} failed ===`);
  console.log(`Total products with images: ${totalWithImages}/15`);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
