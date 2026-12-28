/* Digle – Zeichnen mit WebGL 2: eine Lampe mit Schatten, Umgebungsverdeckung aus dem
   Zellraster, Gips und Fels aus Rauschen, Schaden auf den Funden, Tiefenunschärfe. Masse in mm. */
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
    // Jeder Splitter bekommt aus seiner Grösse eine eigene Form: flach, lang oder klobig
    vec3 form = mix(vec3(.45,.35,.6), vec3(1.45,.95,1.25), fract(iOrt.w*vec3(37.7,91.3,61.1)));
    p = qd(iDreh, p*form*iOrt.w) + iOrt.xyz; n = qd(iDreh, normalize(n/form));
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
    #ifdef SPLITTER
    vF.a = iDreh.w < 0. ? 1. : 0.;                     // Vorzeichen der Drehung: Splitter aus dem Flöz
    #endif
  #endif
  }`;

  const LICHT = `
  uniform vec3 uAuge, uLampe, uLampeZiel, uLampeFarbe, uBlick;
  uniform mat4 uSchattenMat; uniform sampler2DShadow uSchatten;
  uniform sampler3D uVolumen, uRausch;
  uniform float uVolDa, uFokus, uBlende, uZeit, uFenster;
  uniform vec4 uWelle; uniform vec3 uWelleArt;
  // Umgebung: Raumlicht unten und oben, Spiegelung unten und oben, kühles Seitenlicht. uSonne 1 = Licht ohne Kegel und Abfall
  uniform vec3 uUm[5], uFenR, uStaubF; uniform float uSonne;
  // Fels: Lage des Flözes (siehe floezLage), Wellen und halbe Dicke, Farben
  uniform vec4 uFloez, uFloezW; uniform vec3 uFels[8];
  uniform float uMeer; uniform vec3 uWasser[2];        // Strand: Wasserspiegel, Farbe flach und tief
  out vec4 aus;
  const vec3 VOL = vec3(120.,40.,90.);
  vec4 R(vec3 p){ return texture(uRausch, p); }
  float R0(float i, vec2 q){ return textureLod(uRausch, vec3(i,q), 0.).a; }     // Zufallswert je Nummer, ohne Sprung in den Verkleinerungsstufen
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
    float kegel = smoothstep(.66,.93,dot(-L,A)), E = mix(kegel*90000./d2, 1., uSonne);
    float nl = dot(N,L), sch = schatten(P,N);
    vec3 H = normalize(L+V); float nh = max(dot(N,H),0.), nv = max(dot(N,V),.03), lh = max(dot(L,H),0.);
    float a = rau*rau, a2 = a*a, dd = nh*nh*(a2-1.)+1., ks = (rau+1.)*(rau+1.)/8.;
    vec3 F0 = mix(vec3(.04), alb, met), F = F0 + (1.-F0)*pow(max(1.-lh,0.),5.);
    float gl = max(nl,0.); float G = 1./((gl*(1.-ks)+ks)*(nv*(1.-ks)+ks)*4.);
    vec3 spek = F*min(a2/(3.1416*dd*dd),60.)*G*gl;
    vec3 streu = alb*(1.-met);
    vec3 c = uLampeFarbe*E*sch*(streu*max(nl,0.)*.9 + spek);
    c += uLampeFarbe*E*streu*durch*max(-nl*.6+.25,0.)*mix(.25,1.,sch);
    // In der Küche: kühles Fenster hinten links, warme Decke, Rücklicht vom Tisch. Am Berg: Himmel und Fels
    vec3 fen = uFenR; float fh = pow(max(dot(N,normalize(fen+V)),0.), mix(90.,6.,rau));
    c += uUm[4]*uFenster*ao*(streu*max(dot(N,fen)*.75+.25,0.) + F0*fh*(1.-rau*.7)*1.6);
    vec3 um = mix(uUm[0], uUm[1], N.y*.5+.5);
    vec3 sp = reflect(-V,N); vec3 umsp = mix(uUm[2], uUm[3], smoothstep(-.15,.9,sp.y+.35*sp.x));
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
  // Abstand von der Mittelfläche des Flözes, gleich gerechnet wie floezAbstand in regeln.js
  float floez(vec3 P){ return dot(P,uFloez.xyz)-uFloez.w+1.5*sin(P.x/17.+uFloezW.x)+1.2*sin(P.z/13.+uFloezW.y); }
  /* Gestein an der Stelle P: feine Bänke, Klüfte, darin das Flöz mit Adern und dunklen Letten am Rand.
     haut = verwitterte Aussenseite, im = Anteil Flöz */
  vec3 fels(vec3 P, float haut, inout vec3 N, out float im, out float rau){
    vec4 a = R(P/52.), b = R(P/14.+.37), c = R(P/4.6+.11), k = R(P/1.7+.23);
    float s = floez(P), f = abs(s)-uFloezW.z+(b.a-.5)*2.4+(c.a-.5)*.9; im = 1.-smoothstep(-.35,.35,f);
    float l = R(vec3(P.x/85.,s/9.+(a.a-.5)*.6,P.z/85.)+.13).a, l2 = R(vec3(P.x/44.,s/2.1+(b.a-.5)*.3,P.z/44.)+.5).a;
    vec3 d = mix(uFels[0],uFels[1],smoothstep(.34,.66,l))*(.62+.72*l2);
    d = mix(d, uFels[2], smoothstep(.68,.80,c.a)*.55); d *= 1.-.5*smoothstep(.32,.22,c.a);
    float kl = abs(R(P/39.+.61).a-.5), w = fwidth(kl); d *= 1.-.6*(1.-smoothstep(.004,.016+w,kl))*smoothstep(.35,.6,a.a);
    float m = R(vec3(P.x/40.,s/5.2+(b.a-.5)*.9,P.z/40.)+.71).a, m2 = R(vec3(P.x/19.,s/1.5,P.z/19.)+.31).a;
    vec3 z = mix(uFels[3],uFels[4],smoothstep(.40,.60,m+(m2-.5)*.35));
    float ad = smoothstep(.56,.68,R(P/9.+.83).a*.55+R(P/27.+.2).a*.45); z = mix(z,uFels[5],ad*.85); z *= .74+.52*k.a;
    vec3 al = mix(d,z,im); al = mix(al, uFels[6], (1.-smoothstep(.25,1.,abs(f-.2)))*.8);
    al = mix(al, al*.80+vec3(.022,.024,.022), haut*.75);
    float fl = smoothstep(.60,.67,R(P/23.+.4).a*.62+c.a*.38)*haut*(1.-im)*smoothstep(-.2,.5,N.y);
    al = mix(al, mix(vec3(.17,.16,.045),vec3(.27,.28,.24),step(.5,R(P/61.+.9).a))*(.7+.6*k.a), fl*.7);
    rau = mix(.93,uFloezW.w,im*(1.-haut*.6)); float fein = clamp(1.4-fwidth(P.x+P.y+P.z)*.5,.12,1.);
    N = richte(N-(b.rgb*2.-1.)*.34-(c.rgb*2.-1.)*.52*fein-(k.rgb*2.-1.)*.22*fein-uFloez.xyz*(l2-.5)*.5);
    return al;
  }
  // Feinschutt in Mulden, Moos und Polster auf flachem, verwittertem Fels. Gilt für Gelände und Abbaustelle gleich.
  void bewuchs(vec3 P, vec3 G, float haut, inout vec3 alb, inout float rau, inout vec3 N){
    float flach = smoothstep(.70,.93,G.y)*haut, weit = length(P.xz); if (flach < .01) return;
    vec4 a = R(P/71.+.2), b = R(P/19.+.55), c = R(P/5.3); float schutt = flach*smoothstep(.44,.64,b.a*.6+c.a*.4);
    alb = mix(alb, mix(uFels[1],uStaubF,.35)*(.55+.75*c.a), schutt*.7);
    float moos = flach*smoothstep(.52,.63,a.a*.62+b.a*.38+.14*smoothstep(70.,190.,weit));
    alb = mix(alb, mix(vec3(.030,.048,.012),vec3(.095,.105,.028),c.a)*(.6+.8*R(P/2.3).a), moos); rau = mix(rau,.95,max(moos,schutt)); N = richte(N-(R(P/2.3).rgb*2.-1.)*.45*moos);
  }
  // Strand: So weit läuft das Wasser gerade auf, in mm
  float schwall(float x, float t){ return 1.5*sin(t*.52+x*.013+.8*sin(x*.021))+.8*sin(t*.91+x*.019+1.3)-.3; }
  /* Sand an der Stelle P. trocken = lockere Oberfläche, darunter feucht. uFels: trocken, nass, helle und dunkle Körner, Stein, Bewuchs */
  vec3 sand(vec3 P, float trocken, inout vec3 N, out float rau){
    // Schräg durchs Rauschen geschnitten und leicht verzogen, sonst wiederholt sich das Korn sichtbar
    vec4 a = R(P/52.), b = R(P/14.+.37); vec3 q = mat3(.7986,.4243,-.4270,-.1536,.8405,.5196,.5794,-.3493,.7360)*P+a.rgb*4.+b.rgb*1.7; vec4 c = R(q/3.3+.11), k = R(q/1.25+.23), k2 = R(q.zxy/.83+.7); float breit = fwidth(P.x+P.y+P.z), fein = clamp(1.5-breit*1.1,0.,1.), mittel = clamp(1.6-breit*.45,.15,1.);
    float grund = smoothstep(15.,3.,P.y); trocken *= 1.-smoothstep(5.5,1.5,P.y-uMeer+(b.a-.5)*3.);
    vec3 g = mix(uFels[1]*mix(1.,.62,grund),uFels[0],trocken)*(.80+.36*a.a)*(.93+.14*b.a);
    g *= 1.-.26*(1.-trocken)*smoothstep(.56,.72,R(vec3(P.x/90.,P.y/4.6+(b.a-.5)*.5,P.z/90.)+.4).a);        // Lagen aus dunklerem Sand
    float korn = (k.a-.5)*1.25*fein+(c.a-.5)*.5*mittel+(k2.a-.5)*.8*fein; g *= 1.+korn*.62;
    g = mix(g, uFels[2], smoothstep(.66,.75,c.a)*.34*mittel); g = mix(g, uFels[3], smoothstep(.33,.24,c.a)*.42*mittel);
    g = mix(g, uFels[2], smoothstep(.62,.72,k2.a*.5+k.a*.5)*.62*fein); g = mix(g, uFels[3], smoothstep(.36,.27,k2.a*.45+k.a*.55)*.72*fein);
    N = richte(N-(b.rgb*2.-1.)*.07-(c.rgb*2.-1.)*.20*mittel-(k.rgb*2.-1.)*.52*fein-(k2.rgb*2.-1.)*.36*fein);
    rau = mix(mix(.62,.34,grund),.95,trocken); return g;
  }
  // Nasser Spülsaum: dunkler, glatt, mit einem Film, der den Himmel spiegelt
  void spuelsaum(vec3 P, vec3 G, inout vec3 alb, inout float rau, inout vec3 N){
    float nass = smoothstep(3.6,.8,P.y-uMeer-schwall(P.x,uZeit-.9)*.6+(R(P/11.).a-.5)*1.6); alb *= mix(1.,.72,nass); rau = mix(rau,.17,nass*.9); N = richte(mix(N,G,nass*.78));
  }
  // Dunst zählt erst hinter der Grabung. Auf schmalen Bildschirmen steht die Kamera weiter weg, sonst läge er schon davor.
  float dahinter(float weg){ return weg-max(length(uAuge)-300.,0.); }
  // Welle im Staub nach dem Klopfen; über einem Fund läuft sie langsamer und bricht auf
  vec3 welle(vec3 f, vec3 P, float fern, float ao, float korn, float grob){
    if (uWelle.w < 0.) return f;
    float r = distance(P,uWelle.xyz), brems = 9.*exp(-fern/6.);
    float R0 = uWelle.w*105.-brems, v = exp(-uWelle.w*3.4)*uWelleArt.x;
    float ring = exp(-hoch2((r-R0)/2.3)) + .5*exp(-hoch2((r-R0+9.)/2.));
    float koerper = exp(-fern/4.5)*exp(-hoch2((r-R0-2.)/9.));
    f += (vec3(1.,.9,.72)*ring*(.55+.9*step(.55,korn)) + vec3(1.,.62,.28)*koerper*1.5*uWelleArt.y)*v*.55*(.4+.6*ao);
    return mix(f, vec3(.75,.1,.03), uWelleArt.z*v*.7*exp(-hoch2((r-uWelle.w*60.)/1.4))*step(.5,grob));
  }
  `;

  const FLAECHEN = `
  in vec3 vP, vN, vL; in vec4 vF;

  #ifdef SAND
  void main(){
    vec3 P = vP, G = richte(vN), N = G; float fern = vF.x*31.875, lose = vF.y, rau; vec4 b = R(P/14.+.37), c = R(P/4.6+.11);
    vec3 alb = sand(P, max(vF.w,lose*.85), N, rau); spuelsaum(P, G, alb, rau, N);
    // Um eine Muschel bleibt der Sand feucht und klebt, das zeigt sich schon vorher
    float w = fern+(b.a-.5)*3.+(c.a-.5)*1.6, nah = smoothstep(5.2,2.2,w)*(1.-lose); alb = mix(alb, uFels[7]*(.7+.5*c.a), nah*.8); rau = mix(rau,.5,nah*.7);
    float ring = (1.-smoothstep(.0,.55,abs(w-7.4)))*smoothstep(.42,.6,R(P/21.+.77).a)*step(fern,16.)*(1.-lose); alb *= 1.-.26*ring;
    float ao = verdeckung(P, G);
    schluss(welle(beleuchte(P, N, alb, rau, 0., ao, .12), P, fern, ao, c.a, b.a), P);
  }
  #elif defined(FELS)
  void main(){
    vec3 P = vP, G = richte(vN), N = G; float fern = vF.x*31.875, staub = vF.y, locker = vF.z, haut = vF.w*(1.-staub), im, rau;
    vec4 a = R(P/52.), b = R(P/14.+.37), c = R(P/4.6+.11);
    vec3 alb = fels(P, haut*.85, N, im, rau); bewuchs(P, G, smoothstep(.55,.95,haut), alb, rau, N);
    alb = mix(alb, alb*.84, locker*.6);
    // Kluftlehm um die Mineralien, darüber feine Risse als Vorwarnung
    float lehm = smoothstep(3.3,2., fern+(c.a-.5)*1.3+(b.a-.5)*.8)*(1.-staub);
    alb = mix(alb, uFels[7]*(.72+.5*c.a), lehm*.92); rau = mix(rau,.95,lehm);
    float w = fern+(a.a-.5)*7.+(b.a-.5)*3., fw = fwidth(w);
    float linie = max(1.-smoothstep(.05,.13+fw*.8,abs(w-4.6)), .7*(1.-smoothstep(.05,.13+fw*.8,abs(w-8.4))));
    linie *= smoothstep(.44,.6,R(P/21.+.77).a)*(1.-staub)*step(fern,16.)*step(2.6,fern); alb *= 1.-.6*linie;
    alb = mix(alb, uStaubF*(.9+.2*c.a), staub*.92); rau = mix(rau,.95,staub); N = richte(mix(N, G, staub*.55));
    float ao = verdeckung(P, G);
    schluss(welle(beleuchte(P, N, alb, rau, 0., ao, 0.), P, fern, ao, c.a, b.a), P);
  }
  #elif defined(BLOCK)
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
    schluss(welle(f, P, fern, ao, c.a, b.a), P);
  }
  #endif

  #ifdef MUSCHEL
  uniform int uSchadenN; uniform vec4 uSchadenP[22]; uniform vec4 uSchadenR[22];
  uniform float uFilm, uGlanz, uSchein, uGlimmer;
  #ifdef STEIN
  /* Werkstoffe der Mineralien, t = Messwert aus dem Netz. glut = Licht, das durch den Stein kommt */
  uniform int uStoff, uEbN; uniform vec4 uEb[40]; uniform mat4 uModell; uniform vec3 uFb, uFc; uniform vec4 uMu; uniform float uBlank;
  // Was ein klarer Stein ringsum sieht: helles Fenster, schmales Seitenlicht, Lampe oder Sonne
  vec3 umgebung(vec3 w, vec3 L){
    float h = w.y; vec3 c = mix(uUm[2]*.40,uUm[3]*1.15,smoothstep(-.5,.8,h)); c += (uUm[4]*.75+uLampeFarbe*.16)*smoothstep(.22,.32,h)*smoothstep(.05,-.05,abs(dot(w.xz,vec2(.8,-.6))-.12)-.27);
    c += (uUm[4]*.55+uLampeFarbe*.10)*smoothstep(.05,.15,h)*smoothstep(.04,-.04,abs(w.x+.62)-.13); return c+uLampeFarbe*(.20*smoothstep(.2,1.,dot(w,L))+3.4*smoothstep(.962,.988,dot(w,L)));
  }
  void stoff(vec3 P, inout vec3 N, inout vec3 alb, inout float rau, inout float met, inout float durch, inout vec3 glut, float t){
    vec3 V = richte(uAuge-P), L = richte(uLampe-P); vec4 a = R(vL/21.+.3), b = R(vL/6.+.7), c = R(vL/1.9+.2);
    if (uStoff == 1) {                                 // Malachit: Ringe um jede Knolle
      float q = t*(uBlank > .5 ? 10. : 8.5)+((a.a-.5)*1.5+(b.a-.5)*.35)*(uBlank > .5 ? .6 : 1.), i = floor(q), e = fract(q), w = clamp(fwidth(q),.02,.5);
      float h1 = R0(i*.137,vec2(.3,.6)), h2 = R0((i+1.)*.137,vec2(.3,.6)), ton = mix(h1+(mod(i,2.)-.5)*.24,h2-(mod(i,2.)-.5)*.24,smoothstep(.5-w,.5+w,e)), fein = .5+.5*sin(q*31.)*(1.-smoothstep(.06,.2,w));
      alb = mix(alb*vec3(.13,.24,.2), alb*vec3(1.6,1.12,1.15), smoothstep(.3,.72,ton+.13*(fein-.5))); alb *= .9+.2*c.a; rau = .26+.2*smoothstep(.55,.8,b.a); N = richte(N-(c.rgb*2.-1.)*.035);
    } else if (uStoff == 2) {                          // Tigerauge: Fasern quer zu den Bändern, ihr Glanz wandert beim Drehen
      float band = R(vec3(vL.x/46.,vL.y/10.,vL.z/7.+(a.a-.5)*.5)+.2).a, fein = R(vec3(vL.x/60.,vL.y/2.4,vL.z/1.5)+.6).a, zug = R(vec3(vL.x/2.2,vL.y/9.,vL.z/26.)+.4).a;
      vec3 T = richte(mat3(uModell)*vec3((band-.5)*1.1+(a.g-.5)*.5,(fein-.5)*.35,1.)); float th = dot(T,richte(L+V)), seide = pow(max(1.-th*th,0.),22.), breit = pow(max(1.-th*th,0.),5.);
      vec3 dunkel = alb*vec3(.13,.09,.08), hell = alb*vec3(1.35,1.3,1.1); float m = smoothstep(.33,.66,band*.7+fein*.3);
      alb = mix(dunkel, hell, m*(.25+.75*breit))*(.75+.5*zug); glut += hell*seide*(.25+.75*m)*(.6+.8*zug)*uLampeFarbe*.42*max(dot(N,L)*.8+.2,0.); rau = .18;
    } else if (uStoff == 3) {                          // Metall: blank auf den Buckeln, angelaufen in den Mulden
      met = 1.; float alt = smoothstep(.45,.95,t+(b.a-.5)*.7);
      if (uBlank > .5) alt = smoothstep(.70,.85,b.a)*.12;
      else if (uGlanz < .25) { alt = smoothstep(.62,.8,b.a)*.35; vec3 g = abs(fract(vL*1.9+(a.rgb-.5)*.3)-.5); N = richte(N-(vec3(g.x+g.y+g.z)-.75)*.05-(c.rgb*2.-1.)*.04); }
      else N = richte(N-(c.rgb*2.-1.)*.16-(b.rgb*2.-1.)*.12);
      alb *= mix(1.,.24,alt*.8); rau = mix(uGlanz,.72,alt); met = mix(1.,.65,alt);
      if (uGlanz > .35) alb = mix(alb, vec3(.07,.27,.2), smoothstep(.66,.8,a.a*.5+t*.55)*.6);
    } else if (uStoff == 4 && t > .02) {               // Kristall: klar, mit Wachstumsstufen, Schleiern und Glitzern im Innern
      mat3 M3 = mat3(uModell), Mt = transpose(M3); vec3 N0 = N; float pix = length(fwidth(vL)), nahe = clamp(1.35-pix*3.2,0.,1.), stufe = R(vL/14.+.2).a*9.+b.a*.6, sw = clamp(fwidth(stufe),.02,.6), sf = abs(fract(stufe)-.5)*2., kante = smoothstep(.80,.97,sf)*(1.-smoothstep(.25,.6,sw));
      N = richte(N-(a.rgb*2.-1.)*.045-(b.rgb*2.-1.)*.035*nahe-(c.rgb*2.-1.)*(.01+.08*kante)*nahe);
      float nv = max(dot(N,V),0.), fr = .045+.955*pow(1.-nv,5.); vec3 rf = refract(-V,N,.64), d = Mt*rf, p = vL, hell = pow(max(alb,vec3(.004)),vec3(.35));
      vec3 licht = vec3(0.), schleier = vec3(0.); float k = 1., weg = 0., d0 = -1e9;
      for (int i=0;i<uEbN;i++) d0 = max(d0,dot(uEb[i].xyz,vL)-uEb[i].w);
      if (uEbN > 0 && d0 > -.35 && d0 < .5) {          // der Strahl läuft durch den Stein, seine hinteren Flächen sind leicht uneben
        for (int r=0;r<5;r++) {
          float s = 1e9; int j = 0; for (int i=0;i<uEbN;i++) { float w = dot(uEb[i].xyz,d); if (w > 1e-4) { float x = (uEb[i].w-dot(uEb[i].xyz,p))/w; if (x < s) { s = x; j = i; } } }
          s = max(s,0.);
          for (int m=1;m<4;m++) {                      // Risse und Schleier im Stein fangen Licht
            vec3 q = p+d*s*(float(m)-.35)*.33; float haut = 1.-smoothstep(.0,.035,abs(R(q/15.+.55).a-.5)), wo = smoothstep(.52,.66,R(q/23.+.2).a), korn = mix(.25,smoothstep(.50,.85,R(q/5.).a),nahe), punkte = smoothstep(.735,.80,R(q/3.1+.4).a)*nahe;
            schleier += k*(haut*wo*(.09+.20*korn)+punkte*.045)*pow(max(alb,vec3(.004)),vec3(.46+(weg+s*float(m)*.33)/60.)); k *= 1.-.30*haut*wo;
          }
          p += d*s; weg += s; vec3 e = richte(uEb[j].xyz+(R(p/31.+.3).rgb*2.-1.)*.24+(R(p/11.+.8).rgb*2.-1.)*.09*nahe), aus1 = refract(d,-e,1.56); float ce = dot(d,e), tr = smoothstep(1.,.70,2.434*(1.-ce*ce));   // zum Grenzwinkel hin tritt immer weniger Licht aus
          if (tr > 0. && dot(aus1,aus1) > .1) licht += k*tr*pow(max(alb,vec3(.004)),vec3(weg/34.))*umgebung(M3*aus1,L); k *= mix(.92,.26,tr);
          d = richte(reflect(d,e)); if (dot(d,uEb[j].xyz) > -.02) d = richte(d-uEb[j].xyz*(dot(d,uEb[j].xyz)+.06)); if (k < .05) break;
        }
        licht += k*pow(max(alb,vec3(.004)),vec3(weg/34.))*uUm[3]*.55;
      } else {                                         // kleine Spitzen und Stufen ohne eigene Flächenliste
        weg = 7.+16.*R(vL/11.+.5).a; vec3 e = richte(-N0*.55+(R((vL+d*4.)/19.).rgb*2.-1.)*1.1); licht = pow(max(alb,vec3(.004)),vec3(weg/34.))*(umgebung(richte(rf+M3*e*.55),L)*.75+umgebung(reflect(rf,richte(M3*e)),L)*.45);
        vec3 q = vL+d*5.; schleier = hell*(smoothstep(.70,.80,R(q/4.).a)*.30*nahe+smoothstep(.55,.75,R(q/12.+.5).a)*.22)*(1.-t*.6);
      }
      vec3 innen = uUm[3]*.55+uUm[2]*.35+uLampeFarbe*(.05+.20*max(dot(N,L)*.7+.3,0.));
      glut += (hell*licht*1.15+schleier*innen*1.5)*(1.-fr*.8)+umgebung(reflect(-V,N),L)*fr*.45+hell*kante*.05*uLampeFarbe*max(dot(N,L),0.); alb *= .04; rau = uGlanz; durch = .15;
    } else if (uStoff == 5) {                          // Azurit: tiefblau mit glasigen Flächen
      alb *= .75+.5*b.a; float nv = max(dot(N,V),0.); glut += alb*alb*(1.6*uUm[3]+uLampeFarbe*.14*max(dot(N,L)+.4,0.))*(1.2-nv); rau = .2+.18*c.a; durch = .15; N = richte(N-(c.rgb*2.-1.)*.05);
    } else if (uStoff >= 6) {                          // Muster aus dem Katalog, unter der Kruste
      float blank = uBlank > .5 ? 1. : smoothstep(.32,.56,t+(b.a-.5)*.55+(c.a-.5)*.2); vec3 H = richte(L+V), O = alb, lichtF = uLampeFarbe*(.22+.78*max(dot(N,L),0.)); rau = uGlanz;
      if (uStoff == 6) {                               // Bänder: rundum, als Jahrringe oder in Lagen
        float q = uMu.z < .5 ? length(vL*vec3(1.,1.5,1.25))*.8 : uMu.z < 1.5 ? length(vL.yz+vec2(.6,-.8))*1.15 : dot(vL,vec3(.12,.4,.9))*.42;
        q = q*uMu.x+((a.a-.5)*5.+(b.a-.5)*1.6)*uMu.y; float i = floor(q), e = fract(q), w = clamp(fwidth(q),.03,.5);
        float h = mix(R0(i*.137,vec2(.3,.6)), R0((i+1.)*.137,vec2(.3,.6)), smoothstep(.5-w,.5+w,e)), g = mix(R0(i*.291,vec2(.7,.2)), R0((i+1.)*.291,vec2(.7,.2)), smoothstep(.5-w,.5+w,e)), fein = .5+.5*sin(q*19.)*(1.-smoothstep(.08,.3,w));
        alb = mix(O, uFb, smoothstep(.40,.60,h)); alb = mix(alb, uFc, smoothstep(.56,.62,g)); alb *= .84+.26*fein; durch = uMu.w; glut += alb*alb*uMu.w*(uUm[3]*.3+lichtF*.16);
      } else if (uStoff == 7) {                        // Opal: Körner beugen das Licht, jedes in seiner Farbe
        vec3 q = vL/(2.5*uMu.x)+(b.rgb-.5)*.5, id; float d1 = 9., d2 = 9.; vec3 F = floor(q);
        for (int i=0;i<27;i++){ vec3 z = F+vec3(i%3-1,(i/3)%3-1,i/9-1), j = fract(sin(vec3(dot(z,vec3(127.1,311.7,74.7)),dot(z,vec3(269.5,183.3,246.1)),dot(z,vec3(113.5,271.9,124.6))))*43758.5453); float d = distance(q,z+j); if (d<d1) { d2 = d1; d1 = d; id = j; } else d2 = min(d2,d); }
        vec3 ax = richte(mat3(uModell)*(id-.5)); float k = dot(ax,H), hell = pow(.5+.5*sin(k*9.+id.x*6.28),2.)*(.35+.65*smoothstep(.0,.12,d2-d1)), ton = uMu.z+uMu.w*fract(id.y+k*.45+dot(q,ax)*.05);
        vec3 bunt = clamp(abs(fract(ton+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);
        float dunkel = 1.-smoothstep(.1,.6,dot(O,vec3(.33))); alb = O*(.8+.3*b.a)*mix(.24,1.,dunkel); glut += (bunt*bunt*1.25+.03)*hell*uMu.y*(lichtF*.62+uUm[3]*.35)*mix(1.2,1.,dunkel)+O*O*(uUm[3]*.16+lichtF*.03)*(1.-dunkel); durch = .3; if (uMu.y > 1.2) rau = max(rau,.22);
      } else if (uStoff == 8) {                        // Schiller: Lagen im Stein spiegeln nur unter einem Winkel
        vec3 T = richte(mat3(uModell)*vec3(.24,.9,.36)); float k = abs(dot(T,H)), k2 = abs(dot(T,richte(uFenR+V))); alb = O*(.8+.35*b.a);
        if (uMu.x < .5) { float s = R(vec3(vL.x/19.,vL.y/5.,vL.z/11.)+.4).a; float fl = smoothstep(.70,.98,k+(s-.5)*.4)+.5*smoothstep(.74,.97,k2+(s-.5)*.4); alb *= .5; fl *= uMu.y*(.55+.75*R(vec3(vL.x/3.,vL.y/14.,vL.z/30.)+.2).a); vec3 f = mix(uFb,uFc,smoothstep(.52,.68,R(vL/15.+.6).a)); f = mix(f, vec3(.1,.7,.5), smoothstep(.6,.7,s)*.6); glut += f*f*fl*(.5+.6*c.a)*(uLampeFarbe*.5); }
        else if (uMu.x < 1.5) {                       // Mondstein: milchig klar, das Blau schwebt im Innern und wandert
          vec3 rf = transpose(mat3(uModell))*refract(-V,N,.66); float wo = R((vL+rf*5.)/17.).a, w2 = R((vL+rf*11.)/23.+.4).a, fl = smoothstep(.62,.99,k+(w2-.5)*.22), f2 = smoothstep(.55,.98,k2+(wo-.5)*.22), nv = max(dot(N,V),0.);
          glut += O*O*(uUm[3]*(.05+.22*smoothstep(.35,.72,wo))+lichtF*.05)+uFb*uFb*(fl*fl*uLampeFarbe*.95+f2*uUm[4]*.55+uUm[3]*.22)*(.45+.9*w2)+uFc*pow(fl,6.)*uLampeFarbe*.20+umgebung(reflect(-V,N),L)*(.03+.6*pow(1.-nv,5.)); alb *= .13; durch = .5; rau = min(rau,.2);
        }
        else { vec3 q = vL*1.7, z = floor(q), j = fract(sin(vec3(dot(z,vec3(127.1,311.7,74.7)),dot(z,vec3(269.5,183.3,246.1)),dot(z,vec3(113.5,271.9,124.6))))*43758.5453); vec3 ax = richte(T*1.6+mat3(uModell)*(j-.5)*1.7);
          float fl = smoothstep(.955,.995,abs(dot(ax,H)))*step(distance(fract(q),.25+.5*j.zxy),.42); alb = mix(alb,uFc,smoothstep(.55,.7,b.a)*.35); glut += uFb*fl*uLampeFarbe*1.5+O*O*(uUm[3]*.25+lichtF*.07); alb *= .75; durch = .25; }
      } else if (uStoff == 9) {                        // Adern, Flecken, Pyritsprenkel
        vec3 q = vL*uMu.x+(b.rgb-.5)*2.6; float v1 = abs(R(q/19.+.6).a-.5), v2 = abs(R(q/9.5+.15).a-.5), w1 = min(fwidth(v1),.1), w2 = min(fwidth(v2),.1), b1 = .03+.05*uMu.y, b2 = .018+.026*uMu.y, ad = max((1.-smoothstep(.008,b1+w1,v1))*b1/(b1+w1), .5*(1.-smoothstep(0.,b2+w2,v2))*b2/(b2+w2))*step(.01,uMu.y);
        ad *= smoothstep(.62-.4*uMu.y,.80-.35*uMu.y,R(q/27.+.3).a+.07); float ff = R(q/8.+.45).a*.62+R(q/3.+.2).a*.38, fw = min(fwidth(ff),.1), fleck = smoothstep(.69-.22*uMu.z-fw,.77-.2*uMu.z+fw,ff);
        alb = O*(.72+.55*b.a)*(.88+.24*c.a); alb = mix(alb,uFb,ad*.9); if (uMu.w > .5) { float py = smoothstep(.62,.66,R(vL/3.1+.9).a*.7+R(q/14.+.45).a*.3); alb = mix(alb,uFc,py); met = py*.9; rau = mix(rau,.3,py); } else alb = mix(alb,uFc,fleck*.85);
      } else if (uStoff == 10) {                       // Trübe: Licht dringt ein und streut
        float wo = R(vL*uMu.x/17.+.3).a*.65+b.a*.35, ad = 1.-smoothstep(.0,.05,abs(R(vL*uMu.x/14.+(b.rgb-.5)*.12+.7).a-.5)); alb = mix(pow(O,vec3(1.45))*1.05, uFb, smoothstep(.42,.85,wo)*.36); alb = mix(alb, uFc, ad*uMu.z*.8);
        vec3 rf = transpose(mat3(uModell))*refract(-V,N,.65); float tief = smoothstep(.36,.66,R((vL+rf*6.)/15.+.5).a*.6+R((vL+rf*13.)/21.+.15).a*.4); alb = mix(alb, pow(O,vec3(1.9)), (1.-tief)*uMu.y*.75);  // Wolken in der Tiefe, sie verschieben sich beim Drehen
        float nv = max(dot(N,V),0.); glut += pow(O,vec3(.8))*tief*uMu.y*(uLampeFarbe*.07+uUm[3]*.14)+umgebung(reflect(-V,N),L)*uMu.y*(.02+.35*pow(1.-nv,5.))+alb*uMu.y*(uUm[3]*(.12+.2*nv)+uUm[1]*.3+uLampeFarbe*(.035+.09*max(dot(-V,L)*.5+.5,0.)*(.5+.5*dot(N,L)))); alb *= mix(1.,.42,uMu.y*.7); durch = .5*uMu.y;
      } else {                                         // Stern oder Katzenauge: feinste Nadeln im Stein
        vec3 l = refract(-L,N,.57), v = refract(-V,N,.57), sm = transpose(mat3(uModell))*(l+v); float s = 0.; int n = uMu.x < 3. ? 1 : 3;
        for (int i=0;i<n;i++){ float w = float(i)*1.0472+.35, k = dot(sm,vec3(cos(w),0.,sin(w))); s += exp(-k*k*(n==1?520.:900.))+.18*exp(-k*k*40.); }
        alb = O*(.7+.35*b.a); glut += O*(uUm[3]*.28+lichtF*.22)+mix(O,vec3(1.),.7)*s*uLampeFarbe*.42*(.35+.65*uBlank)*smoothstep(-.1,.3,dot(N,L)); durch = .35;
      }
      if (uBlank < .5) { N = richte(N-(c.rgb*2.-1.)*mix(.34,.07,blank)-(b.rgb*2.-1.)*mix(.3,.05,blank)); vec3 kruste = mix(vec3(.13,.09,.06),vec3(.34,.27,.19),b.a)*(.75+.5*c.a); alb = mix(kruste,alb,blank); rau = mix(.95,rau,blank); glut *= blank; durch *= blank; met *= blank; }
    } else {                                           // Muttergestein
      alb *= .62+.62*b.a; alb *= 1.-.5*smoothstep(.4,.28,c.a); rau = .92; durch = 0.; N = richte(N-(c.rgb*2.-1.)*.5-(b.rgb*2.-1.)*.4);
    }
  }
  #endif
  void main(){
    vec3 P = vP, N = richte(vN); vec3 alb = linear(vF.rgb); float rau = uGlanz, met = 0., durch = .22; vec3 glut = vec3(0.), bruchF = vec3(.80,.74,.64);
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
    #ifdef STEIN
    if (!gl_FrontFacing) { N = -N; alb *= .5; rau = .8; } else { bruchF = alb*.75+.16; stoff(P, N, alb, rau, met, durch, glut, vF.a); }
    float wund = max(max(kratz*.85,bruch*.8),riss); glut *= 1.-wund; met *= 1.-wund;
    #else
    if (!gl_FrontFacing) { N = -N; alb *= vec3(.42,.36,.3); rau = .8; }
    #endif
    alb = mix(alb, bruchF, max(kratz*.85, bruch*.8)); rau = mix(rau, .92, max(kratz,bruch));
    alb = mix(alb, vec3(.045,.025,.018), riss*.92); rau = mix(rau,1.,riss);
    #ifdef STEIN
    N = richte(N - (g2.rgb*2.-1.)*.5*max(kratz,bruch));
    #else
    N = richte(N - (g2.rgb*2.-1.)*(.07+.5*max(kratz,bruch)) );
    #endif
    float ao = verdeckung(P, N);
    // Gips, der noch haftet, und ein Rest von Staub
    float k = uVolDa > .5 ? smoothstep(.12,.5, max(volumen(P+N*.8,0.), volumen(P-N*.3,0.)*.7)+(g2.a-.5)*.35) : 0.;
    float film = uFilm*(.22+.55*smoothstep(.4,.66,R(vL/9.).a))*(.45+.55*max(N.y,0.));
    float bed = clamp(max(k,film)*(1.-riss*.7),0.,1.);
    alb = mix(alb, uStaubF*.92, bed); rau = mix(rau,.95,bed);
    vec3 f = beleuchte(P, N, alb, rau, met*(1.-bed), ao, durch*(1.-bed)) + glut*(1.-bed)*mix(.35,1.,ao);
    // Lichtband, das einmal über einen frisch entdeckten oder gelösten Fund läuft
    if (uGlimmer >= 0.) {
      float weite = 26., breit = 3.6, kraft = 1.7;
      #ifdef STEIN
      if (uBlank > .5) { weite = 13.; breit = 1.1; kraft = .7; }
      #endif
      f += vec3(1.,.74,.36)*exp(-hoch2((dot(vL,vec3(.62,.5,.6))-mix(-weite,weite,uGlimmer))/breit))*(1.-.6*bed)*kraft;
    }
    f += vec3(1.,.8,.5)*uSchein*pow(clamp(1.-dot(N,normalize(uAuge-P)),0.,1.),2.5)*.55;
    schluss(f, P);
  }
  #endif

  #ifdef EDEL
  /* Geschliffener Edelstein: Der Blickstrahl läuft gebrochen durch den Stein, spiegelt sich an den Facetten und tritt
     für Rot, Grün und Blau in leicht andere Richtungen aus. Ebenen in Steinkoordinaten, mm. */
  uniform mat4 uModell; uniform vec4 uEb[112]; uniform vec4 uMatt[28]; uniform int uEbN, uZweiArt, uEinN, uSpruenge, uMehr; uniform vec2 uBrech; uniform vec3 uAbs, uAbs2; uniform vec4 uEin[8]; uniform float uGeist, uSchein, uNadeln, uGlimmer;
  // uKante: Farbe und Stärke der Kanten an den Facetten, die gerade geschliffen werden. uNass: Wasserfilm, uWisch: die Politur wandert als Front, uMass: halbe Grösse
  uniform vec4 uKante; uniform float uNass, uWisch, uMass;
  float mattVon(int i){ return uMatt[i>>2][i&3]; }
  // Rauschen mit eigener Verkleinerung: Ohne Ableitungen darf der Grafiktreiber den matten Zweig überspringen
  vec4 RL(vec3 p, float stufe){ return textureLod(uRausch, p, max(stufe,0.)); }
  // Licht beim Juwelier: dunkler Raum, helle Flächen oben, viele kleine Lampen für das Feuer
  vec3 saal(vec3 w){
    float h = w.y; vec3 c = mix(uUm[2]*.22, uUm[3]*.30, smoothstep(-.3,.75,h));
    c += vec3(1.,.97,.93)*.95*smoothstep(.30,.36,h)*smoothstep(.02,-.04,abs(w.x-.22)-.26)*smoothstep(.98,.90,h);
    c += vec3(.82,.92,1.08)*1.25*smoothstep(.18,.24,h)*smoothstep(.02,-.04,abs(w.x+.62)-.13)*step(w.z,.75);
    c += vec3(1.,.95,.9)*.7*smoothstep(.12,.2,h)*smoothstep(.03,-.03,abs(w.z-.72)-.10);
    vec3 L = richte(uLampe-uModell[3].xyz); c += uLampeFarbe*(9.*smoothstep(.9925,.997,dot(w,L)));
    // Lämpchen in einem Gitter über dem Stein: verschieden gross, warm und kühl, jedes funkelt in seinem Takt
    if (h > .10) {
      vec2 q = w.xz/(1.+h)*4.6+vec2(.37,.21), id = floor(q); uvec2 u = uvec2(ivec2(id)+64); uint n = u.x*73856093u^u.y*19349663u; n = (n^(n>>13))*1274126177u; n ^= n>>16; vec3 z = vec3(n&1023u,(n>>10)&1023u,(n>>20)&1023u)/1023.;
      float gr = .07+.11*z.x*z.x, l = distance(fract(q),.24+.52*z.yz); c += mix(vec3(24.,19.5,14.),vec3(17.,20.,25.),z.z)*step(.46,z.y)*smoothstep(gr,gr*.55,l)*(.72+.28*sin(uZeit*(1.4+2.2*z.x)+z.z*40.))*smoothstep(.10,.2,h);
    }
    return c;
  }
  // Goldene Rutilnadeln: feste Strecken im Stein. Rückgabe Deckung und Helligkeit
  vec2 nadeln(vec3 p, vec3 d, float t){
    float da = 0., hell = 0.;
    for (int i=0;i<15;i++){ float k = float(i); vec3 z = fract(sin(vec3(k*12.99,k*78.23,k*37.72)+vec3(1.3,2.1,.7))*43758.545)-.5, r = richte(vec3(1.,(z.z)*.55,(z.x)*.9)), a = z*vec3(.4,.7,1.5)*uEin[0].w;
      vec3 n = cross(d,r); float l = max(dot(n,n),1e-4), ab = abs(dot(a-p,n))/sqrt(l), s = dot(cross(a-p,r),n)/l; float g = smoothstep(.13,.05,ab)*step(0.,s)*step(s,t); da = max(da,g); hell += g*(.5+.5*abs(z.y*2.)); }
    return vec2(da,min(hell,1.));
  }
  vec3 lichtweg(vec3 o, vec3 V, vec3 N, mat3 M3, int spruenge){
    float nv = clamp(dot(N,V),0.,1.), F0 = hoch2((uBrech.x-1.)/(uBrech.x+1.)), F = F0+(1.-F0)*pow(1.-nv,5.); vec3 bild = vec3(0.), k3 = vec3(1.);
    vec3 nf = vec3(uBrech.x-uBrech.y*.5, uBrech.x, uBrech.x+uBrech.y*.5);
      vec3 d = refract(-V,N,1./uBrech.x), p = o; bild = F*saal(M3*reflect(-V,N)); k3 = vec3(1.-F); float weg = 0.;
      for (int r=0;r<spruenge;r++){
        float t = 1e9; int j = 0; for (int i=0;i<uEbN;i++){ float a = dot(uEb[i].xyz,d); if (a > 1e-5) { float s = (uEb[i].w-dot(uEb[i].xyz,p))/a; if (s < t) { t = s; j = i; } } }
        t = max(t,0.); vec3 q = p+d*t, ab = uAbs;
        if (uZweiArt == 1) ab = mix(uAbs,uAbs2,smoothstep(-1.4,1.4,p.x+d.x*t*.5)); else if (uZweiArt == 2) ab = mix(uAbs,uAbs2,hoch2(d.x)*.85); else if (uZweiArt == 3) ab = mix(uAbs2,uAbs,smoothstep(.45,.62,length((p+d*t*.5).xz)/uEin[0].w));
        k3 *= exp(-ab*t);
        if (uZweiArt < 3 && uNadeln < .5) for (int i=0;i<uEinN;i++){ vec3 z = uEin[i].xyz-p; float s = clamp(dot(z,d),0.,t), l = distance(z,d*s); float g = smoothstep(uEin[i].w,uEin[i].w*.35,l+(R((p+d*s)/2.3).a-.5)*uEin[i].w*1.5); bild += k3*g*.05; k3 *= 1.-.62*g; }
        if (uNadeln > .5 && r < 3) { vec2 g = nadeln(p,d,t); bild += k3*g.x*vec3(1.25,.70,.20)*(.35+.65*g.y); k3 *= 1.-.85*g.x; }
        vec3 e = uEb[j].xyz; float c = dot(e,d), mj = mod(mattVon(j),2.);
        if (mj > .02) { bild += k3*mj*(.30+.25*max((M3*e).y,0.)); k3 *= 1.-.72*mj; }
        vec3 z = 1.-nf*nf*(1.-c*c), fr = vec3(1.);
        for (int f=0;f<3;f++) if (z[f] > 0.) { float ct = sqrt(z[f]), rs = (nf[f]*c-ct)/(nf[f]*c+ct), rp = (c-nf[f]*ct)/(c+nf[f]*ct); fr[f] = (rs*rs+rp*rp)*.5; vec3 a = d*nf[f]+e*(ct-nf[f]*c); bild[f] += k3[f]*(1.-fr[f])*saal(M3*a)[f]; }
        k3 *= fr; if (max(k3.r,max(k3.g,k3.b)) < .015) break; d = reflect(d,e); p = q;
      }
      return bild+k3*.16;
  }
  void main(){
    mat3 M3 = mat3(uModell); vec3 P = vP, o = vL, V = richte(transpose(M3)*(uAuge-uModell[3].xyz)-o), A = vec3(0.); int w = 0; float nah = -1e9, zweit = -1e9;
    for (int i=0;i<uEbN;i++){ float q = dot(uEb[i].xyz,o)-uEb[i].w; if (q > nah) { zweit = nah; nah = q; w = i; } else if (q > zweit) zweit = q; }
    vec3 N = uEb[w].xyz; float ma = mattVon(w), an = step(1.5,ma)*.45+step(3.5,ma)*.55; ma = mod(ma,2.);
    if (uGeist > .5) {                                 // Umriss des Rohsteins beim Planen
      float k = -zweit, fw = fwidth(k), linie = 1.-smoothstep(.04,.10+fw*1.3,k), rand = pow(1.-abs(dot(N,V)),2.5);
      if (uEbN == 0) { linie = 0.; float q = max(1.-abs(dot(richte(vN),richte(uAuge-vP))),0.); rand = 2.6*pow(q,2.2)+.25; }
      vec3 f = mix(vec3(.75,.86,1.),exp(-uAbs*9.),.5); aus = vec4(f*(linie*(gl_FrontFacing?.36:.13)+rand*.10+.012)*uGeist,0.); return;
    }
    vec3 bild = vec3(0.); float nv = clamp(dot(N,V),0.,1.);
    vec3 dx = dFdx(vL), dy = dFdy(vL), Vw = richte(uAuge-P); float pix = length(dx)+length(dy), front = 0., st = log2(max(pix,1e-4)*32.), rz = length(vec2(dFdx(zweit),dFdy(zweit)));
    #ifdef MATT
    // Beim Polieren wandert eine Front über die Facette: davor matt, dahinter blank, dazwischen Schaum vom Poliermittel
    if (uWisch > .5 && ma > .001 && ma < .999) {
      vec3 t = richte(cross(N,vec3(.31,.74,.60))); float feld = .5+.45*dot(o,t)/uMass+(RL(o/7.+.2,st-2.8).a-.5)*1.1+(RL(o/2.1,st-1.).a-.5)*.22, g = (1.-ma)*1.5-.25;
      front = 1.-smoothstep(0.,.07,abs(feld-g)); ma = smoothstep(g-.02,g+.05,feld);
    }
    #endif
    if (ma < .98) { for (int m=0;m<uMehr;m++) { vec2 v = uMehr < 2 ? vec2(0.) : vec2(float(m&1)-.5+(float(m>>1)-.5)*.35,float(m>>1)-.5-(float(m&1)-.5)*.35)*.62; bild += lichtweg(o+dx*v.x+dy*v.y,V,N,M3,uSpruenge); } bild /= float(uMehr); }
    #ifdef MATT
    // Matte Flächen: feine Schleifspuren, die Farbe schimmert durch
    if (ma > .01) {
      // Geschliffen ist nicht poliert: Riefen in Laufrichtung der Scheibe, dahinter das Licht aus dem Stein, weich gestreut wie durch Milchglas
      vec3 t = richte(cross(N,vec3(.2,.9,.37))), bt = cross(N,t); float lauf = dot(o,t), quer = dot(o,bt), nr = float(w)*.373, fein = clamp(1.5-pix*5.,0.,1.);
      vec4 r1 = RL(o/7.+.4,st-2.8), s1 = RL(vec3(lauf/26.,quer/1.7,nr),st-.8), s2 = RL(vec3(lauf/38.+.3,quer/.55,nr+.4),st+.9); float spur = (s1.a-.5)*.42+(s2.a-.5)*.75*fein;
      vec3 nl = richte(N+bt*spur*.42-(r1.rgb*2.-1.)*.05), nw = M3*nl, ton = mix(exp(-uAbs*5.5),vec3(1.),.09), innen = vec3(0.);
      if (uSpruenge > 4) { for (int m=0;m<2;m++) { vec3 j = RL(o*.83+vec3(float(m)*.27,.1,float(m)*.61),0.).rgb*2.-1.; innen += min(lichtweg(o,V,richte(N+j*mix(.62,.34,uNass)+bt*spur*.3),M3,4),vec3(5.)); } innen *= .5; } else innen = ton*uUm[3]*.6;
      vec3 m = beleuchte(P, nw, ton*(.13+.05*s1.a+.05*s2.a), mix(.56,.34,uNass), 0., 1., .5)+innen*mix(.74,.92,uNass)+ton*uUm[3]*.05;
      // Einzelne Körner blitzen, und an den Kanten bricht das Licht heller durch
      float blitz = smoothstep(.80,.86,RL(o*1.37+.3,st+.4).a)*pow(max(dot(richte(uLampe-P+Vw*length(uLampe-P)),richte(nw+(RL(o*2.1,st+1.).rgb*2.-1.)*.5)),0.),24.); m += uLampeFarbe*blitz*2.4*fein;
      m += ton*smoothstep(.10+pix,.01,-zweit)*.16; bild = mix(bild, m, smoothstep(0.,1.,ma));
    }
    if (front > 0.) bild = mix(bild, vec3(.80,.84,.86)*(uUm[3]*.9+uLampeFarbe*.42*max(dot(M3*N,richte(uLampe-P)),.15)), front*.62)+uLampeFarbe*front*front*.5*RL(o/1.1,st).a;
    // Wasserfilm: Rinnsale laufen über den Stein, ihre Buckel fangen die Lampe
    if (uNass > .01) {
      vec4 n1 = R(vec3(P.x/11.,P.y/30.+uZeit*.62,P.z/11.)), n2 = R(vec3(P.x/4.,P.y/9.+uZeit*1.3,P.z/4.)); float f = smoothstep(.44,.62,n1.a*.7+n2.a*.3)*uNass;
      vec3 nf = richte(M3*N+(n1.rgb*2.-1.)*.42+(n2.rgb*2.-1.)*.24), rf = reflect(-Vw,nf), L = richte(uLampe-P); float fr = .03+.97*pow(1.-max(dot(nf,Vw),0.),5.);
      bild += f*(uLampeFarbe*(1.1*pow(max(dot(rf,L),0.),220.)+.07*pow(max(dot(rf,L),0.),12.))+fr*mix(uUm[2],uUm[3]*1.5+uUm[4]*.4*smoothstep(.1,.4,rf.y),smoothstep(-.2,.7,rf.y)));
    }
    if (an > 0.) {
      float dick = max(1.5,.020*uMass/max(pix,1e-4)), rand = smoothstep(dick,dick*.35,-zweit/max(rz,1e-4)), hof = smoothstep(.12*uMass,0.,-zweit); vec3 k = uKante.rgb*uKante.rgb; bild = mix(bild,k*1.7,min(1.,uKante.a*an*rand*1.5)); bild += k*uKante.a*an*(hof*hof*.16+.05);
    }
    #endif
    if (uGlimmer >= 0.) { float g = exp(-hoch2((dot(o,vec3(.62,.35,.6))+dot(N,vec3(.7,.2,.5))*uMass*.35-mix(-2.2,2.2,uGlimmer)*uMass)/(uMass*.16))); bild = bild*(1.+2.6*g)+vec3(1.,.93,.80)*g*.22; }
    bild += vec3(1.,.8,.5)*uSchein*pow(1.-nv,2.5)*.6;
    schluss(bild, P);
  }
  #endif

  #ifdef DING
  uniform float uGips, uRau, uDreh, uFeucht; uniform vec3 uVersatz; uniform vec4 uBrei; uniform mat4 uModell;
  // Glanz auf feinen Rillen, die rund um die Achse laufen: ein heller Fächer statt eines Punkts
  float faecher(vec3 T, vec3 V, vec3 L, float n){ float k = dot(T,richte(L+V)); return pow(max(1.-k*k,0.),n); }
  void main(){
    vec3 P = vP, N = richte(vN); vec3 alb = linear(vF.rgb); float rau = .6, met = 0.; vec3 glut = vec3(0.); int w = int(vF.a*255.+.5);
    if (uGips > .5 && uSonne > .5) {                   // Felsbrocken: gleiches Gestein wie an der Stelle, wo er herkommt
      float im; vec3 n0 = vec3(0.,.4,.9); alb = fels(vL+uVersatz, vF.w*.8, n0, im, rau); N = richte(N+(n0-vec3(0.,.4,.9))*.8);
    } else if (uGips > .5) {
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
      vec4 c = R(vL/7.), d = R(vL/1.9); alb *= .82+.3*c.a; alb = mix(alb, uStaubF*.8, smoothstep(.6,.75,c.a)*.18); rau = .5+.2*c.a; N = richte(N-(d.rgb*2.-1.)*.06);
    } else if (w == 7 || w == 8) {                     // Schleifmaschine: 8 gedrehtes Messing, 7 Stahl mit Diamantkorn
      vec3 ax = richte(uModell[1].xyz), rel = P-uModell[3].xyz, V = richte(uAuge-P), L = richte(uLampe-P); float hoch = dot(rel,ax); vec3 rad = rel-ax*hoch; float ra = length(rad); rad /= max(ra,1e-3); vec3 T = cross(ax,rad);
      vec3 q = vec3(atan(vL.z,vL.x)*2.2,hoch/9.,ra/9.); vec4 k = R(vL/6.); float still = 1.-uDreh, eben = smoothstep(.5,.9,abs(dot(N,ax)));
      float ri = R(vec3(ra/3.1,hoch/3.1,.31)).a, rf = R(vec3(ra/.9,hoch/.9,.77)).a, fl = mix(.5,k.a,still);
      met = 1.; alb *= (.70+.55*ri)*(.82+.36*fl); rau = mix(.30,.40,rf); N = richte(N+mix(ax,rad,eben)*(rf-.5)*.22+mix(ax,rad,eben)*(ri-.5)*.10);
      float sch = schatten(P,N); glut += alb*uLampeFarbe*sch*(faecher(T,V,L,60.)*.85+faecher(T,V,L,9.)*.20)*smoothstep(-.1,.35,dot(N,L))*(.45+1.1*rf);
      glut += alb*uUm[4]*uFenster*faecher(T,V,uFenR,26.)*.9*(.5+rf)+alb*uUm[3]*.30*faecher(T,V,vec3(0.,1.,0.),6.);
      if (w == 7) {                                    // Diamantkorn glitzert, solange die Scheibe steht. Im Lauf verschmiert es zu Bahnen
        vec3 z = R(vL*1.3).rgb*2.-1.; glut += uLampeFarbe*sch*smoothstep(.77,.84,R(vL*1.9).a)*pow(max(dot(richte(N+z*.6),richte(L+V)),0.),18.)*still*3.;
        alb *= .72; alb = mix(alb, uBrei.rgb*.8, uBrei.a*.55*smoothstep(.38,.62,R(vec3(ra/7.-uZeit*.9,hoch/6.,.5)).a));
      }
      if (uFeucht > .01) {                             // Wasser: ein Film, der nach aussen gezogen wird und am Rand Perlen bildet
        vec3 e1 = richte(cross(ax,vec3(.31,.17,.93))), e2 = cross(ax,e1); float wi = atan(dot(rel,e2),dot(rel,e1))/6.28318; vec4 s1 = R(vec3(ra/18.-uZeit*1.9,wi*9.+ra*.05,hoch/6.+.2)), s2 = R(vec3(ra/6.-uZeit*2.6,wi*23.+ra*.09,hoch/2.4+.6));
        float film = uFeucht*(w == 8 ? .4 : 1.)*smoothstep(.22,.80,s1.a*.65+s2.a*.35); vec3 nw = richte(N+(s1.rgb*2.-1.)*.20+(s2.rgb*2.-1.)*.16), r = reflect(-V,nw); float fr = .04+.96*pow(1.-max(dot(nw,V),0.),5.), sp = max(dot(r,L),0.);
        glut += film*(uLampeFarbe*sch*(1.5*pow(sp,140.)+.10*pow(sp,10.))+min(fr,.22)*(uUm[3]*.8+uUm[4]*.35*smoothstep(.0,.5,r.y))+uUm[4]*.16*pow(max(dot(r,uFenR),0.),30.)); alb = mix(alb, alb*.86+uBrei.rgb*uBrei.a*.14, film);
      }
      glut = min(glut,vec3(1.9));
    } else if (w == 10) {                              // Polierleder: weich, in Ringen glatt gelaufen, darauf verriebene Paste
      vec3 ax = richte(uModell[1].xyz), rel = P-uModell[3].xyz; float hoch = dot(rel,ax); vec3 rad = rel-ax*hoch; float ra = length(rad); rad /= max(ra,1e-3); vec3 T = cross(ax,rad), V = richte(uAuge-P), L = richte(uLampe-P);
      vec3 e1 = richte(cross(ax,vec3(.31,.17,.93))), e2 = cross(ax,e1); float wi = atan(dot(rel,e2),dot(rel,e1))/6.28318, still = 1.-uDreh; vec4 r1 = R(vec3(ra/7.,wi*2.+uZeit*.7,.3)), r2 = R(vec3(ra/1.6,wi*3.+uZeit*1.1,.7)), k = R(vL/5.);
      float eben = smoothstep(.4,.9,abs(dot(N,ax))), lauf = exp(-hoch2((ra-34.)/5.)), paste = eben*smoothstep(.46,.74,r1.a*.6+r2.a*.4+lauf*.16)*(.35+.65*uBrei.a); alb *= (.40+.34*r2.a)*(.9+.3*k.a*still); alb = mix(alb,vec3(.66,.72,.66),paste*.62);
      rau = .80-(.30*lauf+.12*paste)*eben; N = richte(N+rad*(r2.a-.5)*.16*eben); glut += eben*alb*uLampeFarbe*schatten(P,N)*(faecher(T,V,L,14.)*.30+faecher(T,V,L,60.)*.35*lauf)*smoothstep(-.1,.35,dot(N,L));
    } else if (w == 9) {                               // Kittlack: zähe, glänzende Tropfen, dunkelrot durchscheinend
      vec4 c = R(vL/9.), d = R(vL/3.4+.3); alb *= .7+.6*c.a; rau = .24+.10*d.a; N = richte(N-(c.rgb*2.-1.)*.16-(d.rgb*2.-1.)*.05); vec3 L = richte(uLampe-P); glut += linear(vF.rgb)*(uLampeFarbe*.22*max(dot(N,L)*.5+.5,0.)+uUm[3]*.5)*(.4+.8*c.a);
    } else if (w == 6) {                               // Edelmetall, blank
      vec4 c = R(vL/4.); met = 1.; rau = uRau*(.85+.3*c.a); N = richte(N-(c.rgb*2.-1.)*.02);
    } else {
      vec4 c = R(P/2.2), d = R(P/31.); alb *= .7+.35*c.a+.35*d.a; rau = 1.; N = richte(N-(c.rgb*2.-1.)*.35);
    }
    float ao = verdeckung(P, N);
    if (w == 4 && uVolDa < .5 && uGips < .5) ao *= .8;
    vec3 f = beleuchte(P, N, alb, rau, met, ao, 0.)+glut; if (w == 7 || w == 8) f = min(f,vec3(2.5)); schluss(f, P);     // blankes Messing soll glänzen, aber keine Sterne werfen
  }
  #endif

  #ifdef SPLITTER
  uniform vec3 uSplitter[2];
  void main(){
    vec3 P = vP, N = richte(vN); vec4 c = R(P/5.);
    float ao = mix(.55,1.,smoothstep(0.,2.5,P.y))*verdeckung(P+vec3(0.,1.2,0.), vec3(0.,1.,0.));
    schluss(beleuchte(P, normalize(N-(c.rgb*2.-1.)*.3), mix(uSplitter[0],uSplitter[1],step(.5,vF.a))*(.95+.25*c.a), .95, 0., ao, 0.), P);
  }
  #endif

  #ifdef GELAENDE
  uniform float uStaubTisch;
  void main(){
    vec3 P = vP, N = richte(vN), f; float weg = distance(P,uAuge);
    if (vF.a > .75) {                                  // Gras und Edelweiss, am Strand auch Treibholz, Schalen, Seesterne
      vec3 alb = linear(vF.rgb)*(.8+.4*R(P/7.).a); if (!gl_FrontFacing) N = -N;
      #ifdef STRAND
      N = richte(N-(R(P/2.7).rgb*2.-1.)*.25); f = beleuchte(P, N, alb*(.8+.35*R(P/1.6).a), .7, 0., verdeckung(P,vec3(0.,1.,0.)), .25);
      #else
      N = richte(N+vec3(0.,.7,0.)); f = beleuchte(P, N, alb, .85, 0., 1., .5);
      #endif
    }
    #ifdef STRAND
    else {
      vec3 G = N, alb; float rau, ao = verdeckung(P,vec3(0.,1.,0.));
      if (vF.a > .25) {                                // Stein: rau, unten nass und grün, dazwischen Seepocken
        vec4 a = R(P/31.+vF.r*3.), b = R(P/9.+.4), c = R(P/2.6+.2); float d = P.y-uMeer; alb = mix(uFels[5],uFels[4],clamp(vF.r*.55+a.a*.6+(b.a-.5)*.5-.05,0.,1.))*(.72+.55*c.a); rau = .85;
        float kl = abs(R(P/17.+.6).a-.5); alb *= 1.-.45*(1.-smoothstep(.01,.03+fwidth(kl),kl)); N = richte(N-(b.rgb*2.-1.)*.4-(c.rgb*2.-1.)*.35);
        float algen = smoothstep(9.,2.,d+(a.a-.5)*14.)*smoothstep(.42,.6,b.a*.6+c.a*.4)*smoothstep(-.1,.5,G.y); alb = mix(alb, uFels[6]*(.6+1.1*c.a), algen*.85);
        float pocken = smoothstep(.62,.70,R(P/3.4+.8).a)*smoothstep(1.,5.,d)*smoothstep(15.,7.,d+(a.a-.5)*10.); alb = mix(alb, vec3(.55,.52,.46)*(.7+.5*c.a), pocken*.8);
        float nass = smoothstep(7.,2.,d+(b.a-.5)*5.); alb *= mix(1.,.55,nass); rau = mix(rau,.26,nass); ao *= .55+.45*smoothstep(-.6,.6,G.y);
      } else {
        alb = sand(P, 1., N, rau); spuelsaum(P, G, alb, rau, N); float db = length(max(abs(P.xz)-vec2(56.,41.),0.));
        alb = mix(alb, uFels[1]*1.15, uVolDa*uStaubTisch*.55*exp(-db/15.)*smoothstep(.45,.7,.55*R(P/19.+.55).a+.45*R(P/5.3).a+.1*uStaubTisch));   // ausgeworfener feuchter Sand
      }
      f = beleuchte(P, N, alb, rau, 0., ao, .1);
      // Lichtnetze unter Wasser
      float t = uZeit*.35, tief = uMeer-P.y; if (tief > 0.) { float n = 1.-abs(R(vec3(P.xz/27.+vec2(t*.05,-t*.04),t*.21)).a-R(vec3(P.zx/23.-vec2(t*.06,t*.03),t*.17+.5)).a)*4.6; f *= 1.+1.5*pow(max(n,0.),6.)*smoothstep(0.,4.,tief)*exp(-tief/30.); }
    }
    f = mix(f, vec3(.62,.74,.86), .6*smoothstep(420.,1000.,dahinter(weg))); schluss(f, P); return;
    #else
    else {
      vec3 G = N; float im, rau; vec4 b = R(P/19.+.55), c = R(P/5.3);
      vec3 alb = fels(P, .85, N, im, rau); bewuchs(P, G, 1., alb, rau, N);
      float db = length(max(abs(P.xz)-vec2(56.,41.),0.));
      float st = uVolDa*uStaubTisch*smoothstep(.72,.93,G.y)*exp(-db/22.)*smoothstep(.32,.72,.55*b.a+.45*c.a+.12*uStaubTisch); alb = mix(alb, uStaubF*.9, clamp(st,0.,.8));
      float ao = verdeckung(P,vec3(0.,1.,0.))*mix(.55,1.,smoothstep(-40.,-2.,P.y));
      f = beleuchte(P, N, alb, rau, 0., ao, 0.);
    }
    #endif
    f = mix(f, vec3(.42,.55,.72), .55*smoothstep(420.,1150.,dahinter(weg))+.35*smoothstep(-20.,-260.,P.y));
    schluss(f, P);
  }
  #endif

  #ifdef WASSER
  /* Wasserfläche. vN: Abstand zum nächsten Stein und Tiefe. Klar im Flachen, farbig in der Tiefe, Schaum an der Kante */
  void main(){
    vec3 P = vP; float t = uZeit, s = schwall(P.x,t), tief = vN.y+s, weit = distance(P,uAuge); vec4 g = R(vec3(P.xz/47.,.3+t*.01));
    if (tief+(g.a-.5)*1.4 < 0.) discard; float ruhe = smoothstep(0.,9.,tief);
    vec3 a = R(vec3(P.x/61.+t*.012,P.z/43.+t*.030,t*.031)).rgb*2.-1., b = R(vec3(P.x/23.-t*.021,P.z/17.+t*.044,t*.052+.4)).rgb*2.-1., c = R(vec3(P.xz/7.3+vec2(t*.03,t*.07),t*.09)).rgb*2.-1.;
    float nahe = smoothstep(420.,130.,weit), ph = P.z*.115+t*1.05+6.*g.a+P.x*.012+3.*R(vec3(P.xz/210.,.6)).a, dn = sin(ph)*nahe; vec2 n = (a.xy*.34+b.xy*.30*clamp(1.6-weit/900.,.2,1.)+c.xy*.13*clamp(1.4-weit/420.,0.,1.))*(.22+.78*ruhe); n.y += .10*cos(ph)*ruhe*nahe; vec3 N = richte(vec3(n.x,1.,n.y)), V = richte(uAuge-P), L = richte(uLampe-uLampeZiel);
    float fr = .02+.98*pow(1.-max(dot(N,V),0.),5.), sch = schatten(P,vec3(0.,1.,0.)); vec3 sp = reflect(-V,N), himmel = mix(vec3(.62,.76,.90),vec3(.20,.42,.78),smoothstep(.0,.9,sp.y));
    vec3 f = mix(uWasser[0],uWasser[1],1.-exp(-max(tief-3.,0.)/34.))*(uUm[3]*.75+uLampeFarbe*.34*mix(.6,1.,sch)); float deckt = 1.-exp(-tief/24.);
    f += uWasser[0]*uLampeFarbe*.16*pow(max(dn,0.),3.)*ruhe;
    float blitz = pow(max(dot(N,richte(L+V)),0.),420.); vec3 glanz = himmel*fr+uLampeFarbe*blitz*9.*sch;
    // Schaum: an der auflaufenden Kante, als Netz dahinter und rund um Steine
    float net = abs(R(vec3(P.xz/15.+a.xy*.10,t*.03)).a-.5)*2., net2 = abs(R(vec3(P.zx/6.4+b.xy*.08,t*.05+.3)).a-.5)*2., blasen = R(vec3(P.xz/2.1,t*.05)).a;
    float kante = smoothstep(2.6,.2,tief+(blasen-.5)*1.6), streif = smoothstep(9.,2.,tief)*smoothstep(.24,.05,min(net,net2*1.2))*(.5+.5*sin(t*.52+P.x*.013)), stein = smoothstep(5.,.5,vN.x+(g.a-.5)*8.+s*1.2)*smoothstep(.42,.08,min(net,net2))*smoothstep(-9.,-3.,vN.x), brech = smoothstep(.80,.98,sin(tief*.42+t*.55+1.7*g.a))*smoothstep(16.,9.,tief)*smoothstep(3.,8.,tief)*smoothstep(.40,.12,min(net,net2));
    float schaum = clamp(max(max(kante*.92,streif*.75),max(stein*.8,brech*.7)),0.,1.)*(.72+.45*blasen); schaum = min(schaum,1.);
    vec3 weiss = vec3(.86,.88,.88)*(uUm[1]*1.6+uLampeFarbe*.42*mix(.35,1.,sch));
    f = f*deckt+glanz; float al = max(deckt,min(fr*1.2,1.)); f = mix(f, weiss, schaum); al = mix(al,1.,schaum);
    float dunst = .85*smoothstep(500.,1500.,dahinter(weit)); f = mix(f, vec3(.50,.66,.80), dunst); al = mix(al,1.,dunst);
    f = clamp(f,vec3(0.),vec3(40.)); f /= 1.+max(f.r,max(f.g,f.b)); aus = vec4(f*(al > .99 ? 1. : 1.),al);
  }
  #endif

  #if defined(HIMMEL) && defined(STRAND)
  in vec2 vU; uniform vec3 uVor, uRechtsT, uObenT;
  float r3(vec3 p){ return textureLod(uRausch, p, 0.).a; }
  void main(){
    vec2 e = vU*2.-1.; vec3 d = normalize(uVor+uRechtsT*e.x+uObenT*e.y), L = normalize(uLampe-uLampeZiel); float w = atan(d.x,-d.z), h = d.y/max(length(d.xz),.05);
    vec3 dunst = vec3(.66,.79,.90), c = mix(dunst, vec3(.14,.36,.74), pow(clamp(h*.95,0.,1.),.55));
    float wo = r3(vec3(d.xz/max(d.y+.10,.05)*.07,.2))*.6+r3(vec3(d.xz/max(d.y+.10,.05)*.22,.7))*.4; c = mix(c, vec3(1.08,1.06,1.03), smoothstep(.54,.76,wo)*.8*smoothstep(.01,.16,h));
    float so = max(dot(d,L),0.); c += uLampeFarbe*(pow(so,900.)*6.+pow(so,20.)*.2);
    float insel = .035*smoothstep(.45,.75,r3(vec3(w*.31+.2,.4,.6)))*(.6+.6*r3(vec3(w*1.7,.1,.9))); if (h > 0. && h < insel) c = mix(vec3(.20,.27,.27), dunst, .62);
    if (h < 0.) { vec2 g = d.xz/max(-d.y,.02); float wl = r3(vec3(g.x*.5,g.y*1.6+uZeit*.01,uZeit*.012))-.5; c = mix(uWasser[1]*(uUm[3]+uLampeFarbe*.36), dunst*.86, clamp(exp(h*5.)*.8,0.,1.)); c *= 1.+wl*.5; c += uLampeFarbe*pow(max(dot(reflect(d,normalize(vec3(wl*.35,1.,wl*.3))),L),0.),60.)*.5; }
    schluss(c, uAuge+d*2400.); aus.a = .74;
  }
  #elif defined(HIMMEL)
  in vec2 vU; uniform vec3 uVor, uRechtsT, uObenT;
  float r3(vec3 p){ return textureLod(uRausch, p, 0.).a; }
  float grat(float w, float s, float h){ return r3(vec3(w*.23+s,.2,h))*.62+r3(vec3(w*.61+s,.5,h))*.26+r3(vec3(w*1.7+s,.7,h))*.12; }
  void main(){
    vec2 e = vU*2.-1.; vec3 d = normalize(uVor+uRechtsT*e.x+uObenT*e.y), L = normalize(uLampe-uLampeZiel); float w = atan(d.x,-d.z), h = d.y/max(length(d.xz),.05);
    vec3 dunst = vec3(.50,.63,.80), c = mix(vec3(.62,.76,.94), vec3(.10,.27,.62), pow(clamp(h*1.1,0.,1.),.6));
    float wo = r3(vec3(d.xz/max(d.y+.16,.05)*.09,.4))*.6+r3(vec3(d.xz/max(d.y+.16,.05)*.27,.8))*.4; c = mix(c, vec3(1.05), smoothstep(.52,.78,wo)*.75*smoothstep(.0,.2,h));
    float so = max(dot(d,L),0.); c += uLampeFarbe*(pow(so,900.)*6.+pow(so,24.)*.22);
    // Bergketten, hinten blass, vorn dunkel, mit Schnee auf den Höhen
    for (int i=0;i<4;i++){
      float n = float(i), k = grat(w*(1.+n*.35), n*.37+.11, .13+n*.21), kamm = mix(.03,-.40,n/3.)+k*mix(.34,.30,n/3.);
      float unter = kamm-h; if (unter < 0.) continue;
      float falte = r3(vec3(w*(2.2+n), h*(2.6+n)+w*.7, n*.3)), licht = .62+.75*smoothstep(.35,.65,falte)*(.5+.5*L.y);
      vec3 stein = mix(vec3(.24,.26,.29), vec3(.10,.15,.09), n/3.)*licht; float schnee = smoothstep(.115,.02,unter+(falte-.5)*.13)*step(n,1.5)*(1.-n*.35);
      stein = mix(stein, vec3(.92,.95,1.02)*(.6+.5*licht), schnee); c = mix(stein, dunst, mix(.46,.10,n/3.));
    }
    // Talboden mit Wald, Wiesen und See
    if (h < -.28) {
      vec2 g = d.xz/max(-d.y,.05); float f1 = r3(vec3(g*.55,.2)), f2 = r3(vec3(g*2.1,.6)), see = smoothstep(.60,.63,r3(vec3(g*.27+.31,.9)));
      vec3 tal = mix(vec3(.055,.095,.045), vec3(.20,.27,.09), smoothstep(.42,.56,f1*.65+f2*.35)); tal = mix(tal, vec3(.30,.27,.17), smoothstep(.70,.76,f2)*.5);
      tal = mix(tal, vec3(.16,.36,.46), see); c = mix(c, mix(tal*(.8+.5*L.y), dunst*.8, .30), smoothstep(-.28,-.42,h));
    }
    schluss(c*.92, uAuge+d*2400.); aus.a = .80;        // weniger unscharf als gerechnet, damit man die Berge erkennt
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
  in vec2 vE; in vec3 vP; in vec4 vA; uniform vec3 uLampe, uLampeFarbe, uWolke, uTon; uniform vec4 uBogen; uniform float uSonne; uniform mat4 uSchattenMat; uniform sampler2DShadow uSchatten; uniform sampler3D uRausch; out vec4 aus;
  void main(){
    float r = length(vE); if (r>1.) discard;
    if (vA.w > 4.5) {                                  // Tiefenbogen um den Stein: von unten links herauf bis über die Mitte
      float px = fwidth(r)*1.1, w = mod(3.98-atan(vE.y,vE.x),6.28318), u = w/2.7925, p = vA.z; if (u > 1.6) u -= 2.25;
      float in1 = smoothstep(-.004,.004,u)*smoothstep(1.004,.996,u), linie = smoothstep(.0035+px,.0035-px*.3,abs(r-.80)); vec3 warm = vec3(1.,.74,.40), gruen = vec3(.34,1.,.76), rot = vec3(1.,.26,.12), f = uBogen.w < 1. ? mix(warm,gruen,uBogen.w) : mix(gruen,rot,uBogen.w-1.);
      vec3 c = vec3(.92,.86,.74)*linie*.20*in1; float tk = abs(fract(u*30.+.5)-.5)/30.*2.7925*r, gr = step(abs(fract(u*5.+.5)-.5),.05); c += vec3(.92,.86,.74)*smoothstep(.0022+px,.0022-px*.3,tk)*smoothstep(.812-px,.812,r)*smoothstep(.826+.014*gr+px,.826+.014*gr,r)*(.22+.16*gr)*in1;
      float zone = smoothstep(uBogen.x-.004,uBogen.x+.004,u)*smoothstep(uBogen.y+.004,uBogen.y-.004,u); c += gruen*zone*(smoothstep(.0085+px,.0085-px,abs(r-.80))*(.55+.8*uBogen.z)+exp(-abs(r-.80)*46.)*(.16+.5*uBogen.z));
      c += rot*in1*smoothstep(uBogen.y,uBogen.y+.01,u)*linie*.55;
      c += f*in1*step(u,p)*exp(-(p-u)*3.2)*(smoothstep(.0055+px,.0055-px*.5,abs(r-.80))*.9+exp(-abs(r-.80)*60.)*.28);
      float a = 3.98-p*2.7925, d = length(vE-vec2(cos(a),sin(a))*.80); c += step(.002,p)*mix(f,vec3(1.),.55*exp(-d*d*5000.))*(exp(-d*d*4200.)*1.5+exp(-d*34.)*.55);
      float ring = .80+.19*(1.-uBogen.z); c += mix(warm,gruen,.8)*exp(-abs(r-ring)*(26.+60.*uBogen.z))*uBogen.z*uBogen.z*.55;
      c *= max(vA.x,uBogen.z*.6); aus = vec4(c,clamp(max(c.r,max(c.g,c.b))*1.1,0.,.9)); return;
    }
    if (vA.w > 3.5) {                                  // Sprühnebel
      float n = texture(uRausch, vec3(vE*.30+vA.z, vA.y*.07)).a, a = vA.x*pow(max(1.-r,0.),1.5)*smoothstep(.25,.7,n+.18); vec3 c = vec3(.80,.86,.92)*(uLampeFarbe*.30+vec3(.16,.18,.22)); c /= 1.+max(c.r,max(c.g,c.b)); aus = vec4(c*a,a); return;
    }
    if (vA.w > 2.5) {                                  // Wassertropfen: eine kleine Linse, die das Fenster und die Lampe verkehrt herum zeigt
      vec2 q = vE*vec2(vA.z,1.); float l = length(q); if (l > 1.) discard; float c1 = cos(vA.y), s1 = sin(vA.y), h = sqrt(1.-l*l); vec3 n = vec3(mat2(c1,s1,-s1,c1)*q,h);
      float rand = pow(1.-h,2.6); vec3 c = mix(vec3(.05,.06,.07),vec3(.42,.50,.60),smoothstep(.35,-.85,n.y+n.x*.3))+vec3(.34,.42,.52)*rand; c += uLampeFarbe*(9.*pow(max(dot(n,vec3(-.42,.66,.62)),0.),90.)+1.3*pow(max(dot(n,vec3(.40,-.62,.67)),0.),22.));
      float a = (.26+.62*rand+min(.6,max(c.r,c.b)*.12))*vA.x*smoothstep(1.,.86,l); c = pow(c/(1.+max(c.r,max(c.g,c.b))),vec3(.4545)); aus = vec4(c*a,a); return;
    }
    if (vA.w > 1.5) {                                  // Strahlenkranz hinter einem besonderen Fund
      float w = atan(vE.y,vE.x), s1 = textureLod(uRausch, vec3(cos(w+vA.y)*.9,sin(w+vA.y)*.9,.3), 0.).a, s2 = textureLod(uRausch, vec3(cos(w-vA.y*1.6)*1.7,sin(w-vA.y*1.6)*1.7,.7), 0.).a;
      float g = pow(max(1.-r,0.),1.6)*(.25+1.9*smoothstep(.42,.8,s1)+1.1*smoothstep(.45,.85,s2)); aus = vec4(uTon*g*vA.x,0.); return;
    }
    if (vA.w > .5) {                                   // Funke
      float g = exp(-r*r*16.)+.6*exp(-abs(vE.x)*20.)*(1.-r)+.6*exp(-abs(vE.y)*20.)*(1.-r); vec3 bunt = clamp(abs(fract(vA.z+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.); aus = vec4(mix(vA.z > .001 ? bunt*bunt*1.2+.08 : vec3(1.,.6,.2),vec3(1.,.95,.8),exp(-r*r*26.))*g*vA.x,0.); return;
    }
    float n = texture(uRausch, vec3(vE*.42+vA.z, vA.z*3.1)).a, a = vA.x*pow(max(1.-r,0.),1.4)*smoothstep(.2,.75,n+(.6-r)*.45);
    vec4 q = uSchattenMat*vec4(vP,1.); float s = texture(uSchatten, q.xyz/q.w*.5+.5); vec3 L = uLampe-vP;
    vec3 c = uWolke*(uLampeFarbe*(.12+.62*s)*mix(90000./dot(L,L),1.,uSonne)*.55+vec3(.13,.13,.14)); c /= 1.+max(c.r,max(c.g,c.b));
    aus = vec4(c*a, a);
  }`;

  // Lichtflecken auf dem Tisch: iOrt = Mitte und halbe Länge, iArt = halbe Breite, Helligkeit, Anteil der Aufspaltung. Rot liegt vorn, Blau hinten
  const FLECK_V = `
  layout(location=0) in vec2 aE; layout(location=3) in vec4 iOrt; layout(location=4) in vec4 iArt; uniform mat4 uSicht; out vec2 vE; out vec4 vA; out vec2 vO;
  void main(){ vec2 u = iOrt.zw, q = vec2(-u.y,u.x)/max(length(u),1e-3)*iArt.x; vO = iOrt.xy+u*aE.x+q*aE.y; vE = aE; vA = iArt; gl_Position = uSicht*vec4(vO.x,.15,vO.y,1.); }`;
  const FLECK_F = `
  in vec2 vE, vO; in vec4 vA; uniform vec3 uTon; uniform sampler3D uRausch; out vec4 aus;
  void main(){
    float sp = vA.z*.62, k = texture(uRausch,vec3(vO/9.,vA.w)).a; vec3 x = (vec3(vE.x+sp,vE.x,vE.x-sp)+(k-.5)*.12)/(1.-sp);
    vec3 c = smoothstep(vec3(1.),vec3(.30),abs(x))*smoothstep(1.,.35,abs(vE.y+(k-.5)*.2))*mix(vec3(1.),uTon,.90)*vA.y*(.7+.6*k); c /= 1.6+max(c.r,max(c.g,c.b))*1.5; aus = vec4(c,0.);
  }`;
  // Überstrahlen: verkleinern (0 mit Schwelle, 1), vergrössern (2), Sterne vorbereiten (3) und ziehen (4)
  const GLUT_F = `
  in vec2 vU; uniform sampler2D uBild; uniform vec2 uPx, uWeg; uniform int uStufe; uniform float uSchwelle; uniform vec3 uAb[3]; out vec4 aus;
  vec4 hell(vec2 o){ vec4 t = texture(uBild,vU+o*uPx); float m = max(t.r,max(t.g,t.b)); if ((floatBitsToUint(t.r+t.g+t.b)&0x7f800000u) == 0x7f800000u) return vec4(0.,0.,0.,1.); vec3 c = t.rgb/max(.012,1.-m); float h = max(c.r,max(c.g,c.b)), s = smoothstep(uSchwelle,uSchwelle*2.4,h); if (uStufe == 3) s *= smoothstep(.34,.12,abs(t.a*2.-1.)); return vec4(min(c*s,vec3(48.)),1.)/(uStufe == 3 ? 1. : 1.+.25*h*s); }
  vec3 T(vec2 o){ return texture(uBild,vU+o*uPx).rgb; }
  void main(){
    vec3 c = vec3(0.);
    if (uStufe == 0 || uStufe == 3) { vec4 s = hell(vec2(-1.,-1.))+hell(vec2(1.,-1.))+hell(vec2(-1.,1.))+hell(vec2(1.,1.)); c = s.rgb/s.a;
      if (uStufe == 3) { vec3 um = hell(vec2(-9.,0.)).rgb+hell(vec2(9.,0.)).rgb+hell(vec2(0.,-9.)).rgb+hell(vec2(0.,9.)).rgb; c = min(max(c-um*.50,0.),vec3(16.)); } }
    else if (uStufe == 1) c = (T(vec2(0.))*4.+T(vec2(-1.,-1.))+T(vec2(1.,-1.))+T(vec2(-1.,1.))+T(vec2(1.,1.)))/8.;
    else if (uStufe == 2) c = (T(vec2(-1.,0.))+T(vec2(1.,0.))+T(vec2(0.,-1.))+T(vec2(0.,1.))+2.*(T(vec2(-.5,-.5))+T(vec2(.5,-.5))+T(vec2(-.5,.5))+T(vec2(.5,.5))))/12.;
    else { c = T(vec2(0.)); for (int i=0;i<3;i++) { vec2 o = uWeg*float(i+1); c += uAb[i]*(T(o)+T(-o)); } }
    aus = vec4(c,1.);
  }`;
  const VOLL_V = 'out vec2 vU; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); vU=p*.5+.5; gl_Position=vec4(p,0.,1.); }';
  const NACH_F = `
  in vec2 vU; uniform sampler2D uBild; uniform vec2 uPx; uniform float uRadius, uSaat, uDunkel, uKranz, uStrahl; uniform int uProben; uniform sampler2D uGlut, uStern; uniform vec2 uGlutK; out vec4 aus;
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
    // Blitzende Facetten werfen kleine Sterne
    if (uStrahl > 0.) for (int i=0;i<4;i++) for (int j=1;j<9;j++) {
      float a = float(i)*.7854+.3, l = float(j)*float(j)*uRadius*.055*(i%2==0?1.:.55); vec2 o = vec2(cos(a),sin(a))*l*uPx;
      vec4 t1 = texture(uBild,vU+o), t2 = texture(uBild,vU-o); vec3 h = max(auf(t1.rgb)-3.2,0.)*smoothstep(.3,.12,abs(t1.a*2.-1.))+max(auf(t2.rgb)-3.2,0.)*smoothstep(.3,.12,abs(t2.a*2.-1.)); c += min(h,vec3(9.))*uStrahl*.030/(1.+float(j)*.55);
    }
    if (uGlutK.x+uGlutK.y > 0.) c += texture(uGlut,vU).rgb*uGlutK.x+texture(uStern,vU).rgb*uGlutK.y;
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
      this.faul = { sand: ['BLOCK', 'SAND'], kueste: ['GELAENDE', 'STRAND'], seeluft: ['HIMMEL', 'STRAND'], wasser: ['WASSER', 'STRAND'], fels: ['BLOCK', 'FELS'], stein: ['MUSCHEL', 'STEIN'], edel: ['EDEL'], edelMatt: ['EDEL', 'MATT'], gelaende: ['GELAENDE'], himmel: ['HIMMEL'] };
      this.leer = gl.createVertexArray();
      this.rauschTextur(); this.volumenTextur(); this.schattenZiel(); this.haufen();
      gl.enable(gl.DEPTH_TEST);
    }
    // Shader für Berg und Mineralien entstehen erst, wenn man sie braucht. So startet der Tisch so schnell wie zuvor.
    prog(n) {
      if (!this.P[n]) { this.vor(n); this.P[n] = this.pruefe(this.halb[n]); delete this.halb[n]; }
      return this.P[n];
    }
    // Auf Vorrat übersetzen: Der Browser arbeitet im Hintergrund, erst prog() wartet auf das Ergebnis
    vor(n) {
      if (this.P[n] || (this.halb || (this.halb = {}))[n]) return;
      if (n === 'glut') this.halb[n] = this.uebersetze(VOLL_V, GLUT_F); else if (n === 'fleck') this.halb[n] = this.uebersetze(FLECK_V, FLECK_F);
      else { const d = this.faul[n].map((x) => `#define ${x}\n`).join(''), voll = this.faul[n][0] === 'HIMMEL'; this.halb[n] = this.uebersetze(voll ? VOLL_V : d + ECKEN, d + LICHT + (voll ? FLAECHEN.replace('in vec3 vP, vN, vL; in vec4 vF;', '') : FLAECHEN)); }
    }
    programm(v, f) { return this.pruefe(this.uebersetze(v, f)); }
    uebersetze(v, f) {
      const gl = this.gl, p = gl.createProgram(), teile = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, q]) => { const s = gl.createShader(t); gl.shaderSource(s, KOPF + q); gl.compileShader(s); gl.attachShader(p, s); return [s, q]; });
      gl.linkProgram(p); return { p, teile };
    }
    pruefe({ p, teile }) {
      const gl = this.gl; for (const [s, q] of teile) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('Shader: ' + gl.getShaderInfoLog(s) + '\n' + q.slice(0, 40));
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
    // ---------- Überstrahlen ----------
    /* Helle Stellen laufen weich aus und ziehen Sterne mit Regenbogenrand. Legt this.glutT und this.sternT an, wenn die Karte es kann */
    ueberstrahlen(stern) {
      const gl = this.gl, { w, h } = this;
      if (!this.glutZ || this.glutZ.w !== w || this.glutZ.h !== h) {
        if (this.glutZ) for (const z of this.glutZ.alle) { gl.deleteTexture(z.t); gl.deleteFramebuffer(z.f); }
        const alle = [], ziel = (x, y) => {
          const z = { t: gl.createTexture(), f: gl.createFramebuffer(), w: Math.max(1, x | 0), h: Math.max(1, y | 0) }; gl.bindTexture(gl.TEXTURE_2D, z.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, z.w, z.h);
          for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
          gl.bindFramebuffer(gl.FRAMEBUFFER, z.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, z.t, 0); alle.push(z); return z;
        };
        const stufen = []; for (let i = 1; i < 7 && Math.min(w, h) >> i > 6; i++) stufen.push(ziel(w >> i, h >> i)); this.glutZ = { w, h, alle, stufen, a: ziel(w / 4, h / 4), b: ziel(w / 4, h / 4), summe: ziel(w / 4, h / 4) };
      }
      const G = this.prog('glut'), Z = this.glutZ, S = Z.stufen, u = G.u; gl.useProgram(G.p); gl.uniform1i(u.uBild, 0); gl.bindVertexArray(this.leer); gl.disable(gl.BLEND);
      const zug = (von, nach, stufe, px, dazu) => { gl.bindFramebuffer(gl.FRAMEBUFFER, nach.f); gl.viewport(0, 0, nach.w, nach.h); gl.bindTexture(gl.TEXTURE_2D, von.t); gl.uniform1i(u.uStufe, stufe); gl.uniform2f(u.uPx, px[0], px[1]); if (dazu) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); } gl.drawArrays(gl.TRIANGLES, 0, 3); if (dazu) gl.disable(gl.BLEND); }, bild = { t: this.bild };
      gl.uniform1f(u.uSchwelle, 1.4); zug(bild, S[0], 0, [0.5 / w, 0.5 / h]); for (let i = 1; i < S.length; i++) zug(S[i - 1], S[i], 1, [1 / S[i - 1].w, 1 / S[i - 1].h]);
      for (let i = S.length - 1; i > 0; i--) zug(S[i], S[i - 1], 2, [1 / S[i].w, 1 / S[i].h], true); this.glutT = S[0].t; this.sternT = Z.summe.t;
      gl.bindFramebuffer(gl.FRAMEBUFFER, Z.summe.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); if (!stern) return;
      gl.uniform1f(u.uSchwelle, 2.6); zug(bild, Z.a, 3, [1 / w, 1 / h]); const k = h / 800;
      for (let i = 0; i < 4; i++) {
        const a = i * 0.7854 + 0.3, l = k * (i % 2 ? 0.5 : 1.05), x = Math.cos(a) * l / Z.a.w, y = Math.sin(a) * l / Z.a.h, px = [1 / Z.a.w, 1 / Z.a.h];
        gl.uniform2f(u.uWeg, x / px[0], y / px[1]); gl.uniform3fv(u.uAb, NAH); zug(Z.a, Z.b, 4, px); gl.uniform2f(u.uWeg, x * 7 / px[0], y * 7 / px[1]); gl.uniform3fv(u.uAb, BUNT); zug(Z.b, Z.summe, 4, px, true);
      }
    }
    // ---------- Netze ----------
    netz(m) {
      let n = this.netze.get(m); if (n) return n;
      const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const alle = [], puffer = (o, d, z, t, norm) => { const b = gl.createBuffer(); alle.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(o); gl.vertexAttribPointer(o, z, t, norm, 0, 0); };
      puffer(0, m.pos, 3, gl.FLOAT, false); puffer(1, m.nor, 3, gl.FLOAT, false); puffer(2, m.far, 4, gl.UNSIGNED_BYTE, true);
      alle.push(gl.createBuffer()); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, alle[alle.length - 1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
      n = { vao, n: m.idx.length, puffer: alle }; this.netze.set(m, n); return n;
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
      this.fuB = lagen(this.fuv, 640);
      this.lfv = gl.createVertexArray(); gl.bindVertexArray(this.lfv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.lfB = lagen(this.lfv, 260);
    }

    netzWeg(m) { const n = this.netze.get(m); if (!n) return; const gl = this.gl; gl.deleteVertexArray(n.vao); n.puffer.forEach((b) => gl.deleteBuffer(b)); this.netze.delete(m); }
    // Werte eines geschliffenen Steins. d: { netz mit ebenen, matt?: je Fläche 0 bis 1 (+2 = hervorgehoben), stein: { n, feuer, abs, abs2, zweiArt }, ein?: Einschlüsse }
    edelWerte(u, d) {
      const gl = this.gl, m = d.netz, k = Math.min(112, m.ebenen.length / 4), s = d.stein, matt = this.mattW || (this.mattW = new Float32Array(112)); matt.fill(0); if (d.matt) for (let i = 0; i < k; i++) matt[i] = d.matt[i] || 0;
      gl.uniformMatrix4fv(u.uModell, false, d.M); if (k) gl.uniform4fv(u.uEb, m.ebenen, 0, k * 4); gl.uniform1i(u.uEbN, k); gl.uniform4fv(u.uMatt, matt); gl.uniform2f(u.uBrech, s.n, s.feuer);
      gl.uniform3fv(u.uAbs, s.abs); gl.uniform3fv(u.uAbs2, s.abs2 || s.abs); gl.uniform1i(u.uZweiArt, s.zweiArt || 0); gl.uniform1f(u.uNadeln, s.nadeln ? 1 : 0); gl.uniform1f(u.uSchein, d.schein || 0); gl.uniform1f(u.uGlimmer, d.glimmer === undefined ? -1 : d.glimmer);
      gl.uniform4fv(u.uKante, d.kante || KEINE); gl.uniform1f(u.uNass, this.guete ? d.nass || 0 : 0); gl.uniform1f(u.uWisch, d.wisch || 0); gl.uniform1f(u.uMass, s.mass || 5);
      const e = s.zweiArt === 3 || s.nadeln ? [[0, 0, 0, s.mass || 5]] : d.ein || []; gl.uniform1i(u.uEinN, Math.min(8, e.length)); if (e.length) gl.uniform4fv(u.uEin, new Float32Array(e.slice(0, 8).flat()));
    }

    // ---------- Ein Bild ----------
    /* s: { auge, ziel, fov, fokus, blende, lampe, lampeZiel, lampeFarbe, radius, fenster, zeit, block, tisch,
            staubTisch, dinge: [{ netz | teile, art, M, stoff?, ... }], splitter: {n, d}, staub: {n, d}, funken: {n, d}, welle, dunkel,
            floez?: Lage des Flözes, dann ist die Szene am Berg, kueste?: Strandstück aus D.strand } */
    zeichne(s) {
      const gl = this.gl, { w, h } = this;
      const berg = s.floez || null, strand = s.kueste || null, land = berg ? D.berg.gelaende(berg.hang) : strand ? D.strand.gelaende(strand) : null, U = berg ? UMWELT.berg : strand ? UMWELT.strand : UMWELT.kueche, F = berg ? D.berg.FELS[berg.typ] : strand ? D.strand.SAND[strand.bucht] : null, staubF = F ? F.staub : [0.76, 0.69, 0.56];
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
      for (const d of s.dinge) if (!d.ohneSchatten && d.art !== 'geist') { gl.uniformMatrix4fv(this.P.sDing.u.uModell, false, d.M); for (const t of teileVon(d)) mal(t); }
      if (land) { gl.uniformMatrix4fv(this.P.sDing.u.uModell, false, EINS); mal(this.netz(land)); }
      if (s.splitter && s.splitter.n) { gl.useProgram(this.P.sSplitter.p); gl.uniformMatrix4fv(this.P.sSplitter.u.uSicht, false, sm); gl.bindVertexArray(this.spl.vao); gl.drawElementsInstanced(gl.TRIANGLES, this.spl.n, gl.UNSIGNED_INT, 0, s.splitter.n); }
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true);

      // Szene
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, w, h); gl.clearColor(...(s.grund || [0.008, 0.006, 0.005]), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.schatten);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, this.volumen);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, this.rausch); gl.activeTexture(gl.TEXTURE0);
      const an = (P) => {
        const u = P.u; gl.useProgram(P.p); gl.uniformMatrix4fv(u.uSicht, false, sicht); gl.uniformMatrix4fv(u.uSchattenMat, false, sm);
        gl.uniform1i(u.uSchatten, 0); gl.uniform1i(u.uVolumen, 1); gl.uniform1i(u.uRausch, 2);
        gl.uniform3fv(u.uAuge, s.auge); gl.uniform3fv(u.uBlick, blick); gl.uniform3fv(u.uLampe, s.lampe); gl.uniform3fv(u.uLampeZiel, s.lampeZiel); gl.uniform3fv(u.uLampeFarbe, s.lampeFarbe);
        gl.uniform1f(u.uVolDa, s.block ? 1 : 0); gl.uniform1f(u.uFokus, s.fokus); gl.uniform1f(u.uBlende, s.blende); gl.uniform1f(u.uZeit, s.zeit); gl.uniform1f(u.uFenster, s.fenster);
        gl.uniform3fv(u.uUm, U.um); gl.uniform3fv(u.uFenR, U.fenster); gl.uniform1f(u.uSonne, U.sonne); gl.uniform3fv(u.uStaubF, staubF); gl.uniform3fv(u.uWolke, F ? F.staub.map((x) => x * 1.1) : WOLKE);
        if (F) gl.uniform3fv(u.uFels, F.farben.flat()); if (berg) { gl.uniform4f(u.uFloez, ...berg.n, berg.o); gl.uniform4f(u.uFloezW, berg.a, berg.b, berg.halb, F.rau); }
        if (strand) { gl.uniform1f(u.uMeer, strand.meer); gl.uniform3fv(u.uWasser, F.wasser.flat()); }
        return u;
      };
      if (land) {
        const u = an(this.prog(berg ? 'himmel' : 'seeluft')), t = Math.tan(s.fov / 2), f = t * w / h; gl.disable(gl.DEPTH_TEST); gl.uniform3fv(u.uVor, blick);
        gl.uniform3f(u.uRechtsT, kam[0] * f, kam[4] * f, kam[8] * f); gl.uniform3f(u.uObenT, kam[1] * t, kam[5] * t, kam[9] * t);
        gl.bindVertexArray(this.leer); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
      }
      gl.enable(gl.CULL_FACE);
      if (s.block) {
        const u = an(land ? this.prog(berg ? 'fels' : 'sand') : this.P.block), q = s.welle; gl.uniform4f(u.uWelle, q ? q.p[0] : 0, q ? q.p[1] : 0, q ? q.p[2] : 0, q ? q.t : -1); gl.uniform3f(u.uWelleArt, q ? q.staerke : 0, q ? q.dumpf : 0, q ? q.schaden : 0);
        for (const t of this.wuerfel.values()) mal(t);
      }
      gl.disable(gl.CULL_FACE);
      for (const stein of [false, true]) if (s.dinge.some((d) => d.art === 'muschel' && !!d.stoff === stein)) {
        const u = an(stein ? this.prog('stein') : this.P.muschel);
        for (const d of s.dinge) if (d.art === 'muschel' && !!d.stoff === stein) {
          if (stein) { const m = d.muster, e = !d.blank && d.netz && d.netz.ebenen; gl.uniform1i(u.uEbN, e && this.guete ? Math.min(40, e.length / 4) : 0); if (e) gl.uniform4fv(u.uEb, e, 0, Math.min(160, e.length)); gl.uniform1i(u.uStoff, d.stoff); gl.uniform1f(u.uBlank, d.blank ? 1 : 0); if (m) { gl.uniform3fv(u.uFb, m.fb.map(linear)); gl.uniform3fv(u.uFc, m.fc.map(linear)); gl.uniform4f(u.uMu, m.m[0] || 0, m.m[1] || 0, m.m[2] || 0, m.m[3] || 0); } }
          gl.uniformMatrix4fv(u.uModell, false, d.M); gl.uniform1f(u.uFilm, d.film || 0); gl.uniform1f(u.uGlanz, d.glanz); gl.uniform1f(u.uSchein, d.schein || 0); gl.uniform1f(u.uGlimmer, d.glimmer === undefined ? -1 : d.glimmer);
          const g = schadenDaten(d.schaeden); gl.uniform1i(u.uSchadenN, g.n); if (g.n) { gl.uniform4fv(u.uSchadenP, g.p); gl.uniform4fv(u.uSchadenR, g.r); }
          for (const t of teileVon(d)) mal(t);
        }
      }
      // Fertig polierte Steine kommen ohne den teuren Teil für matte Flächen aus
      for (const matt of [false, true]) if (s.dinge.some((d) => d.art === 'edel' && !!d.matt === matt)) {
        const u = an(this.prog(matt ? 'edelMatt' : 'edel')); gl.enable(gl.CULL_FACE); gl.uniform1i(u.uSpruenge, this.guete ? 7 : 4); gl.uniform1i(u.uMehr, this.guete ? s.mehr || 1 : 1); gl.uniform1f(u.uGeist, 0);
        for (const d of s.dinge) if (d.art === 'edel' && !!d.matt === matt) { this.edelWerte(u, d); mal(this.netz(d.netz)); }
        gl.disable(gl.CULL_FACE);
      }
      if (s.dinge.some((d) => !KEIN_DING[d.art])) {
        const u = an(this.P.ding);
        for (const d of s.dinge) if (!KEIN_DING[d.art]) { gl.uniformMatrix4fv(u.uModell, false, d.M); gl.uniform1f(u.uGips, d.art === 'gips' ? 1 : d.art === 'quer' ? -1 : 0); gl.uniform1f(u.uRau, d.rau || 0.2); gl.uniform1f(u.uDreh, d.dreh || 0); gl.uniform1f(u.uFeucht, d.nass || 0); gl.uniform4fv(u.uBrei, d.brei || KEINE); if (d.versatz) gl.uniform3fv(u.uVersatz, d.versatz); for (const t of teileVon(d)) mal(t); }
      }
      if (s.splitter && s.splitter.n) { const u = an(this.P.splitter); gl.uniform3fv(u.uSplitter, F ? F.splitter.flat() : GIPS_SPLITTER); gl.bindVertexArray(this.spl.vao); gl.drawElementsInstanced(gl.TRIANGLES, this.spl.n, gl.UNSIGNED_INT, 0, s.splitter.n); }
      if (s.tisch) { const u = an(this.P.tisch); gl.uniformMatrix4fv(u.uModell, false, EINS); gl.uniform1f(u.uStaubTisch, s.staubTisch || 0); mal(this.netz(D.formen.tisch())); }
      if (s.flecken && s.flecken.n && this.guete) {
        const P = this.prog('fleck'), f = s.flecken; gl.bindBuffer(gl.ARRAY_BUFFER, this.lfB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.d, 0, f.n * 8);
        gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uSicht, false, sicht); gl.uniform1i(P.u.uRausch, 2); gl.uniform3fv(P.u.uTon, f.ton); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE_MINUS_DST_COLOR, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false);
        gl.bindVertexArray(this.lfv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.n); gl.depthMask(true); gl.disable(gl.BLEND);
      }
      if (land) { const u = an(this.prog(berg ? 'gelaende' : 'kueste')); gl.uniformMatrix4fv(u.uModell, false, EINS); gl.uniform1f(u.uStaubTisch, s.staubTisch || 0); mal(this.netz(land)); }
      if (strand) {
        const u = an(this.prog('wasser')); gl.uniformMatrix4fv(u.uModell, false, EINS); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
        mal(this.netz(D.strand.wasser(strand))); gl.depthMask(true); gl.disable(gl.BLEND);
      }
      // Durchsichtige Umrisse, nur Licht dazu
      for (const d of s.dinge) if (d.art === 'geist') {
        const u = an(this.prog('edel')); gl.uniform1f(u.uGeist, d.kraft || 1); gl.uniform1i(u.uSpruenge, 0); this.edelWerte(u, d); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false);
        mal(this.netz(d.netz)); gl.depthMask(true); gl.disable(gl.BLEND);
      }
      if (s.staub && s.staub.n) {
        const u = an(this.P.staub); gl.uniform3fv(u.uTon, s.ton || GOLD); gl.uniform3f(u.uRechts, kam[0], kam[4], kam[8]); gl.uniform3f(u.uOben, kam[1], kam[5], kam[9]);
        gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
        gl.bindVertexArray(this.stv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.staub.n); gl.depthMask(true); gl.disable(gl.BLEND);
      }

      // Zusammenziehen und nachbearbeiten
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fb2); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.disable(gl.DEPTH_TEST); const edel = s.dinge.some((d) => d.art === 'edel'), strahl = edel ? (s.strahl === undefined ? 1 : s.strahl) : 0, glut = this.guete && this.hdr && (edel || s.blueten) ? (s.blueten === undefined ? 0.8 : s.blueten) : 0;
      if (glut) { this.ueberstrahlen(strahl > 0); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.glutT); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.sternT); gl.activeTexture(gl.TEXTURE0); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
      const n = this.P.nach; gl.useProgram(n.p); gl.bindTexture(gl.TEXTURE_2D, this.bild); gl.uniform1i(n.u.uBild, 0); gl.uniform2f(n.u.uPx, 1 / w, 1 / h);
      gl.uniform1f(n.u.uRadius, h * 0.013); gl.uniform1i(n.u.uProben, this.guete ? (w * h > 5e5 ? 24 : 14) : 0); gl.uniform1f(n.u.uSaat, (s.zeit * 60 | 0) % 97); gl.uniform1f(n.u.uDunkel, s.dunkel || 0); gl.uniform1f(n.u.uKranz, s.kranz || 0); gl.uniform1f(n.u.uStrahl, glut ? 0 : strahl); gl.uniform1i(n.u.uGlut, 3); gl.uniform1i(n.u.uStern, 4); gl.uniform2f(n.u.uGlutK, glut * 0.075, glut ? strahl * 0.05 : 0);
      gl.bindVertexArray(this.leer); gl.drawArrays(gl.TRIANGLES, 0, 3);
      // Funken kommen nach der Unschärfe, damit sie scharf und golden bleiben
      if (s.funken && s.funken.n) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.fuB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.funken.d, 0, s.funken.n * 8);
        gl.bindTexture(gl.TEXTURE_2D, this.schatten);
        const u = an(this.P.staub); gl.uniform3f(u.uRechts, kam[0], kam[4], kam[8]); gl.uniform3f(u.uOben, kam[1], kam[5], kam[9]); gl.uniform3fv(u.uTon, s.ton || GOLD); gl.uniform4fv(u.uBogen, s.bogen || KEINE);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.fuv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.funken.n); gl.disable(gl.BLEND);
      }
      gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST);
    }
  }
  const KEIN_DING = { muschel: true, edel: true, geist: true }, linear = (x) => Math.pow(x, 2.2);
  // Abnahme der Sternstrahlen je Schritt: nahe gleichmässig, aussen erst blau, dann grün, die Spitze rot
  const NAH = [0.97, 0.97, 0.97, 0.93, 0.93, 0.93, 0.89, 0.89, 0.89], BUNT = [0.62, 0.66, 0.78, 0.34, 0.40, 0.24, 0.24, 0.10, 0.07], KEINE = [0, 0, 0, 0], GOLD = [1, 0.62, 0.24];
  const EINS = M.eins(), WOLKE = [0.78, 0.7, 0.57], GIPS_SPLITTER = [0.57, 0.45, 0.3, 0.57, 0.45, 0.3];
  // um: Raumlicht unten, oben, Spiegelung unten, oben, Farbe des Seitenlichts
  const UMWELT = {
    kueche: { um: [0.115, 0.075, 0.05, 0.15, 0.145, 0.15, 0.05, 0.035, 0.03, 0.34, 0.33, 0.34, 0.42, 0.55, 0.78], fenster: V.norm([-0.62, 0.62, -0.48]), sonne: 0 },
    berg: { um: [0.085, 0.07, 0.052, 0.115, 0.155, 0.225, 0.075, 0.068, 0.055, 0.42, 0.56, 0.78, 0.40, 0.58, 0.92], fenster: V.norm([-0.3, 0.85, -0.45]), sonne: 1 },
    strand: { um: [0.13, 0.105, 0.072, 0.105, 0.14, 0.195, 0.12, 0.10, 0.07, 0.44, 0.58, 0.78, 0.38, 0.55, 0.86], fenster: V.norm([-0.3, 0.85, -0.45]), sonne: 1 }
  };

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
