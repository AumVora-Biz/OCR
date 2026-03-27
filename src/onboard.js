/**
 * onboard.js — Auto-populate competitor image URLs from product page URLs
 * 
 * Usage:
 *   node src/onboard.js                  # Process all competitors missing image URLs
 *   node src/onboard.js COMP-001         # Process specific product
 * 
 * How it works:
 *   1. Reads competitors table for entries missing image_url_front
 *   2. Fetches the product page HTML (Amazon/Flipkart expose og:image meta tags for SEO)
 *   3. Extracts image URLs from og:image and other meta tags
 *   4. For Amazon: constructs additional image URLs using ASIN pattern
 *   5. Updates Supabase with the discovered image URLs
 */

const { getActiveCompetitors, updateCompetitorImages } = require("./db");
require("dotenv").config();

// Extract ASIN from Amazon URL
function extractAsin(url) {
  const patterns = [
    /\/dp\/([A-Z0-9]{10})/,
    /\/gp\/product\/([A-Z0-9]{10})/,
    /\/ASIN\/([A-Z0-9]{10})/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

// Fetch page HTML and extract meta tags
async function fetchPageMeta(url) {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
      redirect: "follow",
    });

    if (!response.ok) {
      console.warn(`  HTTP ${response.status} for ${url}`);
      return null;
    }

    const html = await response.text();

    // Extract og:image
    const ogImageMatch = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i)
      || html.match(/<meta\s+content="([^"]+)"\s+property="og:image"/i);

    // Extract og:title
    const ogTitleMatch = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i)
      || html.match(/<meta\s+content="([^"]+)"\s+property="og:title"/i);

    // Extract all high-res Amazon image URLs from the page
    const hiResImages = [];
    const hiResPattern = /https:\/\/m\.media-amazon\.com\/images\/I\/[A-Za-z0-9._%-]+\.jpg/g;
    let match;
    while ((match = hiResPattern.exec(html)) !== null) {
      const imgUrl = match[0];
      // Only keep high-res versions (SL1500 or similar)
      if (imgUrl.includes("SL1") || imgUrl.includes("SX") || imgUrl.includes("SY")) {
        if (!hiResImages.includes(imgUrl)) hiResImages.push(imgUrl);
      }
    }

    return {
      ogImage: ogImageMatch ? ogImageMatch[1] : null,
      ogTitle: ogTitleMatch ? ogTitleMatch[1] : null,
      allImages: hiResImages,
    };
  } catch (err) {
    console.error(`  Fetch error for ${url}: ${err.message}`);
    return null;
  }
}

// Find the best "front" and "nutrition label" images
function pickBestImages(allImages, ogImage) {
  // Front image: use og:image (Amazon always sets this to the main product image)
  const front = ogImage || allImages[0] || null;

  // Nutrition image: usually the 2nd or 3rd image in the gallery
  // Pick the second unique image that's different from the front
  let nutrition = null;
  for (const img of allImages) {
    if (img !== front) {
      nutrition = img;
      break;
    }
  }

  // If we only found one image, use it for both (Gemini can still extract from front label)
  if (!nutrition) nutrition = front;

  return { front, nutrition };
}

async function onboardProduct(competitor) {
  console.log(`\nProcessing: ${competitor.product_id} — ${competitor.competitor_name} ${competitor.product_name}`);

  const asin = extractAsin(competitor.product_url);
  if (asin) {
    console.log(`  ASIN: ${asin}`);
  }

  // Fetch page metadata
  const meta = await fetchPageMeta(competitor.product_url);
  if (!meta) {
    console.warn(`  Skipping — could not fetch page`);
    return false;
  }

  if (meta.ogTitle) {
    console.log(`  Title: ${meta.ogTitle.substring(0, 60)}...`);
  }
  console.log(`  Found ${meta.allImages.length} high-res images`);

  // Pick best images
  const { front, nutrition } = pickBestImages(meta.allImages, meta.ogImage);

  if (!front) {
    console.warn(`  Skipping — no images found`);
    return false;
  }

  console.log(`  Front: ${front.substring(0, 80)}...`);
  console.log(`  Nutrition: ${nutrition.substring(0, 80)}...`);

  // Update Supabase
  await updateCompetitorImages(competitor.product_id, front, nutrition);
  console.log(`  Saved to Supabase`);
  return true;
}

async function main() {
  console.log("=== Competitor Product Onboarding ===\n");

  const specificId = process.argv[2];
  const competitors = await getActiveCompetitors();

  let toProcess;
  if (specificId) {
    toProcess = competitors.filter((c) => c.product_id === specificId);
    if (toProcess.length === 0) {
      console.error(`Product ${specificId} not found`);
      process.exit(1);
    }
  } else {
    // Process all that are missing image URLs
    toProcess = competitors.filter((c) => !c.image_url_front);
    console.log(`Found ${toProcess.length} products missing image URLs (${competitors.length} total)`);
  }

  let success = 0;
  let failed = 0;

  for (const comp of toProcess) {
    const ok = await onboardProduct(comp);
    if (ok) success++;
    else failed++;

    // Small delay to be respectful
    await new Promise((r) => setTimeout(r, 1500));
  }

  console.log(`\n=== Done: ${success} succeeded, ${failed} failed ===`);
}

main().catch(console.error);
