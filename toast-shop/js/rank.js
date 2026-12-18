// 🏆 토스트집 랭킹 (Supabase RPC: toast_submit · toast_top — supabase/ranking.sql)
// 공개용(publishable) 키라 웹페이지에 넣어도 돼요. 서버가 안 되면 랭킹만 빠지고 게임은 그대로 돼요.
const URL_ = 'https://mmkkbcdmeskwqnppwwiq.supabase.co';
const KEY = 'sb_publishable_-S2JA3OLbPDFqUEW_0lzpw_rvQ-G5Sh';

async function rpc(fn, args, ms = 8000) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
      method: 'POST', signal: ac.signal,
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args || {}),
    });
    if (!r.ok) throw new Error(`${fn} ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}

export const topRanks = (n = 10) => rpc('toast_top', { p_limit: n });
export const submitScore = (nick, r) => rpc('toast_submit', {
  p_nickname: nick, p_score: Math.max(0, Math.round(r.score)), p_ok: r.ok | 0, p_bad: r.bad | 0,
});
