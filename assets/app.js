/* BMBE & DTI helper — page glue. Reads inputs, renders verdicts and the checklist,
   persists to this browser only. All logic is in core.js (window.BMBE). No network. */
(function () {
  "use strict";
  var C = window.BMBE;
  var KEY = "omsme-bmbe-dti";
  var MONTHS = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];

  function $(id) { return document.getElementById(id); }
  function money(c) { return C.formatPeso(c); }

  // Persisted checkbox state, keyed by "<stepId>-<index>" so it survives step rebuilds.
  var state = { checks: {} };
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { var o = JSON.parse(raw); if (o && typeof o === "object") state = o; }
    } catch (e) { /* corrupt/blocked storage -> start fresh, never crash */ }
    if (!state.checks || typeof state.checks !== "object") state.checks = {};
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  var el = {
    scope: $("scope"), assets: $("assets"), gross: $("gross"),
    profession: $("profession"), wantbmbe: $("wantbmbe"), regdate: $("regdate")
  };
  var lateMode = "new";

  function isBlank(node) { return !node || String(node.value).trim() === ""; }

  function friendlyDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!m) return iso;
    return (+m[3]) + " " + MONTHS[(+m[2]) - 1] + " " + m[1];
  }

  function setVerdict(box, cls, stateText, bodyHtmlParts, ruleText) {
    box.className = "verdict" + (cls ? " " + cls : "");
    box.hidden = false;
    var head = box.querySelector(".vhead");
    var tag = head.querySelector(".tag-state");
    if (stateText) {
      if (!tag) { tag = document.createElement("span"); tag.className = "tag-state"; head.appendChild(tag); }
      tag.textContent = stateText;
    } else if (tag) { tag.remove(); }
    var body = box.querySelector(".vbody");
    body.textContent = "";
    // bodyHtmlParts: array of ["text"] or ["b","text"] for bold — built with DOM, no innerHTML.
    for (var i = 0; i < bodyHtmlParts.length; i++) {
      var part = bodyHtmlParts[i];
      if (Array.isArray(part)) { var b = document.createElement("strong"); b.textContent = part[1]; body.appendChild(b); }
      else body.appendChild(document.createTextNode(part));
    }
    var rule = box.querySelector(".vrule");
    if (rule) rule.textContent = ruleText || "";
  }

  function renderFee() {
    var f = C.dtiFee(el.scope.value, lateMode === "late");
    $("fee-terr-label").textContent = "Registration fee (" + f.scopeLabel + ")";
    $("fee-terr").textContent = money(f.territoryCentavos);
    $("fee-dst").textContent = money(f.dstCentavos);
    var surRow = $("fee-sur-row");
    if (f.surchargeCentavos > 0) { surRow.hidden = false; $("fee-sur").textContent = money(f.surchargeCentavos); }
    else surRow.hidden = true;
    $("fee-total").textContent = money(f.totalCentavos);
    $("fee-main").textContent = money(f.totalCentavos);
    $("fee-sub").textContent = f.scopeLabel + " scope" + (f.late ? " · late renewal" : "") +
      " · valid " + C.RULES.dti.validityYears + " years";
  }

  var BMBE_RULE = "Rule: RA 9178 (BMBE Act) as amended by RA 10644 — total assets not more than " +
    "₱3,000,000, excluding land; licensed professional services are not covered. Checked 22 Dec 2026.";

  function renderBmbe() {
    var box = $("bmbe-verdict");
    if (!el.wantbmbe.checked) { box.hidden = true; return; }
    if (el.profession.value === "yes") {
      setVerdict(box, "bad", "Not covered",
        ["Licensed professional services are ", ["", "not covered"],
          " by the BMBE exemption, whatever the assets."], BMBE_RULE);
      return;
    }
    if (isBlank(el.assets)) {
      setVerdict(box, "", "",
        ["Enter your total assets (excluding land) to check the ₱3,000,000 BMBE limit."], BMBE_RULE);
      return;
    }
    var assetsC = C.pesosToCentavos(el.assets.value);
    var r = C.bmbeEligibility({ assetsCentavos: assetsC });
    if (r.verdict === "within_limit") {
      setVerdict(box, "ok", "Within the asset limit",
        ["Your assets of ", ["", money(assetsC)], " are within the ₱3,000,000 limit (land excluded). " +
          "You may apply — the DTI Negosyo Center makes the final decision."], BMBE_RULE);
    } else {
      setVerdict(box, "warn", "Over the asset limit",
        ["Your assets of ", ["", money(assetsC)], " are above the ₱3,000,000 limit, so the BMBE " +
          "income-tax exemption would not apply."], BMBE_RULE);
    }
  }

  function renderSize() {
    var box = $("size-verdict");
    if (isBlank(el.gross)) { box.hidden = true; return; }
    var s = C.taxpayerSize(C.pesosToCentavos(el.gross.value));
    setVerdict(box, "", s.label,
      ["On ", ["", money(s.grossCentavos)], " of annual gross sales you are a ", ["", s.label + " taxpayer"], "."],
      "Rule: RA 11976 (Ease of Paying Taxes) — micro below ₱3M, small ₱3M–₱20M, medium ₱20M–₱1B, " +
      "large ₱1B and up. Checked 22 Dec 2026.");
  }

  function renderRenewal() {
    var box = $("renew-verdict");
    if (isBlank(el.regdate)) { box.hidden = true; return; }
    var parts = [];
    var bn = C.addYears(el.regdate.value, C.RULES.dti.validityYears);
    if (bn) parts.push("DTI business name expires " + friendlyDate(bn) + " (valid 5 years).");
    if (el.wantbmbe.checked) {
      var bm = C.addYears(el.regdate.value, C.RULES.bmbe.validityYears);
      if (bm) parts.push("BMBE Certificate of Authority expires " + friendlyDate(bm) + " (renew every 2 years).");
    }
    if (!parts.length) { box.hidden = true; return; }
    box.hidden = false;
    var body = $("renew-body");
    body.textContent = "";
    for (var i = 0; i < parts.length; i++) {
      if (i) body.appendChild(document.createElement("br"));
      body.appendChild(document.createTextNode(parts[i]));
    }
  }

  function renderSteps() {
    var host = $("steps");
    host.textContent = "";
    var steps = C.buildSteps(el.wantbmbe.checked);
    for (var i = 0; i < steps.length; i++) {
      var step = steps[i];
      var card = document.createElement("div");
      card.className = "stepcard";

      var head = document.createElement("div");
      head.className = "stephead";
      var no = document.createElement("span");
      no.className = "stepno"; no.textContent = String(i + 1);
      var h3 = document.createElement("h3"); h3.textContent = step.title;
      head.appendChild(no); head.appendChild(h3);
      card.appendChild(head);

      var ag = document.createElement("p");
      ag.className = "agency";
      ag.appendChild(document.createTextNode(step.agency + " · "));
      var a = document.createElement("a");
      a.href = step.link; a.textContent = "official page";
      a.rel = "noopener noreferrer"; a.target = "_blank";
      ag.appendChild(a);
      card.appendChild(ag);

      var ul = document.createElement("ul");
      ul.className = "tasklist";
      for (var j = 0; j < step.items.length; j++) {
        var li = document.createElement("li");
        var lbl = document.createElement("label");
        lbl.className = "taskitem";
        var cb = document.createElement("input");
        cb.type = "checkbox";
        var ckey = step.id + "-" + j;
        cb.checked = !!state.checks[ckey];
        cb.setAttribute("data-ck", ckey);
        cb.addEventListener("change", onCheck);
        var span = document.createElement("span");
        span.textContent = step.items[j];
        lbl.appendChild(cb); lbl.appendChild(span);
        li.appendChild(lbl); ul.appendChild(li);
      }
      card.appendChild(ul);
      host.appendChild(card);
    }
  }

  function onCheck(e) {
    state.checks[e.target.getAttribute("data-ck")] = e.target.checked;
    save();
  }

  function persistInputs() {
    state.scope = el.scope.value;
    state.late = lateMode;
    state.assets = el.assets.value;
    state.gross = el.gross.value;
    state.profession = el.profession.value;
    state.wantbmbe = el.wantbmbe.checked;
    state.regdate = el.regdate.value;
    save();
  }

  function renderAll() {
    renderFee(); renderBmbe(); renderSize(); renderRenewal(); renderSteps();
  }

  function onInput() { persistInputs(); renderAll(); }

  // late-renewal segmented control
  var lateBtns = document.querySelectorAll("[data-late]");
  function setLate(mode) {
    lateMode = mode;
    for (var i = 0; i < lateBtns.length; i++) {
      lateBtns[i].setAttribute("aria-pressed", lateBtns[i].getAttribute("data-late") === mode ? "true" : "false");
    }
    onInput();
  }
  for (var b = 0; b < lateBtns.length; b++) {
    lateBtns[b].addEventListener("click", (function (node) {
      return function () { setLate(node.getAttribute("data-late")); };
    })(lateBtns[b]));
  }

  ["scope", "assets", "gross", "profession", "regdate"].forEach(function (id) {
    var node = el[id];
    node.addEventListener("input", onInput);
    node.addEventListener("change", onInput);
  });
  el.wantbmbe.addEventListener("change", onInput);

  $("print").addEventListener("click", function () { window.print(); });
  $("reset").addEventListener("click", function () {
    el.scope.value = "city"; el.assets.value = ""; el.gross.value = "";
    el.profession.value = "no"; el.wantbmbe.checked = true; el.regdate.value = "";
    state = { checks: {} };
    setLate("new"); // also re-renders and persists
  });

  // restore from this browser
  function restore() {
    load();
    if (state.scope && C.RULES.dti.scopes[state.scope]) el.scope.value = state.scope;
    if (typeof state.assets === "string") el.assets.value = state.assets;
    if (typeof state.gross === "string") el.gross.value = state.gross;
    if (state.profession === "yes" || state.profession === "no") el.profession.value = state.profession;
    if (typeof state.wantbmbe === "boolean") el.wantbmbe.checked = state.wantbmbe;
    if (typeof state.regdate === "string") el.regdate.value = state.regdate;
    lateMode = state.late === "late" ? "late" : "new";
    for (var i = 0; i < lateBtns.length; i++) {
      lateBtns[i].setAttribute("aria-pressed", lateBtns[i].getAttribute("data-late") === lateMode ? "true" : "false");
    }
  }

  restore();
  renderAll();
})();
