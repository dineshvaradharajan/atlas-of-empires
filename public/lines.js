/* Three thin lines above the home page's timeline, for the history part (10,000 BCE to today): the world's population, the largest city
   and the global temperature, each with its value in the year the timeline is on. Off at first; a pill above the timeline shows or hides
   them, and the choice is remembered. Desktop only: the phone's timeline is laid out differently (public/one/phone.js).

   It reads one.js's own state rather than copying it: S (the mode and the year), HX (a year's place along the history part of the
   timeline) and the #tlHist element. one.js is a classic script, so its top-level constants are visible here; if they are not (a page
   without them, or a change there), this script does nothing.

   The data is written in below, so it needs no request of its own: tools/lines.py makes it from the sources named in SRC. */
(() => {
  'use strict';
  const DATA = /*DATA*/{"pop":[[-10000,4501152],[-9000,5687125],[-8000,7314623],[-7000,9651703],[-6000,13278309],[-5000,19155698],[-4000,28859174],[-3000,44577880],[-2000,72685064],[-1000,110530464],[0,232268832],[100,237052192],[200,240762160],[300,227702848],[400,241697008],[500,253395808],[600,271638944],[700,278346080],[800,285870176],[900,311142688],[1000,323462624],[1100,397889888],[1200,444653984],[1300,456248096],[1400,442309216],[1500,503051104],[1600,516147616],[1700,595456896],[1750,753279296],[1800,983104755],[1820,1089507052],[1850,1275602897],[1870,1340168478],[1900,1627273655],[1910,1767417985],[1920,1895426673],[1930,2071786711],[1940,2291979566],[1950,2493092852],[1960,3015470889],[1970,3694683794],[1980,4447606240],[1990,5327803106],[2000,6171702992],[2010,7021732143],[2020,7887001289],[2023,8091734933]],"city":[[-3700,6000,"Eridu"],[-3500,14000,"Uruk"],[-3300,40000,"Uruk"],[-3000,40000,"Uruk"],[-2800,80000,"Uruk"],[-2500,60000,"Lagash"],[-2400,50000,"Mari"],[-2300,80000,"Girsu"],[-2200,50000,"Girsu"],[-2100,100000,"Ur"],[-2000,40000,"Girsu and 2 others, tied"],[-1900,40000,"Isin and Larsa"],[-1800,60000,"Mari"],[-1700,60000,"Babylon"],[-1600,60000,"Babylon"],[-1500,60000,"Thebes"],[-1400,80000,"Thebes"],[-1300,120000,"Yin"],[-1200,160000,"Pi-Ramesses"],[-1100,120000,"Pi-Ramesses"],[-1000,120000,"Thebes"],[-900,100000,"Babylon and 2 others, tied"],[-800,100000,"Babylon and 2 others, tied"],[-700,100000,"Babylon and 5 others, tied"],[-600,200000,"Babylon and Luoyang"],[-500,200000,"Babylon and 2 others, tied"],[-400,200000,"Babylon and 4 others, tied"],[-300,500000,"Carthage"],[-200,600000,"Alexandria"],[-100,1000000,"Alexandria"],[1,800000,"Rome"],[100,1000000,"Rome"],[200,1200000,"Rome"],[300,1000000,"Rome"],[400,800000,"Rome"],[500,500000,"Constantinople and 2 others, tied"],[600,600000,"Constantinople"],[700,1000000,"Chang'an"],[800,800000,"Chang'an"],[900,900000,"Baghdad"],[1000,450000,"Cordoba"],[1100,442000,"Kaifeng"],[1150,200000,"Merv"],[1200,255000,"Hangzhou"],[1250,320489,"Hangzhou"],[1300,432000,"Hangzhou"],[1350,432000,"Hangzhou"],[1400,487000,"Nanjing"],[1450,600000,"Beijing"],[1500,672000,"Beijing"],[1550,690000,"Beijing"],[1575,706000,"Beijing"],[1600,706000,"Beijing"],[1650,700000,"Constantinople"],[1700,700000,"Constantinople"],[1750,900000,"Beijing"],[1800,1100000,"Beijing"],[1825,1350000,"Beijing"],[1850,2320000,"London"],[1875,4241000,"London"],[1900,6480000,"London"],[1925,7774000,"New York"],[1950,12338000,"New York-Newark"],[1955,13713000,"Tokyo"],[1960,16679000,"Tokyo"],[1965,20284000,"Tokyo"],[1970,23298000,"Tokyo"],[1975,26615000,"Tokyo"],[1980,28549000,"Tokyo"],[1985,30304000,"Tokyo"],[1990,32530000,"Tokyo"],[1995,33587000,"Tokyo"],[2000,34450000,"Tokyo"],[2005,35622000,"Tokyo"],[2010,36860000,"Tokyo"],[2015,37256000,"Tokyo"],[2020,37393000,"Tokyo"],[2025,37036000,"Tokyo"]],"temp":[[-10050,-1.06],[-9850,-0.88],[-9650,-0.69],[-9450,-0.54],[-9250,-0.41],[-9050,-0.27],[-8850,-0.17],[-8650,-0.07],[-8450,0.01],[-8250,0.07],[-8050,0.12],[-7850,0.18],[-7650,0.23],[-7450,0.26],[-7250,0.27],[-7050,0.28],[-6850,0.29],[-6650,0.31],[-6450,0.33],[-6250,0.35],[-6050,0.39],[-5850,0.42],[-5650,0.44],[-5450,0.47],[-5250,0.49],[-5050,0.51],[-4850,0.53],[-4650,0.54],[-4450,0.54],[-4250,0.53],[-4050,0.51],[-3850,0.49],[-3650,0.47],[-3450,0.45],[-3250,0.44],[-3050,0.43],[-2850,0.41],[-2650,0.38],[-2450,0.36],[-2250,0.36],[-2050,0.36],[-1850,0.37],[-1650,0.36],[-1450,0.33],[-1250,0.3],[-1050,0.29],[-850,0.25],[-650,0.22],[-450,0.22],[-250,0.2],[-50,0.16],[50,0.14],[150,0.15],[250,0.14],[350,0.13],[450,0.13],[550,0.14],[650,0.18],[750,0.17],[850,0.14],[950,0.11],[1050,0.08],[1150,0.08],[1250,0.07],[1350,0.07],[1450,0.04],[1550,0.04],[1650,0.03],[1750,0.05],[1855,0.03],[1865,-0.06],[1875,0.07],[1885,0.0],[1895,-0.06],[1905,-0.08],[1915,-0.06],[1925,0.08],[1935,0.22],[1945,0.34],[1955,0.27],[1965,0.24],[1975,0.3],[1985,0.51],[1995,0.67],[2005,0.87],[2015,1.09],[2020,1.27],[2021,1.12],[2022,1.16],[2023,1.47],[2024,1.53],[2025,1.41]],"tempBase":"the 1800s","credit":"Our World in Data (HYDE, Gapminder, UN); Reba et al. 2016 and the UN (cities); Kaufman et al. 2020 and HadCRUT5 (temperature). Early values are rough estimates."}/*END*/;
  if (!DATA || typeof HX !== 'function' || typeof S !== 'object') return;
  const app = document.getElementById('app'), dock = document.getElementById('dock'), tlHist = document.getElementById('tlHist');
  if (!app || !dock || !tlHist || matchMedia('(max-width: 760px)').matches) return;
  const stored = () => { try { return localStorage.getItem('atlas.lines') === 'on'; } catch (e) { return false; } };
  const store = (on) => { try { localStorage.setItem('atlas.lines', on ? 'on' : 'off'); } catch (e) { /* this visit only */ } };
  let on = stored();

  const box = document.createElement('div'); box.id = 'lines'; box.hidden = true; box.setAttribute('aria-label', 'World population, largest city and global temperature through history');
  box.innerHTML = '<canvas aria-hidden="true"></canvas><p class="lsrc"></p>';
  const pill = document.createElement('button'); pill.type = 'button'; pill.id = 'linesBtn'; pill.hidden = true;
  app.append(box, pill);
  const cv = box.querySelector('canvas'), g = cv.getContext('2d');
  const src = box.querySelector('.lsrc'); src.textContent = DATA.credit + ' '; const more = document.createElement('a'); more.href = '/about/#lines'; more.textContent = 'All sources'; src.append(more);
  const css = document.createElement('style');
  css.textContent = `#lines{position:absolute;z-index:4;box-sizing:border-box;padding:8px 14px 6px;border:1px solid var(--ink);border-radius:18px;background:var(--surf);box-shadow:var(--shadow)}
#lines canvas{display:block;width:100%}#lines .lsrc{margin:2px 0 0;font:11px/1.3 var(--sans);color:var(--ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#lines .lsrc a{color:var(--ink-2)}
#linesBtn{position:absolute;z-index:4;height:32px;padding:0 14px;border:1px solid var(--ink);border-radius:16px;background:var(--surf);color:var(--ink);font:600 12.5px var(--sans);cursor:pointer;box-shadow:var(--shadow)}
#linesBtn:hover{background:var(--chip)}`;
  document.head.append(css);
  pill.addEventListener('click', () => { on = !on; store(on); last = ''; });

  const ROWS = [
    { key: 'pop', name: 'World population', log: true, fmt: (v) => v >= 1e9 ? `${(v / 1e9).toFixed(v < 1e10 ? 2 : 1)} billion` : `${Math.round(v / 1e6)} million`, color: '#c8321e' },
    { key: 'city', name: 'Largest city', log: true, fmt: (v, r) => `${r[2]}: ${v >= 1e6 ? `${(v / 1e6).toFixed(1)} million` : (Math.round(v / 1e3) * 1e3).toLocaleString('en')}`, color: '#2f6f9f' },
    { key: 'temp', name: 'Global temperature', log: false, fmt: (v) => Math.abs(v) < .05 ? `about the same as ${DATA.tempBase}` : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)} °C against ${DATA.tempBase}`, color: '#d08a1e' },
  ];
  // the value in a year: straight lines between the data's points (on a log scale for the counts); a city is the one named at or before it
  function at(row, y) {
    const pts = DATA[row.key]; if (!pts?.length || y < pts[0][0]) return null;
    let i = pts.findIndex((p) => p[0] > y); if (i < 0) return pts[pts.length - 1];
    const a = pts[i - 1], b = pts[i]; if (row.key === 'city') return a;
    const k = (y - a[0]) / (b[0] - a[0]), v = row.log ? Math.exp(Math.log(a[1]) + k * (Math.log(b[1]) - Math.log(a[1]))) : a[1] + k * (b[1] - a[1]);
    return [y, v];
  }
  const DPR = () => Math.min(2, devicePixelRatio || 1);
  let last = '';
  function frame() {
    requestAnimationFrame(frame);
    const show = S.mode === 'hist' && dock.offsetParent !== null && !app.dataset.app && !app.dataset.story;
    const r = tlHist.getBoundingClientRect(), d = dock.getBoundingClientRect(), A = app.getBoundingClientRect();
    const key = [show, on, Math.round(S.year), r.left | 0, r.width | 0, d.top | 0, A.width | 0, A.height | 0, document.documentElement.dataset.theme || ''].join();
    if (key === last) return; last = key;
    pill.hidden = !show; box.hidden = !(show && on);
    pill.textContent = on ? 'Hide population and climate' : 'Population, cities, climate';
    pill.setAttribute('aria-pressed', String(on));
    pill.style.left = `${d.left - A.left + 22}px`; pill.style.bottom = `${A.bottom - d.top + 10}px`; // the right end above the dock has the map's own buttons
    if (!show || !on) return;
    // the strip lines up with the history part of the timeline; its row names sit in the space to the left of it
    const left = Math.max(d.left + 12, r.left - 150), W = r.right - left + 14;
    box.style.left = `${left - A.left - 14}px`; box.style.width = `${W + 14}px`; box.style.bottom = `${A.bottom - d.top + 50}px`;
    const rowH = 26, H = ROWS.length * rowH, dpr = DPR();
    cv.style.height = `${H}px`; if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const cs = getComputedStyle(app), ink = cs.getPropertyValue('--ink').trim() || '#111', ink3 = cs.getPropertyValue('--ink-3').trim() || '#6b6b66', rule = cs.getPropertyValue('--rule').trim() || '#e6e6e1';
    const x0 = r.left - left, xw = r.width, X = (y) => x0 + HX(Math.max(-10000, Math.min(2026, y))) * xw, y = S.year;
    ROWS.forEach((row, i) => {
      const top = i * rowH + 3, h = rowH - 8, pts = DATA[row.key]; if (!pts?.length) return;
      const vs = pts.map((p) => row.log ? Math.log(p[1]) : p[1]), lo = Math.min(...vs, row.key === 'temp' ? 0 : Infinity), hi = Math.max(...vs, row.key === 'temp' ? 0 : -Infinity);
      const Y = (v) => top + h - ((row.log ? Math.log(v) : v) - lo) / ((hi - lo) || 1) * h;
      g.strokeStyle = rule; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, top + h + .5); g.lineTo(x0 + xw, top + h + .5); g.stroke();
      if (row.key === 'temp') { g.setLineDash([2, 3]); g.beginPath(); g.moveTo(x0, Y(0)); g.lineTo(x0 + xw, Y(0)); g.stroke(); g.setLineDash([]); }
      g.strokeStyle = row.color; g.lineWidth = 1.6; g.beginPath();
      pts.forEach((p, j) => { const px = X(p[0]), py = Y(p[1]); if (row.key === 'city' && j) g.lineTo(px, Y(pts[j - 1][1])); j ? g.lineTo(px, py) : g.moveTo(px, py); });
      g.stroke();
      const v = at(row, y); g.textBaseline = 'middle'; g.textAlign = 'left';
      g.font = '600 11px Inter, system-ui, sans-serif'; g.fillStyle = ink; g.fillText(row.name, 2, top + 4);
      g.font = '400 11px Inter, system-ui, sans-serif'; g.fillStyle = ink3; g.fillText(v ? row.fmt(v[1], v) : 'no record yet', 2, top + 16);
      if (v) { const px = X(y), py = Y(v[1]); g.fillStyle = row.color; g.beginPath(); g.arc(px, py, 3, 0, Math.PI * 2); g.fill(); }
    });
    const cx = X(y); g.strokeStyle = ink; g.globalAlpha = .35; g.beginPath(); g.moveTo(cx + .5, 0); g.lineTo(cx + .5, H); g.stroke(); g.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
})();
