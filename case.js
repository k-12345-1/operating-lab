/*
 * One sourcing case, start to finish: collagen powder.
 * Claude ran these steps on December 29, 2026 while building this tool, using public web pages. Nobody was contacted.
 * Certificates were checked against NSF's public list where a maker appears on it.
 */
(function (root) {
  "use strict";
  const NSF = "https://info.nsf.org/Certified/455gmp/Listings.asp";
  root.CASE = {
    product: "col", on: "2026-12-29",
    makers: [
      { name: "Eagle Labs", place: "Oldsmar, Florida", moq: 5000, lead: "12 to 14 weeks", cert: "listed", certText: "On NSF's public list, and the listing names powder", form: "Resealable pouches", source: "Bovine. Grass-fed is not mentioned", price: "Not published", url: "https://www.eaglelabsinc.com/capabilities/our-products/superfood-and-collagen/", check: "https://info.nsf.org/Certified/455GMP/Listings.asp?Company=C0594768&Standard=455-2GMP" },
      { name: "SMP Nutra", place: "Largo, Florida", moq: null, lead: "Not published", cert: "listed", certText: "On NSF's public list for dry formulation. Confirm that covers powder", form: "Bags or bottles", source: "Bovine. Some products are sold as grass-fed", price: "Not published. Quotes in about 48 hours", url: "https://smpnutra.com/manufacturing/collagen", check: NSF },
      { name: "Superior Supplement Manufacturing", place: "Fountain Valley, California", moq: 1500, lead: "8 weeks", cert: "own", certText: "Says NSF and GMP sites are available. Not checked", form: "Pouches", source: "Not stated on the page read", price: "Not published", url: "https://www.superiorsupplementmfg.com/collagen-supplement-manufacturer/" },
      { name: "Sun Nutraceuticals", place: "Fort Lauderdale, Florida", moq: 5000, lead: "6 to 10 weeks", cert: "own", certText: "Says SGS-certified GMP. Not checked", form: "Pouches", source: "Bovine, with grass-fed on request", price: "Not published", url: "https://sunnutra.com/collagen-manufacturer" },
      { name: "NutraSeller", place: "U.S., with no address given", moq: 2500, lead: "6 to 8 weeks", cert: "own", certText: "Says GMP certified. Not checked", form: "Gusset bags", source: "Says its suppliers offer grass-fed", price: "Projects start near $10,000", url: "https://nutraseller.com/services/bovine-collagen-manufacturer/" }
    ],
    removed: [["Peakfinity Labs", "One page gives two minimums, 2,000 and 5,000 units"], ["Nutrikal", "Makes it in the EU, and Aonic's line is made in the U.S."]],
    ask: ["Eagle Labs", "SMP Nutra", "Superior Supplement Manufacturing"],
    emails: {
      "Eagle Labs": "Subject: Quote request for unflavored bovine collagen, 30-serving pouch\n\nHello,\n\nI hope your week is going well. We are a membership club that sells everyday products at cost, and your Oldsmar plant stood out because it is on NSF's public list for powders.\n\nWe are planning an unflavored bovine collagen powder: 20 g a serving, 30 servings, in a resealable pouch. Your site lists a 5,000-unit minimum. Could you share:\n1. Price per finished pouch at 5,000, 10,000, and 50,000 units\n2. Whether a first run of 2,500 is possible, and what it would cost\n3. Whether you can supply grass-fed bovine collagen, with proof of source\n4. What is included: pouch, label, testing, and freight\n5. What would shorten the 12 to 14 week lead time\n\nWould a 20-minute call this week work for you?\n\nThank you,\n[Authorized Aonic buyer]",
      "SMP Nutra": "Subject: Quote request for unflavored bovine collagen, 30-serving bag\n\nHello,\n\nI hope your week is going well. We are a membership club that sells everyday products at cost. Your team says it imports collagen in volume, which is why I am writing.\n\nWe are planning an unflavored bovine collagen powder: 20 g a serving, 30 servings, in a resealable bag. Could you share:\n1. Your minimum order, and the price per finished bag at that size, 10,000, and 50,000\n2. Your lead time for a first order and for repeats\n3. Which plant would make it, and whether its NSF certificate covers powders\n4. The animal source, and whether grass-fed is available with documents\n5. What is included: bag, label, testing, and freight\n\nWould a 20-minute call this week work for you?\n\nThank you,\n[Authorized Aonic buyer]",
      "Superior Supplement Manufacturing": "Subject: Quote request for unflavored bovine collagen, 1,500 units to start\n\nHello,\n\nI hope your week is going well. We are a membership club that sells everyday products at cost. Your 1,500-unit minimum for collagen powder would let us start small and learn quickly.\n\nWe are planning an unflavored bovine collagen powder: 20 g a serving, 30 servings, in a resealable pouch. Could you share:\n1. Price per finished pouch at 1,500, 5,000, and 25,000 units\n2. Which facility would make it, and a copy of its GMP certificate\n3. The collagen source, and whether grass-fed is available with documents\n4. What is included: pouch, label, testing, and freight\n5. Whether the 8-week lead time holds for a first order\n\nWould a 20-minute call this week work for you?\n\nThank you,\n[Authorized Aonic buyer]"
    },
    /* Claude and simple rules on the same harder set of made-up text, each scored once. See claude_run.js and pilot.js. */
    test: { quotes: { claude: 57, rules: 27, total: 60 }, safety: { claude: 8, rules: 0, total: 8 } },
    trend: "NBJ names collagen among the fastest-growing supplement ingredients of 2026."
  };
})(typeof self !== "undefined" ? self : globalThis);
