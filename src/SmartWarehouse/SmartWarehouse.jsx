import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  AreaChart, Area,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  PieChart, Pie, Cell, ComposedChart,
  Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from "recharts";

/* 
   CONSTANTS
 */
const ROWS = 14, COLS = 20, CELL_PX = 34, ANIM_MS = 170;
const SHELF_ROWS = [2, 4, 6, 8, 10, 12];

const GRID = (() => {
  const g = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  SHELF_ROWS.forEach(r => { for (let c = 2; c < COLS - 2; c++) g[r][c] = 1; });
  return g;
})();

const BASE_PRODUCTS = [
  { id:1,  name:"Laptop",     icon:"💻", row:2,  col:3,  zone:"A" },
  { id:2,  name:"Phone",      icon:"📱", row:2,  col:7,  zone:"A" },
  { id:3,  name:"Tablet",     icon:"📲", row:2,  col:11, zone:"A" },
  { id:4,  name:"Headphones", icon:"🎧", row:2,  col:15, zone:"A" },
  { id:5,  name:"Keyboard",   icon:"⌨️", row:4,  col:3,  zone:"B" },
  { id:6,  name:"Mouse",      icon:"🖱️", row:4,  col:7,  zone:"B" },
  { id:7,  name:"Monitor",    icon:"🖥️", row:4,  col:11, zone:"B" },
  { id:8,  name:"Webcam",     icon:"📷", row:4,  col:15, zone:"B" },
  { id:9,  name:"Speaker",    icon:"🔊", row:6,  col:3,  zone:"C" },
  { id:10, name:"Charger",    icon:"🔌", row:6,  col:7,  zone:"C" },
  { id:11, name:"Earbuds",    icon:"🎵", row:6,  col:11, zone:"C" },
  { id:12, name:"USB Hub",    icon:"🔗", row:6,  col:15, zone:"C" },
  { id:13, name:"HDD",        icon:"💾", row:8,  col:3,  zone:"D" },
  { id:14, name:"RAM",        icon:"🧮", row:8,  col:7,  zone:"D" },
  { id:15, name:"SSD",        icon:"💽", row:8,  col:11, zone:"D" },
  { id:16, name:"Microphone", icon:"🎤", row:8,  col:15, zone:"D" },
  { id:17, name:"Printer",    icon:"🖨️", row:10, col:3,  zone:"E" },
  { id:18, name:"Scanner",    icon:"📠", row:10, col:7,  zone:"E" },
  { id:19, name:"Router",     icon:"📡", row:10, col:11, zone:"E" },
  { id:20, name:"Power Bank", icon:"🔋", row:10, col:15, zone:"E" },
  { id:21, name:"Projector",  icon:"📽️", row:12, col:3,  zone:"F" },
  { id:22, name:"Camera",     icon:"📸", row:12, col:7,  zone:"F" },
  { id:23, name:"Cable",      icon:"🔌", row:12, col:11, zone:"F" },
  { id:24, name:"Switch",     icon:"🔀", row:12, col:15, zone:"F" },
];

const makeAnimeAvatar = ({ hair, shirt, eye, trim }) => {
  const svg = `
<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'>
  <rect x='11' y='29' width='26' height='15' rx='6' fill='${shirt}'/>
  <rect x='18' y='26' width='12' height='7' rx='2' fill='${trim}' opacity='0.8'/>
  <circle cx='24' cy='20' r='11' fill='#ffd8b8'/>
  <path d='M12 20c0-9 5-14 12-14s12 5 12 14l-4 1c0-5-4-8-8-8s-8 3-8 8z' fill='${hair}'/>
  <path d='M14 19c1-5 5-9 10-9s9 4 10 9l-4 1c-1-3-3-5-6-5s-5 2-6 5z' fill='${hair}'/>
  <ellipse cx='20' cy='20' rx='3.1' ry='3.8' fill='#fff'/>
  <ellipse cx='28' cy='20' rx='3.1' ry='3.8' fill='#fff'/>
  <circle cx='20' cy='20' r='1.8' fill='${eye}'/>
  <circle cx='28' cy='20' r='1.8' fill='${eye}'/>
  <circle cx='19.4' cy='19.4' r='0.55' fill='#dff7ff'/>
  <circle cx='27.4' cy='19.4' r='0.55' fill='#dff7ff'/>
  <path d='M21 25c1.1 1 4.9 1 6 0' stroke='#d48e78' stroke-width='1.1' fill='none' stroke-linecap='round'/>
  <circle cx='16.2' cy='23.8' r='1.1' fill='#f1a39d' opacity='0.55'/>
  <circle cx='31.8' cy='23.8' r='1.1' fill='#f1a39d' opacity='0.55'/>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

const WORKER_AVATARS = {
  W1: makeAnimeAvatar({ hair:"#38bdf8", shirt:"#0ea5e9", eye:"#0f3f66", trim:"#7dd3fc" }),
  W2: makeAnimeAvatar({ hair:"#fb923c", shirt:"#f97316", eye:"#5d2b00", trim:"#fdba74" }),
  W3: makeAnimeAvatar({ hair:"#c084fc", shirt:"#a855f7", eye:"#3e2061", trim:"#d8b4fe" }),
};

const WORKERS_CFG = [
  { id:"W1", name:"Alice", color:"#06b6d4", emoji:"A", avatar:WORKER_AVATARS.W1, startRow:13, startCol:1  },
  { id:"W2", name:"Bob",   color:"#f97316", emoji:"B", avatar:WORKER_AVATARS.W2, startRow:13, startCol:10 },
  { id:"W3", name:"Carol", color:"#a855f7", emoji:"C", avatar:WORKER_AVATARS.W3, startRow:13, startCol:18 },
];

/* 
   A* PATHFINDING
 */
function astar(grid, start, end) {
  const [er, ec] = end;
  const h = (r, c) => Math.abs(r - er) + Math.abs(c - ec);
  const open = [{ r: start[0], c: start[1], g: 0, f: h(start[0], start[1]), path: [start] }];
  const closed = new Set();
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    const key = `${cur.r},${cur.c}`;
    if (closed.has(key)) continue;
    closed.add(key);
    if (cur.r === er && cur.c === ec) return cur.path;
    for (const [dr, dc] of [[0,1],[0,-1],[1,0],[-1,0]]) {
      const nr = cur.r + dr, nc = cur.c + dc;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
      if (closed.has(`${nr},${nc}`)) continue;
      if (grid[nr][nc] === 1 && !(nr === er && nc === ec)) continue;
      const ng = cur.g + 1;
      open.push({ r:nr, c:nc, g:ng, f:ng+h(nr,nc), path:[...cur.path,[nr,nc]] });
    }
  }
  return null;
}

/* 
   AO* ALGORITHM (AND-OR Graph)
 */
function evalOrder(cache, ord) {
  let path=[], cost=0, prev=0;
  for (const next of ord) {
    const seg = cache[`${prev}:${next}`];
    if (!seg) return null;
    path = path.length ? [...path, ...seg.slice(1)] : [...seg];
    cost += seg.length - 1;
    prev = next;
  }
  return { path, cost };
}

function aostar(grid, startPos, items) {
  if (!items.length) return { optPath:[], altPath:[], optCost:0, altCost:0, seq:[], altSeq:[], selCost:0, ordsTried:0, wasReordered:false };

  const pts = [startPos, ...items.map(it => [it.row, it.col])];
  const n   = items.length;

  // Pre-compute A* for every (start + items) pair
  const cache = {};
  for (let i = 0; i < pts.length; i++)
    for (let j = 0; j < pts.length; j++)
      if (i !== j) cache[`${i}:${j}`] = astar(grid, pts[i], pts[j]);

  // Selection-order indices (1-based)
  const selIdxs = Array.from({ length: n }, (_, i) => i + 1);

  // Cost of going in EXACT selection order (for comparison)
  const selResult = evalOrder(cache, selIdxs);
  const selCost   = selResult ? selResult.cost : Infinity;

  // Generate candidate orderings
  function perms(arr) {
    if (arr.length <= 1) return [[...arr]];
    return arr.flatMap((v, i) => perms(arr.filter((_,j)=>j!==i)).map(p=>[v,...p]));
  }

  // For n > 6: nearest-neighbour greedy (much better than just reverse)
  function nearestNeighbour(startIdx) {
    const unvisited = new Set(selIdxs);
    const ord = [];
    let cur = startIdx === undefined ? 0 : startIdx;
    while (unvisited.size) {
      let best = -1, bestC = Infinity;
      for (const j of unvisited) {
        const seg = cache[`${cur}:${j}`];
        const c = seg ? seg.length - 1 : Infinity;
        if (c < bestC) { bestC = c; best = j; }
      }
      if (best === -1) break;
      ord.push(best); unvisited.delete(best); cur = best;
    }
    return ord;
  }

  let orderings;
  if (n <= 7) {
    orderings = perms(selIdxs);
  } else {
    // Multiple greedy starts + selection + reverse
    orderings = [
      selIdxs,
      [...selIdxs].reverse(),
      nearestNeighbour(),
      ...selIdxs.map(s => nearestNeighbour(s)),
    ];
    // Deduplicate
    const seen = new Set();
    orderings = orderings.filter(o => { const k = o.join(','); if (seen.has(k)) return false; seen.add(k); return true; });
  }

  let optPath=null, optCost=Infinity, optSeq=null;
  let altPath=null, altCost=Infinity, altSeq=null;

  for (const ord of orderings) {
    const r = evalOrder(cache, ord);
    if (!r) continue;
    const { path, cost } = r;
    if (cost < optCost) {
      if (optPath && optCost < altCost) { altPath=optPath; altCost=optCost; altSeq=optSeq; }
      optCost=cost; optPath=path; optSeq=ord.map(i=>items[i-1]);
    } else if (cost < altCost && cost > optCost) {
      altCost=cost; altPath=path; altSeq=ord.map(i=>items[i-1]);
    }
  }

  const wasReordered = optSeq && optSeq.map(p=>p.name||p.id).join(',') !== items.map(p=>p.name||p.id).join(',');

  return {
    optPath:   optPath || [],
    altPath:   altPath || [],
    optCost:   optCost  === Infinity ? 0 : optCost,
    altCost:   altCost  === Infinity ? 0 : altCost,
    seq:       optSeq   || items,
    altSeq:    altSeq   || [],
    selCost,                           // cost of going in selection order
    ordsTried: orderings.length,       // how many orderings were evaluated
    wasReordered: !!wasReordered,      // did AO* change the order?
    selSeq:    items,                  // original selection order (for comparison)
  };
}

/* 
   SOUND
 */
function mkSounds() {
  let actx = null;
  const ctx = () => { if (!actx) actx = new (window.AudioContext||window.webkitAudioContext)(); return actx; };
  const beep = (f,d,type="sine",v=0.22) => {
    try {
      const ac=ctx(),o=ac.createOscillator(),g=ac.createGain();
      o.connect(g); g.connect(ac.destination);
      o.type=type; o.frequency.value=f;
      g.gain.setValueAtTime(v,ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+d);
      o.start(); o.stop(ac.currentTime+d);
    } catch {
      return;
    }
  };
  return {
    orderPlaced:   ()=>{ beep(523,.08); setTimeout(()=>beep(659,.08),90); setTimeout(()=>beep(784,.14),180); },
    workerStart:   ()=>beep(440,.1,"square",.12),
    itemPicked:    ()=>{ beep(880,.04); setTimeout(()=>beep(1175,.08),50); },
    orderComplete: ()=>[523,659,784,1047].forEach((f,i)=>setTimeout(()=>beep(f,.15),i*75)),
  };
}

/* 
   CSS
 */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;600;700;800;900&family=Exo+2:ital,wght@0,300;0,400;0,600;0,700;0,800;1,400&display=swap');
* { box-sizing:border-box; margin:0; padding:0; }
::-webkit-scrollbar { width:5px; height:5px; }
::-webkit-scrollbar-track { background:#0e0b06; }
::-webkit-scrollbar-thumb { background:linear-gradient(#f59e0b,#ea580c); border-radius:3px; }

/*  Background animations  */
@keyframes auroraShift {
  0%   { transform: translate(0%,0%) scale(1);   opacity:.5; }
  33%  { transform: translate(8%,-12%) scale(1.15); opacity:.35; }
  66%  { transform: translate(-10%,8%) scale(.9);  opacity:.55; }
  100% { transform: translate(0%,0%) scale(1);   opacity:.5; }
}
@keyframes auroraShift2 {
  0%   { transform: translate(0%,0%) scale(1.1); opacity:.4; }
  40%  { transform: translate(-8%,14%) scale(.95); opacity:.55; }
  80%  { transform: translate(12%,-6%) scale(1.2); opacity:.3; }
  100% { transform: translate(0%,0%) scale(1.1); opacity:.4; }
}
@keyframes auroraShift3 {
  0%   { transform: translate(0%,0%) scale(.9); opacity:.45; }
  50%  { transform: translate(5%,10%) scale(1.1); opacity:.25; }
  100% { transform: translate(0%,0%) scale(.9); opacity:.45; }
}
@keyframes gridPulse {
  0%,100% { opacity:.03; }
  50%     { opacity:.07; }
}
@keyframes emberFloat {
  0%   { transform:translateY(0px) translateX(0px); opacity:0; }
  10%  { opacity:.9; }
  90%  { opacity:.6; }
  100% { transform:translateY(-120px) translateX(20px); opacity:0; }
}
@keyframes scanY { 0%{top:-2px} 100%{top:100%} }
@keyframes scanX { 0%{left:-2px} 100%{left:100%} }
@keyframes starTwinkle {
  0%,100% { opacity:0; transform:scale(.5); }
  50%     { opacity:1; transform:scale(1.2); }
}
@keyframes orbitRing {
  from { transform: rotate(0deg); }
  to   { transform: rotate(360deg); }
}
@keyframes floatDot {
  0%   { transform: translateY(0px)   opacity:.6; }
  50%  { transform: translateY(-20px); opacity:1; }
  100% { transform: translateY(0px);  opacity:.6; }
}

/*  UI animations  */
@keyframes bob     { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-3px)} }
@keyframes pulse   { 0%,100%{opacity:.9} 50%{opacity:.3} }
@keyframes fadeIn  { from{opacity:0;transform:translateY(5px)} to{opacity:1;transform:translateY(0)} }
@keyframes glowOpt {
  0%,100% { box-shadow:inset 0 0 8px #22c55e70,0 0 4px #22c55e40; }
  50%     { box-shadow:inset 0 0 14px #22c55eaa,0 0 8px #22c55e70; }
}
@keyframes glowAlt {
  0%,100% { box-shadow:inset 0 0 5px #eab30850; }
  50%     { box-shadow:inset 0 0 10px #eab30880; }
}
@keyframes glowBoth {
  0%,40%  { box-shadow:inset 0 0 10px #22c55e80; }
  60%,100%{ box-shadow:inset 0 0 10px #eab30880; }
}
@keyframes workerWalk {
  0%,100% { transform: translateY(0px) scaleX(1); }
  25%     { transform: translateY(-4px) scaleX(1); }
  75%     { transform: translateY(-2px) scaleX(1); }
}
@keyframes workerIdle {
  0%,100% { transform: translateY(0px); }
  50%     { transform: translateY(-2px); }
}
@keyframes slideIn { from{opacity:0;transform:translateX(10px)} to{opacity:1;transform:translateX(0)} }
@keyframes deptGlow {
  0%,100% { opacity:.82; text-shadow:0 0 10px rgba(251,191,36,.4),0 0 20px rgba(245,158,11,.25); }
  50%     { opacity:1; text-shadow:0 0 16px rgba(253,230,138,.75),0 0 32px rgba(251,191,36,.5); }
}
@keyframes deptSweep {
  0%   { background-position:-180% 0; }
  100% { background-position:180% 0; }
}

.opt-cell   { animation: glowOpt  1.6s ease-in-out infinite; }
.alt-cell   { animation: glowAlt  2.0s ease-in-out infinite; }
.both-cell  { animation: glowBoth 1.4s ease-in-out infinite; }
.worker-moving { animation: workerWalk .32s ease-in-out infinite; }
.worker-idle   { animation: workerIdle .9s ease-in-out infinite; }
.worker-char {
  position:absolute; z-index:20; pointer-events:none;
  transition: left .16s linear, top .16s linear;
  filter: drop-shadow(0 0 10px var(--wcolor));
}
.worker-avatar-wrap {
  width: 21px;
  height: 21px;
  border-radius: 50%;
  border: 1px solid rgba(245,158,11,.35);
  background: radial-gradient(circle at 30% 30%, rgba(255,255,255,.2), rgba(8,6,4,.75) 70%);
  box-shadow: inset 0 0 8px rgba(6,182,212,.25), 0 0 8px rgba(245,158,11,.25);
  overflow: hidden;
}
.worker-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform-origin: center;
}
.header-logo-frame {
  width: 52px;
  height: 52px;
  padding: 3px;
  border-radius: 10px;
  border: 1px solid rgba(245,158,11,.42);
  background: #fff;
  box-shadow: 0 0 6px rgba(245,158,11,.22);
}
.dept-animated {
  font-family: 'Orbitron', sans-serif;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 1.4px;
  text-transform: uppercase;
  white-space: nowrap;
  padding: 4px 10px;
  border-radius: 10px;
  border: 1px solid rgba(251,191,36,.22);
  box-shadow: inset 0 0 16px rgba(251,191,36,.08), 0 0 14px rgba(251,191,36,.1);
  color: #fbbf24;
  background-image: linear-gradient(90deg,#f59e0b 10%,#fde68a 45%,#f59e0b 85%);
  background-size: 220% 100%;
  background-clip: text;
  -webkit-background-clip: text;
  animation: deptGlow 1.9s ease-in-out infinite, deptSweep 2.8s linear infinite;
}
.team-watermark {
  position: fixed;
  left: 50%;
  bottom: 10px;
  transform: translateX(-50%);
  pointer-events: none;
  z-index: 4;
  font-family: 'Orbitron', sans-serif;
  font-size: 20px;
  letter-spacing: 2px;
  color: #f6b95b;
  opacity: .34;
  text-shadow: 0 0 12px rgba(245,158,11,.25);
}
.prod-btn  { transition:all .15s; }
.prod-btn:hover { transform:scale(1.05); }
.tab-btn   { transition:all .2s; }
.fade-in   { animation:fadeIn .3s ease; }
.slide-in  { animation:slideIn .25s ease; }
.target-pulse { animation:pulse .9s ease-in-out infinite; }
.custom-item-badge {
  background: linear-gradient(135deg,rgba(168,85,247,.2),rgba(249,115,22,.12));
  border: 1px solid rgba(168,85,247,.4);
  color: #d8b4fe;
}
`;

/* 
   STARS (static, generated once)
 */
const STARS = Array.from({ length: 80 }, (_, i) => ({
  key: i,
  x: Math.random() * 100,
  y: Math.random() * 100,
  size: Math.random() * 2 + .5,
  dur: Math.random() * 3 + 2,
  delay: Math.random() * 5,
}));

/* 
   ANIMATED BACKGROUND COMPONENT
 */
function Background() {
  return (
    <div style={{ position:"fixed", inset:0, zIndex:0, pointerEvents:"none", overflow:"hidden", background:"#080604" }}>

      {/* Warm amber aurora - top left */}
      <div style={{
        position:"absolute", width:"85vw", height:"80vh",
        top:"-25vh", left:"-25vw",
        background:"radial-gradient(ellipse, rgba(245,158,11,.18) 0%, rgba(234,88,12,.09) 45%, transparent 70%)",
        filter:"blur(70px)", animation:"auroraShift 20s ease-in-out infinite",
      }}/>
      {/* Deep orange - bottom right */}
      <div style={{
        position:"absolute", width:"75vw", height:"70vh",
        bottom:"-20vh", right:"-20vw",
        background:"radial-gradient(ellipse, rgba(234,88,12,.16) 0%, rgba(220,38,38,.06) 45%, transparent 70%)",
        filter:"blur(80px)", animation:"auroraShift2 24s ease-in-out infinite",
      }}/>
      {/* Molten core - center */}
      <div style={{
        position:"absolute", width:"50vw", height:"50vh",
        top:"28vh", left:"28vw",
        background:"radial-gradient(ellipse, rgba(251,191,36,.08) 0%, rgba(245,158,11,.04) 40%, transparent 70%)",
        filter:"blur(55px)", animation:"auroraShift3 16s ease-in-out infinite",
      }}/>
      {/* Embers - lower left */}
      <div style={{
        position:"absolute", width:"45vw", height:"40vh",
        bottom:"5vh", left:"5vw",
        background:"radial-gradient(ellipse, rgba(220,38,38,.1) 0%, transparent 65%)",
        filter:"blur(60px)", animation:"auroraShift 28s ease-in-out infinite reverse",
      }}/>

      {/* Industrial grid - warm amber tint */}
      <div style={{
        position:"absolute", inset:0,
        backgroundImage:`
          linear-gradient(rgba(245,158,11,.04) 1px, transparent 1px),
          linear-gradient(90deg, rgba(245,158,11,.04) 1px, transparent 1px)
        `,
        backgroundSize:"52px 52px",
        animation:"gridPulse 7s ease-in-out infinite",
      }}/>

      {/* Diagonal stripes - subtle */}
      <div style={{
        position:"absolute", inset:0,
        backgroundImage:`
          repeating-linear-gradient(
            -45deg,
            transparent,
            transparent 100px,
            rgba(245,158,11,.015) 100px,
            rgba(245,158,11,.015) 101px
          )
        `,
      }}/>

      {/* Horizontal scan - ember sweep */}
      <div style={{
        position:"absolute", left:0, right:0, height:"1px",
        background:"linear-gradient(90deg, transparent 0%, rgba(245,158,11,.5) 30%, rgba(234,88,12,.6) 60%, transparent 100%)",
        animation:"scanY 12s linear infinite", boxShadow:"0 0 14px rgba(245,158,11,.4)",
      }}/>

      {/* Ember particles */}
      {STARS.map(s => (
        <div key={s.key} style={{
          position:"absolute",
          left: s.x + "%", top: s.y + "%",
          width: s.size * 1.2 + "px", height: s.size * 1.2 + "px",
          background: s.key % 3 === 0 ? "rgba(251,191,36,.9)" : s.key % 3 === 1 ? "rgba(245,158,11,.8)" : "rgba(234,88,12,.7)",
          borderRadius:"50%",
          boxShadow: `0 0 ${s.size * 2}px ${s.key % 3 === 0 ? "rgba(251,191,36,.6)" : "rgba(234,88,12,.5)"}`,
          animation:`starTwinkle ${s.dur}s ease-in-out ${s.delay}s infinite`,
        }}/>
      ))}

      {/* Corner forge glows */}
      <div style={{ position:"absolute", top:0, left:0, width:320, height:320, background:"radial-gradient(circle at top left, rgba(245,158,11,.1), transparent 70%)" }}/>
      <div style={{ position:"absolute", bottom:0, right:0, width:360, height:360, background:"radial-gradient(circle at bottom right, rgba(234,88,12,.1), transparent 70%)" }}/>
      <div style={{ position:"absolute", top:0, right:0, width:260, height:260, background:"radial-gradient(circle at top right, rgba(220,38,38,.07), transparent 70%)" }}/>

      {/* Vignette */}
      <div style={{
        position:"absolute", inset:0,
        background:"radial-gradient(ellipse at center, transparent 35%, rgba(8,6,4,.75) 100%)",
      }}/>

      {/* Noise grain overlay */}
      <div style={{
        position:"absolute", inset:0, opacity:.035,
        backgroundImage:`url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='1'/%3E%3C/svg%3E")`,
        backgroundRepeat:"repeat", backgroundSize:"128px 128px",
      }}/>
    </div>
  );
}

/* 
   MAIN
 */
export default function SmartWarehouse() {
  const [tab,          setTab]          = useState("warehouse");
  const [activeCart,   setActiveCart]   = useState(0);    // which cart slot user is editing (0,1,2)
  const [carts,        setCarts]        = useState([[],[],[]]);  // 3 independent carts
  const [customProds,  setCustomProds]  = useState([]);          // user-inserted items
  const [showAddForm,  setShowAddForm]  = useState(false);
  const [newItem,      setNewItem]      = useState({ name:"", icon:"BX", row:"", col:"" });
  const [addError,     setAddError]     = useState("");
  const [workers,      setWorkers]      = useState(
    WORKERS_CFG.map(w=>({...w, row:w.startRow, col:w.startCol, busy:false, steps:0, moving:false, face:"right"}))
  );
  const [paths,        setPaths]        = useState([]);
  const [pathInfo,     setPathInfo]     = useState(null);
  const [targets,      setTargets]      = useState([]);
  const [heatmap,      setHeatmap]      = useState(Array.from({length:ROWS},()=>Array(COLS).fill(0)));
  const [showHeat,     setShowHeat]     = useState(false);
  const [orders,       setOrders]       = useState([]);
  const [oCtr,         setOCtr]         = useState(1);
  const [muted,        setMuted]        = useState(false);
  const [log,          setLog]          = useState([]);
  const [stats,        setStats]        = useState({ total:0, dist:0 });
  const [clockMs,      setClockMs]      = useState(() => Date.now());

  /* busyRef: synchronous tracker so multi-order placement works correctly */
  const busyRef    = useRef(new Set());
  const animRef    = useRef({});
  const soundRef   = useRef(null);
  const mutedRef   = useRef(false);
  const workersRef = useRef([]);        // always-fresh mirror of workers state
  useEffect(() => {
    mutedRef.current = muted;
    workersRef.current = workers;
  }, [muted, workers]);

  /* All products = base + custom */
  const allProducts = useMemo(() => [...BASE_PRODUCTS, ...customProds], [customProds]);

  const snd = fn => { if(!mutedRef.current){if(!soundRef.current)soundRef.current=mkSounds();fn(soundRef.current);} };
  const addLog = useCallback((msg) => {
    const time = new Date().toLocaleTimeString("en",{hour12:false});
    setLog(prev => [{time,msg},...prev.slice(0,28)]);
  }, []);

  /*  1s TICK for live timers  */
  useEffect(() => {
    const iv = setInterval(() => {
      setClockMs(Date.now());
    }, 1000);
    return () => clearInterval(iv);
  }, []);

  /*  ANIMATION LOOP  */
  useEffect(() => {
    const iv = setInterval(() => {
      const anim = animRef.current;
      if (!Object.keys(anim).length) return;

      Object.entries(anim).forEach(([wid, s]) => {
        if (s.done) return;

        if (s.idx >= s.path.length) {
          anim[wid].done = true;
          busyRef.current.delete(wid);
          const last = s.path[s.path.length-1];
          setWorkers(prev => prev.map(w =>
            w.id===wid ? {...w, busy:false, moving:false, row:last[0], col:last[1], face:"right"} : w
          ));
          setOrders(prev => prev.map(o => o.id===s.oid ? {...o,status:"done",t1:Date.now()} : o));
          if (soundRef.current && !mutedRef.current) soundRef.current.orderComplete();
          addLog(` ${wid} completed order #${s.oid}`);
          setTimeout(() => { delete animRef.current[wid]; }, 300);
          return;
        }

        const [nr, nc] = s.path[s.idx];
        const prev = s.path[s.idx - 1] || s.path[0];
        const dr = nr - prev[0], dc = nc - prev[1];

        // pick sound at item locations
        if (s.items.some(([ir,ic])=>ir===nr&&ic===nc) && soundRef.current && !mutedRef.current) soundRef.current.itemPicked();

        let face = "right";
        if      (dc > 0) face = "right";
        else if (dc < 0) face = "left";
        else if (dr > 0) face = "down";
        else if (dr < 0) face = "up";

        setWorkers(prev => prev.map(w =>
          w.id===wid ? {...w, row:nr, col:nc, moving:true, face, steps:(w.steps||0)+1} : w
        ));
        setHeatmap(prev => { const n=prev.map(r=>[...r]); n[nr][nc]++; return n; });
        anim[wid].idx++;
      });
    }, ANIM_MS);
    return () => clearInterval(iv);
  }, [addLog]);

  /*  ADD CUSTOM ITEM  */
  const handleAddItem = () => {
    const r = parseInt(newItem.row), c = parseInt(newItem.col);
    setAddError("");
    if (!newItem.name.trim())           { setAddError("Name is required"); return; }
    if (isNaN(r)||r<0||r>=ROWS)         { setAddError(`Row must be 0-${ROWS-1}`); return; }
    if (isNaN(c)||c<0||c>=COLS)         { setAddError(`Col must be 0-${COLS-1}`); return; }
    if (GRID[r][c]===1)                  { setAddError("That cell is a shelf - choose an adjacent aisle cell"); return; }
    const taken = allProducts.find(p=>p.row===r&&p.col===c);
    if (taken)                           { setAddError(`Cell [${r},${c}] already has "${taken.name}"`); return; }

    const id = 1000 + customProds.length + 1;
    const zone = "G";  // custom zone
    const item = { id, name:newItem.name.trim(), icon:newItem.icon||"BX", row:r, col:c, zone, custom:true };
    setCustomProds(prev => [...prev, item]);
    setNewItem({ name:"", icon:"BX", row:"", col:"" });
    setShowAddForm(false);
    addLog(` Custom item "${item.name}" added at [${r},${c}]`);
  };

  /*  DISPATCH A CART  */
  // dispatchCart(cartItems, workerID?)
  // workerID: "W1"|"W2"|"W3" - if omitted, picks first free worker
  const dispatchCart = useCallback((cartItems, workerID) => {
    if (!cartItems || !cartItems.length) return false;

    // Always read fresh worker positions from ref (avoids stale closure)
    const currentWorkers = workersRef.current;

    // Find the specific worker or the first free one
    let avail;
    if (workerID) {
      avail = currentWorkers.find(w => w.id === workerID);
      if (!avail) { addLog(` Worker ${workerID} not found`); return false; }
      if (busyRef.current.has(workerID)) {
        addLog(`[WARN] ${avail.name} is busy - wait for completion`); return false;
      }
    } else {
      avail = currentWorkers.find(w => !busyRef.current.has(w.id));
      if (!avail) { addLog(" All workers busy"); return false; }
    }

    const items = cartItems.map(pid => allProducts.find(p=>p.id===pid)).filter(Boolean);
    if (!items.length) return false;

    const oid = oCtr; setOCtr(c=>c+1);

    const aoT0 = performance.now();
    const result = aostar(GRID, [avail.row, avail.col], items);
    const aoCalcMs = +(performance.now() - aoT0).toFixed(2);
    if (!result.optPath.length) { addLog(" No valid path found"); return false; }

    // Mark busy synchronously before any state update
    busyRef.current.add(avail.id);

    setPaths(prev => [
      ...prev.filter(p => p.wid !== avail.id),
      { cells:result.optPath, type:"opt", wid:avail.id, color:avail.color },
      ...(result.altPath.length ? [{ cells:result.altPath, type:"alt", wid:avail.id, color:avail.color }] : []),
    ]);
    setPathInfo({
      optCost:result.optCost, altCost:result.altCost,
      optSeq:result.seq.map(p=>p.name), altSeq:result.altSeq.map(p=>p.name),
      selSeq:result.selSeq.map(p=>p.name), selCost:result.selCost,
      ordsTried:result.ordsTried, wasReordered:result.wasReordered,
      wname:avail.name, wcolor:avail.color, aoCalcMs, n:items.length, walkStartMs:Date.now()
    });
    setTargets(() => items.map(p=>[p.row,p.col]));

    const order = {
      id:oid, wid:avail.id, wname:avail.name, wcolor:avail.color,
      items:items.map(p=>p.name), icons:items.map(p=>p.icon),
      dist:result.optCost, seq:result.seq.map(p=>p.name),
      selCost:result.selCost, wasReordered:result.wasReordered,
      status:"active", t0:Date.now(), t1:null, aoCalcMs, n:items.length,
    };
    setOrders(prev => [order, ...prev]);
    setWorkers(prev => prev.map(w => w.id===avail.id ? {...w, busy:true, moving:false} : w));
    animRef.current[avail.id] = { path:result.optPath, idx:0, oid, items:items.map(p=>[p.row,p.col]), done:false };
    setStats(prev => ({total:prev.total+1, dist:prev.dist+result.optCost}));
    const saved = result.altCost>0 ? ` | saved ${result.altCost-result.optCost} vs alt` : "";
    addLog(` Order #${oid} -> ${avail.name} | AO* ${result.optCost} steps${saved} | calc ${aoCalcMs}ms`);
    snd(s=>s.orderPlaced()); snd(s=>s.workerStart());
    return true;
  }, [allProducts, oCtr, addLog]);

  /*  DISPATCH ALL FILLED CARTS  */
  const dispatchAll = () => {
    let dispatched = 0;
    const newCarts = carts.map(c => [...c]);
    // Each cart belongs to its own worker (cart[0]->W1, cart[1]->W2, cart[2]->W3)
    for (let i = 0; i < newCarts.length; i++) {
      if (!newCarts[i].length) continue;
      const wid = WORKERS_CFG[i].id;   // W1 / W2 / W3
      if (busyRef.current.has(wid)) {
        addLog(`[WARN] ${WORKERS_CFG[i].name} is busy - skipping`);
        continue;
      }
      const ok = dispatchCart(newCarts[i], wid);
      if (ok) { newCarts[i] = []; dispatched++; }
    }
    if (dispatched > 0) setCarts(newCarts);
    else addLog(" No free workers or all carts empty");
  };

  /*  OVERLAY  */
  const overlay = useMemo(() => {
    const m = {};
    const optSet = new Set(), altSet = new Set();
    paths.forEach(p => p.cells.forEach(([r,c]) => {
      p.type==="opt" ? optSet.add(`${r},${c}`) : altSet.add(`${r},${c}`);
    }));
    optSet.forEach(k=>{ if(!m[k])m[k]={}; m[k].opt=true; if(altSet.has(k))m[k].both=true; });
    altSet.forEach(k=>{ if(!m[k])m[k]={}; m[k].alt=true; });
    targets.forEach(([r,c])=>{ const k=`${r},${c}`; if(!m[k])m[k]={}; m[k].tgt=true; });
    return m;
  }, [paths, targets]);

  const stepLabels = useMemo(() => {
    const labels={};
    const opt=paths.find(p=>p.type==="opt");
    if(!opt) return labels;
    opt.cells.forEach(([r,c],i)=>{ if(i>0&&i%5===0) labels[`${r},${c}`]=i; });
    return labels;
  }, [paths]);

  // Map "row,col" -> pick order number (1-based) for the current optimal sequence
  const pickOrderMap = useMemo(() => {
    if (!pathInfo || !pathInfo.optSeq || !pathInfo.optSeq.length) return {};
    const m = {};
    pathInfo.optSeq.forEach((name, i) => {
      const prod = allProducts.find(p => p.name === name);
      if (prod) m[`${prod.row},${prod.col}`] = i + 1;
    });
    return m;
  }, [pathInfo, allProducts]);

  const maxHeat     = useMemo(()=>Math.max(1,...heatmap.flat()),[heatmap]);
  const chartDist   = [...orders].reverse().slice(-8).map(o=>({name:`#${o.id}`,dist:o.dist}));
  const chartWkr    = WORKERS_CFG.map(wc=>{ const wo=orders.filter(o=>o.wid===wc.id); return {name:wc.name,orders:wo.length,dist:wo.reduce((s,o)=>s+o.dist,0)}; });
  const completedCt = orders.filter(o=>o.status==="done").length;
  const avgEfficiency = useMemo(() => {
    const doneWithSel = orders.filter(o => o.selCost && o.selCost > 0 && o.selCost !== o.dist);
    if (!doneWithSel.length) return null;
    const avg = doneWithSel.reduce((sum, o) => {
      return sum + Math.round(((o.selCost - o.dist) / o.selCost) * 100);
    }, 0) / doneWithSel.length;
    return Math.round(avg);
  }, [orders]);

  const heatColor = (v,max)=>{
    if(!v) return "transparent";
    const n=v/max;
    if(n<.33) return `rgba(0,100,255,${n*2.4})`;
    if(n<.66) return `rgba(255,180,0,${n})`;
    return `rgba(255,40,0,${n})`;
  };

  const TIP = { contentStyle:{background:"#120e08",border:"1px solid rgba(245,158,11,.3)",color:"#fef3c7",fontSize:11,borderRadius:6} };
  const renderWorkerAvatar = (workerId, face, size = 21) => {
    const cfg = WORKERS_CFG.find(w => w.id === workerId);
    if (!cfg) return null;
    const facing = face === "left" ? -1 : 1;
    return (
      <div className="worker-avatar-wrap" style={{ width:size, height:size }}>
        <img
          className="worker-avatar-img"
          src={cfg.avatar}
          alt={`${cfg.name} worker avatar`}
          style={{ transform:`scaleX(${facing})` }}
        />
      </div>
    );
  };

  /* 
     RENDER
   */
  return (
    <div style={{fontFamily:"'Exo 2',sans-serif",background:"#080604",color:"#fef3c7",minHeight:"100vh",overflow:"hidden",position:"relative"}}>
      <style>{CSS}</style>
      <Background/>

      {/*  HEADER  */}
      <header style={{position:"relative",zIndex:10,padding:"10px 20px",borderBottom:"1px solid rgba(245,158,11,.2)",background:"rgba(8,6,4,.88)",backdropFilter:"blur(20px)",display:"grid",gridTemplateColumns:"1fr auto 1fr",alignItems:"center",minHeight:76,gap:12}}>
        <div style={{justifySelf:"start"}}>
          <button onClick={()=>setMuted(m=>!m)} title={muted?"Unmute":"Mute"} style={{padding:"7px 11px",background:"transparent",border:"1px solid #1e293b",color:muted?"#7c5c2e":"#06b6d4",borderRadius:5,cursor:"pointer",fontSize:11,transition:"all .2s"}}>{muted?"MUTE":"SOUND"}</button>
        </div>

        <div style={{justifySelf:"center",display:"flex",alignItems:"center",gap:14}}>
          <div className="header-logo-frame">
            <img src="/rce-symbol-original.jpeg" alt="Ramachandra logo" style={{width:"100%",height:"100%",objectFit:"contain"}} />
          </div>
          <div>
            <div style={{fontFamily:"'Orbitron',sans-serif",fontWeight:800,fontSize:19,letterSpacing:"2px",background:"linear-gradient(90deg,#f59e0b,#ea580c,#fcd34d)",WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent",whiteSpace:"nowrap"}}>SMART WAREHOUSE</div>
            <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:9,color:"#a07840",letterSpacing:"3px",whiteSpace:"nowrap"}}>AO* PICKER OPTIMIZATION SYSTEM</div>
          </div>
        </div>

        <div style={{justifySelf:"end",display:"flex",alignItems:"center",gap:10}}>
          <img src="/rce-symbol-original.jpeg" alt="Ramachandra logo" style={{width:52,height:52,objectFit:"contain",background:"#fff",borderRadius:10,padding:3,border:"1px solid rgba(245,158,11,.42)"}} />
          <div className="dept-animated">Artificial Intelligence and Data Science</div>
        </div>
      </header>

      {/*  TABS  */}
      <nav style={{position:"relative",zIndex:10,display:"flex",borderBottom:"1px solid rgba(245,158,11,.1)",background:"rgba(10,7,4,.85)"}}>
        {[{id:"warehouse",l:"WAREHOUSE"},{id:"orders",l:"ORDERS"},{id:"analytics",l:"ANALYTICS"},{id:"heatmap",l:"HEATMAP"},{id:"complexity",l:"COMPLEXITY"},{id:"about",l:"AO* INFO"}].map(t=>(
          <button key={t.id} className="tab-btn" onClick={()=>setTab(t.id)} style={{padding:"9px 18px",background:"transparent",border:"none",borderBottom:`2px solid ${tab===t.id?"#f59e0b":"transparent"}`,color:tab===t.id?"#f59e0b":"#c4924e",fontFamily:"'Orbitron',sans-serif",fontSize:11,letterSpacing:"1px",fontWeight:tab===t.id?800:400,cursor:"pointer"}}>
            {t.l}
          </button>
        ))}
      </nav>

      {/*  CONTENT  */}
      <div style={{position:"relative",zIndex:5,display:"flex",height:"calc(100vh - 95px)",overflow:"hidden"}}>

        {/*  WAREHOUSE TAB  */}
        {tab==="warehouse" && (
          <>
            {/* Grid area */}
            <div style={{flex:1,overflow:"auto",padding:14,display:"flex",flexDirection:"column",gap:10,minWidth:0}}>
              {/* Inner wrapper forces minimum width so banner+grid scroll together */}

              {/* Legend */}
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:6}}>
                <span style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,fontWeight:700,color:"#f59e0b",letterSpacing:"3px"}}>WAREHOUSE FLOOR - LIVE VIEW</span>
                <div style={{display:"flex",gap:8,flexWrap:"wrap",fontSize:10,color:"#c4924e",alignItems:"center"}}>
                  {[
                    {bg:"#1a1208",bc:"#22c55e",l:" Optimal"},
                    {bg:"#2a1c08",bc:"#eab308",l:" Alternative"},
                    {bg:"linear-gradient(135deg,#0a2010 50%,#2d2500 50%)",bc:"#94a3b8",l:" Shared"},
                    {bg:"#2a1008",bc:"#f97316",l:" Target"},
                    {bg:"rgba(168,85,247,.1)",bc:"#a855f7",l:" Custom item"},
                  ].map(l=>(
                    <div key={l.l} style={{display:"flex",alignItems:"center",gap:4}}>
                      <div style={{width:11,height:11,background:l.bg,border:`1.5px solid ${l.bc}`,borderRadius:2}}/>
                      <span>{l.l}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/*  Main grid zone  */}
              <div style={{display:"flex",flexDirection:"column",gap:10,width:"100%",minWidth:0}}>

              {/*  PATH COMPARISON + TIMING PANEL  */}
              {pathInfo && (() => {
                const now = clockMs;
                const wObj        = workers.find(w => w.name === pathInfo.wname);
                const activeOrder = orders.find(o => o.wid === wObj?.id && o.status === "active");
                const doneOrder   = orders.find(o => o.wid === wObj?.id && o.status === "done" && o.t1);
                const walkMs      = doneOrder ? (doneOrder.t1 - doneOrder.t0) : activeOrder ? (now - activeOrder.t0) : null;
                const walkSec     = walkMs !== null ? (walkMs / 1000).toFixed(1) : null;
                const isLive      = !!activeOrder && !doneOrder;
                const estOptSec   = (pathInfo.optCost * ANIM_MS / 1000).toFixed(1);
                const estAltSec   = pathInfo.altCost > 0 ? (pathInfo.altCost * ANIM_MS / 1000).toFixed(1) : null;
                const stepsSaved  = pathInfo.altCost > 0 ? pathInfo.altCost - pathInfo.optCost : 0;
                const timeSavedS  = pathInfo.altCost > 0 ? (stepsSaved * ANIM_MS / 1000).toFixed(1) : null;
                const selCostBanner = pathInfo.selCost || pathInfo.optCost;
                const efficiencyPct = selCostBanner > 0
                  ? Math.round(((selCostBanner - pathInfo.optCost) / selCostBanner) * 100)
                  : 0;
                const effColor = efficiencyPct >= 30 ? "#22c55e" : efficiencyPct >= 15 ? "#f59e0b" : efficiencyPct > 0 ? "#fb923c" : "#a07840";
                return (
                <div className="fade-in" style={{
                  borderRadius:10,
                  border:`1.5px solid ${pathInfo.wcolor}30`,
                  background:"rgba(12,8,4,.98)",
                  boxShadow:`0 0 24px ${pathInfo.wcolor}12`,
                  width:"100%",
                  minWidth:0,
                }}>

                  {/*  Row 1: timing stats bar  */}
                  <div style={{
                    display:"grid",
                    gridTemplateColumns: "auto minmax(110px,1fr) minmax(110px,1fr) minmax(110px,1fr) minmax(110px,1fr)",
                    borderBottom:`1px solid ${pathInfo.wcolor}18`,
                  }}>
                    {/* worker badge */}
                    <div style={{padding:"10px 18px",borderRight:"1px solid rgba(255,255,255,.05)",display:"flex",alignItems:"center",gap:10}}>
                      <span style={{filter:`drop-shadow(0 0 6px ${pathInfo.wcolor})`}}>
                        {wObj ? renderWorkerAvatar(wObj.id, wObj.face, 24) : null}
                      </span>
                      <div>
                        <div style={{fontSize:8,color:"#7c5c2e",fontFamily:"'Orbitron',sans-serif",letterSpacing:"2px"}}>WORKER</div>
                        <div style={{fontSize:14,color:pathInfo.wcolor,fontFamily:"'Orbitron',sans-serif",fontWeight:800,lineHeight:1.1}}>{pathInfo.wname}</div>
                      </div>
                    </div>
                    {/* AO* calc */}
                    <div style={{padding:"10px 16px",borderRight:"1px solid rgba(255,255,255,.05)",display:"flex",flexDirection:"column",justifyContent:"center"}}>
                      <div style={{fontSize:8,color:"#7c5c2e",fontFamily:"'Orbitron',sans-serif",letterSpacing:"2px",marginBottom:2}}> AO* CALC TIME</div>
                      <div style={{display:"flex",alignItems:"baseline",gap:3}}>
                        <span style={{fontSize:24,fontWeight:800,color:"#06b6d4",fontFamily:"'Orbitron',sans-serif",lineHeight:1}}>{pathInfo.aoCalcMs}</span>
                        <span style={{fontSize:10,color:"#0891b2",fontFamily:"'Orbitron',sans-serif"}}>ms</span>
                      </div>
                      <div style={{fontSize:9,color:"#3d2e1a",marginTop:1}}>algorithm runtime</div>
                    </div>
                    {/* walk timer */}
                    <div style={{
                      padding:"10px 16px",
                      borderRight: "1px solid rgba(255,255,255,.05)",
                      display:"flex",flexDirection:"column",justifyContent:"center",
                      background: isLive ? "rgba(34,197,94,.04)" : doneOrder ? "rgba(168,85,247,.04)" : "transparent",
                    }}>
                      <div style={{fontSize:8,fontFamily:"'Orbitron',sans-serif",letterSpacing:"2px",marginBottom:2,display:"flex",alignItems:"center",gap:5,
                        color: isLive ? "#22c55e" : doneOrder ? "#a855f7" : "#7c5c2e"}}>
                        {isLive
                          ? <><span style={{width:6,height:6,borderRadius:"50%",background:"#22c55e",display:"inline-block",animation:"pulse .9s ease-in-out infinite"}}/> LIVE WALK TIME</>
                          : doneOrder ? " COMPLETED IN" : " WALK TIME"}
                      </div>
                      <div style={{display:"flex",alignItems:"baseline",gap:3}}>
                        <span style={{fontSize:24,fontWeight:800,fontFamily:"'Orbitron',sans-serif",lineHeight:1,
                          color: isLive ? "#22c55e" : doneOrder ? "#a855f7" : "#a07840"}}>{walkSec ?? "-"}</span>
                        {walkSec && <span style={{fontSize:10,fontFamily:"'Orbitron',sans-serif",color:isLive?"#16a34a":"#7c3aed"}}>s</span>}
                      </div>
                      <div style={{fontSize:9,color:"#3d2e1a",marginTop:1}}>{isLive ? "still walking..." : doneOrder ? "path done" : "not started"}</div>
                    </div>
                    {/* time saved */}
                    {/* TIME SAVED card */}
                    <div style={{padding:"10px 16px",display:"flex",flexDirection:"column",justifyContent:"center",
                      borderRight:"1px solid rgba(255,255,255,.05)",
                      background: timeSavedS ? "rgba(168,85,247,.04)" : "transparent"}}>
                      <div style={{fontSize:8,color:timeSavedS?"#a855f7":"#7c5c2e",fontFamily:"'Orbitron',sans-serif",letterSpacing:"2px",marginBottom:2}}> TIME SAVED</div>
                      <div style={{display:"flex",alignItems:"baseline",gap:3}}>
                        <span style={{fontSize:24,fontWeight:800,fontFamily:"'Orbitron',sans-serif",lineHeight:1,
                          color:timeSavedS?"#a855f7":"#44321c"}}>{timeSavedS ?? "-"}</span>
                        {timeSavedS && <span style={{fontSize:10,color:"#7c3aed",fontFamily:"'Orbitron',sans-serif"}}>s</span>}
                      </div>
                      <div style={{fontSize:9,color:"#3d2e1a",marginTop:1}}>{timeSavedS ? `${stepsSaved} fewer steps` : "vs alt route"}</div>
                    </div>

                    {/* EFFICIENCY % card - ring gauge */}
                    <div style={{padding:"8px 14px",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
                      background: efficiencyPct > 0 ? `${effColor}08` : "transparent",
                      position:"relative", overflow:"hidden",
                      boxShadow: efficiencyPct > 0 ? `inset 0 0 20px ${effColor}08` : "none"}}>
                      {efficiencyPct > 0 && (
                        <div style={{position:"absolute",inset:0,
                          background:`radial-gradient(ellipse at center, ${effColor}06, transparent 70%)`,
                          pointerEvents:"none"}}/>
                      )}
                      <div style={{fontSize:7,color:efficiencyPct>0?effColor:"#7c5c2e",fontFamily:"'Orbitron',sans-serif",
                        letterSpacing:"2px",marginBottom:4,position:"relative",whiteSpace:"nowrap"}}>
                         ROUTE EFFICIENCY
                      </div>
                      {/* Ring gauge */}
                      {(() => {
                        const r2 = 26, c2 = 2 * Math.PI * r2;
                        const d2 = (Math.min(efficiencyPct,100)/100)*c2;
                        return (
                        <svg width="66" height="66" style={{overflow:"visible",position:"relative"}}>
                          <circle cx="33" cy="33" r={r2} fill="none" stroke={`${effColor}18`} strokeWidth="4"/>
                          <circle cx="33" cy="33" r={r2} fill="none" stroke={effColor} strokeWidth="4"
                            strokeDasharray={`${d2} ${c2-d2}`} strokeLinecap="round"
                            transform="rotate(-90 33 33)"
                            style={{filter:`drop-shadow(0 0 5px ${effColor})`,transition:"stroke-dasharray 1s ease"}}/>
                          <text x="33" y="30" textAnchor="middle" fill={effColor}
                            style={{fontFamily:"'Orbitron',sans-serif",fontSize:"14px",fontWeight:900}}>
                            {efficiencyPct}
                          </text>
                          <text x="33" y="42" textAnchor="middle" fill={effColor}
                            style={{fontFamily:"'Orbitron',sans-serif",fontSize:"9px",fontWeight:700,opacity:.7}}>%</text>
                        </svg>
                        );
                      })()}
                      <div style={{fontSize:8,color:effColor,marginTop:2,fontFamily:"'Orbitron',sans-serif",
                        fontWeight:700,position:"relative",textAlign:"center"}}>
                        {efficiencyPct >= 30 ? " EXCELLENT" :
                         efficiencyPct >= 15 ? " GOOD GAIN" :
                         efficiencyPct >  0  ? " SLIGHT" :
                                               "ALREADY OPTIMAL"}
                      </div>
                    </div>
                  </div>

                  {/*  Row 2: AO* proof - selection vs optimal  */}
                  {pathInfo.selSeq && pathInfo.selSeq.length > 0 && (() => {
                    const selSeq   = pathInfo.selSeq  || [];
                    const optSeq   = pathInfo.optSeq  || [];
                    const selCost  = pathInfo.selCost || pathInfo.optCost;
                    const optCost  = pathInfo.optCost;
                    const stepsSaved = selCost - optCost;
                    const reordered  = pathInfo.wasReordered && selSeq.length > 1;
                    const ordsTried  = pathInfo.ordsTried || 1;

                    return (
                    <div style={{margin:"0 14px",borderRadius:8,overflow:"hidden",
                      border: reordered ? "2px solid #22c55e" : "1px solid rgba(71,85,105,.25)",
                      background: reordered ? "linear-gradient(135deg,rgba(34,197,94,.06),rgba(6,182,212,.04))" : "rgba(14,10,5,.75)"}}>

                      {/*  Header strip  */}
                      <div style={{display:"flex",alignItems:"center",gap:10,padding:"8px 14px",
                        background: reordered ? "rgba(34,197,94,.12)" : "rgba(8,14,28,.4)",
                        borderBottom: reordered ? "1px solid rgba(34,197,94,.2)" : "1px solid rgba(71,85,105,.15)"}}>
                        <span style={{fontSize:18}}>{reordered ? "" : ""}</span>
                        <div style={{flex:1}}>
                          {reordered ? (
                            <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,fontWeight:800,color:"#22c55e",letterSpacing:"1px"}}>
                              AO* REORDERED YOUR ITEMS - FOUND A SHORTER PATH
                            </div>
                          ) : (
                            <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,fontWeight:800,color:"#c4924e",letterSpacing:"1px"}}>
                              YOUR SELECTION WAS ALREADY THE SHORTEST ORDER
                            </div>
                          )}
                          <div style={{fontSize:9,color:"#7c5c2e",marginTop:1}}>
                            Checked {ordsTried} ordering{ordsTried!==1?"s":""} * {selSeq.length} item{selSeq.length!==1?"s":""}
                          </div>
                        </div>
                        {reordered && (() => {
                          const pct = selCost > 0 ? Math.round(((selCost - optCost) / selCost) * 100) : 0;
                          const ec = pct >= 30 ? "#22c55e" : pct >= 15 ? "#f59e0b" : "#fb923c";
                          return (
                          <div style={{display:"flex",gap:8}}>
                            <div style={{textAlign:"center",padding:"6px 12px",borderRadius:7,
                              background:"rgba(34,197,94,.15)",border:"1px solid rgba(34,197,94,.4)"}}>
                              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:20,fontWeight:800,color:"#22c55e",lineHeight:1}}>{stepsSaved}</div>
                              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:8,color:"#16a34a"}}>STEPS SAVED</div>
                            </div>
                            <div style={{textAlign:"center",padding:"6px 12px",borderRadius:7,
                              background:`${ec}15`,border:`1px solid ${ec}50`,
                              display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
                              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:20,fontWeight:900,lineHeight:1,
                                color:ec,textShadow:`0 0 12px ${ec}60`}}>
                                {pct}<span style={{fontSize:11}}>%</span>
                              </div>
                              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:8,color:ec,marginTop:1}}>EFFICIENCY</div>
                            </div>
                          </div>
                          );
                        })()}
                      </div>

                      {/*  Two-column comparison  */}
                      <div style={{display:"grid",gridTemplateColumns:"1fr auto 1fr",alignItems:"stretch",minHeight:80}}>

                        {/* Selection order (what user picked) */}
                        <div style={{padding:"10px 14px",
                          background: reordered ? "rgba(234,179,8,.04)" : "transparent",
                          opacity: reordered ? 1 : 0.5}}>
                          <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:8}}>
                            <span style={{fontFamily:"'Orbitron',sans-serif",fontSize:8,color: reordered ? "#eab308" : "#a07840",
                              fontWeight:800,letterSpacing:"1.5px"}}>
                              {reordered ? " YOUR SELECTION ORDER" : " YOUR SELECTION ORDER"}
                            </span>
                            <span style={{marginLeft:"auto",padding:"1px 7px",borderRadius:8,
                              fontFamily:"'Orbitron',sans-serif",fontSize:9,fontWeight:800,
                              background: reordered ? "rgba(234,179,8,.15)" : "rgba(71,85,105,.1)",
                              color: reordered ? "#eab308" : "#c4924e",
                              border: `1px solid ${reordered ? "rgba(234,179,8,.3)" : "rgba(71,85,105,.2)"}`}}>
                              {selCost} steps
                            </span>
                          </div>
                          <div style={{display:"flex",flexWrap:"wrap",gap:5,alignItems:"center"}}>
                            {selSeq.map((name, i) => {
                              const prod = allProducts.find(p => p.name === name);
                              const optPos = optSeq.indexOf(name);
                              const outOfOrder = reordered && optPos !== i;
                              return (
                                <span key={i} style={{display:"flex",alignItems:"center",gap:4}}>
                                  <span style={{display:"flex",alignItems:"center",gap:4,
                                    padding:"4px 9px",borderRadius:5,
                                    fontFamily:"'Orbitron',sans-serif",fontSize:10,fontWeight:700,
                                    background: outOfOrder ? "rgba(234,179,8,.1)" : "rgba(71,85,105,.1)",
                                    color: outOfOrder ? "#eab308" : "#c4924e",
                                    border:`1px solid ${outOfOrder ? "rgba(234,179,8,.35)" : "rgba(71,85,105,.2)"}`,
                                    textDecoration: reordered ? "line-through" : "none",
                                    opacity: reordered ? 0.7 : 1,
                                  }}>
                                    <span style={{fontFamily:"'Orbitron',sans-serif",fontSize:8,fontWeight:900,
                                      opacity:0.6}}>#{i+1}</span>
                                    {(prod?.icon || name.slice(0,2).toUpperCase())} {name}
                                  </span>
                                  {i < selSeq.length-1 && (
                                    <span style={{color:"#44321c",fontSize:11}}>{'->'}</span>
                                  )}
                                </span>
                              );
                            })}
                          </div>
                          {reordered && (
                            <div style={{marginTop:6,fontSize:9,color:"#92400e",fontFamily:"'Orbitron',sans-serif"}}>
                              Would take {selCost} steps with this order
                            </div>
                          )}
                        </div>

                        {/* VS divider */}
                        <div style={{display:"flex",alignItems:"center",justifyContent:"center",padding:"0 10px",
                          borderLeft:"1px solid rgba(255,255,255,.04)",borderRight:"1px solid rgba(255,255,255,.04)"}}>
                          {reordered ? (
                            <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
                              <div style={{fontSize:16}}></div>
                              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:8,color:"#22c55e",fontWeight:800}}>AO*</div>
                            </div>
                          ) : (
                            <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,color:"#44321c",fontWeight:700}}></div>
                          )}
                        </div>

                        {/* AO* optimal order */}
                        <div style={{padding:"10px 14px",
                          background: reordered ? "rgba(34,197,94,.05)" : "transparent"}}>
                          <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:8}}>
                            <span style={{fontFamily:"'Orbitron',sans-serif",fontSize:8,fontWeight:800,letterSpacing:"1.5px",
                              color: reordered ? "#22c55e" : "#a07840"}}>
                              {reordered ? " AO* OPTIMAL ORDER" : " OPTIMAL ORDER CONFIRMED"}
                            </span>
                            <span style={{marginLeft:"auto",padding:"1px 7px",borderRadius:8,
                              fontFamily:"'Orbitron',sans-serif",fontSize:9,fontWeight:800,
                              background: reordered ? "rgba(34,197,94,.2)" : "rgba(71,85,105,.1)",
                              color: reordered ? "#22c55e" : "#c4924e",
                              border:`1px solid ${reordered ? "rgba(34,197,94,.5)" : "rgba(71,85,105,.2)"}`}}>
                              {optCost} steps
                            </span>
                          </div>
                          <div style={{display:"flex",flexWrap:"wrap",gap:5,alignItems:"center"}}>
                            {optSeq.map((name, i) => {
                              const prod = allProducts.find(p => p.name === name);
                              const selPos = selSeq.indexOf(name);
                              const moved = reordered && selPos !== i;
                              return (
                                <span key={i} style={{display:"flex",alignItems:"center",gap:4}}>
                                  <span style={{display:"flex",alignItems:"center",gap:4,
                                    padding:"4px 9px",borderRadius:5,
                                    fontFamily:"'Orbitron',sans-serif",fontSize:10,fontWeight:700,
                                    background: moved ? "rgba(34,197,94,.15)" : "rgba(71,85,105,.1)",
                                    color: moved ? "#4ade80" : "#c4924e",
                                    border:`1px solid ${moved ? "rgba(34,197,94,.4)" : "rgba(71,85,105,.2)"}`,
                                    boxShadow: moved ? "0 0 8px rgba(34,197,94,.2)" : "none",
                                  }}>
                                    <span style={{
                                      width:16,height:16,borderRadius:"50%",flexShrink:0,
                                      background: reordered ? "#22c55e" : "#7c5c2e",
                                      color:"#000",fontSize:8,display:"flex",alignItems:"center",
                                      justifyContent:"center",fontWeight:900,
                                    }}>{i+1}</span>
                                    {(prod?.icon || name.slice(0,2).toUpperCase())} {name}
                                  </span>
                                  {i < optSeq.length-1 && (
                                    <span style={{color: reordered?"#22c55e":"#44321c",fontSize:11}}>{'->'}</span>
                                  )}
                                </span>
                              );
                            })}
                          </div>
                          {reordered && (
                            <div style={{marginTop:6,fontSize:9,color:"#16a34a",fontFamily:"'Orbitron',sans-serif",fontWeight:700}}>
                               Worker follows THIS route - {stepsSaved} steps shorter!
                            </div>
                          )}
                          {!reordered && selSeq.length > 1 && (
                            <div style={{marginTop:6,fontSize:9,color:"#7c5c2e",fontFamily:"'Orbitron',sans-serif"}}>
                              AO* confirmed: all {ordsTried} orderings checked, yours was shortest
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    );
                  })()}

                  {/*  Row 3: path cards - always 2 equal columns  */}
                  <div style={{padding:"12px 14px 14px"}}>
                    <div style={{fontSize:8,color:"#7c5c2e",fontFamily:"'Orbitron',sans-serif",letterSpacing:"2px",marginBottom:10}}>AO* PATH COMPARISON - STEP COUNTS</div>
                    <div style={{
                      display:"grid",
                      gridTemplateColumns: timeSavedS ? "minmax(220px,1fr) 36px minmax(220px,1fr) 80px" : "minmax(220px,1fr) 36px minmax(220px,1fr)",
                      gap:0,
                      alignItems:"stretch",
                      minWidth: timeSavedS ? 596 : 512,
                    }}>

                      {/*  GREEN: Optimal  */}
                      <div style={{
                        padding:"14px 16px",
                        borderRadius:8,
                        background:"linear-gradient(135deg, rgba(34,197,94,.1) 0%, rgba(34,197,94,.04) 100%)",
                        border:"2px solid #22c55e",
                        boxShadow:"0 0 20px rgba(34,197,94,.1)",
                      }}>
                        {/* header */}
                        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
                          <div style={{display:"flex",alignItems:"center",gap:6}}>
                            <div style={{width:10,height:10,borderRadius:3,background:"#22c55e",boxShadow:"0 0 8px #22c55e"}}/>
                            <span style={{fontFamily:"'Orbitron',sans-serif",fontSize:9,color:"#22c55e",fontWeight:800,letterSpacing:"1px"}}>OPTIMAL PATH</span>
                          </div>
                          <span style={{padding:"2px 8px",background:"#22c55e",color:"#000",fontFamily:"'Orbitron',sans-serif",fontSize:8,fontWeight:800,borderRadius:10}}>SHORTEST </span>
                        </div>
                        {/* big number */}
                        <div style={{display:"flex",alignItems:"flex-end",gap:6,marginBottom:6}}>
                          <span style={{fontFamily:"'Orbitron',sans-serif",fontSize:44,fontWeight:800,color:"#22c55e",lineHeight:1}}>{pathInfo.optCost}</span>
                          <div style={{paddingBottom:6}}>
                            <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,color:"#86efac",lineHeight:1.2}}>steps</div>
                            <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,color:"#4ade80",lineHeight:1.2}}>~ {estOptSec}s</div>
                          </div>
                        </div>
                        {/* sequence */}
                        {pathInfo.optSeq.length > 1 && (
                          <div style={{marginTop:6,padding:"6px 8px",borderRadius:5,background:"rgba(34,197,94,.06)",border:"1px solid rgba(34,197,94,.15)"}}>
                            <div style={{fontSize:8,color:"#15803d",fontFamily:"'Orbitron',sans-serif",letterSpacing:"1px",marginBottom:4}}>PICK SEQUENCE</div>
                            <div style={{fontSize:10,color:"#86efac",lineHeight:1.7,wordBreak:"break-word"}}>
                              {pathInfo.optSeq.map((name, i) => (
                                <span key={i}>
                                  <span style={{color:"#4ade80"}}>{name}</span>
                                  {i < pathInfo.optSeq.length-1 && <span style={{color:"#166534",margin:"0 4px"}}>{'->'}</span>}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/*  VS divider  */}
                      <div style={{display:"flex",alignItems:"center",justifyContent:"center"}}>
                        <span style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,color:"#44321c",fontWeight:800}}>VS</span>
                      </div>

                      {/*  YELLOW: Alternative  */}
                      {pathInfo.altCost > 0 ? (
                        <div style={{
                          padding:"14px 16px",
                          borderRadius:8,
                          background:"linear-gradient(135deg, rgba(234,179,8,.08) 0%, rgba(234,179,8,.03) 100%)",
                          border:"2px solid #eab308",
                          boxShadow:"0 0 20px rgba(234,179,8,.08)",
                        }}>
                          {/* header */}
                          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
                            <div style={{display:"flex",alignItems:"center",gap:6}}>
                              <div style={{width:10,height:10,borderRadius:3,background:"#eab308",boxShadow:"0 0 8px #eab30860"}}/>
                              <span style={{fontFamily:"'Orbitron',sans-serif",fontSize:9,color:"#eab308",fontWeight:800,letterSpacing:"1px"}}>ALTERNATIVE PATH</span>
                            </div>
                            <span style={{padding:"2px 8px",background:"rgba(234,179,8,.15)",color:"#eab308",fontFamily:"'Orbitron',sans-serif",fontSize:8,fontWeight:800,borderRadius:10,border:"1px solid #eab30840"}}>LONGER </span>
                          </div>
                          {/* big number */}
                          <div style={{display:"flex",alignItems:"flex-end",gap:6,marginBottom:6}}>
                            <span style={{fontFamily:"'Orbitron',sans-serif",fontSize:44,fontWeight:800,color:"#eab308",lineHeight:1}}>{pathInfo.altCost}</span>
                            <div style={{paddingBottom:6}}>
                              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,color:"#fde68a",lineHeight:1.2}}>steps</div>
                              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,color:"#ca8a04",lineHeight:1.2}}>~ {estAltSec}s</div>
                            </div>
                          </div>
                          {/* sequence */}
                          {pathInfo.altSeq.length > 1 && (
                            <div style={{marginTop:6,padding:"6px 8px",borderRadius:5,background:"rgba(234,179,8,.05)",border:"1px solid rgba(234,179,8,.12)"}}>
                              <div style={{fontSize:8,color:"#92400e",fontFamily:"'Orbitron',sans-serif",letterSpacing:"1px",marginBottom:4}}>PICK SEQUENCE</div>
                              <div style={{fontSize:10,color:"#fde68a",lineHeight:1.7,wordBreak:"break-word"}}>
                                {pathInfo.altSeq.map((name, i) => (
                                  <span key={i}>
                                    <span style={{color:"#fcd34d"}}>{name}</span>
                                    {i < pathInfo.altSeq.length-1 && <span style={{color:"#78350f",margin:"0 4px"}}>{'->'}</span>}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div style={{padding:"14px 16px",borderRadius:8,background:"rgba(30,41,59,.3)",border:"1px solid #1e293b",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:6}}>
                          <span style={{fontSize:22}}></span>
                          <span style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,color:"#7c5c2e",textAlign:"center",lineHeight:1.5}}>Single item -<br/>only one ordering<br/>possible</span>
                        </div>
                      )}

                      {/*  Savings badge  */}
                      {timeSavedS && (
                        <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"0 8px",gap:4}}>
                          <div style={{width:"100%",padding:"10px 0",borderRadius:8,background:"rgba(168,85,247,.1)",border:"1px solid rgba(168,85,247,.3)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:2,height:"100%"}}>
                            <div style={{fontSize:8,color:"#a855f7",fontFamily:"'Orbitron',sans-serif",fontWeight:800,letterSpacing:"1px",textAlign:"center"}}>SAVED</div>
                            <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:22,fontWeight:800,color:"#a855f7",lineHeight:1}}>{stepsSaved}</div>
                            <div style={{fontSize:9,color:"#7c3aed",textAlign:"center"}}>steps</div>
                            <div style={{width:24,height:1,background:"rgba(168,85,247,.3)",margin:"2px 0"}}/>
                            <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:14,fontWeight:800,color:"#c084fc",lineHeight:1}}>{timeSavedS}s</div>
                            <div style={{fontSize:9,color:"#7c3aed",textAlign:"center"}}>faster</div>
                          </div>
                        </div>
                      )}

                    </div>
                  </div>
                </div>
                );
              })()}

              {/* GRID */}
              <div style={{position:"relative",width:"100%",border:"1px solid rgba(245,158,11,.1)",borderRadius:3,boxShadow:"0 0 40px rgba(6,182,212,.06)"}}>
                <div style={{display:"grid",width:"100%",gridTemplateColumns:`repeat(${COLS}, minmax(0, 1fr))`}}>
                  {Array.from({length:ROWS},(_,r)=>Array.from({length:COLS},(_,c)=>{
                    const k=`${r},${c}`;
                    const prod=allProducts.find(p=>p.row===r&&p.col===c);
                    const isCustom=prod?.custom;
                    const ov=overlay[k]||{};
                    const isShelf=GRID[r][c]===1;
                    const stepNum=stepLabels[k];

                    let bg="#0a0805";
                    if(isShelf) bg="#13100a";
                    if(ov.both) bg="linear-gradient(135deg,#0f2d1a 50%,#2d2500 50%)";
                    else if(ov.opt) bg="#1a1208";
                    else if(ov.alt) bg="#2a1c08";
                    if(ov.tgt) bg="#2a1008";
                    if(isCustom&&!ov.opt&&!ov.alt&&!ov.tgt) bg="rgba(168,85,247,.08)";

                    let bc="rgba(245,158,11,.05)";
                    if(ov.tgt) bc="#f97316";
                    else if(ov.both) bc="#7c9d7c";
                    else if(ov.opt) bc="#22c55e";
                    else if(ov.alt) bc="#eab308";
                    else if(isShelf) bc="#3d2e1a";
                    else if(isCustom) bc="rgba(168,85,247,.5)";

                    const cls=ov.tgt?"":ov.both?"both-cell":ov.opt?"opt-cell":ov.alt?"alt-cell":"";

                    return (
                      <div key={k} className={cls} style={{aspectRatio:"1 / 1",background:bg,border:`1px solid ${bc}`,display:"flex",alignItems:"center",justifyContent:"center",position:"relative",fontSize:16,minWidth:0}}>
                        {showHeat&&heatmap[r][c]>0&&<div style={{position:"absolute",inset:0,background:heatColor(heatmap[r][c],maxHeat),pointerEvents:"none"}}/>}
                        {isShelf&&!prod&&<div style={{color:"#3d2e1a",fontSize:7,letterSpacing:1.2}}>--</div>}
                        {prod&&<span className={ov.tgt?"target-pulse":""} style={{filter:`drop-shadow(0 0 6px ${ov.tgt?"#f97316":isCustom?"#a855f7":"#c4924e"})`}} title={prod.name}>{prod.icon || prod.name.slice(0,2).toUpperCase()}</span>}
                        {/*  Pick-order badge: large, glowing, impossible to miss  */}
                        {prod && pickOrderMap[k] && (
                          <div style={{
                            position:"absolute", top:-4, right:-4, zIndex:15,
                            width:17, height:17, borderRadius:"50%",
                            background: ov.opt ? "#22c55e" : "rgba(100,116,139,.9)",
                            border: `2px solid ${ov.opt ? "#fff" : "#c4924e"}`,
                            display:"flex", alignItems:"center", justifyContent:"center",
                            fontSize:9, color:"#000", fontFamily:"'Orbitron',sans-serif", fontWeight:900,
                            boxShadow: ov.opt ? "0 0 10px #22c55e, 0 0 3px #fff" : "0 0 4px rgba(0,0,0,.5)",
                            lineHeight:1,
                          }}>
                            {pickOrderMap[k]}
                          </div>
                        )}
                        {stepNum&&!prod&&<span style={{position:"absolute",bottom:1,right:1,fontSize:7,color:"#4ade80",fontFamily:"'Orbitron',sans-serif",fontWeight:700,background:"rgba(8,5,2,.85)",padding:"0 2px",borderRadius:1,lineHeight:1.3,zIndex:5}}>{stepNum}</span>}
                        {r===0&&c%5===0&&<span style={{position:"absolute",bottom:0,left:2,fontSize:5,color:"#44321c",fontFamily:"'Orbitron',sans-serif"}}>{c}</span>}
                        {c===0&&r%2===0&&<span style={{position:"absolute",top:1,left:1,fontSize:5,color:"#44321c",fontFamily:"'Orbitron',sans-serif"}}>{r}</span>}
                      </div>
                    );
                  }))}
                </div>

                {/* Workers */}
                {workers.map(w=>(
                  <div key={w.id} className={`worker-char ${w.moving?"worker-moving":"worker-idle"}`}
                    style={{left:`${((w.col + 0.5) / COLS) * 100}%`,top:`${((w.row + 0.5) / ROWS) * 100}%`,transform:"translate(-50%, -50%)","--wcolor":w.color}}>
                    <div style={{lineHeight:1}}>{renderWorkerAvatar(w.id, w.face, 21)}</div>
                    <div style={{position:"absolute",top:23,left:"50%",transform:"translateX(-50%)",fontSize:7,color:w.color,fontFamily:"'Orbitron',sans-serif",fontWeight:800,whiteSpace:"nowrap",letterSpacing:.5,
                      background:"rgba(10,7,4,.85)",padding:"0 3px",borderRadius:2}}>
                      {w.name}{w.busy?" ":""}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            </div>{/* end main grid zone */}

            {/*  RIGHT PANEL  */}
            <div style={{width:320,borderLeft:"1px solid rgba(245,158,11,.12)",display:"flex",flexDirection:"column",overflow:"hidden",background:"rgba(10,7,4,.85)"}}>

              {/*  3-CART ORDER PANEL  */}
              <div style={{flex:"0 0 auto",maxHeight:"72%",overflowY:"auto",borderBottom:"1px solid rgba(6,182,212,.08)"}}>

                {/* Cart tabs: one per worker */}
                <div style={{display:"flex",borderBottom:"1px solid rgba(6,182,212,.08)",background:"rgba(10,6,2,.92)"}}>
                  {WORKERS_CFG.map((wc,i)=>{
                    const isBusy = workers.find(w=>w.id===wc.id)?.busy;
                    const cartLen = carts[i].length;
                    const isActive = activeCart===i;
                    return (
                      <button key={wc.id} onClick={()=>setActiveCart(i)}
                        style={{flex:1,padding:"8px 4px",background:"transparent",border:"none",
                          borderBottom:`2px solid ${isActive?wc.color:"transparent"}`,
                          cursor:"pointer",transition:"all .2s"}}>
                        <div style={{fontSize:14,display:"flex",justifyContent:"center"}}>{renderWorkerAvatar(wc.id, workers.find(w=>w.id===wc.id)?.face, 16)}</div>
                        <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:8,fontWeight:800,
                          color:isActive?wc.color:"#a07840",letterSpacing:"1px"}}>{wc.name}</div>
                        <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:8,
                          color: isBusy?"#22c55e": cartLen>0?wc.color:"#44321c"}}>
                          {isBusy ? "busy" : cartLen>0 ? `${cartLen} item${cartLen>1?"s":""}` : "idle"}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Active cart product picker */}
                {(() => {
                  const wc   = WORKERS_CFG[activeCart];
                  const cart = carts[activeCart];
                  const isBusy = workers.find(w=>w.id===wc.id)?.busy;
                  const toggleItem = (pid) => {
                    setCarts(prev => {
                      const next = prev.map(c=>[...c]);
                      if (next[activeCart].includes(pid)) next[activeCart] = next[activeCart].filter(x=>x!==pid);
                      else next[activeCart] = [...next[activeCart], pid];
                      return next;
                    });
                  };
                  return (
                  <div style={{padding:"10px 12px"}}>
                    {/* Worker badge */}
                    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10,
                      padding:"6px 10px",borderRadius:6,
                      background:`${wc.color}0a`,border:`1px solid ${wc.color}25`}}>
                      <span>{renderWorkerAvatar(wc.id, workers.find(w=>w.id===wc.id)?.face, 18)}</span>
                      <div style={{flex:1}}>
                        <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:9,fontWeight:800,color:wc.color,letterSpacing:"1px"}}>{wc.name.toUpperCase()}</div>
                        <div style={{fontSize:8,color:isBusy?"#22c55e":"#7c5c2e",fontFamily:"'Orbitron',sans-serif"}}>
                          {isBusy ? " Currently walking - cart queued for next order" : cart.length>0 ? `${cart.length} item${cart.length>1?"s":""} in cart - ready to dispatch` : "Idle - select items below"}
                        </div>
                      </div>
                      {cart.length>0&&<button onClick={()=>setCarts(prev=>{const n=prev.map(c=>[...c]);n[activeCart]=[];return n;})}
                        style={{fontSize:9,color:"#a07840",background:"transparent",border:"1px solid #1e293b",borderRadius:4,padding:"2px 6px",cursor:"pointer",fontFamily:"'Orbitron',sans-serif"}}> clear</button>}
                    </div>

                    {/* Cart contents preview */}
                    {cart.length>0&&(
                      <div style={{marginBottom:8,padding:"5px 8px",borderRadius:5,
                        background:`${wc.color}08`,border:`1px solid ${wc.color}20`,
                        display:"flex",flexWrap:"wrap",gap:4,alignItems:"center"}}>
                        <span style={{fontSize:8,color:wc.color,fontFamily:"'Orbitron',sans-serif",fontWeight:700,letterSpacing:"1px"}}>CART:</span>
                        {cart.map((pid,idx)=>{
                          const p=allProducts.find(x=>x.id===pid);
                          return p ? (
                            <span key={pid} style={{display:"flex",alignItems:"center",gap:2,
                              padding:"2px 6px",borderRadius:4,fontSize:10,
                              background:`${wc.color}15`,color:wc.color,
                              border:`1px solid ${wc.color}30`,fontFamily:"'Orbitron',sans-serif",fontWeight:700}}>
                              <span style={{fontSize:8,opacity:.7}}>#{idx+1}</span> {(p.icon || p.name.slice(0,2).toUpperCase())} {p.name}
                              <span onClick={()=>toggleItem(pid)} style={{cursor:"pointer",fontSize:9,opacity:.6,marginLeft:2}}></span>
                            </span>
                          ) : null;
                        })}
                      </div>
                    )}

                    {/* Zone product grid */}
                    <div style={{maxHeight:200,overflowY:"auto"}}>
                      {["A","B","C","D","E","F"].map(zone=>(
                        <div key={zone} style={{marginBottom:6}}>
                          <div style={{fontSize:7,color:"#3d2e1a",letterSpacing:"2px",fontFamily:"'Orbitron',sans-serif",marginBottom:3}}>ZONE {zone}</div>
                          <div style={{display:"flex",flexWrap:"wrap",gap:3}}>
                            {allProducts.filter(p=>p.zone===zone).map(p=>{
                              const inCart=cart.includes(p.id);
                              return (
                                <button key={p.id} className="prod-btn" onClick={()=>toggleItem(p.id)}
                                  style={{padding:"3px 7px",borderRadius:3,cursor:"pointer",fontSize:11,
                                    background:inCart?`${wc.color}20`:"rgba(14,10,5,.85)",
                                    border:`1px solid ${inCart?wc.color:"#44321c"}`,
                                    color:inCart?wc.color:"#c49a5c",
                                    fontWeight:inCart?700:400}}>
                                  {(p.icon || p.name.slice(0,2).toUpperCase())} {p.name}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                      {customProds.length>0&&(
                        <div style={{marginBottom:6}}>
                          <div style={{fontSize:7,color:"#a855f7",letterSpacing:"2px",fontFamily:"'Orbitron',sans-serif",marginBottom:3}}>ZONE G - CUSTOM </div>
                          <div style={{display:"flex",flexWrap:"wrap",gap:3}}>
                            {customProds.map(p=>{
                              const inCart=cart.includes(p.id);
                              return (
                                <button key={p.id} className="prod-btn" onClick={()=>toggleItem(p.id)}
                                  style={{padding:"3px 7px",borderRadius:3,cursor:"pointer",fontSize:11,
                                    background:inCart?"rgba(168,85,247,.2)":"rgba(14,10,5,.85)",
                                    border:`1px solid ${inCart?"#a855f7":"rgba(168,85,247,.3)"}`,
                                    color:inCart?"#d8b4fe":"#94a3b8"}}>
                                  {(p.icon || p.name.slice(0,2).toUpperCase())} {p.name}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/*  ADD CUSTOM ITEM FORM  */}
                    <div style={{marginTop:8,marginBottom:8,border:"1px solid rgba(168,85,247,.2)",borderRadius:6,overflow:"hidden"}}>
                      <button onClick={()=>{ setShowAddForm(f=>!f); setAddError(""); }}
                        style={{width:"100%",padding:"6px 10px",background:"rgba(168,85,247,.08)",border:"none",cursor:"pointer",display:"flex",alignItems:"center",gap:8,color:"#a855f7",fontFamily:"'Orbitron',sans-serif",fontSize:9,fontWeight:700,letterSpacing:"1px"}}>
                        <span style={{fontSize:13,lineHeight:1}}></span>
                        {showAddForm ? "CANCEL" : "ADD CUSTOM ITEM TO WAREHOUSE"}
                        <span style={{marginLeft:"auto",fontSize:13,transform:showAddForm?"rotate(45deg)":"none",transition:"transform .2s"}}>+</span>
                      </button>
                      {showAddForm && (
                        <div className="slide-in" style={{padding:"10px 10px 12px",background:"rgba(10,6,2,.92)",display:"flex",flexDirection:"column",gap:7}}>
                          <div style={{fontSize:9,color:"#a07840",fontFamily:"'Orbitron',sans-serif",letterSpacing:"1px",marginBottom:2}}>
                            Grid is {ROWS}x{COLS}. Avoid shelf rows ({SHELF_ROWS.join(", ")}) cols 2-17.
                          </div>
                          <div style={{display:"flex",gap:6}}>
                            <div style={{flex:1}}>
                              <div style={{fontSize:8,color:"#7c5c2e",letterSpacing:"1px",fontFamily:"'Orbitron',sans-serif",marginBottom:3}}>ITEM NAME</div>
                              <input value={newItem.name} onChange={e=>setNewItem(v=>({...v,name:e.target.value}))}
                                placeholder="e.g. Widget"
                                style={{width:"100%",padding:"5px 8px",background:"rgba(6,182,212,.05)",border:"1px solid rgba(6,182,212,.2)",borderRadius:4,color:"#fef3c7",fontSize:11,fontFamily:"'Orbitron',sans-serif",outline:"none"}}/>
                            </div>
                            <div style={{width:62}}>
                              <div style={{fontSize:8,color:"#7c5c2e",letterSpacing:"1px",fontFamily:"'Orbitron',sans-serif",marginBottom:3}}>CODE</div>
                              <input value={newItem.icon} onChange={e=>setNewItem(v=>({...v,icon:e.target.value}))}
                                placeholder="BX"
                                style={{width:"100%",padding:"5px 8px",background:"rgba(6,182,212,.05)",border:"1px solid rgba(6,182,212,.2)",borderRadius:4,color:"#fef3c7",fontSize:15,textAlign:"center",outline:"none"}}/>
                            </div>
                          </div>
                          <div style={{display:"flex",gap:6}}>
                            <div style={{flex:1}}>
                              <div style={{fontSize:8,color:"#7c5c2e",letterSpacing:"1px",fontFamily:"'Orbitron',sans-serif",marginBottom:3}}>ROW (0-{ROWS-1})</div>
                              <input value={newItem.row} onChange={e=>setNewItem(v=>({...v,row:e.target.value}))}
                                placeholder="e.g. 3" type="number" min="0" max={ROWS-1}
                                style={{width:"100%",padding:"5px 8px",background:"rgba(6,182,212,.05)",border:"1px solid rgba(6,182,212,.2)",borderRadius:4,color:"#fef3c7",fontSize:11,fontFamily:"'Orbitron',sans-serif",outline:"none"}}/>
                            </div>
                            <div style={{flex:1}}>
                              <div style={{fontSize:8,color:"#7c5c2e",letterSpacing:"1px",fontFamily:"'Orbitron',sans-serif",marginBottom:3}}>COL (0-{COLS-1})</div>
                              <input value={newItem.col} onChange={e=>setNewItem(v=>({...v,col:e.target.value}))}
                                placeholder="e.g. 5" type="number" min="0" max={COLS-1}
                                style={{width:"100%",padding:"5px 8px",background:"rgba(6,182,212,.05)",border:"1px solid rgba(6,182,212,.2)",borderRadius:4,color:"#fef3c7",fontSize:11,fontFamily:"'Orbitron',sans-serif",outline:"none"}}/>
                            </div>
                          </div>
                          {addError&&<div style={{fontSize:10,color:"#f87171",background:"rgba(239,68,68,.1)",border:"1px solid rgba(239,68,68,.2)",borderRadius:4,padding:"4px 8px"}}>{addError}</div>}
                          <button onClick={handleAddItem}
                            style={{padding:"7px 0",background:"linear-gradient(90deg,rgba(168,85,247,.7),rgba(168,85,247,.9))",border:"none",borderRadius:4,color:"#fff",fontFamily:"'Orbitron',sans-serif",fontSize:10,fontWeight:800,letterSpacing:"1px",cursor:"pointer"}}>
                             PLACE ITEM ON GRID
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Dispatch buttons */}
                    <div style={{display:"flex",gap:6,marginTop:4}}>
                      <button onClick={()=>{
                          const ok = dispatchCart(cart, wc.id);
                          if(ok) setCarts(prev=>{const n=prev.map(c=>[...c]);n[activeCart]=[];return n;});
                          else addLog(" "+wc.name+" is busy or cart empty");
                        }}
                        disabled={!cart.length||isBusy}
                        style={{flex:2,padding:"9px 0",
                          background:cart.length&&!isBusy?`linear-gradient(90deg,${wc.color}cc,${wc.color})`:"#1a1208",
                          border:"none",borderRadius:5,
                          color:cart.length&&!isBusy?"#fff":"#44321c",
                          fontFamily:"'Orbitron',sans-serif",fontSize:10,letterSpacing:"2px",fontWeight:800,
                          cursor:cart.length&&!isBusy?"pointer":"not-allowed",
                          boxShadow:cart.length&&!isBusy?`0 0 20px ${wc.color}40`:"none",
                          transition:"all .2s"}}>
                         DISPATCH TO {wc.name.toUpperCase()}
                      </button>
                      {carts.some(c=>c.length>0)&&(
                        <button onClick={dispatchAll}
                          style={{flex:1,padding:"9px 0",
                            background:"linear-gradient(90deg,rgba(34,197,94,.8),rgba(34,197,94,1))",
                            border:"none",borderRadius:5,color:"#000",
                            fontFamily:"'Orbitron',sans-serif",fontSize:9,letterSpacing:"1px",fontWeight:800,cursor:"pointer",
                            boxShadow:"0 0 16px rgba(34,197,94,.3)"}}>
                           DISPATCH ALL
                        </button>
                      )}
                    </div>
                  </div>
                  );
                })()}

                {/* Worker status cards */}
                <div style={{padding:"0 12px 10px",display:"flex",flexDirection:"column",gap:4,borderTop:"1px solid rgba(6,182,212,.06)"}}>
                  <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:7,color:"#7c5c2e",letterSpacing:"2px",padding:"6px 0 4px"}}>WORKER STATUS</div>
                  {workers.map(w=>{
                    const wOrder = orders.find(o=>o.wid===w.id && o.status==="active");
                    const dOrder = orders.find(o=>o.wid===w.id && o.status==="done" && o.t1);
                    const elapsedS = wOrder ? ((clockMs - wOrder.t0)/1000).toFixed(1) : null;
                    const doneS   = dOrder  ? ((dOrder.t1-dOrder.t0)/1000).toFixed(1) : null;
                    const wCfg    = WORKERS_CFG.find(c=>c.id===w.id);
                    return (
                    <div key={w.id} style={{display:"flex",alignItems:"center",gap:7,padding:"5px 8px",
                      background:"rgba(14,10,5,.92)",borderRadius:5,
                      border:`1px solid ${w.busy?wCfg.color+"50":"#1a1208"}`,transition:"border .3s"}}>
                      <span>{renderWorkerAvatar(w.id, w.face, 18)}</span>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:10,color:wCfg.color,fontFamily:"'Orbitron',sans-serif",fontWeight:800}}>{w.name}</div>
                        <div style={{fontSize:8,color:"#7c5c2e",display:"flex",gap:5,marginTop:1,flexWrap:"wrap"}}>
                          <span style={{color:w.busy?"#22c55e":"#44321c"}}>{w.busy?(w.moving?" WALKING":" ACTIVE"):" IDLE"}</span>
                          <span>{w.steps||0} steps</span>
                          {elapsedS&&<span style={{color:"#22c55e",fontWeight:700}}>{elapsedS}s</span>}
                          {!w.busy&&doneS&&<span style={{color:"#a855f7"}}>last:{doneS}s</span>}
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>

              {/* Activity log */}
              <div style={{flex:1,overflow:"hidden",display:"flex",flexDirection:"column",padding:"10px 14px"}}>
                <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:8,color:"#f59e0b",letterSpacing:"2px",marginBottom:7}}>ACTIVITY LOG</div>
                <div style={{flex:1,overflowY:"auto",display:"flex",flexDirection:"column",gap:3}}>
                  {log.length===0&&<div style={{color:"#44321c",fontSize:11,marginTop:14,textAlign:"center"}}>No activity yet.</div>}
                  {log.map((l,i)=>(
                    <div key={i} className="fade-in" style={{fontSize:10,color:"#c4924e",padding:"3px 7px",background:"rgba(20,14,6,.85)",borderRadius:3,borderLeft:"2px solid rgba(245,158,11,.3)"}}>
                      <span style={{color:"#44321c",fontFamily:"'Orbitron',sans-serif"}}>{l.time}</span>{" "}{l.msg}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {/*  ORDERS TAB  */}
        {tab==="orders" && (
          <div style={{flex:1,overflow:"auto",padding:20}}>
            <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:12,fontWeight:800,color:"#f59e0b",letterSpacing:"3px",marginBottom:20}}>ORDER HISTORY - AO* ROUTE ANALYSIS</div>
            {orders.length===0 ? (
              <div style={{textAlign:"center",padding:"60px 40px",fontFamily:"'Orbitron',sans-serif",color:"#44321c",border:"1px solid #0f1621",borderRadius:8,letterSpacing:"2px"}}>No orders placed yet.</div>
            ) : (
              <div style={{display:"flex",flexDirection:"column",gap:12}}>
                {orders.map(o=>(
                  <div key={o.id} className="fade-in" style={{padding:16,background:"rgba(14,10,5,.88)",border:`1px solid ${o.status==="done"?"rgba(34,197,94,.25)":"rgba(245,158,11,.2)"}`,borderRadius:8,position:"relative",overflow:"hidden"}}>
                    <div style={{position:"absolute",left:0,top:0,bottom:0,width:"3px",background:o.wcolor}}/>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:12,paddingLeft:8}}>
                      <div>
                        <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:18,fontWeight:800,color:o.status==="done"?"#22c55e":"#06b6d4"}}>ORDER #{o.id}</div>
                        <div style={{fontSize:12,color:"#a07840",marginTop:2}}>{'->'}<span style={{color:o.wcolor,fontWeight:700}}>{o.wname}</span></div>
                      </div>
                      <div style={{padding:"3px 12px",borderRadius:12,fontSize:10,fontFamily:"'Orbitron',sans-serif",fontWeight:700,background:o.status==="done"?"rgba(34,197,94,.1)":"rgba(6,182,212,.1)",color:o.status==="done"?"#22c55e":"#06b6d4",border:`1px solid ${o.status==="done"?"rgba(34,197,94,.25)":"rgba(6,182,212,.25)"}`}}>
                        {o.status==="done"?" COMPLETED":" IN PROGRESS"}
                      </div>
                    </div>
                    <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:10,paddingLeft:8}}>
                      {(() => {
                        const selC = o.selCost || o.dist;
                        const effPct = selC > 0 ? Math.round(((selC - o.dist) / selC) * 100) : 0;
                        const ec = effPct >= 30 ? "#22c55e" : effPct >= 15 ? "#f59e0b" : effPct > 0 ? "#fb923c" : "#a07840";
                        const metrics = [
                          {label:"AO* DISTANCE", val:o.dist, unit:"steps", color:"#22c55e"},
                          {label:"ITEMS",        val:o.items.length, unit:"products", color:"#f97316"},
                          {label:"EFFICIENCY",   val:effPct+"%", unit: effPct>=30?"excellent":effPct>=15?"good":effPct>0?"slight":"optimal", color:ec, glow:true},
                          ...(o.t1 ? [
                            {label:"WALK TIME",   val:((o.t1-o.t0)/1000).toFixed(1)+"s", unit:"actual walk", color:"#a855f7"},
                            {label:"AO* CALC",    val:o.aoCalcMs+"ms", unit:"algorithm",  color:"#06b6d4"},
                            {label:"SPEED",       val:(o.dist/((o.t1-o.t0)/1000)).toFixed(1), unit:"steps/sec", color:"#22c55e"},
                          ] : [{label:"AO* CALC", val:o.aoCalcMs+"ms", unit:"algorithm", color:"#06b6d4"}]),
                        ];
                        return metrics.map(m => (
                          <div key={m.label} style={{padding:"7px 12px",borderRadius:5,
                            background:`${m.color}08`,border:`1px solid ${m.color}20`,
                            boxShadow: m.glow && effPct > 0 ? `0 0 12px ${m.color}25` : "none"}}>
                            <div style={{fontSize:8,color:"#7c5c2e",letterSpacing:"1px",fontFamily:"'Orbitron',sans-serif"}}>{m.label}</div>
                            <div style={{fontSize:22,fontFamily:"'Orbitron',sans-serif",fontWeight:800,lineHeight:1,marginTop:3,
                              color:m.color,
                              textShadow: m.glow && effPct > 0 ? `0 0 16px ${m.color}70` : "none"}}>{m.val}</div>
                            <div style={{fontSize:8,color:"#3d2e1a",marginTop:2}}>{m.unit}</div>
                          </div>
                        ));
                      })()}
                    </div>
                    {o.seq&&o.seq.length>1&&<div style={{fontSize:10,color:"#a07840",marginBottom:8,paddingLeft:8}}><span style={{color:"#7c5c2e",fontFamily:"'Orbitron',sans-serif",fontSize:8,letterSpacing:"1px"}}>SEQUENCE: </span>{o.seq.map((n,i)=><span key={i}><span style={{color:"#fef3c7"}}>{n}</span>{i<o.seq.length-1&&<span style={{color:"#22c55e",margin:"0 4px"}}>{'->'}</span>}</span>)}</div>}
                    <div style={{display:"flex",flexWrap:"wrap",gap:4,paddingLeft:8}}>
                      {o.icons.map((icon,i)=>(
                        <span key={i} style={{padding:"2px 9px",background:"rgba(249,115,22,.08)",border:"1px solid rgba(249,115,22,.18)",borderRadius:10,fontSize:11,color:"#f97316"}}>{icon} {o.items[i]}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/*  ANALYTICS TAB  */}
        {tab==="analytics" && (
          <div style={{flex:1,overflow:"auto",padding:"18px 20px"}}>
            <svg width="0" height="0" style={{position:"absolute"}}><defs>
              <linearGradient id="gDist2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#22c55e" stopOpacity=".3"/><stop offset="100%" stopColor="#22c55e" stopOpacity=".02"/></linearGradient>
              <linearGradient id="gTotal" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f97316" stopOpacity=".25"/><stop offset="100%" stopColor="#f97316" stopOpacity=".02"/></linearGradient>
            </defs></svg>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16}}>
              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:13,fontWeight:800,color:"#06b6d4",letterSpacing:"3px"}}>MANAGER DASHBOARD</div>
              <div style={{fontSize:10,color:"#44321c",fontFamily:"'Orbitron',sans-serif"}}>{orders.length} order{orders.length!==1?"s":""} recorded</div>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr) 1.1fr",gap:12,marginBottom:16}}>
              {[{label:"TOTAL ORDERS",val:stats.total,color:"#06b6d4",icon:"",sub:"dispatched"},{label:"ACTIVE WORKERS",val:workers.filter(w=>w.busy).length,color:"#22c55e",icon:"",sub:"on floor"},{label:"TOTAL DISTANCE",val:stats.dist,color:"#f97316",icon:"",sub:"steps walked"},{label:"COMPLETED",val:completedCt,color:"#a855f7",icon:"",sub:"finished"}].map(k=>(
                <div key={k.label} style={{padding:"14px 15px 12px",background:"rgba(14,10,5,.92)",border:`1px solid ${k.color}18`,borderRadius:8,position:"relative",overflow:"hidden"}}>
                  <div style={{position:"absolute",top:-20,right:-20,width:70,height:70,background:k.color,opacity:.05,borderRadius:"50%",filter:"blur(14px)"}}/>
                  <div style={{fontSize:20,marginBottom:7}}>{k.icon}</div>
                  <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:30,fontWeight:800,color:k.color,lineHeight:1}}>{k.val}</div>
                  <div style={{fontSize:8,color:k.color,opacity:.5,letterSpacing:"1.5px",marginTop:5,fontFamily:"'Orbitron',sans-serif",fontWeight:700}}>{k.label}</div>
                  <div style={{fontSize:9,color:"#44321c",marginTop:2}}>{k.sub}</div>
                  <div style={{position:"absolute",bottom:0,left:0,right:0,height:"2px",background:`linear-gradient(90deg,${k.color},transparent)`}}/>
                </div>
              ))}
              {/* AVG ROUTE EFFICIENCY - big ring gauge */}
              {(() => {
                const eff = avgEfficiency;
                const ec  = eff === null ? "#7c5c2e" : eff >= 30 ? "#22c55e" : eff >= 15 ? "#f59e0b" : "#fb923c";
                const r = 38, circ = 2 * Math.PI * r;
                const dash = eff !== null ? (Math.min(eff, 100) / 100) * circ : 0;
                const label = eff === null ? "-" : eff >= 30 ? " EXCELLENT" : eff >= 15 ? " GOOD" : eff > 0 ? " SLIGHT" : "OPTIMAL";
                return (
                  <div style={{padding:"14px 15px 12px",background:"rgba(14,10,5,.92)",
                    border:`2px solid ${ec}30`,borderRadius:8,position:"relative",overflow:"hidden",
                    display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
                    boxShadow: eff !== null && eff > 0 ? `0 0 30px ${ec}18, inset 0 0 30px ${ec}06` : "none"}}>
                    <div style={{position:"absolute",top:0,left:0,right:0,bottom:0,
                      background: eff !== null && eff > 0 ? `radial-gradient(ellipse at center, ${ec}08, transparent 70%)` : "transparent"}}/>
                    <div style={{fontSize:8,color:ec,opacity:.7,letterSpacing:"2px",marginBottom:8,
                      fontFamily:"'Orbitron',sans-serif",fontWeight:800,position:"relative"}}>
                      AVG ROUTE EFFICIENCY
                    </div>
                    {/* Large SVG ring gauge */}
                    <svg width="100" height="100" style={{overflow:"visible",position:"relative"}}>
                      {/* Track */}
                      <circle cx="50" cy="50" r={r} fill="none" stroke={`${ec}15`} strokeWidth="5"/>
                      {/* Background arc segments (10% marks) */}
                      {[10,20,30,40,50,60,70,80,90].map(p => {
                        const a = (p / 100) * circ;
                        return <circle key={p} cx="50" cy="50" r={r} fill="none" stroke={`${ec}08`}
                          strokeWidth="5" strokeDasharray={`1 ${circ-1}`}
                          strokeDashoffset={-(a - 1)} transform="rotate(-90 50 50)"/>;
                      })}
                      {/* Fill arc */}
                      <circle cx="50" cy="50" r={r} fill="none" stroke={ec} strokeWidth="5"
                        strokeDasharray={`${dash} ${circ - dash}`}
                        strokeLinecap="round"
                        transform="rotate(-90 50 50)"
                        style={{
                          filter:`drop-shadow(0 0 6px ${ec}) drop-shadow(0 0 12px ${ec}80)`,
                          transition:"stroke-dasharray 1.2s ease",
                        }}/>
                      {/* Center value */}
                      <text x="50" y="45" textAnchor="middle" fill={ec}
                        style={{fontFamily:"'Orbitron',sans-serif",fontSize:"20px",fontWeight:900}}>
                        {eff !== null ? eff : "-"}
                      </text>
                      <text x="50" y="60" textAnchor="middle" fill={ec}
                        style={{fontFamily:"'Orbitron',sans-serif",fontSize:"10px",fontWeight:700,opacity:.8}}>
                        {eff !== null ? "%" : ""}
                      </text>
                      <text x="50" y="73" textAnchor="middle" fill="#7c5c2e"
                        style={{fontFamily:"'Orbitron',sans-serif",fontSize:"7px"}}>
                        SAVINGS
                      </text>
                    </svg>
                    <div style={{fontSize:9,color:ec,marginTop:4,fontFamily:"'Orbitron',sans-serif",
                      fontWeight:700,letterSpacing:"1px",position:"relative",textAlign:"center"}}>
                      {label}
                    </div>
                    <div style={{fontSize:8,color:"#44321c",marginTop:2,position:"relative",textAlign:"center"}}>
                      {eff !== null ? "avg across all orders" : "place orders to measure"}
                    </div>
                    <div style={{position:"absolute",bottom:0,left:0,right:0,height:"2px",
                      background:`linear-gradient(90deg,transparent,${ec},transparent)`}}/>
                  </div>
                );
              })()}
            </div>
            {orders.length===0 ? (
              <div style={{textAlign:"center",padding:"50px 40px",color:"#44321c",fontFamily:"'Orbitron',sans-serif",letterSpacing:"2px",fontSize:12,border:"1px solid #0f1621",borderRadius:8}}>PLACE ORDERS TO GENERATE ANALYTICS</div>
            ) : (
              <>
                <div style={{display:"grid",gridTemplateColumns:"1.6fr 1fr",gap:14,marginBottom:14}}>
                  <div style={{padding:"15px 15px 10px",background:"rgba(14,10,5,.92)",border:"1px solid rgba(34,197,94,.12)",borderRadius:8}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                      <div><div style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,fontWeight:700,color:"#22c55e",letterSpacing:"2px"}}>AO* DISTANCE PER ORDER</div><div style={{fontSize:10,color:"#44321c",marginTop:2}}>Optimal route length * steps</div></div>
                      {chartDist.length>0&&<div style={{textAlign:"right"}}><div style={{fontFamily:"'Orbitron',sans-serif",fontSize:22,fontWeight:800,color:"#22c55e",lineHeight:1}}>{Math.round(chartDist.reduce((s,d)=>s+d.dist,0)/chartDist.length)}</div><div style={{fontSize:9,color:"#44321c"}}>avg</div></div>}
                    </div>
                    <ResponsiveContainer width="100%" height={155}>
                      <AreaChart data={chartDist} margin={{top:4,right:8,left:-18,bottom:0}}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.04)" vertical={false}/>
                        <XAxis dataKey="name" tick={{fill:"#7c5c2e",fontSize:9,fontFamily:"'Orbitron',sans-serif"}} axisLine={false} tickLine={false}/>
                        <YAxis tick={{fill:"#7c5c2e",fontSize:9}} axisLine={false} tickLine={false}/>
                        <Tooltip {...TIP}/>
                        <Area type="monotone" dataKey="dist" stroke="#22c55e" strokeWidth={2.5} fill="url(#gDist2)" dot={{fill:"#22c55e",r:4,strokeWidth:0}} activeDot={{r:6,fill:"#22c55e"}} name="Steps"/>
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                  <div style={{padding:"15px 15px 10px",background:"rgba(14,10,5,.92)",border:"1px solid rgba(6,182,212,.12)",borderRadius:8,display:"flex",flexDirection:"column"}}>
                    <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,fontWeight:700,color:"#06b6d4",letterSpacing:"2px",marginBottom:4}}>ORDERS BY WORKER</div>
                    <div style={{fontSize:10,color:"#44321c",marginBottom:8}}>Share of total dispatches</div>
                    <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",position:"relative"}}>
                      <ResponsiveContainer width="100%" height={140}>
                        <PieChart><Pie data={chartWkr.filter(w=>w.orders>0)} cx="50%" cy="50%" innerRadius={40} outerRadius={62} paddingAngle={4} dataKey="orders" nameKey="name">
                          {chartWkr.filter(w=>w.orders>0).map((_,i)=><Cell key={i} fill={["#06b6d4","#f97316","#a855f7"][i%3]} stroke="transparent"/>)}
                        </Pie><Tooltip {...TIP}/></PieChart>
                      </ResponsiveContainer>
                      <div style={{position:"absolute",textAlign:"center",pointerEvents:"none"}}>
                        <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:20,fontWeight:800,color:"#fef3c7",lineHeight:1}}>{stats.total}</div>
                        <div style={{fontSize:9,color:"#7c5c2e"}}>total</div>
                      </div>
                    </div>
                    <div style={{display:"flex",justifyContent:"center",gap:10,marginTop:6}}>
                      {WORKERS_CFG.map((wc,i)=>{
                        const wo=chartWkr.find(w=>w.name===wc.name);
                        return <div key={wc.id} style={{display:"flex",alignItems:"center",gap:4}}><div style={{width:7,height:7,borderRadius:"50%",background:["#06b6d4","#f97316","#a855f7"][i]}}/><span style={{fontSize:9,color:"#a07840",fontFamily:"'Orbitron',sans-serif"}}>{wc.name}</span><span style={{fontSize:9,color:["#06b6d4","#f97316","#a855f7"][i],fontFamily:"'Orbitron',sans-serif",fontWeight:700}}>{wo?.orders||0}</span></div>;
                      })}
                    </div>
                  </div>
                </div>

                <div style={{display:"grid",gridTemplateColumns:"1fr 1.6fr",gap:14}}>
                  <div style={{padding:"15px 15px 10px",background:"rgba(14,10,5,.92)",border:"1px solid rgba(168,85,247,.12)",borderRadius:8}}>
                    <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,fontWeight:700,color:"#a855f7",letterSpacing:"2px",marginBottom:4}}>WORKER RADAR</div>
                    <div style={{fontSize:10,color:"#44321c",marginBottom:6}}>Orders * Distance * Steps</div>
                    {(()=>{
                      const maxO=Math.max(1,...chartWkr.map(w=>w.orders)), maxD=Math.max(1,...chartWkr.map(w=>w.dist)), maxS=Math.max(1,...workers.map(w=>w.steps||0));
                      const radarData=[
                        {metric:"Orders",   ...Object.fromEntries(WORKERS_CFG.map((wc,i)=>[wc.name,Math.round((chartWkr[i]?.orders||0)/maxO*100)]))},
                        {metric:"Distance", ...Object.fromEntries(WORKERS_CFG.map((wc,i)=>[wc.name,Math.round((chartWkr[i]?.dist||0)/maxD*100)]))},
                        {metric:"Steps",    ...Object.fromEntries(WORKERS_CFG.map(wc=>[wc.name,Math.round(((workers.find(w=>w.id===wc.id)?.steps)||0)/maxS*100)]))},
                      ];
                      return (
                        <ResponsiveContainer width="100%" height={180}>
                          <RadarChart data={radarData} margin={{top:0,right:18,left:18,bottom:0}}>
                            <PolarGrid stroke="rgba(255,255,255,.05)" gridType="polygon"/>
                            <PolarAngleAxis dataKey="metric" tick={{fill:"#7c5c2e",fontSize:9,fontFamily:"'Orbitron',sans-serif"}}/>
                            <PolarRadiusAxis angle={30} domain={[0,100]} tick={false} axisLine={false}/>
                            {WORKERS_CFG.map((wc,i)=><Radar key={wc.id} name={wc.name} dataKey={wc.name} stroke={["#06b6d4","#f97316","#a855f7"][i]} fill={["#06b6d4","#f97316","#a855f7"][i]} fillOpacity={0.1} strokeWidth={2}/>)}
                            <Tooltip {...TIP}/>
                          </RadarChart>
                        </ResponsiveContainer>
                      );
                    })()}
                    <div style={{display:"flex",justifyContent:"center",gap:10}}>
                      {WORKERS_CFG.map((wc,i)=><div key={wc.id} style={{display:"flex",alignItems:"center",gap:4}}><div style={{width:16,height:2,background:["#06b6d4","#f97316","#a855f7"][i],borderRadius:1}}/><span style={{fontSize:8,color:"#7c5c2e",fontFamily:"'Orbitron',sans-serif"}}>{wc.name}</span></div>)}
                    </div>
                  </div>

                  <div style={{padding:"15px 15px 10px",background:"rgba(14,10,5,.92)",border:"1px solid rgba(249,115,22,.1)",borderRadius:8}}>
                    <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,fontWeight:700,color:"#f97316",letterSpacing:"2px",marginBottom:4}}>ITEMS PICKED PER ORDER</div>
                    <div style={{fontSize:10,color:"#44321c",marginBottom:6}}>Bar = count per order * Area = running total</div>
                    {(()=>{
                      let running=0;
                      const d=[...orders].reverse().slice(-10).map(o=>{running+=o.items.length;return{name:`#${o.id}`,items:o.items.length,total:running};});
                      return (
                        <ResponsiveContainer width="100%" height={195}>
                          <ComposedChart data={d} margin={{top:4,right:8,left:-14,bottom:0}}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.04)" vertical={false}/>
                            <XAxis dataKey="name" tick={{fill:"#7c5c2e",fontSize:9,fontFamily:"'Orbitron',sans-serif"}} axisLine={false} tickLine={false}/>
                            <YAxis yAxisId="left" tick={{fill:"#7c5c2e",fontSize:9}} axisLine={false} tickLine={false}/>
                            <YAxis yAxisId="right" orientation="right" tick={{fill:"#7c5c2e",fontSize:9}} axisLine={false} tickLine={false}/>
                            <Tooltip {...TIP}/>
                            <Bar yAxisId="left" dataKey="items" fill="rgba(249,115,22,.25)" stroke="#f97316" strokeWidth={1.5} radius={[4,4,0,0]} name="Items"/>
                            <Area yAxisId="right" type="monotone" dataKey="total" stroke="#f97316" strokeWidth={2} fill="url(#gTotal)" dot={false} name="Total picked"/>
                          </ComposedChart>
                        </ResponsiveContainer>
                      );
                    })()}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/*  HEATMAP TAB  */}
        {tab==="heatmap" && (
          <div style={{flex:1,overflow:"auto",padding:20}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:18}}>
              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:12,fontWeight:800,color:"#06b6d4",letterSpacing:"3px"}}>TRAFFIC HEATMAP</div>
              <div style={{display:"flex",gap:8}}>
                <button onClick={()=>setShowHeat(h=>!h)} style={{padding:"6px 14px",background:showHeat?"rgba(6,182,212,.12)":"transparent",border:"1px solid #06b6d4",color:"#06b6d4",borderRadius:5,cursor:"pointer",fontFamily:"'Orbitron',sans-serif",fontSize:10,fontWeight:700}}>{showHeat?"HIDE ON MAP":"SHOW ON MAP"}</button>
                <button onClick={()=>setHeatmap(Array.from({length:ROWS},()=>Array(COLS).fill(0)))} style={{padding:"6px 14px",background:"transparent",border:"1px solid #1e293b",color:"#7c5c2e",borderRadius:5,cursor:"pointer",fontFamily:"'Orbitron',sans-serif",fontSize:10}}>RESET</button>
              </div>
            </div>
            <div style={{display:"flex",gap:20,alignItems:"flex-start",flexWrap:"wrap"}}>
              <div style={{border:"1px solid rgba(245,158,11,.1)",borderRadius:3}}>
                <div style={{display:"grid",gridTemplateColumns:`repeat(${COLS},26px)`}}>
                  {Array.from({length:ROWS},(_,r)=>Array.from({length:COLS},(_,c)=>{
                    const v=heatmap[r][c],isShelf=GRID[r][c]===1;
                    return <div key={`${r},${c}`} style={{width:26,height:26,background:isShelf?"#13100a":"#0a0805",border:"1px solid rgba(6,182,212,.03)",position:"relative",display:"flex",alignItems:"center",justifyContent:"center"}}>
                      {v>0&&<div style={{position:"absolute",inset:0,background:heatColor(v,maxHeat)}}/>}
                      {v>0&&<span style={{position:"relative",fontSize:6,color:"rgba(255,255,255,.7)",fontFamily:"'Orbitron',sans-serif"}}>{v}</span>}
                    </div>;
                  }))}
                </div>
              </div>
              <div style={{flex:1,minWidth:200,display:"flex",flexDirection:"column",gap:12}}>
                <div style={{padding:14,background:"rgba(14,10,5,.92)",border:"1px solid rgba(6,182,212,.1)",borderRadius:7}}>
                  <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,fontWeight:700,color:"#06b6d4",letterSpacing:"2px",marginBottom:10}}>LEGEND</div>
                  {[{l:"Low",c:"rgba(245,158,11,.5)"},{l:"Medium",c:"rgba(234,88,12,.6)"},{l:"High",c:"rgba(255,40,0,.6)"}].map(x=>(
                    <div key={x.l} style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}><div style={{width:32,height:12,background:x.c,borderRadius:2}}/><span style={{fontSize:11,color:"#c4924e"}}>{x.l}</span></div>
                  ))}
                </div>
                <div style={{padding:14,background:"rgba(14,10,5,.92)",border:"1px solid rgba(6,182,212,.1)",borderRadius:7}}>
                  <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,fontWeight:700,color:"#06b6d4",letterSpacing:"2px",marginBottom:10}}>TOP VISITED CELLS</div>
                  {(()=>{
                    const cells=[]; heatmap.forEach((row,r)=>row.forEach((v,c)=>v>0&&cells.push({r,c,v})));
                    const top=cells.sort((a,b)=>b.v-a.v).slice(0,10);
                    if(!top.length) return <div style={{fontSize:11,color:"#44321c"}}>No data yet</div>;
                    return top.map((cell,i)=>(
                      <div key={i} style={{display:"flex",justifyContent:"space-between",padding:"4px 0",borderBottom:"1px solid rgba(6,182,212,.06)",fontSize:11}}>
                        <span style={{color:"#a07840"}}>#{i+1} [{cell.r},{cell.c}]{GRID[cell.r][cell.c]===1?" ":""}</span>
                        <span style={{color:"#f97316",fontFamily:"'Orbitron',sans-serif",fontWeight:700}}>{cell.v}</span>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}

        {/*  COMPLEXITY TAB  */}
        {tab==="complexity" && (() => {
          const fact = n => n<=1?1:n*fact(n-1);
          const V = ROWS*COLS, E = V*4;
          const recentOrders = [...orders].slice(0,5);
          const lastO = orders[0];
          return (
          <div style={{flex:1,overflow:"auto",padding:"20px 24px"}}>
            <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:13,fontWeight:800,color:"#f97316",letterSpacing:"3px",marginBottom:4}}> TIME & SPACE COMPLEXITY</div>
            <div style={{fontSize:11,color:"#7c5c2e",fontFamily:"'Orbitron',sans-serif",marginBottom:20}}>How fast is AO* on this {ROWS}x{COLS} warehouse grid?</div>

            {/*  Big-O Cards  */}
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14,marginBottom:20}}>
              {[
                {
                  icon:"", color:"#06b6d4",
                  label:"A* (per segment)",
                  big:"O(V log V)",
                  where:`V = ${V} cells`,
                  detail:`Each A* call explores at most ${V} grid cells. Using a min-heap priority queue, each enqueue costs O(log V). One A* call per consecutive pair of stops.`,
                  chips:[`V = ${V}`, `log2V ~ ${Math.round(Math.log2(V))}`, `per-call max: ${V * Math.round(Math.log2(V)).toLocaleString()}`],
                },
                {
                  icon:"", color:"#22c55e",
                  label:"AO* Pre-computation",
                  big:"O((n+1)2 * V log V)",
                  where:"n = items in order",
                  detail:`Before ordering search, we pre-compute A* for every pair of (start + n items) = (n+1)2 pairs. This dominates overall cost for large grids.`,
                  chips:["(n+1)2 pairs", `x ${V} cells`, `x log ${V}`],
                },
                {
                  icon:"", color:"#a855f7",
                  label:"Ordering Search",
                  big:"O(n! * n)  or  O(n2)",
                  where:"n <= 6: exact  |  n > 6: greedy",
                  detail:`For n <= 6 items: all n! permutations are checked, each summing n pre-computed segment costs. For n > 6: greedy + reverse heuristic runs in O(n2) instead.`,
                  chips:["n<=6: factorial","n>6: greedy","2nd-best returned"],
                },
              ].map(c=>(
                <div key={c.label} style={{padding:18,background:"rgba(8,14,28,.95)",border:`1px solid ${c.color}28`,borderRadius:10,position:"relative",overflow:"hidden"}}>
                  <div style={{position:"absolute",bottom:0,left:0,right:0,height:"3px",background:`linear-gradient(90deg,${c.color},transparent)`}}/>
                  <div style={{display:"flex",alignItems:"center",gap:9,marginBottom:12}}>
                    <span style={{fontSize:22}}>{c.icon}</span>
                    <span style={{fontFamily:"'Orbitron',sans-serif",fontSize:9,fontWeight:800,color:c.color,letterSpacing:"1.5px"}}>{c.label}</span>
                  </div>
                  <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:20,fontWeight:800,color:c.color,marginBottom:5,fontStyle:"italic"}}>{c.big}</div>
                  <div style={{fontSize:10,color:"#f97316",fontFamily:"'Orbitron',sans-serif",fontWeight:700,marginBottom:8}}>{c.where}</div>
                  <div style={{fontSize:11,color:"#a07840",lineHeight:1.75,marginBottom:10}}>{c.detail}</div>
                  <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
                    {c.chips.map(ch=>(
                      <span key={ch} style={{padding:"2px 8px",background:`${c.color}12`,border:`1px solid ${c.color}30`,borderRadius:8,fontSize:9,color:c.color,fontFamily:"'Orbitron',sans-serif",fontWeight:700}}>{ch}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/*  Live calculator + Walk model  */}
            <div style={{display:"grid",gridTemplateColumns:"1.1fr 1fr",gap:14,marginBottom:20}}>

              {/* n-item calculator */}
              <div style={{padding:18,background:"rgba(8,14,28,.95)",border:"1px solid rgba(249,115,22,.2)",borderRadius:10}}>
                <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,fontWeight:800,color:"#f97316",letterSpacing:"2px",marginBottom:12}}> LIVE COMPLEXITY CALCULATOR</div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8,marginBottom:12}}>
                  {[1,2,3,4,5,6,7,8].map(n => {
                    const pairs   = (n+1)*(n+1);
                    const perms   = n<=6 ? fact(n) : null;
                    const isLast  = lastO && lastO.n === n;
                    return (
                      <div key={n} style={{padding:"10px 10px 8px",borderRadius:7,
                        background: isLast ? "rgba(249,115,22,.15)" : "rgba(10,6,2,.78)",
                        border: `1px solid ${isLast ? "#f97316" : "rgba(6,182,212,.08)"}`,
                        transition:"all .3s"}}>
                        <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:18,fontWeight:800,color:isLast?"#f97316":"#a07840",marginBottom:6}}>n={n}</div>
                        <div style={{fontSize:8,color:"#7c5c2e",fontFamily:"'Orbitron',sans-serif"}}>A* CALLS</div>
                        <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:14,fontWeight:800,color:"#06b6d4",marginBottom:4}}>{pairs}</div>
                        <div style={{fontSize:8,color:"#7c5c2e",fontFamily:"'Orbitron',sans-serif"}}>ORDERINGS</div>
                        <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:14,fontWeight:800,color:"#a855f7"}}>
                          {perms ? perms.toLocaleString() : <span style={{color:"#a07840",fontSize:11}}>greedy</span>}
                        </div>
                        {isLast && <div style={{marginTop:4,fontSize:7,color:"#f97316",fontFamily:"'Orbitron',sans-serif"}}> LAST ORDER</div>}
                      </div>
                    );
                  })}
                </div>
                <div style={{fontSize:10,color:"#7c5c2e",fontFamily:"'Orbitron',sans-serif"}}>
                  Highlighted = last dispatched order&#39;s n. Greedy used when n &gt; 6 to avoid 5040+ orderings.
                </div>
              </div>

              {/* Walk time model */}
              <div style={{padding:18,background:"rgba(8,14,28,.95)",border:"1px solid rgba(168,85,247,.2)",borderRadius:10}}>
                <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,fontWeight:800,color:"#a855f7",letterSpacing:"2px",marginBottom:12}}> WALK TIME MODEL</div>
                <div style={{padding:"10px 14px",borderRadius:7,background:"rgba(168,85,247,.06)",border:"1px solid rgba(168,85,247,.15)",marginBottom:14,fontFamily:"'Orbitron',sans-serif",fontSize:12,color:"#d8b4fe",lineHeight:1.9}}>
                  walk_time = steps x {ANIM_MS} ms<br/>
                  <span style={{color:"#7c3aed",fontSize:10}}>Each grid cell = {ANIM_MS}ms animation tick</span>
                </div>
                {/* Recent orders timing table */}
                <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:8,color:"#7c5c2e",letterSpacing:"2px",marginBottom:8}}>RECENT ORDERS</div>
                {recentOrders.length === 0 ? (
                  <div style={{fontSize:11,color:"#44321c",textAlign:"center",padding:"16px 0",fontFamily:"'Orbitron',sans-serif"}}>Dispatch orders to see timing data</div>
                ) : (
                  <div style={{display:"flex",flexDirection:"column",gap:5}}>
                    {/* header */}
                    <div style={{display:"grid",gridTemplateColumns:"40px 60px 50px 70px 60px 55px 70px",gap:4,padding:"4px 6px",borderBottom:"1px solid rgba(245,158,11,.1)"}}>
                      {["#","Steps","n","AO* ms","Walk s","Speed","Efficiency"].map(h=>(
                        <div key={h} style={{fontFamily:"'Orbitron',sans-serif",fontSize:8,color:"#7c5c2e",letterSpacing:"1px"}}>{h}</div>
                      ))}
                    </div>
                    {recentOrders.map(o=>{
                      const walkS = o.t1 ? ((o.t1-o.t0)/1000).toFixed(1) : o.status==="active" ? ((clockMs-o.t0)/1000).toFixed(1)+"..." : "-";
                      const speed = o.t1 ? (o.dist/((o.t1-o.t0)/1000)).toFixed(1) : "-";
                      return (
                        <div key={o.id} style={{display:"grid",gridTemplateColumns:"40px 60px 50px 70px 60px 55px 70px",gap:4,padding:"5px 6px",borderRadius:5,
                          background:o.status==="active"?"rgba(34,197,94,.05)":"rgba(10,6,2,.6)",
                          border:`1px solid ${o.status==="active"?"rgba(34,197,94,.2)":"rgba(245,158,11,.08)"}`}}>
                          <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,fontWeight:700,color:o.wcolor}}>#{o.id}</div>
                          <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,color:"#22c55e",fontWeight:700}}>{o.dist}</div>
                          <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,color:"#f97316",fontWeight:700}}>{o.n}</div>
                          <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,color:"#06b6d4",fontWeight:700}}>{o.aoCalcMs}ms</div>
                          <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,color: o.status==="active"?"#22c55e":"#a855f7",fontWeight:700}}>{walkS}</div>
                          <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,color:"#c4924e"}}>{speed}{speed!=="-"?" /s":""}</div>
                          {(() => {
                            const sc = o.selCost || o.dist;
                            const ep = sc > 0 ? Math.round(((sc - o.dist) / sc) * 100) : 0;
                            const ec = ep >= 30 ? "#22c55e" : ep >= 15 ? "#f59e0b" : ep > 0 ? "#fb923c" : "#7c5c2e";
                            return <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,color:ec,fontWeight:700,
                              textShadow:ep>0?`0 0 8px ${ec}50`:"none"}}>{ep}%</div>;
                          })()}
                        </div>
                      );
                    })}
                  </div>
                )}
                {/* live refresh hint */}
                {recentOrders.some(o=>o.status==="active") && (
                  <div style={{marginTop:8,fontSize:9,color:"#22c55e",fontFamily:"'Orbitron',sans-serif",display:"flex",alignItems:"center",gap:4}}>
                    <span style={{width:5,height:5,borderRadius:"50%",background:"#22c55e",display:"inline-block",animation:"pulse .9s ease-in-out infinite"}}/>
                    Live - updates every second
                  </div>
                )}
              </div>
            </div>

            {/*  Overall complexity summary  */}
            <div style={{padding:18,background:"rgba(8,14,28,.95)",border:"1px solid rgba(6,182,212,.12)",borderRadius:10,maxWidth:900}}>
              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,fontWeight:800,color:"#06b6d4",letterSpacing:"2px",marginBottom:14}}> OVERALL COMPLEXITY SUMMARY</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                {[
                  {l:"Best case (n=1 item)",        v:"O(V log V)",           c:"#22c55e", s:"single A* call, no ordering needed"},
                  {l:"Typical case (n <= 6)",        v:"O(n2*V log V + n!*n)", c:"#f97316", s:"pairwise A* pre-compute + all permutations"},
                  {l:"Large orders (n > 6)",        v:"O(n2*V log V + n2)",   c:"#a855f7", s:"greedy heuristic replaces factorial search"},
                  {l:"Space complexity",            v:"O(n2*V)",              c:"#06b6d4", s:"cached A* paths take the most space"},
                  {l:"Grid size V = RxC",           v:`${ROWS}x${COLS} = ${V}`, c:"#22c55e", s:"cells, each with up to 4 edges"},
                  {l:"AO* vs A* (why faster?)",     v:"n!xn << n*V log V",    c:"#f97316", s:"caching eliminates redundant A* calls within an order"},
                ].map(r=>(
                  <div key={r.l} style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",padding:"8px 10px",borderRadius:6,background:"rgba(10,6,2,.7)",border:`1px solid ${r.c}12`}}>
                    <div>
                      <div style={{fontSize:11,color:"#c4924e",marginBottom:2}}>{r.l}</div>
                      <div style={{fontSize:9,color:"#44321c"}}>{r.s}</div>
                    </div>
                    <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:12,fontWeight:800,color:r.c,marginLeft:10,flexShrink:0,fontStyle:"italic"}}>{r.v}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          );
        })()}

        {/*  AO* INFO TAB  */}
        {tab==="about" && (() => {
          const lastOrder = orders[0];
          const liveN = lastOrder ? lastOrder.n : 3;
          const factN = n => Array.from({length:n},(_,i)=>i+1).reduce((a,b)=>a*b,1);
          const V = ROWS * COLS, E = V * 4;
          return (
          <div style={{flex:1,overflow:"auto",padding:20}}>
            <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:12,fontWeight:800,color:"#f59e0b",letterSpacing:"3px",marginBottom:20}}>AO* ALGORITHM - GUIDE & TIME COMPLEXITY</div>

            {/*  TIME COMPLEXITY SECTION  */}
            <div style={{marginBottom:20,maxWidth:980}}>
              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,fontWeight:800,color:"#f97316",letterSpacing:"3px",marginBottom:12}}> TIME COMPLEXITY BREAKDOWN</div>

              {/* Big-O Cards Row */}
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:12,marginBottom:14}}>
                {[
                  { label:"A* (per segment)", big:"O(V log V)", sub:`V = ${V} cells, E = ${E} edges`, detail:"Priority queue min-heap A*. Explored at most V nodes, each enqueued with O(log V) cost. Runs once per pair of consecutive stops.", color:"#06b6d4", icon:"" },
                  { label:"AO* Pre-computation", big:`O((n+1)2 * V log V)`, sub:`n = items, V = grid cells`, detail:`All (n+1)2 = ${(liveN+1)**2} point-pairs computed upfront. Each is one A* call. This dominates for large grids.`, color:"#22c55e", icon:"" },
                  { label:"AO* Ordering Search", big:"O(n! * n)", sub:`n = items in order`, detail:`All n! permutations evaluated (n <= 6), each summing n segment costs. For n > 6 we use greedy + reverse (O(n2)) instead.`, color:"#a855f7", icon:"" },
                ].map(c=>(
                  <div key={c.label} style={{padding:16,background:"rgba(8,14,28,.95)",border:`1px solid ${c.color}30`,borderRadius:8,position:"relative",overflow:"hidden"}}>
                    <div style={{position:"absolute",top:-15,right:-15,width:60,height:60,background:c.color,opacity:.05,borderRadius:"50%",filter:"blur(12px)"}}/>
                    <div style={{position:"absolute",bottom:0,left:0,right:0,height:"2px",background:`linear-gradient(90deg,${c.color},transparent)`}}/>
                    <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:10}}>
                      <span style={{fontSize:18}}>{c.icon}</span>
                      <span style={{fontFamily:"'Orbitron',sans-serif",fontSize:9,fontWeight:800,color:c.color,letterSpacing:"1.5px"}}>{c.label}</span>
                    </div>
                    <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:18,fontWeight:800,color:c.color,marginBottom:4,fontStyle:"italic"}}>{c.big}</div>
                    <div style={{fontSize:10,color:"#f97316",fontFamily:"'Orbitron',sans-serif",marginBottom:7}}>{c.sub}</div>
                    <div style={{fontSize:11,color:"#a07840",lineHeight:1.7}}>{c.detail}</div>
                  </div>
                ))}
              </div>

              {/* Live complexity calculator */}
              <div style={{padding:16,background:"rgba(8,14,28,.95)",border:"1px solid rgba(249,115,22,.2)",borderRadius:8,marginBottom:12}}>
                <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,fontWeight:800,color:"#f97316",letterSpacing:"2px",marginBottom:12}}>
                   LIVE COMPLEXITY CALCULATOR - Last order: {liveN} item{liveN!==1?"s":""}
                </div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10}}>
                  {[1,2,3,4,5,6,7,8].map(n=>{
                    const perms = n<=6 ? factN(n) : "greedy";
                    const pairCalls = (n+1)*(n+1);
                    const isLast = n === liveN;
                    return (
                      <div key={n} style={{padding:"10px 12px",borderRadius:6,
                        background: isLast ? "rgba(249,115,22,.12)" : "rgba(10,6,2,.78)",
                        border:`1px solid ${isLast?"#f97316":"rgba(6,182,212,.08)"}`,
                        transition:"all .3s"}}>
                        <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:16,fontWeight:800,color:isLast?"#f97316":"#c4924e",marginBottom:4}}>n = {n}</div>
                        <div style={{fontSize:9,color:"#7c5c2e",fontFamily:"'Orbitron',sans-serif",marginBottom:2}}>A* CALLS</div>
                        <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:13,fontWeight:700,color:"#06b6d4",marginBottom:5}}>{pairCalls}</div>
                        <div style={{fontSize:9,color:"#7c5c2e",fontFamily:"'Orbitron',sans-serif",marginBottom:2}}>ORDERINGS</div>
                        <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:13,fontWeight:700,color:"#a855f7"}}>{typeof perms==="number"?perms.toLocaleString():perms}</div>
                        {n>6&&<div style={{fontSize:8,color:"#a07840",marginTop:3}}>Greedy fallback</div>}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Total complexity and walk time breakdown */}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                <div style={{padding:14,background:"rgba(8,14,28,.95)",border:"1px solid rgba(34,197,94,.15)",borderRadius:8}}>
                  <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,fontWeight:800,color:"#22c55e",letterSpacing:"2px",marginBottom:10}}> OVERALL COMPLEXITY</div>
                  {[
                    {label:"Best case (1 item)", val:"O(V log V)", sub:"single A* call, no ordering needed", color:"#22c55e"},
                    {label:"Typical (n <= 6)", val:"O(n! * n + n2 * V log V)", sub:"permutation + pairwise A*", color:"#f97316"},
                    {label:"Large orders (n > 6)", val:"O(n2 + n2 * V log V)", sub:"greedy replaces factorial", color:"#a855f7"},
                    {label:"Space complexity", val:"O(n2 * V)", sub:"cached A* paths + open/closed sets", color:"#06b6d4"},
                  ].map(r=>(
                    <div key={r.label} style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",padding:"7px 0",borderBottom:"1px solid rgba(6,182,212,.06)"}}>
                      <div>
                        <div style={{fontSize:10,color:"#c4924e"}}>{r.label}</div>
                        <div style={{fontSize:9,color:"#7c5c2e",marginTop:1}}>{r.sub}</div>
                      </div>
                      <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,fontWeight:700,color:r.color,marginLeft:10,textAlign:"right",flexShrink:0}}>{r.val}</div>
                    </div>
                  ))}
                </div>

                <div style={{padding:14,background:"rgba(8,14,28,.95)",border:"1px solid rgba(168,85,247,.15)",borderRadius:8}}>
                  <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,fontWeight:800,color:"#a855f7",letterSpacing:"2px",marginBottom:10}}> WALK TIME MODEL</div>
                  <div style={{fontSize:11,color:"#a07840",lineHeight:1.8,marginBottom:10}}>
                    Each grid step takes <span style={{color:"#f97316",fontFamily:"'Orbitron',sans-serif",fontWeight:700}}>{ANIM_MS}ms</span> of animation time.<br/>
                    Actual walk time = <span style={{color:"#22c55e",fontFamily:"'Orbitron',sans-serif"}}>steps x {ANIM_MS}ms</span>
                  </div>
                  {lastOrder && lastOrder.t1 && (
                    <div style={{marginBottom:8}}>
                      <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:9,color:"#7c5c2e",letterSpacing:"1px",marginBottom:6}}>LAST ORDER TIMING</div>
                      {[
                        {l:"AO* steps (optimal)", v: lastOrder.dist + " steps", c:"#22c55e"},
                        {l:"Expected walk time",  v: (lastOrder.dist * ANIM_MS / 1000).toFixed(1) + "s", c:"#06b6d4"},
                        {l:"Actual walk time",    v: ((lastOrder.t1-lastOrder.t0)/1000).toFixed(1) + "s", c:"#a855f7"},
                        {l:"AO* calc time",       v: lastOrder.aoCalcMs + "ms",   c:"#f97316"},
                      ].map(r=>(
                        <div key={r.l} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:"1px solid rgba(6,182,212,.06)"}}>
                          <span style={{fontSize:10,color:"#a07840"}}>{r.l}</span>
                          <span style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,fontWeight:700,color:r.c}}>{r.v}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {!lastOrder && <div style={{fontSize:11,color:"#44321c",fontFamily:"'Orbitron',sans-serif",textAlign:"center",padding:"20px 0"}}>Place an order to see live timing data</div>}
                </div>
              </div>
            </div>

            {/*  ALGORITHM GUIDE  */}
            <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,fontWeight:800,color:"#06b6d4",letterSpacing:"3px",marginBottom:12}}> ALGORITHM GUIDE</div>
            <div style={{padding:12,marginBottom:12,background:"rgba(34,197,94,.04)",border:"1.5px solid rgba(34,197,94,.18)",borderRadius:8,maxWidth:980}}>
              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:10,fontWeight:700,color:"#22c55e",letterSpacing:"2px",marginBottom:6}}> WHY GREEN SOMETIMES LOOKS LONGER ON THE MAP</div>
              <div style={{fontSize:12,color:"#a07840",lineHeight:1.8}}>
                Both paths share most corridor cells. Green is drawn on top - yellow only shows its <em>unique divergent cells</em>. The Path Comparison Banner always shows exact step counts.
                <strong style={{color:"#22c55e"}}> Step numbers</strong> appear every 5 cells on green to help you count.
              </div>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,maxWidth:980}}>
              {[
                {title:"What is AO*?",color:"#06b6d4",icon:"",txt:"AO* is a heuristic search for AND-OR graphs. Unlike A* (one goal), AO* solves tasks requiring ALL sub-goals (AND) where each has multiple path alternatives (OR). Warehouse multi-item picking is a perfect AND-OR problem."},
                {title:"AND-OR Structure",color:"#22c55e",icon:"",txt:"AND node = ORDER (must collect all items)\nOR node = each item has multiple path choices\n\nAO* propagates costs up the AND-OR tree and selects the minimum-cost complete solution."},
                {title:"Custom Items",color:"#a855f7",icon:"",txt:"Click '+ ADD CUSTOM ITEM' in the order panel. Enter a name, emoji, and grid coordinates. The item appears on the map and AO* routes to it exactly like built-in products - shown with purple highlight."},
                {title:"Worker Assignment",color:"#f97316",icon:"",txt:"Orders go to the first idle worker (Alice -> Bob -> Carol). All 3 can work simultaneously. Each shows WALKING/IDLE/ACTIVE status. Path timing and completion time update live on the warehouse tab."},
              ].map(c=>(
                <div key={c.title} style={{padding:14,background:"rgba(14,10,5,.9)",border:`1px solid ${c.color}20`,borderRadius:7}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
                    <span style={{fontSize:18}}>{c.icon}</span>
                    <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:11,fontWeight:800,color:c.color,letterSpacing:"1px"}}>{c.title}</div>
                  </div>
                  <div style={{fontSize:12,color:"#a07840",lineHeight:1.75,whiteSpace:"pre-line"}}>{c.txt}</div>
                </div>
              ))}
            </div>
          </div>
          );
        })()}
      </div>
      <div className="team-watermark">Team Dataminds</div>
    </div>
  );
}




