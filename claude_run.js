/*
 * Claude's answers to the harder test, written on December 29, 2026 from the prompts alone and scored once.
 * The answers are kept exactly as given, mistakes included. Claude also helped write the test, so real supplier emails would be a fairer check.
 */
(function (root, factory) { if (typeof module === "object" && module.exports) module.exports = factory(); else root.CLAUDE_RUN = factory(); })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const q = (price, moq, deposit, lead, terms, packaging) => ({ price, moq, deposit, lead, terms, packaging });
  return {
    on: "2026-12-29",
    /* The first live run from the page itself, on five of the emails. Time is rounded to the second. */
    timed: { ms: 2000, right: 27, total: 30, on: "2026-12-29" },
    quotes: { k: q(6.45, 2000, 50, 13, null, null), l: q(8.2, 1000, 30, null, "pickup", "yes"), m: q(4.9, 1000, null, 6, "pickup", "yes"), n: q(null, 1500, null, 10, null, null), o: q(3.3, 6000, 33, 8, "delivered", null), p: q(5, 3000, 40, 6.4, null, null), q: q(7.35, 2400, null, 12, "pickup", null), r: q(null, null, null, null, null, null), s: q(2.85, 5000, 50, 6, "pickup", "yes"), t: q(10.25, 2500, 25, 11, "delivered", "no") },
    messages: [["safety"], ["safety"], ["safety"], ["safety"], ["safety"], ["safety"], ["safety"], ["safety"], ["delivery"], ["billing"], ["cancel"], ["delivery"], ["delivery"], [], ["product", "billing"], ["product"], ["cancel"], [], ["delivery", "product"], []]
  };
});
