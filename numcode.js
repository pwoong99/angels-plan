// 다빈치 코드 — 규칙 엔진·AI·그림 (2명 대결)
// 윤슬 보드게임 모둠(pwoong99/family-games)의 「비밀 숫자 코드」 규칙을 그대로 옮김
// - 타일: 0~11 × 검정·하양 = 24장 + 별 타일 2장(검정 별·하양 별, 늘 넣음). 각자 4장으로 시작
// - 내 타일은 왼쪽이 작은 수, 같은 숫자면 검정이 왼쪽. 별 타일은 내가 고른 자리에 놓음(처음 받았을 때도, 가져왔을 때도)
// - 내 차례: 더미에서 검정이나 하양을 하나 가져옴 → 상대의 숨은 타일 하나를 누르고 숫자를 말함
//   맞으면 그 타일이 열림 → 한 번 더 맞히거나, 멈추고 가져온 타일을 숨겨서 놓음
//   틀리면 가져온 타일을 열어서 놓음(더미가 비었으면 내 숨은 타일 하나를 직접 열기)
// - 상대의 숨은 타일을 모두 먼저 열면 승리(내 타일이 모두 열려도 짐)
// - 엔젤스 플랜에서 정한 것: 선생님이 라운드를 끝내면 상대 타일을 더 많이 연 사람이 승리(같으면 무승부)
// 저장: 대결 문서의 st(게임 상태 JSON 문자열) — 배열 안의 배열을 Firestore에 직접 넣지 않으려고
export const SIDES = ["a", "b"];
export const other = (s) => (s === "a" ? "b" : "a");
export const sidesOf = () => ["a", "b"];
export const HAND = 4;
export const WHY_TEXT = { solve: "상대 타일을 모두 열었어요", open: "상대 타일이 모두 열렸어요", time: "라운드가 끝나서 연 타일 수로 정했어요", "time-draw": "라운드가 끝났고 연 타일 수가 같아요" };
// 타일 번호: 0~23 = 숫자×2 + 색(검정 0·하양 1), 24 검정 별, 25 하양 별
export const isStar = (t) => t >= 24;
export const colr = (t) => (isStar(t) ? t - 24 : t % 2);
export const val = (t) => (isStar(t) ? "S" : t >> 1);
export const CNAME = ["검정", "하양"];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function insertPos(row, t) { for (let i = 0; i < row.length; i++) { const u = row[i].t; if (!isStar(u) && u > t) return i; } return row.length; }
function placeTile(row, t, open, pos) { const i = pos == null ? insertPos(row, t) : pos; row.splice(i, 0, { t, open }); return i; }
export const hiddenCount = (row) => row.filter((x) => !x.open).length;

export const stOf = (m) => (m && m.st ? JSON.parse(m.st) : null);
// 새 판: 선공은 무작위. 별 타일을 받은 사람은 먼저 자리를 고름(setup)
export function newMatch(extra = {}) {
  const all = shuffle([...Array(24).keys(), 24, 25]);
  const s = { rows: {}, stash: {}, pool: [], turn: Math.random() < 0.5 ? "a" : "b", step: "draw", pending: null, starOpen: false, wrong: {}, stats: { a: [0, 0], b: [0, 0] }, ev: null };
  for (const sd of SIDES) {
    const mine = all.splice(0, HAND); s.rows[sd] = [];
    mine.filter((t) => !isStar(t)).sort((x, y) => x - y).forEach((t) => placeTile(s.rows[sd], t, false));
    s.stash[sd] = mine.filter(isStar);
  }
  s.pool = all;
  if (SIDES.some((sd) => s.stash[sd].length)) s.step = "setup";
  s.first = s.turn;
  return { v: "nc", sides: ["a", "b"], phase: "play", step: 0, st: JSON.stringify(s), ...extra };
}
// 지금 행동할 사람: 처음 별 자리 고르기는 별을 가진 사람(둘이면 둘 다), 아니면 차례인 사람
export function actorsOf(m) {
  if (!m || m.phase === "done") return [];
  const s = stOf(m);
  if (s.step === "setup") return SIDES.filter((sd) => s.stash[sd].length);
  return [s.turn];
}
function endTurn(s) { s.turn = other(s.turn); s.pending = null; s.starOpen = false; s.step = s.pool.length ? "draw" : "guess"; }
// 결과를 문서 변경으로 만들기
function out(m, s, fin) {
  const d = { st: JSON.stringify(s), step: (m.step || 0) + 1 };
  if (fin) Object.assign(d, { phase: "done", winner: fin.w, why: fin.why, ranks: fin.w ? { [fin.w]: 1, [other(fin.w)]: 2 } : { a: 1, b: 1 } });
  return d;
}
function afterPlace(m, s, sd) {
  if (hiddenCount(s.rows[sd]) === 0) return out(m, s, { w: other(sd), why: "open" });
  endTurn(s); return out(m, s);
}
// 행동: kind = setup(pos) · draw(색 0/1) · guess({i, g}) · more · stop · reveal(내 칸) · slot(pos)
export function apply(m, sd, kind, arg) {
  if (!m || m.phase !== "play") return null;
  const s = stOf(m), P = s.rows[sd], O = s.rows[other(sd)];
  if (kind === "setup") {
    if (s.step !== "setup" || !s.stash[sd].length) return null;
    const t = s.stash[sd].shift();
    placeTile(P, t, false, Math.max(0, Math.min(arg | 0, P.length)));
    s.ev = { k: "setup", p: sd };
    if (!SIDES.some((x) => s.stash[x].length)) s.step = s.pool.length ? "draw" : "guess";
    return out(m, s);
  }
  if (s.turn !== sd) return null;
  if (kind === "draw") {
    if (s.step !== "draw") return null;
    const opts = s.pool.filter((t) => colr(t) === arg);
    if (!opts.length) return null;
    const t = opts[Math.floor(Math.random() * opts.length)];
    s.pool = s.pool.filter((u) => u !== t); s.pending = t; s.step = "guess";
    s.ev = { k: "draw", p: sd, c: arg };
    return out(m, s);
  }
  if (kind === "guess") {
    if (s.step !== "guess") return null;
    const { i, g } = arg || {}, cell = O[i];
    if (!cell || cell.open) return null;
    if (val(cell.t) === g) {
      cell.open = true; s.stats[sd][0]++;
      s.ev = { k: "hit", p: sd, t: cell.t, g, i };
      if (hiddenCount(O) === 0) {
        if (s.pending != null) { placeTile(P, s.pending, false, isStar(s.pending) ? P.length : null); s.pending = null; }
        return out(m, s, { w: sd, why: "solve" });
      }
      s.step = "more";
      return out(m, s);
    }
    const k = String(cell.t); s.wrong[k] = [...(s.wrong[k] || []), g]; s.stats[sd][1]++;
    s.ev = { k: "miss", p: sd, g, i };
    if (s.pending != null) {
      const t = s.pending;
      if (isStar(t)) { s.step = "slot"; s.starOpen = true; return out(m, s); }
      placeTile(P, t, true); s.pending = null; s.ev.placed = t;
      return afterPlace(m, s, sd);
    }
    s.step = "reveal";
    return out(m, s);
  }
  if (kind === "more") { if (s.step !== "more") return null; s.step = "guess"; return out(m, s); }
  if (kind === "stop") {
    if (s.step !== "more") return null;
    const t = s.pending;
    s.ev = { k: "stop", p: sd };
    if (t == null) { endTurn(s); return out(m, s); }
    if (isStar(t)) { s.step = "slot"; s.starOpen = false; return out(m, s); }
    placeTile(P, t, false); s.pending = null; endTurn(s);
    return out(m, s);
  }
  if (kind === "reveal") {
    if (s.step !== "reveal") return null;
    const cell = P[arg]; if (!cell || cell.open) return null;
    cell.open = true; s.ev = { k: "reveal", p: sd, t: cell.t };
    return afterPlace(m, s, sd);
  }
  if (kind === "slot") {
    if (s.step !== "slot" || s.pending == null) return null;
    const t = s.pending, open = s.starOpen;
    placeTile(P, t, open, Math.max(0, Math.min(arg | 0, P.length))); s.pending = null; s.starOpen = false;
    s.ev = { k: "place", p: sd, t, open };
    if (open) return afterPlace(m, s, sd);
    endTurn(s); return out(m, s);
  }
  return null;
}
// 선생님이 라운드를 끝냈을 때: 상대 타일을 더 많이 연 사람이 승리
export function forceFinish(m) {
  const s = stOf(m);
  const opened = (sd) => s.rows[other(sd)].filter((x) => x.open).length;
  const A = opened("a"), B = opened("b");
  const w = A === B ? "" : A > B ? "a" : "b";
  return { phase: "done", winner: w, why: w ? "time" : "time-draw", ranks: w ? { [w]: 1, [other(w)]: 2 } : { a: 1, b: 1 }, forced: true };
}
export function outcomeOf(m, side) {
  if (!m || m.phase !== "done") return "";
  return !m.winner ? "draw" : m.winner === side ? "win" : "lose";
}

// ===== 추리(AI) =====
// 상대 숨은 타일 하나에 올 수 있는 값: 같은 색, 아직 안 보인 타일, 양옆에 보이는 숫자 타일 사이, 이미 틀린 숫자는 빼고
export function candidates(s, sd, i) {
  const O = s.rows[other(sd)], cell = O[i], c = colr(cell.t);
  const seen = new Set();
  for (const x of SIDES) s.rows[x].forEach((y) => { if (y.open || x === sd) seen.add(y.t); });
  if (s.pending != null && s.turn === sd) seen.add(s.pending);
  let lo = -1, hi = 99;
  for (let k = i - 1; k >= 0; k--) if (O[k].open && !isStar(O[k].t)) { lo = O[k].t; break; }
  for (let k = i + 1; k < O.length; k++) if (O[k].open && !isStar(O[k].t)) { hi = O[k].t; break; }
  const wrong = new Set(s.wrong[String(cell.t)] || []);
  const out = [];
  for (let n = 0; n < 12; n++) { const t = n * 2 + c; if (!seen.has(t) && t > lo && t < hi && !wrong.has(n)) out.push(n); }
  if (!seen.has(24 + c) && !wrong.has("S")) out.push("S");
  return out;
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function bestGuess(s, sd) {
  const O = s.rows[other(sd)];
  let best = null;
  O.forEach((cell, i) => {
    if (cell.open) return;
    const c = candidates(s, sd, i);
    // 별은 드물게만 말함(숫자 후보가 없을 때)
    const nums = c.filter((x) => x !== "S"), use = nums.length ? nums : c;
    if (use.length && (!best || use.length < best.c.length)) best = { i, c: use };
  });
  return best || { i: O.findIndex((x) => !x.open), c: [0] };
}
export function botAction(m, sd, level = "normal") {
  if (!m || m.phase !== "play" || !actorsOf(m).includes(sd)) return null;
  const s = stOf(m), P = s.rows[sd];
  const slotRand = () => Math.floor(Math.random() * (P.length + 1));
  switch (s.step) {
    case "setup": return apply(m, sd, "setup", slotRand());
    case "draw": { const cs = [0, 1].filter((c) => s.pool.some((t) => colr(t) === c)); return apply(m, sd, "draw", pick(cs)); }
    case "guess": {
      const b = level === "easy" && Math.random() < 0.4 ? (() => { const hid = s.rows[other(sd)].map((x, i) => (x.open ? -1 : i)).filter((i) => i >= 0); const i = pick(hid); return { i, c: candidates(s, sd, i) }; })() : bestGuess(s, sd);
      return apply(m, sd, "guess", { i: b.i, g: pick(b.c.length ? b.c : [0]) });
    }
    case "more": {
      const b = bestGuess(s, sd), lim = level === "hard" ? 3 : level === "easy" ? 1 : 2;
      return apply(m, sd, b.c.length <= lim ? "more" : "stop");
    }
    case "reveal": { const hid = P.map((x, i) => (x.open ? -1 : i)).filter((i) => i >= 0); return apply(m, sd, "reveal", pick(hid)); }
    case "slot": return apply(m, sd, "slot", slotRand());
  }
  return null;
}
// 시간이 지났을 때 대신 하기: 처음 별 자리·별 자리는 무작위, 더미는 무작위 색, 추측은 아무 숨은 타일에 아무 숫자, 한 번 더는 멈추기
export function randomAction(m, only) {
  if (!m || m.phase !== "play") return null;
  const who = actorsOf(m).filter((x) => !only || x === only);
  if (!who.length) return null;
  const sd = who[0], s = stOf(m), P = s.rows[sd];
  switch (s.step) {
    case "setup": return apply(m, sd, "setup", Math.floor(Math.random() * (P.length + 1)));
    case "draw": { const cs = [0, 1].filter((c) => s.pool.some((t) => colr(t) === c)); return apply(m, sd, "draw", pick(cs)); }
    case "guess": { const hid = s.rows[other(sd)].map((x, i) => (x.open ? -1 : i)).filter((i) => i >= 0); return apply(m, sd, "guess", { i: pick(hid), g: Math.floor(Math.random() * 12) }); }
    case "more": return apply(m, sd, "stop");
    case "reveal": { const hid = P.map((x, i) => (x.open ? -1 : i)).filter((i) => i >= 0); return apply(m, sd, "reveal", pick(hid)); }
    case "slot": return apply(m, sd, "slot", Math.floor(Math.random() * (P.length + 1)));
  }
  return null;
}

// ===== 그림 =====
export function tileHTML(t, o = {}) {
  const c = colr(t) ? "w" : "k";
  if (o.hide) return `<div class="nc-tile ${c} back ${o.cls || ""}" ${o.attr || ""}><b>?</b></div>`;
  const v = val(t), n = v === "S" ? "★" : v === 6 || v === 9 ? `<u>${v}</u>` : v;
  return `<div class="nc-tile ${c}${v === "S" ? " star" : ""} ${o.cls || ""}" ${o.attr || ""}><b>${n}</b></div>`;
}
// 줄 그림: mine = 내 줄(다 보임, 숨은 타일은 🔒), opp = 상대 줄(숨은 건 뒷면). 칸 버튼 data-ni="i"
export function rowHTML(row, o = {}) {
  let h = `<div class="nc-row${o.cls ? " " + o.cls : ""}">`;
  row.forEach((x, i) => {
    if (o.slots) h += `<button class="nc-slot" data-ns="${i}" type="button">＋</button>`;
    const cls = [o.mine && !x.open ? "secret" : "", x.open ? "open" : "", o.can && o.can(i, x) ? "can" : "", o.pick === i ? "pick" : "", o.flash === i ? "flash" : ""].join(" ");
    h += tileHTML(x.t, { hide: !o.mine && !x.open, cls, attr: `data-ni="${i}"` });
  });
  if (o.slots) h += `<button class="nc-slot" data-ns="${row.length}" type="button">＋</button>`;
  return h + "</div>";
}
// 숫자 고르기 판
export function padHTML() {
  return `<div class="nc-pad">${[...Array(12).keys()].map((n) => `<button class="nc-num" data-ng="${n}" type="button">${n === 6 || n === 9 ? `<u>${n}</u>` : n}</button>`).join("")}<button class="nc-num star" data-ng="S" type="button">★</button></div>`;
}
// 더미
export function poolHTML(s, can) {
  const n = [0, 1].map((c) => s.pool.filter((t) => colr(t) === c).length);
  return `<div class="nc-pool">${[0, 1].map((c) => `<button class="nc-heap ${c ? "w" : "k"}${can && n[c] ? " can" : ""}" data-nh="${c}" type="button" ${can && n[c] ? "" : "disabled"}>${tileHTML(c, { hide: true })}<span>${CNAME[c]} ${n[c]}장</span></button>`).join("")}</div>`;
}
