// 오리지널 '포근곰' 캐릭터 (캔버스로 직접 그림). (x,y) = 발 아래 중앙
const OUT = '#3a2418', FUR = '#f6d9a8', FUR2 = '#efc88a';

function fluffy(ctx, cx, cy, r, bumps = 14, amp = 0.055, rot = 0) {
  ctx.beginPath();
  const pts = [];
  for (let i = 0; i < bumps; i++) {
    const a = rot + (i / bumps) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  for (let i = 0; i < bumps; i++) {
    const p = pts[i], q = pts[(i + 1) % bumps];
    const ma = rot + ((i + 0.5) / bumps) * Math.PI * 2;
    const cpx = cx + Math.cos(ma) * r * (1 + amp * 2.2), cpy = cy + Math.sin(ma) * r * (1 + amp * 2.2);
    if (i === 0) ctx.moveTo(p[0], p[1]);
    ctx.quadraticCurveTo(cpx, cpy, q[0], q[1]);
  }
  ctx.closePath();
}
function ell(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); }

/**
 * pose: { face: 1|-1, squash: 1(정상) <1 납작 >1 늘어남, leg: -1~1 (다리 벌림), arm: -1~1, blink: bool,
 *         rot: 몸 회전(rad), mood: 'happy'|'oops'|'yay', hat: true }
 */
export function drawBear(ctx, x, y, size, pose = {}) {
  const { face = 1, squash = 1, leg = 0, arm = 0, blink = false, rot = 0, mood = 'happy', hat = true } = pose;
  const R = size / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.lineWidth = Math.max(2, size * 0.035); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = OUT;
  const sx = 1 / Math.sqrt(squash), sy = squash;

  // 발
  const fy = -R * 0.12;
  for (const s of [-1, 1]) {
    const lift = Math.max(0, s * leg) * R * 0.35;
    const fx = s * R * 0.38 + face * R * 0.05 + (s * leg) * R * 0.12;
    ctx.fillStyle = FUR2; ell(ctx, fx, fy - lift, R * 0.24, R * 0.16); ctx.fill(); ctx.stroke();
  }
  ctx.scale(sx, sy);
  const cy = -R * 1.02;
  // 귀 (뒤)
  for (const s of [-1, 1]) {
    ctx.fillStyle = FUR; ell(ctx, s * R * 0.62 + face * R * 0.06, cy - R * 0.78, R * 0.24, R * 0.22); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8a98d'; ell(ctx, s * R * 0.62 + face * R * 0.06, cy - R * 0.76, R * 0.11, R * 0.1); ctx.fill();
  }
  // 팔 (뒤쪽 팔)
  const drawArm = (s) => {
    const ang = s * (0.5 + arm * 0.9 * s);
    ctx.save(); ctx.translate(s * R * 0.86, cy + R * 0.3); ctx.rotate(ang);
    ctx.fillStyle = FUR2; ell(ctx, 0, R * 0.16, R * 0.15, R * 0.24); ctx.fill(); ctx.stroke(); ctx.restore();
  };
  drawArm(-face);
  // 몸(머리) - 몽글몽글
  ctx.fillStyle = FUR; fluffy(ctx, 0, cy, R, 15, 0.05, 0.2); ctx.fill(); ctx.stroke();
  // 목도리
  ctx.save(); fluffy(ctx, 0, cy, R, 15, 0.05, 0.2); ctx.clip();
  ctx.fillStyle = '#2f8f5b'; ctx.fillRect(-R * 1.2, cy + R * 0.52, R * 2.4, R * 0.3);
  ctx.fillStyle = '#e04848';
  for (let i = -5; i <= 5; i++) ctx.fillRect(i * R * 0.24 - R * 0.04, cy + R * 0.52, R * 0.08, R * 0.3);
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(-R * 0.96, cy + R * 0.52); ctx.quadraticCurveTo(0, cy + R * 0.6, R * 0.96, cy + R * 0.52); ctx.stroke();
  ctx.save(); ctx.translate(-face * R * 0.45, cy + R * 0.7); ctx.rotate(-face * 0.15 + arm * 0.2);
  ctx.fillStyle = '#2f8f5b'; ctx.beginPath(); ctx.roundRect(-R * 0.1, 0, R * 0.2, R * 0.42, R * 0.05); ctx.fill(); ctx.stroke(); ctx.restore();
  drawArm(face);

  // 얼굴
  const fx = face * R * 0.16, ey = cy - R * 0.05;
  ctx.fillStyle = 'rgba(255,120,120,.55)';
  ell(ctx, fx - R * 0.5, ey + R * 0.22, R * 0.16, R * 0.11); ctx.fill();
  ell(ctx, fx + R * 0.5, ey + R * 0.22, R * 0.16, R * 0.11); ctx.fill();
  ctx.fillStyle = OUT;
  if (mood === 'oops') {
    for (const s of [-1, 1]) { const ex = fx + s * R * 0.3; ctx.beginPath(); ctx.moveTo(ex - R * 0.08, ey - R * 0.08); ctx.lineTo(ex + R * 0.08, ey + R * 0.08); ctx.moveTo(ex + R * 0.08, ey - R * 0.08); ctx.lineTo(ex - R * 0.08, ey + R * 0.08); ctx.stroke(); }
    ell(ctx, fx, ey + R * 0.3, R * 0.09, R * 0.12); ctx.fill();
  } else {
    for (const s of [-1, 1]) {
      const ex = fx + s * R * 0.3;
      if (blink || mood === 'yay') { ctx.beginPath(); ctx.arc(ex, ey + R * 0.04, R * 0.08, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      else { ell(ctx, ex, ey, R * 0.065, R * 0.085); ctx.fill(); ctx.fillStyle = '#fff'; ell(ctx, ex + R * 0.025, ey - R * 0.03, R * 0.02, R * 0.025); ctx.fill(); ctx.fillStyle = OUT; }
    }
    // 코 + 입
    ell(ctx, fx, ey + R * 0.13, R * 0.06, R * 0.04); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(fx - R * 0.12, ey + R * 0.22); ctx.quadraticCurveTo(fx - R * 0.06, ey + R * 0.3, fx, ey + R * 0.2);
    ctx.quadraticCurveTo(fx + R * 0.06, ey + R * 0.3, fx + R * 0.12, ey + R * 0.22); ctx.stroke();
    if (mood === 'yay') { ctx.fillStyle = '#e46a6a'; ell(ctx, fx, ey + R * 0.31, R * 0.06, R * 0.06); ctx.fill(); }
  }
  // 산타 모자
  if (hat) {
    ctx.save(); ctx.translate(face * R * 0.05, cy - R * 0.72); ctx.rotate(face * 0.18 - arm * 0.08);
    ctx.fillStyle = '#e04848';
    ctx.beginPath(); ctx.moveTo(-R * 0.52, R * 0.05); ctx.quadraticCurveTo(-R * 0.2, -R * 0.75, face * R * 0.55, -R * 0.62);
    ctx.quadraticCurveTo(R * 0.3, -R * 0.4, R * 0.52, R * 0.05); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(-R * 0.6, -R * 0.06, R * 1.2, R * 0.22, R * 0.11); ctx.fill(); ctx.stroke();
    fluffy(ctx, face * R * 0.58, -R * 0.62, R * 0.14, 8, 0.08); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function bearDataURL(size = 220, pose = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d');
  drawBear(ctx, size / 2, size * 0.96, size * 0.56, pose);
  return c.toDataURL();
}
