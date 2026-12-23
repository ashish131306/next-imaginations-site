/* "Watch a website happen": a short film drawn from one clock.
   Every position is worked out from the time alone, so it can pause, jump to a step and loop without drifting. */
(function(){
  "use strict";
  var D=document, W=window, root=D.querySelector("[data-story]"); if(!root||!root.classList.contains("is-live")) return;
  var q=function(s){ return root.querySelector(s); }, all=function(s){ return [].slice.call(root.querySelectorAll(s)); };
  var stage=q(".stage__in"), cam=q(".cam"), site=q(".fs"), quote=q(".fq"), ball=q(".ball"), ring=q(".ring"), trail=all(".tr"), items=all(".story__steps li"), lines=all(".story__line>i");
  var PI=Math.PI, clamp=function(x,a,b){ return x<a?a:x>b?b:x; };
  /* curves: out for arrivals, io for moves on screen, sp for things with weight, li for even motion */
  var E={ out:function(u){ return u>=1?1:1-Math.pow(2,-10*u); }, io:function(u){ return u<.5?8*u*u*u*u:1-Math.pow(-2*u+2,4)/2; }, sp:function(u){ return u>=1?1:1-Math.exp(-6.2*u)*Math.cos(9.4*u); }, li:function(u){ return u; }, si:function(u){ return .5-Math.cos(PI*u)/2; } };
  var START=[0,5,10,16,21], END=28.4, HOLD=[2.95,8.9,12.6,18.4,25];
  var tracks=[];
  /* add(element, what it starts as, [from, to, {values}, curve] ...) */
  function add(el,base,moves){ if(!el) return; var P={}, k; for(k in base) P[k]=[]; moves.forEach(function(m){ for(var k in m[2]) (P[k]=P[k]||[]).push([m[0],m[1],m[2][k],E[m[3]||"out"]]); }); tracks.push({el:el,b:base,p:P,last:"",o:-1,v:{}}); return tracks[tracks.length-1]; }
  function at(T,t){ var v=T.v, k; for(k in T.p){ var x=T.b[k]===undefined?(k==="s"||k==="o"?1:0):T.b[k], L=T.p[k]; for(var i=0;i<L.length;i++){ var m=L[i]; if(t<m[0]) break; x=t>=m[1]?m[2]:x+(m[2]-x)*m[3]((t-m[0])/(m[1]-m[0])); } v[k]=x; } return v; }
  var f=function(n){ return Math.abs(n)<.0005?0:+n.toFixed(3); };
  function put(T,t){
    var v=at(T,t), s="";
    if(v.x||v.y||v.z) s="translate3d("+f(v.x||0)+"em,"+f(v.y||0)+"em,"+f(v.z||0)+"em) ";
    if(v.rx) s+="rotateX("+f(v.rx)+"deg) "; if(v.ry) s+="rotateY("+f(v.ry)+"deg) "; if(v.rz) s+="rotateZ("+f(v.rz)+"deg) ";
    if(v.s!==undefined&&v.s!==1) s+="scale("+f(v.s)+")"; if(v.sx!==undefined) s+="scaleX("+f(v.sx)+")"; if(v.sy!==undefined) s+="scaleY("+f(v.sy)+")";
    if(s!==T.last){ T.last=s; T.el.style.transform=s||"none"; }
    if(v.o!==undefined){ var o=clamp(v.o,0,1); if(Math.abs(o-T.o)>.002||(o!==T.o&&(o===0||o===1))){ if((o===0)!==(T.o===0)) T.el.style.visibility=o===0?"hidden":"visible"; T.o=o; T.el.style.opacity=f(o); } }
    if(v.c!==undefined&&v.c!==T.c){ T.c=v.c; T.el.style.clipPath=v.c<=0?"none":"inset(0 "+f(v.c)+"% 0 0)"; }
    if(v.d!==undefined&&v.d!==T.d){ T.d=v.d; T.el.style.strokeDashoffset=f(v.d); }
  }

  /* ── 1. the quote ── */
  add(quote,{y:17,rx:58,ry:-4,rz:-5,s:.92,o:0},[[.15,.6,{o:1},"li"],[.1,1.7,{y:0,rx:0,ry:0,rz:0,s:1}],[4.75,6.05,{ry:180,s:1.14},"io"],[5.4,5.5,{o:0},"li"]]);
  add(q(".fq .sheet__head"),{y:1.6,o:0},[[.55,1.4,{y:0,o:1}]]); add(q(".fq__t"),{y:1.8,o:0},[[.65,1.55,{y:0,o:1}]]);
  all(".fq .lines li").forEach(function(li,i){ add(li,{y:1.9,o:0},[[.85+i*.13,1.75+i*.13,{y:0,o:1}]]); });
  add(q(".fq__total"),{y:1.9,o:0},[[1.4,2.2,{y:0,o:1}]]);
  all(".rd").forEach(function(r,i){ var n=+r.style.getPropertyValue("--d"); add(r.firstChild,{y:0},[[1.5+i*.07,2.75+i*.09,{y:-(10+n)*1.16}]]); });
  add(q(".fq__stamp"),{s:1.9,rz:8,o:0},[[3.42,3.5,{o:1},"li"],[3.42,3.62,{s:1,rz:-9}]]);
  /* ── 2. the design: the quote turns over and is the website ── */
  var body=add(site,{ry:-180,s:.8},[[4.75,6.05,{ry:0,s:1},"io"],[16.1,17.1,{x:-4.6,s:.88},"io"],[20.6,21.8,{x:-1.6,y:-.6,s:.98},"io"],[21.8,24.4,{y:-1.5},"si"],[24.4,27,{y:-.6},"si"],[27,28.1,{y:24,rx:-46,s:.86},"io"]]);
  var gone=[27.45,28,{o:0},"li"];
  add(q(".fs__plate"),{o:0},[[5.38,5.42,{o:1},"li"],gone]);
  var wire=q(".lay--wire"), code=q(".lay--code"), fin=q(".lay--final");
  add(wire,{o:0},[[5.38,5.42,{o:1},"li"],[10.1,11.3,{z:9},"io"],[13.5,13.66,{z:.05}],[14.9,15,{o:0},"li"]]);
  [".mb__nav",".mb__hero",".mb__row>div:nth-child(1)",".mb__row>div:nth-child(2)",".mb__row>div:nth-child(3)"].forEach(function(s,i){ add(wire.querySelector(s),{y:-2.6-i*.5,s:1.12,o:0},[[5.75+i*.13,6.7+i*.13,{y:0,s:1,o:1}]]); });
  var btn=wire.querySelector(".mb__btn"); btn.style.transformOrigin="0 50%"; add(btn,{s:1},[[7.92,8.75,{s:1.36},"sp"]]);
  add(q(".fp--a"),{y:1.6,z:3,s:.82,rz:5,o:0},[[6.75,6.95,{o:1},"li"],[6.75,7.6,{y:0,s:1,rz:0,z:4},"sp"],[9.75,10.05,{o:0,y:-1.2},"io"]]);
  add(q(".fp--b"),{y:1.6,z:3,s:.82,rz:5,o:0},[[8.45,8.65,{o:1},"li"],[8.45,9.3,{y:0,s:1,rz:0,z:5},"sp"],[9.85,10.15,{o:0,y:-1.2},"io"]]);
  /* ── 3. the build: three layers, pressed together by the ball ── */
  add(code,{z:36,o:0},[[10.7,11.1,{o:1},"li"],[10.7,11.9,{z:18}],[13.5,13.66,{z:9.1}],[14.15,14.31,{z:.1}],[14.9,15,{o:0},"li"]]);
  all(".lay--code pre span").forEach(function(s,i){ add(s,{c:100},[[11.35+i*.15,11.8+i*.15,{c:0},"si"]]); });
  add(q(".lay--code svg"),{o:0,y:2},[[11.6,12.4,{o:1,y:0}]]);
  add(fin,{z:46,o:0},[[12.3,12.7,{o:1},"li"],[12.3,13.4,{z:27}],[13.5,13.66,{z:18.1}],[14.15,14.31,{z:9.2}],[14.8,14.96,{z:.2}],gone]);
  all(".lay__tag").forEach(function(g,i){ var a=[10.9,11.4,12.8][i], b=[13.5,14.15,14.8][i]; add(g,{o:0,x:-1.4},[[a,a+.6,{o:1,x:0}],[b,b+.15,{o:0},"li"]]); });
  var posts=all(".post");
  function post(p,i){ var w=site.offsetWidth/em, h=site.offsetHeight/em, x=i%2?w-.2:.1, y=i<2?.1:h-.1; return add(p,{x:x,y:y,z:0,rx:90,sy:0,o:0},[[10.7,10.9,{o:.8},"li"],[10.7,11.9,{sy:.667}],[12.3,13.4,{sy:1}],[13.5,13.66,{sy:.667}],[14.15,14.31,{sy:.333}],[14.8,14.96,{sy:0}],[14.9,14.96,{o:0},"li"]]); }
  /* ── 4. the checks ── */
  add(q(".lay--beam"),{o:0,z:.5},[[16.7,16.9,{o:1},"li"],[19.35,19.6,{o:0},"li"]]);
  var beam=add(q(".lay--beam i"),{y:0},[[16.7,19.5,{y:34.4},"si"]]);
  add(q(".fc"),{x:12,z:3,ry:-52,o:0},[[16.15,16.5,{o:1},"li"],[16.15,17.3,{x:0,ry:-9,z:7}],[20.45,21.2,{x:13,ry:-60},"io"],[20.8,21.15,{o:0},"li"]]);
  var TICK=[17.2,17.7,18.2,18.7,19.2], count=q(".fc__t b"), shownCount=-1;
  all(".fc li").forEach(function(li,i){ var s=li.querySelector("svg"); add(s,{s:.6,o:.0},[[TICK[i],TICK[i]+.08,{o:1},"li"],[TICK[i],TICK[i]+.6,{s:1},"sp"]]); add(s.querySelector("path"),{d:24},[[TICK[i]+.05,TICK[i]+.4,{d:0}]]); });
  /* ── 5. the launch ── */
  add(q(".fm"),{x:15,y:5,z:3,ry:-68,rz:9,o:0},[[21.7,22,{o:1},"li"],[21.7,23.1,{x:0,y:0,z:9,ry:-12,rz:0}],[23.1,26.8,{ry:4,y:-.8},"si"],[27,28,{y:26,rz:10},"io"],[27.5,28,{o:0},"li"]]);
  var tap=q(".fm .mb__btn"), ORD=[23.05,24.05,25.05];
  add(tap,{s:1},ORD.reduce(function(a,t){ return a.concat([[t-.2,t-.04,{s:.86},"si"],[t-.04,t+.5,{s:1},"sp"]]); },[]));
  all(".ft>div").forEach(function(d,i){ var m=[[ORD[i],ORD[i]+.18,{o:1},"li"],[ORD[i],ORD[i]+.8,{x:0,y:0,s:1,z:11},"sp"]]; for(var j=i+1;j<3;j++) m.push([ORD[j],ORD[j]+.55,{y:-(j-i)*1.15,s:1-(j-i)*.055,z:11-(j-i)*2}],[ORD[j],ORD[j]+.55,{o:1-(j-i)*.28}]); m.push([26.95+i*.05,27.35+i*.05,{y:-4,o:0},"io"]); add(d,{x:-2.5,y:1.4,z:8,s:.84,o:0},m); });
  add(q(".sun"),{y:30,s:.42,o:0},[[21.25,21.4,{o:1},"li"],[21.25,23.4,{y:0,s:1}],[26.7,28,{y:-1,s:.06},"io"],[27.93,28,{o:0},"li"]]);
  add(q(".floor"),{o:0,s:.7},[[.4,1.6,{o:.9,s:1}],[10,11.2,{o:.55,s:1.12},"io"],[15,16,{o:.9,s:1},"io"],[21.5,23,{o:.24},"li"],[27,28,{o:0,s:.8},"io"]]);
  add(q(".sky-stars"),{o:0},[[0,1.6,{o:.8},"li"],[15,21,{o:0},"li"]]);
  add(q(".sky-dusk"),{o:0},[[10,20.8,{o:1},"si"],[23.3,23.5,{o:0},"li"]]);
  /* the camera never quite stops */
  var phone=matchMedia("(max-width:640px)"), lens=add(cam,{rx:11,ry:-19,rz:0,s:1,y:0},[]), LP=lens.p;
  function shoot(){ var S=phone.matches?.5:.6, m=[[0,4.8,{rx:4,ry:-6},"si"],[4.75,6.05,{ry:9,rx:5},"io"],[6.05,10,{ry:-5,rx:3},"si"],[10,11.3,{rx:56,ry:0,rz:-40,s:S,y:phone.matches?6.4:6.8},"io"],[11.3,14.9,{rz:-31},"si"],[14.95,16.15,{rx:4,rz:0,ry:-10,s:1,y:0},"io"],[16.15,20.6,{ry:4},"si"],[20.6,22.2,{ry:10,rx:2},"io"],[22.2,26.95,{ry:-7,rx:4},"si"]];
    for(var k in LP) LP[k]=[]; m.forEach(function(x){ for(var k in x[2]) (LP[k]=LP[k]||[]).push([x[0],x[1],x[2][k],E[x[3]]]); }); }

  /* ── the ball: real arcs, one gravity for all of them ── */
  var em=16, hops=[], hits=[], G=14.5, C={x:25,y:17.6,ox:25,oy:14.2}, sh=35.5;
  function where(el){ var x=0,y=0,e=el; while(e&&e!==stage){ x+=e.offsetLeft; y+=e.offsetTop; e=e.offsetParent; } return {x:x/em,y:y/em,w:el.offsetWidth/em,h:el.offsetHeight/em}; }
  function lift(z,t){ var v=at(lens,t), a=v.rx*PI/180, k=95/(95-z*Math.cos(a)*v.s); return {x:C.ox+(C.x-C.ox)*k, y:C.oy+(C.y+v.y-z*Math.sin(a)*v.s-C.oy)*k}; }
  function measure(){
    /* the list keeps the height of its longest step, so nothing beside it moves when the step changes */
    var ol=items[0].parentNode; ol.style.minHeight=""; if(!matchMedia("(max-width:960px)").matches){ var tall=0, rest=0; items.forEach(function(li){ var d=li.querySelector("div"); rest+=li.offsetHeight-d.offsetHeight; tall=Math.max(tall,d.firstChild.scrollHeight); }); ol.style.minHeight=Math.ceil(rest+tall)+2+"px"; }
    em=parseFloat(getComputedStyle(stage).fontSize)||16; posts.forEach(function(p,i){ if(!p.__t) p.__t=post(p,i); p.__t.b.x=i%2?site.offsetWidth/em-.2:.1; p.__t.b.y=i<2?.1:site.offsetHeight/em-.1; });
    var s=where(site), u=where(quote), st=where(q(".fq__stamp")), b=where(btn), sw=stage.offsetWidth/em; sh=stage.offsetHeight/em; b.w*=1.18;
    C.x=s.x+s.w/2; C.y=s.y+s.h/2; C.ox=sw/2; C.oy=sh*.4; beam.p.y[0][2]=s.h-2.5+6.8; body.p.x[0][2]=phone.matches?-.6:-4.6; shoot();
    var r=1, top=u.y-r, sTop=s.y-r, L=function(z,t){ var p=lift(z,t); return [p.x,p.y-r*.7]; }, a=L(27,13.5), b1=L(18.1,14.15), c=L(9.2,14.8), k9=.88, lx=C.x-(phone.matches?.6:4.6)-s.w/2*k9-.2, ly=C.y-s.h/2*k9;
    /* [time, x, y, how hard it lands] */
    hops=[[1.05,u.x+u.w*.2,-9,0],[1.72,u.x+u.w*.2,top,.5],[2.3,u.x+u.w*.44,top,.42],[2.78,u.x+u.w*.62,top,.3],[3.44,st.x+st.w*.5,st.y+st.h*.5,1],[4.05,u.x+u.w*.9,top,.35],[4.45,u.x+u.w*.955,top,.2],
      [6,s.x+s.w*.72,sTop,.5],[6.5,s.x+s.w*.84,sTop,.3],[7.2,s.x+s.w*.84,sTop,0],[7.92,b.x+b.w*.8,b.y+b.h*.35,.7],[8.5,s.x+s.w*.62,sTop,.4],[8.95,s.x+s.w*.76,sTop,.25],[9.25,s.x+s.w*.82,sTop,.1],[10,s.x+s.w*.82,sTop,.2],
      [10.75,s.x+s.w*.7,-7,0],[12.75,a[0],-16,0],[13.5,a[0],a[1],1],[14.15,b1[0],b1[1],1],[14.8,c[0],c[1],1.1],[15.95,s.x+s.w*.34,sTop,.45],[16.7,lx,ly+2.5*k9,.2],[19.5,lx,C.y+s.h/2*k9,.3],[21.3,C.x,sh+7,0],[27.97,C.x,14.1,0],[28.4,u.x+u.w*.2,-13,0]];
    hits=hops.filter(function(h){ return h[3]>0; }); measureSky(); open=-1;
  }
  function ballAt(t){
    var i=0; while(i<hops.length-2&&t>hops[i+1][0]) i++;
    var a=hops[i], b=hops[i+1], T=b[0]-a[0], u=clamp((t-a[0])/T,0,1), x,y;
    if(a[0]===16.7&&b[0]===19.5){ return {x:a[1],y:a[2]+(b[2]-a[2])*E.si(u)}; }
    if(a[2]>sh+5) return {x:b[1],y:b[2]};
    if(a[2]<-4&&b[2]<-4){ return {x:b[1],y:-20}; }
    x=a[1]+(b[1]-a[1])*u;
    if(a[2]<-4||b[2]<-4){ y=a[2]<-4?a[2]+(b[2]-a[2])*u*u:a[2]+(b[2]-a[2])*(1-(1-u)*(1-u)); }
    else { var h=Math.min(G*T*T,b[2]>40?9:12.5); if(Math.abs(b[1]-a[1])<.01&&Math.abs(b[2]-a[2])<.01&&T<.8&&!b[3]) h=0; y=a[2]+(b[2]-a[2])*u-4*h*u*(1-u); }
    return {x:x,y:y};
  }
  var bs=ball.style, rs=ring.style, bOn=null, rOn=null;
  function drawBall(t){
    var on=t>1.05&&t<21.3||t>27.97, p, k, o; 
    p=ballAt(t); o=on?clamp((p.y+10)/3,0,1):0; if(o!==bOn){ bOn=o; bs.opacity=f(o); } var p2=ballAt(t+.012), dx=(p2.x-p.x)/.012, dy=(p2.y-p.y)/.012, v=Math.sqrt(dx*dx+dy*dy), st=clamp(v/170,0,.3), ang=v>4?Math.atan2(dy,dx):0, sq=0, iso=t>13.3&&t<15.1;
    for(var i=0;i<hits.length;i++){ var d=t-hits[i][0]; if(d>-.035&&d<.13){ k=d<0?1+d/.035:1-d/.13; sq=Math.max(sq,k*Math.min(1,hits[i][3])*.42); } }
    bs.transform="translate3d("+f(p.x)+"em,"+f(p.y+sq*.8)+"em,0) "+(sq>.01?"scale("+f(1+sq*.7)+","+f(1-sq)+")":st>.02?"rotate("+f(ang)+"rad) scale("+f(1+st)+","+f(1-st*.6)+") rotate("+f(-ang)+"rad)":"");
    trail.forEach(function(e,i){ var o=bOn===1&&v>26?.26*(1-i/5.5)*clamp((v-26)/40,0,1):0, g; if(o>0){ g=ballAt(t-.017*(i+1)); e.style.transform="translate3d("+f(g.x)+"em,"+f(g.y)+"em,0) scale("+f(.9-i*.13)+")"; } if(o!==e.__o){ e.__o=o; e.style.opacity=f(o); } });
    /* the ring left by a heavy landing */
    var r=null; for(i=0;i<hits.length;i++){ d=t-hits[i][0]; if(d>=0&&d<.62&&hits[i][3]>=.7) r=[hits[i],d/.62]; }
    if(r){ k=E.out(r[1]); rs.transform="translate3d("+f(r[0][1])+"em,"+f(r[0][2]+(iso?.8:0))+"em,0) scale("+f(.25+k*(iso?2.6:1.5))+","+f((.25+k*(iso?2.6:1.5))*(iso?.55:1))+")"; rs.opacity=f(.85*(1-r[1])); rOn=true; } else if(rOn!==false){ rs.opacity=0; rOn=false; }
  }
  /* morning spreads out from the rising sun, and at the end closes back into it */
  var dawn=q(".sky-dawn"), sunAt=[0,0,1,0], open=-1;
  function measureSky(){ var r=root.getBoundingClientRect(), g=stage.getBoundingClientRect(), c=items[0].parentNode.getBoundingClientRect(), x=g.left-r.left+C.x*em, y=g.top-r.top+15*em, far=Math.hypot(Math.max(x,r.width-x),Math.max(y,r.height-y))+20, mid=Math.hypot(x-(c.left-r.left+c.width*.42),y-(c.top-r.top+c.height*.4)); sunAt=[x,y,far,Math.min(mid,far*.8)/far]; }
  function sky(t){
    var o=t<21.7?0:t<23.3?E.io((t-21.7)/1.6):t<26.7?1:t<28?1-E.io((t-26.7)/1.3):0;
    if(o!==open){ open=o; dawn.style.visibility=o>0?"visible":"hidden"; dawn.style.clipPath=o>=1?"none":"circle("+f(o*sunAt[2])+"px at "+f(sunAt[0])+"px "+f(sunAt[1])+"px)"; }
    root.classList.toggle("is-dawn",o>sunAt[3]);
  }
  /* a landing pushes whatever it lands on */
  function shove(t){ var y=0; for(var i=0;i<hits.length;i++){ var d=t-hits[i][0]; if(d>0&&d<.9) y+=hits[i][3]*.62*Math.exp(-7*d)*Math.sin(19*d); } return y; }

  var px=0,py=0,tx=0,ty=0;
  function draw(t){
    for(var i=0;i<tracks.length;i++){ if(tracks[i]!==lens) put(tracks[i],t); }
    var v=at(lens,t), calm=v.rx>30?.35:1;
    cam.style.transform="translate3d(0,"+f(v.y+shove(t))+"em,0) scale("+f(v.s)+") rotateX("+f(v.rx+py*calm)+"deg) rotateY("+f(v.ry+px*calm)+"deg) rotateZ("+f(v.rz)+"deg)";
    drawBall(t);
    var n=0; TICK.forEach(function(x){ if(t>x+.1) n++; }); if(n!==shownCount){ shownCount=n; count.textContent=n; }
    var s=0; for(i=0;i<5;i++) if(t>=START[i]) s=i; if(s!==step){ step=s; items.forEach(function(li,i){ li.classList.toggle("on",i===s); li.classList.toggle("past",i<s); var b=li.querySelector("button"); if(i===s) b.setAttribute("aria-current","step"); else b.removeAttribute("aria-current"); }); }
    lines.forEach(function(l,i){ l.style.transform="scaleX("+f(clamp((t-START[i])/((START[i+1]||END-.4)-START[i]),0,1))+")"; });
    sky(t);
  }
  /* ── playing, pausing, jumping ── */
  var t=0, step=-1, last=0, raf=0, seen=false, paused=false, jump=null;
  function loop(now){
    raf=0; var dt=Math.min((now-last)/1000,.05); last=now;
    if(jump){ jump.u+=dt/.62; t=jump.a+(jump.b-jump.a)*E.si(Math.min(1,jump.u)); if(jump.u>=1) jump=null; }
    else if(!paused){ t+=dt; if(t>=END) t-=END; }
    px+=(tx-px)*Math.min(1,dt*5); py+=(ty-py)*Math.min(1,dt*5);
    draw(t); if(!paused||jump||Math.abs(tx-px)+Math.abs(ty-py)>.02) go();
  }
  function go(){ if(!raf&&seen&&!D.hidden){ raf=requestAnimationFrame(loop); } }
  function wake(){ last=performance.now(); go(); }
  items.forEach(function(li,i){
    var h=li.querySelector("h3"), b=D.createElement("button"); b.type="button"; while(h.firstChild) b.appendChild(h.firstChild); h.appendChild(b);
    var to=function(){ if(step===i&&!paused) return; var T=paused?HOLD[i]:START[i]+.02;
      if(T>t&&T-t<6.5){ jump={a:t,b:T,u:0}; wake(); return; }
      stage.classList.add("is-cut"); setTimeout(function(){ t=T; jump=null; draw(t); stage.classList.remove("is-cut"); wake(); },200); };
    b.addEventListener("click",to); li.querySelector(".story__line").addEventListener("click",to);
  });
  var pb=D.createElement("button"); pb.type="button"; pb.className="story__pause"; pb.setAttribute("aria-label","Pause the animation"); pb.setAttribute("aria-pressed","false");
  pb.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path class="pa" d="M7 5h3.6v14H7zM13.400 5H17v14h-3.600z"/><path class="pl" d="M8 5l11 7-11 7z"/></svg>';
  q(".story__foot").insertBefore(pb,q(".story__foot").firstChild);
  pb.addEventListener("click",function(){ paused=!paused; pb.setAttribute("aria-pressed",paused); pb.setAttribute("aria-label",paused?"Play the animation":"Pause the animation"); wake(); });
  if(matchMedia("(hover:hover) and (pointer:fine)").matches){ root.addEventListener("pointermove",function(e){ var r=root.getBoundingClientRect(); tx=((e.clientX-r.left)/r.width-.5)*9; ty=-((e.clientY-r.top)/r.height-.5)*6; go(); },{passive:true}); root.addEventListener("pointerleave",function(){ tx=ty=0; go(); }); }
  var size=function(){ measure(); draw(t); }; measure(); draw(0);
  if(D.fonts&&D.fonts.ready) D.fonts.ready.then(size);
  var rz=0; W.addEventListener("resize",function(){ clearTimeout(rz); rz=setTimeout(size,120); },{passive:true});
  new IntersectionObserver(function(e){ seen=e[0].isIntersecting; if(seen) wake(); },{threshold:.32}).observe(q(".stage"));
  D.addEventListener("visibilitychange",wake);
  /* for tests: show one moment and stop */
  root.__film={at:function(x){ paused=true; jump=null; cancelAnimationFrame(raf); raf=0; t=x; draw(t); },now:function(){ return t; },length:END,paused:function(){ return paused; }};
})();
