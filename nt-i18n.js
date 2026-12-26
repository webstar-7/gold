/* ============================================================
   NYANSATEK app language: English or French (Phase 5).

   The app is written in English. In French, every piece of text whose
   English wording is in the French dictionary (nt-i18n-fr.js,
   window.NT_FR) is swapped for its French as it appears on screen,
   including screens drawn later, alert/confirm/prompt messages and
   pages opened for printing. Anything not in the dictionary stays in
   English, so nothing breaks.

   Which language:
     1. the person's own choice on this device (localStorage nt_lang),
        made with the English · Français switch (sign-in screen, Settings);
     2. otherwise the business's country: Togo, Côte d'Ivoire and
        Cameroon read in French. The app tells us the country with
        NTI18N.setCountry(code or name) once it knows it.

   Dictionary keys are the English text with spaces collapsed. A key
   may contain {0}, {1}... for numbers or names that change, e.g.
   "{0} students marked present". Leading icons/emoji and a trailing
   colon or asterisk are handled here, so "📋 Report Cards" and
   "Name:" only need "Report Cards" and "Name".
   Put data-no-translate on anything that must stay as it is.
   Same file in School, Gold, HRMS and Resources (nt-i18n.js) and the Team Portal (js/nt-i18n-app.js): keep them identical.
   ============================================================ */
(function () {
  var KEY = "nt_lang";
  var FR_CODES = { TG: 1, CI: 1, CM: 1 };
  var FR_NAMES = { "togo": "TG", "cote d'ivoire": "CI", "côte d'ivoire": "CI", "côte d’ivoire": "CI", "cote d’ivoire": "CI", "ivory coast": "CI", "cameroon": "CM", "cameroun": "CM" };
  var chosen = null;
  try { chosen = localStorage.getItem(KEY); } catch (e) { /* private mode */ }
  var lang = "en", country = null, observer = null, started = false;
  var exact = null, templ = [], memo = Object.create(null);
  var ATTRS = ["placeholder", "title", "aria-label", "data-tip"];
  var SKIP = /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|CODE|PRE)$/;
  var norm = function (s) { return String(s).replace(/\s+/g, " ").trim(); };
  var esc = function (s) { return s.replace(/[.*+?^$()|[\]\\]/g, "\\$&"); };

  var MONTHS = { January: "janvier", February: "février", March: "mars", April: "avril", May: "mai", June: "juin", July: "juillet", August: "août", September: "septembre", October: "octobre", November: "novembre", December: "décembre",
    Jan: "janv.", Feb: "févr.", Mar: "mars", Apr: "avr.", Jun: "juin", Jul: "juil.", Aug: "août", Sep: "sept.", Sept: "sept.", Oct: "oct.", Nov: "nov.", Dec: "déc." };
  var DAYS = { Monday: "lundi", Tuesday: "mardi", Wednesday: "mercredi", Thursday: "jeudi", Friday: "vendredi", Saturday: "samedi", Sunday: "dimanche",
    Mon: "lun.", Tue: "mar.", Wed: "mer.", Thu: "jeu.", Fri: "ven.", Sat: "sam.", Sun: "dim." };
  var MON_RE = "(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)";
  var DAY_RE = "(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Wed|Thu|Fri|Sat|Sun)";
  var DATE_PATTERNS = [
    // "Monday, 26 December 2026" / "Mon 26 Dec" / "26 Dec 2026"
    [new RegExp("^(?:" + DAY_RE + ",? )?(\\d{1,2}) " + MON_RE + "\\.?(?:,? (\\d{4}))?(?:,? (\\d{1,2}:\\d{2}(?::\\d{2})?))?$"), function (m) { return (m[1] ? DAYS[m[1]] + " " : "") + m[2] + " " + MONTHS[m[3]] + (m[4] ? " " + m[4] : "") + (m[5] ? " " + m[5] : ""); }],
    // "December 26, 2026" / "Dec 26"
    [new RegExp("^(?:" + DAY_RE + ",? )?" + MON_RE + "\\.? (\\d{1,2})(?:,? (\\d{4}))?$"), function (m) { return (m[1] ? DAYS[m[1]] + " " : "") + m[3] + " " + MONTHS[m[2]] + (m[4] ? " " + m[4] : ""); }],
    // "December 2026"
    [new RegExp("^" + MON_RE + " (\\d{4})$"), function (m) { return MONTHS[m[1]] + " " + m[2]; }],
    [new RegExp("^" + DAY_RE + "$"), function (m) { return DAYS[m[1]]; }],
    [new RegExp("^" + MON_RE + "$"), function (m) { return MONTHS[m[1]]; }],
  ];

  function build() {
    exact = Object.create(null); templ = [];
    var d = window.NT_FR || {};
    Object.keys(d).forEach(function (k) {
      var v = d[k]; if (!v) return;
      var key = norm(k);
      if (!/\{\d+\}/.test(key)) { exact[key] = v; return; }
      var parts = key.split(/\{(\d+)\}/), src = "^", order = [], lit = "";
      for (var i = 0; i < parts.length; i++) {
        if (i % 2) { src += "(.+?)"; order.push(+parts[i]); }
        else { src += esc(parts[i]); if (parts[i].length > lit.length) lit = parts[i]; }
      }
      var litAll = parts.filter(function (x, i) { return i % 2 === 0; }).join("").replace(/[\s\W]+/g, "");
      templ.push({ re: new RegExp(src + "$"), key: key, order: order, fr: v, lit: lit, len: key.length, weak: litAll.length < 8 });
      // "Sentence. {0}" where {0} is a button or link drawn separately: the sentence alone matches too
      var bare = key.replace(/^\{\d+\}\s*/, "").replace(/\s*\{\d+\}$/, "");
      if (bare !== key && !/\{\d+\}/.test(bare) && bare.length > 12 && !exact[bare]) exact[bare] = v.replace(/^\{\d+\}\s*/, "").replace(/\s*\{\d+\}$/, "");
    });
    templ.sort(function (a, b) { return b.lit.length - a.lit.length || b.len - a.len; });
    memo = Object.create(null);
  }

  // Core lookup on a trimmed string; null if unknown.
  function lookup(k) {
    if (exact[k]) return exact[k];
    for (var i = 0; i < templ.length; i++) {
      var p = templ[i];
      if (p.lit && k.indexOf(p.lit) === -1) continue;
      var m = k.match(p.re);
      if (!m) continue;
      // a template that is mostly values ("{0} to {1}") must not swallow a sentence
      if (p.weak && (m.slice(1).some(function (g) { return g.split(" ").length > 3; }) || (/^\s*\{\d+\}\s*\S{1,3}\s*\{\d+\}\s*$/.test(p.key) && !m.slice(1).some(function (g) { return /\d/.test(g); })))) continue;
      var vals = [];
      p.order.forEach(function (n, j) {
        var g = m[j + 1], tg = g.trim(), tr = exact[tg] || (/[A-Za-z]{3}/.test(tg) && tg !== k ? lookup(tg) : null);
        vals[n] = tr ? g.replace(tg, tr) : g;   // a known word inside the sentence is translated too
      });
      return p.fr.replace(/\{(\d+)\}/g, function (_, n) { return vals[+n] != null ? vals[+n] : ""; });
    }
    for (var d = 0; d < DATE_PATTERNS.length; d++) { var dm = k.match(DATE_PATTERNS[d][0]); if (dm) return DATE_PATTERNS[d][1](dm); }
    var sep = k.indexOf(" · ") > 0 ? " · " : k.indexOf(" | ") > 0 ? " | " : null;
    if (sep) { // "Sat 26 Dec · Business name": each part on its own
      var parts = k.split(sep), changed = false;
      parts = parts.map(function (x) { var y = lookup(x); if (y) { changed = true; return y; } return x; });
      if (changed) return parts.join(sep);
    }
    var nm = k.match(/^([\d.,\s]+)\s+([A-Za-z].*)$/); // "12 students"
    if (nm) { var rest = exact[nm[2]]; if (rest) return nm[1] + " " + rest; }
    return null;
  }

  // Full lookup: leading icons/emoji and trailing ":" "*" "…" are kept around the translated core.
  function fr(text) {
    if (!exact) build();
    var k = norm(text);
    if (!k || !/[A-Za-z]/.test(k)) return null;
    if (k in memo) return memo[k];
    var out = lookup(k);
    if (!out) {
      var m = k.match(/^([^A-Za-z0-9{'"(]*)([\s\S]*?)(\s*(?:\.\.\.|[:*…;,])+)?$/);
      if (m && (m[1] || m[3])) {
        var core = m[2].trim(), t = core && lookup(core);
        if (t) out = m[1] + t + (m[3] ? (/^\s*:/.test(m[3]) ? " " + m[3].trim() : m[3].trim()) : "");
      }
    }
    return (memo[k] = out || null);
  }

  function textNode(n) {
    var p = n.parentElement;
    if (!p || SKIP.test(p.tagName) || p.isContentEditable || p.closest("[data-no-translate]")) return;
    var t = fr(n.nodeValue);
    if (t && t !== norm(n.nodeValue)) {
      // an <option> with no value attribute submits its text: keep the English as its value
      if (p.tagName === "OPTION" && !p.hasAttribute("value")) p.setAttribute("value", p.textContent.trim());
      var lead = n.nodeValue.match(/^\s*/)[0], trail = n.nodeValue.match(/\s*$/)[0];
      n.nodeValue = lead + t + trail;
    }
  }
  function element(el) {
    if (!el.getAttribute || (el.closest && el.closest("[data-no-translate]"))) return;
    for (var i = 0; i < ATTRS.length; i++) { var v = el.getAttribute(ATTRS[i]); var t = v && fr(v); if (t) el.setAttribute(ATTRS[i], t); }
    if (el.tagName === "INPUT" && /^(submit|button|reset)$/.test(el.type)) { var tv = fr(el.value); if (tv) el.value = tv; }
    if (el.hasAttribute && el.hasAttribute("data-nt-lang") && !el.firstChild) mountSwitch(el);
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) return textNode(root);
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) element(root);
    var els = root.querySelectorAll ? root.querySelectorAll("*") : [];
    for (var i = 0; i < els.length; i++) element(els[i]);
    var w = (root.ownerDocument || root).createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) textNode(n);
  }
  function observe() {
    if (observer || !document.body) return;
    observer = new MutationObserver(function (list) {
      observer.disconnect();
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === "characterData") textNode(m.target);
        else if (m.type === "attributes") element(m.target);
        else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
      }
      observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat(["value"]) });
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat(["value"]) });
  }

  // An HTML string in French (pages written into a print window, PDF templates).
  function html(str) {
    if (lang !== "fr" || typeof str !== "string" || !/[A-Za-z]/.test(str)) return str;
    try {
      var whole = /<html[\s>]/i.test(str);
      var doc = new DOMParser().parseFromString(whole ? str : "<!doctype html><body>" + str, "text/html");
      walk(doc.body); if (doc.title) { var tt = fr(doc.title); if (tt) doc.title = tt; }
      if (whole) { doc.documentElement.lang = "fr"; return "<!DOCTYPE html>\n" + doc.documentElement.outerHTML; }
      return doc.body.innerHTML;
    } catch (e) { return str; }
  }

  function t(s) { return lang === "fr" && typeof s === "string" ? fr(s) || multi(s) : s; }
  // Messages made of several sentences or lines: translate each one that is known.
  function multi(s) {
    var parts = s.split(/(\n+|(?<=[.!?])\s+)/);
    if (parts.length < 2) return s;
    return parts.map(function (p) { return /^\s+$/.test(p) ? p : fr(p) || p; }).join("");
  }

  var nativeAlert = window.alert, nativeConfirm = window.confirm, nativePrompt = window.prompt, nativeOpen = window.open;
  function patch() {
    window.alert = function (m) { return nativeAlert.call(window, t(m)); };
    window.confirm = function (m) { return nativeConfirm.call(window, t(m)); };
    window.prompt = function (m, d) { return nativePrompt.call(window, t(m), d); };
    window.open = function () {
      var w = nativeOpen.apply(window, arguments);
      if (w && lang === "fr") {
        try {
          var doc = w.document, write = doc.write.bind(doc);
          // pages written into a new window (printing) are translated as they are written
          doc.write = function (h) { return write(html(h)); };
          doc.writeln = function (h) { return write(html(h) + "\n"); };
        } catch (e) { /* another origin */ }
      }
      return w;
    };
  }

  // PDFs drawn with jsPDF (report cards, rosters, reports) and its autoTable plugin.
  function patchPdf() {
    var ns = window.jspdf;
    var J = ns && ns.jsPDF;
    if (!J || J.__ntFr) return;
    var tx = function (v) { return typeof v === "string" ? t(v) : Array.isArray(v) ? v.map(tx) : v; };
    var cell = function (c) { return typeof c === "string" ? t(c) : c && typeof c === "object" && typeof c.content === "string" ? Object.assign({}, c, { content: t(c.content) }) : c; };
    var rows = function (r) { return Array.isArray(r) ? r.map(function (row) { return Array.isArray(row) ? row.map(cell) : row; }) : r; };
    function dress(d) {
      ["text", "splitTextToSize"].forEach(function (m) {
        var f = d[m]; if (typeof f !== "function") return;
        d[m] = function (s) { var a = Array.prototype.slice.call(arguments); a[0] = tx(s); return f.apply(d, a); };
      });
      var at = d.autoTable;
      if (typeof at === "function") d.autoTable = function (o) {
        var a = Array.prototype.slice.call(arguments);
        if (o && typeof o === "object" && !Array.isArray(o)) a[0] = Object.assign({}, o, { head: rows(o.head), body: rows(o.body), foot: rows(o.foot) });
        return at.apply(d, a);
      };
      return d;
    }
    // every new PDF document gets French text (each jsPDF document carries its own text functions)
    var W = function () { var d = Object.create(J.prototype); var r = J.apply(d, arguments); return dress(r && typeof r === "object" ? r : d); };
    W.prototype = J.prototype; Object.keys(J).forEach(function (k) { W[k] = J[k]; }); W.API = J.API; W.__ntFr = true;
    try { ns.jsPDF = W; } catch (e) { /* read-only export */ }
    if (window.jsPDF === J) window.jsPDF = W;
  }

  function translateAll() {
    patchPdf(); setTimeout(patchPdf, 1500); setTimeout(patchPdf, 6000); // jsPDF may load after us
    if (!exact) build();
    document.documentElement.lang = "fr";
    var tt = fr(document.title); if (tt) document.title = tt;
    walk(document.body);
    observe();
  }
  function useFrench() {
    if (lang === "fr") return;
    lang = "fr"; patch();
    if (document.body) translateAll(); else document.addEventListener("DOMContentLoaded", translateAll);
    fire();
  }
  function setLang(l, remember) {
    if (remember) { chosen = l; try { localStorage.setItem(KEY, l); } catch (e) { /* ignore */ } }
    if (l === lang) return;
    if (l === "fr") useFrench(); else location.reload(); // back to English: a fresh page is simplest
  }
  function codeOf(c) {
    if (!c) return null;
    var s = String(c).trim();
    if (/^[A-Za-z]{2}$/.test(s)) return s.toUpperCase();
    return FR_NAMES[s.toLowerCase()] || s;
  }
  function setCountry(c) {
    country = codeOf(c);
    try { localStorage.setItem("nt_country_seen", country || ""); } catch (e) { /* ignore */ } // so the sign-in screen matches next time
    if (!chosen) setLang(FR_CODES[country] ? "fr" : "en", false);
  }

  var listeners = [];
  function fire() { listeners.forEach(function (f) { try { f(lang); } catch (e) { /* ignore */ } }); }

  // The English · Français switch. Any element with data-nt-lang gets one.
  function mountSwitch(el) {
    el.setAttribute("data-no-translate", "");
    el.innerHTML = "";
    var mk = function (l, label) {
      var a = document.createElement("button");
      a.type = "button"; a.textContent = label; a.setAttribute("data-l", l);
      a.style.cssText = "background:none;border:0;padding:2px 4px;cursor:pointer;font:inherit;color:inherit;" + (l === lang ? "font-weight:700;text-decoration:underline;" : "opacity:.75;");
      a.addEventListener("click", function () { setLang(l, true); });
      return a;
    };
    var dot = document.createElement("span"); dot.textContent = "·"; dot.style.opacity = ".6";
    el.appendChild(mk("en", "English")); el.appendChild(dot); el.appendChild(mk("fr", "Français"));
  }
  onChange(function () { document.querySelectorAll("[data-nt-lang]").forEach(mountSwitch); });
  function onChange(f) { listeners.push(f); }

  // Fill any empty language switch, including ones drawn later (sign-in screen, Settings).
  function mountAll(root) {
    (root || document).querySelectorAll && (root || document).querySelectorAll("[data-nt-lang]").forEach(function (el) { if (!el.firstChild) mountSwitch(el); });
  }
  function start() {
    if (started) return; started = true;
    mountAll();
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) for (var j = 0; j < list[i].addedNodes.length; j++) {
        var n = list[i].addedNodes[j];
        if (n.nodeType === 1 && (n.hasAttribute("data-nt-lang") || n.querySelector("[data-nt-lang]"))) { mountAll(n.parentNode || n); return; }
      }
    }).observe(document.body, { childList: true, subtree: true });
    if (chosen === "fr") useFrench();
    else if (!chosen) { var seen = null; try { seen = localStorage.getItem("nt_country_seen"); } catch (e) { /* ignore */ } if (FR_CODES[seen]) useFrench(); }
  }

  window.NTI18N = { get: function () { return lang; }, set: setLang, setCountry: setCountry, t: t, html: html, fr: fr, onChange: onChange, mount: mountSwitch, rebuild: function () { build(); if (lang === "fr") walk(document.body); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
