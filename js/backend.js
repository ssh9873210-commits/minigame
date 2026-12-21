import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

/*
 통신 최소화 설계
 - 학생: 입장 시 1~2회 요청 + mg_rooms 한 행만 실시간 구독 + 라운드당 결과 1회 전송
 - 다수결 게임만: 선생님이 질문을 낼 때·결과를 공개할 때 방 상태 갱신, 학생은 질문마다 선택 1회 저장(mg_votes), 집계는 선생님 화면이 1회 조회
 - 선생님: mg_players / mg_results 실시간 구독, 라운드 종료 시 결과 1회 조회 + 점수 1회 일괄 저장 + 방 상태 1회 갱신
 - 순위표/누적점수는 방 상태(state JSON)에 담아 보내므로 학생은 별도 조회가 필요 없음
*/

class SupabaseBackend {
  constructor(sb) { this.sb = sb; this.mode = 'supabase'; }
  async getRoom(code) {
    const { data, error } = await this.sb.from('mg_rooms').select('*').eq('code', code).maybeSingle();
    if (error) throw error; return data;
  }
  async createRoom(code, state) {
    const { data, error } = await this.sb.from('mg_rooms').insert({ code, state }).select().single();
    if (error) throw error; return data;
  }
  async setState(code, state) {
    const { error } = await this.sb.from('mg_rooms').update({ state, updated_at: new Date().toISOString() }).eq('code', code);
    if (error) throw error;
  }
  // 선생님 화면이 켜져 있다는 신호 (1분마다, 방 상태는 그대로 두고 시각만 갱신)
  async touch(code) {
    const { error } = await this.sb.from('mg_rooms').update({ updated_at: new Date().toISOString() }).eq('code', code);
    if (error) throw error;
  }
  onRoom(code, cb, onReconnect) {
    const ch = this.sb.channel('room-' + code)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'mg_rooms', filter: 'code=eq.' + code }, (p) => cb(p.new))
      .subscribe((status) => { if (status === 'SUBSCRIBED' && onReconnect) onReconnect(); });
    return () => this.sb.removeChannel(ch);
  }
  async joinPlayer(code, nickname) {
    const { data: ex, error: e1 } = await this.sb.from('mg_players').select('*').eq('room_code', code).eq('nickname', nickname).maybeSingle();
    if (e1) throw e1;
    if (ex) return ex;
    const { data, error } = await this.sb.from('mg_players').insert({ room_code: code, nickname }).select().single();
    if (error) throw error; return data;
  }
  async getPlayer(id) {
    const { data } = await this.sb.from('mg_players').select('*').eq('id', id).maybeSingle(); return data;
  }
  async listPlayers(code) {
    const { data, error } = await this.sb.from('mg_players').select('*').eq('room_code', code).order('created_at');
    if (error) throw error; return data;
  }
  onPlayers(code, cb) {
    const ch = this.sb.channel('players-' + code)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mg_players', filter: 'room_code=eq.' + code }, (p) => cb(p.new))
      .subscribe();
    return () => this.sb.removeChannel(ch);
  }
  async removePlayer(id) { await this.sb.from('mg_players').delete().eq('id', id); }
  async saveTotals(players) {
    const rows = players.map((p) => ({ id: p.id, room_code: p.room_code, nickname: p.nickname, total: p.total }));
    const { error } = await this.sb.from('mg_players').upsert(rows); if (error) throw error;
  }
  async submitResult(r) {
    const { error } = await this.sb.from('mg_results').upsert(r, { onConflict: 'room_code,round,player_id', ignoreDuplicates: true });
    if (error) throw error;
  }
  async listResults(code, round) {
    const { data, error } = await this.sb.from('mg_results').select('*').eq('room_code', code).eq('round', round);
    if (error) throw error; return data;
  }
  onResults(code, cb) {
    const ch = this.sb.channel('results-' + code)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mg_results', filter: 'room_code=eq.' + code }, (p) => cb(p.new))
      .subscribe();
    return () => this.sb.removeChannel(ch);
  }
  // 다수결 게임: 문제마다 선택 1개 (바꾸면 덮어씀)
  async vote(v) {
    const { error } = await this.sb.from('mg_votes').upsert(v, { onConflict: 'room_code,round,player_id,q' });
    if (error) throw error;
  }
  async tally(code, round, q) {
    const { data, error } = await this.sb.from('mg_votes').select('pick').eq('room_code', code).eq('round', round).eq('q', q);
    if (error) throw error; const c = [0, 0]; for (const r of data) c[r.pick]++; return c;
  }
  async listVotes(code, round) {
    const { data, error } = await this.sb.from('mg_votes').select('player_id,q,pick').eq('room_code', code).eq('round', round);
    if (error) throw error; return data;
  }
  onVotes(code, cb) {
    const ch = this.sb.channel('votes-' + code)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mg_votes', filter: 'room_code=eq.' + code }, (p) => p.new && cb(p.new))
      .subscribe();
    return () => this.sb.removeChannel(ch);
  }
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
  onRoom(code, cb, onReconnect) { onReconnect && setTimeout(onReconnect, 0); return this._sub((m) => m.table === 'rooms' && m.row.code === code && cb(m.row)); }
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
  async tally(code, round, q) { const c = [0, 0]; for (const r of this._t('votes')) if (r.room_code === code && r.round === round && r.q === q) c[r.pick]++; return c; }
  async listVotes(code, round) { return this._t('votes').filter((r) => r.room_code === code && r.round === round); }
  onVotes(code, cb) { return this._sub((m) => m.table === 'votes' && m.row.room_code === code && cb(m.row)); }
}

let _backend;
export async function getBackend() {
  if (_backend) return _backend;
  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false }, realtime: { params: { eventsPerSecond: 5 } } });
    _backend = new SupabaseBackend(sb);
  } else {
    _backend = new LocalBackend();
  }
  return _backend;
}
