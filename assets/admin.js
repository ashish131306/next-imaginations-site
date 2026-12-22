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

  const flash = (msg) => { const f = $("[data-flash]"); f.textContent = msg; f.classList.add("show"); setTimeout(() => f.classList.remove("show"), 2600); };

  /* ---- login ---- */
  $("[data-login-form]").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("[data-login-err]"); err.textContent = "";
    const btn = e.target.querySelector("button"); btn.disabled = true;
    const r = await api("/login", { method: "POST", body: { password: $("#pw").value } }).catch(() => ({ error: "The server didn\u2019t answer. It can take up to a minute to wake up, so please try again." }));
    btn.disabled = false;
    if (r.status === 200 && r.ok) { showDash(); }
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

  async function loadAll() {
    const err = $("[data-load-err]"), btn = $("[data-refresh]");
    err.textContent = ""; btn.disabled = true;
    try {
      const [stats, leads, clients, orders, payments, tickets] = await Promise.all([
        api("/stats"), api("/leads"), api("/clients"), api("/orders/all"), api("/payments/all"), api("/tickets/all"),
      ]);
      if (stats.status === 401) { location.reload(); return; }
      if (stats.status !== 200) throw new Error(stats.error);
      renderStats(stats.stats || {});
      renderLeads(leads.leads || []);
      renderClients(clients.clients || []);
      renderOrders(orders.orders || []);
      renderPayments(payments.payments || []);
      renderTickets(tickets.tickets || []);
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
      [inr(s.revenue), "received"], [s.openTickets ?? 0, Number(s.openTickets) === 1 ? "open support request" : "open support requests"], [s.subscribers ?? 0, Number(s.subscribers) === 1 ? "newsletter subscriber" : "newsletter subscribers"],
    ].map(([v, l]) => `<span><b>${esc(v)}</b> ${l}</span>`).join("");
  }

  const STATUSES = ["new", "contacted", "quoted", "won", "lost", "closed"];
  // the phone number arrives as the first line of the message
  const phoneOf = (m) => { const x = /^Phone \/ WhatsApp: ([+\d][\d\s()-]{7,})/.exec(m || ""); if (!x) return ""; const d = x[1].replace(/\D/g, "").replace(/^0+/, ""); return d.length === 10 ? "91" + d : d; };
  function renderLeads(rows) {
    count("leads", rows.length);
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
    count("clients", rows.length);
    $("[data-clients]").innerHTML = rows.length ? rows.map((r) => `
      <tr data-row><td data-l="Joined" class="mute">${when(r.created_at)}</td>
      <td data-l="Name">${esc(r.name)}</td><td data-l="Email"><a href="mailto:${esc(r.email)}">${esc(r.email)}</a></td>
      <td data-l="Company">${esc(r.company || "-")}</td><td data-l="Phone">${esc(r.phone || "-")}</td>
      <td data-l="Checked">${r.emailVerified ? '<span class="state state--ok">Yes</span>' : '<span class="state state--off">Not yet</span>'}</td></tr>`).join("")
      : none(6, "No client accounts yet.");
  }

  function renderOrders(rows) {
    count("orders", rows.length);
    const STAGES = ["Discovery", "Design", "Build", "Review", "Live", "Care"];
    const STATUS = ["quoted", "active", "delivered", "closed", "cancelled"];
    $("[data-orders]").innerHTML = rows.length ? rows.map((r) => `
      <tr data-row><td data-l="Added" class="mute">${when(r.created_at)}</td>
      <td data-l="Project"><span>${esc(r.title)}<br><span class="mute">ID ${esc(r.id)}</span></span></td>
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

  const NEXT = { pending: ["received", "cancelled"], received: ["refunded"] }; // the steps the server allows
  function renderPayments(rows) {
    count("payments", rows.length);
    $("[data-payments]").innerHTML = rows.length ? rows.map((r) => `
      <tr data-row><td data-l="When" class="mute">${when(r.paid_at || r.created_at)}</td>
      <td data-l="Client"><span>${esc(r.payer_name ? r.payer_name + ", " : "")}${esc(r.email || "-")}${r.kind && r.kind !== "payment" ? `<br><span class="mute">${esc(r.kind)}</span>` : ""}</span></td>
      <td data-l="Amount" class="num"><span>${inr(r.amount_inr)}${r.coupon ? `<br><span class="mute">${esc(r.coupon)}, ${inr(r.discount_inr || 0)} off</span>` : ""}</span></td>
      <td data-l="Method">${esc((r.method || "-").toUpperCase())}</td>
      <td data-l="Status">${NEXT[r.status] ? `<div class="stage"><select data-pay="${esc(r.id)}" aria-label="Status of the payment of ${inr(r.amount_inr)} from ${esc(r.email || "no email")}"><option value="">${esc(r.status[0].toUpperCase() + r.status.slice(1))}</option>${NEXT[r.status].map((s) => `<option value="${s}">Mark as ${s}</option>`).join("")}</select>
        <select data-pay-by aria-label="How it was paid" hidden><option value="bank">Bank transfer</option><option value="upi">UPI</option><option value="cash">Cash</option><option value="card">Card</option></select>
        <button class="btn btn--go" type="button" data-pay-save hidden></button></div>` : state(r.status)}</td></tr>`).join("")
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

  function renderTickets(rows) {
    count("tickets", rows.length);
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
      email: f.email.value.trim(), title: f.title.value.trim(), service: f.service.value.trim(),
      amount_inr: Number(f.amount_inr.value || 0), status: f.status.value } });
    if (r.ok) { flash(r.emailed ? "Project added. The client has been emailed." : "Project added."); f.reset(); loadAll(); } else { err.textContent = r.error || "Not saved. Check the details and try again."; }
  });
  // an invoice that is not paid yet has no payment method
  $("#y-status").addEventListener("change", (e) => { $("#y-method").closest("div").hidden = e.target.value === "pending"; });
  $("[data-payment-form]").addEventListener("reset", () => { $("#y-method").closest("div").hidden = false; });
  $("[data-payment-form]").addEventListener("submit", async (e) => {
    e.preventDefault(); const f = e.target, err = $("[data-payment-err]"); err.textContent = "";
    const r = await api("/payments", { method: "POST", body: {
      email: f.email.value.trim(), order_id: f.order_id.value.trim() || undefined,
      amount_inr: Number(f.amount_inr.value || 0), method: f.status.value === "pending" ? undefined : f.method.value, status: f.status.value } });
    if (r.ok) { flash(r.emailed ? "Payment recorded. The client has been emailed." : "Payment recorded."); f.reset(); loadAll(); } else { err.textContent = r.error || "Not saved. Check the details and try again."; }
  });

  /* ---- boot: are we already signed in? ---- */
  (async () => { const r = await api("/me").catch(() => ({})); if (r.status === 200 && r.admin) showDash(); })();
})();
