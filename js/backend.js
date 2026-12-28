import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { packState, unpackState } from './wire.js';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** 잠깐 끊긴 것(다시 하면 될 오류)인지. DB 가 분명히 거절한 오류(중복·없는 학생 등)는 다시 해도 소용없음 */
export function isTemporary(e) {
  const c = String((e && e.code) || '');
  if (/^PGRST/.test(c)) return /^PGRST00/.test(c);
  if (/^[0-9A-Z]{5}$/.test(c)) return /^(08|40|53|55|57|58|XX)/.test(c);
  return true;
}
/** 잠깐 끊긴 오류면 조금씩 더 기다리며 다시 시도 (몇 번 해도 결과가 같은 요청에만 씀) */
export async function retry(fn, tries = 4) {
  for (let i = 0; ; i++) {
    try { return await fn(); } catch (e) {
      if (i >= tries - 1 || !isTemporary(e)) throw e;
      await sleep(400 * 2 ** i + Math.random() * 400);
    }
  }
}

/*
 통신 최소화 설계
 - 학생: 입장 시 1~2회 요청 + mg_rooms 한 행만 실시간 구독 + 라운드당 결과 1회 전송
 - 소수결 게임만: 선생님이 질문을 낼 때·결과를 공개할 때 방 상태 갱신, 학생은 질문마다 선택 1회 저장(mg_votes), 집계는 선생님 화면이 1회 조회
 - 선생님: mg_players / mg_results 실시간 구독, 라운드 종료 시 결과 1회 조회 + 점수 1회 일괄 저장 + 방 상태 1회 갱신
 - 순위표/누적점수는 방 상태(state JSON)에 담아 보내므로 학생은 별도 조회가 필요 없음
*/

class SupabaseBackend {
  constructor(sb) { this.sb = sb; this.mode = 'supabase'; this.n = 0; }
  /** 조회: 끊기면 다시 시도하고, 끝내 안 되면 오류를 던짐 ('없음'과 '못 불러옴'을 구분) */
  _q(make, tries) { return retry(async () => { const { data, error } = await make(); if (error) throw error; return data; }, tries); }
  /**
   * 실시간 구독. 오류·시간 초과·끊김이면 새 채널로 다시 붙고, 붙을 때마다 onUp 을 불러 놓친 것을 받아 오게 함
   * onStatus(true/false): 연결 상태
   */
  _live(name, conf, cb, onUp, onStatus) {
    let ch = null, off = false, fails = 0, timer = 0, gen = 0;
    const open = () => {
      if (off) return;
      const my = ++gen;
      ch = this.sb.channel(`${name}-${++this.n}`).on('postgres_changes', { schema: 'public', ...conf }, (p) => { if (!off && my === gen) cb(p.new); })
        // 'SUBSCRIBED' 뒤에도 DB 알림이 실제로 켜지기까지 몇 초 걸림 → 정말 켜졌다는 신호가 오면 그 사이 놓친 것을 한 번 더 받음
        .on('system', {}, (p) => { if (!off && my === gen && p && p.extension === 'postgres_changes' && p.status === 'ok') onUp && onUp(); });
      ch.subscribe((st) => {
        if (off || my !== gen) return;
        if (st === 'SUBSCRIBED') { clearTimeout(timer); timer = 0; fails = 0; onStatus && onStatus(true); onUp && onUp(); return; }
        onStatus && onStatus(false); // CHANNEL_ERROR · TIMED_OUT · CLOSED
        if (timer) return;
        // 라이브러리가 스스로 다시 붙을 시간을 준 뒤에도 안 되면 채널을 새로 만듦
        timer = setTimeout(() => { timer = 0; fails++; const old = ch; gen++; this.sb.removeChannel(old).catch(() => {}); open(); }, Math.min(15000, 3000 + fails * 2000) + Math.random() * 1500);
      });
    };
    open();
    return () => { off = true; clearTimeout(timer); ch && this.sb.removeChannel(ch).catch(() => {}); };
  }
  async getRoom(code) { return unpackState(await this._q(() => this.sb.from('mg_rooms').select('*').eq('code', code).maybeSingle())); }
  /** 방의 지금 단계만 짧게 확인 (약 200바이트). 실시간 알림을 놓쳤을 때를 위한 확인용 */
  async peekRoom(code) {
    const d = await this._q(() => this.sb.from('mg_rooms').select('updated_at,phase:state->>phase,round:state->>round,closed:state->>closed,vn:state->vq->>n,vr:state->vq->res->>maj,hn:state->hy->>n,hr:state->hy->>res').eq('code', code).maybeSingle(), 1);
    return d && { updated_at: d.updated_at, key: peekKey(d) };
  }
  async createRoom(code, state) {
    const { data, error } = await this.sb.from('mg_rooms').insert({ code, state: packState(state) }).select().single();
    if (error) throw error; return unpackState(data);
  }
  async setState(code, state) {
    await this._q(() => this.sb.from('mg_rooms').update({ state: packState(state), updated_at: new Date().toISOString() }).eq('code', code));
  }
  // 선생님 화면이 켜져 있다는 신호 (1분마다, 방 상태는 그대로 두고 시각만 갱신)
  async touch(code) { await this._q(() => this.sb.from('mg_rooms').update({ updated_at: new Date().toISOString() }).eq('code', code), 2); }
  onRoom(code, cb, onUp, onStatus) { return this._live('room-' + code, { event: 'UPDATE', table: 'mg_rooms', filter: 'code=eq.' + code }, (row) => cb(unpackState(row)), onUp, onStatus); }
  /** 서버 시각 - 이 기기 시각 (ms). 두 번 재서 더 빨리 답한 쪽을 씀. 안 되면 null */
  async clockOffset() {
    let best = null;
    for (let i = 0; i < 2; i++) { const t = Date.now(); try { const { data, error } = await this.sb.rpc('mg_now'); if (error) break; const rtt = Date.now() - t; if (!best || rtt < best.rtt) best = { rtt, off: Math.round(Number(data) - t - rtt / 2) }; } catch { break; } }
    return best && best.rtt < 4000 ? best.off : null;
  }
  async joinPlayer(code, nickname) {
    const find = () => this._q(() => this.sb.from('mg_players').select('*').eq('room_code', code).eq('nickname', nickname).maybeSingle());
    return retry(async () => {
      const ex = await find(); if (ex) return ex;
      const { data, error } = await this.sb.from('mg_players').insert({ room_code: code, nickname }).select().single();
      if (!error) return data;
      if (error.code === '23505') { const again = await find(); if (again) return again; } // 두 번 눌렀거나, 응답만 못 받은 경우
      throw error;
    });
  }
  async getPlayer(id) { return this._q(() => this.sb.from('mg_players').select('*').eq('id', id).maybeSingle()); }
  async listPlayers(code) { return this._q(() => this.sb.from('mg_players').select('*').eq('room_code', code).order('created_at')); }
  onPlayers(code, cb, onUp, onStatus) { return this._live('players-' + code, { event: 'INSERT', table: 'mg_players', filter: 'room_code=eq.' + code }, cb, onUp, onStatus); }
  async removePlayer(id) { await this._q(() => this.sb.from('mg_players').delete().eq('id', id)); }
  async saveTotals(players) {
    const rows = players.map((p) => ({ id: p.id, room_code: p.room_code, nickname: p.nickname, total: p.total }));
    if (rows.length) await this._q(() => this.sb.from('mg_players').upsert(rows));
  }
  async submitResult(r) { await this._q(() => this.sb.from('mg_results').upsert(r, { onConflict: 'room_code,round,player_id', ignoreDuplicates: true })); }
  async listResults(code, round) { return this._q(() => this.sb.from('mg_results').select('*').eq('room_code', code).eq('round', round)); }
  onResults(code, cb, onUp, onStatus) { return this._live('results-' + code, { event: 'INSERT', table: 'mg_results', filter: 'room_code=eq.' + code }, cb, onUp, onStatus); }
  // 소수결·꿀단지: 문제마다 선택 1개 (바꾸면 덮어씀). 다시 보내기는 pickSender 가 맡음 (옛 선택이 나중에 도착하지 않게)
  async vote(v) { await this._q(() => this.sb.from('mg_votes').upsert(v, { onConflict: 'room_code,round,player_id,q' }), 1); }
  async listVotes(code, round) { return this._q(() => this.sb.from('mg_votes').select('player_id,q,pick').eq('room_code', code).eq('round', round)); }
}
const peekKey = (d) => [d.phase, d.round || 0, d.closed === 'true' ? 1 : 0, d.vn || '', d.vr ?? '', d.hn || '', d.hr ?? ''].join(':');
/** 가지고 있는 방 상태를 peekRoom 과 같은 모양의 열쇠로 */
export function stateKey(s = {}) {
  const str = (v) => (v == null ? undefined : String(v));
  return peekKey({ phase: s.phase, round: s.round, closed: str(s.closed), vn: s.vq && str(s.vq.n), vr: s.vq && s.vq.res ? str(s.vq.res.maj) : undefined, hn: s.hy && str(s.hy.n), hr: s.hy ? str(s.hy.res) : undefined });
}

// ---------- 로컬 테스트 모드 (localStorage + BroadcastChannel) ----------
class LocalBackend {
  constructor() {
    this.mode = 'local';
    this.subs = new Set();
    this.bc = 'BroadcastChannel' in window ? new BroadcastChannel('mg-local') : null;
    if (this.bc) this.bc.onmessage = (e) => this._emit(e.data);
    window.addEventListener('storage', () => {});
  }
  _t(t) { return JSON.parse(localStorage.getItem('mg_' + t) || '[]'); }
  _w(t, rows) { localStorage.setItem('mg_' + t, JSON.stringify(rows)); }
  _change(msg) { this.bc && this.bc.postMessage(msg); setTimeout(() => this._emit(msg), 0); }
  _emit(msg) { for (const s of this.subs) s(msg); }
  _sub(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  async getRoom(code) { return this._t('rooms').find((r) => r.code === code) || null; }
  async clockOffset() { return 0; }
  async peekRoom(code) { const r = await this.getRoom(code); return r && { updated_at: r.updated_at, key: stateKey(r.state) }; }
  async createRoom(code, state) {
    const rows = this._t('rooms').filter((r) => r.code !== code);
    const row = { code, state, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    rows.push(row); this._w('rooms', rows);
    for (const t of ['players', 'results', 'votes']) this._w(t, this._t(t).filter((r) => r.room_code !== code));
    return row;
  }
  async setState(code, state) {
    const rows = this._t('rooms'); const r = rows.find((x) => x.code === code); if (!r) return;
    r.state = state; r.updated_at = new Date().toISOString(); this._w('rooms', rows); this._change({ table: 'rooms', row: r });
  }
  async touch(code) {
    const rows = this._t('rooms'); const r = rows.find((x) => x.code === code); if (!r) return;
    r.updated_at = new Date().toISOString(); this._w('rooms', rows); this._change({ table: 'rooms', row: r });
  }
  onRoom(code, cb, onUp, onStatus) { setTimeout(() => { onStatus && onStatus(true); onUp && onUp(); }, 0); return this._sub((m) => m.table === 'rooms' && m.row.code === code && cb(m.row)); }
  async joinPlayer(code, nickname) {
    const rows = this._t('players');
    const ex = rows.find((p) => p.room_code === code && p.nickname === nickname); if (ex) return ex;
    const p = { id: crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2), room_code: code, nickname, total: 0, created_at: new Date().toISOString() };
    rows.push(p); this._w('players', rows); this._change({ table: 'players', row: p }); return p;
  }
  async getPlayer(id) { return this._t('players').find((p) => p.id === id) || null; }
  async listPlayers(code) { return this._t('players').filter((p) => p.room_code === code); }
  onPlayers(code, cb) { return this._sub((m) => m.table === 'players' && m.row.room_code === code && cb(m.row)); }
  async removePlayer(id) { this._w('players', this._t('players').filter((p) => p.id !== id)); }
  async saveTotals(players) {
    const rows = this._t('players');
    for (const p of players) { const r = rows.find((x) => x.id === p.id); if (r) r.total = p.total; }
    this._w('players', rows);
  }
  async submitResult(r) {
    const rows = this._t('results');
    if (rows.find((x) => x.room_code === r.room_code && x.round === r.round && x.player_id === r.player_id)) return;
    const row = { ...r, created_at: new Date().toISOString() };
    rows.push(row); this._w('results', rows); this._change({ table: 'results', row });
  }
  async listResults(code, round) { return this._t('results').filter((r) => r.room_code === code && r.round === round); }
  onResults(code, cb) { return this._sub((m) => m.table === 'results' && m.row.room_code === code && cb(m.row)); }
  async vote(v) {
    const rows = this._t('votes').filter((x) => !(x.room_code === v.room_code && x.round === v.round && x.player_id === v.player_id && x.q === v.q));
    rows.push(v); this._w('votes', rows); this._change({ table: 'votes', row: v });
  }
  async listVotes(code, round) { return this._t('votes').filter((r) => r.room_code === code && r.round === round); }
  onVotes(code, cb) { return this._sub((m) => m.table === 'votes' && m.row.room_code === code && cb(m.row)); }
}

// 응답 없이 매달려 있는 요청은 10초 뒤 끊고 다시 시도하게 함
function fetchWithTimeout(url, opt = {}) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 10000);
  if (opt.signal) opt.signal.addEventListener('abort', () => ac.abort(), { once: true });
  return fetch(url, { ...opt, signal: ac.signal }).finally(() => clearTimeout(t));
}

let _backend;
export async function getBackend() {
  if (_backend) return _backend;
  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    // 접속 라이브러리는 이 사이트에 함께 둠 (외부 서버가 느리거나 막혀도 접속되게). 못 받으면 외부 서버에서
    const { createClient } = await import('./vendor/supabase.js').catch(() => import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm'));
    const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: fetchWithTimeout }, realtime: { params: { eventsPerSecond: 5 } } });
    _backend = new SupabaseBackend(sb);
  } else {
    _backend = new LocalBackend();
  }
  return _backend;
}
