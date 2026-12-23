/* account.js: auth (password + OTP + MFA) and the client dashboard.
   Talks only to /api/auth/*; session lives in an httpOnly cookie. */
(() => {
  "use strict";
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const API_ROOT = (window.__API_BASE || "");
  const api = async (path, opts = {}) => {
    const res = await fetch(API_ROOT + "/api/auth" + path, {
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      ...opts,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    let data = {};
    try { data = await res.json(); } catch (_) {}
    return { status: res.status, ...data };
  };
  const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
  const refNo = (id) => "NI-" + String(id || "").slice(-6).toUpperCase();
  const when = (s) => { try { return new Date(s.replace(" ", "T") + (s.includes("Z") ? "" : "Z")).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); } catch (_) { return s; } };
  const err = (box, msg) => { if (box) { box.textContent = msg || ""; box.classList.toggle("show", Boolean(msg)); } };
  const ok = (box, msg) => { if (box) { box.textContent = msg || ""; box.classList.toggle("show", Boolean(msg)); } };
  const dev = (box, code) => { if (box) { box.textContent = code ? `Test mode. Your code: ${code}` : ""; box.classList.toggle("show", Boolean(code)); } };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ═════════ AUTH PAGE ═════════ */
  const authCard = $("[data-auth]");
  if (authCard) {
    // Already signed in? Straight to the dashboard.
    api("/me").then((r) => { if (r.ok) location.replace("/profile" + location.hash); });

    const tabs = $$(".auth__tab", authCard);
    const panes = $$(".auth__pane", authCard);
    const show = (id) => {
      tabs.forEach((t) => t.classList.toggle("on", t.dataset.tab === id));
      panes.forEach((p) => p.classList.toggle("on", p.dataset.pane === id));
    };
    tabs.forEach((t) => t.addEventListener("click", () => show(t.dataset.tab)));
    $$("[data-goto]", authCard).forEach((b) => b.addEventListener("click", () => show(b.dataset.goto)));

    /* password sign-in (with MFA step): */
    const fLogin = $("[data-login]");
    fLogin.addEventListener("submit", async (e) => {
      e.preventDefault();
      const box = $(".form-error", fLogin), devbox = $(".devnote", fLogin);
      err(box, ""); dev(devbox, "");
      const email = fLogin.email.value.trim(), password = fLogin.password.value;
      const r = await api("/login", { method: "POST", body: { email, password } });
      if (!r.ok) return err(box, r.error);
      if (r.next === "mfa") {
        $("[data-login-step1]", fLogin).style.display = "none";
        $("[data-login-mfa]", fLogin).style.display = "block";
        dev(devbox, r.devOtp);
        return;
      }
      if (r.next === "totp") {
        $("[data-login-step1]", fLogin).style.display = "none";
        $("[data-login-totp]", fLogin).style.display = "block";
        return;
      }
      location.href = "/profile" + location.hash; // an email link can point at one section
    });
    const mfaResend = $("[data-mfa-resend]");
    if (mfaResend) mfaResend.addEventListener("click", async (ev) => {
      ev.preventDefault();
      mfaResend.textContent = "sending…";
      const r = await api("/login", { method: "POST", body: { email: fLogin.email.value.trim(), password: fLogin.password.value } });
      mfaResend.textContent = (r.ok && r.next === "mfa") ? "sent, please check your inbox" : (r.error || "could not send");
      setTimeout(() => { mfaResend.textContent = "Send a new code"; }, 6000);
    });
    $("[data-login-mfa-btn]").addEventListener("click", async () => {
      const box = $(".form-error", fLogin);
      const r = await api("/login/mfa", { method: "POST", body: { email: fLogin.email.value.trim(), code: fLogin.mfacode.value.trim() } });
      if (!r.ok) return err(box, r.error);
      location.href = "/profile" + location.hash; // an email link can point at one section
    });
    const totpLoginBtn = $("[data-login-totp-btn]");
    if (totpLoginBtn) totpLoginBtn.addEventListener("click", async () => {
      const box = $("[data-login-totp-err]");
      const r = await api("/login/totp", { method: "POST", body: { email: fLogin.email.value.trim(), code: fLogin.totpcode.value.trim() } });
      if (!r.ok) return err(box, r.error);
      location.href = "/profile" + location.hash; // an email link can point at one section
    });

    /* OTP sign-in: */
    const fOtp = $("[data-otp]");
    $("[data-otp-send]").addEventListener("click", async () => {
      const box = $(".form-error", fOtp), good = $(".form-ok", fOtp), devbox = $(".devnote", fOtp);
      err(box, ""); ok(good, "");
      const email = fOtp.email.value.trim();
      if (!email) return err(box, "Please enter your email address.");
      const r = await api("/otp/request", { method: "POST", body: { email } });
      if (!r.ok) return err(box, r.error);
      ok(good, r.message || "We have sent the code. Please check your inbox.");
      dev(devbox, r.devOtp);
      $("[data-otp-step2]", fOtp).style.display = "block";
    });
    fOtp.addEventListener("submit", async (e) => {
      e.preventDefault();
      const box = $(".form-error", fOtp);
      const r = await api("/otp/verify", { method: "POST", body: { email: fOtp.email.value.trim(), code: fOtp.code.value.trim() } });
      if (!r.ok) return err(box, r.error);
      if (r.next === "totp") { // the emailed code replaces the password, not the authenticator
        show("login");
        $("[data-login-step1]", fLogin).style.display = "none";
        $("[data-login-totp]", fLogin).style.display = "block";
        fLogin.totpcode.focus();
        return;
      }
      location.href = "/profile" + location.hash; // an email link can point at one section
    });

    /* registration (consent required) + email verification: */
    const fReg = $("[data-register]");
    fReg.addEventListener("submit", async (e) => {
      e.preventDefault();
      const box = $(".form-error", fReg), devbox = $(".devnote", fReg);
      err(box, "");
      if (!fReg.consent.checked) return err(box, "Please accept the Terms of Service and Privacy Policy to continue.");
      const ref = new URLSearchParams(location.search).get("ref") || "";
      const body = {
        ref,
        name: fReg.name.value.trim(), email: fReg.email.value.trim(),
        password: fReg.password.value, phone: fReg.phone.value.trim(), company: fReg.company.value.trim(),
        consent: true, marketing: fReg.marketing.checked,
      };
      const r = await api("/register", { method: "POST", body });
      if (!r.ok) return err(box, r.error);
      $("[data-reg-step1]", fReg).style.display = "none";
      $("[data-reg-verify]", fReg).style.display = "block";
      dev(devbox, r.devOtp);
    });
    const regResend = $("[data-reg-resend]");
    if (regResend) regResend.addEventListener("click", async (ev) => {
      ev.preventDefault();
      regResend.textContent = "sending…";
      const r = await api("/verify-email/resend", { method: "POST", body: { email: fReg.email.value.trim() } });
      regResend.textContent = r.ok ? "sent, please check your inbox" : (r.error || "could not send, try again");
      if (r.devOtp) dev($("[data-reg-dev]"), r.devOtp);
      setTimeout(() => { regResend.textContent = "send a new code"; }, 6000);
    });
    $("[data-reg-verify-btn]").addEventListener("click", async () => {
      const box = $(".form-error", fReg);
      const r = await api("/verify-email", { method: "POST", body: { email: fReg.email.value.trim(), code: fReg.vcode.value.trim() } });
      if (!r.ok) return err(box, r.error);
      location.href = "/profile" + location.hash; // an email link can point at one section
    });
  }

  /* ═════════ DASHBOARD ═════════ */
  const dash = $("[data-dash]");
  if (dash) {
    let me = null;

    const nav = $$(".dash__link"), panels = $$(".dash__panel");
    document.addEventListener("click", (e) => { const b = e.target.closest("[data-go]"); if (b) $(`.dash__link[data-panel=${b.dataset.go}]`).click(); }); // also for buttons added later
    const open = (id) => {
      nav.forEach((n) => n.classList.toggle("on", n.dataset.panel === id));
      panels.forEach((p) => p.classList.toggle("on", p.dataset.panel === id));
      history.replaceState(null, "", "#" + id);
    };
    nav.forEach((n) => n.addEventListener("click", () => open(n.dataset.panel)));

    const paintBadges = () => {
      $("[data-hello]").textContent = me.name.split(" ")[0];
      $("[data-me-email]").textContent = me.email;
      $("[data-b-verified]").className = "badge " + (me.emailVerified ? "ok" : "warn");
      $("[data-b-verified]").textContent = me.emailVerified ? "Email verified" : "Email not verified";
      const twoStep = me.mfaEnabled || me.totpEnabled;
      $("[data-b-mfa]").className = "badge " + (twoStep ? "ok" : "warn");
      $("[data-b-mfa]").textContent = twoStep ? "Two-step sign-in on" : "Two-step sign-in off";
      $("[data-member-since]").textContent = when(me.createdAt);
      // Signed in with an emailed code: a forgotten password can be replaced without the old one.
      const cur = $("#cp-cur");
      if (cur) { cur.required = !me.canSetPassword; cur.closest(".field").style.display = me.canSetPassword ? "none" : ""; }
      const f = $("[data-profile-form]");
      f.name.value = me.name; f.phone.value = me.phone; f.company.value = me.company; f.marketing.checked = me.marketingOptin;
      $("[data-consent-line]").textContent = `Consent version ${me.consentVersion}, given ${when(me.consentAt)}.`;
      const sw = $("[data-mfa-state]");
      sw.textContent = me.mfaEnabled ? "Enabled" : "Disabled";
      $("[data-mfa-toggle]").textContent = me.mfaEnabled ? "Turn off" : "Turn on";
      const tw = $("[data-totp-state]");
      if (tw) { tw.textContent = me.totpEnabled ? "Enabled" : "Disabled"; $("[data-totp-toggle]").textContent = me.totpEnabled ? "Turn off" : "Set up"; }
    };

    (async () => {
      const r = await api("/me");
      if (!r.ok) return location.replace("/account" + location.hash);
      me = r.user; paintBadges();

      // Load the Razorpay key BEFORE rendering payments, so the Pay-now button
      // reliably appears on pending invoices (avoids an async render race).
      const cfg = await fetch("/api/config").then((x) => x.json()).catch(() => ({}));
      window.__rzp = cfg.rzpKey || null;

      const [o, p, e] = await Promise.all([api("/me/orders"), api("/me/payments"), api("/me/enquiries")]);
      const orders = o.orders || [], pays = p.payments || [], enqs = e.enquiries || [];

      $("[data-k-orders]").textContent = orders.length;
      $("[data-k-paid]").textContent = inr(pays.filter((x) => x.status === "received").reduce((a, b) => a + b.amount_inr, 0));
      $("[data-k-enqs]").textContent = enqs.length;

      const fill = (sel, rows, empty, render) => {
        const host = $(sel);
        host.innerHTML = rows.length
          ? `<table class="tbl">${render(rows)}</table>`
          : `<div class="empty">${empty}</div>`;
        const names = Array.from(host.querySelectorAll("th"), (th) => th.textContent); // on phones each value shows its own name
        host.querySelectorAll("td").forEach((td) => { const n = names[td.cellIndex]; if (n) td.dataset.l = n; });
      };
      const STAGES = ["Discovery","Design","Build","Review","Live","Care"];
      const railFor = (r) => (r.status === "active" || r.status === "delivered")
        ? `<div class="rail">${STAGES.map((s2, i) => `<div class="rail__step ${i < (r.stage ?? 0) ? "done" : i === (r.stage ?? 0) ? "now" : ""}"><span class="rail__dot"></span><span class="rail__lbl">${s2}</span></div>`).join("")}</div>` : "";
      // the question clients open this page with: where is my project?
      const DOING = ["We are agreeing the goals and the brief with you.", "We are designing the screens. You approve them before we build.", "We are building, in small steps you can review.", "It is built. We are testing it with you.", "It is live.", "It is live, and we are looking after it."];
      const live = orders.filter((r) => r.status === "active" || r.status === "delivered"), quoted = orders.filter((r) => r.status === "quoted");
      const sheet = (kind, title, body) => `<article class="sheet"><div class="sheet__head"><p class="sheet__from"><svg class="mk" viewBox="0 0 95 96" aria-hidden="true"><use href="#ni"/></svg>${kind}</p><p class="sheet__kind">${title}</p></div>${body}</article>`;
      const due = pays.filter((x) => x.status === "pending"), say = (t) => "https://wa.me/918930006242?text=" + encodeURIComponent(t);
      const cards = [
        ...due.slice(0, 2).map((x) => sheet("Invoice to pay", refNo(x.id), `<h2 class="sheet__title">${inr(x.amount_inr)}</h2><p>Sent on ${when(x.paid_at || x.created_at)}. The PDF and the ways to pay are under Payments.</p><div class="btns2">${window.__rzp ? `<button class="btn btn--solid" type="button" data-pay="${esc(x.id)}">Pay now</button>` : ""}<button class="btn${window.__rzp ? "" : " btn--solid"}" type="button" data-go="payments">See this invoice</button></div>`)),
        ...quoted.slice(0, 2).map((r) => sheet("Your quote", refNo(r.id), `<h2 class="sheet__title">${esc(r.title)}</h2><p>Your quote is ready. Work starts when you say yes.</p><ul class="lines" style="margin-top:.8rem"><li><span>Quoted price</span><b>${inr(r.amount_inr)}</b></li></ul><a class="btn btn--solid" href="${say(`Hello, this is about quote ${refNo(r.id)}, ${r.title}.`)}" target="_blank" rel="noopener" style="margin-top:1.2rem">Reply to this quote</a>`)),
        ...live.slice(0, 3).map((r) => sheet("Your project", refNo(r.id), `<h2 class="sheet__title">${esc(r.title)}</h2><p>${DOING[r.stage ?? 0] || ""}</p>${railFor(r)}<ul class="lines" style="margin-top:1.2rem"><li><span>Agreed price</span><b>${inr(r.amount_inr)}</b></li></ul>`)),
      ];
      $("[data-current]").innerHTML = cards.join("") || sheet("Your projects", "Nothing yet", `<h2 class="sheet__title">No project running yet</h2><p>When you approve a quote, its progress shows here, stage by stage.</p><a class="btn btn--solid" href="/contact#enquiry" style="margin-top:1.2rem">Get a fixed quote</a>`);
      const oHost = $("[data-orders]");
      oHost.innerHTML = orders.length
        ? orders.map((r) => `<div class="switchrow" style="flex-direction:column;align-items:stretch;margin-bottom:.8rem">
            <div style="display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap;align-items:baseline">
              <div><b>${refNo(r.id)} · ${esc(r.title)}</b><small>${r.service ? esc(r.service) + ", " : ""}${r.status === "quoted" ? "quoted" : "added"} ${when(r.created_at)}</small></div>
              <div style="text-align:right"><span class="num" style="font-weight:600">${inr(r.amount_inr)}</span><br><span class="pill ${esc(r.status)}">${esc(r.status)}</span></div>
            </div>${railFor(r)}${r.notes ? `<small>${esc(r.notes)}</small>` : ""}</div>`).join("")
        : `<div class="empty">No orders yet. When a project begins, it appears here with its progress.</div>`;
      fill("[data-payments]", pays,
        "No payments recorded yet. Every payment against your projects is listed here with its reference.",
        (rows) => `<thead><tr><th>Number</th><th>Project</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th><td></td></tr></thead>` +
          rows.map((r) => `<tr><td class="num">${refNo(r.id)}</td><td class="num">${r.order_id ? refNo(r.order_id) : "-"}</td><td class="num">${inr(r.amount_inr)}</td><td>${esc(r.method || "-")}</td><td><span class="pill ${esc(r.status)}">${esc({ pending: "to pay", received: "paid" }[r.status] || r.status)}</span></td><td>${when(r.paid_at || r.created_at)}</td><td style="white-space:nowrap"><a class="tlink" style="display:inline-flex" href="${(window.__API_BASE||"")}/api/auth/me/payments/${r.id}/invoice.pdf" target="_blank">${{ received: "Receipt", refunded: "Refund note" }[r.status] || "Invoice"} (PDF)</a>${r.status === "pending" && window.__rzp ? ` · <button class="tlink" data-pay="${r.id}" style="display:inline-flex">Pay now</button>` : ""}</td></tr>`).join(""));
      fill("[data-enquiries]", enqs,
        "No enquiries on record for this email.",
        (rows) => `<thead><tr><th>Number</th><th>Interest</th><th>Message</th><th>Status</th><th>Sent</th></tr></thead>` +
          rows.map((r) => `<tr><td class="num">${refNo(r.id)}</td><td>${esc(r.interest || "-")}</td><td style="max-width:340px;white-space:normal">${esc(r.message).slice(0, 160)}</td><td><span class="pill">${esc(r.status)}</span></td><td>${when(r.created_at)}</td></tr>`).join(""));

      /* Pay now. Razorpay's own code is fetched as soon as there is something to pay,
         and the button works before the rest of the page has finished loading. */
      let rzp = null;
      const loadRzp = () => rzp || (rzp = new Promise((done, fail) => {
        if (window.Razorpay) return done();
        const t = document.createElement("script"); t.src = "https://checkout.razorpay.com/v1/checkout.js"; t.async = true;
        t.onload = () => (window.Razorpay ? done() : fail()); t.onerror = fail; document.head.appendChild(t);
      }).catch(() => { rzp = null; throw new Error("The payment window could not load. Nothing has been charged. Please check your connection and try again."); }));
      if ($("[data-pay]")) loadRzp().catch(() => {});
      document.addEventListener("click", async (ev) => {
        const b = ev.target.closest("[data-pay]");
        if (!b || b.disabled) return;
        const ready = () => { b.disabled = false; b.textContent = "Pay now"; };
        b.disabled = true; b.textContent = "Opening…";
        try {
          const [r3] = await Promise.all([api(`/me/payments/${b.dataset.pay}/rzp-order`, { method: "POST" }), loadRzp()]);
          if (!r3.ok) throw new Error(r3.error || "We could not start the payment. Nothing has been charged. Please try again in a minute.");
          const rz = new Razorpay({ key: r3.keyId, amount: r3.amount, currency: "INR", name: "Next Imaginations", order_id: r3.orderId,
            prefill: { name: r3.name, email: r3.email },
            theme: { color: "#34123A" },
            modal: { ondismiss: ready },
            handler: async (resp) => {
              const v = await api(`/me/payments/${b.dataset.pay}/rzp-verify`, { method: "POST", body: { order_id: resp.razorpay_order_id, payment_id: resp.razorpay_payment_id, signature: resp.razorpay_signature } }).catch(() => ({}));
              alert(v.ok ? "Thank you. We have received your payment." : (v.error || "We could not confirm this payment. If money has left your account, please do not pay again. Contact us with the time of the payment and we will trace it."));
              if (v.ok) location.reload(); else ready();
            } });
          rz.on("payment.failed", (resp) => alert("Payment failed: " + ((resp.error && resp.error.description) || "please try again or use another method.")));
          rz.open();
        } catch (e) {
          ready(); alert(e instanceof TypeError || !e.message ? "We could not reach our server. Nothing has been charged. Please try again in a minute." : e.message);
        }
      });

      const s = await api("/me/sessions");
      $("[data-sessions]").innerHTML = (s.sessions || []).map((x) =>
        `<tr><td>${when(x.created_at)}</td><td>${esc(x.ip || "-")}</td><td style="max-width:280px;white-space:normal">${esc((x.user_agent || "-").slice(0, 90))}</td><td>${when(x.expires_at)}</td></tr>`).join("");

      /* tickets */
      const paintTickets = async () => {
        const t = await api("/me/tickets");
        const host = $("[data-tickets]");
        host.innerHTML = (t.tickets || []).length
          ? t.tickets.map((k) => `<div class="switchrow" style="flex-direction:column;align-items:stretch;margin-bottom:.8rem">
              <div style="display:flex;justify-content:space-between;gap:1rem"><b>#${k.id} · ${esc(k.subject)}</b><span class="pill ${k.status === "open" ? "pending" : "received"}">${esc(k.status)}</span></div>
              ${k.replies.map((r) => `<div style="border-left:2px solid ${r.author === "studio" ? "var(--ember)" : "var(--ln)"};padding:.5rem .8rem;margin-top:.5rem"><small style="font-weight:600">${r.author === "studio" ? "Next Imaginations" : "You"} · ${when(r.created_at)}</small><p style="margin-top:.2rem">${esc(r.body)}</p></div>`).join("")}
              <div class="code-row" style="margin-top:.8rem"><div class="field" style="margin:0"><input placeholder="Reply…" data-tr="${k.id}"></div><button class="btn btn--line" type="button" data-trs="${k.id}">Send</button></div>
            </div>`).join("")
          : `<div class="empty">No support tickets. Raise one below and we'll reply by the next business day.</div>`;
        $$("[data-trs]").forEach((b) => b.addEventListener("click", async () => {
          const inp = $(`[data-tr="${b.dataset.trs}"]`);
          if (!inp.value.trim()) return;
          await api(`/me/tickets/${b.dataset.trs}/reply`, { method: "POST", body: { body: inp.value.trim() } });
          paintTickets();
        }));
      };
      paintTickets();
      $("[data-ticket-form]").addEventListener("submit", async (e2) => {
        e2.preventDefault();
        const f = e2.target, box = $(".form-error", f);
        err(box, "");
        const r2 = await api("/me/tickets", { method: "POST", body: { subject: f.subject.value.trim(), body: f.body.value.trim() } });
        if (!r2.ok) return err(box, r2.error);
        f.reset(); paintTickets();
      });

      /* referrals */
      const rr = await api("/me/referrals");
      if (rr.ok) {
        // shown only to clients who already have referrals or credit
        if (rr.referrals.length || rr.totalCredit) $(".dash__link[data-panel=referrals]").hidden = false;
        $("[data-ref-link]").value = rr.link;
        $("[data-ref-count]").textContent = rr.referrals.length;
        $("[data-ref-credit]").textContent = inr(rr.totalCredit);
        $("[data-ref-list]").innerHTML = rr.referrals.length
          ? rr.referrals.map((x) => `<tr><td>${esc(x.name)}</td><td>${esc(x.email)}</td><td>${when(x.joined)}</td></tr>`).join("")
          : `<tr><td colspan="3">Nobody has signed up from your link yet.</td></tr>`;
        $("[data-ref-copy]").addEventListener("click", () => {
          navigator.clipboard.writeText(rr.link);
          $("[data-ref-copy]").textContent = "Copied ✓";
          setTimeout(() => ($("[data-ref-copy]").textContent = "Copy link"), 1600);
        });
      }

      if (nav.some((n) => !n.hidden && n.dataset.panel === location.hash.slice(1))) open(location.hash.slice(1));
    })();

    /* profile save */
    $("[data-profile-form]").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target, box = $(".form-error", f), good = $(".form-ok", f);
      err(box, ""); ok(good, "");
      const r = await api("/me", { method: "PATCH", body: { name: f.name.value.trim(), phone: f.phone.value.trim(), company: f.company.value.trim(), marketing: f.marketing.checked } });
      if (!r.ok) return err(box, r.error);
      me = r.user; paintBadges(); ok(good, "Saved.");
    });

    /* password change */
    $("[data-pass-form]").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target, box = $(".form-error", f), good = $(".form-ok", f);
      err(box, ""); ok(good, "");
      const r = await api("/me/password", { method: "POST", body: { current: f.current.value, next: f.next.value } });
      if (!r.ok) return err(box, r.error);
      f.reset(); me.canSetPassword = false; paintBadges(); ok(good, "Password updated. Other devices have been signed out.");
    });

    /* MFA toggle: request code → confirm */
    const mfaBox = $("[data-mfa-code-row]");
    $("[data-mfa-toggle]").addEventListener("click", async () => {
      const box = $("[data-mfa-error]"), devbox = $("[data-mfa-dev]");
      err(box, "");
      const r = await api("/me/mfa/request", { method: "POST" });
      if (!r.ok) return err(box, r.error);
      dev(devbox, r.devOtp);
      mfaBox.style.display = "flex";
      $("[data-mfa-confirm]").dataset.enable = me.mfaEnabled ? "false" : "true";
    });
    $("[data-mfa-confirm]").addEventListener("click", async (e) => {
      const box = $("[data-mfa-error]");
      const enable = e.target.dataset.enable === "true";
      const body = { enable, code: $("[data-mfa-input]").value.trim() };
      // Disabling MFA is a security downgrade: the server requires the password.
      if (!enable) {
        const pw = window.prompt("Enter your password to turn off two-step verification:");
        if (pw === null) return; // cancelled
        body.password = pw;
      }
      const r = await api("/me/mfa", { method: "POST", body });
      if (!r.ok) return err(box, r.error);
      me.mfaEnabled = r.mfaEnabled; paintBadges();
      mfaBox.style.display = "none"; $("[data-mfa-input]").value = "";
    });

    /* authenticator app (TOTP): free 2FA */
    const totpToggle = $("[data-totp-toggle]"), totpSetup = $("[data-totp-setup]"), totpErr = $("[data-totp-error]");
    if (totpToggle) totpToggle.addEventListener("click", async () => {
      err(totpErr, "");
      if (me.totpEnabled) {
        const pw = window.prompt("Enter your password to turn off the authenticator:");
        if (pw === null) return;
        const r = await api("/me/totp/disable", { method: "POST", body: { password: pw } });
        if (!r.ok) return err(totpErr, r.error);
        me.totpEnabled = false; paintBadges(); totpSetup.style.display = "none";
        return;
      }
      const r = await api("/me/totp/setup", { method: "POST" });
      if (!r.ok) return err(totpErr, r.error);
      if (r.qr) $("[data-totp-qr]").src = r.qr;
      $("[data-totp-secret]").textContent = r.secret;
      totpSetup.style.display = "block";
    });
    const totpConfirm = $("[data-totp-confirm]");
    if (totpConfirm) totpConfirm.addEventListener("click", async () => {
      err(totpErr, "");
      const r = await api("/me/totp/enable", { method: "POST", body: { code: $("[data-totp-input]").value.trim() } });
      if (!r.ok) return err(totpErr, r.error);
      me.totpEnabled = true; paintBadges(); totpSetup.style.display = "none"; $("[data-totp-input]").value = "";
    });

    /* sign out everywhere else */
    $("[data-revoke]").addEventListener("click", async () => {
      await api("/me/sessions/revoke-others", { method: "POST" });
      location.reload();
    });

    /* sign out */
    $$("[data-logout]").forEach((b) => b.addEventListener("click", async () => {
      await api("/logout", { method: "POST" });
      location.href = "/account";
    }));

    /* delete account */
    const modal = $("[data-del-modal]");
    $("[data-del-open]").addEventListener("click", () => modal.classList.add("show"));
    $("[data-del-cancel]").addEventListener("click", () => modal.classList.remove("show"));
    $("[data-del-send]").addEventListener("click", async () => {
      const box = $("[data-del-error]"), devbox = $("[data-del-dev]");
      err(box, "");
      const r = await api("/me/delete/request", { method: "POST" });
      if (!r.ok) return err(box, r.error);
      dev(devbox, r.devOtp);
      ok($("[data-del-sent]"), "Code sent to your email.");
    });
    $("[data-del-confirm]").addEventListener("click", async () => {
      const box = $("[data-del-error]");
      err(box, "");
      if ($("[data-del-word]").value.trim().toUpperCase() !== "DELETE") return err(box, 'Type DELETE to confirm.');
      const r = await api("/me/delete", { method: "POST", body: { password: $("[data-del-pass]").value, code: $("[data-del-code]").value.trim() } });
      if (!r.ok) return err(box, r.error);
      alert("Your account and personal data have been deleted.");
      location.href = "/";
    });
  }
})();
