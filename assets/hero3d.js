/* The Next Imaginations logo as a real object, drawn with plain WebGL. No library.
   The orange dot is the light source. It turns with the pointer and with the scroll,
   stops when it is off screen, and shows one still picture when motion is switched off. */
(function(){
  "use strict";
  var cv=document.querySelector("[data-hero3d]"); if(!cv) return;
  var gl=cv.getContext("webgl",{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:"low-power"});
  if(!gl) return;
  var still=matchMedia("(prefers-reduced-motion: reduce)").matches, hero=cv.closest(".hero")||cv.parentNode;

  /* ── shape: the outline of the mark, then a rounded edge, then the depth ── */
  var N=20, out=[[0,0]], i, j;
  function arc(cx,cy,a,b){ for(var k=0;k<=N;k++){ var t=a+(b-a)*k/N; out.push([cx+42*Math.cos(t),cy+58*Math.sin(t)]); } }
  arc(26,58,-Math.PI/2,0); out.push([68,40],[94,40],[94,96]); arc(68,38,Math.PI/2,Math.PI); out.push([26,96],[0,96]);
  var FACE=[46,47,0,0,1,2,0,2,3,0,3,4,0,4,5,0,5,6,0,6,7,0,7,8,0,8,9,0,9,10,0,10,11,0,11,12,0,12,13,0,13,14,0,14,15,0,15,16,0,16,17,0,17,18,0,18,19,0,19,20,0,20,21,21,22,23,21,23,24,21,24,25,21,25,26,21,26,27,21,27,28,21,28,29,21,29,30,21,30,31,21,31,32,21,32,33,21,33,34,21,34,35,21,35,36,21,36,37,21,37,38,21,38,39,21,39,40,21,40,41,21,41,42,21,42,43,21,43,44,21,44,45,45,46,0,45,0,21], n=out.length, D=15, B=2.4, S=5, pos=[], nor=[], idx=[];
  var S3=function(p,z){ return [(p[0]-47)/48,(48-p[1])/48,z/48]; };
  var en=[], di=[]; for(i=0;i<n;i++){ var a=out[i], b=out[(i+1)%n], dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy); en.push([dy/l,-dx/l]); di.push([dx/l,dy/l]); }
  /* corner offsets for the rounded edge, and normals that stay sharp at real corners */
  var off=[], smooth=[];
  for(i=0;i<n;i++){ var p=en[(i+n-1)%n], q=en[i], c=p[0]*q[0]+p[1]*q[1], mx=p[0]+q[0], my=p[1]+q[1], k=1/(1+c);
    if(c<-.5){ var e0=di[(i+n-1)%n], e1=di[i], ex=e1[0]-e0[0], ey=e1[1]-e0[1], el=Math.hypot(ex,ey); off.push([ex/el,ey/el]); } else off.push([mx*k,my*k]); var ml=Math.hypot(mx,my); smooth.push(c>.9?[mx/ml,my/ml]:null); }
  function push(pt,z,nx,ny,nz){ var s=S3(pt,z); pos.push(s[0],s[1],s[2]); nor.push(nx,-ny,nz); return pos.length/3-1; }
  function ins(i,d){ return [out[i][0]-off[i][0]*d,out[i][1]-off[i][1]*d]; }
  [1,-1].forEach(function(f){ var base=pos.length/3; for(i=0;i<n;i++) push(ins(i,B),f*D,0,0,f); for(i=0;i<FACE.length;i+=3) f>0?idx.push(base+FACE[i],base+FACE[i+1],base+FACE[i+2]):idx.push(base+FACE[i],base+FACE[i+2],base+FACE[i+1]); });
  for(i=0;i<n;i++){ var i2=(i+1)%n, na=smooth[i]||en[i], nb=smooth[i2]||en[i], prev=null, prof=[];
    for(j=0;j<=S;j++){ var t=j/S*Math.PI/2; prof.push([B*(1-Math.sin(t)),D-B*(1-Math.cos(t)),Math.sin(t),Math.cos(t)]); }
    for(j=S;j>=0;j--){ var u=j/S*Math.PI/2; prof.push([B*(1-Math.sin(u)),-(D-B*(1-Math.cos(u))),Math.sin(u),-Math.cos(u)]); }
    prof.forEach(function(r){ var A=push(ins(i,r[0]),r[1],na[0]*r[2],na[1]*r[2],r[3]), C=push(ins(i2,r[0]),r[1],nb[0]*r[2],nb[1]*r[2],r[3]);
      if(prev) idx.push(prev[0],A,C,prev[0],C,prev[1]); prev=[A,C]; }); }
  var bodyN=idx.length;
  /* the dot, as a ball */
  var R=13.6/48, U=36, V=22, b0=pos.length/3;
  for(j=0;j<=V;j++) for(i=0;i<=U;i++){ var th=j/V*Math.PI, ph=i/U*2*Math.PI, x=Math.sin(th)*Math.cos(ph), y=Math.cos(th), z=Math.sin(th)*Math.sin(ph); pos.push(x*R,y*R,z*R); nor.push(x,y,z); }
  for(j=0;j<V;j++) for(i=0;i<U;i++){ var o=b0+j*(U+1)+i; idx.push(o,o+1,o+U+1,o+1,o+U+2,o+U+1); }
  var ballN=idx.length-bodyN;

  /* ── light ── */
  var VS="attribute vec3 p,n;uniform mat4 M,P;uniform vec3 T;varying vec3 w,m;void main(){vec4 q=M*vec4(p,1.);q.xyz+=T;w=q.xyz;m=mat3(M[0].xyz,M[1].xyz,M[2].xyz)*n;gl_Position=P*q;}";
  var FS="precision highp float;varying vec3 w,m;uniform vec3 L;uniform float ball,t,dawn;"+
  "vec3 sky(vec3 r){float y=r.y;vec3 c=mix(vec3(.055,.018,.07),vec3(.17,.06,.2),smoothstep(-1.,.9,y));"+
  "float h=exp(-pow((y+.06)*4.2,2.));c+=vec3(.86,.2,.2)*h*(.34+.5*dawn)*(.55+.45*sin(r.x*1.7+.8));"+
  "c+=vec3(.95,.72,.9)*smoothstep(.62,.99,dot(r,normalize(vec3(-.62,.66,.5))))*.62;"+
  "c+=vec3(.55,.3,.62)*smoothstep(.8,1.,dot(r,normalize(vec3(.9,.15,.35))))*.5;return c;}"+
  "void main(){vec3 N=normalize(m),V=normalize(vec3(0.,0.,4.6)-w);vec3 c;float a=1.;"+
  "if(ball>.5){float f=max(dot(N,V),0.);c=mix(vec3(1.05,.2,.12),vec3(1.32,.5,.3),pow(f,.7));c+=vec3(.6,.5,.4)*pow(max(dot(N,normalize(vec3(-.45,.7,.75))),0.),14.);}"+
  "else{if(!gl_FrontFacing)N=-N;vec3 R=reflect(-V,N);float fr=pow(1.-max(dot(N,V),0.),3.);"+
  "c=vec3(.095,.03,.11)+sky(R)*(.3+1.15*fr);vec3 l=L-w;float d=length(l);l/=d;float at=1./(1.+2.6*d*d);"+
  "c+=vec3(1.,.3,.15)*(max(dot(N,l),0.)*1.55+pow(max(dot(R,l),0.),26.)*3.4)*at*(1.+.5*dawn);"+
  "c+=vec3(.3,.13,.33)*max(dot(N,normalize(vec3(-.5,.75,.55))),0.)*.34;}"+
  "c=c/(1.+c*.22);gl_FragColor=vec4(c,a);}";
  /* the glow around the dot, and sparks rising past it */
  var GV="attribute vec2 p;uniform mat4 P;uniform vec3 C;uniform float s;varying vec2 q;void main(){q=p;vec4 c=P*vec4(C+vec3(p*s,0.),1.);gl_Position=c;}";
  var GF="precision mediump float;varying vec2 q;uniform float k;void main(){float d=length(q);float a=pow(max(1.-d,0.),2.6)*k;gl_FragColor=vec4(vec3(1.,.36,.2)*a,0.);}";
  var PV="attribute vec4 s;uniform mat4 P;uniform float t,dpr;varying float a;void main(){float y=fract(s.y+t*s.w);vec3 q=vec3((s.x-.5)*5.2+sin(t*.6+s.x*40.)*.07,(y-.5)*4.2,(s.z-.5)*2.4-.4);a=sin(y*3.14159)*(.35+.65*s.z);gl_Position=P*vec4(q.x,q.y,q.z-4.6,1.);gl_PointSize=(1.4+s.z*2.6)*dpr;}";
  var PF="precision mediump float;varying float a;void main(){float d=length(gl_PointCoord-.5);float k=smoothstep(.5,.05,d)*a*.75;gl_FragColor=vec4(vec3(1.,.5,.34)*k,0.);}";
  function prog(v,f){ var g=gl.createProgram(); [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]].forEach(function(s){ var h=gl.createShader(s[0]); gl.shaderSource(h,s[1]); gl.compileShader(h); gl.attachShader(g,h); });
    gl.linkProgram(g); if(!gl.getProgramParameter(g,gl.LINK_STATUS)) return null; var u={}, c=gl.getProgramParameter(g,gl.ACTIVE_UNIFORMS); for(var i=0;i<c;i++){ var nm=gl.getActiveUniform(g,i).name; u[nm]=gl.getUniformLocation(g,nm); } return {g:g,u:u}; }
  var A=prog(VS,FS), G=prog(GV,GF), K=prog(PV,PF); if(!A||!G||!K) return;
  function buf(type,data){ var b=gl.createBuffer(); gl.bindBuffer(type,b); gl.bufferData(type,data,gl.STATIC_DRAW); return b; }
  var bp=buf(gl.ARRAY_BUFFER,new Float32Array(pos)), bn=buf(gl.ARRAY_BUFFER,new Float32Array(nor)), bi=buf(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx)), bq=buf(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]));
  var SP=46, sp=[], seed=7, rnd=function(){ seed=(seed*16807)%2147483647; return seed/2147483647; }; for(i=0;i<SP;i++) sp.push(rnd(),rnd(),rnd(),.012+rnd()*.03);
  var bs=buf(gl.ARRAY_BUFFER,new Float32Array(sp));
  function attr(p,name,b,size){ var a=gl.getAttribLocation(p.g,name); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a,size,gl.FLOAT,false,0,0); }

  var Wd=0,Hd=0,dpr=1,cap=2,Pm=new Float32Array(16);
  function size(){ var r=cv.getBoundingClientRect(); dpr=Math.min(window.devicePixelRatio||1,cap); var w=Math.round(r.width*dpr),h=Math.round(r.height*dpr); if(!w||!h) return false;
    if(w!==Wd||h!==Hd){ cv.width=Wd=w; cv.height=Hd=h; gl.viewport(0,0,w,h); var f=1/Math.tan(.29), as=w/h; Pm.fill(0); Pm[0]=f/as; Pm[5]=f; Pm[10]=-1.0202; Pm[11]=-1; Pm[14]=-.202; if(as<.98){ Pm[0]*=as/.98; Pm[5]*=as/.98; Pm[0]=Pm[5]/as; } } return true; }
  function rot(rx,ry,rz){ var a=Math.cos(rx),b=Math.sin(rx),c=Math.cos(ry),d=Math.sin(ry),e=Math.cos(rz),f=Math.sin(rz);
    return [c*e,a*f+b*d*e,b*f-a*d*e,0,-c*f,a*e-b*d*f,b*e+a*d*f,0,d,-b*c,a*c,0,0,0,0,1]; }

  var T1=0,stepped=0,tx=0,ty=0,x0=0,y0=0,sc=0,t0=performance.now(),shown=0,raf=0,on=true,slow=0,last=0,intro=still?1:0;
  if(matchMedia("(hover: hover) and (pointer: fine)").matches) hero.addEventListener("pointermove",function(e){ tx=e.clientX/innerWidth*2-1; ty=e.clientY/innerHeight*2-1; },{passive:true});
  /* the ball: real gravity, a springy landing on the stem of the i, and a hop when touched.
     Small fixed steps keep it smooth whatever the frame rate. All units are half-heights of the logo. */
  var BR=13.6/48, STEM=(48-40)/48, GR=3.9, V0=2.02, KS=250, bh=.5, bv=0, bx=0, bxv=0, wob=0, wv=0, hit=0, left0=0, sx=0, sy=0, px=9, py=9, paused=false;
  function ball(dt){
    left0=Math.min(left0+dt,.08);
    while(left0>=1/480){ var d=1/480; left0-=d;
      var down=bh<0; bv+=(-GR+(down?-KS*bh-1.2*bv:0))*d; bh+=bv*d;
      if(down&&bh>=0){ bv=V0+hit; hit=0; wv+=3.4; }              /* leaves the stem with the same energy every time */
      bxv+=(-34*bx-3.1*bxv)*d; bx+=bxv*d; wv+=(-190*wob-9*wv)*d; wob+=wv*d; }
  }
  function kick(big){ var dx=bx+(sx-px), n=performance.now(); if(n-kick.t<(big?90:420)) return; kick.t=n; if(bh>0) bv=Math.max(bv,V0*(big?1.28:.95)); else hit=V0*(big?.3:.16); bxv+=clampN((sx-px)*(big?7:9),2.6); wv+=5; }
  kick.t=0; function clampN(v,m){ return v<-m?-m:v>m?m:v; }
  function aim(e){ var r=cv.getBoundingClientRect(); px=(e.clientX-r.left)/r.width*2-1; py=1-(e.clientY-r.top)/r.height*2; var ax=(px-sx)*r.width/r.height; return Math.hypot(ax,py-sy); }
  if(!still){
    hero.addEventListener("pointermove",function(e){ if(e.pointerType==="mouse"&&aim(e)<.25) kick(false); },{passive:true});
    hero.addEventListener("pointerdown",function(e){ if(aim(e)<.42) kick(true); },{passive:true});
  }
  var pb=hero.querySelector("[data-pause3d]");
  if(pb&&!still) pb.addEventListener("click",function(){ paused=!paused; pb.setAttribute("aria-pressed",String(paused)); if(!paused){ last=performance.now(); next(); } });

  function draw(now){
    raf=0; if(!size()) return next();
    var dt=Math.min((now-last)/1000||.016,.05); last=now; if(!still) T1+=dt; var t=still?2.2:T1; if(!still) ball(dt);
    /* a machine that cannot keep up gets a softer picture so the bounce stays smooth. Only a very slow one gets a still */
if(!still&&shown>24){ slow=slow*.95+dt*.05; if(slow>.0215&&shown-stepped>70){ if(cap>.8){ cap=Math.max(.75,Math.min(cap,dpr)*.78); stepped=shown; } else if(slow>.06){ still=true; cv.setAttribute("data-still",""); } } }
    intro+=(1-intro)*Math.min(1,dt*2.6); x0+=(tx-x0)*Math.min(1,dt*4); y0+=(ty-y0)*Math.min(1,dt*4);
    var top=Math.max(0,-hero.getBoundingClientRect().top/Math.max(1,hero.offsetHeight)); sc+=(top-sc)*(still?1:Math.min(1,dt*9));
    var sway=still?0:Math.sin(t*.55), M=rot(.16+y0*.2+sc*.5,-.5+(1-intro)*-1.5+x0*.4+sway*.09+sc*1.5,-.03), sz=.84+.16*intro;
    for(var i=0;i<12;i++) M[i]*=sz;
    var drop=sc*sc*3.4, calmDown=Math.max(0,1-sc*3.2), h=still?.26:bh<0?bh:bh*calmDown,
        press=still?0:clampN(-Math.min(bh,0)/(BR*1.5)+wob*.05,.3), fly=still||bh<0?0:Math.min(Math.abs(bv)/V0,1.4)*.055*calmDown,
        yy=1-press+fly, xx=1+press*.55-fly*.5, ox=(81-47)/48+(still?0:bx), oy=STEM+BR*yy+Math.max(h,0);
    var T=[0,-.04+(still?0:Math.sin(t*.7)*.03),0], C=[M[0]*ox+M[4]*oy, M[1]*ox+M[5]*oy+(1-intro)*1.1, M[2]*ox+M[6]*oy];
    C[1]+=T[1]-drop; C[2]+=drop*.35;
    var dawn=Math.min(1,sc*1.6);
    gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    var cam=[T[0],T[1],T[2]-0], view=function(v){ return [v[0],v[1],v[2]-4.6]; };
    gl.useProgram(A.g); attr(A,"p",bp,3); attr(A,"n",bn,3); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,bi);
    /* the camera sits at z = 4.6, so the projection takes the shift */
    var Pv=new Float32Array(Pm); Pv[14]+=Pm[10]*-4.6; Pv[15]+=4.6;
    gl.uniformMatrix4fv(A.u.P,false,Pv); gl.uniform1f(A.u.dawn,dawn); gl.uniform3fv(A.u.L,C); if(A.u.t) gl.uniform1f(A.u.t,t);
    gl.uniformMatrix4fv(A.u.M,false,M); gl.uniform3fv(A.u.T,cam); gl.uniform1f(A.u.ball,0); gl.drawElements(gl.TRIANGLES,bodyN,gl.UNSIGNED_SHORT,0);
    var I=[M[0]/sz*xx,M[1]/sz*xx,M[2]/sz*xx,0,M[4]/sz*yy,M[5]/sz*yy,M[6]/sz*yy,0,M[8]/sz*xx,M[9]/sz*xx,M[10]/sz*xx,0,0,0,0,1]; sx=Pm[0]*C[0]/(4.6-C[2]); sy=Pm[5]*C[1]/(4.6-C[2]); gl.uniformMatrix4fv(A.u.M,false,I); gl.uniform3fv(A.u.T,C); gl.uniform1f(A.u.ball,1); gl.drawElements(gl.TRIANGLES,ballN,gl.UNSIGNED_SHORT,bodyN*2);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.depthMask(false);
    gl.disable(gl.DEPTH_TEST); gl.useProgram(G.g); attr(G,"p",bq,2); gl.uniformMatrix4fv(G.u.P,false,Pv); gl.uniform3fv(G.u.C,C); gl.uniform1f(G.u.s,1.25+(still?0:Math.sin(t*1.7)*.05)); gl.uniform1f(G.u.k,.46*intro); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); gl.enable(gl.DEPTH_TEST);
    if(!still){ gl.useProgram(K.g); attr(K,"s",bs,4); gl.uniformMatrix4fv(K.u.P,false,Pm); gl.uniform1f(K.u.t,t); gl.uniform1f(K.u.dpr,dpr); gl.drawArrays(gl.POINTS,0,SP); }
    gl.depthMask(true);
    if(++shown===1) hero.classList.add("has-3d");
    if((still&&shown>1)||paused) return; next();
  }
  function next(){ if(on&&!raf&&!document.hidden) raf=requestAnimationFrame(draw); }
  if("IntersectionObserver" in window) new IntersectionObserver(function(e){ on=e[0].isIntersecting; next(); }).observe(cv);
  document.addEventListener("visibilitychange",next); addEventListener("resize",function(){ if(still) shown=0; next(); },{passive:true});
  cv.addEventListener("webglcontextlost",function(e){ e.preventDefault(); on=false; hero.classList.remove("has-3d"); });
  next();
})();
