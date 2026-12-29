// ═══════════════════════════════════════════════════════════
//  HELLFIRE - DOOM-style Raycasting FPS
//  Renderer: ImageData pixel buffer (no per-pixel fillRect)
// ═══════════════════════════════════════════════════════════

const canvas     = document.getElementById('gameCanvas');
const ctx        = canvas.getContext('2d');
const miniCanvas = document.getElementById('minimap');
const miniCtx    = miniCanvas.getContext('2d');

// ── Render resolution (lower = faster) ────────────────────
// 0.5 = half resolution rendered, then scaled up — big perf win
const RENDER_SCALE = 0.6;

let RW = 0, RH = 0;          // render buffer size
let imgData, buf32;           // ImageData + Uint32Array view
let offscreen, offCtx;        // off-screen canvas for scaled blit

function resize() {
  const W = window.innerWidth;
  const H = window.innerHeight - 70;
  canvas.width  = W;
  canvas.height = H;

  RW = Math.floor(W * RENDER_SCALE) || 1;
  RH = Math.floor(H * RENDER_SCALE) || 1;

  offscreen     = document.createElement('canvas');
  offscreen.width  = RW;
  offscreen.height = RH;
  offCtx        = offscreen.getContext('2d');

  imgData = offCtx.createImageData(RW, RH);
  // Uint32 view: each element = one RGBA pixel (little-endian: ABGR in memory)
  buf32   = new Uint32Array(imgData.data.buffer);
}
resize();
window.addEventListener('resize', resize);

// ── Minimap ────────────────────────────────────────────────
const MINI_SCALE = 5;
miniCanvas.width  = 0;
miniCanvas.height = 0;

// ══════════════════════════════════════════════════════════
//  LEVELS  (0=floor, 1-3=wall type, 9=exit)
// ══════════════════════════════════════════════════════════
const LEVELS = [
  {
    map: [
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
      [1,0,1,1,0,0,0,1,1,0,0,2,0,0,0,1],
      [1,0,1,0,0,0,0,0,1,0,0,0,0,2,0,1],
      [1,0,0,0,0,2,0,0,0,0,0,0,0,0,0,1],
      [1,0,0,2,0,0,0,0,0,0,1,0,0,0,0,1],
      [1,0,0,0,0,0,1,1,1,0,1,0,2,0,0,1],
      [1,0,0,0,0,0,1,0,1,0,0,0,0,0,0,1],
      [1,0,2,0,0,0,0,0,0,0,0,0,0,0,0,1],
      [1,0,0,0,0,0,0,0,2,0,0,0,0,2,0,1],
      [1,0,0,0,1,0,0,0,0,0,0,0,0,0,0,1],
      [1,0,0,0,1,0,2,0,0,0,0,1,1,0,0,1],
      [1,0,0,0,0,0,0,0,0,0,0,1,9,0,0,1],
      [1,0,0,0,0,0,0,2,0,0,0,0,0,0,0,1],
      [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    ],
    playerStart: { x:1.5, y:1.5, angle:0 },
    enemies: [{x:5,y:5},{x:10,y:3},{x:7,y:10},{x:3,y:12},{x:13,y:8},{x:11,y:11}]
  },
  {
    map: [
      [2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2],
      [2,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,2],
      [2,0,2,2,2,0,2,0,2,2,0,2,2,2,0,2,0,2],
      [2,0,2,0,0,0,0,0,2,0,0,0,0,2,0,2,0,2],
      [2,0,2,0,2,2,2,0,2,0,2,2,0,2,0,0,0,2],
      [2,0,0,0,2,0,0,0,0,0,2,0,0,0,0,2,0,2],
      [2,2,2,0,2,0,2,2,2,0,2,0,2,2,2,2,0,2],
      [2,0,0,0,0,0,2,0,0,0,0,0,2,0,0,0,0,2],
      [2,0,2,2,0,2,2,0,2,2,2,0,2,0,2,2,0,2],
      [2,0,0,2,0,0,0,0,0,2,0,0,0,0,2,0,0,2],
      [2,0,0,2,0,2,2,2,0,2,0,2,2,0,2,0,0,2],
      [2,0,0,0,0,2,0,0,0,0,0,2,0,0,0,0,0,2],
      [2,2,2,2,0,2,0,2,2,2,0,2,0,2,2,2,0,2],
      [2,0,0,0,0,0,0,2,0,0,0,0,0,2,0,0,0,2],
      [2,0,2,2,2,2,0,0,0,2,2,2,0,0,0,2,0,2],
      [2,0,0,0,0,2,0,2,0,0,0,2,0,2,0,0,0,2],
      [2,0,2,0,0,0,0,2,0,2,0,0,0,2,0,9,0,2],
      [2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2],
    ],
    playerStart: { x:1.5, y:1.5, angle:0 },
    enemies: [{x:4,y:4},{x:9,y:3},{x:14,y:5},{x:3,y:9},{x:8,y:8},{x:13,y:9},{x:4,y:13},{x:10,y:13},{x:15,y:13},{x:6,y:16}]
  },
  {
    map: [
      [3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3],
      [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
      [3,0,3,3,3,0,0,0,3,3,3,0,0,0,3,3,3,0,0,3],
      [3,0,3,0,3,0,0,0,3,0,3,0,0,0,3,0,0,0,0,3],
      [3,0,3,0,3,0,0,0,3,0,3,0,0,0,3,0,3,3,0,3],
      [3,0,3,0,0,0,0,0,0,0,3,0,0,0,0,0,3,0,0,3],
      [3,0,0,0,0,0,3,3,3,0,0,0,3,3,3,0,3,0,0,3],
      [3,0,0,0,3,0,3,0,3,0,0,0,3,0,3,0,0,0,0,3],
      [3,0,3,0,3,0,3,0,0,0,0,0,3,0,3,0,0,3,0,3],
      [3,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,3],
      [3,0,3,3,3,0,0,3,3,3,3,3,3,0,0,3,0,3,0,3],
      [3,0,0,0,0,0,0,3,0,0,0,0,3,0,0,0,0,0,0,3],
      [3,0,0,3,0,0,0,3,0,3,3,0,3,0,0,0,3,0,0,3],
      [3,0,0,3,0,0,0,0,0,3,3,0,0,0,0,0,3,0,0,3],
      [3,0,0,0,0,3,3,3,0,0,0,0,3,3,3,0,0,0,0,3],
      [3,0,3,0,0,3,0,0,0,0,0,0,0,0,3,0,3,0,0,3],
      [3,0,3,0,0,3,0,3,3,3,3,3,0,0,3,0,3,0,0,3],
      [3,0,3,0,0,0,0,3,0,0,0,3,0,0,0,0,3,0,0,3],
      [3,0,0,0,0,0,0,0,0,0,9,0,0,0,0,0,0,0,0,3],
      [3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3],
    ],
    playerStart: { x:1.5, y:1.5, angle:0 },
    enemies: [{x:5,y:5},{x:12,y:3},{x:17,y:4},{x:3,y:9},{x:9,y:7},{x:15,y:8},{x:6,y:12},{x:10,y:11},{x:16,y:12},{x:4,y:16},{x:9,y:15},{x:14,y:16},{x:18,y:17}]
  }
];

// ══════════════════════════════════════════════════════════
//  WALL PALETTE  — pre-decoded as [r,g,b] for speed
// ══════════════════════════════════════════════════════════
// Each entry: { light:[r,g,b], dark:[r,g,b] }
const WALL_PAL = [
  null,
  { light:[139,115, 85], dark:[ 92, 74, 42] },   // 1 stone
  { light:[122, 32, 32], dark:[ 61, 15, 15] },   // 2 hell
  { light:[ 42, 58, 90], dark:[ 21, 29, 46] },   // 3 tech
  { light:[122, 64, 64], dark:[ 74, 26, 26] },   // 4 flesh
];
const EXIT_PAL = { light:[0,100,0], dark:[0,40,0] };

// ══════════════════════════════════════════════════════════
//  GAME STATE
// ══════════════════════════════════════════════════════════
let currentLevel = 0;
let gameActive   = false;

const player = { x:1.5, y:1.5, angle:0, speed:0, health:100, armor:50, ammo:50, kills:0 };

let map = [], MAP_W = 0, MAP_H = 0, enemies = [];

function createEnemy(ex, ey) {
  return {
    x: ex+0.5, y: ey+0.5,
    health:60, maxHealth:60, alive:true,
    angle: Math.random()*Math.PI*2,
    speed:0.025, attackCooldown:0,
    alertRange:7, attackRange:1.0, alerted:false,
    frame:0, frameTick:0,
    type: Math.floor(Math.random()*3),
  };
}

const weapon = { frame:0, cooldown:0, damage:30 };
const keys   = {};
document.addEventListener('keydown', e => { keys[e.code]=true;  e.preventDefault && ['Space','ArrowUp','ArrowDown'].includes(e.code) && e.preventDefault(); });
document.addEventListener('keyup',   e => { keys[e.code]=false; });

let mouseDX = 0;
canvas.addEventListener('click', () => canvas.requestPointerLock());
document.addEventListener('mousemove', e => {
  if (document.pointerLockElement === canvas) mouseDX += e.movementX;
});

// ══════════════════════════════════════════════════════════
//  LOAD LEVEL
// ══════════════════════════════════════════════════════════
function loadLevel(idx) {
  const lvl = LEVELS[idx];
  map   = lvl.map;
  MAP_H = map.length;
  MAP_W = map[0].length;
  player.x=lvl.playerStart.x; player.y=lvl.playerStart.y; player.angle=lvl.playerStart.angle;
  player.health=100; player.armor=50; player.ammo=50+idx*10;
  enemies = lvl.enemies.map(e => createEnemy(e.x, e.y));
  miniCanvas.width  = MAP_W * MINI_SCALE;
  miniCanvas.height = MAP_H * MINI_SCALE;
  document.getElementById('levelDisplay').textContent = `第 ${idx+1} 關`;
  updateHUD();
}

// ══════════════════════════════════════════════════════════
//  PIXEL HELPERS
// ══════════════════════════════════════════════════════════
// Pack RGB + alpha=255 into Uint32 (ABGR little-endian)
function rgb(r,g,b) { return (0xFF000000 | (b<<16) | (g<<8) | r) >>> 0; }

function shadedRGB(r,g,b, f) {
  return rgb((r*f+0.5)|0, (g*f+0.5)|0, (b*f+0.5)|0);
}

function setPixel(x, y, col) {
  buf32[y * RW + x] = col;
}

// ══════════════════════════════════════════════════════════
//  RAYCASTING  (all into buf32)
// ══════════════════════════════════════════════════════════
const FOV      = Math.PI / 3;
const HALF_FOV = FOV / 2;
const MAX_DEPTH = 20;

// Pre-computed ceiling/floor colours per row (rebuilt on resize)
let ceilRows  = null;   // Uint32Array length RH/2
let floorRows = null;   // Uint32Array length RH/2

function buildSkyFloor() {
  const half = Math.floor(RH / 2);
  ceilRows  = new Uint32Array(half);
  floorRows = new Uint32Array(RH - half);

  for (let y = 0; y < half; y++) {
    const t = y / half;
    // ceiling: deep purple-black → dark red
    const r = (5  + t * 37)|0;
    const g = (0  + t *  5)|0;
    const b = (5  + t * 11)|0;
    ceilRows[y] = rgb(r,g,b);
  }
  for (let y = 0; y < RH - half; y++) {
    const t = y / (RH - half);
    // floor: dark red → almost black
    const r = (26 - t*21)|0;
    const g = ( 8 - t* 6)|0;
    const b = ( 8 - t* 6)|0;
    floorRows[y] = rgb(r,g,b);
  }
}

function castRays() {
  const half = Math.floor(RH / 2);

  // Fill ceiling & floor from lookup
  for (let y = 0; y < half; y++) {
    const c = ceilRows[y];
    const base = y * RW;
    for (let x = 0; x < RW; x++) buf32[base + x] = c;
  }
  for (let y = half; y < RH; y++) {
    const c = floorRows[y - half];
    const base = y * RW;
    for (let x = 0; x < RW; x++) buf32[base + x] = c;
  }

  const zBuffer = new Float32Array(RW);

  for (let col = 0; col < RW; col++) {
    const rayAngle = (player.angle - HALF_FOV) + (col / RW) * FOV;
    const cosA = Math.cos(rayAngle);
    const sinA = Math.sin(rayAngle);

    // DDA
    const mx0 = player.x|0, my0 = player.y|0;
    const ddx = Math.abs(1/cosA), ddy = Math.abs(1/sinA);
    let sx, sy, sdx, sdy, mx=mx0, my=my0, side=0;

    if (cosA<0){sx=-1; sdx=(player.x-mx0)*ddx;} else {sx=1; sdx=(mx0+1-player.x)*ddx;}
    if (sinA<0){sy=-1; sdy=(player.y-my0)*ddy;} else {sy=1; sdy=(my0+1-player.y)*ddy;}

    let hit=false, wallType=1, wallX=0, dist=0;

    for (let i=0; i<MAX_DEPTH*10; i++) {
      if (sdx < sdy) { sdx+=ddx; mx+=sx; side=0; }
      else           { sdy+=ddy; my+=sy; side=1; }
      if (mx<0||my<0||mx>=MAP_W||my>=MAP_H) break;
      const cell = map[my][mx];
      if (cell>0) {
        wallType = cell;
        dist = side===0 ? (mx-player.x+(1-sx)/2)/cosA : (my-player.y+(1-sy)/2)/sinA;
        wallX  = side===0 ? player.y+dist*sinA : player.x+dist*cosA;
        wallX -= Math.floor(wallX);
        hit=true; break;
      }
    }

    if (!hit) { zBuffer[col]=MAX_DEPTH; continue; }
    dist = Math.abs(dist);
    zBuffer[col] = dist;

    const lineH    = (RH / dist)|0;
    const drawStart = Math.max(0, (RH/2 - lineH/2)|0);
    const drawEnd   = Math.min(RH, (RH/2 + lineH/2)|0);

    const pal  = wallType===9 ? EXIT_PAL : (WALL_PAL[wallType] || WALL_PAL[1]);
    const fog  = Math.max(0, 1 - dist/MAX_DEPTH);
    const shade= side===1 ? fog*0.55 : fog;

    for (let y=drawStart; y<drawEnd; y++) {
      const wy = (y-drawStart)/(drawEnd-drawStart);
      const mortar = (wy%0.12 < 0.025) || (wallX%0.5 < 0.018);
      const pc = (mortar || wy>0.5) ? pal.dark : pal.light;
      buf32[y*RW + col] = shadedRGB(pc[0],pc[1],pc[2], shade);
    }
  }

  return zBuffer;
}

// ══════════════════════════════════════════════════════════
//  SPRITE RENDERING  (also into buf32)
// ══════════════════════════════════════════════════════════
// Enemy palettes [body_rgb, eye_rgb, dark_rgb]
const ENEMY_PAL = [
  { body:[139,32,32], eye:[255,68,0],  dark:[90,16,16]  },
  { body:[ 90,45,122],eye:[255,0,255], dark:[58,26,90]  },
  { body:[ 58,90,42], eye:[136,255,0], dark:[26,58,10]  },
];

function renderSprites(zBuffer) {
  const camDirX = Math.cos(player.angle), camDirY = Math.sin(player.angle);
  const planeX  = Math.cos(player.angle + Math.PI/2) * 0.66;
  const planeY  = Math.sin(player.angle + Math.PI/2) * 0.66;

  const sorted = enemies
    .filter(e=>e.alive)
    .map(e => { const dx=e.x-player.x, dy=e.y-player.y; return {e, dist2:dx*dx+dy*dy}; })
    .sort((a,b)=>b.dist2-a.dist2);

  for (const {e, dist2} of sorted) {
    const realDist = Math.sqrt(dist2);
    const spx = e.x - player.x, spy = e.y - player.y;

    const invDet = 1/(planeX*camDirY - camDirX*planeY);
    const tx = invDet*(camDirY*spx - camDirX*spy);
    const tz = invDet*(-planeY*spx + planeX*spy);

    if (tz <= 0.1) continue;

    const screenX   = ((RW/2)*(1+tx/tz))|0;
    const spriteH   = Math.abs((RH/tz)|0);
    const spriteW   = spriteH;
    const startY    = Math.max(0, (RH/2 - spriteH/2)|0);
    const endY      = Math.min(RH,(RH/2 + spriteH/2)|0);
    const startX    = Math.max(0, (screenX - spriteW/2)|0);
    const endX      = Math.min(RW,(screenX + spriteW/2)|0);
    const bright    = Math.max(0.1, 1 - realDist/14);
    const pal       = ENEMY_PAL[e.type];

    for (let sx=startX; sx<endX; sx++) {
      if (tz >= zBuffer[sx]) continue;
      const texX = (sx - (screenX - spriteW/2)) / spriteW;
      const cx = texX - 0.5;

      for (let sy=startY; sy<endY; sy++) {
        const texY = (sy - startY) / spriteH;
        const cy = texY - 0.5;

        if ((cx*cx)/0.09 + (cy*cy)/0.16 >= 1) continue;

        const isHead  = texY < 0.45;
        const isEye   = isHead && Math.abs(cy+0.15)<0.05
                        && (Math.abs(cx-0.12)<0.06 || Math.abs(cx+0.12)<0.06);
        const isMouth = !isHead && texY>0.42 && texY<0.50 && Math.abs(cx)<0.15;

        const pc = isEye ? pal.eye : (isMouth ? [255,0,0] : (isHead ? pal.body : pal.dark));
        buf32[sy*RW + sx] = shadedRGB(pc[0],pc[1],pc[2], bright);
      }
    }

    // health bar (drawn on the main canvas after blit, so use ctx rects — cheap)
    if (realDist < 6) {
      // store for later; we'll draw after putImageData
      e._screenX = (screenX / RENDER_SCALE)|0;
      e._screenY = (startY  / RENDER_SCALE - 10)|0;
      e._barW    = (spriteW / RENDER_SCALE * 0.6)|0;
      e._visible = true;
    } else {
      e._visible = false;
    }
  }
}

// ══════════════════════════════════════════════════════════
//  BLIT buffer → canvas (scaled up)
// ══════════════════════════════════════════════════════════
function blitBuffer() {
  offCtx.putImageData(imgData, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(offscreen, 0, 0, canvas.width, canvas.height);
}

// ══════════════════════════════════════════════════════════
//  WEAPON  (canvas 2D — only a few rects, negligible cost)
// ══════════════════════════════════════════════════════════
function renderWeapon() {
  const W=canvas.width, H=canvas.height;
  const t = Date.now();
  const bobX = Math.sin(t*0.003)*6*(player.speed>0?1:0.15);
  const bobY = Math.abs(Math.sin(t*0.006))*8*(player.speed>0?1:0.1);
  const baseX = W/2-60+bobX;
  const baseY = H-160+bobY;
  const fireOff = weapon.frame>0 ? (weapon.frame>2?-30:-15) : 0;
  const y = baseY+fireOff;

  ctx.fillStyle='#1e1e1e'; ctx.fillRect(baseX+20,y+60,80,20);
  ctx.fillStyle='#1e1e1e'; ctx.fillRect(baseX+30,y+50,60,70);
  ctx.fillStyle='#1e1e1e'; ctx.fillRect(baseX+40,y+90,40,50);
  ctx.fillStyle='#404040'; ctx.fillRect(baseX+25,y+62,10,16);
  ctx.fillStyle='#404040'; ctx.fillRect(baseX+32,y+52, 8,10);
  ctx.fillStyle='#111';    ctx.fillRect(baseX+50,y+62,12,10);

  if (weapon.frame>=2) {
    const fs = 30+Math.random()*20;
    ctx.save(); ctx.globalAlpha=0.9;
    const g=ctx.createRadialGradient(baseX+56,y+50,0,baseX+56,y+50,fs);
    g.addColorStop(0,'rgba(255,255,180,1)');
    g.addColorStop(0.3,'rgba(255,160,0,.9)');
    g.addColorStop(0.6,'rgba(255,60,0,.5)');
    g.addColorStop(1,'rgba(255,0,0,0)');
    ctx.fillStyle=g;
    ctx.beginPath(); ctx.arc(baseX+56,y+50,fs,0,Math.PI*2); ctx.fill();
    ctx.restore();
  }
}

// ══════════════════════════════════════════════════════════
//  ENEMY HEALTH BARS  (after blit, on main canvas)
// ══════════════════════════════════════════════════════════
function renderHealthBars() {
  for (const e of enemies) {
    if (!e.alive || !e._visible) continue;
    const bw = e._barW, bx = e._screenX - bw/2, by = e._screenY;
    if (by < 0) continue;
    ctx.fillStyle='#330000'; ctx.fillRect(bx,by,bw,4);
    ctx.fillStyle='#ff2200'; ctx.fillRect(bx,by,bw*(e.health/e.maxHealth),4);
  }
}

// ══════════════════════════════════════════════════════════
//  MINIMAP  (only redrawn each frame but it's small)
// ══════════════════════════════════════════════════════════
function renderMinimap() {
  const ms=MINI_SCALE;
  miniCtx.clearRect(0,0,miniCanvas.width,miniCanvas.height);
  for (let y=0;y<MAP_H;y++) for (let x=0;x<MAP_W;x++) {
    const c=map[y][x];
    miniCtx.fillStyle = c===9?'#00ff44': c>0?'#5a0000':'#1a0404';
    miniCtx.fillRect(x*ms,y*ms,ms,ms);
  }
  for (const e of enemies) {
    if (!e.alive) continue;
    miniCtx.fillStyle='#ff4400';
    miniCtx.fillRect(e.x*ms-1.5,e.y*ms-1.5,3,3);
  }
  miniCtx.fillStyle='#00ffff';
  miniCtx.beginPath(); miniCtx.arc(player.x*ms,player.y*ms,ms*0.6,0,Math.PI*2); miniCtx.fill();
  miniCtx.strokeStyle='#00ffff'; miniCtx.lineWidth=1;
  miniCtx.beginPath();
  miniCtx.moveTo(player.x*ms, player.y*ms);
  miniCtx.lineTo(player.x*ms+Math.cos(player.angle)*ms*2.5, player.y*ms+Math.sin(player.angle)*ms*2.5);
  miniCtx.stroke();
}

// ══════════════════════════════════════════════════════════
//  COLLISION
// ══════════════════════════════════════════════════════════
function isWall(x,y) {
  const mx=x|0, my=y|0;
  if (mx<0||my<0||mx>=MAP_W||my>=MAP_H) return true;
  return map[my][mx]>0;
}
function tryMove(nx,ny) {
  const p=0.3;
  if (!isWall(nx,player.y)&&!isWall(nx+p,player.y)&&!isWall(nx-p,player.y)) player.x=nx;
  if (!isWall(player.x,ny)&&!isWall(player.x,ny+p)&&!isWall(player.x,ny-p)) player.y=ny;
}

// ══════════════════════════════════════════════════════════
//  SHOOT
// ══════════════════════════════════════════════════════════
function shoot() {
  if (player.ammo<=0) return;
  player.ammo--;
  weapon.frame=4; weapon.cooldown=12;
  for (const e of enemies) {
    if (!e.alive) continue;
    const dx=e.x-player.x, dy=e.y-player.y;
    const d=Math.sqrt(dx*dx+dy*dy);
    if (d>12) continue;
    let da=Math.atan2(dy,dx)-player.angle;
    while(da> Math.PI) da-=Math.PI*2;
    while(da<-Math.PI) da+=Math.PI*2;
    if (Math.abs(da)<0.08+0.3/d) {
      e.health -= weapon.damage + (Math.random()*10|0);
      e.alerted=true;
      if (e.health<=0){e.alive=false;player.kills++;document.getElementById('killCount').textContent=`擊殺: ${player.kills}`;}
      break;
    }
  }
  updateHUD();
}

// ══════════════════════════════════════════════════════════
//  ENEMY AI
// ══════════════════════════════════════════════════════════
function updateEnemies() {
  for (const e of enemies) {
    if (!e.alive) continue;
    const dx=player.x-e.x, dy=player.y-e.y;
    const d=Math.sqrt(dx*dx+dy*dy);
    if (d<e.alertRange) e.alerted=true;
    if (!e.alerted) continue;
    e.angle=Math.atan2(dy,dx);
    if (d>e.attackRange) {
      const nx=e.x+Math.cos(e.angle)*e.speed, ny=e.y+Math.sin(e.angle)*e.speed;
      if (!isWall(nx,e.y)) e.x=nx;
      if (!isWall(e.x,ny)) e.y=ny;
    }
    if (d<=e.attackRange+0.1) {
      e.attackCooldown--;
      if (e.attackCooldown<=0) {
        let dmg=8+(Math.random()*7|0);
        if (player.armor>0){const ab=Math.min(player.armor,(dmg*0.5)|0);player.armor-=ab;dmg-=ab;}
        player.health-=dmg;
        e.attackCooldown=50+(Math.random()*30|0);
        flashDamage(); updateHUD();
        if (player.health<=0){gameOver();return;}
      }
    }
    e.frameTick++;
    if (e.frameTick>8){e.frameTick=0;e.frame=(e.frame+1)%4;}
  }
}

// ══════════════════════════════════════════════════════════
//  PLAYER UPDATE
// ══════════════════════════════════════════════════════════
function updatePlayer() {
  if (keys['ArrowLeft'] ||keys['KeyA']) player.angle-=0.06;
  if (keys['ArrowRight']||keys['KeyD']) player.angle+=0.06;
  player.angle += mouseDX*0.002; mouseDX=0;

  const sp=(keys['ShiftLeft']||keys['ShiftRight'])?0.112:0.07;
  player.speed=0;
  const ca=Math.cos(player.angle), sa=Math.sin(player.angle);

  if (keys['KeyW']||keys['ArrowUp'])  {tryMove(player.x+ca*sp, player.y+sa*sp);player.speed=sp;}
  if (keys['KeyS']||keys['ArrowDown']){tryMove(player.x-ca*sp, player.y-sa*sp);player.speed=sp;}
  if (keys['KeyQ']){const a=player.angle-Math.PI/2;tryMove(player.x+Math.cos(a)*sp,player.y+Math.sin(a)*sp);}
  if (keys['KeyE']){const a=player.angle+Math.PI/2;tryMove(player.x+Math.cos(a)*sp,player.y+Math.sin(a)*sp);}

  if ((keys['Space']||keys['MouseLeft'])&&weapon.cooldown<=0) shoot();
  if (weapon.cooldown>0) weapon.cooldown--;
  if (weapon.frame>0 && weapon.cooldown%3===0) weapon.frame--;

  const mx=player.x|0, my=player.y|0;
  if (my>=0&&my<MAP_H&&mx>=0&&mx<MAP_W&&map[my][mx]===9) levelClear();
}

// ══════════════════════════════════════════════════════════
//  HUD
// ══════════════════════════════════════════════════════════
function updateHUD() {
  const hp=Math.max(0,player.health), ar=Math.max(0,player.armor);
  document.getElementById('healthBar').style.width=hp+'%';
  document.getElementById('healthNum').textContent=hp;
  document.getElementById('armorBar').style.width=Math.min(100,ar)+'%';
  document.getElementById('ammoNum').textContent=player.ammo;
}

let damageFlash=0;
function flashDamage(){damageFlash=1;document.getElementById('damageOverlay').style.opacity='1';}
function fadeDamage(){
  if(damageFlash>0){
    damageFlash-=0.06;
    document.getElementById('damageOverlay').style.opacity=Math.max(0,damageFlash);
    if(damageFlash<=0){damageFlash=0;document.getElementById('damageOverlay').style.opacity='0';}
  }
}

// ══════════════════════════════════════════════════════════
//  GAME OVER / LEVEL CLEAR
// ══════════════════════════════════════════════════════════
function gameOver(){
  gameActive=false;
  document.getElementById('gameOver').classList.remove('hidden');
  document.getElementById('finalScore').textContent=`擊殺數: ${player.kills}  |  到達第 ${currentLevel+1} 關`;
}
function levelClear(){
  gameActive=false;
  document.getElementById('levelClear').classList.remove('hidden');
  document.getElementById('clearScore').textContent=`擊殺: ${player.kills}  |  剩餘血量: ${Math.max(0,player.health)}`;
  const btn=document.getElementById('nextLevelBtn');
  if (currentLevel+1>=LEVELS.length){
    btn.textContent='[ 重新開始 ]'; btn.onclick=()=>location.reload();
  } else {
    btn.textContent='[ 下一關 ]';
    btn.onclick=()=>{
      currentLevel++;
      document.getElementById('levelClear').classList.add('hidden');
      loadLevel(currentLevel);
      buildSkyFloor();
      gameActive=true;
    };
  }
}

// ══════════════════════════════════════════════════════════
//  MAIN LOOP
// ══════════════════════════════════════════════════════════
function loop(ts) {
  requestAnimationFrame(loop);
  if (!gameActive) return;

  updatePlayer();
  updateEnemies();
  fadeDamage();

  const zBuffer = castRays();
  renderSprites(zBuffer);
  blitBuffer();
  renderWeapon();
  renderHealthBars();
  renderMinimap();
}

// ══════════════════════════════════════════════════════════
//  START
// ══════════════════════════════════════════════════════════
document.getElementById('startBtn').addEventListener('click', () => {
  document.getElementById('splash').classList.add('hidden');
  document.getElementById('gameContainer').classList.remove('hidden');
  currentLevel=0;
  resize();
  buildSkyFloor();
  loadLevel(currentLevel);
  gameActive=true;
  canvas.requestPointerLock();
  requestAnimationFrame(loop);
});

canvas.addEventListener('mousedown', e=>{ if(e.button===0) keys['MouseLeft']=true; });
canvas.addEventListener('mouseup',   e=>{ if(e.button===0) keys['MouseLeft']=false;});
