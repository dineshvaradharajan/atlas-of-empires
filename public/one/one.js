/* One atlas, a prototype. One screen from the Earth's formation to today:
   - before 10,000 BCE a WebGL globe of the ancient Earth (the Earth history maps, ../data/paleo/<Ma>.webp);
   - at 10,000 BCE the globe opens out into the flat Natural Earth map, landing exactly on the World history map, which runs in a
     frame underneath (../, its own bar and dock hidden) and takes over from there;
   - one timeline in two parts that fold: the part you are in is wide, the other is a block at its end.
   The globe is a mesh in view coordinates (longitude and latitude seen from the centre of the view): each vertex moves from its place on
   the sphere, through an "unbent" sphere, to its place on the flat map. Ages are in millions of years ago (Ma); history is in years. */
"use strict";
const REL = document.querySelector('meta[name="data-version"]')?.content, VQ = REL ? "?v=" + REL : ""; // the release, on every data request (they are cached for a year)
// Every response of a release names it (X-Release, which tools/deploy.sh adds to _headers). A deploy takes a minute to reach
// every Cloudflare server, and meanwhile a request for ?v=<new> can be answered by the old release, which the browser would then
// keep for a year (the cards lost every profile that way once). Such an answer is fetched again past the browser's cache, a few
// times over a few seconds, then taken as it is. Locally there is no release, so nothing is checked.
async function relFetch(url, rel) {
  let r = await fetch(url);
  for (let i = 0; rel && r.ok && r.headers.get("x-release") !== rel && i < 3; i++) {
    if (i) await new Promise((ok) => setTimeout(ok, 1500 * i));
    r = await fetch(url, { cache: "reload" });
  }
  return r;
}
const $ = (q) => document.querySelector(q), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const OLDEST = 4567, MAPPED = 540, NOW_YEAR = 2026, Y0 = -10000, JOIN = (NOW_YEAR - Y0) / 1e6; // the join: 10,000 BCE, 12,026 years ago
// the Earth history scale (as on that page) and the World history scale (as on that page)
const STOPS = [[4567, 0], [4031, .035], [2500, .085], [1000, .14], [538.8, .21], [251.902, .47], [66, .72], [23.04, .84], [2.58, .93], [0.0117, .985], [0, 1]];
const XJ = (() => { const [a, xa] = STOPS[8], [b, xb] = STOPS[9]; return xa + (a - JOIN) / (a - b) * (xb - xa); })(); // where the join sits on that scale
function X(ma) { // 0..1 along the Earth part, which ends at the join
  if (ma >= OLDEST) return 0;
  for (let i = 1; i < STOPS.length; i++) if (ma >= STOPS[i][0]) { const [a, xa] = STOPS[i - 1], [b, xb] = STOPS[i]; return Math.min(1, (xa + (a - ma) / (a - b) * (xb - xa)) / XJ); }
  return 1;
}
function atX(x) { x = clamp(x, 0, 1) * XJ; for (let i = 1; i < STOPS.length; i++) if (x <= STOPS[i][1]) { const [a, xa] = STOPS[i - 1], [b, xb] = STOPS[i]; return a - (x - xa) / (xb - xa) * (a - b); } return 0; }
const BREAKS = [[-10000, 0], [-3400, .14], [-1000, .27], [0, .39], [1000, .54], [1500, .68], [1800, .84], [NOW_YEAR, 1]];
// the ages of history, as World history names them, each with a colour of its own and a short form for a narrow band
const HERAS = [[-10000, -3400, "Before the first states", "Before states", "#E8E2D0"], [-3400, -1200, "Bronze Age", "Bronze", "#D8A657"], [-1200, -500, "Iron Age", "Iron", "#A9B4C0"],
  [-500, 300, "Classical Antiquity", "Classical", "#F0D9A8"], [300, 600, "Late Antiquity", "Late Ant.", "#CDA9CB"], [600, 1000, "Early Middle Ages", "Early M.A.", "#93BE9E"],
  [1000, 1300, "High Middle Ages", "High M.A.", "#79B0D0"], [1300, 1500, "Late Middle Ages", "Late M.A.", "#BBCF7E"], [1500, 1800, "Early Modern", "Early Mod.", "#EBA574"],
  [1800, 1914, "Industrial & Imperial Age", "Industrial", "#D08484"], [1914, NOW_YEAR, "Modern World", "Modern", "#8F9BDD"]];
function HX(y) { for (let i = 1; i < BREAKS.length; i++) if (y <= BREAKS[i][0]) { const [a, xa] = BREAKS[i - 1], [b, xb] = BREAKS[i]; return xa + (y - a) / (b - a) * (xb - xa); } return 1; }
function atHX(x) { x = clamp(x, 0, 1); for (let i = 1; i < BREAKS.length; i++) if (x <= BREAKS[i][1]) { const [a, xa] = BREAKS[i - 1], [b, xb] = BREAKS[i]; return a + (x - xa) / (xb - xa) * (b - a); } return NOW_YEAR; }
const num = (v, d = 0) => v.toLocaleString("en-GB", { maximumFractionDigits: d });
function ageParts(ma) {
  if (ma >= 1000) return [num(ma / 1000, 2), "billion years ago"];
  if (ma >= 1) return [num(ma, ma < 10 ? 1 : 0), "million years ago"];
  const y = ma * 1e6; return [num(y >= 100000 ? Math.round(y / 10000) * 10000 : Math.round(y / 1000) * 1000), "years ago"];
}
const yearText = (y) => { y = Math.round(y); return y < 0 ? `${num(-y)} BCE` : y < 1000 ? `${y} CE` : String(y); };

const CALM = matchMedia("(prefers-reduced-motion: reduce)"); // readers who ask for less motion get a still molten Earth
const PH = () => matchMedia("(max-width: 760px)").matches; // a phone: World history underneath is in its phone layout too (see phone.js)
const S = { mode: "deep", ma: 66, year: Y0, t: 0, tT: 0, f: .08, lon: 20, lat: 14, playing: false, flat: false, pol: 0, dirty: true };
let D = null, leaves = [];

// ---------------------------------------------------------------- the globe that opens out
const cv = $("#globe"); let gl = null, glState = 0; // the globe's WebGL: 0 not made yet, 1 ready, -1 could not start
// The globe's WebGL context and shaders are made when the globe is first needed: at once on the Earth's side, else on crossing to it,
// on history's round globe, or once the reader has touched the page (warmEarth). Made at start, they held a phone without a graphics
// chip (and PageSpeed's test phone) for over a second while the page opened on World history, which does not show the globe.
function globeReady() {
  if (glState) return glState > 0;
  try { gl = cv.getContext("webgl", { antialias: true, alpha: true }); if (!gl) throw new Error("no WebGL"); glInit(); gl.viewport(0, 0, cv.width, cv.height); glState = 1; S.dirty = true; }
  catch (e) { console.warn("The globe could not start.", e); glState = -1; gl = null; }
  return glState > 0;
}
const VS = `attribute vec2 a; uniform mat3 uMi; uniform float uT; uniform vec2 uCg, uView; uniform float uRg; uniform vec3 uF;
varying vec3 vGeo; varying float vFace;
vec2 ne(float l, float p){ float p2=p*p, p4=p2*p2;
  return vec2(l*(0.8707-0.131979*p2+p4*(-0.013791+p4*(0.003971*p2-0.001529*p4))), p*(1.007226+p2*(0.015085+p4*(-0.044475+0.028874*p2-0.005916*p4)))); }
void main(){
  float c=max(1.-uT,.0006), lc=a.x*c, pc=a.y*c;
  vGeo=uMi*vec3(cos(a.y)*sin(a.x), sin(a.y), cos(a.y)*cos(a.x));
  vec3 u=vec3(cos(pc)*sin(lc)/c, sin(pc)/c, (cos(pc)*cos(lc)-1.)/c); // the sphere, unbent: c=1 a sphere, c->0 a flat sheet
  vFace=cos(pc)*cos(lc);
  vec2 g=uCg+uRg*vec2(u.x,-u.y), n=ne(a.x,a.y), f=vec2(uF.x*n.x+uF.y, -uF.x*n.y+uF.z);
  vec2 px=mix(g,f,smoothstep(0.,1.,uT));
  gl_Position=vec4(px.x/uView.x*2.-1., 1.-px.y/uView.y*2., clamp(-u.z/3.,0.,1.)*1.8-.9, 1.);
}`;
const FS = `precision highp float;
uniform float uR; uniform mat3 uM; uniform sampler2D uA, uB; uniform float uMix; uniform vec2 uTexel;
uniform float uLandMax, uSeaMax, uVeg, uReal, uHeat, uIce, uSeed, uTpp, uT, uPol, uClock; uniform vec3 uW, uSun, uH, uClimT; uniform vec4 uIceE, uGlacT; uniform sampler2D uClim, uNow, uGlac; uniform float uNowW; uniform vec2 uHs; uniform sampler2D uHist;
vec2 ne(float l, float p){ float p2=p*p, p4=p2*p2;
  return vec2(l*(0.8707-0.131979*p2+p4*(-0.013791+p4*(0.003971*p2-0.001529*p4))), p*(1.007226+p2*(0.015085+p4*(-0.044475+0.028874*p2-0.005916*p4)))); }
varying vec3 vGeo; varying float vFace;
float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+vec3(7.1,3.3,5.7); a*=.5; } return s; }
// weather for the artist's early worlds: bands that drift at different speeds by latitude, broken into wisps (n is fixed to the planet, so the clouds move over it)
// The whole layer turns at one rate and changes slowly in place (its noise drifts through depth): a rate that varied with latitude would
// shear the pattern a little more every second until, minutes later, it was smeared into flickering streaks. Fewer octaves keep it cheap,
// since the globe is redrawn continuously on the Earth side
float fbm2(vec3 p){ return .5*noise(p)+.25*noise(p*2.03+vec3(7.1,3.3,5.7)); }
float fbm4(vec3 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+vec3(7.1,3.3,5.7); a*=.5; } return s; }
float clouds(vec3 n, float tk){
  float a=tk*.014, ca=cos(a), sa=sin(a);
  vec3 p=vec3(n.x*ca-n.z*sa, n.y, n.x*sa+n.z*ca);
  return smoothstep(.5,.72,fbm4(p*vec3(2.2,4.5,2.2)+vec3(0.,0.,tk*.006)+fbm2(p*3.+vec3(tk*.01))*.9));
}
float dec(float v){ float x=v*255.; return x>127.5 ? pow(max(x-128.,0.)/127.,2.)*uLandMax+step(128.,x)*.5 : -pow((127.-min(x,127.))/127.,2.)*uSeaMax; }
float elev(vec2 uv){ return mix(dec(texture2D(uA,uv).r), dec(texture2D(uB,uv).r), uMix); }
// the sea in natural blues, darker where deeper: light turquoise over the shelves, mid blue down the slope, a rich blue in the deep ocean.
// Only the colour per depth is a choice; the depths are the reconstruction's. Kept light enough for the pale land and coastlines to read
vec3 seaL(float d){ vec3 c=mix(vec3(.66,.86,.87),vec3(.42,.68,.84),smoothstep(60.,700.,d)); c=mix(c,vec3(.30,.54,.78),smoothstep(700.,2600.,d)); return mix(c,vec3(.22,.44,.71),smoothstep(2600.,5400.,d)); }
vec3 landL(float h){
  vec3 c=mix(vec3(.875,.865,.825),vec3(.80,.78,.73),smoothstep(0.,1300.,h)); c=mix(c,vec3(.69,.67,.61),smoothstep(1300.,3200.,h)); c=mix(c,vec3(.55,.53,.47),smoothstep(3200.,5400.,h));
  return mix(c,vec3(.78,.84,.71),uVeg*.6*(1.-smoothstep(700.,2600.,h))); }
// Land in natural colour, from simulated climate (tools/climate.py: Pohl et al. 2022, one tile per 20 million years, 0 to 540 Ma):
// uClimT = the two tiles either side of the time and how far between them. Ice sheets are not in that model, so they come from
// geological evidence (iceAt in the script): uIceE = (the edge of the southern ice in degrees of latitude, Greenland's ice on or off,
// icehouse or hothouse for the snowline, the climate texture loaded). High ground turns to rock and, above the snowline, snow
vec3 climTile(float i, vec2 ll){ float col=mod(i,7.), row=floor(i/7.+.001);
  return texture2D(uClim,(vec2(col,row)*130.+1.+vec2(ll.x/2.8125,(ll.y+90.)/1.40625))/vec2(910.,520.)).rgb; }
vec3 landC(float h, float lon, float lat){
  if(uIceE.w<.5) return landL(h);
  vec2 ll=vec2(mod(degrees(lon)+360.,360.),degrees(lat));
  vec3 g=vec3(cos(lat)*sin(lon),sin(lat),cos(lat)*cos(lon)); // where the climate is read is nudged by up to about a cell, so the model's 2.8-degree boxes come out as organic edges
  vec2 lw=ll+(vec2(fbm2(g*7.),fbm2(g*7.+11.))-.375)*vec2(7.,3.5);
  vec3 c=mix(climTile(uClimT.x,lw),climTile(uClimT.y,lw),uClimT.z);
  if(uNowW>0.) c=mix(c,texture2D(uNow,vec2((degrees(lon)+180.)/360.,(90.-degrees(lat))/180.)).rgb,uNowW); // today's climate over the last few million years: the model runs cold in the north
  c=mix(c,vec3(.55,.50,.45),smoothstep(1800.,4500.,h)*.55);
  float sl=mix(5200.,700.,smoothstep(10.,75.,abs(ll.y)))*mix(1.25,1.,uIceE.z);
  c=mix(c,vec3(.94,.95,.97),smoothstep(sl,sl+800.,h));
  float nz=(fbm2(vec3(lon*3.,lat*3.,1.7))-.37)*8.;
  float ice=max(smoothstep(1.5,-1.5,ll.y-uIceE.x+nz), uIceE.y*step(60.,ll.y+nz*.5)*smoothstep(800.,1400.,h));
  return mix(c,vec3(.93,.95,.97),ice); }
// the last ice age's ice sheets (tools/glacial.py: NADI-1 and DATED-1), one frame per thousand years from 25,000 to 12,000 years ago,
// 35 to 90 deg N: uGlacT = (the two frames either side of the time, how far between them, how strongly shown)
float glacAt(float lon, float lat){
  float la=degrees(lat); if(uGlacT.w<.001||la<35.) return 0.;
  vec2 p=vec2((degrees(lon)+180.)/360.*1024.,clamp((la-35.)/55.*160.,.5,159.5));
  float a=texture2D(uGlac,vec2(p.x,uGlacT.x*160.+p.y)/vec2(1024.,2240.)).r, b=texture2D(uGlac,vec2(p.x,uGlacT.y*160.+p.y)/vec2(1024.,2240.)).r;
  return smoothstep(.35,.65,mix(a,b,uGlacT.z))*uGlacT.w; }
void main(){
  vec3 n=normalize(vGeo); vec3 L=uSun*uM; float z=clamp(vFace,0.,1.);
  float lat=asin(clamp(n.y,-1.,1.)); float lon=atan(n.x,n.z); vec2 uv=vec2(lon/6.2831853+.5,.5-lat/3.14159265);
  float base=dot(n,L); float relief=0.; float glow=0.; vec3 real=vec3(0.);
  if(uReal>.001){
    float e=elev(uv); float dx=uTexel.x/max(cos(lat),.1);
    float eE=elev(uv+vec2(dx,0.)), eW=elev(uv-vec2(dx,0.)), eN=elev(uv-vec2(0.,uTexel.y)), eS=elev(uv+vec2(0.,uTexel.y));
    float ex=eE-eW; float ey=eN-eS;
    // a coastline only where land and sea actually meet: flat lowland a metre above the sea (the lowest land step) has almost no slope,
    // so the distance test below alone painted whole plains in the coastline's grey, more so on a small globe or while two maps blend
    float shore=step(min(min(min(eE,eW),min(eN,eS)),e),0.)*step(.25,max(max(max(eE,eW),max(eN,eS)),e));
    vec3 east=normalize(vec3(n.z,0.,-n.x)); vec3 north=cross(n,east); float k=(e>0.?46.:13.)/(uTexel.y*40030000.);
    vec3 nn=normalize(n-(east*ex+north*ey)*k); relief=(dot(nn,L)-base)*uReal;
    real=e>0.?landC(e,lon,lat):seaL(-e);
    float glac=glacAt(lon,lat); real=mix(real,vec3(.93,.95,.97)-.04*fbm2(n*40.),glac); // on land and over the seas the ice sheets covered
    // no latitude and longitude grid: the Earth reads better without it
    float dpx=abs(e)/max(length(vec2(ex,ey))*.5,.5)/uTpp;
    real=mix(real,vec3(.47,.46,.41),(1.-smoothstep(.5,1.3,dpx))*.8*shore*(1.-glac)); // no coastline drawn through an ice sheet
    // motion that adds no data: the sea shimmers and thin weather drifts over the round globe. Both fade out as it flattens into a map,
    // and the coastlines, relief and ice underneath stay exactly as the reconstruction has them
    float still=1.-uT;
    if(e<0.) real+=real*(noise(n*30.+vec3(uClock*.12,0.,uClock*.09))-.5)*.05*still;
    real*=1.-clouds(normalize(n-L*.025),uClock)*.12*still; // each cloud's faint shadow, a little away from the Sun, so thin white cloud reads on a pale map
    real=mix(real,vec3(.985,.99,1.),clouds(n,uClock)*.32*still);
  }
  vec3 art=vec3(0.);
  float sun=mix(.5+.62*max(base,0.),1.,uT); // the early worlds are lit from one side on the globe, evenly once flattened into a map
  if(uReal<.999){
    vec3 q=n+vec3(uSeed,uSeed*.37,-uSeed*.61);
    if(uW.x>.001){ // the molten Hadean, as in the Before the Earth film: dark crust rafting on magma, glowing seams and lava lakes, lit from one side.
      // It churns slowly (uClock), the seams pulse, and now and then a late impact flashes. uHeat thins the lava as the crust cools towards 4,000 million years ago
      float tk=uClock;
      vec3 wq=q+vec3(fbm2(q*1.6+tk*.015),fbm2(q*1.6+vec3(4.1,0.,0.)-tk*.012),0.)*.47;
      float crust=fbm(wq*3.), det=fbm(q*11.+5.+vec3(0.,tk*.05,0.));
      float r1=1.-abs(2.*fbm(wq*4.6+3.)-1.), r2=1.-abs(2.*fbm(wq*9.+8.)-1.);
      float cracks=(pow(r1,18.)+pow(r2,28.)*.5)*smoothstep(.34,.56,crust)*(.5+.5*uHeat);
      float lt=.68-.10*uHeat, lake=smoothstep(lt,lt+.025,crust), shore=smoothstep(lt-.035,lt,crust)*(1.-lake);
      float flow=fbm4(q*7.+vec3(tk*.06,0.,tk*.04));
      float pulse=.82+.18*sin(tk*1.3+det*14.), diff=max(base,0.), hot=pulse*(.8+.4*(1.-smoothstep(-.15,.35,base)));
      vec3 c=mix(vec3(.10,.085,.075),vec3(.25,.19,.145),det)*(.55+.7*crust)*mix(.3+.95*diff,1.,uT);
      c+=mix(vec3(.85,.3,.05),vec3(1.,.72,.3),det)*cracks*1.3*hot;
      c=mix(c,mix(vec3(.78,.22,.03),vec3(1.,.66,.24),smoothstep(.4,.78,flow))*hot,lake*(.55+.45*uHeat));
      c+=vec3(1.,.55,.15)*shore*.8*hot*(.5+.5*uHeat);
      vec3 g=floor(n*9.); float ph=tk*.7+hash(g)*20., age=fract(ph), hit=step(hash(g+floor(ph)*.13),.003);
      float dd=length(n-normalize((g+.5)/9.+(vec3(hash(g+1.),hash(g+2.),hash(g+3.))-.5)*.08));
      c+=vec3(1.,.85,.6)*hit*exp(-age*5.)*exp(-dd*dd*2500.)*1.5;
      c+=vec3(1.,.55,.3)*pow(1.-z,2.5)*(.1+.4*max(base+.35,0.))*.6*(1.-uT); // a hazy limb of steam and rock vapour, on the globe only
      art+=uW.x*c; glow+=uW.x*clamp(cracks*1.3+lake+shore,0.,1.); }
    if(uW.y>.001){ float f=fbm(q*2.7+11.); float ld=smoothstep(.640,.660,f); vec3 sea=mix(vec3(.04,.24,.30),vec3(.11,.47,.45),smoothstep(.3,.7,fbm(q*5.+2.)));
      // the ocean world: its sea shimmers, a few volcanic islands glow, weather drifts over it
      sea+=sea*(noise(q*28.+vec3(uClock*.15,0.,uClock*.11))-.5)*.25;
      vec3 c=mix(sea,mix(vec3(.24,.19,.16),vec3(.38,.29,.22),fbm(q*15.)),ld);
      float hs=pow(fbm(q*9.+31.),5.)*ld*(.65+.35*sin(uClock*1.1+f*40.));
      c=c*sun+vec3(1.,.42,.1)*hs*1.6;
      c=mix(c,vec3(.93,.94,.96)*(.45+.65*max(base,0.)),clouds(n,uClock)*.7);
      art+=uW.y*c; glow+=uW.y*clamp(hs*1.6,0.,1.); }
    if(uW.z>.001){ float f=fbm(q*1.9+23.); float ld=smoothstep(.555,.575,f); vec3 sea=mix(vec3(.03,.13,.36),vec3(.11,.40,.63),smoothstep(.30,.55,f));
      vec3 rock=mix(vec3(.58,.38,.25),vec3(.40,.29,.23),fbm(q*9.)); vec3 c=mix(sea,rock,ld);
      float ic=smoothstep(0.,.06,abs(lat)-mix(1.75,-.12,uIce)+(fbm(q*7.)-.5)*.34);
      vec3 icec=mix(vec3(.62,.75,.87),vec3(.97,.98,1.),smoothstep(.3,.68,fbm(q*6.+5.)))-ld*.07-(1.-smoothstep(0.,.014,abs(fbm(q*9.+1.)-.49)))*.20; c=mix(c,icec,ic);
      // the Snowball: on the ice, wind-blown snow streams along the latitude bands and the sheet glints where the Sun is high
      float sa=uClock*.02, cs=cos(sa), sn=sin(sa); vec3 wp=vec3(n.x*cs-n.z*sn, n.y, n.x*sn+n.z*cs);
      float drift=smoothstep(.5,.8,fbm4(wp*vec3(3.,24.,3.)+vec3(uClock*.04,0.,0.)+fbm2(wp*5.)*.8));
      c=mix(c,vec3(.99,1.,1.),ic*drift*.4);
      c=mix(c*sun,vec3(.95,.96,.98)*(.45+.65*max(base,0.)),clouds(n,uClock)*.6*(1.-.5*uIce)); // light from one side and drifting weather (thinner over a frozen, dry world)
      c+=vec3(.9,.95,1.)*ic*pow(max(base,0.),14.)*.18*(1.-uT);
      art+=uW.z*c; }
  }
  vec3 col=mix(art,real,uReal);
  float litL=(mix(.89+.11*z,1.,uT))*(1.+relief*.9); col=col*mix(litL,1.,glow*.7);
  if(uPol>.001){ // history: the map of peoples and states, where the copy of it reaches
    vec2 q=ne(lon,lat), hp=vec2(uH.x*q.x+uH.y,-uH.x*q.y+uH.z)/uHs; float m=min(min(hp.x,1.-hp.x),min(hp.y,1.-hp.y));
    vec3 hc=texture2D(uHist,clamp(hp,0.,1.)).rgb*mix(.90+.10*z,1.,uT); col=mix(col,hc,uPol*smoothstep(0.,.012,m)); }
  col=mix(vec3(.62,.62,.60),col,smoothstep(0.,.06,z+uT)); // a darker rim while it is a globe
  gl_FragColor=vec4(col,1.);
}`;
let U = {}, NV = 0;
function glInit() {
  const mkS = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, mkS(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, mkS(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr);
  const NX = 240, NY = 120, v = new Float32Array(NX * NY * 12); let k = 0; // a grid over the whole sphere, as plain triangles
  const P = (i, j) => { v[k++] = -Math.PI + i / NX * 2 * Math.PI; v[k++] = -Math.PI / 2 + j / NY * Math.PI; };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { P(i, j); P(i + 1, j); P(i, j + 1); P(i + 1, j); P(i + 1, j + 1); P(i, j + 1); }
  NV = k / 2;
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  for (const n of ["uMi", "uT", "uCg", "uView", "uRg", "uF", "uR", "uM", "uA", "uB", "uMix", "uTexel", "uLandMax", "uSeaMax", "uVeg", "uReal", "uHeat", "uIce", "uSeed", "uTpp", "uW", "uSun", "uHist", "uH", "uHs", "uPol", "uClock", "uClim", "uClimT", "uIceE", "uNow", "uNowW", "uGlac", "uGlacT"]) U[n] = gl.getUniformLocation(pr, n);
  gl.uniform1i(U.uA, 0); gl.uniform1i(U.uB, 1);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array([60]));
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 0);
  HT.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, HT.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255]));
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(U.uHist, 2);
  // the land's colour layers: until each arrives the globe draws without it (plain map colours, no glacial ice)
  if (S.mode !== "hist") layersNow();
  layerTex(CLIM, 3, U.uClim, "climate.png", gl.RGB); layerTex(NOWC, 4, U.uNow, "climate-now.png", gl.RGB); layerTex(GLAC, 5, U.uGlac, "glacial.png", gl.LUMINANCE);
}
function layerTex(o, unit, loc, file, fmt) {
  o.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, o.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, fmt, 1, 1, 0, fmt, gl.UNSIGNED_BYTE, new Uint8Array(fmt === gl.RGB ? [200, 196, 186] : [0]));
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(loc, unit); gl.activeTexture(gl.TEXTURE0);
  layerSoon(() => relFetch(`data/paleo/${file}${VQ}`, REL).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
    .then((b) => createImageBitmap(b, { colorSpaceConversion: "none", premultiplyAlpha: "none" }))
    .then((bmp) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, o.tex); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, fmt, gl.UNSIGNED_BYTE, bmp); bmp.close && bmp.close(); gl.activeTexture(gl.TEXTURE0); o.ready = true; S.dirty = true; })
    .catch(() => {}));
}
// While the page opens on World history these layers wait (about 330 KB that would share a phone's line with the map's own data):
// they load once the reader has touched the page with the map up (warmOnTouch), or at once on crossing to the Earth's side.
let layersLater = [];
const layerSoon = (go) => (layersLater ? layersLater.push(go) : go());
function layersNow() { const l = layersLater; layersLater = null; if (l) l.forEach((go) => go()); }
let blank = null;
const CLIM = { tex: null, ready: false }, NOWC = { tex: null, ready: false }, GLAC = { tex: null, ready: false }; // land colour from simulated climate, one tile per 20 million years, and today's climate (tools/climate.py); the last ice age's ice sheets (tools/glacial.py)
// Ice sheets, which the climate model leaves out, from geological evidence: Antarctica from the Eocene-Oligocene boundary (34 Ma),
// growing to its full size by the mid-Miocene (about 14 Ma); southern Gondwana in the Late Palaeozoic Ice Age (about 335-290 Ma, largest
// near 300 Ma); the brief Hirnantian glaciation (about 445 Ma); Greenland's ice sheet from about 2.7 Ma. The Pleistocene ice sheets of
// North America and Europe come and go too fast for these maps and are left out. Returns [southern edge (deg), Greenland 0/1, icehouse 0/1]
function iceAt(ma) {
  const r = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
  let s = -95, cold = 0;
  if (ma <= 34) { s = -62 - 8 * r(14, 34, ma); cold = 1; }
  else if (ma >= 288 && ma <= 337) { s = -66 + 18 * Math.min(r(288, 298, ma), r(337, 318, ma)); cold = 1; }
  else if (ma >= 440 && ma <= 449) { s = -70 + 18 * Math.min(r(440, 443, ma), r(449, 446, ma)); cold = 1; }
  return [s, ma <= 2.7 ? 1 : 0, cold];
}
const HT = { tex: null, cvs: document.createElement("canvas"), aff: [1, 0, 0], size: [1, 1], at: 0, has: false }; // the World history map, copied to a texture
const tex = new Map();
function want(ma) {
  let o = tex.get(ma); if (o) return o;
  o = { ready: false, ma }; tex.set(ma, o);
  relFetch(`data/paleo/${ma}.webp${VQ}`, REL).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
    .then((b) => createImageBitmap(b, { colorSpaceConversion: "none", premultiplyAlpha: "none" }))
    .then((bmp) => {
      o.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, o.t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, bmp); bmp.close && bmp.close();
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      o.ready = true; S.dirty = true;
      if (tex.size > 24) { const far = [...tex.values()].filter((x) => x.ready).sort((a, b) => Math.abs(b.ma - S.ma) - Math.abs(a.ma - S.ma))[0]; if (far && far !== o) { gl.deleteTexture(far.t); tex.delete(far.ma); } }
    }).catch(() => { tex.delete(ma); });
  return o;
}
function pair(ma) {
  const m = clamp(ma, 0, MAPPED), a = Math.floor(m / 5) * 5, b = Math.min(a + 5, MAPPED), A = want(a), B = want(b);
  if (A.ready && B.ready) return [A.t, B.t, (m - a) / 5];
  let best = null; for (const o of tex.values()) if (o.ready && (!best || Math.abs(o.ma - m) < Math.abs(best.ma - m))) best = o;
  return best ? [best.t, best.t, 0] : null;
}
function early(ma) { // the artist's impression before the maps begin: molten, ocean world, Snowball (as on the Earth history page)
  const sm = (a, b, v) => clamp((v - a) / (b - a), 0, 1), h = sm(3980, 4080, ma), p = 1 - sm(2440, 2560, ma);
  const snow = (a, b) => sm(b - 6, b + 4, ma) * (1 - sm(a - 4, a + 6, ma));
  return { w: [h, (1 - h) * (1 - p), p], heat: .12 + .88 * Math.pow(sm(4031, 4567, ma), 1.6), ice: Math.max(snow(717, 660), snow(650, 635), .5 * snow(2420, 2250)), seed: ma * .0011 };
}
let W = 0, H = 0, dpr = 1, G = { cx: 0, cy: 0, r: 100 };
function layout() {
  dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
  cv.width = mk.width = Math.round(W * dpr); cv.height = mk.height = Math.round(H * dpr); if (gl) gl.viewport(0, 0, cv.width, cv.height);
  syncChrome();
  const left = 24 + ($("#card").offsetWidth || 380) + 20, top = 84, bottom = H - (ST ? 190 : 158), availH = bottom - top, availW = W - left - 40; // the same on both sides of the join, so the globe never jumps
  G = { cx: left + availW / 2, cy: top + availH / 2, r: Math.max(80, Math.min(availH, availW) / 2 * .97) };
  if (PH()) { // a phone: the globe fills the width above the sheet at its lowest stop, and keeps that size when the sheet is pulled up
    const t = ST ? 84 : 64, b = H - (ST ? Math.min(360, H * .48) : 284) - 10; G = { cx: W / 2, cy: (t + b) / 2, r: Math.max(60, Math.min(b - t, W - 32) / 2) }; }
  const gr = $("#grab"); gr.style.left = G.cx - G.r + "px"; gr.style.top = G.cy - G.r + "px"; gr.style.width = gr.style.height = G.r * 2 + "px";
  S.dirty = true; drawTimeline(true); storyBar();
}
function syncChrome() { // this page's brand, switch and card sit exactly where World history's brand, site switch and card are, at any window size
  if (PH()) return;
  // the look switch sits just right of the brand, wherever the brand ends: measured on this page, so it is right before the frame
  // underneath has loaded and after the brand's font arrives (it used to wait for the frame, and sat on the brand until then)
  const placeSwitch = () => { const r = $(".brand").getBoundingClientRect(); if (r.width) $("#themeBtn").style.setProperty("--theme-x", Math.round(r.right + 12) + "px"); };
  placeSwitch();
  try {
    const d = histWin().document, R = (q) => { const e = d.querySelector(q); const r = e && e.getBoundingClientRect(); return r && r.width ? r : null; };
    const b = R("#bar .brand"), sw = R("#bar .sitesw"), col = R("#col");
    if (b) { const el = $(".brand"); el.style.width = b.width + "px"; el.style.height = b.height + "px"; placeSwitch(); }
    const tb = R("#bar .tabs"); if (tb) $("#tabs").style.left = tb.left + tb.width / 2 - 24 + "px"; // the sections, centred where World history's are
    if (col) { const narrow = S.flat && S.mode === "deep" && innerWidth < 1200; // Flat view in a small window: a narrower Earth card, so the map has the width
      for (const el of [$("#card"), $("#story")]) { el.style.left = col.left + "px"; el.style.top = col.top + "px"; el.style.width = (narrow && el.id === "card" ? Math.min(col.width, Math.max(280, Math.round(innerWidth * .3))) : col.width) + "px"; } }
  } catch (e) {}
}
// In history the card, the search box and the map buttons are World history's own, in the page underneath, while the globe (and the
// map it opens into) is drawn on this page's canvas above them. So the canvas is cut away over each of them: the map opening out no
// longer washes across the panel. Kept while the canvas fades out too, once the map underneath has taken over.
let clipShown = "", clipAt = 0;
function clipCard(now) {
  if (now - clipAt < 80) return; clipAt = now;
  let p = "";
  if (S.mode === "hist") try {
    const fw = histWin(), d = fw.document; let holes = "";
    for (const q of ["#col", "#bar .search", "#layersBtn", "#mapTools .zoom", "#noRecords"]) {
      const el = d.querySelector(q); if (!el || el.hidden) continue;
      const r = el.getBoundingClientRect(); if (r.width < 8 || r.height < 8) continue;
      const cs = fw.getComputedStyle(el); if (cs.visibility === "hidden" || cs.display === "none") continue;
      const x = Math.round(r.left) - 1, y = Math.round(r.top) - 1, w = Math.round(r.width) + 2, h = Math.round(r.height) + 2, k = Math.max(1, Math.min((parseFloat(cs.borderTopLeftRadius) || 0) + 1, w / 2, h / 2));
      holes += ` M${x + k} ${y}h${w - 2 * k}a${k} ${k} 0 0 1 ${k} ${k}v${h - 2 * k}a${k} ${k} 0 0 1 -${k} ${k}h-${w - 2 * k}a${k} ${k} 0 0 1 -${k} -${k}v-${h - 2 * k}a${k} ${k} 0 0 1 ${k} -${k}Z`;
    }
    if (holes) p = `path(evenodd, "M0 0H${W}V${H}H0Z${holes}")`;
  } catch (e) {}
  if (p !== clipShown) { clipShown = p; cv.style.clipPath = mk.style.clipPath = p; }
}
// where the flat map must land: exactly on the World history map in the frame underneath (its projection, then its pan and zoom)
function flatFit() {
  try {
    const iw = $("#hist").contentWindow, c = iw.document.querySelector("#map"), z = c.__zoom, r = c.getBoundingClientRect();
    if (!z || !r.width || !iw.d3) throw 0;
    const edge = []; for (let lon = -180; lon <= 180; lon += 5) edge.push([lon, 84], [lon, -57]);
    for (let lat = -57; lat <= 84; lat += 3) edge.push([-180, lat], [180, lat]);
    const small = r.width < 600, pj = iw.d3.geoNaturalEarth1().fitExtent(r.width <= 760 ? [[4, 72], [r.width - 4, Math.max(220, r.height - 300)]] : [[small ? 4 : 10, small ? 4 : 8], [r.width - (small ? 40 : 56), r.height - (small ? 4 : 30)]], { type: "MultiPoint", coordinates: edge });
    const k = pj.scale(), [tx, ty] = pj.translate();
    return [z.k * k, z.k * tx + z.x + r.left, z.k * ty + z.y + r.top];
  } catch (e) { const a = (G.r * 2.6) / (2 * Math.PI * .8707); return [a, G.cx, G.cy]; }
}
let FIT = null;
function draw(ambient) { // ambient: only the slow motion has changed, so the 2D pins on top need no redrawing
  if (S.mode !== "hist" || S.t < 1 || !S.flat) S.globeOn = true; // the globe is on screen: the Earth's side, history's round globe, or rolling between them
  // The map underneath has taken over and this canvas has faded out: nothing to draw, and no globe pictures to ask for. Also when the
  // globe was never on screen since (the page opening on history, or World history's own card closing): the frame briefly drops
  // data-ready then, and drawing the globe for those 600 ms cost a phone over a second in software and 1.2 MB of globe maps.
  if (S.mode === "hist" && S.t >= 1 && (!S.globeOn || $("#app").dataset.ready && performance.now() - (S.readyAt ?? -1e4) > 600)) { S.globeOn = false; return; }
  if (!globeReady()) { if (S.mode === "deep") noGlobe(); else if (!S.flat) setFlat(true); return; } // no WebGL: the Earth's side goes to its plain pages, history stays flat
  const a = -S.lon * RAD, b = S.lat * RAD, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  const M = [[ca, 0, sa], [sa * sb, cb, -ca * sb], [-sa * cb, sb, ca * cb]]; // world -> view
  const real = clamp((560 - S.ma) / 20, 0, 1), e = early(S.ma), pr = real > 0 ? pair(S.ma) : null;
  if (real > 0 && !pr) { gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); S.dirty = true; return; } // the first map is still on its way: draw nothing, not the artist's impression
  if (!FIT) FIT = flatFit();
  const pxRad = (G.r + (FIT[0] * .87 - G.r) * S.t) * dpr;
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(U.uMi, false, new Float32Array([M[0][0], M[0][1], M[0][2], M[1][0], M[1][1], M[1][2], M[2][0], M[2][1], M[2][2]])); // its transpose: view -> world
  gl.uniformMatrix3fv(U.uM, false, new Float32Array([M[0][0], M[1][0], M[2][0], M[0][1], M[1][1], M[2][1], M[0][2], M[1][2], M[2][2]]));
  gl.uniform1f(U.uT, S.t); gl.uniform2f(U.uCg, G.cx, G.cy); gl.uniform1f(U.uRg, G.r); gl.uniform2f(U.uView, W, H); gl.uniform3f(U.uF, FIT[0], FIT[1], FIT[2]);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pr ? pr[0] : blank); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pr ? pr[1] : blank);
  gl.uniform1f(U.uMix, pr ? pr[2] : 0); gl.uniform2f(U.uTexel, 1 / D.maps.width, 1 / D.maps.height);
  gl.uniform1f(U.uLandMax, D.maps.landMax); gl.uniform1f(U.uSeaMax, D.maps.seaMax); gl.uniform1f(U.uVeg, clamp((470 - S.ma) / 130, 0, 1));
  gl.uniform1f(U.uR, pxRad); gl.uniform1f(U.uTpp, D.maps.width / (2 * Math.PI) / pxRad);
  gl.uniform1f(U.uReal, pr ? real : 0); gl.uniform1f(U.uHeat, e.heat); gl.uniform1f(U.uIce, e.ice); gl.uniform1f(U.uSeed, e.seed); gl.uniform3fv(U.uW, e.w);
  gl.uniform1f(U.uClock, CALM.matches ? 0 : performance.now() / 1000 % 3600);
  const cm = clamp(S.ma, 0, 540) / 20, ci = Math.floor(cm), ice = iceAt(S.ma); gl.uniform3f(U.uClimT, ci, Math.min(ci + 1, 27), cm - ci);
  gl.uniform4f(U.uIceE, ice[0], ice[1], ice[2], CLIM.ready ? 1 : 0);
  gl.uniform1f(U.uNowW, NOWC.ready ? clamp((10 - S.ma) / 7.4, 0, 1) : 0); // today's climate in full from 2.6 million years ago, none before 10
  const ka = S.ma * 1000, gf = clamp(25 - ka, 0, 13), gi = Math.floor(gf); // the glacial ice: drawn where its maps exist, 25,000 to 12,000 years ago
  gl.uniform4f(U.uGlacT, gi, Math.min(gi + 1, 13), gf - gi, GLAC.ready ? clamp(26 - ka, 0, 1) : 0); // the molten Earth's slow churn; still for readers who ask for less motion
  gl.uniform1f(U.uPol, HT.has ? S.pol : 0); gl.uniform3f(U.uH, HT.aff[0], HT.aff[1], HT.aff[2]); gl.uniform2f(U.uHs, HT.size[0], HT.size[1]);
  const s = [-.46, .36, .81], sl = Math.hypot(...s); gl.uniform3f(U.uSun, s[0] / sl, s[1] / sl, s[2] / sl);
  gl.drawArrays(gl.TRIANGLES, 0, NV);
  if (!ambient) drawPins(M);
}

// ---------------------------------------------------------------- the card (the Earth part; in history the World history card shows)
function unitAt(ma) { return leaves.find((u) => ma <= u.from && ma > u.to) || (ma <= 0 ? leaves[leaves.length - 1] : leaves[0]); }
let shown = "", picUnit = null, cardPics = [];
function renderCard() {
  const [n, u] = ageParts(S.ma), unit = unitAt(S.ma), near = S.ma < .1;
  const sub = `${unit.name} ${unit.rank}` + (near ? ` · ${yearText(Math.round((NOW_YEAR - S.ma * 1e6) / 1000) * 1000)}` : "");
  const gallery = nearMile >= 0 ? MILES[nearMile]?.item?.gallery : null;
  const key = n + u + unit.id + near + (gallery?.story || ""); if (key === shown) return; shown = key;
  $("#ageNum").textContent = n; $("#ageUnit").textContent = u; $("#ageSub").textContent = sub;
  $("#chipSw").style.background = unit.color; $("#chipName").textContent = unit.name;
  $("#tagline").textContent = unit.tagline || "";
  // the period in full, as Earth history tells it: the world, life and climate (the card scrolls; the flat map keeps it short behind "Read more")
  $("#body").innerHTML = [["The world", unit.world], ["Life", unit.life], ["Climate", unit.climate]].filter(([, t]) => t).map(([h, t]) => `<h2>${h}</h2><p>${esc(t)}</p>`).join("");
  const at = unit.id + (gallery?.story || "") + (sceneAt(unit)?.id || ""); if (at !== picUnit) { picUnit = at; cardPics = picsFor(unit, gallery); const po = $("#picOpen"); po.hidden = !cardPics.length;
    if (cardPics.length) { const im = $("#picImg"); im.dataset.fb = cardPics[0].image; im.src = sized(cardPics[0], 500); $("#picN").textContent = picCount(cardPics, `${cardPics.length} pictures`); } }
  const hint = $("#hint"); hint.hidden = !near;
  if (near) { const y = Math.max(0, Math.round((S.ma - JOIN) * 1e6 / 1000) * 1000); hint.innerHTML = y ? `<b>History begins in ${num(y)} years.</b> Keep going and the first peoples and states appear on the globe.` : "<b>History begins here.</b>"; }
  $("#trust").textContent = S.ma > MAPPED ? "Artist's impression: no map of the Earth this old is drawn here." : (S.ma > 300 ? "Rough map: reconstructions of this time differ by 600 to 1,600 km." : "Reconstructed map: PALEOMAP, Scotese and Wright 2018.")
    + " Land colours: a climate model (Pohl et al. 2022), and today's climate for recent times (Beck et al. 2018). Ice sheets: geological evidence; the last ice age's from NADI-1 and DATED-1.";
}

// ---------------------------------------------------------------- step into this world: the pictures of a time, full screen
const STD = [120, 250, 330, 500, 960, 1280, 1920]; // the thumbnail widths Wikimedia serves
function sized(p, w) { const u = p.image; if (!/\/\d+px-/.test(u)) return u; const fit = STD.filter((x) => !p.width || x <= p.width); if (!fit.length) return u; return u.replace(/\/\d+px-/, `/${fit.find((x) => x >= w) || fit[fit.length - 1]}px-`); }
let byUnit = {};
function picsFor(u, gallery) { // event-specific pictures, otherwise the period's own pictures and its parents'
  if (gallery) {
    const story = (D.stories || []).find((s) => s.id === gallery.story), all = (story?.chapters || []).flatMap((c) => c.pics || []), byId = new Map([...all, ...(D.images || [])].map((p) => [p.id, p]));
    const selected = [...(gallery.images || []), ...(gallery.fossils || [])].map((id) => { const p = byId.get(id), note = gallery.notes?.[id]; return p && note ? { ...p, caption: p.caption + " " + note } : p; }).filter(Boolean);
    if (selected.length) return selected;
  }
  let list = (D.images || []).filter((p) => p.unit === u.id && !p.storyOnly).sort((a, b) => (a.galleryOrder ?? 2) - (b.galleryOrder ?? 2) || (b.quality || 0) - (a.quality || 0));
  const keepProterozoicEvidence = u.id === "paleoproterozoic" || u.id === "mesoproterozoic" || u.id === "tonian" || u.id === "cryogenian";
  for (let p = byUnit[u.parent]; p && (list.length < 6 || keepProterozoicEvidence); p = byUnit[p.parent]) list = list.concat((D.images || []).filter((q) => q.unit === p.id && !q.storyOnly && (!keepProterozoicEvidence || imageKind(q)[0] === "evidence")));
  const s = sceneAt(u); // a scene of this very time comes first
  return s ? [{ scene: s, image: s.still, caption: s.title, credit: s.credit, license: s.license, page: s.page }, ...list] : list;
}
const sceneAt = (u) => (D.scenes || []).find((s) => s.unit === u.id && !s.galleryHidden && S.ma <= s.from && S.ma >= s.to);
const picCount = (list, plain) => list[0]?.scene ? `A scene and ${list.length - 1} pictures` : plain;
// Image type records describe the subject, so a museum model can be tagged as a reconstruction even though the image is a photograph.
function imageKind(p) {
  const id = p.id || "", desc = `${p.caption || ""} ${p.note || ""}`.toLowerCase();
  if (p.type === "comparison") return ["world", "Illustrated comparison"];
  if (p.scene || id.startsWith("ai-") || /ai.generated/i.test(p.credit || "")) return ["world", "AI reconstruction"];
  if (p.type === "fossil") return ["evidence", /\b(cast|replica)\b/.test(desc) ? "Photograph of a fossil cast" : "Fossil photograph"];
  if (p.type === "rock") return ["evidence", "Geology photograph"];
  if (p.type === "landscape") return ["evidence", "Photograph of a place today"];
  if (p.type === "map" || /(?:^|[-_])(map|graph)(?:[-_]|$)/.test(id) || /^(a |the )?(world )?map\b/.test(desc)) return ["evidence", "Scientific map or diagram"];
  if (id === "neanderthal-nhm" || (!/\b3d model\b/.test(desc) && /\b(diorama|museum model|life.size model|life model|model of|model at|model in|model .*museum|reconstruction .*museum|forensic facial approximation)\b/.test(desc))) return ["evidence", "Photograph of a reconstruction or model"];
  return ["world", "Artist’s reconstruction"];
}
const IM = { all: [], list: [], i: 0, when: "", section: "world" };
const imTitle = (p) => p.subject || p.scene?.title || p.storyChapter?.title || imageKind(p)[1];
function imSection(section, anchor) {
  const list = IM.all.filter((p) => imageKind(p)[0] === section); if (!list.length) return;
  IM.section = section; IM.list = list;
  document.querySelectorAll("#imSections [data-section]").forEach((b) => { const k = b.dataset.section; b.setAttribute("aria-pressed", k === section ? "true" : "false"); b.disabled = !IM.all.some((p) => imageKind(p)[0] === k); });
  $("#imThumbs").hidden = list.length < 2;
  $("#imThumbs").innerHTML = list.map((p, k) => `<button type="button" data-k="${k}" aria-label="${esc(`${imTitle(p)}, picture ${k + 1}`)}"><img src="${esc(sized(p, 250))}" data-fb="${esc(p.image)}" alt="" loading="lazy"></button>`).join("");
  let i = list.indexOf(anchor); if (i < 0 && anchor?.storyChapter) { i = list.findIndex((p) => p.storyChapter?.i >= anchor.storyChapter.i); if (i < 0) i = list.length - 1; } imShow(Math.max(0, i));
}
function imOpen(list, i, when) { if (!list.length) return; IM.all = list; IM.when = when || ""; setPlaying(false); IM.back = document.activeElement; $("#immerse").hidden = false;
  const anchor = list[i || 0], section = list.some((p) => imageKind(p)[0] === "world") ? "world" : "evidence"; if (anchor.scene) scEnter(); imSection(section, anchor); $("#imClose").focus(); }
function imStory() { // one continuous picture journey, starting at the chapter the reader opened
  if (!ST) return; const list = []; let start = 0;
  ST.story.chapters.forEach((c, i) => { if (i === ST.i) start = list.length; (c.pics || []).forEach((p) => list.push({ ...p, storyChapter: { i, title: c.title, date: c.dateLabel || "" } })); });
  imOpen(list, start, ST.story.title);
}
function imShow(i) { const n = IM.list.length; IM.i = (i + n) % n; const p = IM.list[IM.i], src = sized(p, innerWidth * Math.min(devicePixelRatio || 1, 2) > 1400 ? 1920 : 1280);
  scShow(p.scene);
  const im = $("#imImg"); im.hidden = !!p.scene; im.dataset.fb = p.image;
  const stage = im.parentElement;
  $("#immerse").classList.toggle("full", !p.scene && (p.type === "comparison" || /size-comparison|poster/.test(p.id || ""))); imZoom(1); // a chart or poster fills the window
  stage.style.setProperty("--im-aspect", p.width && p.height ? p.width / p.height : 1.5);
  im.onload = () => { if (im.naturalHeight) stage.style.setProperty("--im-aspect", im.naturalWidth / im.naturalHeight); };
  if (!p.scene) im.src = src;
  im.alt = imTitle(p); $("#imBg").style.backgroundImage = p.scene ? `url("${sized(p, 500)}")` : "";
  const title = $("#imTitle"), full = $("#imFull"); title.hidden = full.hidden = !!p.scene;
  title.textContent = imTitle(p); full.href = sized(p, p.width || 1920);
  const size = p.size, badge = $("#imSize"); badge.hidden = !size || !!p.scene;
  const measures = size ? ["height", "length", "width", "weight"].filter((key) => size[key]).map((key) => `${key[0].toUpperCase() + key.slice(1)}: ${esc(size[key])}`).join(" · ") : "";
  badge.innerHTML = size ? `<strong>${esc(size.name)}</strong><span>${measures}</span><small>${esc(size.note || "Estimated; varies by individual")}</small>` : "";
  const chapter = p.storyChapter, context = chapter ? chapter.title : p.imageDateLabel ? byUnit[p.unit]?.name : IM.when;
  $("#imWhen").textContent = [context, p.imageDateLabel || chapter?.date, imageKind(p)[1], `${IM.i + 1} of ${n}`].filter(Boolean).join(" · ");
  if (!p.scene) $("#imCap").textContent = p.caption || "";
  const a = $("#imCred"); a.textContent = [p.credit, p.license, /commons\.wikimedia\.org/.test(p.page || "") ? "Wikimedia Commons" : "Source"].filter(Boolean).join(" · "); a.href = p.page || p.image;
  document.querySelectorAll("#imThumbs button").forEach((b) => { if (+b.dataset.k === IM.i) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
  $("#imThumbs [aria-current]")?.scrollIntoView({ inline: "center", block: "nearest" });
  $("#imPrev").hidden = $("#imNext").hidden = n < 2; }
// A chart or poster (the comparisons, size charts and the Homo poster) is too dense to read beside its caption, so it fills the window:
// a click zooms in 2.5 times where it lands, dragging moves around it, the wheel zooms, and a click while zoomed goes back
const IZ = { z: 1, x: 0, y: 0, drag: null, moved: false };
function imZoom(z, cx, cy) {
  const im = $("#imImg"), st = im.parentElement, r = st.getBoundingClientRect();
  if (z <= 1) { IZ.z = 1; IZ.x = 0; IZ.y = 0; }
  else { const px = (cx ?? r.left + r.width / 2) - r.left, py = (cy ?? r.top + r.height / 2) - r.top; IZ.x = px - (px - IZ.x) * z / IZ.z; IZ.y = py - (py - IZ.y) * z / IZ.z; IZ.z = z; }
  im.style.transform = IZ.z > 1 ? `translate(${IZ.x}px, ${IZ.y}px) scale(${IZ.z})` : ""; st.classList.toggle("zoomed", IZ.z > 1);
}
function imZoomWire() {
  const st = $(".imstage"), full = () => $("#immerse").classList.contains("full"); if (!st) return;
  st.addEventListener("pointerdown", (e) => { if (!full()) return; IZ.drag = { x: e.clientX, y: e.clientY }; IZ.moved = false; try { st.setPointerCapture(e.pointerId); } catch (err) { /* not every pointer can be captured */ } });
  st.addEventListener("pointermove", (e) => { if (!IZ.drag) return; const dx = e.clientX - IZ.drag.x, dy = e.clientY - IZ.drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) IZ.moved = true;
    if (IZ.moved && IZ.z > 1) { IZ.x += dx; IZ.y += dy; IZ.drag = { x: e.clientX, y: e.clientY }; $("#imImg").style.transform = `translate(${IZ.x}px, ${IZ.y}px) scale(${IZ.z})`; } });
  const up = (e) => { if (!IZ.drag) return; if (!IZ.moved) imZoom(IZ.z > 1 ? 1 : 2.5, e.clientX, e.clientY); IZ.drag = null; };
  st.addEventListener("pointerup", up); st.addEventListener("pointercancel", () => { IZ.drag = null; });
  st.addEventListener("wheel", (e) => { if (!full()) return; e.preventDefault(); imZoom(clamp(IZ.z * Math.exp(-clamp(e.deltaY, -120, 120) * .002), 1, 6), e.clientX, e.clientY); }, { passive: false });
}
function imClose() { const chapter = IM.list[IM.i]?.storyChapter; scShow(null); $("#immerse").hidden = true; if (chapter && ST && chapter.i !== ST.i) storyGo(chapter.i); if (IM.back?.isConnected && IM.back !== document.body) IM.back.focus(); else document.activeElement?.blur(); } // Safari does not focus a clicked button

// ---------------------------------------------------------------- a scene: one time seen from the ground, with captions that say how sure we are
// A video when the scene has one, else its still picture on a clock of its own; either way the captions follow one number, t (0 to 1).
// The Moon is drawn here and not by whoever made the picture, so that there is one Moon, of the right size, lit from the side of the Sun.
const SC = { s: null, t: 0, on: false, beat: -1, at: 0, raf: 0, parts: [] };
const SURE = { well: "Well supported", likely: "Likely", estimate: "Estimate" };
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function scEnter() { // the globe opens onto the ground
  const r = $("#grab").getBoundingClientRect(), el = $("#immerse"); if (calm() || !r.width || !el.animate) return;
  const c = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`;
  el.animate([{ clipPath: `circle(${r.width / 2}px at ${c})`, opacity: 0 }, { clipPath: `circle(${r.width / 2}px at ${c})`, opacity: 1, offset: .35 }, { clipPath: `circle(${Math.hypot(innerWidth, innerHeight)}px at ${c})`, opacity: 1 }], { duration: 1100, easing: "ease-in" });
}
// A crescent, lit from the right: the angle from the Sun sets how much of it is lit
function moonPath(r, elong) { const x = r * Math.abs(Math.cos(elong * Math.PI / 180)); return `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${x} ${r} 0 0 ${elong < 90 ? 0 : 1} 0 ${-r}Z`; }
const CRATERS = [[-3, -4, 1.6], [3, -5, 1.1], [5, 1, 1.8], [-5, 2, 1.3], [0, 4.5, 1.5], [1, -1, 1], [-1, 7, .8], [6, -3, .7], [4, 5.5, .9], [-7, -1, .7]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("");
const moonDisc = (r, seas) => `<svg viewBox="-10 -10 20 20" width="${r * 2}" height="${r * 2}" aria-hidden="true"><circle r="10" fill="#cfccc4"/><g fill="#b4b1a9">${CRATERS}</g>${seas ? '<g fill="#85837d"><ellipse cx="-3" cy="-3.5" rx="3.6" ry="2.8"/><ellipse cx="3" cy="-3" rx="2.1" ry="1.8"/><ellipse cx="5" cy="0" rx="2" ry="1.6"/><ellipse cx="-5" cy="2" rx="2.4" ry="3"/></g>' : ""}</svg>`;
function scShow(s) {
  const v = $("#scVideo"); cancelAnimationFrame(SC.raf); v.pause(); SC.s = s || null; SC.on = false; $("#scene").hidden = $("#scSure").hidden = !s; $("#immerse").classList.toggle("sc", !!s);
  if (!s) { if (v.src) { v.removeAttribute("src"); v.load(); } return; }
  SC.t = 0; SC.beat = -1; scWhy(false);
  const im = $("#scStill"); im.src = s.still; im.alt = s.alt || ""; im.hidden = false; v.hidden = true;
  // a part may have a picture of its own, stacked over the still: the pictures cross-fade as the parts change (not over a video)
  $("#scView").querySelectorAll(".scPart").forEach((e) => e.remove());
  SC.parts = s.beats.map((b) => { if (!b.image) return null; const el = document.createElement("img"); el.className = "scPart"; el.alt = ""; el.decoding = "async"; el.src = b.image; $("#scMoon").before(el); return el; }); v.muted = true; $("#scSound").hidden = true; $("#scSound").setAttribute("aria-pressed", "false");
  $("#scBeats").innerHTML = s.beats.map((b, i) => `<button type="button" data-b="${i}" style="flex:${(s.beats[i + 1]?.at ?? 1) - b.at}"><i></i>${esc(b.name)}</button>`).join("");
  $("#scWhy").innerHTML = s.know.map((p) => `<p>${esc(p)}</p>`).join("") + `<h3>Sources</h3><ul>${s.sources.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a></li>`).join("")}</ul>`;
  const m = s.moon;
  if (m) { // width on the picture: the Moon is .518 degrees across today, and the view is m.field degrees wide
    const d = .518 * m.wide / m.field * 100;
    $("#scMoon").style.cssText = `left:${m.x * 100}%;top:${m.y * 100}%;width:${d}%`;
    $("#scMoon").innerHTML = `<svg viewBox="-10.5 -10.5 21 21"><clipPath id="scLit"><path d="${moonPath(10, m.elongation)}"/></clipPath><circle r="10" fill="#3f3d36" opacity=".55"/><g clip-path="url(#scLit)"><circle r="10" fill="#d9d6cc"/><g fill="#b9b6ac">${CRATERS}</g></g><circle r="${10 / m.wide}" class="now"/></svg>`;
    $("#scMoons").innerHTML = `<b>The Moon's size, enlarged</b><div><figure>${moonDisc(15 * m.wide)}<figcaption>Then</figcaption></figure><figure>${moonDisc(15, true)}<figcaption>Now</figcaption></figure></div>`;
  }
  if (s.video && !calm()) { v.src = s.video; v.hidden = false; $("#scSound").hidden = false; v.onerror = () => { v.hidden = true; $("#scSound").hidden = true; }; } // no video: the still carries the scene
  scPlay(!calm()); scDraw();
}
const scFilm = () => { const v = $("#scVideo"); return !v.hidden && v.duration > 0 ? v : null; };
function scPlay(on) {
  const v = $("#scVideo"); if (on && SC.t >= 1) scSeek(0);
  SC.on = on; SC.at = performance.now(); if (!v.hidden) on ? v.play().catch(() => {}) : v.pause();
  $("#scPlayIcon").setAttribute("d", on ? "M7 5h4v14H7zM13 5h4v14h-4z" : "M8 5v14l11-7z"); $("#scPlay").setAttribute("aria-label", on ? "Pause" : SC.t >= 1 ? "Play again" : "Play");
  cancelAnimationFrame(SC.raf); if (on) SC.raf = requestAnimationFrame(scTick);
}
function scTick(now) {
  if (!SC.on || !SC.s) return; const v = scFilm();
  if (v) SC.t = v.ended ? 1 : v.currentTime / v.duration; else SC.t = Math.min(1, SC.t + (now - SC.at) / 1000 / SC.s.seconds);
  SC.at = now; scDraw(); if (SC.t >= 1) return scPlay(false); SC.raf = requestAnimationFrame(scTick);
}
function scSeek(t) { SC.t = t; const v = scFilm(); if (v) v.currentTime = t * v.duration; scDraw(); }
function scDraw() {
  const s = SC.s; if (!s) return; const b = s.beats.reduce((k, x, i) => SC.t >= x.at - 1e-6 ? i : k, 0);
  $("#scView").style.setProperty("--z", scFilm() || calm() ? 1 : 1 + SC.t * .07);
  const moon = !!s.moon && SC.t >= s.moon.at - 1e-6; $("#scMoon").classList.toggle("on", moon); $("#scMoons").hidden = !moon;
  [...$("#scBeats").children].forEach((el, i) => { const a = s.beats[i].at, z = s.beats[i + 1]?.at ?? 1; el.firstChild.style.setProperty("--p", clamp((SC.t - a) / (z - a), 0, 1)); });
  if (b === SC.beat) return; SC.beat = b; const x = s.beats[b], film = !!scFilm();
  (SC.parts || []).forEach((el, i) => el && el.classList.toggle("on", i === b && !film)); $("#scStill").alt = (!film && x.image && x.alt) || s.alt || "";
  const own = x.image && !film ? x : s, cr = $("#imCred"); // the credit is the picture's on screen
  cr.textContent = [own.credit, own.license, /commons\.wikimedia\.org/.test(own.page || "") ? "Wikimedia Commons" : own.page ? "Source" : ""].filter(Boolean).join(" · "); cr.href = own.page || own.image || s.page;
  $("#imCap").textContent = x.text; $("#scSure").textContent = SURE[x.sure]; $("#scSure").className = x.sure;
  [...$("#scBeats").children].forEach((el, i) => i === b ? el.setAttribute("aria-current", "step") : el.removeAttribute("aria-current"));
}
function scWhy(on) { $("#scWhy").hidden = !on; $("#scene").classList.toggle("why", on); $("#scKnow").textContent = on ? "Back to the scene" : "How do we know?"; $("#scKnow").setAttribute("aria-expanded", on); if (on) { scPlay(false); $("#scWhy").scrollTop = 0; } }

// ---------------------------------------------------------------- moments: a thread of the Earth's history told in chapters on the globe
const SHARE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';
// Share (share.js): the plain page of a period or a story, which has its own picture of the globe (tools/seo.py, tools/og.mjs)
function earthShare(opener) {
  if (ST) return atlasShare({ path: `earth/stories/${ST.story.id}/`, pic: `earth/story-${ST.story.id}`, title: ST.story.title }, opener);
  const u = unitAt(S.ma); atlasShare({ path: `earth/${u.id}/`, pic: `earth/${u.id}`, title: `The Earth in the ${u.name}` }, opener);
}
const SHOW_UNI_STORIES = false; // the universe's stories are switched off for now (they repeated the film's scene cards); true lists them again
let ST = null, fly = null, USTORIES = []; // USTORIES: the universe's stories (universe/stories.json), listed before the Earth's and played on the universe page
const uniHref = (s) => `universe/#s/${encodeURIComponent(s.id)}/${Math.min((SEEN[s.id] || 0) + 1, s.chapters.length)}`; // opened at the first chapter not yet read
const rangeOf = (s) => `${ageParts(s.from).join(" ").replace(" ago", "")} to ${s.to < .001 ? "today" : ageParts(s.to).join(" ")}`;
const thumb = (u) => /\/\d+px-/.test(u) ? u.replace(/\/\d+px-/, "/500px-") : u;
// how far each moment has been read, kept in this browser (as World history keeps its own)
const SEEN = (() => { try { return JSON.parse(localStorage.getItem("one.moments") || "{}") || {}; } catch (e) { return {}; } })();
function momentList() { // the Earth's moments as a side pane, oldest first
  const L = [...(D.stories || [])].sort((a, b) => b.from - a.from);
  const all = [...USTORIES, ...L];
  $("#mTotal").textContent = all.length; $("#mCount").textContent = `${all.filter((s) => (SEEN[s.id] || 0) >= s.chapters.length).length} of ${all.length} finished`;
  $("#momentRows").innerHTML = USTORIES.map((s) => { const n = Math.min(SEEN[s.id] || 0, s.chapters.length), st = !n ? "" : n >= s.chapters.length ? "done" : "doing";
    return `<a class="erow" href="${esc(uniHref(s))}"><span class="mark ${st}" style="--p:${Math.max(.06, n / s.chapters.length)}" aria-label="${st === "done" ? "Finished" : st ? `Started: ${n} of ${s.chapters.length} read` : "Not started"}"></span><img src="${esc(s.img)}" alt="" loading="lazy"><span class="t"><b>${esc(s.title)}</b><small>${esc(s.range)}</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>`; }).join("") + L.map((s) => { const p = s.chapters.flatMap((c) => c.pics || [])[0], n = Math.min(SEEN[s.id] || 0, s.chapters.length), st = !n ? "" : n >= s.chapters.length ? "done" : "doing";
    return `<button type="button" class="erow" data-s="${esc(s.id)}"><span class="mark ${st}" style="--p:${Math.max(.06, n / s.chapters.length)}" aria-label="${st === "done" ? "Finished" : st ? `Started: ${n} of ${s.chapters.length} read` : "Not started"}"></span>${p ? `<img src="${esc(sized(p, 250))}" data-fb="${esc(p.image)}" alt="" loading="lazy">` : '<span class="noimg"></span>'}<span class="t"><b>${esc(s.title)}</b><small>${esc(spanOf(s))}</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`; }).join("");
}
function spanOf(s) { const a = ageParts(s.from), b = ageParts(Math.max(s.to, .001)); return a[1] === b[1] ? `${a[0]} to ${b[0]} ${a[1]}` : `${a[0]} ${a[1].replace(" years ago", "")} to ${b[0]} ${b[1]}`; } // "252 to 66 million years ago"
function listOpen(on) { on ? ($("#app").dataset.list = "1") : delete $("#app").dataset.list; if (on) { momentList(); $("#mlist").scrollTop = 0; } shell(); }
function storyStart(id) {
  const s = (D.stories || []).find((x) => x.id === id); if (!s) return;
  listOpen(false); setPlaying(false); if (S.flat) setFlat(false); if (S.mode === "hist") enterDeep(JOIN);
  ST = { story: s, i: 0, t0: 0 }; $("#app").dataset.story = "1"; $("#sdock").hidden = false; layout(); storyGo(0); shell();
}
function storyGo(i) {
  const s = ST.story; ST.i = clamp(i, 0, s.chapters.length - 1); const c = s.chapters[ST.i], p = (c.pics || []).find((x) => imageKind(x)[0] === "world") || (c.pics || [])[0];
  S.ma = clamp(c.ma, 0, OLDEST); S.dirty = true;
  const to = c.then || (c.ma < 1 ? c.focus : null); if (to) fly = { lon0: S.lon, lat0: S.lat, dl: ((to[0] - S.lon + 540) % 360) - 180, dp: clamp(to[1], -70, 70) - S.lat, t: 0 };
  if ((SEEN[s.id] || 0) < ST.i + 1) { SEEN[s.id] = ST.i + 1; try { localStorage.setItem("one.moments", JSON.stringify(SEEN)); } catch (e) {} }
  $("#story").innerHTML = `<div class="chead"><button type="button" class="back" data-act="list"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Stories</button><span class="count">${ST.i + 1} of ${s.chapters.length}</span><button type="button" class="hshare" data-act="share" aria-label="Share this story">${SHARE_ICON}</button></div>
    <div class="kicker">${esc(s.title)}</div>
    ${p ? `<figure><button type="button" class="story-photo${p.type === "comparison" ? " comparison" : ""}" aria-label="Open picture gallery"><img src="${esc(thumb(p.image))}" data-fb="${esc(p.image)}" alt="${esc(p.caption || "")}"></button><figcaption>${esc(p.credit || "")}${p.license ? ", " + esc(p.license) : ""}</figcaption></figure>` : ""}
    <h1>${esc(c.title)}</h1><div class="sub">${esc(c.dateLabel || "")}${c.place ? " \u00b7 " + esc(c.place) : ""}</div><p>${esc(c.text)}</p><div class="rms"><button type="button" class="rm" data-act="more">Read the full chapter</button><button type="button" class="rm" data-act="share">Share</button></div>
    <div class="snav"><button type="button" data-act="prev" ${ST.i ? "" : "disabled"}>Previous</button><button type="button" class="go" data-act="next">${ST.i < s.chapters.length - 1 ? "Next chapter" : "Finish"}</button></div>`;
  $("#story").classList.remove("open"); $("#story").scrollTop = 0; ST.t0 = performance.now(); storyBar(); shell(); window.PHONE?.story();
}
function storyBar() { // the moment's timeline: a segment and a date per chapter, and the chapters' names as badges above them, in two rows
  if (!ST) return; const s = ST.story, n = s.chapters.length, cur = ST.i, w = $("#sBar").clientWidth || 800, seg = (w + 3) / n;
  $("#sBar").innerHTML = s.chapters.map((c, k) => `<button type="button" tabindex="-1" class="sseg${k === cur ? " on" : k < cur ? " seen" : ""}" data-c="${k}" title="${esc(c.title)}">${k === cur ? "<i></i>" : ""}</button>`).join("");
  $("#sBadges").innerHTML = s.chapters.map((c, k) => `<button type="button" class="sbadge${k === cur ? " on" : k < cur ? " seen" : ""}" data-c="${k}"${k === cur ? ' aria-current="step"' : ""} title="${esc(c.title)}">${esc(c.title)}</button>`).join("");
  let last = -99; $("#sDates").innerHTML = s.chapters.map((c, k) => { const x = k * seg; if (x - last < 62 && k !== cur) return ""; last = x; return `<span class="${k === cur ? "on" : ""}" style="left:${x}px">${esc(ageParts(c.ma).join(" ").replace(" million years ago", " M").replace(" billion years ago", " bn").replace(" years ago", " yr"))}</span>`; }).join("");
  // names: this chapter first, then outwards from it, each in the first of two rows where it has room over its own segment
  const els = [...$("#sBadges").children], rows = [[], []], order = s.chapters.map((_, k) => k).sort((a, b) => Math.abs(a - cur) - Math.abs(b - cur));
  for (const k of order) { const el = els[k], bw = el.offsetWidth, cx = k * seg + (seg - 3) / 2, l = clamp(cx - bw / 2, 0, Math.max(0, w - bw)), r = l + bw;
    const row = rows.findIndex((R) => R.every(([a, b]) => r + 6 <= a || l >= b + 6));
    if (row < 0) { el.classList.add("hid"); continue; } rows[row].push([l, r]); el.style.left = l + "px"; el.style.top = (row ? 0 : 26) + "px"; } // the nearer row is the one just above the bar
}
function storyEnd() { ST = null; delete $("#app").dataset.story; $("#sdock").hidden = true; setPlaying(false); setTimeout(() => { layout(); shell(); }, 0); shown = ""; S.ma = Math.max(S.ma, JOIN); S.dirty = true; mk.getContext("2d").clearRect(0, 0, mk.width, mk.height); }
const mk = $("#marks");
function drawPins(M) { // the chapter's fossil sites, where they sat at the time (only on the round globe)
  const x = mk.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); if (S.t > .01 || S.mode !== "deep") return;
  // a story's sites; or else the turning point the time is on, where it happened (the asteroid at Chicxulub, the oldest fossils in the Pilbara)
  let sites = ST ? ST.story.chapters[ST.i].sites || [] : [];
  let note = "";
  if (!ST && nearMile >= 0) { const m = MILES[nearMile], it = m.item || {}, place = it.place || it.oldest?.place;
    if (it.then || (S.ma < 1 && it.lonlat)) sites = [{ name: place || m.title, then: it.then, lonlat: it.lonlat }];
    else note = place ? `${m.label}: found at ${place}. No map of the Earth this old can show where that was then.` : `${m.label}: a change across the whole planet, not in one place.`; }
  if (note) { // under the globe, where it does not hide it
    x.font = '500 13px "Inter", system-ui, sans-serif'; const words = note.split(" "), lines = [], maxW = Math.min(W - 40, G.r * 2.1); let ln = "";
    for (const w of words) { const t = ln ? ln + " " + w : w; if (x.measureText(t).width > maxW && ln) { lines.push(ln); ln = w; } else ln = t; } lines.push(ln);
    const lh = 18, bw = Math.max(...lines.map((l) => x.measureText(l).width)) + 28, bh = lines.length * lh + 16, bx = G.cx - bw / 2, by = Math.min(H - bh - 8, G.cy + G.r * .72);
    const dark = document.documentElement.dataset.theme === "midnight";
    x.fillStyle = dark ? "rgba(25,25,24,.94)" : "rgba(255,255,255,.95)"; x.strokeStyle = dark ? "#3a3a36" : "#d9e3dc"; x.lineWidth = 1;
    x.beginPath(); x.roundRect(bx, by, bw, bh, 12); x.fill(); x.stroke();
    x.fillStyle = dark ? "#f2f2ee" : "#15211b"; x.textAlign = "center"; x.textBaseline = "alphabetic"; lines.forEach((l, i) => x.fillText(l, G.cx, by + 8 + 13 + i * lh)); x.textAlign = "left"; }
  const boxes = [];
  for (const t of sites) {
    const ll = t.then || (S.ma < 1 ? t.lonlat : null); if (!ll) continue;
    const l = ll[0] * RAD, p = ll[1] * RAD, w = [Math.cos(p) * Math.sin(l), Math.sin(p), Math.cos(p) * Math.cos(l)], v = M.map((r) => r[0] * w[0] + r[1] * w[1] + r[2] * w[2]); if (v[2] < .08) continue;
    const px = G.cx + G.r * v[0], py = G.cy - G.r * v[1];
    x.fillStyle = "#e5402a"; x.strokeStyle = "#fff"; x.lineWidth = 2; x.beginPath(); x.arc(px, py, 6, 0, 7); x.fill(); x.stroke();
    // the name beside the pin, on screen and clear of the others: right, left, above, below; a long name loses its place after the first comma
    x.font = '700 13px "Source Serif 4", Georgia, serif'; let name = t.name, tw = x.measureText(name).width;
    const fits = (a) => a >= 8 && a + tw <= W - 8, room = (a, b) => boxes.every((o) => a + tw < o[0] || a > o[2] || b < o[1] || b - 14 > o[3]);
    const spotsFor = () => [[px + 14, py + 4], [px - 14 - tw, py + 4], [px - tw / 2, py - 14], [px - tw / 2, py + 24]];
    let spots = spotsFor(); if (!spots.some(([a]) => fits(a)) && name.includes(",")) { name = name.split(",")[0]; tw = x.measureText(name).width; spots = spotsFor(); }
    const at = spots.find(([a, b]) => fits(a) && room(a, b)) || spots.find(([a]) => fits(a)) || [clamp(px - tw / 2, 8, W - 8 - tw), py - 14]; boxes.push([at[0], at[1] - 14, at[0] + tw, at[1]]);
    x.lineWidth = 4; x.strokeStyle = "rgba(255,255,255,.92)"; x.strokeText(name, at[0], at[1]); x.fillStyle = "#111"; x.fillText(name, at[0], at[1]);
  }
}

// ---------------------------------------------------------------- one timeline in two parts
function buildTimeline() {
  const dark = (c) => { const n = parseInt(c.slice(1), 16); return (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)) < 120; }; // white names on the dark bands
  $("#stripStrata").innerHTML = leaves.map((u) => `<i style="left:${X(u.from) * 100}%;width:${Math.max(0, X(Math.max(u.to, JOIN)) - X(u.from)) * 100}%;background:${u.color}"></i>`).join("");
  $("#strata").innerHTML = leaves.map((u) => `<i title="${esc(u.name)}" data-w="${Math.max(0, X(Math.max(u.to, JOIN)) - X(u.from))}" style="left:${X(u.from) * 100}%;width:${Math.max(0, X(Math.max(u.to, JOIN)) - X(u.from)) * 100}%;background:${u.color};color:${dark(u.color) ? "#fff" : "#111"}">${esc(u.name)}</i>`).join("");
  // the turning points for life, as on the Earth history page: a diamond on the band and a name above it
  MILES = (D.milestones || []).filter((m) => m.ma > JOIN).map((m) => { const [t, id] = m.ref.split(":"); return { ...m, item: t === "e" ? D.events.find((e) => e.id === id) : D.origins.find((o) => o.id === id) }; }).filter((m) => m.item);
  $("#miles").innerHTML = MILES.map((m, i) => `<button type="button" class="mile ${m.kind}" data-m="${i}" title="${esc(m.title)}">${esc(m.label)}</button>`).join("");
  $("#mileMarks").innerHTML = MILES.map((m, i) => `<i class="${m.kind}" data-m="${i}" style="left:${X(m.ma) * 100}%" role="button" tabindex="-1" aria-label="${esc(m.title)}, ${esc(ageParts(m.ma).join(" "))}" data-label="${esc(m.label)} · ${esc(ageParts(m.ma).join(" ").replace(" million years ago", " M").replace(" billion years ago", " bn"))}"></i>`).join("");
  const bands = (named) => HERAS.map(([a, b, n, sh, col]) => `<i title="${esc(n)}"${named ? ` data-w="${HX(b) - HX(a)}" data-s="${esc(sh)}"` : ""} style="left:${HX(a) * 100}%;width:${(HX(b) - HX(a)) * 100}%;background:${col}">${named ? esc(n) : ""}</i>`).join("");
  $("#hbands").innerHTML = bands(true); $("#stripHist").innerHTML = bands(false);
}
let shownF = -1, MILES = [], nearMile = -1;
function drawTimeline(force) {
  const f = S.f, deep = 1 - f;
  if (force || Math.abs(f - shownF) > .0005) {
    shownF = f;
    $("#tlDeep").style.width = deep * 100 + "%"; $("#tlHist").style.width = f * 100 + "%";
    $("#tlDeep").classList.toggle("folded", deep < .25); $("#tlHist").classList.toggle("folded", f < .25);
    $("#capDeep").style.opacity = deep < .25 ? 0 : 1; $("#capHist").style.opacity = f < .25 ? 0 : 1;
    const w = $("#tl").clientWidth || 1000; let last = -99, h = "";
    if (deep >= .4) for (const [m, l] of [[4567, "4.57 bn"], [2500, "2.5 bn"], [1000, "1 bn"], [538.8, "539 M"], [251.902, "252 M"], [66, "66 M"], [2.58, "2.6 M"]]) { const px = X(m) * deep * w; if (px - last > 54) { last = px; h += `<span style="left:${X(m) * deep * 100}%">${l}</span>`; } }
    if (f >= .4) for (const [y, l] of [[-10000, "10,000 BCE"], [-3400, "3400 BCE"], [-1000, "1000 BCE"], [0, "1 CE"], [1000, "1000"], [1500, "1500"], [1800, "1800"], [NOW_YEAR, "Today"]]) { const px = (deep + HX(y) * f) * w; if (px - last > 62) { last = px; h += `<span style="left:${(deep + HX(y) * f) * 100}%">${l}</span>`; } }
    $("#ticks").innerHTML = h;
    for (const el of $("#strata").children) { const px = +el.dataset.w * deep * w, full = el.title; // the name where its band has room, a short form where it nearly has, else none
      el.textContent = px > full.length * 6.1 + 9 ? full : px > 36 ? full.slice(0, 4).replace(/[aeiou]$/, "") + "." : ""; }
    for (const el of $("#hbands").children) { const px = +el.dataset.w * f * w, full = el.title, sh = el.dataset.s; el.textContent = px > full.length * 6.1 + 9 ? full : px > sh.length * 6.1 + 9 ? sh : ""; }
    const box = $("#miles"), els = [...box.children], placed = [], order = MILES.map((m, i) => i).sort((a, b) => MILES[a].priority - MILES[b].priority || MILES[b].ma - MILES[a].ma);
    box.style.width = deep * 100 + "%"; $("#mileMarks").style.width = deep * 100 + "%"; box.hidden = $("#mileMarks").hidden = deep < .4;
    if (deep >= .4) { const bw = deep * w; for (const el of els) el.classList.remove("hid");
      for (const i of order) { const el = els[i], cw = el.offsetWidth, cx = X(MILES[i].ma) * bw, l = clamp(cx - cw / 2, 0, bw - cw), r = l + cw;
        if (placed.every(([a, b]) => r + 6 <= a || l >= b + 6)) { placed.push([l, r]); el.style.left = l + "px"; } else el.classList.add("hid"); } }
  }
  // the turning point the cursor is on: its name is filled, and the card says what happened
  if (ENTRY_TURN && MILES.length) { ENTRY_TURN = false; let k = -1, best = .006; MILES.forEach((m, i) => { const d = Math.abs(X(m.ma) - X(S.ma)); if (d < best) { best = d; k = i; } });
    const it = k >= 0 && MILES[k].item; if (it && it.then && !S.flat && !ST) { S.lon = it.then[0]; S.lat = clamp(it.then[1], -70, 70); S.dirty = true; } }
  if (S.mileSel != null && (!MILES[S.mileSel] || Math.abs(X(MILES[S.mileSel].ma) - X(S.ma)) > .006)) S.mileSel = null;
  let near = -1; if (S.mode === "deep" && !ST && S.mileSel != null) near = S.mileSel; else if (S.mode === "deep" && !ST) { let best = .006; MILES.forEach((m, i) => { const d = Math.abs(X(m.ma) - X(S.ma)); if (d < best) { best = d; near = i; } }); }
  if (near !== nearMile) { nearMile = near; S.dirty = true; document.querySelectorAll("#miles .mile, #mileMarks i").forEach((el) => el.classList.toggle("on", +el.dataset.m === near));
    const tb = $("#turn"); tb.hidden = near < 0; if (near >= 0) { const m = MILES[near], it = m.item; tb.innerHTML = `<span>TURNING POINT \u00b7 ${esc(ageParts(m.ma).join(" "))}</span><b>${esc(m.title)}</b><p>${esc((it.text || "").split(". ").slice(0, 2).join(". ").replace(/\.?$/, "."))}</p>`; } }
  const x = S.mode === "deep" ? X(S.ma) * deep : deep + HX(S.year) * f;
  // written only when they change: this runs every frame, and a label rewritten 60 times a second made the browser repaint and hand
  // over a frame each time, which costs half a second a frame where the page is drawn without a graphics chip
  const pl = x * 100 + "%", pt = S.mode === "deep" ? ageParts(S.ma).join(" ").replace(" million years ago", " M").replace(" billion years ago", " bn") : yearText(S.year), tr = `translateX(${x < .05 ? "-10%" : x > .95 ? "-90%" : "-50%"})`;
  if (pl !== PILL.l) { PILL.l = pl; $("#cursor").style.left = $("#pill").style.left = pl; }
  if (pt !== PILL.t) { PILL.t = pt; $("#pill").textContent = pt; }
  if (tr !== PILL.tr) { PILL.tr = tr; $("#pill").style.transform = tr; }
}

// ---------------------------------------------------------------- the World history map underneath
const HIST = { ready: false, sent: null, sentAt: 0, timer: 0, want: false }; // want: a year was chosen here before the map underneath was ready
function histInit() { // the frame hides its own bar, dock and tabs itself (one/hist-patch.js), as it may start before this script runs
  const fr = $("#hist"); bootYear(null); // an address's year: shown from the first paint
  const poll = setInterval(() => { try { const d = fr.contentDocument; bootYear(d); const c = d.querySelector("#map"), l = d.querySelector("#loading"); if (c && c.__zoom && (!l || l.hidden || getComputedStyle(l).display === "none" || l.classList.contains("done"))) { HIST.ready = true; clearInterval(poll); warmOnTouch(); layout(); restoreLate(); if (HIST.want) { HIST.want = false; histYear(S.year); } } } catch (e) {} }, 60); // often: the map's own "Loading" fades in 300 ms, and the framing is set under it
}
const histWin = () => $("#hist").contentWindow;
// The year (the timeline's label; on a phone the page's largest text) shown while the map underneath loads, as soon as it is known: the
// address's year, or on World history's own home the year of today's event, which the frame gives once its content is in, before its
// first map. PageSpeed timed that label as the page's largest paint, and waiting for the whole map put it at 13.8 s on a phone.
// pickToday() in app.js, step for step and with its hash, on the wars' dated events that tools/deploy.sh writes into the page (#app's
// data-today, "MMDD:year" in content.json's order): the same event, so the year shown first is the year the map opens on. Not deployed
// (no list), or no event within ten days of today: NaN, and the year waits for the frame (bootYear's poll; restoreLate in any case).
function todayYear() {
  const list = $("#app").dataset.today; if (!list) return NaN;
  const now = new Date(), md = [now.getMonth() + 1, now.getDate()];
  const doy = (m, d) => new Date(2001, m - 1, d).getTime() / 864e5;
  const today = doy(...md), all = [];
  for (const it of list.split(" ")) { const [d, y] = it.split(":"), year = +y; if (!d || !isFinite(year) || year > now.getFullYear() - 1) continue;
    let gap = Math.abs(doy(+d.slice(0, 2), +d.slice(2)) - today); gap = Math.min(gap, 365 - gap); all.push({ year, gap }); }
  if (!all.length) return NaN;
  const best = Math.min(...all.map((x) => x.gap)); if (best > 10) return NaN;
  const pool = all.filter((x) => x.gap === best), key = `${now.getFullYear()}-${md.join("-")}`;
  let h = 2166136261; for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  return pool[(h >>> 0) % pool.length].year;
}
const startYear = (d) => /^-?\d+$/.test(startHash) ? +startHash : startHash ? NaN : d ? parseInt(d.documentElement.dataset.homeYear, 10) : todayYear();
function bootYear(d) {
  const a = $("#app"); if ((a.dataset.boot !== "1" && a.dataset.boot !== "label") || S.mode !== "hist" || a.dataset.app) return;
  const y = startYear(d);
  if (!isFinite(y)) return;
  S.year = clamp(y, Y0, NOW_YEAR); S.dirty = true; a.dataset.boot = "year"; // the card's row stays hidden until the map is ready (restoreLate)
}
// On a phone the label is written sooner still, before data/earth-history.json is in: the timeline and the phone's sheet are built from
// that file, and waiting for it (277 KB) kept the page's largest paint at 4 to 7 s in PageSpeed. Only the year, as phone.js writes it;
// its period chip stays hidden (data-boot="label") until bootYear, once the sheet is built.
function earlyYear() {
  const a = $("#app"); if (!PH() || a.dataset.boot !== "1" || S.mode !== "hist" || a.dataset.app) return;
  const y = startYear(null); if (!isFinite(y)) return;
  const v = Math.round(clamp(y, Y0, NOW_YEAR)); S.year = v;
  $("#pNum").textContent = v < 0 ? (-v).toLocaleString("en-GB") : String(v); $("#pUnit").textContent = v < 0 ? "BCE" : v < 1000 ? "CE" : "";
  a.dataset.boot = "label";
}
function histGlobe(on) { try { histWin().document.documentElement.classList.toggle("one-globe", on); if (on) histWhole(); } catch (e) {} } // the frame's own map hidden while the globe shows it
function histWhole() { // the whole world in the frame, so the copy covers the globe: its zoom set to none, then nudged so it redraws
  try { const iw = histWin(), c = iw.document.querySelector("#map"), r = c.getBoundingClientRect(); c.__zoom = iw.d3.zoomIdentity;
    c.dispatchEvent(new iw.WheelEvent("wheel", { deltaY: 1, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); HT.changed = performance.now(); } catch (e) {}
}
function histFrame() { // the flat map framed for this page, on both sides of the join
  try {
    const iw = histWin(), d = iw.document, c = d.querySelector("#map"), r = c.getBoundingClientRect(); if (!r.width || !iw.d3) return;
    // after a change of look (which reloads the page): the map exactly where it was left, not this page's own framing
    let keep = null; try { keep = JSON.parse(sessionStorage.getItem("one.keep") || "null"); sessionStorage.removeItem("one.keep"); } catch (e) {}
    if (keep && keep.w === innerWidth && keep.h === innerHeight && keep.k > 0) {
      c.__zoom = iw.d3.zoomIdentity.translate(keep.x, keep.y).scale(keep.k);
      c.dispatchEvent(new iw.WheelEvent("wheel", { deltaY: .01, clientX: r.width / 2, clientY: r.height / 2, bubbles: true, cancelable: true })); HT.changed = performance.now(); return; }
    const edge = []; for (let lon = -180; lon <= 180; lon += 5) edge.push([lon, 84], [lon, -57]);
    for (let lat = -57; lat <= 84; lat += 3) edge.push([-180, lat], [180, lat]);
    const small = r.width < 600, pj = iw.d3.geoNaturalEarth1().fitExtent(r.width <= 760 ? [[4, 72], [r.width - 4, Math.max(220, r.height - 300)]] : [[small ? 4 : 10, small ? 4 : 8], [r.width - (small ? 40 : 56), r.height - (small ? 4 : 30)]], { type: "MultiPoint", coordinates: edge });
    // The framing World history itself opens on: the lived-in world (84 N to 57 S) fills the height between the bar and the timeline,
    // and North America's west coast starts just right of the card, which sits over the empty Pacific. What does not fit runs off the
    // right edge (the far Pacific), unless the window is wide enough for all of it, when it is centred in the room that is left.
    const b = iw.d3.geoPath(pj).bounds({ type: "MultiPoint", coordinates: edge });
    if (PH()) { // a phone: as World history's own phone view, the map fills the height above the sheet, centred on Europe, Africa and Asia
      const T = 64, B = r.height - 292, k0 = clamp((B - T) / (b[1][1] - b[0][1]), 1, 4), fx = pj([35, 20])[0];
      c.__zoom = iw.d3.zoomIdentity.translate(r.width / 2 - k0 * fx, (T + B) / 2 - k0 * (b[0][1] + b[1][1]) / 2).scale(k0);
      c.dispatchEvent(new iw.WheelEvent("wheel", { deltaY: .5, clientX: r.width / 2, clientY: (T + B) / 2, bubbles: true, cancelable: true })); HT.changed = performance.now(); return; }
    let card = $("#card").getBoundingClientRect(); if (S.mode === "hist") { const cr = d.querySelector("#col")?.getBoundingClientRect(); if (cr && cr.width && cr.right < r.width * .6) card = cr; }
    const T = 72, B = r.height - 20 - (S.mode === "hist" ? 86 : 124) - 8, L = card.right + 12, R = r.width - 12;
    const xa = Math.min(pj([-168.1, 65.6])[0], pj([-166.2, 60.4])[0]), xb = Math.max(pj([153.6, -28.6])[0], pj([145.8, 43.4])[0]); // Alaska's west coast; eastern Australia and Hokkaido, which stay on screen
    const k0 = Math.min((B - T) / (b[1][1] - b[0][1]), (R - L) / (xb - xa));
    let tx = L - k0 * xa; if (tx + k0 * b[1][0] < R) tx = (L + R) / 2 - k0 * (xa + b[1][0]) / 2; // room to spare: centred beside the card
    const at = [tx, (T + B) / 2 - k0 * (b[0][1] + b[1][1]) / 2];
    c.__zoom = iw.d3.zoomIdentity.translate(at[0], at[1]).scale(k0);
    c.dispatchEvent(new iw.WheelEvent("wheel", { deltaY: .5, clientX: r.width / 2, clientY: (T + B) / 2, bubbles: true, cancelable: true })); HT.changed = performance.now(); // a nudge, so it redraws there
  } catch (e) {}
}
function histCapture() { // copy the frame's map (its WebGL layer and its drawing layer) into a texture for the globe
  try {
    if (!globeReady()) return;
    const iw = histWin(), d = iw.document, g = d.querySelector("#gl"), m = d.querySelector("#map"); if (!m || !m.width || !HIST.ready) return;
    const z = m.__zoom; if (!S.flat && z && (Math.abs(z.k - 1) > .02 || Math.abs(z.x) > 12 || Math.abs(z.y) > 12) && !d.documentElement.classList.contains("one-moving")) histWhole();
    const c = HT.cvs; if (c.width !== m.width || c.height !== m.height) { c.width = m.width; c.height = m.height; }
    const x = c.getContext("2d"); x.fillStyle = iw.getComputedStyle(d.documentElement).getPropertyValue("--ocean").trim() || "#fff"; x.fillRect(0, 0, c.width, c.height); if (g && g.width) x.drawImage(g, 0, 0, c.width, c.height); x.drawImage(m, 0, 0, c.width, c.height);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, HT.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c); gl.activeTexture(gl.TEXTURE0);
    const r = m.getBoundingClientRect(), f = flatFit(); HT.aff = [f[0], f[1] - r.left, f[2] - r.top]; HT.size = [r.width, r.height]; HT.has = true; HT.at = performance.now(); S.dirty = true;
  } catch (e) {}
}
// The frame is the whole of World history: its tabs (Today, Map, Stories, About), search, profiles and story player all work. While it
// shows a plain year, this page's timeline and globe are in charge. When it shows anything else (today's story, a list, a war, a
// profile), it takes the screen as it is, with its own timeline, until it is back on a plain year.
function histWatch() {
  if (S.mode !== "hist" || !HIST.ready) return;
  let h = ""; try { h = histWin().location.hash; } catch (e) { return; }
  let own = false; if (PH()) try { const b = histWin().document.body; own = !!HIST.own || b.classList.contains("searching") || b.classList.contains("years"); } catch (e) {} // a phone: World history's own card, search or year list has the screen
  HIST.own ? ($("#app").dataset.own = "1") : delete $("#app").dataset.own;
  const m = /^#(-?\d+)$/.exec(h), app = !m || own, was = !!$("#app").dataset.app;
  if (m && performance.now() - HIST.sentAt > 700 && Math.round(S.year) !== +m[1]) { S.year = clamp(+m[1], Y0, NOW_YEAR); HIST.sent = +m[1]; HT.changed = performance.now(); }
  shell();
  if (app === was) return;
  const root = histWin().document.documentElement;
  if (app) { $("#app").dataset.app = "1"; root.classList.remove("one-uni", "one-globe"); root.style.setProperty("--dock-b", "64px"); setPlaying(false); }
  else { delete $("#app").dataset.app; root.classList.add("one-uni"); root.style.removeProperty("--dock-b"); if (!S.flat) histGlobe(true); else { delete $("#app").dataset.ready; histFrame(); FIT = flatFit(); } }
}
// Explore: back to the map on a plain year, whatever World history is showing (a story, a list, a realm's profile, About). Clicking
// its own Map tab was not enough: on a realm's profile it is already on that tab, so nothing changed and this page stayed behind it.
function histExplore() {
  if (!HIST.ready) return;
  const y = clamp(histNow() ?? Math.round(S.year), Y0, NOW_YEAR);
  HIST.own = false; S.year = y; HIST.sent = y; HIST.sentAt = HT.changed = performance.now();
  try { const l = histWin().location; l.replace(l.href.split("#")[0] + "#" + y); } catch (e) {} // straight away, not through the timeline's throttle
  histWatch(); // and this page takes the screen back in the same moment
}
function histYear(y) { // tell the World history map which year to show, at most a few times a second
  y = Math.round(y); if (y === HIST.sent) return;
  if (!HIST.ready) { HIST.want = true; delete $("#app").dataset.boot; return; } // still loading: sent when it is ready (a new address now would start its loading again)
  const go = () => { HIST.timer = 0; if (HIST.sent === Math.round(S.year)) return; HIST.sent = Math.round(S.year); HIST.sentAt = HT.changed = performance.now(); try { const l = $("#hist").contentWindow.location; l.replace(l.href.split("#")[0] + "#" + HIST.sent); } catch (e) {} }; // a full address: a bare "#year" would resolve against this page
  if (!HIST.timer) HIST.timer = setTimeout(go, performance.now() - HIST.sentAt > 140 ? 0 : 140);
}

// ---------------------------------------------------------------- crossing the join
let turn = null, flatAt = 0; // the globe's turn towards the flat map's centre (and back); when a chosen flat map may start to open
function enterHistory(year) {
  if (S.mode === "hist") { S.year = year; histYear(year); return; }
  delete $("#app").dataset.list; S.lastMa = S.ma; S.mode = "hist"; S.year = year; S.ma = JOIN; $("#app").dataset.mode = "hist"; delete $("#app").dataset.ready; shell();
  histYear(year);
  if (!S.flat) setFlat(true); else { histFrame(); FIT = flatFit(); } // history always opens as the flat map: the globe opens out at the join
  histGlobe(false);
}
function enterDeep(ma) {
  layersNow();
  if (S.mode === "deep") { S.ma = ma; return; }
  if (RESTORE?.hist) { RESTORE = null; delete $("#app").dataset.boot; } // left before the map was ready: do not come back for it
  else { S.lastYear = S.year; if (!HT.has) histCapture(); } // the globe opens wearing the map as it was
  S.year = Y0; histYear(Y0); // leave the map underneath at the join, so the next crossing lands on the same coasts
  S.mode = "deep"; S.ma = ma; $("#app").dataset.mode = "deep"; delete $("#app").dataset.ready; delete $("#app").dataset.app; shown = ""; S.dirty = true;
  if (S.flat) setFlat(false); // the Earth always opens as the round globe
  try { const r = histWin().document.documentElement; r.classList.add("one-uni"); r.style.removeProperty("--dock-b"); } catch (e) {}
  shell();
  layout();
}
// what the header and the strip show: which section is on, and, while a story has the timeline, where it sits in all of time
// the year World history is showing: its address when that is a plain year or a story ending in its year, else its time bar
// (from the address: "#1492", a story ending in its year, or a profile such as "#-1250/Shang Dynasty")
function histNow() { try { const iw = histWin(); if (Number.isFinite(iw.__atlas?.year)) return iw.__atlas.year;
    const h = iw.location.hash, m = /^#(-?\d{1,5})(?:\/|$)/.exec(h) || /^#e\/[^/]+\/(-?\d{1,5})$/.exec(h); if (m) return +m[1]; // a war's trailing number is an event, not a year
    const v = iw.document.querySelector("#track")?.getAttribute("aria-valuenow"); if (v != null && Number.isFinite(+v)) return +v;
  } catch (e) {} return null; }
const PILL = {}; // the timeline's year label as last written (drawTimeline)
function shell() { // every 250 ms: so it sets only what has changed
  const app = !!$("#app").dataset.app; let h = ""; try { h = histWin().location.hash; } catch (e) {}
  const tab = ST || $("#app").dataset.list ? "stories" : S.mode === "deep" ? "explore" : !app || h === "" || /^#t\//.test(h) || /^#-?\d+(\/|$)/.test(h) || /^#p\//.test(h) ? "explore" : /^#about/.test(h) ? "about" : "stories";
  document.querySelectorAll("#tabs button, #ptabs button").forEach((b) => { const cur = b.dataset.tab === tab; if (cur ? b.getAttribute("aria-current") !== "page" : b.hasAttribute("aria-current")) cur ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); });
  const strip = $("#strip"), on = !!ST || (S.mode === "hist" && app); if (strip.hidden !== !on) strip.hidden = !on; if (!on) return;
  const earth = !!ST, y = earth ? null : histNow(); if (y != null) S.stripYear = y;
  const x = earth ? X(Math.max(S.ma, JOIN)) * .26 : S.stripYear != null ? .26 + HX(S.stripYear) * .74 : null;
  $("#stripMark").hidden = x == null; if (x != null) $("#stripMark").style.left = x * 100 + "%";
  $("#stripNow").textContent = earth ? `This moment: ${ageParts(S.ma).join(" ")}` : S.stripYear != null ? `Showing: ${yearText(S.stripYear)}` : "";
  $("#stripEarth").classList.toggle("here", earth); $("#stripHistBtn").classList.toggle("here", !earth);
}
function setFlat(on) { // the round globe or the flat map, by choice, at any time
  S.flat = on; on ? ($("#app").dataset.flat = "1") : delete $("#app").dataset.flat; $("#card").classList.remove("open");
  document.querySelectorAll("#viewSeg button").forEach((b) => b.setAttribute("aria-pressed", (b.dataset.v === "map") === on));
  syncChrome();
  if (on) histFrame(); // the map underneath takes this page's framing first; then the globe opens onto it
  FIT = flatFit(); delete $("#app").dataset.ready;
  if (on) { S.tT = 1; turn = { lon0: ((S.lon + 540) % 360) - 180, lat0: S.lat, lon1: 0, lat1: 0 }; }
  else { S.t = Math.max(S.t, S.tT); S.tT = 0; turn = { lon0: 0, lat0: 0, lon1: 20, lat1: 14 }; S.lon = 0; S.lat = 0; if (S.mode === "hist") histGlobe(true); }
}

// ---------------------------------------------------------------- the address keeps the state, so a refresh (or a shared link) comes back to the same place
// History uses World history's own addresses, so every link made before the two atlases were joined still works:
//   #1492  a year      #117/Roman%20Empire  a profile      #w/..., #e/..., #m/...  a story      #about, #empires ...  a page
// The Earth's side has its own, under "earth":
//   #earth/150  a time (million years ago)      #earth/150/flat  the same as the flat map
//   #earth/stories  its stories open            #earth/s/dinosaurs/13  a moment at its 13th chapter
// No address: history, in the year of today's event.
let RESTORE = null, savedAt = 0, ENTRY_TURN = false; // ENTRY_TURN: opened at a time; if it is a turning point, face where it happened // what the address asked for that has to wait for the World history map underneath
const startHash = (() => { try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return location.hash.slice(1); } })();
const EARTH_AT = /^earth(?:\/|$)/.test(startHash);
// An address in history opens on the flat map underneath, with its own "Loading", and nothing of the Earth's side: its globe, its
// card and their pictures (1.2 MB) used to load first and be covered up as soon as the map was ready.
if (EARTH_AT) $("#app").dataset.mode = "deep";
else { const a = $("#app"); a.dataset.mode = "hist"; a.dataset.flat = a.dataset.ready = a.dataset.boot = "1"; if (startHash && !/^-?\d+$/.test(startHash)) a.dataset.app = "1"; // a profile or a story: World history has the screen
  Object.assign(S, { mode: "hist", flat: true, t: 1, tT: 1, lon: 0, lat: 0, pol: 1, f: .92, ma: JOIN, lastMa: JOIN }); }
// No WebGL (blocked by the browser or its graphics driver): this page is its globe, so World history takes over on its own page, which
// draws its flat map without WebGL. The Earth's side has no flat map of its own, so its addresses go to the plain pages (tools/seo.py).
function noGlobe() { // at the start, or on crossing to the Earth from history (the globe is made only then)
  const s = /^earth\/s\/([\w-]+)/.exec(startHash);
  location.replace(EARTH_AT || S.mode === "deep" ? "earth/" + (s ? `stories/${s[1]}/` : "") : "world.html" + location.search + location.hash);
}
// The frame (src="world.html" in index.html) is already loading: one/hist-patch.js gives it this page's address, or for the Earth the join.
function stateHash() {
  if (ST) return `#earth/s/${ST.story.id}/${ST.i + 1}`;
  if (S.mode === "hist") { let h = ""; try { h = histWin().location.hash; } catch (e) {} return h && h !== "#" ? h : `#${Math.round(S.year)}`; }
  if ($("#app").dataset.list) return "#earth/stories";
  return `#earth/${S.ma >= 10 ? Math.round(S.ma * 10) / 10 : +S.ma.toPrecision(3)}${S.flat ? "/flat" : ""}`;
}
function saveState(now) { // twice a second at most: browsers limit how often an address may be rewritten
  if (RESTORE || now - savedAt < 500) return; savedAt = now;
  try { const h = stateHash(); if (h !== location.hash) history.replaceState(null, "", h); if (S.mode === "deep" && !S.flat && !ST) sessionStorage.setItem("one.view", `${S.lon.toFixed(1)},${S.lat.toFixed(1)}`); } catch (e) {}
}
function restoreState() { // at the start, from the address; what needs the map underneath waits for restoreLate()
  let m;
  try { const v = (sessionStorage.getItem("one.view") || "").split(",").map(Number); if (v.length === 2 && v.every(isFinite)) { S.lon = v[0]; S.lat = clamp(v[1], -85, 85); } } catch (e) {} // the way the globe was turned
  if (!EARTH_AT) { RESTORE = { hist: true }; S.lon = S.lat = 0; document.querySelectorAll("#viewSeg button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === "map")); return; } // history: the frame is already loading that address
  const h = startHash.replace(/^earth\/?/, "");
  if ((m = /^s\/([\w-]+)\/(\d+)$/.exec(h))) { storyStart(m[1]); if (ST && +m[2] > 1) storyGo(+m[2] - 1); return; }
  if (h === "stories") { PH() && window.PHONE ? PHONE.stories() : listOpen(true); return; }
  if ((m = /^([\d.]+)(\/flat)?$/.exec(h))) { const v = parseFloat(m[1]); if (v >= JOIN && v <= OLDEST) { S.ma = v; ENTRY_TURN = true; } if (m[2]) RESTORE = { flat: true }; }
}
function restoreLate() {
  const r = RESTORE; RESTORE = null; if (!r) return;
  if (r.flat) return setFlat(true);
  // history: take the frame as it is. On a plain year (or no address: the year of today's event) this page's timeline is in charge;
  // on anything else (a story, a profile, a list) World history has the screen, as histWatch() sees from its address.
  let h = ""; try { h = histWin().location.hash; } catch (e) {}
  let home = NaN; try { home = parseInt(histWin().document.documentElement.dataset.homeYear, 10); } catch (e) {} // the year of today's event
  const m = /^#(-?\d+)$/.exec(h), y = HIST.want ? S.year : m ? +m[1] : (!h || h === "#") && isFinite(home) ? home : histNow() ?? Y0;
  if (h && h !== "#" && !HIST.want) HIST.sent = Math.round(y); // nothing to send: the frame is already there
  // no address yet (World history's own home): the year goes to it now, not on histYear's timer. On a busy phone that timer ran
  // late, histWatch read the empty address as World history's own page, and the screen swapped to it and back (a layout shift of 1)
  if (!h || h === "#") try { const l = histWin().location; HIST.sent = Math.round(clamp(y, Y0, NOW_YEAR)); HIST.sentAt = HT.changed = performance.now(); l.replace(l.href.split("#")[0] + "#" + HIST.sent); } catch (e) {}
  delete $("#app").dataset.boot; delete $("#app").dataset.app;
  enterHistory(clamp(y, Y0, NOW_YEAR));
  histFrame(); FIT = flatFit();
  if (!m && h && h !== "#") histWatch(); // a profile or a story keeps the screen, with no moment of this page's timeline in between
}
// The Earth's side readied for a quick crossing, once the map is up and the reader has touched the page (a touch, a key, a wheel,
// the mouse moving, here or on the map in its frame): its colour layers, and its two globe maps fetched into the browser's cache
// only, to be decoded and drawn into the globe on the crossing. Decoding and uploading the maps as the page opened kept a phone
// busy for over two seconds, and fetched 1.2 MB, for a crossing many readers never make.
function warmOnTouch() {
  const EVS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"], docs = [document];
  try { docs.push(histWin().document); } catch (e) {}
  const go = (e) => { if (!e.isTrusted || e.type === "pointermove" && !e.movementX && !e.movementY) return; // not the page's own nudges (a wheel to redraw the map) nor the browser's moves under a still mouse
    for (const d of docs) for (const ev of EVS) d.removeEventListener(ev, go, true); (window.requestIdleCallback || setTimeout)(warmEarth); };
  for (const d of docs) for (const ev of EVS) d.addEventListener(ev, go, { capture: true, passive: true });
}
function warmEarth() {
  if (!globeReady()) return;
  layersNow();
  const c = navigator.connection; if (tex.size || c?.saveData || /2g|3g/.test(c?.effectiveType || "")) return; // a slow or metered line: on the crossing itself
  for (const ma of [0, 5]) relFetch(`data/paleo/${ma}.webp${VQ}`, REL).then((r) => r.blob()).catch(() => {});
}

// ---------------------------------------------------------------- narration: a voice for the play button on the Earth's side
// The lines are one/narration/narration.json, recorded by tools/narration.py; the script and where each fact comes from are in
// content/EARTH_VOICEOVER.md. A line starts when playback reaches its age (cues at the same age follow one another). While the voice is
// heard, each stretch between two cue points is slowed just enough for its lines (narrPlan), so the voice never falls behind the picture
// and the last line ends as the globe opens out at the join. Only while the Earth's side plays on: not in a story, not in World history.
// A line is never started part-way: pressing play in the middle of a sentence takes the time back to where it starts (narrSnap), so
// anywhere in the Hadean the voice starts from the beginning, 4.57 billion years ago. The reader's choice is kept as
// 'one.narration' ('off' or 'on'); the voice is on until turned off.
const NARR = { on: true, blocked: false, cues: [], spans: [], el: new Audio(), warm: new Audio(), k: -1, ok: false, lastX: -1 };
NARR.el.preload = NARR.warm.preload = "auto";
try { if (localStorage.getItem("one.narration") === "off") NARR.on = false; } catch (e) { /* storage can be blocked: the voice is then on */ }
const narrOn = () => NARR.on && !NARR.blocked && NARR.cues.length > 0;
const narrSrc = (c) => "one/narration/" + c.file;
function narrPlan(cues) { // seconds of quiet before a stretch's first line, between its lines and after its last
  const LEAD = .3, GAP = .35, TAIL = .5, xs = [...new Set(cues.map((c) => X(c.ma)))].sort((a, b) => a - b);
  NARR.spans = xs.map((x0, i) => {
    const x1 = xs[i + 1] ?? 1, mine = cues.filter((c) => X(c.ma) === x0), win = 80 * (x1 - x0); // seconds the stretch takes at the usual speed
    const need = LEAD + mine.reduce((s, c) => s + c.dur, 0) + GAP * (mine.length - 1) + TAIL, rate = win / Math.max(win, need);
    let o = LEAD; for (const c of mine) { c.x = x0 + o * rate / 80; c.x1 = c.x + c.dur * rate / 80; c.rate = rate; c.cont = /^[a-z]/.test(c.text); o += c.dur + GAP; } // cont: carries on the sentence before
    return { x0, x1, rate };
  });
  NARR.cues = cues.sort((a, b) => a.x - b.x);
}
function narrRate() { if (!narrOn() || ST) return 1; const x = X(S.ma), s = NARR.spans.find((s) => x >= s.x0 && x < s.x1); return s ? s.rate : 1; }
function narrPlay() {
  const p = NARR.el.play();
  if (p && p.catch) p.catch((e) => { if (e && e.name === "NotAllowedError" && !NARR.blocked) { NARR.blocked = true; narrShow(); } }); // the browser wants a tap first: the button asks for one
}
function narrTick() {
  if (!NARR.cues.length) return;
  const x = S.mode === "deep" ? X(S.ma) : 1, jumped = Math.abs(x - NARR.lastX) > .003, el = NARR.el; NARR.lastX = x;
  if (!narrOn() || !S.playing || ST || jumped) { if (!el.paused) el.pause(); if (jumped || !narrOn() || ST) NARR.k = -1; if (!narrOn() || !S.playing || ST) return; }
  if (S.mode !== "deep") return; // played across the join: the last line finishes on its own, and nothing new starts
  const k = NARR.cues.findIndex((c) => x >= c.x && x < c.x1);
  if (k < 0) return; // between lines: the one before plays out
  const c = NARR.cues[k];
  if (k !== NARR.k) {
    const want = (x - c.x) * 80 / c.rate; NARR.k = k; NARR.ok = want < .5; // a line is never started in the middle
    if (!NARR.ok) return;
    el.src = narrSrc(c); el.currentTime = want; narrPlay();
    const nx = NARR.cues[k + 1]; if (nx) NARR.warm.src = narrSrc(nx); // fetched now, so the next line starts on time
  } else if (NARR.ok && el.paused && !el.ended) narrPlay(); // carried on after a pause
}
function narrSnap() { // play pressed with the voice on: start with a whole sentence, never part-way (anywhere in the Hadean, from 4.57 billion years ago)
  if (!narrOn() || ST || S.mode !== "deep") return;
  const x = X(S.ma), el = NARR.el, cs = NARR.cues, cur = cs[NARR.k];
  if (cur && NARR.ok && x >= cur.x && x < cur.x1 && !el.ended) return; // a line paused part-way carries on
  let k = cs.findIndex((c) => x < c.x1); if (k < 0) return; // past the last line
  if (NARR.ok && NARR.k === k - 1 && x <= cs[k].x) return; // paused between two lines of one sentence: it carries on
  if (x <= cs[k].x && !cs[k].cont) return; // the next line is still ahead and starts a sentence of its own
  while (k > 0 && cs[k].cont) k--;
  const sp = NARR.spans.find((s) => cs[k].x >= s.x0 && cs[k].x < s.x1);
  S.ma = atX(sp ? sp.x0 : cs[k].x); NARR.k = -1; NARR.lastX = X(S.ma); S.mileSel = null; S.dirty = true; // back to where that sentence starts
}
function narrKick() { // inside the tap on play or on the voice button: Safari and phones play sound later only if a tap started it once
  narrSnap(); narrTick(); const el = NARR.el; if (!narrOn() || !el.paused || NARR.unlocked) return; NARR.unlocked = true;
  if (!el.getAttribute("src")) el.src = narrSrc(NARR.cues[0]);
  el.muted = true; const p = el.play();
  const done = () => { if (!(NARR.ok && S.playing)) el.pause(); el.muted = false; };
  if (p && p.then) p.then(done, done); else done();
}
function narrSet(v) {
  NARR.on = v; NARR.blocked = false; NARR.k = -1;
  try { localStorage.setItem("one.narration", v ? "on" : "off"); } catch (e) { /* kept for this visit only */ }
  if (v) narrKick(); else NARR.el.pause();
  narrShow();
}
function narrShow() {
  const heard = NARR.on && !NARR.blocked;
  document.querySelectorAll(".narr").forEach((b) => { b.classList.toggle("off", !heard); b.classList.toggle("ask", NARR.on && NARR.blocked); b.setAttribute("aria-pressed", String(heard)); b.title = heard ? "Narration on (N)" : "Narration off (N)"; });
}
function narrLoad() {
  relFetch("one/narration/narration.json" + VQ, REL).then((r) => r.json()).then((s) => {
    const cues = (s.cues || []).filter((c) => c.file && c.dur > 0).map((c) => ({ ...c })); if (!cues.length) return;
    narrPlan(cues);
    const svg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="spk" d="M4 9v6h4l5 4V5L8 9H4z"/><path class="w" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/><path class="x" d="M16.5 9.5l5 5M21.5 9.5l-5 5"/></svg>';
    for (const [id, host] of [["narr", "#dock"], ["pNarr", "#app"]]) { // made here, not in index.html: no button where there is no voice
      const b = document.createElement("button"); b.type = "button"; b.id = id; b.className = "narr"; b.setAttribute("aria-label", "Narration"); b.innerHTML = svg;
      b.addEventListener("click", () => narrSet(!(NARR.on && !NARR.blocked))); $(host)?.appendChild(b);
    }
    narrShow();
    addEventListener("keydown", (e) => { if ((e.key === "n" || e.key === "N") && !e.metaKey && !e.ctrlKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && $("#immerse").hidden) narrSet(!(NARR.on && !NARR.blocked)); });
  }).catch(() => {}); // no narration file: the play button works as before, silently
}

// ---------------------------------------------------------------- time, play, input
function setPlaying(p) { S.playing = p; if (p && ST) ST.t0 = performance.now(); $("#sPlayIcon").setAttribute("d", p ? "M7 5h4v14H7zM13 5h4v14h-4z" : "M8 5v14l11-7z"); $("#sPlay").setAttribute("aria-label", p ? "Pause" : "Play this moment");
  $("#playIcon").setAttribute("d", p ? "M7 5h4v14H7zM13 5h4v14h-4z" : "M8 5v14l11-7z"); $("#play").setAttribute("aria-label", p ? "Pause" : "Play through time"); document.querySelectorAll(".pplay path").forEach((el) => el.setAttribute("d", p ? "M7 5h4v14H7zM13 5h4v14h-4z" : "M8 5v14l11-7z")); if (p && S.mode === "hist" && S.year >= NOW_YEAR) { enterDeep(OLDEST); } if (p) narrKick(); else NARR.el.pause(); }
let last = performance.now(), dragging = null, tlDrag = false, watchAt = 0, ambientAt = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (S.playing) {
    if (ST) { const f = (now - ST.t0) / 11000, fill = $("#sBar .on i"); if (fill) fill.style.width = Math.min(100, f * 100) + "%"; // eleven seconds a chapter
      if (f >= 1) { if (ST.i < ST.story.chapters.length - 1) storyGo(ST.i + 1); else setPlaying(false); } }
    else if (S.mode === "deep") { const x = X(S.ma) + dt / 80 * narrRate(); if (x >= 1) enterHistory(Y0); else { S.ma = atX(x); S.dirty = true; } } // slower while the voice needs it
    else { const x = HX(S.year) + dt / 70; if (x >= 1) { S.year = NOW_YEAR; setPlaying(false); } else S.year = atHX(x); histYear(S.year); }
  }
  narrTick();
  if (S.t !== S.tT) { // opening out or rolling up: 1.2 seconds, the globe turning to face the map's centre as it goes
    const d = dt / 1.2; S.t = S.tT > S.t ? Math.min(S.tT, S.t + d) : Math.max(S.tT, S.t - d); S.dirty = true;
    if (turn) { const k = S.tT === 1 ? S.t : 1 - S.t, e = k * k * (3 - 2 * k); S.lon = turn.lon0 + (turn.lon1 - turn.lon0) * e; S.lat = turn.lat0 + (turn.lat1 - turn.lat0) * e; }
    if (S.t === S.tT) turn = null;
  }
  if (flatAt && now > flatAt) { flatAt = 0; if (S.flat && S.mode === "hist") { FIT = flatFit(); S.tT = 1; turn = { lon0: ((S.lon + 540) % 360) - 180, lat0: S.lat, lon1: 0, lat1: 0 }; } }
  if (S.mode === "hist" && S.flat && S.t >= 1 && HIST.ready && !$("#app").dataset.ready) { histGlobe(false); $("#app").dataset.ready = "1"; S.readyAt = now; } // flat: the frame underneath takes over
  const polT = S.mode === "hist" ? 1 : 0; if (S.pol !== polT) { S.pol = polT > S.pol ? Math.min(1, S.pol + dt / .8) : Math.max(0, S.pol - dt / .5); S.dirty = true; } // borders fade onto the globe
  if (now - watchAt > 250) { watchAt = now; histWatch(); }
  // the map copied onto the globe while the globe shows it (history's round globe, or the flat map fading in), not in the moment the
  // frame drops data-ready as it first shows a year: reading back the frame's WebGL map then took a phone over half a second for nothing
  if (S.mode === "hist" && !$("#app").dataset.ready && !$("#app").dataset.app && HIST.ready && (S.globeOn || !S.flat) && now - HT.at > (now - (HT.changed || 0) < 2500 ? 160 : 1000)) histCapture();
  const fT = S.mode === "hist" ? .92 : S.ma < .1 ? .16 : .08; // the fold follows the side you are on
  if (!tlDrag && Math.abs(S.f - fT) > .0005) S.f += (fT - S.f) * Math.min(1, dt * 3);
  if (fly) { fly.t = Math.min(1, fly.t + dt / .9); const k = fly.t * fly.t * (3 - 2 * fly.t); S.lon = fly.lon0 + fly.dl * k; S.lat = fly.lat0 + fly.dp * k; S.dirty = true; if (fly.t >= 1) fly = null; }
  if (S.dirty && D) { S.dirty = false; draw(); if (S.mode === "deep" && !ST) renderCard(); }
  else if (D && S.mode === "deep" && !CALM.matches && now - ambientAt > 32) { ambientAt = now; draw(true); } // the Earth side moves (molten seams, shimmering seas, drifting weather, blowing snow): about 30 redraws a second, enough for motion this slow; dragging and scrubbing still redraw every frame
  drawTimeline(); window.PHONE?.tick(now); saveState(now); clipCard(now);
  requestAnimationFrame(frame);
}
function wire() {
  const gr = $("#grab");
  gr.addEventListener("pointerdown", (e) => { if (S.t > .02) return; gr.setPointerCapture(e.pointerId); dragging = { x: e.clientX, y: e.clientY }; gr.classList.add("drag"); });
  gr.addEventListener("pointermove", (e) => { if (!dragging) return; const k = 57.3 / G.r; S.lon -= (e.clientX - dragging.x) * k; S.lat = clamp(S.lat + (e.clientY - dragging.y) * k, -85, 85); dragging.x = e.clientX; dragging.y = e.clientY; S.dirty = true; });
  const up = () => { dragging = null; gr.classList.remove("drag"); }; gr.addEventListener("pointerup", up); gr.addEventListener("pointercancel", up);
  const tl = $("#tl");
  const at = (e, start) => {
    const r = tl.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width, 0, 1), deep = 1 - S.f, inDeep = x < deep;
    setPlaying(false); if (ST) storyEnd();
    if (start) tlDrag = inDeep ? "deep" : "hist";
    if (inDeep && S.mode === "hist") { tlDrag = false; return enterDeep(deep < .25 || !start ? Math.max(JOIN, .02) : Math.max(JOIN, atX(x / deep))); } // across the join: land just before it
    if (!inDeep && S.mode === "deep") { tlDrag = false; return enterHistory(S.f < .25 || !start ? Y0 : atHX((x - deep) / S.f)); }
    if (S.mode === "deep") { S.ma = Math.max(JOIN, atX(x / deep)); S.dirty = true; } else { S.year = atHX((x - deep) / S.f); histYear(S.year); }
  };
  tl.addEventListener("pointerdown", (e) => { tl.setPointerCapture(e.pointerId); at(e, true); });
  tl.addEventListener("pointermove", (e) => { if (tlDrag) at(e, false); });
  const end = () => { tlDrag = false; }; tl.addEventListener("pointerup", end); tl.addEventListener("pointercancel", end);
  tl.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0; if (!d) return; e.preventDefault(); setPlaying(false);
    if (S.mode === "deep") { const x = X(S.ma) + d * .01; if (x >= 1) enterHistory(Y0); else { S.ma = Math.max(JOIN, atX(x)); S.dirty = true; } }
    else { const x = HX(S.year) + d * .01; if (x < 0) enterDeep(.02); else { S.year = atHX(x); histYear(S.year); } }
  });
  $("#play").addEventListener("click", () => { if (ST) storyEnd(); setPlaying(!S.playing); });
  const goMile = (e, pick) => { const b = pick || e.target.closest("[data-m]"); if (!b) return; e.stopPropagation(); e.preventDefault?.(); S.mileSel = +b.dataset.m; setPlaying(false); if (ST) storyEnd(); S.ma = MILES[+b.dataset.m].ma; S.dirty = true; const it = MILES[+b.dataset.m].item; if (it.then && !S.flat) fly = { lon0: S.lon, lat0: S.lat, dl: ((it.then[0] - S.lon + 540) % 360) - 180, dp: clamp(it.then[1], -70, 70) - S.lat, t: 0 }; };
  $("#miles").addEventListener("click", goMile);
  $("#mileMarks").addEventListener("pointerdown", (e) => { if (!e.target.closest("[data-m]")) return;
    let best = null, bd = 1e9; for (const d of $("#mileMarks").children) { const r = d.getBoundingClientRect(), dx = Math.abs(r.left + r.width / 2 - e.clientX); if (dx < bd) { bd = dx; best = d; } }
    goMile(e, best); }); // before the timeline under it takes the press
  for (const b of [$("#eShare"), $("#pShare")]) b.addEventListener("click", () => earthShare(b));
  $("#more").addEventListener("click", () => { const open = $("#card").classList.toggle("open"); $("#more").textContent = open ? "Show less" : "Read more"; if (S.flat) { histFrame(); FIT = flatFit(); S.dirty = true; } });
  $("#mlist").addEventListener("click", (e) => { const c = e.target.closest("[data-s]"); if (c) storyStart(c.dataset.s); });
  $("#story").addEventListener("click", (e) => { const a = e.target.closest("[data-act]"); if (!a) return; if (a.dataset.act === "share") return earthShare(a); if (a.dataset.act === "more") { const open = $("#story").classList.toggle("open"); a.textContent = open ? "Show less" : "Read the full chapter"; return; } if (a.dataset.act === "list") { storyEnd(); listOpen(true); } else if (a.dataset.act === "end" || (a.dataset.act === "next" && ST.i >= ST.story.chapters.length - 1)) { storyEnd(); listOpen(true); } else storyGo(ST.i + (a.dataset.act === "next" ? 1 : -1)); });
  addEventListener("error", (e) => { const t = e.target; if (t.tagName === "IMG" && t.dataset.fb && t.src !== t.dataset.fb) t.src = t.dataset.fb; }, true);
  addEventListener("keydown", (e) => { if (!$("#immerse").hidden) { if (e.key === "Escape") { if (SC.s && !$("#scWhy").hidden) { scWhy(false); $("#scKnow").focus(); } else imClose(); } else if (e.key === " " && SC.s && !e.target.closest?.("button, a")) { e.preventDefault(); scPlay(!SC.on); } else if (e.key === "ArrowLeft") imShow(IM.i - 1); else if (e.key === "ArrowRight") imShow(IM.i + 1); e.stopPropagation(); return; }
    if (e.key === "Escape") { if ($("#app").dataset.list) listOpen(false); else if (ST) storyEnd(); } });
  $("#viewSeg").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) setFlat(b.dataset.v === "map"); });
  // A section of World history. Already in history, its tab is pressed at once and this page follows in the same moment (it used to
  // wait a third of a second, then up to a quarter more for the next look at the frame); coming from the Earth it waits for the crossing.
  const histTab = (name) => { if (ST) storyEnd(); const press = () => { try { histWin().document.querySelector(`#bar [data-tab="${name}"]`).click(); } catch (e) {} setTimeout(histWatch, 0); setTimeout(histWatch, 90); };
    if (S.mode !== "hist") { enterHistory(S.lastYear ?? Y0); setTimeout(press, 350); } else press(); };
  const markTab = (b) => document.querySelectorAll("#tabs button").forEach((x) => { x === b ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"); }); // the pressed tab shows at once
  $("#tabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]"); if (!b) return; setPlaying(false); markTab(b);
    if (b.dataset.tab === "stories") { if (S.mode === "hist") histTab("stories"); else { if (ST) storyEnd(); listOpen(true); } return; } // each side's own stories
    listOpen(false); markTab(b); if (b.dataset.tab === "about") return histTab("about");
    if (ST) storyEnd(); if (S.mode === "hist" && $("#app").dataset.app) histExplore(); // Explore: back to the map and the full timeline
  });
  $("#todayBtn").addEventListener("click", () => histTab("today"));
  // the look changes in place: this page's colours by CSS, World history's in the frame by its own observer (no reload, nothing moves)
  $("#themeBtn").addEventListener("click", () => { LOOK.toggle(); S.dirty = true; HT.changed = performance.now(); setTimeout(() => { HT.at = 0; }, 60); }); // World history reads its colours when it starts; the address brings the page back to the same place
  $("#sPlay").addEventListener("click", () => setPlaying(!S.playing));
  $("#sOut").addEventListener("click", () => storyEnd());
  $("#sdock").addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (b) { setPlaying(false); storyGo(+b.dataset.c); } });
  $("#picOpen").addEventListener("click", () => { const u = unitAt(S.ma); imOpen(cardPics, 0, nearMile >= 0 && MILES[nearMile]?.item?.gallery ? MILES[nearMile].title : `${u.name}, ${ageParts(S.ma).join(" ")}`); });
  $("#story").addEventListener("click", (e) => { if (e.target.closest(".story-photo") && ST) imStory(); });
  $("#scene").addEventListener("click", (e) => { const b = e.target.closest("[data-b]");
    if (b) { scPlay(false); scSeek(SC.s.beats[+b.dataset.b].at); } // its caption stays up: there is time to read it
    else if (e.target.closest("#scPlay")) { scWhy(false); scPlay(!SC.on); } else if (e.target.closest("#scKnow")) scWhy($("#scWhy").hidden);
    else if (e.target.closest("#scSound")) { const v = $("#scVideo"); v.muted = !v.muted; $("#scSound").setAttribute("aria-pressed", !v.muted); } });
  imZoomWire();
  $("#immerse").addEventListener("click", (e) => { const section = e.target.closest("[data-section]"), b = e.target.closest("[data-k]"); if (section) imSection(section.dataset.section, IM.list[IM.i]); else if (b) imShow(+b.dataset.k); else if (e.target.closest("#imPrev")) imShow(IM.i - 1); else if (e.target.closest("#imNext")) imShow(IM.i + 1); else if (e.target.closest("#imClose") || e.target.id === "immerse" || e.target.classList.contains("imbg")) imClose(); });
  $("#searchBtn").addEventListener("click", () => { if (ST) storyEnd(); enterHistory(S.lastYear ?? Y0); setTimeout(() => { try { histWin().document.querySelector("#search").focus(); } catch (e) {} }, 400); });
  $("#stripEarth").addEventListener("click", () => { if (ST) return storyEnd(); enterDeep(S.lastMa > JOIN ? S.lastMa : .02); });
  $("#stripHistBtn").addEventListener("click", () => { if (ST) { storyEnd(); return enterHistory(S.lastYear ?? Y0); } histExplore(); });
  addEventListener("resize", () => { if (window.PHONE?.changed()) return location.reload(); layout(); if (S.flat) histFrame(); FIT = null; S.dirty = true; });
}
async function init() {
  if (S.mode !== "hist" && !globeReady()) return noGlobe(); // history: the globe is made when it is first needed
  earlyYear();
  D = await (await relFetch("data/earth-history.json" + VQ, REL)).json();
  if (SHOW_UNI_STORIES) relFetch("universe/stories.json" + VQ, REL).then((r) => r.json()).then((u) => { USTORIES = u.stories || []; if ($("#app").dataset.list) PH() && window.PHONE ? PHONE.stories() : momentList(); }).catch(() => {}); // the universe before the Earth: its stories open the film (universe/)
  for (const u of D.units) byUnit[u.id] = u;
  const hasKids = new Set(D.units.map((u) => u.parent));
  leaves = D.units.filter((u) => !hasKids.has(u.id)).sort((a, b) => b.from - a.from);
  buildTimeline(); momentList(); layout(); wire(); window.PHONE?.init(); restoreState(); histInit(); if (S.mode === "deep") renderCard();
  narrLoad();
  requestAnimationFrame(frame);
  document.fonts?.ready.then(() => syncChrome()); // the brand is wider once its font is in
}
init().catch((e) => { console.error(e); document.body.insertAdjacentHTML("beforeend", '<p style="position:fixed;left:24px;bottom:130px;z-index:9">The prototype could not start. See the console.</p>'); });

// "Report an issue" (report/report.js) asks what the reader is looking at, so each report says where it came from: on the Earth's
// side the time, the period, a turning point or a moment's chapter; in history what World history in the frame is showing.
window.atlasReportContext = () => {
  const app = $("#app"), phone = matchMedia("(max-width: 760px)").matches, txt = (s) => (document.querySelector(s)?.textContent || "").trim();
  const r = { section: txt(phone ? "#ptabs [aria-current]" : '#tabs [aria-current="page"]') };
  if (S.mode === "deep") {
    r.page = "The Earth";
    r.time = phone ? `${txt("#pNum")} ${txt("#pUnit")}` : `${txt("#ageNum")} ${txt("#ageUnit")}`;
    r.period = leaves.length ? unitAt(S.ma)?.name || "" : "";
    const turn = phone ? $("#pTurn") : $("#turn");
    if (turn && !turn.hidden) r.focus = (turn.querySelector("b")?.textContent || "").trim();
    if (ST) { const n = ST.story.chapters.length, ch = ST.story.chapters[ST.i]; r.story = ST.story.title; r.chapter = `${ST.i + 1} of ${n}${ch?.title ? ": " + ch.title : ""}`; }
    if (app.dataset.list) r.view = "Stories list";
    r.map = S.flat ? "Flat map" : "Globe";
    return r;
  }
  r.page = "World history";
  let A = null; try { A = histWin().__atlas; } catch (e) {}
  if (!A) return r;
  const clean = (n) => String(n || "").replace(/^\((.*)\)$/, "$1");
  if (A.year != null) r.year = A.year < 0 ? `${-A.year} BCE` : `${A.year}`;
  r.focus = A.war ? A.war.name : A.journey ? A.journey.name : A.view === "moment" && A.moment ? A.moment.title : A.view === "site" && A.site ? A.site.name
    : A.view === "place" && A.place ? A.place.name || `Place at ${A.place.ll.map((v) => v.toFixed(2)).join(", ")}` : A.sel ? clean(A.sel) : "";
  const chs = A.war && A.cine?.chapters;
  if (chs?.length && A.chap != null && chs[A.chap]) r.chapter = `${A.chap + 1} of ${chs.length}: ${chs[A.chap].title}`;
  r.view = { world: "Map", realm: "Realm", today: "Today in history", wars: "Wars list", empires: "Empires list", moments: "Moments list", sources: "About and sources",
    war: "War", journey: "Empire story", moment: "Moment", site: "Ancient site", place: "Place" }[A.view] || A.view || "";
  r.map = app.dataset.app || S.flat ? "Flat map" : "Globe";
  return r;
};
