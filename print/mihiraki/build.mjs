// Builds the 会社案内 見開き candidates: HTML (editable, opens in a browser), print PDF (A3 landscape,
// outside spread + inside spread) and PNG previews.
//
//   node print/mihiraki/build.mjs            # all candidates
//   node print/mihiraki/build.mjs 2          # just candidate 2
//
// Needs Playwright and Google Chrome (or set CHROME_PATH). Fonts load from Google Fonts.
import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { homedir } from "node:os";
import { C } from "./content.mjs";

const DIR = dirname(fileURLToPath(import.meta.url));
const OUT = join(DIR, "output");

const FONTS =
  "https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&family=Shippori+Mincho+B1:wght@600;700;800&display=swap";

// ---------- shared helpers ----------
const hlHeading = (cls = "") =>
  `<h1 class="${cls}">日本と世界を<span class="hl">繋ぎ</span>、<br>活力ある社会を創造する</h1>`;
const logo = (dark = false) => `
  <div class="logo${dark ? " on-dark" : ""}">
    <img src="assets/logo.png" alt="">
    <div><b>${C.name}</b><span>${C.nameEn}</span></div>
  </div>`;
const qr = (src, cap, cls = "") => `<div class="${cls}"><div class="qr"><img src="assets/${src}" alt=""></div><p class="qrcap">${cap}</p></div>`;
const career = () => C.ceo.career.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join("");
const profile = () => `<dl class="dl">${C.profile.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`;
const contactLines = () => `
  <li><span>TEL</span>${C.contact.tel}</li>
  <li><span>MAIL</span>${C.contact.email}</li>
  <li><span>ADDRESS</span>${C.contact.zip} ${C.contact.address[0]}<br>${C.contact.address[1]}</li>
  <li><span>ACCESS</span>${C.contact.access.join("<br>")}</li>`;
const spread = (label, left, right, extra = "") => `
<section class="spread">
  <div class="spread-label">${label}</div>
  ${left}${right}${extra}
  <div class="fold"></div>
</section>`;

// Draws three-strand rivers through `.node` centres at render time (same idea as the site's RiverSteps):
//  [data-river="v"]  vertical, meandering between nodes, ends exactly on the last node
//  [data-river="h"]  horizontal, waving between nodes, first node to last node
const RIVER_JS = `
<script>
function drawRivers(){
  const COL=['#173993','#427BC0','#93BFE6'];
  document.querySelectorAll('[data-river]').forEach(box=>{
    box.querySelectorAll(':scope > svg.river').forEach(s=>s.remove());
    const br=box.getBoundingClientRect();
    const pts=[...box.querySelectorAll('.node')].map(n=>{const r=n.getBoundingClientRect();return [r.left-br.left+r.width/2,r.top-br.top+r.height/2]});
    if(pts.length<2)return;
    const dir=box.dataset.river, amp=Number(box.dataset.amp||(dir==='v'?9:5)), spread=Number(box.dataset.spread||3);
    const cols=(box.dataset.colors||'').split(',').filter(Boolean);
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class','river');svg.setAttribute('width',br.width);svg.setAttribute('height',br.height);
    svg.style.cssText='position:absolute;left:0;top:0;overflow:visible;z-index:0;pointer-events:none';
    [0,1,2].forEach(s=>{
      const off=(s-1)*spread;let d='';
      pts.forEach((p,i)=>{
        const x=p[0]+(dir==='v'?off:0), y=p[1]+(dir==='h'?off:0);
        if(i===0){d='M'+x+','+y;return}
        const a=pts[i-1], sign=(i%2?1:-1);
        if(dir==='v'){
          const ax=a[0]+off, my=(a[1]+y)/2, k=(y-a[1])*.5;
          d+=' C'+ax+','+(a[1]+k*.6)+' '+(ax+sign*amp)+','+(my-k*.35)+' '+(ax+sign*amp)+','+my;
          d+=' S'+x+','+(y-k*.6)+' '+x+','+y;
        }else{
          const ay=a[1]+off, mx=(a[0]+x)/2, k=(x-a[0])*.5;
          d+=' C'+(a[0]+k*.6)+','+ay+' '+(mx-k*.35)+','+(ay+sign*amp)+' '+mx+','+(ay+sign*amp);
          d+=' S'+(x-k*.6)+','+y+' '+x+','+y;
        }
      });
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d',d);path.setAttribute('stroke',cols[s]||COL[s]);path.setAttribute('stroke-width',[1.9,1.6,1.3][s]);
      svg.appendChild(path);
    });
    box.prepend(svg);
  });
}
(document.fonts?document.fonts.ready:Promise.resolve()).then(()=>requestAnimationFrame(drawRivers));
addEventListener('resize',drawRivers);
</script>`;

// Small text (captions/body below 8.4pt) is scaled up 18% so it reads well at a booth.
const scaleSmall = (css) => css.replace(/font-size:([\d.]+)pt/g, (m, v) => (Number(v) < 8.4 ? `font-size:${(Number(v) * 1.18).toFixed(2)}pt` : m));

const page = (title, css, body) => `<!doctype html>
<html lang="ja"><head><meta charset="utf-8">
<title>${title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="shared.css">
<style>${scaleSmall(css)}</style>
</head><body>
${body}
${RIVER_JS}
</body></html>`;

// =====================================================================================
// Candidate 1 — "Flow": closest to the website. White and tint, the three-strand river
// links every section, numbered nodes, rounded cards, wave-edged photos.
// =====================================================================================
function candidate1() {
  const css = `
  .c1 .cover{background:linear-gradient(180deg,#fff 0,#fff 45%,var(--tint) 100%);padding:15mm 14mm 0}
  .c1 .cover .top{display:flex;justify-content:space-between;align-items:center}
  .c1 .cover .kind{text-align:right;font:700 6.4pt/1.5 var(--f-body);letter-spacing:.24em;color:var(--mid)}
  .c1 .cover .kind b{display:block;font:800 13pt/1.2 var(--f-head);letter-spacing:.3em;color:var(--navy)}
  .c1 .hero-ph{position:absolute;right:-16mm;top:34mm;width:170mm;height:118mm}
  .c1 .hero-glow{position:absolute;right:-30mm;top:24mm;width:190mm;height:150mm;border-radius:50%;background:radial-gradient(closest-side,rgba(147,191,230,.45),transparent)}
  .c1 .cover-txt{position:absolute;left:30mm;right:12mm;top:160mm}
  .c1 .cover h1{font-size:24pt;line-height:1.45;margin:4mm 0 4.5mm;letter-spacing:.05em}
  .c1 .cover .lead{font-size:9pt;line-height:1.9;color:var(--ink);max-width:150mm}
  .c1 .pills{display:flex;flex-wrap:wrap;gap:1.8mm;margin-top:6mm;max-width:160mm}
  .c1 .band{position:absolute;left:0;right:0;bottom:0;height:40mm;color:#fff}
  .c1 .band svg{position:absolute;left:0;top:0;width:100%;height:14mm}
  .c1 .band .in{position:absolute;left:0;right:0;top:13.5mm;bottom:0;background:var(--navy-dd);display:flex;align-items:center;justify-content:space-between;padding:0 14mm}
  .c1 .band b{font:700 10pt var(--f-head);letter-spacing:.1em}
  .c1 .band span{font:500 7.4pt var(--f-body);letter-spacing:.14em;color:var(--light)}
  .c1 .dot{position:absolute;width:3.6mm;height:3.6mm;border-radius:50%;background:var(--red);border:.6mm solid #fff;box-shadow:0 0 0 1.6mm rgba(217,67,68,.18)}

  .c1 .back{padding:15mm 14mm 13mm}
  .c1 .ceo{display:grid;grid-template-columns:64mm 1fr;gap:8mm;align-items:center;margin-top:7mm}
  .c1 .ceo .ph{width:64mm;height:64mm}
  .c1 .quote{font:800 14.5pt/1.5 var(--f-head);color:var(--navy);letter-spacing:.04em}
  .c1 .quote::before{content:"“";color:var(--light);margin-right:1mm}.c1 .quote::after{content:"”";color:var(--light);margin-left:1mm}
  .c1 .who{margin-top:2.5mm;font-size:7.4pt;color:var(--muted)}.c1 .who b{font:700 11pt var(--f-head);color:var(--ink);margin:0 2mm 0 1.5mm}
  .c1 .career{margin-top:3.5mm;display:grid;gap:1mm}
  .c1 .career li{display:grid;grid-template-columns:28mm 1fr;font-size:7.2pt;line-height:1.5;padding-left:3.4mm;position:relative}
  .c1 .career li::before{content:"";position:absolute;left:0;top:1.7mm;width:1.6mm;height:1.6mm;border-radius:50%;background:var(--mid)}
  .c1 .career b{color:var(--navy)}.c1 .career span{color:var(--muted)}
  .c1 .msg{margin-top:8mm;display:grid;gap:2.4mm}.c1 .msg p{font-size:9pt;line-height:1.95;color:var(--ink);text-indent:1em}
  .c1 .lower{margin-top:auto;display:grid;grid-template-columns:1fr 1fr;gap:6mm;align-items:end}
  .c1 .lower h3{font-size:9pt;margin-bottom:2.5mm}
  .c1 .contact{background:var(--navy-dd);color:#fff;border-radius:var(--r-l);padding:6mm 6mm 5mm;position:relative;overflow:hidden}
  .c1 .contact h3{color:#fff}
  .c1 .contact ul{display:grid;gap:1.4mm}
  .c1 .contact li{font-size:7.2pt;line-height:1.5;color:rgba(255,255,255,.88)}
  .c1 .contact li span{display:block;font:700 5.6pt/1.2 var(--f-body);letter-spacing:.2em;color:var(--light)}
  .c1 .contact .row{display:flex;gap:3mm;align-items:flex-end;margin-top:4mm}
  .c1 .contact .map{flex:1;height:26mm;border-radius:var(--r-s);overflow:hidden}.c1 .contact .map img{width:100%;height:100%;object-fit:cover}
  .c1 .contact .qrcap{color:#fff}

  .c1 .inl{padding:15mm 12mm 13mm 14mm}.c1 .inr{padding:15mm 14mm 13mm 12mm}
  .c1 .stops{position:relative;display:grid;grid-template-columns:repeat(3,1fr);gap:5mm;margin-top:7mm;text-align:center}
  .c1 .stops .node{width:13mm;height:13mm;margin:0 auto 3mm;position:relative;z-index:1;box-shadow:0 0 0 1.6mm rgba(147,191,230,.28)}
  .c1 .stops h3{font-size:9.6pt;margin-bottom:1.5mm}.c1 .stops p{font-size:7.4pt;line-height:1.75;text-align:left}
  .c1 .why{position:relative;display:grid;gap:4.6mm;margin-top:7mm}
  .c1 .station{position:relative;display:flex;align-items:center;gap:5mm;z-index:1}
  .c1 .station .node{flex:none;width:11mm;height:11mm;font-size:8pt;margin-left:2mm}
  .c1 .station .card{flex:1;padding:4.6mm 5.5mm}
  .c1 .station h3{font-size:9.6pt;margin-bottom:1mm}.c1 .station p{font-size:7.4pt;line-height:1.75}
  .c1 .svcs{display:grid;grid-template-columns:1fr 1fr;gap:4.5mm;margin-top:6mm}
  .c1 .svc{overflow:hidden;display:flex;flex-direction:column}
  .c1 .svc .ph{height:38mm;clip-path:url(#wave)}
  .c1 .svc .tx{padding:2.5mm 4.5mm 4.5mm}
  .c1 .svc .lab{font:700 5.8pt/1 var(--f-body);letter-spacing:.22em;color:var(--mid)}
  .c1 .svc h3{margin:1.6mm 0 .4mm}.c1 .svc .en{font:600 6pt var(--f-body);letter-spacing:.08em;color:var(--light);margin-bottom:1.6mm}
  .c1 .svc p{font-size:7.3pt;line-height:1.75}
  .c1 .ach{margin-top:auto;background:var(--tint2);border-radius:var(--r-l);padding:5.5mm 6mm 6mm}
  .c1 .ach .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4.5mm;margin-top:3.5mm}
  .c1 .ach h3{font-size:8.8pt;margin:1.8mm 0 1mm}.c1 .ach p{font-size:6.9pt;line-height:1.7}
  `;
  const wave = `<svg width="0" height="0" style="position:absolute"><clipPath id="wave" clipPathUnits="objectBoundingBox"><path d="M0,0 H1 V.86 C.8,.97 .62,1 .44,.92 C.28,.85 .14,.86 0,.93 Z"/></clipPath></svg>`;

  const back = `
  <div class="pg back">
    <p class="eyebrow">Message</p>
    <h2>代表者メッセージ<small>CEO'S PROFILE &amp; MESSAGE</small></h2>
    <div class="ceo">
      <div class="ph blob"><img src="assets/ceo.jpg" alt=""></div>
      <div>
        <p class="quote">${C.ceo.quote}</p>
        <p class="who">${C.ceo.role}<b>${C.ceo.name}</b>${C.ceo.nameEn}</p>
        <ul class="career">${career()}</ul>
      </div>
    </div>
    <div class="msg">${C.ceo.message.map((m) => `<p>${m}</p>`).join("")}</div>
    <div class="lower">
      <div><h3>会社概要</h3>${profile()}</div>
      <div class="contact">
        <h3>お問い合わせ</h3>
        <ul>${contactLines()}</ul>
        <div class="row">
          <div class="map"><img src="assets/map.png" alt=""></div>
          ${qr("qr-hp.png", "会社HP")}${qr("qr-video.png", "会社動画")}
        </div>
      </div>
    </div>
  </div>`;

  const cover = `
  <div class="pg cover">
    <div class="hero-glow"></div>
    <div class="ph blob hero-ph"><img src="assets/connect.jpg" alt=""></div>
    <svg class="layer" viewBox="0 0 210 297" preserveAspectRatio="none" style="z-index:0">
      <g class="river">
        <path d="M-2,34 C26,60 30,110 14,150 S2,220 22,262" stroke="#173993" stroke-width=".55"/>
        <path d="M1,33 C29,59 33,110 17,151 S5,220 25,262" stroke="#427BC0" stroke-width=".45"/>
        <path d="M4,32 C32,58 36,110 20,152 S8,220 28,262" stroke="#93BFE6" stroke-width=".4"/>
      </g>
    </svg>
    <div class="dot" style="left:26.6mm;top:110mm"></div>
    <div class="top z1">${logo()}<p class="kind"><b>会社案内</b>COMPANY PROFILE</p></div>
    <div class="cover-txt z1">
      <p class="eyebrow">${C.eyebrow}</p>
      ${hlHeading()}
      <p class="lead">${C.lead}</p>
      <div class="pills">${C.pills.map((p) => `<span class="pill">${p}</span>`).join("")}</div>
    </div>
    <div class="band">
      <svg viewBox="0 0 210 14" preserveAspectRatio="none"><path d="M0,9 C40,2 70,2 105,7 S170,14 210,5 V14 H0 Z" fill="#0A1C52"/></svg>
      <div class="in"><b>${C.nameEn}</b><span>${C.url}</span></div>
    </div>
  </div>`;

  const inL = `
  <div class="pg inl">
    <p class="eyebrow">Mission Statement</p>
    <h2>3つの理念で、<span class="hl">人と企業</span>をつなぐ<small>経営理念</small></h2>
    <div class="stops" data-river="h" data-amp="4" data-spread="1.6">
      ${C.mission.map((m) => `<div><div class="node">${m.num}</div><h3>${m.title}</h3><p>${m.body}</p></div>`).join("")}
    </div>
    <p class="eyebrow" style="margin-top:9mm">Why Choose Us</p>
    <h2>選ばれる<span class="hl">4つの理由</span><small>選ばれる理由</small></h2>
    <div class="why" data-river="v" data-amp="7">
      ${C.why.map((w, i) => `<div class="station"><div class="node${i === 0 ? " fill" : ""}">${w.num}</div><div class="card"><h3>${w.title}</h3><p>${w.body}</p></div></div>`).join("")}
    </div>
  </div>`;

  const inR = `
  <div class="pg inr">
    <p class="eyebrow">Our Services</p>
    <h2>4つの事業で、<span class="hl">企業と人材</span>をつなぐ<small>事業内容</small></h2>
    <div class="svcs">
      ${C.services.map((s) => `<article class="card svc"><div class="ph"><img src="assets/${s.img}" alt=""></div><div class="tx"><p class="lab">SERVICE · ${s.num}</p><h3>${s.title}</h3><p class="en">${s.en}</p><p>${s.body}</p></div></article>`).join("")}
    </div>
    <div class="ach">
      <p class="eyebrow">Achievements</p>
      <h3 style="font-size:12pt;margin-top:2mm">会社実績</h3>
      <div class="grid">${C.achievements.map((a) => `<div><span class="chip">${a.tag}</span><h3>${a.title}</h3><p>${a.body}</p></div>`).join("")}</div>
    </div>
  </div>`;

  return page(
    "会社案内 見開き — 候補1 Flow",
    css,
    `<div class="c1">${wave}${spread("候補1 FLOW ・ 外面（裏表紙 ｜ 表紙）", back, cover)}${spread("候補1 FLOW ・ 中面（P2 ｜ P3）", inL, inR)}</div>`,
  );
}

// =====================================================================================
// Candidate 2 — "Navy": bold. Navy cover with the site's grid texture and light strands,
// navy mission page against a white services page.
// =====================================================================================
function candidate2() {
  const grid = "background-image:linear-gradient(rgba(147,191,230,.09) .25mm,transparent .25mm),linear-gradient(90deg,rgba(147,191,230,.09) .25mm,transparent .25mm),linear-gradient(160deg,var(--navy-d),var(--navy-dd));background-size:7mm 7mm,7mm 7mm,auto";
  const css = `
  .c2 .navy{${grid};color:#fff}
  .c2 .navy h1,.c2 .navy h2,.c2 .navy h3{color:#fff}
  .c2 .navy p{color:rgba(255,255,255,.78)}
  .c2 .navy h2 small{color:var(--light)}
  .c2 .navy .hl{background:linear-gradient(transparent 62%,rgba(66,123,192,.7) 62%)}
  .c2 .logo-tile{align-self:flex-start;display:inline-flex;align-items:center;gap:3mm;background:#fff;border-radius:var(--r-m);padding:2.6mm 4mm}
  .c2 .cover{padding:16mm 15mm 14mm}
  .c2 .cover .kind{position:absolute;right:15mm;top:19mm;text-align:right;font:700 6.2pt/1.6 var(--f-body);letter-spacing:.26em;color:var(--light)}
  .c2 .cover .kind b{display:block;font:800 13pt/1.2 var(--f-head);letter-spacing:.3em;color:#fff}
  .c2 .cover .txt{margin-top:34mm;position:relative;z-index:2}
  .c2 .cover h1{font-size:30pt;line-height:1.42;margin:5mm 0 6mm;letter-spacing:.05em}
  .c2 .cover .lead{font-size:9.2pt;line-height:1.95;max-width:140mm}
  .c2 .glow{position:absolute;width:160mm;height:160mm;right:-60mm;top:60mm;border-radius:50%;background:radial-gradient(closest-side,rgba(66,123,192,.55),transparent)}
  .c2 .circles{position:absolute;left:15mm;right:15mm;bottom:30mm;height:72mm;z-index:2}
  .c2 .circles .ph{position:absolute;border-radius:50%;border:1.4mm solid rgba(255,255,255,.95);box-shadow:0 4mm 10mm rgba(0,0,0,.35)}
  .c2 .cover .foot{position:absolute;left:15mm;right:15mm;bottom:12mm;display:flex;justify-content:space-between;align-items:flex-end;z-index:2;border-top:.25mm solid rgba(147,191,230,.35);padding-top:4mm}
  .c2 .cover .foot b{font:700 9.5pt var(--f-head);letter-spacing:.1em}
  .c2 .cover .foot span{font:500 7.4pt var(--f-body);letter-spacing:.16em;color:var(--light)}
  .c2 .svc-tags{display:flex;gap:4mm;margin-top:7mm;flex-wrap:wrap}
  .c2 .svc-tags span{font:700 7.4pt/1 var(--f-head);letter-spacing:.08em;color:#fff;padding-left:4.2mm;position:relative}
  .c2 .svc-tags span::before{content:"";position:absolute;left:0;top:.6mm;width:2.2mm;height:2.2mm;border-radius:50%;background:var(--red)}

  .c2 .back{padding:15mm 14mm 0}
  .c2 .ceo{display:grid;grid-template-columns:64mm 1fr;gap:8mm;margin-top:6mm}
  .c2 .ceo .ph{height:104mm;border-radius:var(--r-l)}
  .c2 .quote{font:800 15pt/1.5 var(--f-head);color:var(--navy)}
  .c2 .who{font-size:7.4pt;color:var(--muted);margin:2mm 0 3.5mm}.c2 .who b{font:700 11pt var(--f-head);color:var(--ink);margin:0 2mm 0 1.5mm}
  .c2 .msg p{font-size:8.9pt;line-height:2.05;color:var(--ink);text-indent:1em;margin-bottom:1.6mm}
  .c2 .timeline{position:relative;display:grid;grid-template-columns:repeat(4,1fr);gap:3mm;margin-top:7mm;text-align:center}
  .c2 .timeline .node{width:7mm;height:7mm;margin:0 auto 2mm;position:relative;z-index:1;font-size:0;border-color:var(--mid)}
  .c2 .timeline li:last-child .node{background:var(--navy);border-color:var(--navy)}
  .c2 .timeline b{display:block;font:700 7.8pt/1.4 var(--f-head);color:var(--navy)}
  .c2 .timeline span{font-size:6.6pt;color:var(--muted)}
  .c2 .panel{margin:auto -14mm 0;padding:14mm 14mm 12mm;position:relative}
  .c2 .panel .wave{position:absolute;left:0;top:-.2mm;width:100%;height:10mm}
  .c2 .panel .cols{display:grid;grid-template-columns:1.05fr 1fr;gap:7mm}
  .c2 .panel h3{font-size:9pt;margin-bottom:2.4mm}
  .c2 .panel .dl{border-color:rgba(147,191,230,.3);grid-template-columns:17mm 1fr}
  .c2 .panel .dl dt,.c2 .panel .dl dd{border-color:rgba(147,191,230,.25);font-size:7.1pt;padding:1.5mm 0}
  .c2 .panel .dl dt{color:var(--light)}.c2 .panel .dl dd{color:#fff}
  .c2 .panel ul{display:grid;gap:1.3mm}
  .c2 .panel li{font-size:7.1pt;line-height:1.5;color:rgba(255,255,255,.9)}
  .c2 .panel li span{display:block;font:700 5.6pt/1.2 var(--f-body);letter-spacing:.2em;color:var(--light)}
  .c2 .panel .row{display:flex;gap:3mm;margin-top:3.5mm;align-items:flex-end}
  .c2 .panel .map{flex:1;height:21mm;border-radius:var(--r-s);overflow:hidden}.c2 .panel .map img{width:100%;height:100%;object-fit:cover}
  .c2 .panel .qrcap{color:#fff}

  .c2 .inl{padding:15mm 13mm 13mm 14mm}
  .c2 .mission{display:grid;gap:8mm;margin-top:9mm}
  .c2 .mission li{display:grid;grid-template-columns:24mm 1fr;gap:3mm;align-items:center}
  .c2 .mission .bignum{font-size:34pt;-webkit-text-stroke:.3mm var(--light)}
  .c2 .mission h3{font-size:11pt;margin-bottom:1mm}.c2 .mission p{font-size:7.6pt;line-height:1.8}
  .c2 .whys{display:grid;grid-template-columns:1fr 1fr;gap:4.5mm;margin-top:7mm}
  .c2 .whys li{background:rgba(255,255,255,.06);border:.25mm solid rgba(147,191,230,.28);border-radius:var(--r-m);padding:6.5mm 5.5mm 7mm}
  .c2 .whys .num{color:var(--light);display:block;margin-bottom:1.6mm;font-size:9pt}
  .c2 .whys h3{font-size:9.4pt;margin-bottom:1.4mm}.c2 .whys p{font-size:7pt;line-height:1.78}
  .c2 .inr{padding:15mm 14mm 13mm 13mm}
  .c2 .svcrows{position:relative;margin-top:6mm;display:grid;gap:4mm}
  .c2 .svcrow{position:relative;display:grid;grid-template-columns:38mm 1fr;gap:6mm;align-items:center;z-index:1}
  .c2 .svcrow .ph{overflow:visible;width:38mm;height:38mm;border-radius:50%;border:1mm solid #fff;box-shadow:var(--sh1);position:relative}
  .c2 .svcrow .ph img{border-radius:50%}
  .c2 .svcrow .node{position:absolute;right:-1.5mm;top:-1mm;width:9mm;height:9mm;font-size:7pt;z-index:2}
  .c2 .svcrow .lab{font:700 5.8pt/1 var(--f-body);letter-spacing:.22em;color:var(--mid)}
  .c2 .svcrow h3{font-size:10.4pt;margin:1.4mm 0 .2mm}.c2 .svcrow .en{font:600 6pt var(--f-body);letter-spacing:.08em;color:var(--light);margin-bottom:1.2mm}
  .c2 .svcrow p{font-size:7.4pt;line-height:1.75}
  .c2 .achw{margin-top:auto}
  .c2 .ach{display:grid;grid-template-columns:repeat(3,1fr);gap:3.5mm}
  .c2 .ach li{background:var(--tint);border:.25mm solid var(--line);border-radius:var(--r-m);padding:4mm 4mm 4.4mm}
  .c2 .ach h3{font-size:8.6pt;margin:1.8mm 0 1mm}.c2 .ach p{font-size:6.8pt;line-height:1.7}
  `;

  const back = `
  <div class="pg back">
    <p class="eyebrow">Message</p>
    <h2>代表者メッセージ<small>CEO'S PROFILE &amp; MESSAGE</small></h2>
    <div class="ceo">
      <div class="ph"><img src="assets/ceo.jpg" alt="" style="object-position:50% 20%"></div>
      <div>
        <p class="quote">“${C.ceo.quote}”</p>
        <p class="who">${C.ceo.role}<b>${C.ceo.name}</b>${C.ceo.nameEn}</p>
        <div class="msg">${C.ceo.message.map((m) => `<p>${m}</p>`).join("")}</div>
      </div>
    </div>
    <ul class="timeline" data-river="h" data-amp="0" data-spread="1.2">${C.ceo.career.map(([a, b]) => `<li><div class="node"></div><b>${a}</b><span>${b}</span></li>`).join("")}</ul>
    <div class="panel navy">
      <svg class="wave" viewBox="0 0 210 10" preserveAspectRatio="none"><path d="M0,0 H210 V4 C170,10 130,10 100,6 S30,1 0,6 Z" fill="#fff"/></svg>
      <div class="cols">
        <div><h3>会社概要</h3>${profile()}</div>
        <div><h3>お問い合わせ</h3><ul>${contactLines()}</ul>
          <div class="row"><div class="map"><img src="assets/map.png" alt=""></div>${qr("qr-hp.png", "会社HP")}${qr("qr-video.png", "会社動画")}</div>
        </div>
      </div>
    </div>
  </div>`;

  const cover = `
  <div class="pg cover navy">
    <div class="glow"></div>
    <svg class="layer" viewBox="0 0 210 297" preserveAspectRatio="none" style="z-index:1">
      <g class="river">
        <path d="M-5,205 C40,170 80,250 125,214 S185,168 215,196" stroke="#fff" stroke-width=".5" opacity=".85"/>
        <path d="M-5,209 C40,174 80,254 125,218 S185,172 215,200" stroke="#93BFE6" stroke-width=".45"/>
        <path d="M-5,213 C40,178 80,258 125,222 S185,176 215,204" stroke="#427BC0" stroke-width=".4"/>
      </g>
    </svg>
    <div class="logo-tile z1">${logo()}</div>
    <p class="kind z1"><b>会社案内</b>COMPANY PROFILE</p>
    <div class="txt">
      <p class="eyebrow on-dark">${C.eyebrow}</p>
      ${hlHeading()}
      <p class="lead">${C.lead}</p>
      <div class="svc-tags">${C.services.map((s) => `<span>${s.title.replace("事業", "")}</span>`).join("")}</div>
    </div>
    <div class="circles">
      <div class="ph" style="width:52mm;height:52mm;left:0;top:14mm"><img src="assets/connect.jpg" alt=""></div>
      <div class="ph" style="width:62mm;height:62mm;left:58mm;top:0"><img src="assets/service1.jpg" alt=""></div>
      <div class="ph" style="width:46mm;height:46mm;right:6mm;top:20mm"><img src="assets/interpretation.jpg" alt=""></div>
    </div>
    <div class="foot"><b>${C.nameEn}</b><span>${C.url}</span></div>
  </div>`;

  const inL = `
  <div class="pg inl navy">
    <p class="eyebrow on-dark">Mission Statement</p>
    <h2>3つの理念で、<span class="hl">人と企業</span>をつなぐ<small>経営理念</small></h2>
    <ul class="mission">${C.mission.map((m) => `<li><span class="bignum">${m.num}</span><div><h3>${m.title}</h3><p>${m.body}</p></div></li>`).join("")}</ul>
    <p class="eyebrow on-dark" style="margin-top:9mm">Why Choose Us</p>
    <h2>選ばれる<span class="hl">4つの理由</span><small>選ばれる理由</small></h2>
    <ul class="whys">${C.why.map((w) => `<li><span class="num">REASON ${w.num}</span><h3>${w.title}</h3><p>${w.body}</p></li>`).join("")}</ul>
  </div>`;

  const inR = `
  <div class="pg inr">
    <p class="eyebrow">Our Services</p>
    <h2>4つの事業で、<span class="hl">企業と人材</span>をつなぐ<small>事業内容</small></h2>
    <div class="svcrows" data-river="v" data-amp="6" data-spread="2">
      ${C.services.map((s) => `<article class="svcrow"><div class="ph"><img src="assets/${s.img}" alt=""><span class="node fill">${s.num}</span></div><div><p class="lab">SERVICE · ${s.num}</p><h3>${s.title}</h3><p class="en">${s.en}</p><p>${s.body}</p></div></article>`).join("")}
    </div>
    <div class="achw"><p class="eyebrow" style="margin:6mm 0 3mm">Achievements ・ 会社実績</p>
    <ul class="ach">${C.achievements.map((a) => `<li><span class="chip">${a.tag}</span><h3>${a.title}</h3><p>${a.body}</p></li>`).join("")}</ul></div>
  </div>`;

  return page(
    "会社案内 見開き — 候補2 Navy",
    css,
    `<div class="c2">${spread("候補2 NAVY ・ 外面（裏表紙 ｜ 表紙）", back, cover)}${spread("候補2 NAVY ・ 中面（P2 ｜ P3）", inL, inR)}</div>`,
  );
}

// =====================================================================================
// Candidate 3 — "Photo": editorial. Full-bleed photo cover with a wave edge, slanted
// photo frames (the site's .para shape), big numbers, more air.
// =====================================================================================
function candidate3() {
  const css = `
  .c3 .cover{padding:0}
  .c3 .cover .photo{position:absolute;left:0;right:0;top:0;height:178mm}
  .c3 .cover .photo img{width:100%;height:100%;object-fit:cover;object-position:40% 50%}
  .c3 .cover .photo::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,28,82,.35),transparent 30%)}
  .c3 .cover .wave{position:absolute;left:0;top:150mm;width:100%;height:30mm;z-index:1}
  .c3 .cover .top{position:absolute;left:14mm;right:14mm;top:13mm;display:flex;justify-content:space-between;align-items:center;z-index:2}
  .c3 .cover .top .logo{background:#fff;border-radius:var(--r-m);padding:2.4mm 3.8mm}
  .c3 .cover .kind{margin-right:28mm;color:#fff;text-align:right;font:700 6.2pt/1.6 var(--f-body);letter-spacing:.26em;text-shadow:0 .4mm 2mm rgba(0,0,0,.35)}
  .c3 .cover .kind b{display:block;font:800 13pt/1.2 var(--f-head);letter-spacing:.3em}
  .c3 .cover .txt{position:absolute;left:14mm;right:14mm;top:182mm;z-index:2}
  .c3 .cover h1{font-size:27pt;line-height:1.45;margin:4mm 0 4mm}
  .c3 .cover .lead{font-size:9.6pt;line-height:1.95;color:var(--ink);max-width:170mm}
  .c3 .cover .pills{display:flex;flex-wrap:wrap;gap:1.8mm;margin-top:6mm}
  .c3 .cover .svcline{position:absolute;left:14mm;right:14mm;bottom:13mm;display:grid;grid-template-columns:repeat(4,1fr);border-top:.3mm solid var(--navy);z-index:2}
  .c3 .cover .svcline div{padding:3mm 2mm 0 0}
  .c3 .cover .svcline span{display:block;font:800 7pt/1 var(--f-head);color:var(--red);letter-spacing:.06em}
  .c3 .cover .svcline b{display:block;font:700 8pt/1.4 var(--f-head);color:var(--navy);margin-top:1.4mm}
  .c3 .reddot{display:inline-block;width:2.4mm;height:2.4mm;border-radius:50%;background:var(--red);margin-left:1.6mm;vertical-align:.4mm}

  .c3 .back{background:var(--tint);padding:15mm 14mm 13mm}
  .c3 .head{display:grid;grid-template-columns:1fr 58mm;gap:6mm;align-items:start}
  .c3 .head .ph{width:58mm;height:58mm;border-radius:50%;border:1.6mm solid #fff;box-shadow:var(--sh1)}
  .c3 .quote{font:800 17pt/1.5 var(--f-head);color:var(--navy);margin-top:6mm;letter-spacing:.04em}
  .c3 .who{font-size:7.4pt;color:var(--muted);margin-top:2.5mm}.c3 .who b{font:700 11pt var(--f-head);color:var(--ink);margin:0 2mm 0 1.5mm}
  .c3 .career{display:flex;flex-wrap:wrap;gap:1.6mm;margin-top:3.5mm}
  .c3 .career li{background:#fff;border:.25mm solid var(--line);border-radius:99mm;padding:1.2mm 3mm;font-size:6.4pt;color:var(--muted)}
  .c3 .career b{color:var(--navy);margin-right:1.4mm}
  .c3 .msg{margin-top:7mm}.c3 .msg p{font-size:9pt;line-height:2;color:var(--ink);text-indent:1em;margin-bottom:1.6mm;break-inside:avoid}
  .c3 .lower{margin-top:auto;display:grid;grid-template-columns:1fr 1fr;gap:6mm}
  .c3 .lower h3{font-size:9pt;margin-bottom:2.4mm}
  .c3 .lower .dl dt,.c3 .lower .dl dd{font-size:7.1pt;padding:1.6mm 0}
  .c3 .ct{background:#fff;border-radius:var(--r-l);padding:5mm;box-shadow:var(--sh1)}
  .c3 .ct ul{display:grid;gap:1.2mm}
  .c3 .ct li{font-size:7.1pt;line-height:1.5}
  .c3 .ct li span{display:block;font:700 5.6pt/1.2 var(--f-body);letter-spacing:.2em;color:var(--mid)}
  .c3 .ct .row{display:flex;gap:3mm;margin-top:3mm;align-items:flex-end}
  .c3 .ct .map{flex:1;height:21mm;border-radius:var(--r-s);overflow:hidden}.c3 .ct .map img{width:100%;height:100%;object-fit:cover}
  .c3 .ct .qr{border:.25mm solid var(--line)}

  .c3 .para{clip-path:polygon(7% 0,100% 0,93% 100%,0 100%)}
  .c3 .inl{padding:15mm 12mm 13mm 14mm}
  .c3 .mhead{display:grid;grid-template-columns:1fr 78mm;gap:5mm;align-items:end}
  .c3 .mhead .ph{height:50mm}
  .c3 .mgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm;margin-top:6mm;border-top:.3mm solid var(--navy);padding-top:4mm}
  .c3 .mgrid .n{font:800 7pt/1 var(--f-head);color:var(--red);letter-spacing:.08em}
  .c3 .mgrid h3{font-size:9.8pt;margin:1.6mm 0 1.4mm}.c3 .mgrid p{font-size:7.3pt;line-height:1.8}
  .c3 .wgrid{display:grid;grid-template-columns:1fr 1fr;gap:4.5mm;margin-top:6mm}
  .c3 .wgrid li{position:relative;padding:13mm 5mm 5.5mm}
  .c3 .wgrid .bignum{position:absolute;right:4mm;top:2.5mm;font-size:30pt}
  .c3 .wgrid .k{font:700 5.8pt/1 var(--f-body);letter-spacing:.22em;color:var(--mid);position:absolute;left:4.6mm;top:5mm}
  .c3 .wgrid h3{font-size:9.6pt;margin-bottom:1.4mm}.c3 .wgrid p{font-size:7.1pt;line-height:1.78}
  .c3 .inr{padding:15mm 14mm 13mm 12mm}
  .c3 .zz{display:grid;gap:4.5mm;margin-top:6mm}
  .c3 .zz article{display:grid;grid-template-columns:62mm 1fr;gap:5mm;align-items:center}
  .c3 .zz article:nth-child(even){grid-template-columns:1fr 62mm}
  .c3 .zz article:nth-child(even) .ph{order:2}
  .c3 .zz .ph{height:36mm}
  .c3 .zz .lab{font:800 7pt/1 var(--f-head);color:var(--red);letter-spacing:.08em}
  .c3 .zz h3{font-size:10.4pt;margin:1.4mm 0 .2mm}.c3 .zz .en{font:600 6pt var(--f-body);letter-spacing:.08em;color:var(--light);margin-bottom:1.2mm}
  .c3 .zz p{font-size:7.3pt;line-height:1.75}
  .c3 .tl{position:relative;margin-top:auto;display:grid;grid-template-columns:repeat(3,1fr);gap:5mm;background:var(--tint);border-radius:var(--r-l);padding:6mm 6mm 6mm}
  .c3 .tl .node{width:6mm;height:6mm;font-size:0;margin-bottom:2.4mm;position:relative;z-index:1}
  .c3 .tl h3{font-size:8.8pt;margin:1.6mm 0 1mm}.c3 .tl p{font-size:6.8pt;line-height:1.7}
  `;

  const back = `
  <div class="pg back">
    <div class="head">
      <div>
        <p class="eyebrow">Message</p>
        <h2>代表者メッセージ<small>CEO'S PROFILE &amp; MESSAGE</small></h2>
        <p class="quote">“${C.ceo.quote}”</p>
        <p class="who">${C.ceo.role}<b>${C.ceo.name}</b>${C.ceo.nameEn}</p>
      </div>
      <div class="ph"><img src="assets/ceo.jpg" alt="" style="object-position:50% 25%"></div>
    </div>
    <ul class="career">${C.ceo.career.map(([a, b]) => `<li><b>${a}</b>${b}</li>`).join("")}</ul>
    <div class="msg">${C.ceo.message.map((m) => `<p>${m}</p>`).join("")}</div>
    <div class="lower">
      <div><h3>会社概要</h3>${profile()}</div>
      <div class="ct"><h3>お問い合わせ</h3><ul>${contactLines()}</ul>
        <div class="row"><div class="map"><img src="assets/map.png" alt=""></div>${qr("qr-hp.png", "会社HP")}${qr("qr-video.png", "会社動画")}</div>
      </div>
    </div>
  </div>`;

  const cover = `
  <div class="pg cover">
    <div class="photo"><img src="assets/fuji.jpg" alt=""></div>
    <svg class="wave" viewBox="0 0 210 30" preserveAspectRatio="none">
      <path d="M0,14 C35,4 70,4 105,13 S175,24 210,10 V30 H0 Z" fill="#fff"/>
      <path d="M0,14 C35,4 70,4 105,13 S175,24 210,10" fill="none" stroke="#93BFE6" stroke-width=".5"/>
      <path d="M0,17 C35,7 70,7 105,16 S175,27 210,13" fill="none" stroke="#427BC0" stroke-width=".45"/>
      <path d="M0,20 C35,10 70,10 105,19 S175,30 210,16" fill="none" stroke="#173993" stroke-width=".4"/>
    </svg>
    <div class="top">${logo()}<p class="kind"><b>会社案内</b>COMPANY PROFILE</p></div>
    <div class="txt">
      <p class="eyebrow">${C.eyebrow}</p>
      <h1>日本と世界を<span class="hl">繋ぎ</span>、<br>活力ある社会を創造する<span class="reddot"></span></h1>
      <p class="lead">${C.lead}</p>
      <div class="pills">${C.pills.map((p) => `<span class="pill">${p}</span>`).join("")}</div>
    </div>
    <div class="svcline">${C.services.map((s) => `<div><span>${s.num}</span><b>${s.title.replace("事業", "")}</b></div>`).join("")}</div>
  </div>`;

  const inL = `
  <div class="pg inl">
    <div class="mhead">
      <div><p class="eyebrow">Mission Statement</p><h2>3つの理念で、<br><span class="hl">人と企業</span>をつなぐ<small>経営理念</small></h2></div>
      <div class="ph para"><img src="assets/mission.jpg" alt=""></div>
    </div>
    <div class="mgrid">${C.mission.map((m) => `<div><span class="n">${m.num}</span><h3>${m.title}</h3><p>${m.body}</p></div>`).join("")}</div>
    <p class="eyebrow" style="margin-top:9mm">Why Choose Us</p>
    <h2>選ばれる<span class="hl">4つの理由</span><small>選ばれる理由</small></h2>
    <ul class="wgrid">${C.why.map((w) => `<li class="card"><span class="k">REASON</span><span class="bignum">${w.num}</span><h3>${w.title}</h3><p>${w.body}</p></li>`).join("")}</ul>
  </div>`;

  const inR = `
  <div class="pg inr">
    <p class="eyebrow">Our Services</p>
    <h2>4つの事業で、<span class="hl">企業と人材</span>をつなぐ<small>事業内容</small></h2>
    <div class="zz">${C.services.map((s) => `<article><div class="ph para"><img src="assets/${s.img}" alt=""></div><div><span class="lab">SERVICE ${s.num}</span><h3>${s.title}</h3><p class="en">${s.en}</p><p>${s.body}</p></div></article>`).join("")}</div>
    <div class="tl" data-river="h" data-amp="0" data-spread="1.2">
      ${C.achievements.map((a, i) => `<div><div class="node${i === 2 ? " fill" : ""}"></div><span class="chip">${a.tag}</span><h3>${a.title}</h3><p>${a.body}</p></div>`).join("")}
    </div>
  </div>`;

  return page(
    "会社案内 見開き — 候補3 Photo",
    css,
    `<div class="c3">${spread("候補3 PHOTO ・ 外面（裏表紙 ｜ 表紙）", back, cover)}${spread("候補3 PHOTO ・ 中面（P2 ｜ P3）", inL, inR)}</div>`,
  );
}

// ---------- build ----------
const CANDIDATES = { 1: ["flow", candidate1], 2: ["navy", candidate2], 3: ["photo", candidate3] };

async function render(files) {
  const require = createRequire(import.meta.url);
  let pw;
  for (const p of ["playwright", join(homedir(), "node_modules/playwright")]) {
    try {
      pw = require(p);
      break;
    } catch {}
  }
  if (!pw) throw new Error("Playwright not found: npm i -D playwright (or install it in your home folder)");
  const opts = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" };
  const browser = await pw.chromium.launch(opts);
  const page = await browser.newPage({ viewport: { width: 1700, height: 1200 }, deviceScaleFactor: 2 });
  for (const [n, name] of files) {
    const html = join(DIR, `candidate-${n}-${name}.html`);
    await page.goto(pathToFileURL(html).href, { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => (i.onload = i.onerror = r)))));
      window.drawRivers();
    });
    const spreads = await page.$$(".spread");
    for (const [i, el] of spreads.entries()) {
      await el.screenshot({ path: join(OUT, `candidate-${n}-${name}-${i === 0 ? "outside" : "inside"}.png`) });
    }
    await page.emulateMedia({ media: "print" });
    await page.evaluate(() => window.drawRivers());
    await page.pdf({ path: join(OUT, `candidate-${n}-${name}.pdf`), width: "420mm", height: "297mm", printBackground: true, preferCSSPageSize: true });
    await page.emulateMedia({ media: "screen" });
    console.log(`candidate ${n} (${name}): html, pdf, 2 previews`);
  }
  await browser.close();
}

const pick = process.argv[2] ? [process.argv[2]] : Object.keys(CANDIDATES);
mkdirSync(OUT, { recursive: true });
const files = pick.map((n) => {
  const [name, fn] = CANDIDATES[n];
  writeFileSync(join(DIR, `candidate-${n}-${name}.html`), fn());
  return [n, name];
});
await render(files);
