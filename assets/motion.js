/* Movement for Next Imaginations. No library.
   One scroll listener, one frame loop, and nothing runs while it is off screen. */
(function(){
  "use strict";
  var D=document, H=D.documentElement, W=window;
  var all=function(s,r){ return Array.prototype.slice.call((r||D).querySelectorAll(s)); };
  var calm=matchMedia("(prefers-reduced-motion: reduce)").matches, IO="IntersectionObserver" in W;
  var clamp=function(x,a,b){ return x<a?a:x>b?b:x; }, ease=function(t){ return t*t*(3-2*t); };
  var inr=function(n){ return "\u20B9"+Math.round(n).toLocaleString("en-IN"); };

  /* ── controls that work with or without movement ── */
  all("[data-ba]").forEach(function(b){ var r=b.querySelector("input"), set=function(){ b.style.setProperty("--v",r.value+"%"); r.setAttribute("aria-valuetext",r.value+"% new design"); }; r.addEventListener("input",set); set(); });
  all("[data-bill]").forEach(function(b){
    var total=+b.getAttribute("data-bill"), now=b.querySelector("[data-bill-now]"), bar=b.querySelector("[data-bill-bar]"), shown=total, raf=0;
    b.addEventListener("change",function(){
      var to=total; all("[data-cut]:checked",b).forEach(function(c){ to-=+c.getAttribute("data-cut"); });
      bar.style.transform="scaleX("+to/total+")"; cancelAnimationFrame(raf);
      if(calm){ shown=to; now.textContent=inr(to); return; }
      var from=shown, t0=performance.now();
      (function step(t){ var k=clamp((t-t0)/500,0,1); shown=from+(to-from)*(1-Math.pow(1-k,3)); now.textContent=inr(shown); if(k<1) raf=requestAnimationFrame(step); })(t0);
    });
  });
  all("[data-rail]").forEach(function(r){
    var by=function(d){ r.scrollBy({left:d*(r.querySelector("li").offsetWidth+18),behavior:calm?"auto":"smooth"}); }, sec=r.parentNode, p=sec.querySelector("[data-rail-prev]"), n=sec.querySelector("[data-rail-next]");
    p.addEventListener("click",function(){ by(-1); }); n.addEventListener("click",function(){ by(1); });
    var ends=function(){ p.disabled=r.scrollLeft<8; n.disabled=r.scrollLeft>r.scrollWidth-r.clientWidth-8; }; ends(); r.addEventListener("scroll",ends,{passive:true}); W.addEventListener("resize",ends,{passive:true});
    var x=null,s=0; r.addEventListener("pointerdown",function(e){ if(e.pointerType==="mouse"&&e.button===0&&!e.target.closest("a")){ x=e.clientX; s=r.scrollLeft; } });
    W.addEventListener("pointermove",function(e){ if(x===null) return; if(Math.abs(e.clientX-x)>4) r.classList.add("is-drag"); r.scrollLeft=s-(e.clientX-x); },{passive:true});
    W.addEventListener("pointerup",function(){ x=null; r.classList.remove("is-drag"); });
  });
  /* the Contact panel in the top bar: opens on click, or when a mouse rests on it */
  all("[data-more]").forEach(function(m){
    var b=m.querySelector("button"), fine=matchMedia("(hover: hover) and (pointer: fine)"), wait=0;
    var set=function(o){ clearTimeout(wait); m.classList.toggle("is-open",o); b.setAttribute("aria-expanded",o); };
    b.addEventListener("click",function(){ set(b.getAttribute("aria-expanded")!=="true"); });
    m.addEventListener("pointerenter",function(e){ if(fine.matches&&e.pointerType==="mouse"){ clearTimeout(wait); wait=setTimeout(function(){ set(true); },90); } });
    m.addEventListener("pointerleave",function(e){ if(e.pointerType==="mouse"){ clearTimeout(wait); wait=setTimeout(function(){ if(!m.contains(D.activeElement)||!D.activeElement.matches(":focus-visible")) set(false); },220); } });
    m.addEventListener("focusout",function(e){ if(e.relatedTarget&&!m.contains(e.relatedTarget)) set(false); });
    D.addEventListener("pointerdown",function(e){ if(!m.contains(e.target)) set(false); });
    D.addEventListener("keydown",function(e){ if(e.key==="Escape"&&m.classList.contains("is-open")){ var f=m.contains(D.activeElement); set(false); if(f) b.focus(); } });
  });
  /* the first screen takes its colour from the real time in Chandigarh */
  var sky=D.querySelector(".hero__sky"), opens=all("[data-open]");
  if(sky||opens.length){
    var hh=12; try{ hh=+new Intl.DateTimeFormat("en-GB",{hour:"2-digit",hourCycle:"h23",timeZone:"Asia/Kolkata"}).format(new Date()); }catch(e){}
    var day=""; try{ day=new Intl.DateTimeFormat("en-GB",{weekday:"short",timeZone:"Asia/Kolkata"}).format(new Date()); }catch(e){}
    var c=hh<5||hh>=20?["#46123F","#8A2440"]:hh<8?["#7A1B4C","#FF6A45"]:hh<17?["#6A1C55","#D9566A"]:["#8A1C4C","#F0583A"];
    if(sky){ sky.style.setProperty("--sky1",c[0]); sky.style.setProperty("--sky2",c[1]); }
    var said=day!=="Sun"&&hh>=9&&hh<19?"We are open now":day==="Sat"&&hh>=19||day==="Sun"?"We open on Monday at 9am":"We open at 9am";
    opens.forEach(function(o){ o.textContent=said; });
  }
  if(calm||!IO) return;

  /* ── arrivals: only things still below the screen are ever hidden ── */
  H.classList.add("mv");
  var kinds=[["main .section .d-2, main .section .d-3","h"],[".tile,.pack,.plan3,.areas>*,.fit>*,.claim,.quad>*","tile"],["main .section .sheet:not(.pack):not(.builder__right)","sheet"],[".ptable tbody tr,.steps4 li,.goal,.faqs details,.cols li,.plainrows li,.next a","row"],[".head>p,.tale>p,.brief>*,.scan>*","text"],[".concept__v,.case__shots","shot"],[".gantt","gantt"]];
  var seen=new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ (e.target.__ar||[e.target]).forEach(function(t){ t.classList.add("in"); }); seen.unobserve(e.target); } }); },{rootMargin:"0px 0px -9% 0px",threshold:.01});
  var vh=W.innerHeight, marks=[];
  kinds.forEach(function(k){ all(k[0]).forEach(function(el){ if(el.closest(".story,.dash,.auth,[hidden],[data-sc-result]")||el.classList.contains("ar")) return; marks.push([el,k[1],el.getBoundingClientRect().top]); }); });
  marks.forEach(function(m){ if(m[2]<vh*.92) return; var el=m[0]; el.classList.add("ar","ar--"+m[1]);
    if(m[1]==="tile"||m[1]==="row"||m[1]==="sheet"){ var i=0,s=el; while((s=s.previousElementSibling)) i++; el.style.setProperty("--n",Math.min(m[1]==="row"?i%8:i%4,6)); }
    /* a clipped element counts as invisible, so its parent is watched instead */
    if(m[1]==="h"||m[1]==="shot"){ var pa=el.parentElement; (pa.__ar=pa.__ar||[]).push(el); if(pa.classList.contains("ar")) pa.__ar.push(pa); seen.observe(pa); } else if(!el.__ar) seen.observe(el); });
  /* headings rise a line at a time. The plain heading is put back when they land */
  all(".ar--h").forEach(function(h){
    if(h.children.length&&[].some.call(h.children,function(c){ return c.tagName!=="BR"; })) return;
    var plain=h.innerHTML, words=[]; [].slice.call(h.childNodes).forEach(function(n){ if(n.nodeType!==3) return; var fr=D.createDocumentFragment(); n.textContent.split(/(\s+)/).forEach(function(w){ if(!w.trim()){ fr.appendChild(D.createTextNode(w)); return; } var a=D.createElement("span"), b=D.createElement("span"); a.className="wd"; b.textContent=w; a.appendChild(b); fr.appendChild(a); words.push(a); }); h.replaceChild(fr,n); });
    var y=null,l=-1; words.forEach(function(a,i){ if(y===null||Math.abs(a.offsetTop-y)>6){ l++; y=a.offsetTop; } a.style.setProperty("--l",l); a.style.setProperty("--w",i); });
    h.classList.remove("ar--h"); h.classList.add("ar--words"); h.__plain=function(){ if(plain!==null){ h.innerHTML=plain; plain=null; h.classList.remove("ar","ar--words","in"); } };
    W.addEventListener("resize",function(){ h.__plain&&h.classList.contains("in")&&h.__plain(); },{passive:true,once:true});
    var last=words[words.length-1]; if(last) last.firstChild.addEventListener("transitionend",function(){ setTimeout(h.__plain,60); });
  });
  /* safety net: anything well inside the screen is shown, whatever the observer says */
  var net=0; W.addEventListener("scroll",function(){ clearTimeout(net); net=setTimeout(function(){ all(".ar:not(.in)").forEach(function(el){ if(el.getBoundingClientRect().top<W.innerHeight*.72) el.classList.add("in"); }); },420); },{passive:true});
  /* when an arrival is over, hand the element back untouched */
  D.addEventListener("transitionend",function(e){ var t=e.target; if(t.classList&&t.classList.contains("ar")&&t.classList.contains("in")&&e.propertyName!=="opacity"&&!t.classList.contains("gantt")){ t.classList.remove("ar","ar--h","ar--tile","ar--sheet","ar--row","ar--text","ar--shot","in"); t.style.removeProperty("--n"); } });
  W.addEventListener("beforeprint",function(){ H.classList.remove("mv"); });

  /* ── samples: play when seen, again when pointed at ── */
  var play=function(el){ el.classList.remove("go"); void el.offsetWidth; el.classList.add("go"); };
  var pio=new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting) play(e.target); else e.target.classList.remove("go"); }); },{threshold:.35});
  all("[data-play]").forEach(function(el){ pio.observe(el); });
  if(matchMedia("(hover: hover) and (pointer: fine)").matches) all(".tile").forEach(function(t){ var d=t.querySelector("[data-play]"), last=0; if(d) t.addEventListener("pointerenter",function(){ if(performance.now()-last>1600){ last=performance.now(); play(d); } }); });

  /* ── light that follows the pointer on dark panels ── */
  if(matchMedia("(hover: hover) and (pointer: fine)").matches) all(".cta,.lab,.tile.t-plum,.tile.t-night").forEach(function(el){
    var g=D.createElement("i"); g.className="glow"; g.setAttribute("aria-hidden","true"); el.insertBefore(g,el.firstChild);
    el.addEventListener("pointermove",function(e){ var r=el.getBoundingClientRect(); g.style.setProperty("--mx",e.clientX-r.left+"px"); g.style.setProperty("--my",e.clientY-r.top+"px"); },{passive:true});
  });

  /* ── the story plays by itself. Its film is fetched shortly before it is needed ── */
  var story=D.querySelector("[data-story]");
  if(story){
    story.classList.add("is-live");
    var film=new IntersectionObserver(function(e){ if(!e[0].isIntersecting) return; film.disconnect(); var s=D.createElement("script"); s.src=story.getAttribute("data-src"); s.async=true; s.onerror=function(){ story.classList.remove("is-live"); }; D.head.appendChild(s); },{rootMargin:"900px 0px"}); film.observe(story);
  }
  /* ── small answers to the pointer ── */
  var mouse=matchMedia("(hover: hover) and (pointer: fine)").matches;
  if(mouse){
    /* buttons fill from the place the pointer came in */
    D.addEventListener("pointerover",function(e){ var b=e.target.closest&&e.target.closest(".btn"); if(!b||b.contains(e.relatedTarget)) return; var r=b.getBoundingClientRect(); b.style.setProperty("--bx",(e.clientX-r.left).toFixed(0)+"px"); b.style.setProperty("--by",(e.clientY-r.top).toFixed(0)+"px"); },{passive:true});
    /* cards lean a little towards the pointer */
    all(".tile,.concept__v,.areas>a").forEach(function(el){
      el.classList.add("lean");
      el.addEventListener("pointermove",function(e){ if(el.classList.contains("ar")) return; var r=el.getBoundingClientRect(), x=(e.clientX-r.left)/r.width-.5, y=(e.clientY-r.top)/r.height-.5; el.style.transform="perspective(1100px) rotateX("+(-y*4.4).toFixed(2)+"deg) rotateY("+(x*5).toFixed(2)+"deg) translateZ(6px)"; },{passive:true});
      el.addEventListener("pointerleave",function(){ el.style.transform=""; });
    });
    /* the orange ball hops along the top menu */
    var bar=D.querySelector(".nav__links"), ls=bar?all(".nav__link",bar):[];
    if(ls.length){
      var nb=D.createElement("i"), cur=bar.querySelector(".is-current"), here=null, run=null; nb.className="nav__ball"; nb.setAttribute("aria-hidden","true"); bar.appendChild(nb);
      var spot=function(a){ return a.getBoundingClientRect().left-bar.getBoundingClientRect().left+a.offsetWidth/2; };
      var hop=function(a,quick){
        if(!a){ nb.style.opacity=0; here=null; return; } var x=spot(a), from=here===null?x:here;
        if(run){ var m=new DOMMatrix(getComputedStyle(nb).transform); from=m.m41; run.cancel(); }
        var y0=here===null?-16:0, d=Math.abs(x-from), up=-Math.min(20,8+d*.07), K=[], i,u; here=x; nb.style.opacity=1; nb.style.transform="translate("+x+"px,0)"; if(quick) return;
        for(i=0;i<=14;i++){ u=i/14; K.push({transform:"translate("+(from+(x-from)*u).toFixed(1)+"px,"+(y0*(1-u*u)+4*(d>2?up:0)*u*(1-u)).toFixed(1)+"px)",easing:"linear",offset:u*.72}); }
        K.push({transform:"translate("+x+"px,1px) scale(1.35,.62)",easing:"ease-out",offset:.79},{transform:"translate("+x+"px,-4px) scale(.94,1.08)",easing:"ease-in-out",offset:.89},{transform:"translate("+x+"px,0)",offset:1});
        run=nb.animate(K,{duration:clamp(300+d*.5,320,480)}); run.onfinish=function(){ run=null; };
      };
      var settle=function(){ cur=bar.querySelector(".is-current"); if(cur&&!bar.matches(":hover")){ bar.classList.add("has-ball"); hop(cur,true); } }; if(D.readyState==="complete") settle(); else W.addEventListener("load",settle);
      ls.forEach(function(a){ a.addEventListener("pointerenter",function(){ hop(a); }); }); bar.addEventListener("pointerleave",function(){ if(cur) hop(cur); else hop(null); }); W.addEventListener("resize",function(){ if(cur) hop(cur,true); },{passive:true});
    }
  }

  /* ── things tied to the scroll ── */
  var band=D.querySelector("[data-band]"), ctas=all(".cta");
  var bx=0, ly=W.scrollY, half=0, tick=false;
  function frame(){
    tick=false; var y=W.scrollY, vh=W.innerHeight;
    if(band){ var br=band.getBoundingClientRect(); if(br.bottom>0&&br.top<vh){ half=half||band.scrollWidth/2; bx-=(y-ly)*.55; bx=((bx%half)-half)%half; band.style.setProperty("--x",bx.toFixed(1)); } }
    ly=y;
    ctas.forEach(function(c){ var r=c.getBoundingClientRect(); if(r.top<vh&&r.bottom>0) c.style.setProperty("--p",ease(clamp((vh-r.top)/(vh*.62),0,1)).toFixed(3)); });
  }
  var ask=function(){ if(!tick){ tick=true; requestAnimationFrame(frame); } };
  W.addEventListener("scroll",ask,{passive:true}); W.addEventListener("resize",function(){ half=0; ask(); },{passive:true}); ask();

  /* ── the 3D logo loads last, once the page is ready to read ── */
  var cv=D.querySelector("[data-hero3d]");
  if(cv){ var go=function(){ var s=D.createElement("script"); s.src=cv.getAttribute("data-src"); s.async=true; D.head.appendChild(s); }, later=function(){ (W.requestIdleCallback||function(f){ setTimeout(f,200); })(go,{timeout:1500}); }; if(D.readyState==="complete") later(); else W.addEventListener("load",later); }
})();
