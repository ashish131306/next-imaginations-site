// admin.js: Next Imaginations owner dashboard. Talks to /api/auth/admin/* with
// an httpOnly admin-session cookie (set at login). Self-contained: no shim needed.
(() => {
  "use strict";
  const API = /(^|\.)nextimaginations\.com$/.test(location.hostname)
    ? "https://api.nextimaginations.com"
    : (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "" : "https://next-imaginations-api.onrender.com");

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
  const when = (s) => { try { const d = new Date(String(s).replace(" ", "T") + (String(s).includes("Z") ? "" : "Z")); return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }); } catch (e) { return s; } };

  const api = async (path, opts = {}) => {
    const res = await fetch(API + "/api/auth/admin" + path, {
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      ...opts,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    let d = {}; try { d = await res.json(); } catch (e) {}
    return { status: res.status, ...d };
  };

  const day = (d) => { const x = new Date(d + "T00:00:00Z"); return isNaN(x) ? "" : x.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }); };
  const flash = (msg) => { const f = $("[data-flash]"); f.textContent = msg; f.classList.add("show"); setTimeout(() => f.classList.remove("show"), 2600); };

  /* ---- login ---- */
  $("[data-login-form]").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("[data-login-err]"); err.textContent = "";
    const btn = e.target.querySelector("button"); btn.disabled = true;
    const r = await api("/login", { method: "POST", body: { password: $("#pw").value, code: $("#code").value } }).catch(() => ({ error: "The server didn\u2019t answer. It can take up to a minute to wake up, so please try again." }));
    btn.disabled = false;
    if (r.status === 200 && r.ok) { $("#pw").value = $("#code").value = ""; showDash(); }
    else if (r.next === "code") { const box = $("[data-login-code]"); box.hidden = false; err.textContent = r.error || ""; $("#code").value = ""; $("#code").focus(); }
    else { err.textContent = r.error || "Sign in failed."; }
  });

  $("[data-logout]").addEventListener("click", async () => { await api("/logout", { method: "POST" }); location.reload(); });
  $("[data-refresh]").addEventListener("click", () => loadAll());

  /* ---- tabs and search ---- */
  const tabs = $$("[data-tab]");
  const showTab = (i, focus) => {
    tabs.forEach((t, k) => {
      const on = k === i;
      t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1;
      $(`[data-panel=${t.dataset.tab}]`).hidden = !on;
    });
    $("[data-find]").value = ""; filter();
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => showTab(i));
    t.addEventListener("keydown", (e) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); showTab((to + tabs.length) % tabs.length, true); }
    });
  });
  function filter() {
    const q = $("[data-find]").value.trim().toLowerCase(), panel = $("[data-panel]:not([hidden])");
    $$("[data-row]", panel).forEach((r) => { r.hidden = q !== "" && !r.textContent.toLowerCase().includes(q); });
  }
  $("[data-find]").addEventListener("input", filter);

  async function showDash() {
    $("[data-login]").hidden = true;
    $("[data-dash]").hidden = false;
    await loadAll();
  }

  /* the lists arrive 200 at a time. "Show older" asks for the next 200. */
  const LISTS = {
    leads: { url: "/leads", key: "leads", draw: (x) => renderLeads(x) },
    clients: { url: "/clients", key: "clients", draw: (x) => renderClients(x) },
    orders: { url: "/orders/all", key: "orders", draw: (x) => renderOrders(x) },
    payments: { url: "/payments/all", key: "payments", draw: (x) => renderPayments(x) },
    tickets: { url: "/tickets/all", key: "tickets", draw: (x) => renderTickets(x) },
  };
  const got = {};
  function take(name, r, older) {
    const l = LISTS[name]; if (!r[l.key]) return;
    got[name] = { rows: older ? [...got[name].rows, ...r[l.key]] : r[l.key], next: r.next, total: r.total };
    l.draw(got[name].rows); count(name, got[name].total ?? got[name].rows.length);
    const more = $(`[data-more=${name}]`); if (more) { more.hidden = !got[name].next; more.textContent = `Show older (${got[name].rows.length} of ${got[name].total} shown)`; }
  }
  $$("[data-more]").forEach((b) => b.addEventListener("click", async () => {
    const name = b.dataset.more; b.disabled = true;
    const r = await api(LISTS[name].url + "?before=" + encodeURIComponent(got[name].next)).catch(() => ({}));
    b.disabled = false; if (r.ok) { take(name, r, true); filter(); } else flash("Not loaded. Check your connection and try again.");
  }));

  async function loadAll() {
    const err = $("[data-load-err]"), btn = $("[data-refresh]"), names = Object.keys(LISTS);
    err.textContent = ""; btn.disabled = true;
    try {
      const [stats, system, news, ...lists] = await Promise.all([api("/stats"), api("/system"), api("/subscribers"), ...names.map((n) => api(LISTS[n].url))]);
      if (stats.status === 401) { location.reload(); return; }
      if (stats.status !== 200) throw new Error(stats.error);
      renderStats(stats.stats || {});
      names.forEach((n, i) => take(n, lists[i]));
      if (system.ok) renderSystem(system, news.subscribers || []);
      filter();
    } catch (e) {
      $("[data-headline]").textContent = "We couldn\u2019t load the latest figures.";
      err.textContent = "The server didn\u2019t answer. It can take up to a minute to wake up. Wait a moment, then press Refresh.";
    } finally { btn.disabled = false; }
  }

  const count = (tab, n) => { $(`[data-tab=${tab}] [data-n]`).textContent = n; };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const LOOK = { won: "ok", received: "ok", active: "ok", delivered: "ok", answered: "ok", new: "wait", quoted: "wait", contacted: "wait", pending: "wait", open: "wait" };
  const state = (v) => `<span class="state state--${LOOK[v] || "off"}">${esc(v ? v[0].toUpperCase() + v.slice(1) : "-")}</span>`;
  const none = (cols, text) => `<tr><td colspan="${cols}" class="empty" style="display:table-cell">${text}</td></tr>`;

  function renderStats(s) {
    const n = Number(s.newLeads || 0);
    $("[data-headline]").textContent = n ? plural(n, "new enquiry", "new enquiries") + " to answer" : "No new enquiries. You\u2019re up to date.";
    $("[data-stats]").innerHTML = [
      [inr(s.revenue), "received"], [s.openTickets ?? 0, Number(s.openTickets) === 1 ? "open support request" : "open support requests"], [s.subscribers ?? 0, Number(s.subscribers) === 1 ? "newsletter address" : "newsletter addresses"],
      ...(s.failedMail ? [[s.failedMail, s.failedMail === 1 ? "email not sent, see System" : "emails not sent, see System"]] : []),
    ].map(([v, l]) => `<span><b>${esc(v)}</b> ${l}</span>`).join("");
  }

  const STATUSES = ["new", "contacted", "quoted", "won", "lost", "closed"];
  // the phone number arrives as the first line of the message
  const phoneOf = (m) => { const x = /^Phone \/ WhatsApp: ([+\d][\d\s()-]{7,})/.exec(m || ""); if (!x) return ""; const d = x[1].replace(/\D/g, "").replace(/^0+/, ""); return d.length === 10 ? "91" + d : d; };
  function renderLeads(rows) {
    const bits = (r) => [["Wants", r.interest], ["Budget", r.budget], ["Timeline", r.timeline], ["Company", r.company], ["Came from", [r.channel || r.source || "contact", r.utm && r.utm.campaign].filter(Boolean).join(", ")]]
      .filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("");
    $("[data-leads]").innerHTML = rows.length ? rows.map((r) => {
      const wa = phoneOf(r.message);
      return `
      <article class="lead${r.status === "new" ? " is-new" : ""}" data-row>
        <div><h2>${esc(r.name)}</h2><p>${esc(r.email)}</p><p class="mute">${when(r.created_at)}</p></div>
        <div><p class="msg">${esc(r.message || "No message.")}</p><dl>${bits(r)}</dl></div>
        <div class="lead__do">
          <a class="btn btn--go" href="mailto:${esc(r.email)}?subject=${encodeURIComponent("Your enquiry to Next Imaginations")}">Reply by email</a>
          ${wa ? `<a class="btn" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
          <select data-lead="${esc(r.id)}" aria-label="Status of ${esc(r.name)}">${STATUSES.map((s) => `<option value="${s}" ${s === r.status ? "selected" : ""}>${s[0].toUpperCase() + s.slice(1)}</option>`).join("")}</select>
        </div>
      </article>`; }).join("") : `<p class="empty">No enquiries yet. They appear here as soon as someone uses the contact form or the website check.</p>`;
    $$("[data-lead]").forEach((sel) => {
      let was = sel.value;
      sel.addEventListener("change", async () => {
        const r = await api("/leads/" + sel.dataset.lead, { method: "PATCH", body: { status: sel.value } }).catch(() => ({}));
        if (r.ok) { was = sel.value; sel.closest(".lead").classList.toggle("is-new", was === "new"); flash("Saved as " + was); api("/stats").then((s) => { if (s.stats) renderStats(s.stats); }).catch(() => {}); }
        else { sel.value = was; flash(r.error || "Not saved. Check your connection and try again."); }
      });
    });
  }

  function renderClients(rows) {
    $("[data-clients]").innerHTML = rows.length ? rows.map((r) => `
      <tr data-row><td data-l="Joined" class="mute num">${when(r.created_at)}</td>
      <td data-l="Name">${esc(r.name)}</td><td data-l="Email"><a href="mailto:${esc(r.email)}">${esc(r.email)}</a></td>
      <td data-l="Company">${esc(r.company || "-")}</td><td data-l="Phone">${esc(r.phone || "-")}</td>
      <td data-l="Checked">${r.emailVerified ? '<span class="state state--ok">Yes</span>' : '<span class="state state--off">Not yet</span>'}</td>
      <td data-l="Credit"><button class="link" type="button" data-credit="${esc(r.email)}" data-name="${esc(r.name)}">Give credit</button></td></tr>`).join("")
      : none(7, "No client accounts yet.");
  }
  /* ---- small windows ---- */
  const dialog = (sel, save) => {
    const d = $(sel), f = d.querySelector("form"), err = d.querySelector(".err");
    d.querySelector("[data-close]").addEventListener("click", () => d.close());
    f.addEventListener("submit", async (e) => {
      e.preventDefault(); const b = f.querySelector("button[type=submit]"); err.textContent = ""; b.disabled = true;
      const r = await save(f, d.dataset.id).catch(() => ({})); b.disabled = false;
      if (r.ok) { d.close(); loadAll(); } else err.textContent = r.error || "Not saved. Check your connection and try again.";
    });
    return (id, fill) => { f.reset(); err.textContent = ""; d.dataset.id = id; fill(f, d); d.showModal(); };
  };
  const openCredit = dialog("[data-credit-dialog]", async (f, email) => {
    const r = await api("/credits", { method: "POST", body: { email, amount_inr: Number(f.amount_inr.value), reason: f.reason.value.trim() || undefined } });
    if (r.ok) flash("Credit given. The client has been emailed."); return r;
  });
  $("[data-clients]").addEventListener("click", (e) => { const b = e.target.closest("[data-credit]"); if (b) openCredit(b.dataset.credit, (f, d) => { d.querySelector("[data-credit-who]").textContent = `For ${b.dataset.name}, ${b.dataset.credit}. We take it off their next invoice.`; }); });
  const openOrder = dialog("[data-order-dialog]", async (f, id) => {
    const r = await api("/orders/" + id, { method: "PATCH", body: { title: f.elements.title.value, service: f.service.value, amount_inr: Number(f.amount_inr.value), notes: f.notes.value } });
    if (r.ok) flash("Project saved."); return r;
  });
  $("[data-orders]").addEventListener("click", (e) => {
    const b = e.target.closest("[data-edit-order]"), o = b && got.orders.rows.find((x) => x.id === b.dataset.editOrder); if (!o) return;
    openOrder(o.id, (f) => { f.elements.title.value = o.title; f.service.value = o.service || ""; f.amount_inr.value = o.amount_inr; f.notes.value = o.notes || ""; });
  });

  function renderOrders(rows) {
    const STAGES = ["Discovery", "Design", "Build", "Review", "Live", "Care"];
    const STATUS = ["quoted", "active", "delivered", "closed", "cancelled"];
    $("[data-orders]").innerHTML = rows.length ? rows.map((r) => `
      <tr data-row><td data-l="Added" class="mute num">${when(r.created_at)}</td>
      <td data-l="Project"><span>${esc(r.title)}<br><span class="mute">${r.service ? esc(r.service) + ", " : ""}ID ${esc(r.id)}</span><br><button class="link" type="button" data-edit-order="${esc(r.id)}">Edit</button></span></td>
      <td data-l="Client">${esc(r.email || "-")}</td><td data-l="Amount" class="num">${inr(r.amount_inr)}</td>
      <td data-l="Status"><select data-ostatus data-was="${esc(r.status)}" aria-label="Status of ${esc(r.title)}">${STATUS.map((s) => `<option value="${s}" ${s === r.status ? "selected" : ""}>${s[0].toUpperCase() + s.slice(1)}</option>`).join("")}</select></td>
      <td data-l="Stage"><div class="stage"><select data-stage="${esc(r.id)}" data-was="${r.stage ?? 0}" aria-label="Stage of ${esc(r.title)}">${STAGES.map((s, i) => `<option value="${i}" ${i === (r.stage ?? 0) ? "selected" : ""}>${s}</option>`).join("")}</select>
        <button class="btn btn--go" type="button" data-stage-save hidden>Save and email client</button></div></td></tr>`).join("")
      : none(6, "No projects yet. Add one above and the client sees it in their account.");
    // choosing a stage or status only prepares the change: it is saved, and any email goes out, on the button
    $$("[data-stage]").forEach((sel) => {
      const save = sel.parentNode.querySelector("[data-stage-save]"), st = sel.closest("tr").querySelector("[data-ostatus]");
      const look = () => {
        const moved = sel.value !== sel.dataset.was, starts = st.dataset.was === "quoted" && st.value === "active";
        save.hidden = !moved && st.value === st.dataset.was;
        save.textContent = moved || starts ? "Save and email client" : "Save";
      };
      sel.addEventListener("change", () => { if (sel.value !== "0" && st.value === "quoted") st.value = "active"; look(); }); // the work has started
      st.addEventListener("change", look);
      save.addEventListener("click", async () => {
        save.disabled = true;
        const r = await api("/orders/" + sel.dataset.stage + "/stage", { method: "POST", body: { stage: Number(sel.value), status: st.value } }).catch(() => ({}));
        save.disabled = false;
        if (r.ok) { sel.dataset.was = sel.value; st.value = st.dataset.was = r.orderStatus || st.value; look(); flash(r.emailed ? "Saved. The client has been emailed." : "Saved."); }
        else flash(r.error || "Not saved. Check your connection and try again.");
      });
    });
  }

  const HOW = { gateway: "Online", upi: "UPI", bank: "Bank", card: "Card", cash: "Cash" };
  const NEXT = { pending: ["received", "cancelled"], received: ["refunded"] }; // the steps the server allows
  function renderPayments(rows) {
    $("[data-payments]").innerHTML = rows.length ? rows.map((r) => `
      <tr data-row><td data-l="When" class="mute num">${when(r.paid_at || r.created_at)}</td>
      <td data-l="Client"><span>${esc(r.payer_name ? r.payer_name + ", " : "")}${esc(r.email || "-")}${r.kind ? `<br><span class="mute">${{ consultation: "Written plan", custom: "Payment page" }[r.kind] || "Payment page"}${r.note ? ": " + esc(r.note) : ""}</span>` : ""}</span></td>
      <td data-l="Amount" class="num"><span>${inr(r.amount_inr)}${r.status === "received" && r.refunded_inr ? `<br><span class="mute">${inr(r.refunded_inr)} refunded</span>` : ""}</span></td>
      <td data-l="Method" class="num">${esc(HOW[r.method] || r.method || "-")}</td>
      <td data-l="Status">${r.unfinished ? `<span><span class="state state--off">Unfinished checkout</span><br><span class="mute">Opened the payment page and did not pay. Leaves this list after a week.</span></span>` : NEXT[r.status] ? `<div><div class="stage"><select data-pay="${esc(r.id)}" aria-label="Status of the payment of ${inr(r.amount_inr)} from ${esc(r.email || "no email")}"><option value="">${esc(r.status[0].toUpperCase() + r.status.slice(1))}</option>${NEXT[r.status].map((s) => `<option value="${s}">Mark as ${s}</option>`).join("")}</select>
        <select data-pay-by aria-label="How it was paid" hidden><option value="bank">Bank transfer</option><option value="upi">UPI</option><option value="cash">Cash</option><option value="card">Card</option></select>
        <button class="btn btn--go" type="button" data-pay-save hidden></button></div>${r.status === "pending" ? `<p class="mute">${r.overdue ? `<b class="state state--wait">Overdue</b>, was due ${day(r.due_on)}` : `Due ${day(r.due_on)}`}${r.reminded_at ? `. Reminded ${when(r.reminded_at)}` : ""}</p>${r.email ? `<button class="link" type="button" data-remind="${esc(r.id)}">Send a reminder</button>` : ""}` : ""}</div>` : state(r.status)}</td></tr>`).join("")
      : none(5, "No payments recorded yet.");
    $$("[data-pay]").forEach((sel) => {
      const box = sel.parentNode, by = box.querySelector("[data-pay-by]"), save = box.querySelector("[data-pay-save]");
      sel.addEventListener("change", () => {
        by.hidden = sel.value !== "received"; save.hidden = !sel.value;
        save.textContent = sel.value === "cancelled" ? "Cancel this invoice" : "Save and email client";
      });
      save.addEventListener("click", async () => {
        save.disabled = true;
        const r = await api("/payments/" + sel.dataset.pay, { method: "PATCH", body: { status: sel.value, method: sel.value === "received" ? by.value : undefined } }).catch(() => ({}));
        save.disabled = false;
        if (!r.ok) { flash(r.error || "Not saved. Check your connection and try again."); return; }
        flash({ received: "Marked as received. The receipt has been emailed.", refunded: "Recorded. Now send the money from Razorpay or your bank.", cancelled: "Invoice cancelled. It can no longer be paid." }[sel.value]);
        loadAll();
      });
    });
  }

  $("[data-payments]").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-remind]"); if (!b) return;
    b.disabled = true; const r = await api(`/payments/${b.dataset.remind}/remind`, { method: "POST" }).catch(() => ({})); b.disabled = false;
    flash(r.ok ? "Reminder sent, with the invoice attached." : r.error || "Not sent. Check your connection and try again."); if (r.ok) loadAll();
  });

  /* ---- system: is the website itself all right? ---- */
  let recovery = null; // shown once, straight after the authenticator is turned on
  function renderSystem(s, news) {
    const m = s.mail, b = s.backup, a = s.security;
    count("system", m.failed.length + s.errors.length || "");
    $("[data-sys-mail]").innerHTML = `<p>${m.trouble ? '<b class="state state--wait">The email service is refusing emails right now.</b> ' : ""}${m.sent} of ${m.limit} emails sent today.</p>
      ${m.failed.length ? `<p>These emails were not sent. The server tries again by itself for a day.</p><ul>${m.failed.map((x) => `<li><div><b>${esc(x.subject)}</b><br><span class="mute">To ${esc(x.to)}, ${when(x.created_at)}. Reason: ${esc(x.error)}</span></div>${x.can_retry ? `<button class="btn" type="button" data-mail-retry="${esc(x.id)}">Send again</button>` : ""}<button class="btn" type="button" data-mail-remove="${esc(x.id)}">Remove</button></li>`).join("")}</ul>` : '<p class="mute">Every email has been handed over to the email service.</p>'}`;
    $("[data-sys-backup]").innerHTML = b.ready ? `<p>${b.sent_at ? `Last backup emailed to you on ${when(b.sent_at)}, with ${b.records} records.` : "No backup has been emailed yet. The first one goes out within a day."} One goes out each day that something changes.</p><p class="mute">The file is encrypted. Keep a copy of ENCRYPTION_KEY from Render somewhere safe, because a backup cannot be opened without it.</p><div class="row"><a class="btn" href="${API}/api/auth/admin/backup" download>Download a backup now</a></div>`
      : '<p class="err">Backups are off, because ENCRYPTION_KEY is not set in Render.</p>';
    $("[data-sys-errors]").innerHTML = s.errors.length ? `<ul>${s.errors.map((x) => `<li><div><b>${esc(x.where)}</b><br><span class="mute">${esc(x.message)}</span></div><span class="mute">${x.n === 1 ? "once" : x.n + " times"}, last ${when(x.last_at)}</span></li>`).join("")}</ul>` : '<p class="mute">None in the last 30 days.</p>';
    $("[data-sys-news]").innerHTML = news.length ? `<p>${plural(news.length, "address", "addresses")} from before sign-up closed. People can remove themselves at any time.</p><ul>${news.slice(0, 200).map((x) => `<li><div>${esc(x.email)}</div><span class="mute">${x.created_at ? when(x.created_at) : ""}</span></li>`).join("")}</ul><div class="row"><button class="btn" type="button" data-news-copy>Copy all addresses</button></div>` : '<p class="mute">None.</p>';
    const copy = $("[data-news-copy]"); if (copy) copy.addEventListener("click", () => navigator.clipboard.writeText(news.map((x) => x.email).join("\n")).then(() => flash("Copied"), () => flash("Your browser did not allow copying.")));
    $("[data-sys-signin]").innerHTML = `<p>${a.authenticator ? `<b class="state state--ok">Authenticator on.</b> Signing in needs your password and a code. ${plural(a.recovery_left, "recovery code", "recovery codes")} left.${a.skipped ? ' <b class="state state--wait">It is being skipped, because ADMIN_AUTHENTICATOR is set to off in Render.</b>' : ""}` : '<b class="state state--wait">Authenticator off.</b> Anyone who learns the password can read every client record. Set up an app such as Google Authenticator. It takes two minutes.'}</p>
      ${recovery ? `<p><b>Write these recovery codes down now. They are shown only once.</b> Each one signs you in once if you lose your phone.</p><div class="codes" data-auth-recovery>${recovery.map((x) => `<span>${esc(x)}</span>`).join("")}</div>` : ""}
      <div class="row"><button class="btn${a.authenticator ? "" : " btn--go"}" type="button" ${a.authenticator ? "data-auth-off" : "data-auth-setup"}>${a.authenticator ? "Turn off the authenticator" : "Set up the authenticator"}</button></div>
      <form class="row" data-auth-form hidden><div><label for="as-pw">Your admin password</label><input id="as-pw" type="password" autocomplete="current-password" data-auth-pw required></div><button class="btn btn--go" type="submit">Continue</button></form>
      <div data-auth-scan hidden><p style="margin-top:.9rem">1. Scan this picture in the app, or type in the key.</p><img alt="Picture to scan with your authenticator app" width="200" height="200" data-auth-qr><p>Key: <b class="num" data-auth-secret></b></p>
        <form class="row" data-auth-confirm><div><label for="as-code">2. The 6-digit code the app shows</label><input id="as-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" data-auth-code required></div><button class="btn btn--go" type="submit">Turn on</button></form></div>
      <p class="err" data-auth-err role="alert"></p>
      <ul>${a.sessions.map((x) => `<li><div>${x.current ? "<b>This browser</b>" : "Another sign-in"}<br><span class="mute">${esc((x.user_agent || "").slice(0, 110))}</span></div><span class="mute">${when(x.created_at)}, from ${esc(x.ip || "-")}</span></li>`).join("")}</ul>
      ${a.sessions.length > 1 ? '<div class="row"><button class="btn" type="button" data-auth-all>Sign out everywhere else</button></div>' : ""}`;
  }
  const sys = $("[data-panel=system]"), pick = (sel) => $(sel, sys);
  let turningOff = false;
  sys.addEventListener("click", async (e) => {
    const t = e.target.closest("button"); if (!t) return;
    const mail = t.dataset.mailRetry ? [t.dataset.mailRetry, "retry", "Sent"] : t.dataset.mailRemove ? [t.dataset.mailRemove, "remove", "Removed"] : null;
    if (mail) { t.disabled = true; const r = await api(`/mail/${mail[0]}/${mail[1]}`, { method: "POST" }).catch(() => ({})); flash(r.ok ? mail[2] : r.error || "That did not work. Try again."); return loadAll(); }
    if (t.matches("[data-auth-setup],[data-auth-off]")) { turningOff = t.matches("[data-auth-off]"); pick("[data-auth-form]").hidden = false; pick("[data-auth-pw]").focus(); }
    if (t.matches("[data-auth-all]")) { const r = await api("/sign-out-everywhere", { method: "POST" }).catch(() => ({})); flash(r.ok ? "Every other sign-in has ended." : "That did not work. Try again."); loadAll(); }
  });
  sys.addEventListener("submit", async (e) => {
    e.preventDefault(); const err = pick("[data-auth-err]"); err.textContent = "";
    if (e.target.matches("[data-auth-form]")) {
      const r = await api(turningOff ? "/totp/disable" : "/totp/setup", { method: "POST", body: { password: pick("[data-auth-pw]").value } }).catch(() => ({}));
      if (!r.ok) { err.textContent = r.error || "That did not work. Try again."; return; }
      pick("[data-auth-form]").hidden = true;
      if (turningOff) { recovery = null; flash("The authenticator is off."); return loadAll(); }
      pick("[data-auth-qr]").src = r.qr || ""; pick("[data-auth-secret]").textContent = r.secret.replace(/(.{4})(?=.)/g, "$1 "); pick("[data-auth-scan]").hidden = false; pick("[data-auth-code]").focus();
    } else if (e.target.matches("[data-auth-confirm]")) {
      const r = await api("/totp/enable", { method: "POST", body: { code: pick("[data-auth-code]").value } }).catch(() => ({}));
      if (!r.ok) { err.textContent = r.error || "That did not work. Try again."; return; }
      recovery = r.recovery; flash("The authenticator is on."); loadAll();
    }
  });

  function renderTickets(rows) {
    $("[data-tickets]").innerHTML = rows.length ? rows.map((t, i) => `
      <details class="ticket" data-row>
        <summary><b>${esc(t.subject)}</b> ${state(t.status)}<br><span class="mute">${esc(t.client ? t.client.name + ", " + t.client.email : "Unknown client")}</span></summary>
        ${(t.replies || []).map((rep) => `<div class="reply ${rep.author === "studio" ? "studio" : ""}"><b>${rep.author === "studio" ? "You" : "Client"}, ${when(rep.created_at)}</b>${esc(rep.body)}</div>`).join("")}
        <form data-ticket-reply="${esc(t.id)}">
          <label for="tr${i}">Your reply</label><textarea id="tr${i}" name="body" required></textarea>
          <button class="btn btn--go" type="submit">Send reply</button>
        </form>
      </details>`).join("") : `<p class="empty">No support requests. Clients can open one from their account.</p>`;
    $$("[data-ticket-reply]").forEach((f) => f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = f.querySelector("button"); btn.disabled = true;
      const r = await api("/tickets/" + f.dataset.ticketReply + "/reply", { method: "POST", body: { body: f.body.value, status: "answered" } }).catch(() => ({}));
      btn.disabled = false;
      flash(r.ok ? "Reply sent" : (r.error || "Not sent. Your reply is still here, so try again.")); if (r.ok) loadAll();
    }));
  }

  /* ---- create order / payment ---- */
  $("[data-order-form]").addEventListener("submit", async (e) => {
    e.preventDefault(); const f = e.target, err = $("[data-order-err]"); err.textContent = "";
    const r = await api("/orders", { method: "POST", body: {
      email: f.email.value.trim(), title: f.elements.title.value.trim(), service: f.service.value.trim(),
      amount_inr: Number(f.amount_inr.value || 0), status: f.status.value } });
    if (r.ok) { flash(r.emailed ? "Project added. The client has been emailed." : "Project added."); f.reset(); loadAll(); } else { err.textContent = r.error || "Not saved. Check the details and try again."; }
  });
  // an invoice that is not paid yet has no payment method
  const billOrPaid = (bill) => { $("#y-method").closest("div").hidden = bill; $("[data-due]").hidden = !bill; };
  $("#y-status").addEventListener("change", (e) => billOrPaid(e.target.value === "pending"));
  $("[data-payment-form]").addEventListener("reset", () => billOrPaid(false)); billOrPaid(false);
  $("[data-payment-form]").addEventListener("submit", async (e) => {
    e.preventDefault(); const f = e.target, err = $("[data-payment-err]"); err.textContent = "";
    const r = await api("/payments", { method: "POST", body: {
      email: f.email.value.trim(), order_id: f.order_id.value.trim() || undefined,
      amount_inr: Number(f.amount_inr.value || 0), method: f.status.value === "pending" ? undefined : f.method.value, status: f.status.value, due_on: f.status.value === "pending" ? f.due_on.value || undefined : undefined } });
    if (r.ok) { flash(r.emailed ? "Payment recorded. The client has been emailed." : "Payment recorded."); f.reset(); loadAll(); } else { err.textContent = r.error || "Not saved. Check the details and try again."; }
  });

  /* ---- boot: are we already signed in? ---- */
  (async () => { const r = await api("/me").catch(() => ({})); if (r.status === 200 && r.admin) showDash(); })();
})();
