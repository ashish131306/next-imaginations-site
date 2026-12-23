// api-base.js: points the site's API calls at the backend service.
//
// The pages call relative URLs like fetch("/api/enquiries"). The static site
// has no backend on its own origin, so this shim rewrites any relative
// /api/... request to the API host, with the sign-in cookie. The cookie belongs
// to the API host alone. Browsers send it because both addresses are one site.
(function () {
  var API_BASE = /(^|\.)nextimaginations\.com$/.test(location.hostname)
    ? "https://api.nextimaginations.com"
    : "https://next-imaginations-api.onrender.com";

  // Local development (node server.js serving the site itself): leave
  // relative URLs alone so everything still works same-origin.
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { window.__API_BASE = ""; return; }

  window.__API_BASE = API_BASE;

  var origFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    if (url.indexOf("/api/") === 0) {
      var full = API_BASE.replace(/\/$/, "") + url;
      init = Object.assign({}, init, { credentials: "include" });
      if (typeof input === "string") { input = full; }
      else { input = new Request(full, Object.assign({}, input, { credentials: "include" })); }
    }
    return origFetch(input, init);
  };

  // Links that navigate straight to the API (data export, invoice PDFs).
  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('a[href^="/api/"]').forEach(function (a) {
      a.href = API_BASE + a.getAttribute("href");
    });
  });
})();

// The hidden check on forms. The server hands out a small sum, and the browser
// solves it while the visitor is still typing. Nobody notices it, but a script
// that wants to send hundreds of forms has to solve one for each. No other
// company is involved and nothing about the visitor is recorded.
(function () {
  // the constants of SHA-256
  var H0 = [1779033703, -1150833019, 1013904242, -1521486534, 1359893119, -1694144372, 528734635, 1541459225];
  var K = [
    1116352408, 1899447441, -1245643825, -373957723, 961987163, 1508970993, -1841331548, -1424204075,
    -670586216, 310598401, 607225278, 1426881987, 1925078388, -2132889090, -1680079193, -1046744716,
    -459576895, -272742522, 264347078, 604807628, 770255983, 1249150122, 1555081692, 1996064986,
    -1740746414, -1473132947, -1341970488, -1084653625, -958395405, -710438585, 113926993, 338241895,
    666307205, 773529912, 1294757372, 1396182291, 1695183700, 1986661051, -2117940946, -1838011259,
    -1564481375, -1474664885, -1035236496, -949202525, -778901479, -694614492, -200395387, 275423344,
    430227734, 506948616, 659060556, 883997877, 958139571, 1322822218, 1537002063, 1747873779,
    1955562222, 2024104815, -2067236844, -1933114872, -1866530822, -1538233109, -1090935817, -965641998];
  var w = new Int32Array(64);
  /* the first 32 bits of SHA-256 for a text of up to 55 plain letters: all the check looks at */
  function firstWord(text) {
    var len = text.length, j, t;
    for (j = 0; j < 16; j++) w[j] = 0;
    for (j = 0; j < len; j++) w[j >> 2] |= text.charCodeAt(j) << (24 - (j & 3) * 8);
    w[len >> 2] |= 128 << (24 - (len & 3) * 8); w[15] = len * 8;
    for (j = 16; j < 64; j++) {
      var a0 = w[j - 15], b0 = w[j - 2];
      w[j] = (w[j - 16] + ((a0 >>> 7 | a0 << 25) ^ (a0 >>> 18 | a0 << 14) ^ a0 >>> 3) + w[j - 7] + ((b0 >>> 17 | b0 << 15) ^ (b0 >>> 19 | b0 << 13) ^ b0 >>> 10)) | 0;
    }
    var a = H0[0], b = H0[1], c = H0[2], d = H0[3], e = H0[4], f = H0[5], g = H0[6], h = H0[7];
    for (j = 0; j < 64; j++) {
      t = (h + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + (e & f ^ ~e & g) + K[j] + w[j]) | 0;
      h = g; g = f; f = e; e = (d + t) | 0;
      t = (t + ((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & b ^ a & c ^ b & c)) | 0;
      d = c; c = b; b = a; a = t;
    }
    return (a + H0[0]) | 0;
  }
  /* a few milliseconds at a time, so typing and scrolling never stutter */
  function solve(q) {
    return new Promise(function (done) {
      var k = 0, need = 32 - q.bits;
      (function go() {
        var end = performance.now() + 8;
        do { for (var m = 0; m < 200; m++, k++) if (firstWord(q.salt + ":" + k) >>> need === 0) return done(k); } while (performance.now() < end);
        setTimeout(go, 0);
      })();
    });
  }
  var next = null, since = 0;
  function warm() {
    if (next && Date.now() - since < 6e5) return next;
    since = Date.now();
    next = fetch("/api/human").then(function (r) { return r.json(); }).then(function (q) {
      if (!q || !q.salt) return undefined;
      return solve(q).then(function (k) { return { salt: q.salt, bits: q.bits, sig: q.sig, n: k }; });
    }).catch(function () { next = null; return undefined; });
    return next;
  }
  window.niHuman = {
    solve: solve,
    /** Starts as soon as somebody touches the form, so it is finished before they send it. */
    watch: function (form) { form.addEventListener("focusin", warm); form.addEventListener("pointerdown", warm); },
    /** One finished check, for one form. */
    take: function () { var p = warm(); next = null; return p; }
  };
})();
