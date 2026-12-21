// 알록달록 숫자 타일 대결 — 규칙 엔진·AI·그림 (2명 대결)
// 윤슬 보드게임 모둠(pwoong99/family-games)의 「알록달록 숫자 타일 대결」 규칙을 그대로 옮김
// - 타일 106장: 4색(♥빨강 ◆파랑 ●주황 ▲검정) × 1~13 × 2벌 + 만능(★) 2장. 각자 14장
// - 먼저 할 사람: 타일 하나씩 뽑아 큰 숫자가 먼저
// - 묶음: 같은 숫자·다른 색 3~4개(그룹) 또는 같은 색·이어지는 숫자 3개 이상(연속, 13 다음은 1이 아님)
// - 처음 내려놓을 때는 내 타일로만 만든 묶음의 숫자 합이 30 이상. 그 뒤로는 바닥 묶음을 자유롭게 고쳐 써도 됨
// - 바닥에 있던 타일은 받침대로 가져올 수 없음. 차례마다 1개 이상 내려놓거나, 못 내면 타일 1개 가져오기
// - 받침대를 먼저 비우면 승리. 더미가 비고 둘 다 넘기면 남은 타일 합이 작은 사람이 승리(만능 30점)
// - 엔젤스 플랜에서 정한 것: 선생님이 라운드를 끝내면 남은 타일 합이 작은 사람이 승리(같으면 무승부)
//   차례 시간이 지나면 내려놓던 타일은 받침대로 돌아가고 타일 1개를 가져옴
// 저장: 대결 문서의 st(게임 상태 JSON 문자열) — 바닥 묶음은 배열 안의 배열이라 Firestore에 직접 못 넣음
export const SIDES = ["a", "b"];
export const other = (s) => (s === "a" ? "b" : "a");
export const sidesOf = () => ["a", "b"];
export const HAND = 14, TURN_SEC = 120;
export const SYM = ["♥", "◆", "●", "▲"];
export const WHY_TEXT = { out: "받침대를 먼저 비웠어요", stuck: "더미가 비어서 남은 타일 합으로 정했어요", "stuck-draw": "더미가 비었고 남은 타일 합이 같아요", time: "라운드가 끝나서 남은 타일 합으로 정했어요", "time-draw": "라운드가 끝났고 남은 타일 합이 같아요" };
export const isJ = (id) => id >= 104;
export const col = (id) => Math.floor((id % 52) / 13);
export const num = (id) => (id % 13) + 1;
export const handVal = (id) => (isJ(id) ? 30 : num(id));
export const handSum = (h) => h.reduce((a, id) => a + handVal(id), 0);
export const keyOf = (ids) => [...ids].sort((a, b) => a - b).join(",");
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const stOf = (m) => (m && m.st ? JSON.parse(m.st) : null);

export function setInfo(ids) {
  const n = ids.length;
  if (n < 3) return { ok: false };
  const js = ids.filter(isJ), ts = ids.filter((i) => !isJ(i));
  if (!ts.length) return { ok: false };
  let best = null;
  if (n <= 4) {
    const v = num(ts[0]);
    if (ts.every((t) => num(t) === v) && new Set(ts.map(col)).size === ts.length)
      best = { ok: true, kind: "group", value: v * n, order: [...ts].sort((a, b) => col(a) - col(b)).concat(js) };
  }
  if (n <= 13) {
    const c = col(ts[0]);
    if (ts.every((t) => col(t) === c)) {
      const ns = ts.map(num).sort((a, b) => a - b);
      let dup = false; for (let i = 1; i < ns.length; i++) if (ns[i] === ns[i - 1]) dup = true;
      if (!dup && ns[ns.length - 1] - ns[0] + 1 <= n) {
        const start = Math.min(ns[0], 14 - n), value = n * start + (n * (n - 1)) / 2;
        const byNum = {}; ts.forEach((t) => (byNum[num(t)] = t));
        const jq = [...js], order = [];
        for (let k = start; k < start + n; k++) order.push(byNum[k] != null ? byNum[k] : jq.shift());
        if (!best || value > best.value) best = { ok: true, kind: "run", value, order };
      }
    }
  }
  return best || { ok: false };
}
// 차례를 끝낼 수 있는지: s = 저장된 상태, w = {board, hand} 내가 고친 모습
export function checkTurn(s, p, w) {
  const hand = s.hands[p], boardIds = s.board.flat(), wb = w.board.filter((x) => x.length), wIds = wb.flat();
  if (keyOf([...boardIds, ...hand]) !== keyOf([...wIds, ...w.hand])) return { ok: false, msg: "타일이 엉켰어요. 「처음으로」를 눌러 다시 해 주세요." };
  const wh = new Set(w.hand), placed = hand.filter((id) => !wh.has(id)), wSet = new Set(wIds);
  if (boardIds.some((id) => !wSet.has(id))) return { ok: false, msg: "바닥에 있던 타일은 받침대로 가져올 수 없어요." };
  if (!placed.length) return { ok: false, msg: "내 타일을 하나 이상 내려놓아야 해요. 낼 게 없으면 「타일 가져오기」를 눌러요." };
  const bad = []; wb.forEach((x, i) => { if (!setInfo(x).ok) bad.push(i); });
  if (bad.length) return { ok: false, bad, msg: "빨간 묶음을 고쳐 주세요! (같은 숫자·다른 색 3~4개, 또는 같은 색·이어지는 숫자 3개 이상)" };
  if (!s.melded[p]) {
    const pl = new Set(placed), oldKeys = new Set(s.board.map(keyOf));
    let sum = 0;
    for (const x of wb) {
      if (x.every((id) => pl.has(id))) { sum += setInfo(x).value; continue; }
      if (!oldKeys.has(keyOf(x))) return { ok: false, msg: "처음 내려놓을 때는 바닥 타일을 쓸 수 없어요. 내 타일로만 새 묶음을 만들어요." };
    }
    if (sum < 30) return { ok: false, msg: `처음 내려놓을 때는 숫자 합이 30 이상이어야 해요. 지금은 ${sum}이에요.` };
  }
  return { ok: true, placed };
}
export function meldSum(s, p, w) {
  const wh = new Set(w.hand), pl = new Set(s.hands[p].filter((id) => !wh.has(id)));
  let sum = 0; for (const x of w.board) if (x.length && x.every((id) => pl.has(id))) { const i = setInfo(x); if (i.ok) sum += i.value; }
  return sum;
}

export function newMatch(extra = {}) {
  let a, b; do { a = Math.floor(Math.random() * 104); b = Math.floor(Math.random() * 104); } while (num(a) === num(b));
  const first = num(a) > num(b) ? "a" : "b", all = shuffle([...Array(106).keys()]);
  const s = { board: [], hands: { a: all.splice(0, HAND), b: all.splice(0, HAND) }, melded: { a: false, b: false }, pool: all, turn: first, passes: 0, last: [], lastBy: "", intro: { a, b, first }, ev: "" };
  return { v: "td", sides: ["a", "b"], phase: "play", step: 0, st: JSON.stringify(s), ...extra };
}
export function actorsOf(m) { if (!m || m.phase !== "play") return []; return [stOf(m).turn]; }
function done(s, w, why) {
  const sums = { a: handSum(s.hands.a), b: handSum(s.hands.b) };
  if (!w) w = sums.a === sums.b ? "" : sums.a < sums.b ? "a" : "b";
  s.sums = sums;
  return { phase: "done", winner: w, why: w || why === "out" ? why : why + "-draw", ranks: w ? { [w]: 1, [other(w)]: 2 } : { a: 1, b: 1 } };
}
const out = (m, s, fin) => ({ st: JSON.stringify(s), step: (m.step || 0) + 1, ...(fin || {}) });
// 내려놓기: w = {board, hand}
export function commitWork(m, sd, w) {
  if (!m || m.phase !== "play") return null;
  const s = stOf(m);
  if (s.turn !== sd) return null;
  const c = checkTurn(s, sd, w);
  if (!c.ok) return null;
  s.board = w.board.filter((x) => x.length).map((x) => { const i = setInfo(x); return i.order || x; });
  s.hands[sd] = [...w.hand]; s.melded[sd] = true; s.last = c.placed; s.lastBy = sd; s.passes = 0;
  s.ev = `put:${c.placed.length}`;
  if (!s.hands[sd].length) return out(m, s, done(s, sd, "out"));
  s.turn = other(sd);
  return out(m, s);
}
// 타일 가져오기(더미가 비었으면 넘기기). 둘 다 연달아 넘기면 끝
export function drawTile(m, sd, why = "") {
  if (!m || m.phase !== "play") return null;
  const s = stOf(m);
  if (s.turn !== sd) return null;
  s.last = []; s.lastBy = sd;
  if (s.pool.length) { s.hands[sd].push(s.pool.pop()); s.passes = 0; s.ev = why + "draw"; }
  else { s.passes = (s.passes || 0) + 1; s.ev = why + "pass"; }
  if (s.passes >= 2) return out(m, s, done(s, "", "stuck"));
  s.turn = other(sd);
  return out(m, s);
}
// 시간이 지나면: 내려놓던 것은 무르고 1개 가져오기
export function randomAction(m, only) {
  const a = actorsOf(m).filter((x) => !only || x === only);
  return a.length ? drawTile(m, a[0], "time-") : null;
}
export function forceFinish(m) {
  const s = stOf(m);
  const f = done(s, "", "time");
  return { ...f, st: JSON.stringify(s), forced: true };
}
export function outcomeOf(m, side) {
  if (!m || m.phase !== "done") return "";
  return !m.winner ? "draw" : m.winner === side ? "win" : "lose";
}

// ===== AI =====
// 손에 든 타일로 만들 수 있는 묶음 후보(그룹·연속, 만능 포함)
function candidates(hand) {
  const js = hand.filter(isJ), byCN = {};
  hand.filter((t) => !isJ(t)).forEach((t) => { const k = col(t) * 13 + num(t) - 1; (byCN[k] = byCN[k] || []).push(t); });
  const has = (c, n) => !!byCN[c * 13 + n - 1];
  const L = [];
  for (let n = 1; n <= 13; n++) {
    const cs = [0, 1, 2, 3].filter((c) => has(c, n));
    for (const size of [3, 4]) {
      const miss = size - Math.min(cs.length, size);
      if (!cs.length || miss > js.length) continue;
      L.push({ need: cs.slice(0, size).map((c) => [c, n]), j: miss, value: n * size });
    }
  }
  for (let c = 0; c < 4; c++) for (let st = 1; st <= 11; st++) for (let len = 3; st + len - 1 <= 13; len++) {
    const need = [], ns = []; for (let n = st; n < st + len; n++) if (has(c, n)) need.push([c, n]); else ns.push(n);
    if (!need.length || ns.length > js.length) { if (ns.length > js.length) break; continue; }
    L.push({ need, j: ns.length, value: len * st + (len * (len - 1)) / 2 });
  }
  return L.sort((x, y) => y.value - 15 * y.j - (x.value - 15 * x.j));
}
// 겹치지 않게 욕심껏 고르기 → 묶음 목록(타일 번호)
function pickSets(hand) {
  const left = [...hand], sets = [];
  for (const c of candidates(hand)) {
    const ids = [];
    let ok = true;
    for (const [cc, n] of c.need) { const t = left.find((x) => !isJ(x) && col(x) === cc && num(x) === n && !ids.includes(x)); if (t == null) { ok = false; break; } ids.push(t); }
    const jk = left.filter(isJ).slice(0, c.j);
    if (!ok || jk.length < c.j) continue;
    const set = [...ids, ...jk];
    if (!setInfo(set).ok) continue;
    sets.push(set); set.forEach((t) => left.splice(left.indexOf(t), 1));
  }
  return { sets, left };
}
export function botWork(s, sd, level = "normal") {
  const hand = s.hands[sd], board = s.board.map((x) => [...x]);
  let { sets, left } = pickSets(hand);
  if (!s.melded[sd]) {
    const sum = sets.reduce((a, x) => a + setInfo(x).value, 0);
    if (sum < 30 || !sets.length) return null;
    return { board: [...board, ...sets], hand: left };
  }
  if (level === "easy" && sets.length > 1) { left = [...left, ...sets.slice(1).flat()]; sets = sets.slice(0, 1); }
  const nb = [...board, ...sets];
  // 남은 타일을 바닥 묶음 끝에 붙이기(만능은 아껴 둠)
  let moved = true;
  while (moved) {
    moved = false;
    for (const t of [...left]) {
      if (isJ(t) && left.length > 1) continue;
      const k = nb.findIndex((x) => setInfo([...x, t]).ok);
      if (k >= 0) { nb[k] = [...nb[k], t]; left.splice(left.indexOf(t), 1); moved = true; }
    }
  }
  if (left.length === hand.length) return null;
  return { board: nb, hand: left };
}
export function botAction(m, sd, level = "normal") {
  if (!m || m.phase !== "play" || !actorsOf(m).includes(sd)) return null;
  const w = botWork(stOf(m), sd, level);
  return (w && commitWork(m, sd, w)) || drawTile(m, sd);
}

// ===== 그림 =====
export function tileHTML(id, cls = "") {
  if (isJ(id)) return `<div class="td-tile jk ${cls}" data-id="${id}"><b>★</b><i>만능</i></div>`;
  return `<div class="td-tile c${col(id)} ${cls}" data-id="${id}"><b>${num(id)}</b><i>${SYM[col(id)]}</i></div>`;
}
export const sortTiles = (ids, kind) => [...ids].sort(kind === "c"
  ? (a, b) => (isJ(a) - isJ(b)) || (col(a) - col(b)) || (num(a) - num(b))
  : (a, b) => (isJ(a) - isJ(b)) || (num(a) - num(b)) || (col(a) - col(b)));
