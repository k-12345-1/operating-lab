/* Any product in the categories Aonic has announced. Priced items link to where the price was seen. */
(function (root, factory) { if (typeof module === "object" && module.exports) module.exports = factory(); else root.Ideas = factory(); })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const W = "https://app.warehouserunner.com/costco/", SEEN = "2026-12-29";
  const CATS = {
    supplement: { name: "Supplements", art: "jar", needs: "Good manufacturing records, a certificate of analysis for each lot, and tests for identity, strength, and heavy metals", rule: "Federal supplement manufacturing rules apply.", judge: { demand: 0.6, simple: 0.8, rules: 0.5, retention: 0.7 }, re: /vitamin|supplement|omega|fish oil|magnesium|zinc|iron|calcium|probiotic|fiber|psyllium|creatine|collagen|protein|electrolyte|hydration|ashwagandha|turmeric|melatonin|biotin|greens|pre-?workout|amino|bcaa|coq10|gumm(y|ies)|softgel|capsule/i },
    grocery: { name: "Groceries", art: "pantry", needs: "A registered food facility, a food safety plan, allergen controls, and lab results for each lot", rule: "Food safety and allergen labeling rules apply.", judge: { demand: 0.7, simple: 0.7, rules: 0.6, retention: 0.8 }, re: /coffee|tea\b|oil\b|honey|syrup|nut\b|nuts|almond|cashew|walnut|pistachio|peanut|butter|rice|pasta|oat|granola|cereal|flour|sugar|salt|spice|sauce|salsa|vinegar|bean|lentil|snack|bar\b|bars|chip|cracker|cookie|chocolate|dried|jerky|tuna|soup|broth|stock|water|juice|soda|milk|egg|cheese|meat|chicken|beef|fish|fruit|vegetable|bread|frozen|ice cream|yogurt|food/i },
    beauty: { name: "Beauty and personal care", art: "wash", needs: "Safety records, a product listing, stability and preservative tests, and a named responsible person", rule: "Cosmetic safety and listing rules apply.", judge: { demand: 0.7, simple: 0.6, rules: 0.5, retention: 0.7 }, re: /shampoo|conditioner|body wash|soap|lotion|cream|moisturi|serum|cleanser|makeup|mascara|lip|sunscreen|spf|deodorant|antiperspirant|toothpaste|toothbrush|mouthwash|floss|razor|shav|hair|skin|face|retinol|nail|perfume|wipes|cotton|tampon|pads/i },
    pet: { name: "Pet food", art: "pet", needs: "A nutrition statement that meets AAFCO profiles, state product registration, and tests for salmonella", rule: "Animal food safety and state registration rules apply.", judge: { demand: 0.7, simple: 0.5, rules: 0.5, retention: 0.9 }, re: /\bdogs?\b|\bcats?\b|\bpets?\b|puppy|kitten|kibble|litter|bird seed/i },
    home: { name: "Household essentials", art: "other", needs: "Ingredient and hazard labeling, child-resistant packaging where required, and performance tests", rule: "Consumer product labeling rules apply.", judge: { demand: 0.8, simple: 0.6, rules: 0.6, retention: 0.8 }, re: /laundry|detergent|dish|cleaner|cleaning|bleach|disinfect|sponge|paper|towel|tissue|toilet|trash|garbage|\bbags?\b|foil|wrap|batter(y|ies)|light bulb|candle|freshener|softener|dryer|mop|diaper|filter/i } };
  const at = (name, price, units, url, o = {}) => ({ name, price, units, url, date: SEEN, sale: false, ...o });
  const L = (id, cat, name, find, pack, unit, units, yearly, weight, shelfMonths, club, brand, note) => ({ id, cat, name, find, pack, unit, units, yearly, weight, shelfMonths, club, brand: brand || null, note: note || "" });
  /* Pack size, yearly use, and shipped weight are my assumptions. They can be changed on the page. */
  const LIBRARY = [
    L("magnesium", "supplement", "Magnesium glycinate", /magnesium/i, "bottle of 180 capsules", "capsule", 180, 365, 0.6, 24, at("Nature's Bounty at Costco", 15.79, 180, W + "1644223-nature-s-bounty-magnesium-glycinate-240mg-180ct")),
    L("fishoil", "supplement", "Fish oil", /fish oil|omega/i, "bottle of 400 softgels", "softgel", 400, 730, 1.6, 24, at("Kirkland fish oil", 12.49, 400, W + "926628-kirkland-signature-fish-oil-1000mg-400-softgels", { sale: true })),
    L("vitd", "supplement", "Vitamin D3", /vitamin d|\bd3\b/i, "bottle of 600 softgels", "softgel", 600, 365, 0.7, 24, at("Kirkland vitamin D3", 7.99, 600, W + "393914-kirkland-signature-vitamin-d3-50mcg-600-softgels", { sale: true })),
    L("vitc", "supplement", "Vitamin C", /vitamin c|ascorbic/i, "bottle of 500 tablets", "tablet", 500, 365, 1.8, 24, at("Kirkland vitamin C", 11.99, 500, W + "98268-kirkland-signature-vitamin-c-1000mg-w-rose-hips-500-count", { sale: true })),
    L("fiber", "supplement", "Fiber powder", /fiber|psyllium/i, "tub of 180 servings", "serving", 180, 365, 2.8, 24, at("Kirkland psyllium", 28.99, 360, W + "561527-kirkland-signature-psyllium-fiber-powder-sugar-free-2x180-do")),
    L("pods", "home", "Laundry pods", /laundry|^detergent/i, "bag of 150 pods", "pod", 150, 300, 8.2, 18, at("Kirkland laundry pacs", 19.89, 152, W + "1785666-kirkland-signature-ultra-clean-laundry-pacs-152-ct"), at("Tide Pods at Costco", 23.99, 156, W + "2725160-tide-spring-meadow-pods-156-ct", { sale: true })),
    L("dishpods", "home", "Dishwasher pods", /dishwasher/i, "bag of 100 pods", "pod", 100, 250, 4, 18, at("Kirkland dishwasher pacs", 14.99, 105, "https://financebuzz.com/news/random-costco-kirkland-deals-november-2026", { date: "2026-11-13" }), at("Cascade Platinum Plus at Costco", 18.79, 82, W + "2727590-cascade-platinum-plus-pacs-82-ct", { sale: true })),
    L("dishsoap", "home", "Dish soap", /dish ?soap|dish liquid/i, "90 oz bottle", "ounce", 90, 120, 6.3, 24, at("Dawn Platinum at Costco", 7.99, 90, W + "2990929-dawn-platinum-advanced-power-dish-detergent-90-fl-oz", { sale: true })),
    L("towels", "home", "Paper towels", /paper towel/i, "pack of 6 rolls", "roll", 6, 40, 7, 60, at("Kirkland paper towels", 20.69, 12, W + "512599-kirkland-signature-paper-towel-1-026-sqft-12-rolls-160-sheet")),
    L("trash", "home", "Kitchen trash bags", /trash|garbage/i, "box of 70 bags", "bag", 70, 150, 4, 60, at("Kirkland kitchen bags", 16.49, 70, W + "2114148-kirkland-signature-compactor-kitchen-bag-70ct-18gal"), null, "The Costco price was seen at only 2 warehouses."),
    L("toilet", "home", "Toilet paper", /toilet paper|bath tissue/i, "pack of 12 rolls", "roll", 12, 85, 6, 60, null),
    L("dogtreats", "pet", "Dog treats", /dog (treat|biscuit)/i, "2 lb bag", "pound", 2, 20, 2.3, 12, at("Kirkland soft dog biscuits", 12.49, 5, W + "2061420-kirkland-signature-softbaked-dog-biscuits-2-2-5-pound-boxes")),
    L("dogfood", "pet", "Dry dog food", /dog food|puppy|kibble/i, "10 lb bag", "pound", 10, 240, 10.6, 12, at("Kirkland lamb and rice", 21.19, 25, W + "1936932-kirkland-signature-lamb-rice-veg-dog-food-25-lb", { date: null })),
    L("catfood", "pet", "Dry cat food", /cat food|kitten/i, "8 lb bag", "pound", 8, 90, 8.6, 12, at("Kirkland chicken and rice", 22.49, 25, W + "52296-kirkland-signature-chicken-rice-cat-food-25-lb", { date: null })),
    L("litter", "pet", "Cat litter", /litter/i, "14 lb bag", "pound", 14, 300, 14.6, 36, null),
    L("almonds", "grocery", "Almonds", /almond/i, "3 lb bag", "pound", 3, 18, 3.3, 12, at("Kirkland whole almonds", 12.49, 3, W + "284601-kirkland-signature-whole-almonds-3-pounds", { date: null })),
    L("honey", "grocery", "Honey", /honey/i, "48 oz bottle", "ounce", 48, 80, 3.6, 24, at("Kirkland wildflower honey", 12.99, 80, W + "1347776-kirkland-signature-wildflower-honey-80-oz", { date: null })),
    L("peanut", "grocery", "Peanut butter", /peanut butter|nut butter/i, "pair of 28 oz jars", "ounce", 56, 170, 4.4, 12, at("Kirkland organic peanut butter", 9.79, 56, "https://www.aol.com/articles/12-random-useful-costco-kirkland-100500000.html", { date: "2026-11-13" })),
    L("rice", "grocery", "Rice", /\brice\b/i, "5 lb bag", "pound", 5, 40, 5.3, 24, null),
    L("shampoo", "beauty", "Shampoo", /shampoo/i, "33.8 oz bottle", "ounce", 33.8, 60, 2.6, 24, at("Kirkland moisture shampoo", 9.99, 33.8, W + "1281762-kirkland-signature-moisture-shampoo-33-8-fl-oz", { date: null })),
    L("lotion", "beauty", "Body lotion", /lotion/i, "20 oz bottle", "ounce", 20, 60, 1.6, 24, at("Cetaphil lotion at Costco", 14.99, 40, W + "1695130-cetaphil-moisturizing-lotion-2-20-fl-oz", { date: null })),
    L("cream", "beauty", "Face and body cream", /cream|moisturi/i, "16 oz jar", "ounce", 16, 32, 1.4, 24, at("CeraVe cream at Costco", 24.99, 32, W + "1561475", { date: null })),
    L("wipes", "beauty", "Baby wipes", /wipes/i, "pack of 450", "wipe", 450, 3000, 6, 24, at("Kirkland baby wipes", 19.99, 900, W + "category/health-beauty", { date: null })),
    L("toothpaste", "beauty", "Toothpaste", /toothpaste/i, "pack of 3 tubes", "ounce", 15, 18, 1.3, 24, null),
    L("deodorant", "beauty", "Deodorant", /deodorant|antiperspirant/i, "pack of 3 sticks", "ounce", 7.8, 12, 0.8, 24, null)
  ];
  const SOLD = [[/protein (powder|shake)|whey|casein/i, "Fuel protein"], [/electrolyte|hydration|sports drink/i, "Race"], [/creatine|pre-?workout/i, "Build"], [/multi-?vitamin/i, "Complete"]];
  const OUTSIDE = /\b(tvs?|television|laptop|computer|phone|headphone|tablet computer|shoes?|sneakers?|shirts?|pants|clothes|clothing|dress|jacket|furniture|sofa|mattress|chair|wine|beer|vodka|whiskey|liquor|alcohol|cigarettes?|tobacco|vapes?|cannabis|cbd|thc|guns?|ammo|prescription|ibuprofen|acetaminophen|aspirin|antibiotics?|cars?|tires?|toys?|books?|jewelry|flowers?|plants?|gift cards?|travel|insurance)\b/i;
  const COLD = /\b(milk|eggs?|cheese|yogurt|meat|chicken breast|beef|pork|salmon|shrimp|frozen|ice cream|fresh|butter$|produce|berries|salad|bread)\b/i;
  const DRUG = /sunscreen|spf|antiperspirant|deodorant|toothpaste|mouthwash|dandruff|acne|minoxidil/i, GERM = /disinfect|antibacterial|germ|sanitiz/i;
  /** Work out what a typed product is. Nothing is priced unless a price was actually seen. */
  function find(text) {
    const t = String(text || "").trim().slice(0, 60); if (!t) return { kind: "empty" };
    if (OUTSIDE.test(t) && !/\b(dog|cat|pet)\b/i.test(t) && !/toothbrush/i.test(t)) return { kind: "outside", name: t };
    const flags = []; const s = SOLD.find((x) => x[0].test(t)); if (s) flags.push(`Aonic already sells ${s[1]}, so check for overlap first.`);
    if (COLD.test(t)) flags.push("This needs cold shipping, which costs much more than the postage used here.");
    if (DRUG.test(t)) flags.push("Many of these are regulated as over-the-counter drugs, which adds testing and registration."); if (GERM.test(t)) flags.push("A claim to kill germs needs federal registration.");
    const pet = CATS.pet.re.test(t), hit = LIBRARY.find((l) => l.find.test(t) && (!pet || l.cat === "pet"));
    if (hit) return { kind: "known", item: hit, flags };
    const cat = pet ? "pet" : ["home", "beauty", "supplement", "grocery"].find((k) => CATS[k].re.test(t)) || null;
    return { kind: cat ? "new" : "unsure", name: t[0].toUpperCase() + t.slice(1), cat, flags };
  }
  const blank = (name, cat) => ({ id: null, cat, name, pack: "pack", unit: "unit", units: 1, yearly: 12, weight: 2, shelfMonths: 12, club: null, brand: null, note: "" });
  return { CATS, LIBRARY, find, blank };
});
