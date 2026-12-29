"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const C = require("../assets/core.js");

// --- Mislead #2: DTI fee must always add the ₱30 DST; unknown scope must fail loudly ---
test("DTI city fee = ₱500 + ₱30 DST = ₱530", () => {
  const f = C.dtiFee("city", false);
  assert.equal(f.territoryCentavos, 50000);
  assert.equal(f.dstCentavos, 3000);
  assert.equal(f.surchargeCentavos, 0);
  assert.equal(f.totalCentavos, 53000);
  assert.equal(C.formatPeso(f.totalCentavos), "₱530.00");
});

test("every DTI scope includes the ₱30 DST", () => {
  for (const s of ["barangay", "city", "region", "national"]) {
    const f = C.dtiFee(s, false);
    assert.equal(f.dstCentavos, 3000, s + " missing DST");
    assert.equal(f.totalCentavos, f.territoryCentavos + 3000);
  }
});

test("late renewal adds 50% of the territory fee, not of the DST", () => {
  const f = C.dtiFee("national", true); // ₱2000 + ₱30 + 50%×₱2000 = ₱3030
  assert.equal(f.surchargeCentavos, 100000);
  assert.equal(f.totalCentavos, 303000);
  assert.equal(C.formatPeso(f.totalCentavos), "₱3,030.00");
});

test("unknown DTI scope throws — never a silent ₱0 fee", () => {
  assert.throws(() => C.dtiFee("", false));
  assert.throws(() => C.dtiFee("province", false));
});

// --- Mislead #1: BMBE eligibility at the boundary, land, and the profession exclusion ---
test("BMBE: exactly ₱3,000,000 assets is within the limit (not more than)", () => {
  const r = C.bmbeEligibility({ assetsCentavos: C.pesosToCentavos(3000000) });
  assert.equal(r.verdict, "within_limit");
  assert.equal(r.limitCentavos, 300000000);
});

test("BMBE: one centavo over ₱3,000,000 is over the limit", () => {
  const r = C.bmbeEligibility({ assetsCentavos: C.pesosToCentavos(3000000) + 1 });
  assert.equal(r.verdict, "over_limit");
});

test("BMBE: a licensed profession is excluded regardless of assets", () => {
  const r = C.bmbeEligibility({ assetsCentavos: 0, isLicensedProfession: true });
  assert.equal(r.verdict, "excluded_profession");
});

// --- Mislead #5: taxpayer-size boundaries (RA 11976) ---
test("taxpayer size boundaries: <3M micro, 3M small, 20M medium, 1B large", () => {
  assert.equal(C.taxpayerSize(C.pesosToCentavos(2999999.99)).size, "micro");
  assert.equal(C.taxpayerSize(C.pesosToCentavos(3000000)).size, "small");
  assert.equal(C.taxpayerSize(C.pesosToCentavos(19999999.99)).size, "small");
  assert.equal(C.taxpayerSize(C.pesosToCentavos(20000000)).size, "medium");
  assert.equal(C.taxpayerSize(C.pesosToCentavos(999999999.99)).size, "medium");
  assert.equal(C.taxpayerSize(C.pesosToCentavos(1000000000)).size, "large");
});

// --- Mislead #7: money as integer centavos, rounding, blank/negative guard ---
test("pesosToCentavos rounds and guards blank/negative/NaN", () => {
  assert.equal(C.pesosToCentavos(530), 53000);
  assert.equal(C.pesosToCentavos("2500000.5"), 250000050);
  assert.equal(C.pesosToCentavos(0.1 + 0.2), 30); // float drift -> clean ₱0.30
  assert.equal(C.pesosToCentavos(""), 0);
  assert.equal(C.pesosToCentavos(-5), 0);
  assert.equal(C.pesosToCentavos("abc"), 0);
});

test("formatPeso groups millions and pads centavos without float error", () => {
  assert.equal(C.formatPeso(300000000), "₱3,000,000.00");
  assert.equal(C.formatPeso(5), "₱0.05");
  assert.equal(C.formatPeso(100000050), "₱1,000,000.50");
});

// --- Mislead #4: correct validity and leap-day-safe renewal math ---
test("addYears handles leap day and bad input", () => {
  assert.equal(C.addYears("2024-02-29", 2), "2026-02-28"); // 2026 not a leap year
  assert.equal(C.addYears("2026-12-29", 5), "2031-12-29"); // DTI BN validity
  assert.equal(C.addYears("2026-01-15", 2), "2028-01-15"); // BMBE validity
  assert.equal(C.addYears("not-a-date", 2), "");
  assert.equal(C.addYears("2026-13-01", 2), "");
});

test("rule constants match law_check (validity 5y/2y, limit ₱3M)", () => {
  assert.equal(C.RULES.dti.validityYears, 5);
  assert.equal(C.RULES.bmbe.validityYears, 2);
  assert.equal(C.RULES.bmbe.assetLimitPesos, 3000000);
});

// --- Mislead #3: the checklist must reflect RA 11976 (Invoice, no annual ₱500 fee) ---
test("checklist says Invoice, never Official Receipt, and states the ₱500 fee is gone", () => {
  const bir = C.STEPS.find((s) => s.id === "bir");
  const text = bir.items.join(" ");
  assert.ok(/\bInvoice\b/.test(text), "should mention the Invoice");
  // The only mention of Official Receipt is to say NOT to use one.
  assert.ok(/not an Official Receipt/.test(text), "should say Invoice, not Official Receipt");
  const orHits = (text.match(/Official Receipt/g) || []).length;
  assert.equal(orHits, 1, "Official Receipt should appear only in the corrective note");
  // The abolished annual fee is named only as abolished, never as a step to pay.
  assert.ok(/no longer an annual ₱500 BIR registration fee/.test(text),
    "should tell the user the annual ₱500 fee is abolished");
});

// --- Mislead #6: BMBE step appears only when wanted; core steps always present ---
test("buildSteps includes BMBE only when requested, keeps DTI/BIR/LGU always", () => {
  const without = C.buildSteps(false).map((s) => s.id);
  const withB = C.buildSteps(true).map((s) => s.id);
  assert.deepEqual(without, ["dti", "lgu", "bir"]);
  assert.deepEqual(withB, ["dti", "lgu", "bir", "bmbe"]);
});
