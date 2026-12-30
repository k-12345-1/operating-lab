/* Supplements, protein, hydration, and general wellness. Priced items link to where the price was seen. */
(function (root, factory) { if (typeof module === "object" && module.exports) module.exports = factory(); else root.Ideas = factory(); })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const W = "https://app.warehouserunner.com/costco/", SEEN = "2026-12-29";
  const CATS = {
    supplement: { name: "Supplements", art: "jar", needs: "Good manufacturing records, a certificate of analysis for each lot, and tests for identity, strength, and heavy metals", rule: "Federal supplement manufacturing rules apply.", judge: { demand: 0.6, simple: 0.8, rules: 0.5, retention: 0.7 }, re: /vitamin|supplement|omega|fish oil|magnesium|zinc|\biron\b|calcium|potassium|biotin|folate|\bb12\b|coq10|lutein|glucosamine|capsule|softgel|tablet|gumm(y|ies)/i },
    protein: { name: "Protein", art: "pro", needs: "A certificate of analysis for each lot, protein content and heavy metal tests, and allergen controls", rule: "Protein powders need heavy metal tests and clear allergen labels.", judge: { demand: 0.7, simple: 0.7, rules: 0.5, retention: 0.8 }, re: /protein|whey|casein|collagen|creatine|amino|bcaa|pre-?workout|mass gainer|jerky/i },
    hydration: { name: "Hydration", art: "stick", needs: "A certificate of analysis for each lot, sodium and potassium tests, and moisture-proof sticks", rule: "Label it as a drink mix or a supplement, because the rules differ.", judge: { demand: 0.8, simple: 0.8, rules: 0.6, retention: 0.8 }, re: /hydrat|electrolyte|sports drink|drink mix|rehydrat|coconut water/i },
    wellness: { name: "General wellness", art: "well", needs: "Good manufacturing records, identity tests for each plant or strain, and proof behind any claim on the label", rule: "It cannot claim to treat or prevent a disease.", judge: { demand: 0.6, simple: 0.7, rules: 0.4, retention: 0.7 }, re: /probiotic|prebiotic|fiber|psyllium|turmeric|curcumin|ashwagandha|greens|mushroom|melatonin|sleep|digest|immune|elderberry|ginger|\btea\b|adaptogen|wellness|energy|focus|calm|joint|gut/i } };
  const at = (name, price, units, url, o = {}) => ({ name, price, units, url, date: SEEN, sale: false, ...o });
  const L = (id, cat, name, find, pack, unit, units, yearly, weight, shelfMonths, club, brand, note) => ({ id, cat, name, find, pack, unit, units, yearly, weight, shelfMonths, club, brand: brand || null, note: note || "" });
  /* Pack size, yearly use, and shipped weight are my assumptions. They can be changed on the page. */
  const LIBRARY = [
    L("magnesium", "supplement", "Magnesium glycinate", /magnesium/i, "bottle of 180 capsules", "capsule", 180, 365, 0.6, 24, at("Nature's Bounty at Costco", 15.79, 180, W + "1644223-nature-s-bounty-magnesium-glycinate-240mg-180ct")),
    L("fishoil", "supplement", "Fish oil", /fish oil|omega/i, "bottle of 400 softgels", "softgel", 400, 730, 1.6, 24, at("Kirkland fish oil", 12.49, 400, W + "926628-kirkland-signature-fish-oil-1000mg-400-softgels", { sale: true })),
    L("vitd", "supplement", "Vitamin D3", /vitamin d|\bd3\b/i, "bottle of 600 softgels", "softgel", 600, 365, 0.7, 24, at("Kirkland vitamin D3", 7.99, 600, W + "393914-kirkland-signature-vitamin-d3-50mcg-600-softgels", { sale: true })),
    L("vitc", "supplement", "Vitamin C", /vitamin c|ascorbic/i, "bottle of 500 tablets", "tablet", 500, 365, 1.8, 24, at("Kirkland vitamin C", 11.99, 500, W + "98268-kirkland-signature-vitamin-c-1000mg-w-rose-hips-500-count", { sale: true })),
    L("multi", "supplement", "Multivitamin", /multi-?vitamin/i, "bottle of 275 tablets", "tablet", 275, 365, 1, 24, at("Centrum Silver Women at Costco", 17.49, 275, W + "category/pharmacy-otc", { sale: true })),
    L("coq10", "supplement", "CoQ10", /coq-?10|ubiquinol/i, "bottle of 90 softgels", "softgel", 90, 365, 0.4, 24, at("Nature Made CoQ10 at Costco", 37.99, 90, "https://app.warehouserunner.com/sales?category=PHARMACY+%28OTC%29")),
    L("collagen", "protein", "Collagen powder", /collagen/i, "30-serving bag", "serving", 30, 365, 1.6, 24, at("Vital Proteins at Costco", 29.99, 34, "https://app.warehouserunner.com/costco/1303463-vital-proteins-collagen-peptides-unflavored-1-5-lbs")),
    L("plant", "protein", "Plant protein powder", /plant protein|pea protein|vegan protein/i, "tub of 24 servings", "serving", 24, 180, 2.9, 18, at("Orgain Protein and Superfoods at Costco", 33.99, 24, W + "1502205-orgain-protein-superfoods-chocolate-2-64lbs", { date: null }), null, "The Costco tub holds about 24 servings of 21 g protein."),
    L("bars", "protein", "Protein bars", /protein bar|\bbars?\b/i, "box of 20", "bar", 20, 260, 3.2, 12, null),
    L("creatine", "protein", "Creatine", /creatine/i, "tub of 135 servings", "serving", 135, 365, 1.8, 24, at("Optimum Nutrition creatine at Costco", 19.99, 135, W + "1868389-optimum-nutrition-micronized-creatine-1-49-lbs", { date: "2026-10-31" })),
    L("whey", "protein", "Whey protein", /whey|casein|protein powder/i, "bag of 24 servings", "serving", 24, 300, 2.5, 18, null),
    L("sticks", "hydration", "Electrolyte sticks", /electrolyte|hydration (stick|mix|pack)|drink mix/i, "pouch of 30 sticks", "stick", 30, 240, 0.7, 18, at("Kirkland sugar-free hydration mix", 19.99, 40, W + "2007032-kirkland-signature-sugar-free-hydration-variety-pack-40-coun", { date: null }), at("Liquid I.V. Sugar-Free at Costco", 28.99, 30, W + "2049358-liquid-i-v-sugar-free-hydration-multiplier-variety-pack-30-c", { date: null })),
    L("tabs", "hydration", "Hydration tablets", /hydration tab|effervescent|fizz/i, "4 tubes of 10 tablets", "tablet", 40, 200, 0.6, 24, null),
    L("probiotic", "wellness", "Daily probiotic", /probiotic/i, "box of 90 capsules", "capsule", 90, 365, 0.4, 18, at("trunature probiotic at Costco", 17.49, 100, W + "1187500-trunature-advanced-digestive-probiotic-100-capsules", { date: null }), null, "Live strains lose strength in heat, so ask how it is stored and shipped."),
    L("fiber", "wellness", "Fiber powder", /fiber|psyllium/i, "tub of 180 servings", "serving", 180, 365, 2.8, 24, at("Kirkland psyllium", 28.99, 360, W + "561527-kirkland-signature-psyllium-fiber-powder-sugar-free-2x180-do")),
    L("turmeric", "wellness", "Turmeric", /turmeric|curcumin/i, "bottle of 180 capsules", "capsule", 180, 730, 0.6, 24, at("Qunol turmeric at Costco", 39.99, 220, W + "1812167-qunol-turmeric-1500mg-220ct", { date: null })),
    L("ashwa", "wellness", "Ashwagandha", /ashwagandha/i, "bottle of 180 capsules", "capsule", 180, 730, 0.6, 24, at("Youtheory ashwagandha at Costco", 21.99, 180, "https://app.warehouserunner.com/sales?category=PHARMACY+%28OTC%29")),
    L("greens", "wellness", "Greens powder", /greens/i, "bag of 30 servings", "serving", 30, 300, 0.9, 18, null),
    L("melatonin", "wellness", "Melatonin", /melatonin/i, "bottle of 180 tablets", "tablet", 180, 200, 0.4, 24, null)
  ];
  const SOLD = [[/whey|casein|protein (powder|shake)/i, "Fuel protein"], [/electrolyte|hydration|sports drink/i, "Race"], [/creatine|pre-?workout/i, "Build"], [/multi-?vitamin/i, "Complete"]];
  const DRUG = /\b(ibuprofen|acetaminophen|aspirin|antibiotics?|prescription|sunscreen|spf|minoxidil|antacid|laxative|cbd|thc|cannabis|kratom|steroids?)\b/i, READY = /shake|ready.to.drink|bottled|\bcans?\b|coconut water/i;
  /** Work out what a typed product is. Nothing is priced unless a price was actually seen. */
  function find(text) {
    const t = String(text || "").trim().slice(0, 60); if (!t) return { kind: "empty" };
    if (DRUG.test(t)) return { kind: "outside", name: t, drug: true };
    const flags = [], sold = SOLD.find((x) => x[0].test(t) && !/plant|pea|vegan|collagen/i.test(t)); if (sold) flags.push(`Aonic already sells ${sold[1]}, so check for overlap first.`);
    if (READY.test(t)) flags.push("Liquid is heavy, so postage could cost more than the product.");
    const hit = LIBRARY.find((l) => l.find.test(t)); if (hit) return { kind: "known", item: hit, flags };
    const cat = ["protein", "hydration", "wellness", "supplement"].find((k) => CATS[k].re.test(t)) || null;
    return cat ? { kind: "new", name: t[0].toUpperCase() + t.slice(1), cat, flags } : { kind: "outside", name: t };
  }
  const blank = (name, cat) => ({ id: null, cat, name, pack: "pack", unit: "unit", units: 1, yearly: 12, weight: 2, shelfMonths: 12, club: null, brand: null, note: "" });
  return { CATS, LIBRARY, find, blank };
});
