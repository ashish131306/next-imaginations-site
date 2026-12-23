/* ═══════════════════════════════════════════════════════════════
   NEXT IMAGINATIONS: shared behaviour (no dependencies)
   ═══════════════════════════════════════════════════════════════ */
(function(){
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.addEventListener("DOMContentLoaded", function(){

    /* ───── year stamps ───── */
    var y = String(new Date().getFullYear());
    document.querySelectorAll("[data-year]").forEach(function(el){ el.textContent = y; });

    /* ───── office clock (IST) ───── */
    var clocks = document.querySelectorAll("[data-clock]");
    if(clocks.length){
      var fmt;
      try { fmt = new Intl.DateTimeFormat("en-IN",{hour:"2-digit",minute:"2-digit",hour12:true,timeZone:"Asia/Kolkata"}); } catch(e){ fmt = null; }
      var setClock = function(){
        var t = fmt ? fmt.format(new Date()) : new Date().toLocaleTimeString();
        clocks.forEach(function(el){ el.textContent = t.toUpperCase(); });
      };
      setClock(); setInterval(setClock, 15000);
    }

    /* ───── active nav ───── */
    var norm = function(s){ s = String(s||"").split("?")[0].split("/").pop() || "index.html"; return (s.replace(/\.html$/,"") || "index"); };
    var path = norm(location.pathname);
    document.querySelectorAll("[data-nav]").forEach(function(a){
      if(norm(a.getAttribute("data-nav")) === path) a.classList.add("is-current");
    });

    /* ───── nav: solid on scroll + hide on scroll-down ───── */
    var nav = document.querySelector(".nav");
    if(nav){
      var lastY = window.scrollY;
      var onScroll = function(){
        var yy = window.scrollY;
        nav.classList.toggle("is-solid", yy > 36);
        if(!document.body.classList.contains("menu-open")){
          nav.classList.toggle("is-hidden", yy > 400 && yy > lastY);
        }
        lastY = yy;
      };
      onScroll(); window.addEventListener("scroll", onScroll, {passive:true});
    }

    /* ───── fullscreen menu ───── */
    var burger = document.querySelector(".burger");
    var menu = document.querySelector(".menu");
    if(burger && menu){
      var setOpen = function(open){
        menu.classList.toggle("is-open", open);
        document.body.classList.toggle("menu-open", open);
        burger.setAttribute("aria-expanded", open ? "true" : "false");
        document.body.style.overflow = open ? "hidden" : "";
        if(nav) nav.classList.remove("is-hidden");
        burger.setAttribute("aria-label", open ? "Close menu" : "Menu");
        document.querySelectorAll("main,.footer,.quick").forEach(function(el){ el.inert = open; });
      };
      burger.addEventListener("click", function(){ setOpen(!menu.classList.contains("is-open")); });
      menu.querySelectorAll("a").forEach(function(a){ a.addEventListener("click", function(){ setOpen(false); }); });
      document.addEventListener("keydown", function(e){ if(e.key === "Escape" && menu.classList.contains("is-open")){ setOpen(false); burger.focus(); } });
    }

    /* ───── sample quotes: tabs over one shared cell ───── */
    document.querySelectorAll("[data-qt]").forEach(function(box){
      var tabs = Array.prototype.slice.call(box.querySelectorAll("[role=tab]"));
      var show = function(i, focus){
        tabs.forEach(function(t,k){
          var on = k === i;
          t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1;
          document.getElementById(t.getAttribute("aria-controls")).toggleAttribute("data-off", !on);
        });
        if(focus) tabs[i].focus();
      };
      tabs.forEach(function(t,i){
        t.addEventListener("click", function(){ show(i); });
        t.addEventListener("keydown", function(e){
          var to = { ArrowRight:i+1, ArrowLeft:i-1, Home:0, End:tabs.length-1 }[e.key];
          if(to === undefined) return;
          e.preventDefault(); show((to + tabs.length) % tabs.length, true);
        });
      });
    });

    /* ───── bundle builder (pricing) ───── */
    var builder = document.querySelector("[data-builder]");
    if(builder){
      var svcs = Array.prototype.slice.call(builder.querySelectorAll(".builder__svc"));
      var lastEstimate = null;
      builder.querySelectorAll(".builder__foot a").forEach(function(a){
        a.addEventListener("click", function(){ try { sessionStorage.setItem("ni-estimate", JSON.stringify(lastEstimate)); } catch(e){} });
      });
      var $ = function(sel){ return builder.querySelector(sel); };
      var inrFmt = function(n){ return "\u20B9" + Math.round(n).toLocaleString("en-IN"); };
      var bundleRate = function(c){ return c <= 1 ? 0 : c === 2 ? 0.10 : c === 3 ? 0.15 : 0.20; };

      var row = function(name, val){
        var r = document.createElement("div"), n = document.createElement("span"), v = document.createElement("b");
        r.className = "builder__row"; n.textContent = name; v.textContent = val; r.appendChild(n); r.appendChild(v); return r;
      };
      function recalc(){
        var on = svcs.filter(function(s){ return s.classList.contains("is-on"); });
        $("[data-b-when-empty]").hidden = on.length > 0;
        $("[data-b-when-some]").hidden = on.length === 0;
        if(!on.length){ lastEstimate = null; return; }
        var once = 0, monthly = 0, list = $("[data-b-lines]"); list.textContent = "";
        on.forEach(function(s){
          var p = Number(s.getAttribute("data-price")), mo = s.getAttribute("data-type") === "mo";
          if(mo) monthly += p; else once += p;
          list.appendChild(row(s.querySelector("b").textContent, inrFmt(p) + (mo ? " a month" : "")));
        });
        var off = bundleRate(on.length), keep = 1 - off;
        $("[data-b-disc-row]").hidden = !off; $("[data-b-disc]").textContent = "\u2212" + off*100 + "%";
        $("[data-b-once-row]").hidden = !once;  $("[data-b-once]").textContent = inrFmt(once * keep);
        $("[data-b-mo-row]").hidden = !monthly; $("[data-b-mo]").textContent = inrFmt(monthly * keep);
        var saved = [];
        if(keep < 1 && once) saved.push(inrFmt(once * (1 - keep)) + (monthly ? " one-time" : ""));
        if(keep < 1 && monthly) saved.push(inrFmt(monthly * (1 - keep)) + " a month");
        $("[data-b-save]").textContent = saved.length ? "You save " + saved.join(" and ") + "." : "";
        // carried to the enquiry form when the visitor asks for this price
        lastEstimate = { services: on.map(function(x){ return x.querySelector("b").textContent; }), once: Math.round(once * keep), monthly: Math.round(monthly * keep) };
      }
      svcs.forEach(function(s){ s.setAttribute("aria-pressed","false"); s.addEventListener("click", function(){ s.setAttribute("aria-pressed", String(s.classList.toggle("is-on"))); recalc(); }); });
      recalc();
    }

    /* ───── logo click: scroll home / pulse ───── */
    var brand = document.querySelector(".brand");
    if(brand){
      brand.addEventListener("click", function(e){
        var page = location.pathname.split("/").pop() || "index.html";
        if(page === "index.html" || page === ""){
          e.preventDefault();
          window.scrollTo({ top:0, behavior: reduce ? "auto":"smooth" });
        }
      });
    }

    /* ───── back to top ───── */
    document.querySelectorAll("[data-top]").forEach(function(b){
      b.addEventListener("click", function(e){
        e.preventDefault();
        window.scrollTo({ top:0, behavior: reduce ? "auto":"smooth" });
      });
    });

    /* ───── contact form → backend API ───── */
    var form = document.querySelector("[data-form]");
    if(form){
      var errEl = form.querySelector("[data-form-error]");
      var field = function(n){ return form.querySelector('[name="'+n+'"]'); };
      var val = function(n){ var el = field(n); return el ? el.value.trim() : ""; };
      var SERVICES = { web:"Website development", cloud:"Cloud services", security:"Cybersecurity", ai:"AI solutions", marketing:"Digital marketing", infra:"IT infrastructure", data:"Data recovery", dpdp:"DPDP compliance" };

      /* the page the visitor came from has already told us the service */
      var picked = SERVICES[new URLSearchParams(location.search).get("service")];
      if(picked) field("interest").value = picked;

      var PLANS = { care:"the Care plan", "care-plus":"the Care Plus plan", "care-pro":"the Care Pro plan", launchpad:"the Launchpad package", fortress:"the Fortress package", "intelligent-growth":"the Intelligent Growth package" };
      var plan = PLANS[new URLSearchParams(location.search).get("plan")];
      if(plan && !field("message").value) field("message").value = "I\u2019d like to start with " + plan + ".";

      /* price built on the pricing page travels with the enquiry */
      var estimate = null;
      try { estimate = JSON.parse(sessionStorage.getItem("ni-estimate")); } catch(e){}
      var dropEstimate = function(){ estimate = null; try { sessionStorage.removeItem("ni-estimate"); } catch(e){} };
      if(estimate && estimate.services && estimate.services.length){
        var inr = function(n){ return "\u20B9" + Number(n).toLocaleString("en-IN"); };
        var parts = [];
        if(estimate.once) parts.push(inr(estimate.once) + " one-time");
        if(estimate.monthly) parts.push(inr(estimate.monthly) + " a month");
        var box = document.createElement("div"); box.className = "estimate";
        var txt = document.createElement("p"); txt.textContent = "Your estimate: " + estimate.services.join(", ") + ". " + parts.join(" plus ") + ".";
        var rm = document.createElement("button"); rm.type = "button"; rm.textContent = "Remove estimate";
        rm.addEventListener("click", function(){ dropEstimate(); box.remove(); field("name").focus(); });
        box.appendChild(txt); box.appendChild(rm); form.insertBefore(box, form.firstElementChild.nextSibling);
      } else { estimate = null; }

      /* errors sit next to the field they are about */
      var RULES = {
        name:    function(v){ return v.length >= 2 ? "" : "Enter your name."; },
        email:   function(v){ return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? "" : "Enter an email address like name@company.com."; },
        message: function(v){ return v.length >= 5 ? "" : "Tell us in a line or two what you need."; },
        consent: function(v,el){ return el.checked ? "" : "Tick this box so we may use your details to reply."; }
      };
      var mark = function(n){
        var el = field(n), msg = RULES[n](el.value.trim(), el), id = "err-" + n, note = document.getElementById(id);
        if(msg && !note){
          note = document.createElement("p"); note.id = id; note.className = "field__err";
          if(n === "consent"){ note.style.gridColumn = "1/-1"; el.closest("label").insertAdjacentElement("afterend", note); } else el.parentNode.appendChild(note);
        }
        if(msg){ note.textContent = msg; el.setAttribute("aria-invalid","true"); el.setAttribute("aria-describedby", id); }
        else { if(note) note.remove(); el.removeAttribute("aria-invalid"); el.removeAttribute("aria-describedby"); }
        return !msg;
      };
      Object.keys(RULES).forEach(function(n){
        field(n).addEventListener(n === "consent" ? "change" : "input", function(){ if(this.getAttribute("aria-invalid")) mark(n); });
      });

      var fail = function(msg){
        errEl.textContent = msg + " ";
        var a = document.createElement("a");
        a.href = "https://wa.me/918930006242?text=" + encodeURIComponent("Hi Next Imaginations, I'm " + val("name") + ". " + val("message").slice(0,900));
        a.target = "_blank"; a.rel = "noopener"; a.textContent = "Send it on WhatsApp instead";
        errEl.appendChild(a); errEl.classList.add("show");
      };
      var succeed = function(){
        dropEstimate();
        var card = form.closest("[data-form-wrap]") || form;
        card.innerHTML = '<div class="form-done" tabindex="-1"><div class="form-done__mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 13l4 4L19 7" stroke-linecap="round" stroke-linejoin="round"/></svg></div><h2 class="d-3 display">We have your message</h2><p class="muted">Thank you. We reply within one business day. If it is urgent, please call us on <a href="tel:+918930006242">+91 89300 06242</a>.</p></div>';
        var done = card.firstElementChild; done.focus({preventScroll:true}); done.scrollIntoView({block:"center", behavior: reduce ? "auto" : "smooth"});
      };

      niHuman.watch(form);
      form.addEventListener("submit", function(e){
        e.preventDefault();
        errEl.textContent = ""; errEl.classList.remove("show");
        var bad = Object.keys(RULES).filter(function(n){ return !mark(n); });
        if(bad.length){ field(bad[0]).focus(); return; }
        var phone = val("phone"), message = val("message");
        var payload = { name:val("name"), email:val("email"), company:val("company"), interest:val("interest"),
          message: (phone ? "Phone / WhatsApp: " + phone + "\n\n" : "") + message,
          website:val("website"), source:"contact", consent:true, budget:val("budget"), timeline:val("timeline") };
        if(estimate){ payload.services = estimate.services; payload.estimate = { once: estimate.once, monthly: estimate.monthly }; }
        try { if(window.NILeadMeta){ payload.meta = window.NILeadMeta.get(); } } catch(_e){}
        var btn = form.querySelector("button[type=submit]"), label = btn.innerHTML;
        btn.disabled = true; btn.textContent = "Sending\u2026";
        var slow = setTimeout(function(){ btn.textContent = "Still sending, please wait\u2026"; }, 6000);
        var reset = function(){ clearTimeout(slow); btn.disabled = false; btn.innerHTML = label; };
        niHuman.take().then(function(h){ payload.human = h; return fetch("/api/enquiries", { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify(payload) }); })
          .then(function(r){ return r.json().catch(function(){ return { ok:false }; }); })
          .then(function(d){
            if(d && d.ok){ clearTimeout(slow); succeed(); return; }
            reset(); fail((d && (d.error || (d.errors && d.errors.join(" ")))) || "We couldn\u2019t send your enquiry. Your message is still here, so please try again.");
          })
          .catch(function(){ reset(); fail("We couldn\u2019t send your enquiry. Your message is still here: check your connection and try again."); });
      });
    }

  });
})();

/* ═══ consent, page counts, payments, website check ═══ */
(function(){
  "use strict";
  document.addEventListener("DOMContentLoaded", function(){
    var store={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
    var C = store.get("ni_consent");
    var banner = document.querySelector("[data-consent]");
    function beacon(){
      if(store.get("ni_consent")!=="all") return;
      try{
        var body = JSON.stringify({p:location.pathname});
        fetch("/api/pv",{method:"POST",headers:{"Content-Type":"application/json"},body:body,keepalive:true});
      }catch(e){}
    }
    if(!C && banner){ banner.classList.add("show"); }
    else { beacon(); }
    if(banner){
      var close=function(v){ store.set("ni_consent",v); banner.classList.remove("show");
        if(window.NILeadMeta && NILeadMeta.consentChanged) NILeadMeta.consentChanged();
        if(v==="all"){ beacon(); if(window.__ga_id){ location.reload(); } } };
      var a=banner.querySelector("[data-consent-all]"), e=banner.querySelector("[data-consent-essential]");
      if(a) a.addEventListener("click",function(){close("all")});
      if(e) e.addEventListener("click",function(){close("essential")});
    }

    /* WhatsApp float: reveal after slight scroll */
    var wa=document.querySelector(".wa-float");
    if(wa){ var sh=function(){ wa.classList.toggle("show", window.scrollY>250); };
      sh(); window.addEventListener("scroll",sh,{passive:true}); }

    /* the cookie choice can be changed as easily as it was made */
    document.querySelectorAll("[data-cookie-choices]").forEach(function(b){
      b.addEventListener("click",function(){ if(!banner) return; banner.classList.add("show"); banner.querySelector("[data-consent-essential]").focus(); });
    });

    /* stop the monthly email: one box, one button */
    var un=document.querySelector("[data-unsub]");
    if(un) un.addEventListener("submit",function(ev){
      ev.preventDefault();
      var email=un.email.value.trim(), msg=un.querySelector("[data-unsub-msg]"), btn=un.querySelector("button");
      var say=function(text,good){ msg.hidden=false; msg.textContent=text; msg.style.color=good?"var(--msg-ok)":"var(--msg-bad)"; };
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ say("Enter the email address that receives our monthly email."); un.email.focus(); return; }
      btn.disabled=true;
      fetch("/api/newsletter/unsubscribe",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:email})})
        .then(function(r){return r.json()})
        .then(function(d){ btn.disabled=false; if(d&&d.ok){ say("Done. That address will not get the monthly email any more.",true); un.email.value=""; } else say((d&&d.error)||"That did not work. Please try again."); })
        .catch(function(){ btn.disabled=false; say("We could not reach the server. Try again in a minute, or email nextimaginations@gmail.com and we will remove you."); });
    });

    /* ── public payment widget: written plan or an agreed amount ── */
    var payForm = document.querySelector("[data-pay]");
    if(payForm){
      /* checkout code is heavy: fetch it only as the payment form comes near */
      var rzLoad=null, loadRz=function(){
        if(typeof Razorpay!=="undefined") return Promise.resolve();
        return rzLoad || (rzLoad=new Promise(function(done){
          var t=document.createElement("script"); t.src="https://checkout.razorpay.com/v1/checkout.js"; t.async=true;
          t.onload=done; t.onerror=function(){ rzLoad=null; t.remove(); done(); }; document.head.appendChild(t);
        }));
      };
      payForm.addEventListener("focusin", loadRz); payForm.addEventListener("pointerdown", loadRz); niHuman.watch(payForm);
      if("IntersectionObserver" in window){ var ro=new IntersectionObserver(function(es){ if(es[0].isIntersecting){ loadRz(); ro.disconnect(); } },{rootMargin:"300px"}); ro.observe(payForm); } else loadRz();
      var q$ = function(s){ return payForm.querySelector(s); };
      var payBtn=q$("[data-pay-btn]"), payMsg=q$("[data-pay-msg]");
      var amountRow=q$("[data-amount-row]");
      var subEl=q$("[data-sub]"), totalEl=q$("[data-total]");
      var rs=function(n){ return "₹"+Number(n||0).toLocaleString("en-IN"); };
      var ENABLED=false, curTotal=0, tmr=null, reached=false;
      var say=function(el,msg,kind){ el.textContent=msg||""; el.style.color=kind==="ok"?"var(--msg-ok)":(kind==="err"?"var(--msg-bad)":""); };
      var getKind=function(){ var c=payForm.querySelector('input[name=kind]:checked'); return c?c.value:"consultation"; };
      /* the price is worked out here at once. The server works it out again before anything is charged */
      var MIN=100, MAX=1000000, FEE=500, starting=false;
      var getAmount=function(){ return getKind()==="custom" ? Math.round(Number(payForm.amount.value||0)) : FEE; };
      var setBtn=function(){ payBtn.textContent=curTotal?"Pay "+rs(curTotal):"Enter an amount"; };
      var busy=function(){ throw new Error("Our payment service is busy. Nothing has been charged. Please try again in a minute, or message us on WhatsApp."); };
      var api=function(path,body){ return fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body||{})}).then(function(r){ return r.json(); }).catch(busy); };
      var refresh=function(){
        var a=getAmount(), custom=getKind()==="custom"; curTotal=a>=MIN&&a<=MAX?a:0;
        subEl.textContent=totalEl.textContent=curTotal?rs(curTotal):"-";
        if(!starting){ payBtn.disabled=!curTotal||(reached&&!ENABLED); setBtn(); }
        if(reached&&!ENABLED) return; /* keep the "switched off" note on screen */
        if(custom&&a&&!curTotal) say(payMsg,a<MIN?"The smallest amount you can pay here is "+rs(MIN)+".":"To pay more than "+rs(MAX)+", please contact us first.","err"); else say(payMsg,"","");
      };
      var debounce=function(){ clearTimeout(tmr); tmr=setTimeout(refresh,250); };
      var choose=function(){
        var custom=getKind()==="custom"; amountRow.hidden=!custom;
        q$("[data-note-label]").textContent=custom?"What is this payment for?":"What should the plan cover?";
        payForm.note.placeholder=custom?"For example, invoice NI-4F2A9C or website advance":"";
        q$("[data-what]").textContent=custom?"Payment to Next Imaginations":"Written plan with a 45-minute session"; refresh();
      };

      /* the server can be asleep: say so, and let the button try again */
      var link=null, connect=function(){ return link || (link=fetch("/api/pay/config").then(function(r){return r.json()}).then(function(cfg){
        reached=true; ENABLED=!!(cfg&&cfg.enabled); MIN=(cfg&&cfg.minAmount)||MIN; FEE=(cfg&&cfg.consultationFee)||FEE;
        if(!ENABLED){ payBtn.disabled=true; say(payMsg,"Online payment is switched off at the moment. Please message us on WhatsApp instead.","err"); }
        refresh();
      }).catch(function(){ payBtn.disabled=false; payBtn.textContent="Try again"; say(payMsg,"We could not reach the payment service. Nothing has been charged. Wait a minute, then press Try again.","err"); }).then(function(){ link=null; })); };
      connect();

      payForm.querySelectorAll('input[name=kind]').forEach(function(rd){ rd.addEventListener("change", function(){ choose(); if(getKind()==="custom") payForm.amount.focus(); }); });
      /* links can open the form ready filled: /pay#other, or /pay?amount=15000&for=Invoice%20NI-4F2A9C */
      var ask=new URLSearchParams(location.search), given=Math.round(Number(ask.get("amount")||0));
      var land=function(){ if(location.hash==="#other"||given>0){ payForm.querySelector('input[value=custom]').checked=true; } else if(location.hash==="#plan"){ payForm.querySelector('input[value=consultation]').checked=true; } choose(); };
      if(given>0) payForm.amount.value=Math.min(given,MAX);
      if(ask.get("for")) payForm.note.value=ask.get("for").slice(0,200);
      land(); addEventListener("hashchange",function(){ given=0; land(); payForm.scrollIntoView({block:"center"}); });
      if(payForm.amount) payForm.amount.addEventListener("input", debounce);

      payForm.addEventListener("submit", function(ev){
        ev.preventDefault();
        var name=payForm.elements.name.value.trim(), email=payForm.email.value.trim(), note=payForm.note.value.trim(), phone=(payForm.phone?payForm.phone.value:"").replace(/[^0-9+]/g,"").slice(0,16);
        refresh(); if(!curTotal){ if(!getAmount()) say(payMsg,"Please enter the amount you want to pay.","err"); payForm.amount.focus(); return; }
        if(!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ say(payMsg,"Please enter your name and a valid email.","err"); return; }
        if(starting || (reached && !ENABLED)) return;
        /* the server may be asleep and Razorpay's code still on its way: wait for both, then carry on by itself */
        if(!reached || typeof Razorpay==="undefined"){
          starting=true; payBtn.disabled=true; payBtn.textContent="Connecting\u2026"; say(payMsg,"","");
          var slow=setTimeout(function(){ say(payMsg,"Connecting to the payment service. This can take up to a minute the first time.",""); },2500);
          Promise.all([loadRz(), reached?null:connect()]).then(function(){
            clearTimeout(slow); starting=false; if(!reached || !ENABLED) return;
            payBtn.disabled=false; setBtn(); say(payMsg,"","");
            if(typeof Razorpay==="undefined"){ say(payMsg,"The payment window could not load. Nothing has been charged. Please check your connection and try again.","err"); return; }
            payForm.requestSubmit(payBtn);
          });
          return;
        }
        var reset=function(){ starting=false; payBtn.disabled=false; setBtn(); };
        starting=true; payBtn.disabled=true; payBtn.textContent="Starting…";
        niHuman.take().then(function(h){ return api("/api/pay/order",{kind:getKind(),amount:getAmount(),name:name,email:email,note:(phone?"Mobile: "+phone+". ":"")+note,human:h}); }).then(function(o){
          if(!o.ok) throw new Error(o.error||"Could not start payment.");
          var rz=new Razorpay({ key:o.keyId, amount:o.amount, currency:"INR", name:"Next Imaginations", description:getKind()==="consultation"?"Written plan with a 45-minute session":"Payment to Next Imaginations", order_id:o.orderId,
            prefill:phone?{ name:name, email:email, contact:phone }:{ name:name, email:email }, theme:{ color:"#34123A" }, modal:{ ondismiss:reset },
            handler:function(resp){
              say(payMsg,"Confirming your payment…","");
              api("/api/pay/verify",{order_id:resp.razorpay_order_id,payment_id:resp.razorpay_payment_id,signature:resp.razorpay_signature}).then(function(v){
                if(v.ok){ payForm.innerHTML='<div class="form-done" tabindex="-1"><h3 class="sheet__title">Payment received</h3><p>Thank you. A receipt is on its way to your inbox, and we will write to you within one business day.</p></div>'; payForm.firstElementChild.focus(); }
                else { say(payMsg, v.error||"We could not confirm this payment. If money has left your account, please do not pay again. Message us with the time of the payment and we will trace it.","err"); reset(); }
              }).catch(function(){ say(payMsg,"The connection dropped before we could confirm. If money has left your account, please do not pay again. Message us and we will trace it.","err"); reset(); });
            }
          });
          rz.on("payment.failed", function(resp){ say(payMsg,"Payment failed: "+((resp.error&&resp.error.description)||"please try again or use another method."),"err"); reset(); });
          rz.open(); reset();
        }).catch(function(e){ say(payMsg, e.message||"Something went wrong.","err"); reset(); });
      });
    }

    /* website health check tool */
    var sc=document.querySelector("[data-sitecheck]");
    if(sc){
      /* our server may be asleep: wake it while the visitor is still typing */
      fetch("/api/health").catch(function(){});
      /* arrives from the home page with the address already typed */
      var pre=new URLSearchParams(location.search).get("url");
      niHuman.watch(sc);
      if(pre && !sc.url.value){ sc.url.value=pre.slice(0,200); sc.email.focus({preventScroll:true}); }
      sc.addEventListener("submit",function(ev){
        ev.preventDefault();
        var err=sc.querySelector("[data-form-error]");
        err.classList.remove("show"); err.textContent="";
        if(!sc.consent.checked){ err.textContent="Please tick the box so we can run the check."; err.classList.add("show"); return; }
        var btn=sc.querySelector("button[type=submit]"); btn.disabled=true; btn.textContent="Checking, about 10 seconds…";
        var slow=setTimeout(function(){ btn.textContent="Still checking, please wait…"; },15000);
        niHuman.take().then(function(h){ return fetch("/api/tools/site-check",{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({url:sc.url.value.trim(),email:sc.email.value.trim(),consent:true,human:h})}); })
        .then(function(r){return r.json()})
        .then(function(d){
          clearTimeout(slow); btn.disabled=false; btn.innerHTML="Run the check";
          if(!d.ok){ err.textContent=d.error||"Something went wrong."; err.classList.add("show"); return; }
          var box=document.querySelector("[data-sc-result]");
          box.style.display="block";
          var score=d.score, arc=document.querySelector("[data-sc-arc]");
          document.querySelector("[data-sc-score]").textContent=score;
          arc.style.transition="stroke-dashoffset 1.2s cubic-bezier(.22,1,.36,1)";
          requestAnimationFrame(function(){ arc.style.strokeDashoffset=String(327-(327*score/100)); });
          document.querySelector("[data-sc-meta]").textContent=d.url+" · first response "+d.ms+" ms";
          document.querySelector("[data-sc-checks]").innerHTML=d.checks.map(function(c){
            return '<div class="check-row '+(c.ok?"ok":"bad")+'"><i>'+(c.ok?"✓":"✕")+'</i><div><b>'+c.k+'</b>'+(c.ok?"":'<small>'+c.tip+'</small>')+'</div></div>';
          }).join("");
          box.scrollIntoView({behavior:"smooth",block:"start"});
        })
        .catch(function(){ clearTimeout(slow); btn.disabled=false; btn.textContent="Run the check"; err.textContent="We could not reach the checker. Please try again in a minute."; err.classList.add("show"); });
      });
    }
  });
})();
