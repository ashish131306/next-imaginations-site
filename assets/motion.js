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
  /* the first screen takes its colour from the real time in Chandigarh */
  var sky=D.querySelector(".hero__sky");
  if(sky){
    var hh=12; try{ hh=+new Intl.DateTimeFormat("en-GB",{hour:"2-digit",hourCycle:"h23",timeZone:"Asia/Kolkata"}).format(new Date()); }catch(e){}
    var day=""; try{ day=new Intl.DateTimeFormat("en-GB",{weekday:"short",timeZone:"Asia/Kolkata"}).format(new Date()); }catch(e){}
    var c=hh<5||hh>=20?["#46123F","#8A2440"]:hh<8?["#7A1B4C","#FF6A45"]:hh<17?["#6A1C55","#D9566A"]:["#8A1C4C","#F0583A"];
    sky.style.setProperty("--sky1",c[0]); sky.style.setProperty("--sky2",c[1]);
    var o=D.querySelector("[data-open]"); if(o) o.textContent=day!=="Sun"&&hh>=9&&hh<19?"We are open now":day==="Sat"&&hh>=19||day==="Sun"?"We open on Monday at 9":"We open at 9 am";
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

  /* ── things tied to the scroll ── */
  var story=D.querySelector("[data-story]"), band=D.querySelector("[data-band]"), ctas=all(".cta"), S=null;
  if(story){
    var narrow=matchMedia("(max-width: 960px)"), short=function(){ return W.innerHeight<560; };
    S={el:story,pin:story.querySelector(".story__pin"),steps:all(".story__steps li",story),dot:story.querySelector(".dot"),checks:all(".st-check li",story),roll:story.querySelector("[data-roll]"),s:-1,on:false};
    S.sum=+S.roll.getAttribute("data-roll");
    var fit=function(){ var live=!short(); story.classList.toggle("is-live",live); story.style.height=live?(narrow.matches?"460vh":"560vh"):""; if(!live){ story.setAttribute("data-s","4"); story.classList.remove("is-dawn","is-signed"); S.s=-1; ["--wipe","--rise","--scan","--beam","--dusk"].forEach(function(k){ story.style.removeProperty(k); }); S.roll.textContent=inr(S.sum); } S.live=live; };
    fit(); W.addEventListener("resize",fit,{passive:true});
    /* where the orange dot is at each moment: [progress, x, y, size] in stage units */
    var WIDE=[[0,44,-12,1.2],[.05,27.6,22.7,1],[.13,27.6,22.7,1],[.17,37,22,.4],[.2,37,22,.4],[.245,26.5,16.6,1],[.37,26.5,16.6,1],[.42,5,16,1.15],[.62,46,16,1.15],[.655,46,4.2,1],[.8,46,31,1],[.84,25.5,18,.2]],
        TALL=[[0,28,-6,1.1],[.05,21,28,1],[.13,21,28,1],[.17,26,20,.4],[.2,26,20,.4],[.245,13,15.6,1],[.37,13,15.6,1],[.42,0,15,1.15],[.62,36,15,1.15],[.655,36,5,1],[.8,36,27,1],[.84,18,16,.2]];
    S.path=function(p){ var K=W.innerWidth<=640?TALL:WIDE, i=0; while(i<K.length-2&&p>K[i+1][0]) i++; var a=K[i],b=K[i+1],t=ease(clamp((p-a[0])/(b[0]-a[0]),0,1)); return [a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,a[3]+(b[3]-a[3])*t]; };
  }
  var AT=[0,.18,.385,.63,.82];
  function drawStory(){
    var r=S.el.getBoundingClientRect(), room=r.height-S.pin.offsetHeight; if(!S.live||r.bottom<-80||r.top>W.innerHeight+80) return;
    var p=clamp(-r.top/room,0,1), s=0, st=S.el.style; for(var i=0;i<5;i++) if(p>=AT[i]) s=i;
    if(s!==S.s){ S.s=s; S.el.setAttribute("data-s",s); S.steps.forEach(function(li,i){ li.classList.toggle("on",i===s); li.classList.toggle("past",i<s); }); }
    S.roll.textContent=inr(S.sum*ease(clamp((p+.06)/.13,0,1)));
    S.el.classList.toggle("is-signed",p>.105); S.el.classList.toggle("is-replied",p>.3); S.el.classList.toggle("is-dawn",p>.83);
    st.setProperty("--wipe",(clamp((p-.42)/.2,0,1)*100).toFixed(2)+"%");
    st.setProperty("--dusk",clamp((p-.5)/.3,0,1).toFixed(3));
    var q=clamp((p-.655)/.145,0,1); st.setProperty("--scan",(q*(W.innerWidth<=640?22.5:27.5)-5).toFixed(2)); st.setProperty("--beam",q>0&&q<1?1:0);
    S.checks.forEach(function(li,i){ li.classList.toggle("ok",q>(i+.6)/5.4); });
    st.setProperty("--rise",ease(clamp((p-.8)/.13,0,1)).toFixed(3));
    var d=S.path(p); S.dot.style.transform="translate("+d[0].toFixed(2)+"em,"+d[1].toFixed(2)+"em) scale("+d[2].toFixed(3)+")"; S.dot.style.opacity=p>.838?0:1;
  }
  var bx=0, ly=W.scrollY, half=0, tick=false;
  function frame(){
    tick=false; var y=W.scrollY, vh=W.innerHeight;
    if(S) drawStory();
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
