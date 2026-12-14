// 오리지널 '포근곰' 캐릭터 (캔버스로 직접 그림). 머리·몸통·팔다리가 보이는 모습. (x,y) = 발 아래 중앙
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
  const R = size / 2, H = R * 0.6; // H = 머리 반지름
  const hy = -R * 1.62, by = -R * 0.82; // 머리·몸통 중심
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.lineWidth = Math.max(2, size * 0.035); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = OUT;
  const sx = 1 / Math.sqrt(squash), sy = squash;
  ctx.scale(sx, sy);

  // 다리 (엉덩이에서 발까지) + 발
  for (const s of [-1, 1]) {
    const lift = Math.max(0, s * leg) * R * 0.3;
    const hx = s * R * 0.22, fx = s * R * 0.3 + face * R * 0.04 + s * leg * R * 0.1, fy = -R * 0.1 - lift;
    ctx.strokeStyle = OUT; ctx.lineWidth = R * 0.3 + Math.max(2, size * 0.035) * 2;
    ctx.beginPath(); ctx.moveTo(hx, by + R * 0.2); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.strokeStyle = FUR2; ctx.lineWidth = R * 0.3; ctx.stroke();
    ctx.lineWidth = Math.max(2, size * 0.035); ctx.strokeStyle = OUT;
    ctx.fillStyle = FUR2; ell(ctx, fx + face * R * 0.06, fy, R * 0.2, R * 0.12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8a98d'; ell(ctx, fx + face * R * 0.06, fy + R * 0.01, R * 0.08, R * 0.05); ctx.fill();
  }
  // 팔 (어깨에서 길게)
  const drawArm = (s) => {
    const ang = s * (0.35 + arm * 0.9 * s);
    ctx.save(); ctx.translate(s * R * 0.4, by - R * 0.26); ctx.rotate(ang);
    const L = R * 0.6;
    ctx.strokeStyle = OUT; ctx.lineWidth = R * 0.24 + Math.max(2, size * 0.035) * 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, L); ctx.stroke();
    ctx.strokeStyle = FUR2; ctx.lineWidth = R * 0.24; ctx.stroke();
    ctx.lineWidth = Math.max(2, size * 0.035); ctx.strokeStyle = OUT;
    ctx.fillStyle = FUR2; ell(ctx, 0, L + R * 0.02, R * 0.13, R * 0.13); ctx.fill(); ctx.stroke();
    ctx.restore();
  };
  drawArm(-face);
  // 몸통 + 배
  ctx.fillStyle = FUR; ell(ctx, 0, by, R * 0.48, R * 0.46); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff1d6'; ell(ctx, face * R * 0.06, by + R * 0.08, R * 0.28, R * 0.28); ctx.fill();
  // 목도리 + 늘어진 끝
  ctx.save(); ctx.translate(-face * R * 0.24, by - R * 0.3); ctx.rotate(-face * 0.12 + arm * 0.2);
  ctx.fillStyle = '#2f8f5b'; ctx.beginPath(); ctx.roundRect(-R * 0.09, 0, R * 0.18, R * 0.46, R * 0.05); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e04848'; ctx.fillRect(-R * 0.09 + 1, R * 0.12, R * 0.18 - 2, R * 0.07); ctx.fillRect(-R * 0.09 + 1, R * 0.28, R * 0.18 - 2, R * 0.07);
  ctx.restore();
  ctx.fillStyle = '#2f8f5b'; ctx.beginPath(); ctx.roundRect(-R * 0.5, by - R * 0.5, R * 1.0, R * 0.22, R * 0.1); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e04848'; for (let i = -3; i <= 3; i++) ctx.fillRect(i * R * 0.13 - R * 0.025, by - R * 0.48, R * 0.05, R * 0.18);
  drawArm(face);

  // 귀
  for (const s of [-1, 1]) {
    const ex = s * H * 0.66 + face * H * 0.06, ey = hy - H * 0.74;
    ctx.fillStyle = FUR; ell(ctx, ex, ey, H * 0.27, H * 0.25); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8a98d'; ell(ctx, ex, ey + H * 0.02, H * 0.13, H * 0.12); ctx.fill();
  }
  // 머리 (몽글몽글)
  ctx.fillStyle = FUR; fluffy(ctx, 0, hy, H, 13, 0.05, 0.2); ctx.fill(); ctx.stroke();

  // 얼굴
  const fx = face * H * 0.16, ey = hy + H * 0.02;
  ctx.fillStyle = 'rgba(255,120,120,.55)';
  ell(ctx, fx - H * 0.52, ey + H * 0.26, H * 0.17, H * 0.12); ctx.fill();
  ell(ctx, fx + H * 0.52, ey + H * 0.26, H * 0.17, H * 0.12); ctx.fill();
  ctx.fillStyle = OUT;
  if (mood === 'oops') {
    for (const s of [-1, 1]) { const ex = fx + s * H * 0.32; ctx.beginPath(); ctx.moveTo(ex - H * 0.09, ey - H * 0.09); ctx.lineTo(ex + H * 0.09, ey + H * 0.09); ctx.moveTo(ex + H * 0.09, ey - H * 0.09); ctx.lineTo(ex - H * 0.09, ey + H * 0.09); ctx.stroke(); }
    ell(ctx, fx, ey + H * 0.34, H * 0.1, H * 0.13); ctx.fill();
  } else {
    for (const s of [-1, 1]) {
      const ex = fx + s * H * 0.32;
      if (blink || mood === 'yay') { ctx.beginPath(); ctx.arc(ex, ey + H * 0.05, H * 0.09, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      else { ell(ctx, ex, ey, H * 0.075, H * 0.1); ctx.fill(); ctx.fillStyle = '#fff'; ell(ctx, ex + H * 0.03, ey - H * 0.035, H * 0.025, H * 0.03); ctx.fill(); ctx.fillStyle = OUT; }
    }
    ell(ctx, fx, ey + H * 0.15, H * 0.07, H * 0.05); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(fx - H * 0.14, ey + H * 0.25); ctx.quadraticCurveTo(fx - H * 0.07, ey + H * 0.34, fx, ey + H * 0.23);
    ctx.quadraticCurveTo(fx + H * 0.07, ey + H * 0.34, fx + H * 0.14, ey + H * 0.25); ctx.stroke();
    if (mood === 'yay') { ctx.fillStyle = '#e46a6a'; ell(ctx, fx, ey + H * 0.35, H * 0.07, H * 0.07); ctx.fill(); }
  }
  // 산타 모자
  if (hat) {
    ctx.save(); ctx.translate(face * H * 0.05, hy - H * 0.72); ctx.rotate(face * 0.18 - arm * 0.08);
    ctx.fillStyle = '#e04848';
    ctx.beginPath(); ctx.moveTo(-H * 0.55, H * 0.05); ctx.quadraticCurveTo(-H * 0.2, -H * 0.8, face * H * 0.6, -H * 0.66);
    ctx.quadraticCurveTo(H * 0.3, -H * 0.42, H * 0.55, H * 0.05); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(-H * 0.64, -H * 0.06, H * 1.28, H * 0.24, H * 0.12); ctx.fill(); ctx.stroke();
    fluffy(ctx, face * H * 0.62, -H * 0.66, H * 0.15, 8, 0.08); ctx.fill(); ctx.stroke();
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
