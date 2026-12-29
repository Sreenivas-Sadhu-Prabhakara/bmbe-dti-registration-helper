/* BMBE & DTI Registration Helper — core logic. Pure functions, no DOM, no network.
   Shared by the page (window.BMBE) and the test runner (module.exports).
   Money is kept in integer centavos. Rates/fees/limits live only in RULES below,
   each annotated with its source and the date it was checked. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.BMBE = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // All figures verified against law_check on 2026-12-22. Change here only, with a source.
  var RULES = {
    asOf: "2026-12-22",
    dti: {
      // DTI Business Name registration fees by territorial scope (bnrs.dti.gov.ph/faq).
      scopes: {
        barangay: { label: "Barangay", pesos: 200 },
        city: { label: "City or municipality", pesos: 500 },
        region: { label: "Region", pesos: 1000 },
        national: { label: "National", pesos: 2000 }
      },
      dstPesos: 30, // documentary stamp tax, added to every registration
      lateSurchargeRate: 0.5, // +50% of the registration fee if renewed within 90 days of lapse
      validityYears: 5,
      source: "https://bnrs.dti.gov.ph/faq"
    },
    bmbe: {
      // Barangay Micro Business Enterprise — RA 9178 as amended by RA 10644 (Go Negosyo Act).
      assetLimitPesos: 3000000, // total assets EXCLUDING land; "not more than" P3,000,000
      validityYears: 2,
      maxFeePesos: 1000, // highest fee DTI may charge; issuance is currently free
      source: "https://lawphil.net/statutes/repacts/ra2014/ra_10644_2014.html"
    },
    // BIR taxpayer classification by annual gross sales — RA 11976 (Ease of Paying Taxes).
    taxpayer: {
      microBelowPesos: 3000000, // micro: below P3M
      smallBelowPesos: 20000000, // small: P3M to below P20M
      mediumBelowPesos: 1000000000, // medium: P20M to below P1B; large: P1B and up
      source: "https://lawphil.net/statutes/repacts/ra2024/ra_11976_2024.html"
    }
  };

  function p2c(pesos) { return Math.round(pesos * 100); }

  // Pesos (number or numeric string) -> integer centavos. Blank/NaN/negative -> 0.
  // type=number inputs never carry grouping commas, so no separator parsing is needed here.
  function pesosToCentavos(pesos) {
    var n = typeof pesos === "string" ? parseFloat(pesos) : pesos;
    if (typeof n !== "number" || !isFinite(n) || n < 0) return 0;
    return Math.round(n * 100);
  }

  // Integer centavos -> "₱1,234,567.89". Grouping done on the integer part only (no float).
  function formatPeso(centavos) {
    if (!isFinite(centavos)) centavos = 0;
    var neg = centavos < 0;
    var abs = Math.abs(Math.round(centavos));
    var whole = Math.floor(abs / 100);
    var cents = abs % 100;
    var s = String(whole);
    var grouped = "";
    while (s.length > 3) { grouped = "," + s.slice(-3) + grouped; s = s.slice(0, -3); }
    grouped = s + grouped;
    return (neg ? "-" : "") + "₱" + grouped + "." + (cents < 10 ? "0" + cents : "" + cents);
  }

  // DTI Business Name registration fee. Throws on an unknown scope (never a silent 0).
  function dtiFee(scope, isLateRenewal) {
    var sc = RULES.dti.scopes[scope];
    if (!sc) throw new Error("unknown DTI scope: " + scope);
    var territory = p2c(sc.pesos);
    var dst = p2c(RULES.dti.dstPesos);
    // Surcharge is 50% of the registration (territory) fee; the DST is a fixed tax and is not surcharged.
    var surcharge = isLateRenewal ? Math.round(territory * RULES.dti.lateSurchargeRate) : 0;
    return {
      scope: scope,
      scopeLabel: sc.label,
      territoryCentavos: territory,
      dstCentavos: dst,
      surchargeCentavos: surcharge,
      totalCentavos: territory + dst + surcharge,
      late: !!isLateRenewal
    };
  }

  // BMBE eligibility against the P3M asset test and the licensed-profession exclusion.
  // Returns a verdict code only — the UI must show the governing rule, never a bare yes/no.
  function bmbeEligibility(opts) {
    opts = opts || {};
    var limit = p2c(RULES.bmbe.assetLimitPesos);
    var assets = Math.max(0, Math.round(opts.assetsCentavos || 0));
    var verdict;
    if (opts.isLicensedProfession) verdict = "excluded_profession";
    else if (assets <= limit) verdict = "within_limit"; // "not more than" P3M -> boundary is eligible
    else verdict = "over_limit";
    return { verdict: verdict, limitCentavos: limit, assetsCentavos: assets };
  }

  // BIR taxpayer size by annual gross sales (RA 11976). Exact boundaries: micro<3M,
  // small[3M,20M), medium[20M,1B), large>=1B.
  function taxpayerSize(grossCentavos) {
    var g = Math.max(0, Math.round(grossCentavos || 0));
    var micro = p2c(RULES.taxpayer.microBelowPesos);
    var small = p2c(RULES.taxpayer.smallBelowPesos);
    var medium = p2c(RULES.taxpayer.mediumBelowPesos);
    var size, label;
    if (g < micro) { size = "micro"; label = "Micro"; }
    else if (g < small) { size = "small"; label = "Small"; }
    else if (g < medium) { size = "medium"; label = "Medium"; }
    else { size = "large"; label = "Large"; }
    return { size: size, label: label, grossCentavos: g };
  }

  // Add whole years to an ISO date (YYYY-MM-DD). Feb 29 + n non-leap years -> Feb 28.
  // Used for renewal reminders. Returns "" on an unparseable date (never a wrong date).
  function addYears(isoDate, years) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || "").trim());
    if (!m) return "";
    var y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return "";
    var ny = y + years;
    // clamp day to the target month's length (handles Feb 29 -> Feb 28)
    var dim = new Date(Date.UTC(ny, mo, 0)).getUTCDate();
    if (d > dim) d = dim;
    var pad = function (x) { return x < 10 ? "0" + x : "" + x; };
    return ny + "-" + pad(mo) + "-" + pad(d);
  }

  // The guided steps. This is THIS TOOL'S OWN compiled working guide, not an official
  // checklist — every step links to the agency's own page to confirm the current list.
  // Kept in one place so there is a single source to correct.
  var STEPS = [
    {
      id: "dti",
      title: "Register your business name with the DTI",
      agency: "DTI — Business Name Registration System (BNRS)",
      link: "https://bnrs.dti.gov.ph/",
      items: [
        "A proposed business name plus a few alternatives, and the territorial scope you want (barangay, city/municipality, region or national).",
        "One valid government-issued ID of the owner. A representative also brings an authorization letter.",
        "File online at the BNRS portal; pay the territorial fee plus the ₱30 documentary stamp tax within the period the portal states.",
        "Keep the Certificate of Business Name Registration (valid 5 years). Renew before it lapses; renewing late (within 90 days) adds a 50% surcharge."
      ]
    },
    {
      id: "lgu",
      title: "Get your local business permit",
      agency: "Barangay and City/Municipal Hall (LGU)",
      link: "https://www.dti.gov.ph/negosyo/business-registration-and-permits",
      items: [
        "Barangay clearance for the business location.",
        "Mayor's / Business Permit from the city or municipality (requirements vary by LGU).",
        "Keep these before you start operating; a Negosyo Center may ask for them when you apply for BMBE."
      ]
    },
    {
      id: "bir",
      title: "Register with the BIR and set up your invoice",
      agency: "Bureau of Internal Revenue (BIR)",
      link: "https://www.bir.gov.ph/",
      items: [
        "Register as a sole proprietor / self-employed, typically on BIR Form 1901, within 30 days of your DTI registration (confirm the current form and version with the BIR).",
        "Under the Ease of Paying Taxes Act (RA 11976) the Invoice — not an Official Receipt — is the document that supports a sale for tax. Issue an invoice for every sale from ₱500 upward.",
        "There is no longer an annual ₱500 BIR registration fee (abolished by RA 11976).",
        "Register your books of accounts and keep them for 5 years."
      ]
    },
    {
      id: "bmbe",
      title: "Apply for your BMBE Certificate of Authority",
      agency: "DTI — Negosyo Center",
      link: "https://www.dti.gov.ph/negosyo/negosyo-center/",
      bmbeOnly: true,
      items: [
        "Apply at a DTI Negosyo Center (not the city treasurer — issuance moved to the DTI under RA 10644).",
        "Your DTI (or SEC/CDA) Certificate of Registration and your Taxpayer Identification Number (TIN).",
        "The BMBE Certificate of Authority application form from the Negosyo Center, with a description of your business.",
        "Many Negosyo Centers require a sworn statement that your total assets (excluding land) do not exceed ₱3,000,000 — confirm the exact list with your Center.",
        "Registration and issuance of the Certificate of Authority are currently free (the law lets the DTI charge up to ₱1,000). The certificate is valid 2 years — renew it to keep the income-tax exemption."
      ]
    }
  ];

  function buildSteps(wantsBMBE) {
    var out = [];
    for (var i = 0; i < STEPS.length; i++) {
      if (STEPS[i].bmbeOnly && !wantsBMBE) continue;
      out.push(STEPS[i]);
    }
    return out;
  }

  return {
    RULES: RULES,
    STEPS: STEPS,
    pesosToCentavos: pesosToCentavos,
    formatPeso: formatPeso,
    dtiFee: dtiFee,
    bmbeEligibility: bmbeEligibility,
    taxpayerSize: taxpayerSize,
    addYears: addYears,
    buildSteps: buildSteps
  };
});
