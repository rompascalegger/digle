/* Digle – Zeichnen mit WebGL 2: eine Lampe mit Schatten, Umgebungsverdeckung aus dem
   Zellraster, Gips aus Rauschen, Schaden auf den Funden, Tiefenunschärfe. Masse in mm. */
(function (D) {
  'use strict';
  const { nx, ny, nz } = D.BLOCK;

  // ---------- Matrizen (spaltenweise) ----------
  const M = {
    eins: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    mal(a, b) {
      const r = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let z = 0; z < 4; z++) r[c * 4 + z] = a[z] * b[c * 4] + a[4 + z] * b[c * 4 + 1] + a[8 + z] * b[c * 4 + 2] + a[12 + z] * b[c * 4 + 3];
      return r;
    },
    sicht(fov, seite, nah, weit) {
      const f = 1 / Math.tan(fov / 2);
      return new Float32Array([f / seite, 0, 0, 0, 0, f, 0, 0, 0, 0, (weit + nah) / (nah - weit), -1, 0, 0, 2 * weit * nah / (nah - weit), 0]);
    },
    blick(o, z, hoch) {
      const f = V.norm(V.minus(z, o)), s = V.norm(V.kreuz(f, hoch || [0, 1, 0])), u = V.kreuz(s, f);
      return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -V.punkt(s, o), -V.punkt(u, o), V.punkt(f, o), 1]);
    },
    // Lage aus drei Achsen und Ort
    lage(x, y, z, o, s) { const k = s || 1; return new Float32Array([x[0] * k, x[1] * k, x[2] * k, 0, y[0] * k, y[1] * k, y[2] * k, 0, z[0] * k, z[1] * k, z[2] * k, 0, o[0], o[1], o[2], 1]); },
    aus3(R, o, s) { return M.lage([R[0], R[1], R[2]], [R[3], R[4], R[5]], [R[6], R[7], R[8]], o, s); }
  };
  const V = {
    plus: (a, b, k) => { const t = k === undefined ? 1 : k; return [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t]; },
    minus: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mal: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    punkt: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    kreuz: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    lang: (a) => Math.hypot(a[0], a[1], a[2]),
    norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    misch: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
    // Vektor v um Achse a drehen
    dreh(v, a, w) { const c = Math.cos(w), s = Math.sin(w), k = V.punkt(a, v) * (1 - c), q = V.kreuz(a, v); return [v[0] * c + q[0] * s + a[0] * k, v[1] * c + q[1] * s + a[1] * k, v[2] * c + q[2] * s + a[2] * k]; }
  };

  // ---------- Shader ----------
  const KOPF = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DShadow;\n';

  const ECKEN = `
  uniform mat4 uSicht, uModell;
  #ifdef BLOCK
  layout(location=0) in vec3 aOrt; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aArt;
  #else
  layout(location=0) in vec3 aOrt; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aFar;
  #endif
  #ifdef SPLITTER
  layout(location=3) in vec4 iOrt; layout(location=4) in vec4 iDreh;
  vec3 qd(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
  #endif
  #ifndef SCHATTEN
  out vec3 vP, vN, vL; out vec4 vF;
  #endif
  void main(){
    vec3 p = aOrt, n = aNor;
  #ifdef SPLITTER
    p = qd(iDreh, p*iOrt.w) + iOrt.xyz; n = qd(iDreh, n);
  #elif !defined(BLOCK)
    p = (uModell*vec4(p,1.)).xyz; n = mat3(uModell)*n;
  #endif
    gl_Position = uSicht*vec4(p,1.);
  #ifndef SCHATTEN
    vP = p; vN = n; vL = aOrt;
    #ifdef BLOCK
    vF = aArt;
    #else
    vF = aFar;
    #endif
  #endif
  }`;

  const LICHT = `
  uniform vec3 uAuge, uLampe, uLampeZiel, uLampeFarbe, uBlick;
  uniform mat4 uSchattenMat; uniform sampler2DShadow uSchatten;
  uniform sampler3D uVolumen, uRausch;
  uniform float uVolDa, uFokus, uBlende, uZeit, uFenster;
  uniform vec4 uWelle; uniform vec3 uWelleArt;
  out vec4 aus;
  const vec3 VOL = vec3(120.,40.,90.);
  vec4 R(vec3 p){ return texture(uRausch, p); }
  // Am Rand eines Dreiecks rechnet MSAA über die Eckwerte hinaus. Ohne diese Klammern entstünden dort ungültige Zahlen.
  vec3 richte(vec3 v){ return v*inversesqrt(max(dot(v,v),1e-10)); }
  float hoch2(float x){ return x*x; }                // pow mit negativer Basis ist auf manchen Handys ungültig
  vec3 linear(vec3 c){ return pow(max(c,vec3(0.)), vec3(2.2)); }
  float volumen(vec3 p, float lod){
    vec3 q = p + vec3(60.,0.,45.), h = max(max(-q, q-VOL), 0.); h.y = max(q.y-VOL.y, 0.);
    float w = exp2(lod)*.75;
    return textureLod(uVolumen, q/VOL, lod).r * (1.-smoothstep(0., w, max(h.x,max(h.y,h.z))));
  }
  float verdeckung(vec3 P, vec3 N){
    if (uVolDa < .5) return 1.;
    float o = .34*volumen(P+N*1.6,0.) + .42*volumen(P+N*3.6,1.) + .5*volumen(P+N*7.5,2.) + .55*volumen(P+N*15.,3.);
    return exp(-1.25*o);
  }
  const vec2 POI[12] = vec2[12](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
  float schatten(vec3 P, vec3 N){
    vec4 q = uSchattenMat*vec4(P + N*.55, 1.); vec3 s = q.xyz/q.w*.5+.5;
    if (s.x<=0.||s.x>=1.||s.y<=0.||s.y>=1.||s.z>=1.) return 1.;
    float a = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))*6.2832;
    mat2 d = mat2(cos(a),sin(a),-sin(a),cos(a)); float l = 0.;
    for (int i=0;i<12;i++) l += texture(uSchatten, vec3(s.xy + d*POI[i]*.0042, s.z-.00012));
    return l/12.;
  }
  vec3 beleuchte(vec3 P, vec3 N, vec3 alb, float rau, float met, float ao, float durch){
    vec3 V = normalize(uAuge-P), L = uLampe-P; float d2 = dot(L,L); L /= sqrt(d2);
    vec3 A = normalize(uLampeZiel-uLampe);
    float kegel = smoothstep(.66,.93,dot(-L,A)), E = kegel*90000./d2;
    float nl = dot(N,L), sch = schatten(P,N);
    vec3 H = normalize(L+V); float nh = max(dot(N,H),0.), nv = max(dot(N,V),.03), lh = max(dot(L,H),0.);
    float a = rau*rau, a2 = a*a, dd = nh*nh*(a2-1.)+1., ks = (rau+1.)*(rau+1.)/8.;
    vec3 F0 = mix(vec3(.04), alb, met), F = F0 + (1.-F0)*pow(max(1.-lh,0.),5.);
    float gl = max(nl,0.); float G = 1./((gl*(1.-ks)+ks)*(nv*(1.-ks)+ks)*4.);
    vec3 spek = F*min(a2/(3.1416*dd*dd),60.)*G*gl;
    vec3 streu = alb*(1.-met);
    vec3 c = uLampeFarbe*E*sch*(streu*max(nl,0.)*.9 + spek);
    c += uLampeFarbe*E*streu*durch*max(-nl*.6+.25,0.)*mix(.25,1.,sch);
    // Küche: kühles Fenster hinten links, warme Decke, Rücklicht vom Tisch
    vec3 fen = normalize(vec3(-.62,.62,-.48)); float fh = pow(max(dot(N,normalize(fen+V)),0.), mix(90.,6.,rau));
    c += vec3(.42,.55,.78)*uFenster*ao*(streu*max(dot(N,fen)*.75+.25,0.) + F0*fh*(1.-rau*.7)*1.6);
    vec3 um = mix(vec3(.115,.075,.05), vec3(.15,.145,.15), N.y*.5+.5);
    vec3 sp = reflect(-V,N); vec3 umsp = mix(vec3(.05,.035,.03), vec3(.34,.33,.34), smoothstep(-.15,.9,sp.y+.35*sp.x));
    vec3 aof = pow(vec3(ao), 1.-.35*alb);
    c += streu*um*aof*1.25 + umsp*(F0+(1.-F0)*pow(max(1.-nv,0.),5.)*(1.-rau))*ao*mix(1.,.25,rau*(1.-met));
    return c;
  }
  void schluss(vec3 c, vec3 P){
    float z = dot(P-uAuge, uBlick), k = clamp((z-uFokus)/z*uBlende, -1., 1.);
    c = clamp(c, vec3(0.), vec3(40.)); c /= 1.+max(c.r,max(c.g,c.b));
    aus = vec4(c, k*.5+.5);
  }
  const vec3 GIPS_HELL = vec3(.66,.56,.415), GIPS_BRUCH = vec3(.57,.45,.30), GIPS_STAUB = vec3(.76,.69,.56);
  `;

  const FLAECHEN = `
  in vec3 vP, vN, vL; in vec4 vF;

  #ifdef BLOCK
  void main(){
    vec3 P = vP, N = richte(vN); float fern = vF.x*31.875, staub = vF.y, locker = vF.z;
    vec4 a = R(P/52.), b = R(P/14.+.37), c = R(P/4.6+.11);
    float s = P.y/40.*1.6;
    float tief = min(min(59.2-s-abs(P.x), 39.2-P.y), 44.2-s-abs(P.z));
    float haut = (1.-smoothstep(.45,1.3,tief+(b.a-.5)*.7))*(1.-staub);
    vec3 alb = mix(GIPS_BRUCH, GIPS_HELL, haut)*(.86+.28*a.a);
    float korn = smoothstep(.60,.70,c.a), dunkel = smoothstep(.36,.27,c.a);
    alb = mix(alb, vec3(.80,.72,.58), korn*.35*(1.-haut*.6));
    alb = mix(alb, vec3(.26,.18,.11), dunkel*.55*(1.-haut*.65)*(1.-staub));
    alb = mix(alb, alb*vec3(.86,.83,.79), locker*.7);
    // Verfärbung und feine Risse um harte Körper
    float naeh = smoothstep(6.5,.6, fern+(b.a-.5)*5.+(a.a-.5)*3.);
    alb = mix(alb, vec3(.36,.21,.115), naeh*.55*(1.-haut*.35)*(1.-staub));
    float w = fern+(a.a-.5)*7.+(b.a-.5)*3., fw = fwidth(w);
    float linie = max(1.-smoothstep(.05,.13+fw*.8,abs(w-4.2)), .7*(1.-smoothstep(.05,.13+fw*.8,abs(w-8.))));
    linie *= smoothstep(.44,.6,R(P/21.+.77).a)*(1.-staub)*step(fern,16.);
    alb *= 1.-.62*linie;
    alb = mix(alb, GIPS_STAUB*(.93+.14*c.a), staub);
    float hub = mix(.95,.26,haut)*(1.+.5*locker)*(1.-.45*staub), fein = clamp(1.4-fwidth(P.x+P.y+P.z)*.5, .15, 1.);
    N = richte(N - (c.rgb*2.-1.)*hub*.62*fein - (b.rgb*2.-1.)*hub*.42);
    float ao = verdeckung(P, richte(vN));
    vec3 f = beleuchte(P, N, alb, mix(.95,.8,haut), 0., ao, 0.);
    // Welle im Staub nach dem Klopfen; über einem Fund läuft sie langsamer und bricht auf
    if (uWelle.w >= 0.) {
      float r = distance(P,uWelle.xyz), brems = 9.*exp(-fern/6.);
      float R0 = uWelle.w*105.-brems, v = exp(-uWelle.w*3.4)*uWelleArt.x;
      float ring = exp(-hoch2((r-R0)/2.3)) + .5*exp(-hoch2((r-R0+9.)/2.));
      float koerper = exp(-fern/4.5)*exp(-hoch2((r-R0-2.)/9.));
      f += (vec3(1.,.9,.72)*ring*(.55+.9*step(.55,c.a)) + vec3(1.,.62,.28)*koerper*1.5*uWelleArt.y)*v*.55*(.4+.6*ao);
      f = mix(f, vec3(.75,.1,.03), uWelleArt.z*v*.7*exp(-hoch2((r-uWelle.w*60.)/1.4))*step(.5,b.a));
    }
    schluss(f, P);
  }
  #endif

  #ifdef MUSCHEL
  uniform int uSchadenN; uniform vec4 uSchadenP[22]; uniform vec4 uSchadenR[22];
  uniform float uFilm, uGlanz, uSchein, uGlimmer;
  void main(){
    vec3 P = vP, N = richte(vN); vec3 alb = linear(vF.rgb); float rau = uGlanz;
    vec4 g0 = R(vL/41.+.21), g1 = R(vL/13.+.63), g2 = R(vL/2.7+.4);
    float riss = 0., kratz = 0., bruch = 0.;
    for (int i=0;i<uSchadenN;i++){
      vec3 q = vL-uSchadenP[i].xyz; float s = uSchadenP[i].w, t = uSchadenR[i].w; vec3 r = uSchadenR[i].xyz;
      float l = length(q);
      if (t > 1.5) {
        float ra = 1.3+s*8.5, d = l+(g0.a-.5)*ra*1.4+(g1.a-.5)*1.7+(g2.a-.5)*.35;
        if (d < ra) discard;
        bruch = max(bruch, 1.-smoothstep(0.,.55,d-ra));
      } else if (t > .5) {
        float d = abs(dot(q,r)+((g0.a-.5)*6.5+(g1.a-.5)*2.6)*smoothstep(0.,6.,l)+(g2.a-.5)*.16), L = min(5.+s*110.,34.);
        float w = clamp(.07+s*.8,.07,.26)*(1.-.75*l/L);
        riss = max(riss, (1.-smoothstep(w,w+.1+fwidth(d)*.6,d))*(1.-smoothstep(L*.75,L,l)));
      } else {
        float k = dot(q,r), d = length(q-r*k), h = 1.6+min(s*26.,7.);
        float w = clamp(.22+s*2.,.22,.85)*sqrt(max(0.,1.-hoch2(k/h)));
        kratz = max(kratz, (1.-smoothstep(w*.55,w+.12,d+(g2.a-.5)*.35))*step(abs(k),h));
      }
    }
    if (!gl_FrontFacing) { N = -N; alb *= vec3(.42,.36,.3); rau = .8; }
    alb = mix(alb, vec3(.80,.74,.64), max(kratz*.85, bruch*.8)); rau = mix(rau, .92, max(kratz,bruch));
    alb = mix(alb, vec3(.045,.025,.018), riss*.92); rau = mix(rau,1.,riss);
    N = richte(N - (g2.rgb*2.-1.)*(.07+.5*max(kratz,bruch)) );
    float ao = verdeckung(P, N);
    // Gips, der noch haftet, und ein Rest von Staub
    float k = uVolDa > .5 ? smoothstep(.12,.5, max(volumen(P+N*.8,0.), volumen(P-N*.3,0.)*.7)+(g2.a-.5)*.35) : 0.;
    float film = uFilm*(.22+.55*smoothstep(.4,.66,R(vL/9.).a))*(.45+.55*max(N.y,0.));
    float bed = clamp(max(k,film)*(1.-riss*.7),0.,1.);
    alb = mix(alb, GIPS_STAUB*.92, bed); rau = mix(rau,.95,bed);
    vec3 f = beleuchte(P, N, alb, rau, 0., ao, .22*(1.-bed));
    // Lichtband, das einmal über einen frisch entdeckten oder gelösten Fund läuft
    if (uGlimmer >= 0.) f += vec3(1.,.74,.36)*exp(-hoch2((dot(vL,vec3(.62,.5,.6))-mix(-26.,26.,uGlimmer))/3.6))*(1.-.6*bed)*1.7;
    f += vec3(1.,.8,.5)*uSchein*pow(clamp(1.-dot(N,normalize(uAuge-P)),0.,1.),2.5)*.55;
    schluss(f, P);
  }
  #endif

  #ifdef DING
  uniform float uGips;
  void main(){
    vec3 P = vP, N = richte(vN); vec3 alb = linear(vF.rgb); float rau = .6, met = 0.; int w = int(vF.a*255.+.5);
    if (uGips > .5) {
      vec4 b = R(vL/14.+uGips), c = R(vL/4.6+uGips); alb = GIPS_BRUCH*(.86+.28*b.a);
      alb = mix(alb, vec3(.26,.18,.11), smoothstep(.36,.27,c.a)*.55); N = richte(N-(c.rgb*2.-1.)*.5-(b.rgb*2.-1.)*.35); rau = .95;
    } else if (w == 0) {
      vec4 m = R(vec3(vL.x/70.,vL.y/70.,vL.z/70.)+.3);
      float f1 = R(vec3(vL.x/9.,vL.y/130.,vL.z/9.)).a, f2 = R(vec3(vL.x/130.,vL.y/9.,vL.z/9.)).a;
      float fa = (uGips < -.5) ? f2 : f1; alb *= .62+.75*fa; alb *= .85+.3*m.a; rau = .55;
      N = richte(N-(R(vec3(vL.x/6.,vL.y/6.,vL.z/6.)).rgb*2.-1.)*.07);
    } else if (w == 1) {
      vec4 c = R(vL/8.), k = R(vL*vec3(1.,.12,1.)/3.); met = 1.; rau = .3+.25*c.a+.15*k.a; alb *= .8+.3*c.a;
      N = richte(N-(k.rgb*2.-1.)*.09);
    } else if (w == 2) {
      float s = R(vec3(atan(vL.z,vL.x)*2.1, vL.y/90., length(vL.xz)/9.)).a; float h = R(vec3(vL.x/1.7,vL.y/55.,vL.z/1.7)).a;
      alb *= .35+1.2*smoothstep(.25,.75,mix(s,h,.6)); rau = .75; N = richte(N+vec3(h-.5,0.,s-.5)*1.3);
    } else if (w == 3) {
      vec4 c = R(vL/11.+.6), d = R(vL/3.1); float ab = smoothstep(.68,.71,c.a*.72+d.a*.28);
      alb = mix(alb*(.9+.2*c.a), vec3(.33,.31,.29), ab); met = ab; rau = mix(.32,.5,ab); N = richte(N-(c.rgb*2.-1.)*.05);
    } else if (w == 5) {
      vec4 c = R(vL/7.), d = R(vL/1.9); alb *= .82+.3*c.a; alb = mix(alb, GIPS_STAUB*.8, smoothstep(.6,.75,c.a)*.18); rau = .5+.2*c.a; N = richte(N-(d.rgb*2.-1.)*.06);
    } else {
      vec4 c = R(P/2.2), d = R(P/31.); alb *= .7+.35*c.a+.35*d.a; rau = 1.; N = richte(N-(c.rgb*2.-1.)*.35);
    }
    float ao = verdeckung(P, N);
    if (w == 4 && uVolDa < .5 && uGips < .5) ao *= .8;
    schluss(beleuchte(P, N, alb, rau, met, ao, 0.), P);
  }
  #endif

  #ifdef SPLITTER
  void main(){
    vec3 P = vP, N = richte(vN); vec4 c = R(P/5.);
    float ao = mix(.55,1.,smoothstep(0.,2.5,P.y))*verdeckung(P+vec3(0.,1.2,0.), vec3(0.,1.,0.));
    schluss(beleuchte(P, normalize(N-(c.rgb*2.-1.)*.3), GIPS_BRUCH*(.95+.25*c.a), .95, 0., ao, 0.), P);
  }
  #endif

  #ifdef TISCH
  uniform float uStaubTisch;
  void main(){
    vec3 P = vP, N = vec3(0.,1.,0.); vec3 alb; float rau;
    vec2 u = mat2(.9976,.0698,-.0698,.9976)*(P.xz-vec2(0.,16.));
    vec2 h = abs(u)-vec2(121.,88.); float rand = max(h.x,h.y);
    vec4 kn = R(vec3(P.x/160.,.3,P.z/160.)), k2 = R(vec3(P.x/33.,.7,P.z/33.));
    float franse = step(121.,abs(u.x))*step(abs(u.x),129.)*step(abs(u.y),88.)*smoothstep(.45,.6,R(vec3(u.y/3.4,.2,u.x/60.)).a);
    float tuch = max(step(rand,0.), franse);
    // Holz
    float br = 118., nr = floor(P.z/br+.35), im = fract(P.z/br+.35);
    float ver = R(vec3(P.x/900.,nr*.37,P.z/95.)).a;
    float ma = R(vec3(P.x/480.+nr*.31, nr*.21, P.z/17.+ver*1.7)).a, po = R(vec3(P.x/95., nr*.4, P.z/2.6)).a;
    alb = mix(vec3(.225,.105,.042), vec3(.40,.215,.095), smoothstep(.3,.72,ma))*(.82+.3*R(vec3(nr*.413,.5,.5)).a);
    alb *= 1.-.5*smoothstep(.6,.72,po); float fuge = min(im,1.-im)*br;
    alb *= mix(.22,1.,smoothstep(.3,1.5,fuge)); rau = .42+.25*ma+.3*smoothstep(.6,.72,po);
    N = normalize(vec3((ma-.5)*.05,1.,(po-.5)*.12+(kn.b-.5)*.05));
    if (tuch > .5) {
      float s = abs(u.x), streif = step(abs(s-101.),3.2)+step(abs(s-108.5),1.)+step(abs(s-93.5),1.);
      vec3 blau = vec3(.040,.098,.118), creme = vec3(.56,.50,.40);
      alb = mix(blau, creme, clamp(streif,0.,1.));
      float fa = clamp(1.6-max(fwidth(u.x),fwidth(u.y))*2.1,0.,1.);
      float gew = sin(u.x*5.2)*sin(u.y*5.2), fad = sin(u.x*2.6+3.14*step(0.,sin(u.y*2.6)));
      alb *= .86+.3*k2.a+fa*(.16*gew+.06*fad); rau = .95;
      N = normalize(vec3((kn.r-.5)*.5+(k2.r-.5)*.24+fa*.16*cos(u.x*5.2),1.,(kn.b-.5)*.5+(k2.b-.5)*.24+fa*.16*cos(u.y*5.2)));
      if (franse < .5) alb *= mix(.62,1.,smoothstep(0.,1.4,-rand));
    } else alb *= mix(.42,1.,smoothstep(0.,5.,rand));
    // Staub, der beim Arbeiten vom Block fällt
    vec2 q = max(abs(P.xz)-vec2(58.,43.),0.); float db = length(q);
    float st = uVolDa*uStaubTisch*exp(-db/20.)*smoothstep(.32,.72,.55*k2.a+.45*R(vec3(P.x/5.,.1,P.z/5.)).a+.12*uStaubTisch);
    alb = mix(alb, GIPS_STAUB*.9, clamp(st,0.,.85)); rau = mix(rau,.95,st);
    float ao = verdeckung(P,vec3(0.,1.,0.))*mix(1.,.55+.45*smoothstep(0.,9.,db),uVolDa);
    vec3 f = beleuchte(P, N, alb, rau, 0., ao, 0.);
    f *= mix(1.,.06,smoothstep(190.,620.,length(P.xz)));
    schluss(f, P);
  }
  #endif`;

  const STAUB_V = `
  layout(location=0) in vec2 aE; layout(location=3) in vec4 iOrt; layout(location=4) in vec4 iArt;
  uniform mat4 uSicht; uniform vec3 uRechts, uOben; out vec2 vE; out vec3 vP; out vec4 vA;
  void main(){ float c=cos(iArt.y), s=sin(iArt.y); vec2 e=mat2(c,s,-s,c)*aE; vP=iOrt.xyz+(uRechts*e.x+uOben*e.y)*iOrt.w; vE=aE; vA=iArt; gl_Position=uSicht*vec4(vP,1.); }`;
  const STAUB_F = `
  in vec2 vE; in vec3 vP; in vec4 vA; uniform vec3 uLampe, uLampeFarbe; uniform mat4 uSchattenMat; uniform sampler2DShadow uSchatten; uniform sampler3D uRausch; out vec4 aus;
  void main(){
    float r = length(vE); if (r>1.) discard;
    if (vA.w > 1.5) {                                  // Strahlenkranz hinter einem besonderen Fund
      float w = atan(vE.y,vE.x), s1 = texture(uRausch, vec3(cos(w+vA.y)*.9,sin(w+vA.y)*.9,.3)).a, s2 = texture(uRausch, vec3(cos(w-vA.y*1.6)*1.7,sin(w-vA.y*1.6)*1.7,.7)).a;
      float g = pow(max(1.-r,0.),1.6)*(.25+1.9*smoothstep(.42,.8,s1)+1.1*smoothstep(.45,.85,s2)); aus = vec4(vec3(1.,.62,.24)*g*vA.x,0.); return;
    }
    if (vA.w > .5) {                                   // Funke
      float g = exp(-r*r*16.)+.6*exp(-abs(vE.x)*20.)*(1.-r)+.6*exp(-abs(vE.y)*20.)*(1.-r); aus = vec4(mix(vec3(1.,.6,.2),vec3(1.,.95,.8),exp(-r*r*26.))*g*vA.x,0.); return;
    }
    float n = texture(uRausch, vec3(vE*.42+vA.z, vA.z*3.1)).a, a = vA.x*pow(max(1.-r,0.),1.4)*smoothstep(.2,.75,n+(.6-r)*.45);
    vec4 q = uSchattenMat*vec4(vP,1.); float s = texture(uSchatten, q.xyz/q.w*.5+.5); vec3 L = uLampe-vP;
    vec3 c = vec3(.78,.70,.57)*(uLampeFarbe*(.12+.62*s)*90000./dot(L,L)*.55+vec3(.13,.13,.14)); c /= 1.+max(c.r,max(c.g,c.b));
    aus = vec4(c*a, a);
  }`;

  const VOLL_V = 'out vec2 vU; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); vU=p*.5+.5; gl_Position=vec4(p,0.,1.); }';
  const NACH_F = `
  in vec2 vU; uniform sampler2D uBild; uniform vec2 uPx; uniform float uRadius, uSaat, uDunkel, uKranz; uniform int uProben; out vec4 aus;
  vec3 auf(vec3 c){ return c/max(1e-3,1.-max(c.r,max(c.g,c.b))); }
  void main(){
    vec4 m = texture(uBild,vU); vec3 s = auf(m.rgb); float w = 1., km = m.a*2.-1.;
    if (uProben > 0) {
      float z = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*1.1;
      for (int i=0;i<uProben;i++){
        float r = sqrt((float(i)+.5)/float(uProben))*uRadius, a = float(i)*2.39996+z;
        vec4 t = texture(uBild, vU+vec2(cos(a),sin(a))*r*uPx); float k = t.a*2.-1., g = abs(k)*uRadius;
        if (k > km) g = min(g, abs(km)*uRadius*2.);
        float b = smoothstep(r-1.2,r+.8,g); s += mix(s/w, auf(t.rgb), b); w += 1.;
      }
    }
    vec3 c = s/w*1.12;
    c = (c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
    c = pow(clamp(c,0.,1.), vec3(1./2.2));
    vec2 q = vU-.5; c *= 1.-dot(q,q)*.75; c *= 1.-uKranz*smoothstep(.12,.62,length(q*vec2(1.,.9))); c *= 1.-uKranz*.6*smoothstep(.1,.7,km); c *= 1.-uDunkel;
    c += (fract(sin(dot(gl_FragCoord.xy+uSaat,vec2(12.9898,78.233)))*43758.5453)-.5)*.018;
    aus = vec4(c,1.);
  }`;

  // ---------- Renderer ----------
  class Bild {
    constructor(leinwand) {
      this.c = leinwand;
      const gl = this.gl = leinwand.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('webgl2');
      this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
      this.P = {}; this.netze = new WeakMap(); this.wuerfel = new Map(); this.guete = 1; this.w = this.h = 0;
      for (const [n, d] of [['block', 'BLOCK'], ['muschel', 'MUSCHEL'], ['ding', 'DING'], ['splitter', 'SPLITTER'], ['tisch', 'TISCH']]) this.P[n] = this.programm(`#define ${d}\n` + ECKEN, `#define ${d}\n` + LICHT + FLAECHEN);
      const leer = 'void main(){}';
      this.P.sBlock = this.programm('#define SCHATTEN\n#define BLOCK\n' + ECKEN, leer);
      this.P.sDing = this.programm('#define SCHATTEN\n' + ECKEN, leer);
      this.P.sSplitter = this.programm('#define SCHATTEN\n#define SPLITTER\n' + ECKEN, leer);
      this.P.staub = this.programm(STAUB_V, STAUB_F); this.P.nach = this.programm(VOLL_V, NACH_F);
      this.leer = gl.createVertexArray();
      this.rauschTextur(); this.volumenTextur(); this.schattenZiel(); this.haufen();
      gl.enable(gl.DEPTH_TEST);
    }
    programm(v, f) {
      const gl = this.gl, p = gl.createProgram();
      for (const [t, q] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
        const s = gl.createShader(t); gl.shaderSource(s, KOPF + q); gl.compileShader(s); gl.attachShader(p, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('Shader: ' + gl.getShaderInfoLog(s) + '\n' + q.slice(0, 40));
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('Programm: ' + gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    }
    // Kachelbares 3D-Rauschen: rgb = Steigung, a = Wert
    rauschTextur() {
      const gl = this.gl, S = 64, w = new Float32Array(S * S * S), z = D.zufall('rausch');
      for (const [per, amp] of [[8, 0.5], [16, 0.3], [32, 0.2]]) {
        const T = new Float32Array(per * per * per); for (let i = 0; i < T.length; i++) T[i] = z();
        const f = per / S, U = [];
        for (let i = 0; i < S; i++) { const x = i * f, a = Math.floor(x), t = x - a; U.push([a, (a + 1) % per, t * t * (3 - 2 * t)]); }
        for (let k = 0, q = 0; k < S; k++) for (let j = 0; j < S; j++) {
          const [c0, c1, w2] = U[k], [b0, b1, w1] = U[j], A = per * (b0 + per * c0), B = per * (b1 + per * c0), C = per * (b0 + per * c1), E = per * (b1 + per * c1);
          for (let i = 0; i < S; i++, q++) {
            const [a0, a1, t] = U[i], l = (o) => T[o + a0] + (T[o + a1] - T[o + a0]) * t, u = l(A) + (l(B) - l(A)) * w1, v = l(C) + (l(E) - l(C)) * w1;
            w[q] += amp * (u + (v - u) * w2);
          }
        }
      }
      const d = new Uint8Array(S * S * S * 4), g = (i, j, k) => w[(i & 63) + S * ((j & 63) + S * (k & 63))], b = (x) => Math.max(0, Math.min(255, 127.5 + x * 127.5));
      for (let k = 0, q = 0; k < S; k++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++, q += 4) {
        d[q] = b((g(i + 1, j, k) - g(i - 1, j, k)) * 3); d[q + 1] = b((g(i, j + 1, k) - g(i, j - 1, k)) * 3); d[q + 2] = b((g(i, j, k + 1) - g(i, j, k - 1)) * 3);
        d[q + 3] = Math.max(0, Math.min(255, (g(i, j, k) - 0.5) * 1.5 * 255 + 127.5));
      }
      this.rausch = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, this.rausch);
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, S, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_3D);
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    volumenTextur() {
      const gl = this.gl; this.volumen = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, this.volumen);
      gl.texStorage3D(gl.TEXTURE_3D, 5, gl.R8, nx, ny, nz);
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, a, gl.CLAMP_TO_EDGE);
    }
    // Überträgt nur den geänderten Ausschnitt des Rasters
    volumenNeu(dichte, k) {
      const gl = this.gl, q = k || [0, 0, 0, nx - 1, ny - 1, nz - 1];
      gl.bindTexture(gl.TEXTURE_3D, this.volumen); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, nx); gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT, ny);
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, q[0]); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, q[1]); gl.pixelStorei(gl.UNPACK_SKIP_IMAGES, q[2]);
      gl.texSubImage3D(gl.TEXTURE_3D, 0, q[0], q[1], q[2], q[3] - q[0] + 1, q[4] - q[1] + 1, q[5] - q[2] + 1, gl.RED, gl.UNSIGNED_BYTE, dichte);
      for (const p of [gl.UNPACK_ROW_LENGTH, gl.UNPACK_IMAGE_HEIGHT, gl.UNPACK_SKIP_PIXELS, gl.UNPACK_SKIP_ROWS, gl.UNPACK_SKIP_IMAGES]) gl.pixelStorei(p, 0);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.generateMipmap(gl.TEXTURE_3D);
    }
    schattenZiel() {
      const gl = this.gl, S = this.schattenS = 2048; this.schatten = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.schatten);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, S, S);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      this.schattenFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.schattenFb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.schatten, 0); gl.drawBuffers([gl.NONE]);
    }
    groesse(w, h) {
      if (w === this.w && h === this.h) return;
      const gl = this.gl; this.w = w; this.h = h; this.c.width = w; this.c.height = h;
      for (const k of ['farbeRb', 'tiefeRb']) if (this[k]) gl.deleteRenderbuffer(this[k]);
      if (this.fb) { gl.deleteFramebuffer(this.fb); gl.deleteFramebuffer(this.fb2); gl.deleteTexture(this.bild); }
      const form = this.hdr ? gl.RGBA16F : gl.RGBA8, moeglich = gl.getInternalformatParameter(gl.RENDERBUFFER, form, gl.SAMPLES);
      const n = moeglich && moeglich.length ? Math.min(4, moeglich[0]) : 0;
      this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
      this.farbeRb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.farbeRb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, form, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.farbeRb);
      this.tiefeRb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.tiefeRb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.tiefeRb);
      this.bild = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.bild); gl.texStorage2D(gl.TEXTURE_2D, 1, form, w, h);
      for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      this.fb2 = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.bild, 0);
    }
    // ---------- Netze ----------
    netz(m) {
      let n = this.netze.get(m); if (n) return n;
      const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const puffer = (o, d, z, t, norm) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(o); gl.vertexAttribPointer(o, z, t, norm, 0, 0); };
      puffer(0, m.pos, 3, gl.FLOAT, false); puffer(1, m.nor, 3, gl.FLOAT, false); puffer(2, m.far, 4, gl.UNSIGNED_BYTE, true);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
      n = { vao, n: m.idx.length }; this.netze.set(m, n); return n;
    }
    // Oberflächenteil aus dem Surface-Nets-Format (20 Byte je Punkt)
    teil(alt, d) {
      const gl = this.gl;
      const t = alt || { vao: gl.createVertexArray(), v: gl.createBuffer(), i: gl.createBuffer(), n: 0 };
      if (!d) { t.n = 0; return t; }
      gl.bindVertexArray(t.vao); gl.bindBuffer(gl.ARRAY_BUFFER, t.v); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(d.punkte), gl.DYNAMIC_DRAW);
      if (!alt) {
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 20, 12);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 16);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, t.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(d.dreiecke), gl.DYNAMIC_DRAW); gl.bindVertexArray(null);
      t.n = d.dreiecke.byteLength / 4; return t;
    }
    teilWeg(t) { const gl = this.gl; gl.deleteVertexArray(t.vao); gl.deleteBuffer(t.v); gl.deleteBuffer(t.i); }
    blockNetze(liste) { for (const { c, n } of liste) { const k = c.join(); this.wuerfel.set(k, this.teil(this.wuerfel.get(k), n)); } }
    blockLeer() { for (const t of this.wuerfel.values()) this.teilWeg(t); this.wuerfel.clear(); }
    // Splitter und Staubwolken: ein Netz, viele Lagen
    haufen() {
      const gl = this.gl, m = D.formen.splitter();
      const lagen = (vao, max) => {
        const b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, max * 32, gl.DYNAMIC_DRAW);
        for (const [o, v] of [[3, 0], [4, 16]]) { gl.enableVertexAttribArray(o); gl.vertexAttribPointer(o, 4, gl.FLOAT, false, 32, v); gl.vertexAttribDivisor(o, 1); }
        gl.bindVertexArray(null); return b;
      };
      this.spl = this.netz(m); this.splB = lagen(this.spl.vao, 1000);
      this.stv = gl.createVertexArray(); gl.bindVertexArray(this.stv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.stB = lagen(this.stv, 400);
      this.fuv = gl.createVertexArray(); gl.bindVertexArray(this.fuv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.fuB = lagen(this.fuv, 300);
    }

    // ---------- Ein Bild ----------
    /* s: { auge, ziel, fov, fokus, blende, lampe, lampeZiel, lampeFarbe, radius, fenster, zeit, block, tisch,
            staubTisch, dinge: [{ netz | teile, art, M, ... }], splitter: {n, d}, staub: {n, d}, funken: {n, d}, welle, dunkel } */
    zeichne(s) {
      const gl = this.gl, { w, h } = this;
      const blick = V.norm(V.minus(s.ziel, s.auge)), kam = M.blick(s.auge, s.ziel), sicht = M.mal(M.sicht(s.fov, w / h, 12, 2600), kam);
      this.sicht = sicht;
      const ld = V.lang(V.minus(s.lampeZiel, s.lampe)), hoch = Math.abs(V.norm(V.minus(s.lampeZiel, s.lampe))[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0];
      const sm = M.mal(M.sicht(2 * Math.asin(Math.min(0.75, s.radius / ld)), 1, Math.max(20, ld - s.radius * 1.35), ld + s.radius * 1.6), M.blick(s.lampe, s.lampeZiel, hoch));
      if (s.splitter && s.splitter.n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.splB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.splitter.d, 0, s.splitter.n * 8); }
      if (s.staub && s.staub.n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.stB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.staub.d, 0, s.staub.n * 8); }
      const mal = (t) => { if (!t.n) return; gl.bindVertexArray(t.vao); gl.drawElements(gl.TRIANGLES, t.n, gl.UNSIGNED_INT, 0); };
      const teileVon = (d) => d.teile || [this.netz(d.netz)];

      // Schatten
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.schattenFb); gl.viewport(0, 0, this.schattenS, this.schattenS); gl.colorMask(false, false, false, false);
      gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); gl.disable(gl.CULL_FACE);
      if (s.block) { gl.useProgram(this.P.sBlock.p); gl.uniformMatrix4fv(this.P.sBlock.u.uSicht, false, sm); for (const t of this.wuerfel.values()) mal(t); }
      gl.useProgram(this.P.sDing.p); gl.uniformMatrix4fv(this.P.sDing.u.uSicht, false, sm);
      for (const d of s.dinge) if (!d.ohneSchatten) { gl.uniformMatrix4fv(this.P.sDing.u.uModell, false, d.M); for (const t of teileVon(d)) mal(t); }
      if (s.splitter && s.splitter.n) { gl.useProgram(this.P.sSplitter.p); gl.uniformMatrix4fv(this.P.sSplitter.u.uSicht, false, sm); gl.bindVertexArray(this.spl.vao); gl.drawElementsInstanced(gl.TRIANGLES, this.spl.n, gl.UNSIGNED_INT, 0, s.splitter.n); }
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true);

      // Szene
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, w, h); gl.clearColor(0.008, 0.006, 0.005, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.schatten);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, this.volumen);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, this.rausch); gl.activeTexture(gl.TEXTURE0);
      const an = (P) => {
        const u = P.u; gl.useProgram(P.p); gl.uniformMatrix4fv(u.uSicht, false, sicht); gl.uniformMatrix4fv(u.uSchattenMat, false, sm);
        gl.uniform1i(u.uSchatten, 0); gl.uniform1i(u.uVolumen, 1); gl.uniform1i(u.uRausch, 2);
        gl.uniform3fv(u.uAuge, s.auge); gl.uniform3fv(u.uBlick, blick); gl.uniform3fv(u.uLampe, s.lampe); gl.uniform3fv(u.uLampeZiel, s.lampeZiel); gl.uniform3fv(u.uLampeFarbe, s.lampeFarbe);
        gl.uniform1f(u.uVolDa, s.block ? 1 : 0); gl.uniform1f(u.uFokus, s.fokus); gl.uniform1f(u.uBlende, s.blende); gl.uniform1f(u.uZeit, s.zeit); gl.uniform1f(u.uFenster, s.fenster);
        return u;
      };
      gl.enable(gl.CULL_FACE);
      if (s.block) {
        const u = an(this.P.block), q = s.welle; gl.uniform4f(u.uWelle, q ? q.p[0] : 0, q ? q.p[1] : 0, q ? q.p[2] : 0, q ? q.t : -1); gl.uniform3f(u.uWelleArt, q ? q.staerke : 0, q ? q.dumpf : 0, q ? q.schaden : 0);
        for (const t of this.wuerfel.values()) mal(t);
      }
      gl.disable(gl.CULL_FACE);
      if (s.dinge.some((d) => d.art === 'muschel')) {
        const u = an(this.P.muschel);
        for (const d of s.dinge) if (d.art === 'muschel') {
          gl.uniformMatrix4fv(u.uModell, false, d.M); gl.uniform1f(u.uFilm, d.film || 0); gl.uniform1f(u.uGlanz, d.glanz); gl.uniform1f(u.uSchein, d.schein || 0); gl.uniform1f(u.uGlimmer, d.glimmer === undefined ? -1 : d.glimmer);
          const g = schadenDaten(d.schaeden); gl.uniform1i(u.uSchadenN, g.n); if (g.n) { gl.uniform4fv(u.uSchadenP, g.p); gl.uniform4fv(u.uSchadenR, g.r); }
          for (const t of teileVon(d)) mal(t);
        }
      }
      if (s.dinge.some((d) => d.art !== 'muschel')) {
        const u = an(this.P.ding);
        for (const d of s.dinge) if (d.art !== 'muschel') { gl.uniformMatrix4fv(u.uModell, false, d.M); gl.uniform1f(u.uGips, d.art === 'gips' ? 1 : d.art === 'quer' ? -1 : 0); for (const t of teileVon(d)) mal(t); }
      }
      if (s.splitter && s.splitter.n) { an(this.P.splitter); gl.bindVertexArray(this.spl.vao); gl.drawElementsInstanced(gl.TRIANGLES, this.spl.n, gl.UNSIGNED_INT, 0, s.splitter.n); }
      if (s.tisch) { const u = an(this.P.tisch); gl.uniformMatrix4fv(u.uModell, false, EINS); gl.uniform1f(u.uStaubTisch, s.staubTisch || 0); mal(this.netz(D.formen.tisch())); }
      if (s.staub && s.staub.n) {
        const u = an(this.P.staub); gl.uniform3f(u.uRechts, kam[0], kam[4], kam[8]); gl.uniform3f(u.uOben, kam[1], kam[5], kam[9]);
        gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
        gl.bindVertexArray(this.stv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.staub.n); gl.depthMask(true); gl.disable(gl.BLEND);
      }

      // Zusammenziehen und nachbearbeiten
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fb2); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST);
      const n = this.P.nach; gl.useProgram(n.p); gl.bindTexture(gl.TEXTURE_2D, this.bild); gl.uniform1i(n.u.uBild, 0); gl.uniform2f(n.u.uPx, 1 / w, 1 / h);
      gl.uniform1f(n.u.uRadius, h * 0.013); gl.uniform1i(n.u.uProben, this.guete ? (w * h > 5e5 ? 24 : 14) : 0); gl.uniform1f(n.u.uSaat, (s.zeit * 60 | 0) % 97); gl.uniform1f(n.u.uDunkel, s.dunkel || 0); gl.uniform1f(n.u.uKranz, s.kranz || 0);
      gl.bindVertexArray(this.leer); gl.drawArrays(gl.TRIANGLES, 0, 3);
      // Funken kommen nach der Unschärfe, damit sie scharf und golden bleiben
      if (s.funken && s.funken.n) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.fuB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.funken.d, 0, s.funken.n * 8);
        gl.bindTexture(gl.TEXTURE_2D, this.schatten);
        const u = an(this.P.staub); gl.uniform3f(u.uRechts, kam[0], kam[4], kam[8]); gl.uniform3f(u.uOben, kam[1], kam[5], kam[9]);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(this.fuv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.funken.n); gl.disable(gl.BLEND);
      }
      gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST);
    }
  }
  const EINS = M.eins();

  // Schäden eines Funds für den Shader. Kräftige Risse bekommen einen Ast.
  function schadenDaten(liste) {
    const p = [], r = [];
    for (const s of liste || []) {
      if (p.length >= 22 * 4) break;
      const n = V.norm(s.n);
      if (s.t === 'abbruch') { p.push(...s.p, s.s); r.push(0, 1, 0, 2); continue; }
      if (s.t === 'kratzer') { const t = V.norm(V.minus(s.r, V.mal(n, V.punkt(s.r, n)))); p.push(...s.p, s.s); r.push(...t, 0); continue; }
      const t = V.norm(V.kreuz(n, V.norm([s.p[1] + 0.3, s.p[2] - 0.7, s.p[0] + 0.2])));
      p.push(...s.p, s.s); r.push(...t, 1);
      if (s.s > 0.06 && p.length < 22 * 4) { p.push(...s.p, s.s * 0.55); r.push(...V.dreh(t, n, 1.05), 1); }
    }
    return { n: p.length / 4, p: new Float32Array(p), r: new Float32Array(r) };
  }

  Object.assign(D, { Bild, M4: M, V3: V });
})(globalThis.Digle = globalThis.Digle || {});
