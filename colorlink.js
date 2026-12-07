// 컬러 링크 — 규칙 엔진·증명 검사·풀이 찾기·AI·판 그림 (2명 대결)
// 「데블스 플랜: 데드 어게인」 결승 2회전 게임을 본뜸 (방송을 정리한 팬 자료 기준)
// - 둘이 함께 쓰는 말: 14가지 색(A~N) × 2개. 9×9 판에는 처음부터 고정 말(검정 X·흰색 Y)이 2개씩 놓여 있음
// - 선공의 첫 차례는 말 1개, 그 뒤로는 차례마다 서로 다른 색 말 2개를 빈 칸에 놓음 (놓을 때는 풀 수 있는지 검사하지 않음 → 블러핑 가능)
// - 연결 조건: 같은 색 말 2개는 상하좌우로 이어진 길로 연결돼야 하고, 길은 양 끝 말을 포함해 6칸 이상,
//   모든 길은 서로 겹치거나 지나가면 안 됨(다른 말 칸도 못 지나감). 빈 칸은 남아도 됨
// - 내 차례에 말을 놓는 대신 「불가능 선언」(상대가 한 번이라도 놓은 뒤부터). 놓을 빈 칸이나 남은 색이 모자라면 꼭 선언
//   → 바로 전에 놓은 사람이 증명: 짝 없는 말의 짝을 빈 칸에 마저 놓고(길 끝에 놓임) 모든 색의 길을 그림
//   증명 성공 = 증명한 사람 승, 포기·시간 초과 = 선언한 사람 승
// Firestore에 배열 안의 배열을 넣지 않도록 판은 문자열, 증명한 길은 "A:1.2.3|B:..." 문자열로 저장
export const SIDES = ["a", "b"];
export const SIDE_NAMES = { a: "분홍", b: "파랑" };
export const other = (s) => (s === "a" ? "b" : "a");
export const MIN_LEN = 6;
export const PROOF_SEC = 180;          // 증명 시간 3분
export const MAX_TURNS = 80;           // 둘이 합쳐 80차례 동안 끝나지 않으면 무승부(판이 다 차기 전에 거의 끝남)
export const POOL = "ABCDEFGHIJKLMN".split("");
export const COLORS = {
  A: ["빨강", "#e53935"], B: ["주황", "#fb8c00"], C: ["노랑", "#fdd835"], D: ["연두", "#9ccc65"], E: ["초록", "#2e7d32"],
  F: ["청록", "#00897b"], G: ["하늘", "#4fc3f7"], H: ["파랑", "#1e63d6"], I: ["남색", "#283593"], J: ["보라", "#8e24aa"],
  K: ["분홍", "#f06292"], L: ["갈색", "#795548"], M: ["회색", "#9e9e9e"], N: ["살구", "#ffab91"],
  X: ["검정(고정)", "#222"], Y: ["흰색(고정)", "#fff"]
};
const DARK_TEXT = new Set(["C", "D", "G", "N", "Y", "M"]);
export const textColor = (k) => (DARK_TEXT.has(k) ? "#333" : "#fff");
// 판: 7×7 빈 판 / 9×9 고정 말 X·Y (팬 자료의 1라운드 판)
export const LAYOUTS = {
  7: { w: 7, h: 7, s: ".".repeat(49) },
  9: { w: 9, h: 9, s: [".........", ".X....Y..", ".........", ".Y.......", ".........", ".........", "..X......", ".........", "........."].join("") }
};
export const WHY_TEXT = { proof: "증명에 성공했어요", "proof-fail": "증명을 포기했어요", "proof-time": "증명 시간이 끝났어요", limit: "너무 오래 끌어서 무승부", time: "라운드가 끝났어요" };

export const isPiece = (ch) => /[A-NXY]/.test(ch);
export const isFixed = (ch) => ch === "X" || ch === "Y";
export const sidesOf = () => ["a", "b"];

export function newMatch(extra = {}) {
  const L = LAYOUTS[extra.size] || LAYOUTS[7];
  const first = extra.first || (Math.random() < 0.5 ? "a" : "b");
  return { v: "cl", sides: ["a", "b"], phase: "place", board: L.s, w: L.w, h: L.h, first, turn: first, turnNo: 0, step: 0, ...extra, first };
}
export const needCount = (m) => ((m.turnNo || 0) === 0 ? 1 : 2);
export function placedCount(board) {
  const n = {};
  for (const ch of board) if (isPiece(ch)) n[ch] = (n[ch] || 0) + 1;
  return n;
}
export const availColors = (board) => { const n = placedCount(board); return POOL.filter((k) => (n[k] || 0) < 2); };
export const emptyCount = (board) => [...board].filter((c) => c === ".").length;
export const canPlace = (m) => emptyCount(m.board) >= needCount(m) && availColors(m.board).length >= needCount(m);
export const canDeclare = (m) => m.phase === "place" && (m.turnNo || 0) >= 1;
export function actorsOf(m) {
  if (!m || m.phase === "done") return [];
  return m.phase === "proof" ? [m.prover] : [m.turn];
}
// 놓기: cells·colors 같은 길이(1 또는 2), 서로 다른 색, 빈 칸, 남은 색
export function applyPlace(m, side, cells, colors) {
  if (!m || m.phase !== "place" || m.turn !== side) return null;
  const need = needCount(m);
  if (cells.length !== need || colors.length !== need || new Set(cells).size !== need || new Set(colors).size !== need) return null;
  const left = placedCount(m.board), bd = m.board.split("");
  for (let k = 0; k < need; k++) {
    if (bd[cells[k]] !== "." || !POOL.includes(colors[k]) || (left[colors[k]] || 0) >= 2) return null;
    bd[cells[k]] = colors[k];
  }
  const d = { board: bd.join(""), turn: other(side), turnNo: (m.turnNo || 0) + 1, step: (m.step || 0) + 1, last: { cells: cells.join(","), colors: colors.join(""), by: side } };
  if (d.turnNo >= MAX_TURNS) Object.assign(d, done("", "limit"));
  return d;
}
export function applyDeclare(m, side) {
  if (!m || m.turn !== side || !canDeclare(m)) return null;
  return { phase: "proof", declarer: side, prover: other(side), step: (m.step || 0) + 1, last: { by: side, declare: true } };
}
export function applyProof(m, side, proof) {
  if (!m || m.phase !== "proof" || m.prover !== side) return null;
  const r = checkProof(m.board, m.w, m.h, decodePaths(proof));
  if (!r.ok) return null;
  return { ...done(side, "proof"), proof, step: (m.step || 0) + 1 };
}
export function applyGiveUp(m, side, why = "proof-fail") {
  if (!m || m.phase !== "proof" || (side && m.prover !== side)) return null;
  return { ...done(m.declarer, why), step: (m.step || 0) + 1 };
}
function done(winner, why) {
  return { phase: "done", winner, why, ranks: winner ? { [winner]: 1, [other(winner)]: 2 } : { a: 1, b: 1 } };
}
export function forceFinish() { return { ...done("", "time"), forced: true }; }
export function outcomeOf(m, side) {
  if (!m || m.phase !== "done") return "";
  return !m.winner ? "draw" : m.winner === side ? "win" : "lose";
}

// ===== 길(증명) =====
export const encodePaths = (P) => Object.keys(P).sort().map((k) => `${k}:${P[k].join(".")}`).join("|");
export function decodePaths(s) {
  const P = {};
  for (const part of String(s || "").split("|")) {
    const [k, v] = part.split(":");
    if (k && v) P[k] = v.split(".").map(Number);
  }
  return P;
}
// 판에 있는 색마다 말 위치
export function piecesOf(board) {
  const pos = {};
  for (let i = 0; i < board.length; i++) if (isPiece(board[i])) (pos[board[i]] = pos[board[i]] || []).push(i);
  return pos;
}
const adj = (a, b, w) => (Math.abs(a - b) === 1 && Math.floor(a / w) === Math.floor(b / w)) || Math.abs(a - b) === w;
// 증명 검사: 모든 색의 길이 규칙을 지키는지. 짝 없는 색은 길 끝 빈 칸에 짝이 놓임
// only = 그 색 하나만 검사(그리는 중 ✔ 표시용)
export function checkProof(board, w, h, P, only) {
  const pos = piecesOf(board), used = new Map();
  for (const k of only ? [only] : Object.keys(pos)) {
    const path = P[k], ps = pos[k];
    const nm = COLORS[k] ? COLORS[k][0] : k;
    if (!path || path.length < 2) return { ok: false, err: `${nm} 길이 없어요.`, color: k };
    if (path.length < MIN_LEN) return { ok: false, err: `${nm} 길이 ${path.length}칸이에요. 양 끝 말을 포함해 6칸 이상이어야 해요.`, color: k };
    const s = path[0], e = path[path.length - 1];
    if (ps.length === 2) {
      if (!((s === ps[0] && e === ps[1]) || (s === ps[1] && e === ps[0]))) return { ok: false, err: `${nm} 길이 두 말을 잇지 않아요.`, color: k };
    } else if (s !== ps[0] || board[e] !== ".") return { ok: false, err: `${nm} 길은 말에서 시작해 빈 칸(짝을 놓을 곳)에서 끝나야 해요.`, color: k };
    for (let i = 0; i < path.length; i++) {
      const c = path[i];
      if (!(c >= 0 && c < w * h)) return { ok: false, err: `${nm} 길이 판 밖으로 나갔어요.`, color: k };
      if (i > 0 && !adj(path[i - 1], c, w)) return { ok: false, err: `${nm} 길이 끊겼어요.`, color: k };
      const inner = i > 0 && i < path.length - 1, end = i === path.length - 1 && ps.length === 1;
      if ((inner || end) && board[c] !== ".") return { ok: false, err: `${nm} 길이 다른 말이나 막힌 칸을 지나가요.`, color: k };
      if (used.has(c)) return { ok: false, err: `${nm} 길과 ${COLORS[used.get(c)][0]} 길이 겹쳐요.`, color: k };
      used.set(c, k);
    }
  }
  return { ok: true };
}

// ===== 풀이 찾기 (AI·증명용) =====
// 모든 색을 잇는 길을 찾음. maxNodes를 넘으면 그만둠 → { paths, exhausted(끝까지 찾아봤는지) }
// 짝 없는 색은 길이 딱 6칸이면 충분함(더 긴 길도 앞 6칸만 쓰면 되니까)
export function solve(board, w, h, maxNodes = 40000) {
  const N = w * h, pos = piecesOf(board), occ = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (board[i] !== ".") occ[i] = 1;
  const nb = (i) => { const r = Math.floor(i / w), c = i % w, o = []; if (r > 0) o.push(i - w); if (r < h - 1) o.push(i + w); if (c > 0) o.push(i - 1); if (c < w - 1) o.push(i + 1); return o; };
  const md = (a, b) => Math.abs(Math.floor(a / w) - Math.floor(b / w)) + Math.abs((a % w) - (b % w));
  const tasks = Object.keys(pos).map((k) => ({ k, s: pos[k][0], t: pos[k].length === 2 ? pos[k][1] : -1 }));
  tasks.sort((x, y) => (x.t < 0) - (y.t < 0) || md(y.s, y.t) - md(x.s, x.t));
  let nodes = 0, over = false;
  const seen = new Int32Array(N); let mark = 0;
  // s에서 빈 칸을 따라 t까지 갈 수 있는지 (t = -1이면 빈 칸이 need개 이상 닿는지)
  function reach(s, t, need = 0) {
    mark++; const q = [s]; seen[s] = mark; let cnt = 0;
    while (q.length) {
      const x = q.pop();
      for (const y of nb(x)) {
        if (seen[y] === mark) continue;
        if (y === t) return true;
        if (occ[y]) continue;
        seen[y] = mark; cnt++; if (t < 0 && cnt >= need) return true; q.push(y);
      }
    }
    return false;
  }
  const out = {};
  function restOk(from) {
    for (let j = from; j < tasks.length; j++) { const T = tasks[j]; if (T.t >= 0 ? !reach(T.s, T.t) : !reach(T.s, -1, MIN_LEN - 1)) return false; }
    return true;
  }
  function run(ti) {
    if (ti === tasks.length) return true;
    const T = tasks[ti], path = [T.s];
    function ext(cur) {
      if (++nodes > maxNodes) { over = true; return false; }
      const len = path.length;
      const ns = nb(cur).sort((a, b) => (T.t >= 0 ? md(a, T.t) - md(b, T.t) : 0));
      for (const y of ns) {
        if (T.t >= 0 && y === T.t) {
          if (len + 1 < MIN_LEN) continue;
          path.push(y); out[T.k] = [...path];
          if (restOk(ti + 1) && run(ti + 1)) return true;
          path.pop(); delete out[T.k]; if (over) return false; continue;
        }
        if (occ[y]) continue;
        occ[y] = 1; path.push(y);
        let ok = false;
        if (T.t < 0 && len + 1 === MIN_LEN) { out[T.k] = [...path]; ok = restOk(ti + 1) && run(ti + 1); if (!ok) delete out[T.k]; }
        else if (T.t < 0 || reach(y, T.t)) ok = ext(y);
        if (ok) return true;
        occ[y] = 0; path.pop();
        if (over) return false;
      }
      return false;
    }
    return ext(T.s);
  }
  const found = restOk(0) && run(0);
  return { paths: found ? out : null, exhausted: !over };
}

// ===== AI =====
const pickN = (arr, n) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
function randomPlace(m) {
  const need = needCount(m), cols = pickN(availColors(m.board), need);
  const empt = []; for (let i = 0; i < m.board.length; i++) if (m.board[i] === ".") empt.push(i);
  return { cells: pickN(empt, need), colors: cols };
}
function withPlace(board, cells, colors) { const bd = board.split(""); cells.forEach((c, k) => { bd[c] = colors[k]; }); return bd.join(""); }
// 시간이 지났을 때 대신 하기: 놓기 차례면 아무 곳에나(놓을 수 없으면 선언), 증명 차례면 시간 초과
export function randomAction(m, only) {
  if (!m || m.phase === "done") return null;
  if (m.phase === "proof") return only && only !== m.prover ? null : applyGiveUp(m, null, "proof-time");
  if (only && only !== m.turn) return null;
  if (!canPlace(m)) return canDeclare(m) ? applyDeclare(m, m.turn) : { ...done("", "limit"), step: (m.step || 0) + 1 };
  const p = randomPlace(m);
  return applyPlace(m, m.turn, p.cells, p.colors);
}
// AI: 보통 이상은 지금 판을 풀 수 있는지 먼저 따져서, 못 찾으면 불가능 선언. 놓을 때는 자기가 증명할 수 있게 풀리는 자리만 고름
export function botAction(m, side, level = "normal") {
  if (!m || m.phase === "done") return null;
  if (m.phase === "proof") {
    if (m.prover !== side) return null;
    const r = solve(m.board, m.w, m.h, level === "easy" ? 30000 : 250000);
    return r.paths ? applyProof(m, side, encodePaths(r.paths)) : applyGiveUp(m, side);
  }
  if (m.turn !== side) return null;
  const budget = level === "easy" ? 3000 : level === "hard" ? 60000 : 20000;
  if (canDeclare(m)) {
    if (!canPlace(m)) return applyDeclare(m, side);
    const now = solve(m.board, m.w, m.h, budget);
    if (!now.paths && (now.exhausted || level !== "easy")) return applyDeclare(m, side);
  }
  if (!canPlace(m)) return { ...done("", "limit"), step: (m.step || 0) + 1 };
  let best = null, bestScore = -Infinity;
  const tries = level === "easy" ? 1 : level === "hard" ? 18 : 8;
  for (let t = 0; t < tries; t++) {
    const p = randomPlace(m);
    if (level === "easy") { best = p; break; }
    const bd = withPlace(m.board, p.cells, p.colors), r = solve(bd, m.w, m.h, budget / 2);
    if (!r.paths) continue;
    // 판이 빡빡할수록(빈 칸에 비해 색이 많을수록) 상대가 놓기 어려움
    const score = Object.keys(piecesOf(bd)).length * MIN_LEN / Math.max(1, emptyCount(bd)) + Math.random() * 0.2;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  if (!best) best = randomPlace(m);
  return applyPlace(m, side, best.cells, best.colors);
}

// ===== 그림 =====
// o: { pend: [{c, k}] 놓는 중, paths: {색: [칸]} 그리는 중 길, pick: 고른 색, small, active, last, err }
export function boardHTML(m, o = {}) {
  const w = m.w, N = m.w * m.h, pend = new Map((o.pend || []).map((p) => [p.c, p.k]));
  const pathOf = new Map(), ends = new Map();
  for (const [k, p] of Object.entries(o.paths || {})) p.forEach((c, i) => { pathOf.set(c, k); if (i === p.length - 1 && i > 0) ends.set(c, k); });
  const last = new Set(m.last && m.last.cells ? String(m.last.cells).split(",").map(Number) : []);
  let h = `<div class="cl-board${o.active ? " active" : ""}${o.small ? " small" : ""}" style="--cw:${w}">`;
  for (let i = 0; i < N; i++) {
    const ch = m.board[i], pk = pend.get(i), pp = pathOf.get(i);
    const cls = ["cl-cell"];
    if (ch === "#") cls.push("wall");
    if (last.has(i)) cls.push("last");
    let inner = "", style = "";
    if (pp) {
      cls.push("path"); style = `--pc:${COLORS[pp][1]}`;
      // 옆 칸과 이어지는 선
      const p = o.paths[pp], at = p.indexOf(i), dirs = [];
      for (const nb of [p[at - 1], p[at + 1]]) if (nb !== undefined) dirs.push(nb === i - w ? "u" : nb === i + w ? "d" : nb === i - 1 ? "l" : "r");
      inner += dirs.map((d) => `<i class="cl-ln ${d}"></i>`).join("");
    }
    const k = isPiece(ch) ? ch : pk || (ends.has(i) && ch === "." && o.partner && o.partner.has(ends.get(i)) ? ends.get(i) : "");
    if (k) inner += `<span class="cl-pc${pk ? " pend" : ""}${!isPiece(ch) && !pk ? " ghost" : ""}${o.pick === k ? " on" : ""}" style="--k:${COLORS[k][1]};color:${textColor(k)}">${k}</span>`;
    h += `<button class="${cls.join(" ")}" data-cc="${i}" type="button"${style ? ` style="${style}"` : ""}>${inner}</button>`;
  }
  return h + "</div>";
}
// 색 고르기 판: 남은 개수 표시. o.mode = "place" | "proof"(완성한 길 ✔)
export function trayHTML(board, o = {}) {
  const n = placedCount(board), list = o.mode === "proof" ? Object.keys(piecesOf(board)).sort() : POOL;
  return `<div class="cl-tray">${list.map((k) => {
    const left = isFixed(k) ? 0 : 2 - (n[k] || 0), done = o.done && o.done.has(k), used = o.used && o.used.has(k);
    const off = o.mode === "place" && (left <= 0 || used);
    return `<button class="cl-col${o.pick === k ? " on" : ""}${off ? " off" : ""}${done ? " done" : ""}" data-ck="${k}" type="button" ${off ? "disabled" : ""}>
      <span class="cl-pc" style="--k:${COLORS[k][1]};color:${textColor(k)}">${k}</span><small>${o.mode === "proof" ? (done ? "✔ 완성" : (n[k] === 1 ? "짝 놓기" : "잇기")) : `${left}개 남음`}</small></button>`;
  }).join("")}</div>`;
}
