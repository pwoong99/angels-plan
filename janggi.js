// 카드 장기 — 규칙 엔진과 판·카드 그림 (2명 대결)
// 「데블스 플랜: 데드 어게인」 결승 1회전 게임을 본뜸 (방송을 정리한 팬 자료 기준)
// - 판: 가로 5칸 × 세로 6칸. 각자 큰 말 1개 + 작은 말 3개
//     위쪽(a): 맨 윗줄 가운데 큰 말, 그 양옆과 바로 앞에 작은 말 / 아래쪽(b)은 거꾸로
// - 행마 카드 5장(둘 다 같음): 쥐(상하좌우 1칸) · 원숭이(주변 8칸) · 코끼리(대각선 1~2칸, 가운데가 막히면 못 감)
//                           기린(상하좌우 꼭 2칸, 뛰어넘음) · 말(날 일(日)자, 뛰어넘음)
// - 시작 전에 둘 다 카드 5장의 순서를 몰래 정함 → 첫 카드만 공개
//   내 차례: 공개된 내 카드의 행마로 내 말 하나(큰 말·작은 말 아무거나)를 움직임 → 다음 카드 공개
//   움직일 수 있는 말이 없으면 그 카드는 쓴 것으로 치고 차례가 넘어감
// - 선공은 5장을 모두 쓰고, 후공은 첫 묶음에서만 4장을 씀(5번째는 버림)
//   카드를 다 쓰면 그 자리에서 5장의 순서를 새로 정함(이때 상대는 기다림) → 그 뒤로는 둘 다 5장씩
// - 상대 말이 있는 칸으로 가면 잡음
// - 이기기: 상대 큰 말을 잡거나, 내 큰 말이 상대 큰 말의 시작 칸에 들어가면 승리
// Firestore에 배열 안의 배열을 넣지 않도록 판은 문자열(30칸), 카드 순서는 글자 5개로 저장
export const W = 5, H = 6, CELLS = W * H;
export const SIDES = ["a", "b"];
export const SIDE_NAMES = { a: "분홍", b: "파랑" };
export const other = (s) => (s === "a" ? "b" : "a");
export const sidesOf = () => ["a", "b"];
export const INIT = ".aAa." + "..a.." + "....." + "....." + "..b.." + ".bBb.";
export const HOME = { a: 2, b: 27 };          // 큰 말 시작 칸 (상대 큰 말이 들어오면 짐)
export const MAX_MOVES = 100;                  // 둘이 합쳐 100수(50수씩) 동안 승부가 안 나면 무승부
export const CARD_KEYS = ["r", "m", "e", "g", "h"];
export const CARDS = {
  r: { name: "쥐", em: "🐭", how: "상하좌우 1칸", d: [[1, 0], [-1, 0], [0, 1], [0, -1]] },
  m: { name: "원숭이", em: "🐵", how: "주변 8칸 중 1칸", d: [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] },
  e: { name: "코끼리", em: "🐘", how: "대각선 1~2칸 (가운데가 막히면 2칸은 못 가요)", d: [[1, 1], [1, -1], [-1, 1], [-1, -1], [2, 2], [2, -2], [-2, 2], [-2, -2]] },
  g: { name: "기린", em: "🦒", how: "상하좌우 꼭 2칸 (뛰어넘어요)", d: [[2, 0], [-2, 0], [0, 2], [0, -2]] },
  h: { name: "말", em: "🐴", how: "날 일(日)자 (뛰어넘어요)", d: [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]] }
};

export const ownerOf = (ch) => (ch === "a" || ch === "A" ? "a" : ch === "b" || ch === "B" ? "b" : "");
export const isBig = (ch) => ch === "A" || ch === "B";
export const orderOk = (o) => typeof o === "string" && o.length === 5 && new Set(o).size === 5 && [...o].every((c) => CARD_KEYS.includes(c));
export const firstOf = (m) => (m && m.first) || "a";

// 새 판: first = 선공. 둘 다 카드 순서 정하기부터
export function newMatch(extra = {}) {
  const first = extra.first || (Math.random() < 0.5 ? "a" : "b");
  return {
    v: "jg", sides: ["a", "b"], phase: "arrange", board: INIT, first, turn: first,
    moveNo: 0, step: 0, oa: "", ob: "", ua: 0, ub: 0,
    ca: first === "a" ? 5 : 4, cb: first === "b" ? 5 : 4, ...extra, first
  };
}

// 지금 공개된 카드 (순서를 아직 안 정했으면 "")
export function curCard(m, side) {
  const o = m["o" + side] || "", u = m["u" + side] || 0, cap = m["c" + side] || 5;
  return o && u < cap ? o[u] : "";
}
// 카드 순서를 정해야 하는 쪽 (둘 다면 둘 다)
export function needArrange(m) {
  if (!m || m.phase === "done") return [];
  return SIDES.filter((s) => !m["o" + s]);
}
// 지금 행동해야 하는 쪽: 순서를 정할 사람이 있으면 그 사람(들), 아니면 차례인 사람
export function actorsOf(m) {
  if (!m || m.phase === "done") return [];
  const need = needArrange(m);
  return need.length ? need : [m.turn];
}

// 말 하나가 그 카드로 갈 수 있는 칸
export function dests(board, i, card) {
  const C = CARDS[card];
  if (!C) return [];
  const r = Math.floor(i / W), c = i % W, me = ownerOf(board[i]), out = [];
  for (const [dr, dc] of C.d) {
    const rr = r + dr, cc = c + dc;
    if (rr < 0 || rr >= H || cc < 0 || cc >= W) continue;
    if (card === "e" && Math.abs(dr) === 2 && board[(r + dr / 2) * W + c + dc / 2] !== ".") continue;
    const j = rr * W + cc;
    if (ownerOf(board[j]) === me) continue;
    out.push(j);
  }
  return out;
}
export function legalMoves(m, side, card = curCard(m, side), board = m.board) {
  const out = [];
  if (!card) return out;
  for (let i = 0; i < CELLS; i++) if (ownerOf(board[i]) === side) for (const t of dests(board, i, card)) out.push({ from: i, to: t });
  return out;
}
export const canPlay = (m) => !!(m && m.phase === "play" && m.oa && m.ob);

// 카드 다 쓴 뒤 처리(공통): 쓴 장 수 +1, 다 쓰면 순서를 비워서 새로 정하게 함
function useCard(m, side, d) {
  const u = (m["u" + side] || 0) + 1, cap = m["c" + side] || 5;
  if (u >= cap) { d["o" + side] = ""; d["u" + side] = 0; d["c" + side] = 5; }
  else d["u" + side] = u;
}

// 순서 정하기
export function applyArrange(m, side, order) {
  if (!m || m.phase === "done" || m["o" + side] || !orderOk(order)) return null;
  const d = { ["o" + side]: order, ["u" + side]: 0, step: (m.step || 0) + 1 };
  if (m.phase === "arrange" && m["o" + other(side)]) d.phase = "play";
  return d;
}
// 말 움직이기
export function applyMove(m, side, from, to) {
  if (!canPlay(m) || m.turn !== side) return null;
  const card = curCard(m, side);
  if (ownerOf(m.board[from]) !== side || !dests(m.board, from, card).includes(to)) return null;
  const bd = m.board.split(""), pc = bd[from], cap = bd[to];
  bd[to] = pc; bd[from] = ".";
  const d = { board: bd.join(""), turn: other(side), moveNo: (m.moveNo || 0) + 1, step: (m.step || 0) + 1,
    last: { f: from, t: to, by: side, card, cap: cap !== "." ? cap : "" } };
  useCard(m, side, d);
  let why = "";
  if (isBig(cap)) why = "capture";
  else if (isBig(pc) && to === HOME[other(side)]) why = "home";
  if (why) Object.assign(d, done(side, why));
  else if (d.moveNo >= MAX_MOVES) Object.assign(d, done("", "limit"));
  return d;
}
// 움직일 수 있는 말이 없을 때: 카드만 쓰고 넘김
export function applyPass(m, side) {
  if (!canPlay(m) || m.turn !== side || legalMoves(m, side).length) return null;
  const card = curCard(m, side);
  const d = { turn: other(side), moveNo: (m.moveNo || 0) + 1, step: (m.step || 0) + 1, last: { f: -1, t: -1, by: side, card, pass: true, cap: "" } };
  useCard(m, side, d);
  if (d.moveNo >= MAX_MOVES) Object.assign(d, done("", "limit"));
  return d;
}
function done(winner, why) {
  const ranks = winner ? { [winner]: 1, [other(winner)]: 2 } : { a: 1, b: 1 };
  return { phase: "done", winner, why, ranks };
}
// 선생님이 라운드를 끝냈을 때: 아직 승부가 안 났으면 무승부
export function forceFinish() { return { ...done("", "time"), forced: true }; }
export function outcomeOf(m, side) {
  if (!m || m.phase !== "done") return "";
  return !m.winner ? "draw" : m.winner === side ? "win" : "lose";
}
export const WHY_TEXT = { capture: "큰 말을 잡았어요", home: "큰 말이 상대 시작 칸에 들어갔어요", limit: "100수 동안 승부가 안 났어요", time: "라운드가 끝났어요" };

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const randomOrder = () => shuffle([...CARD_KEYS]).join("");

// 시간이 지났을 때 대신 하기: 순서 정할 사람이 있으면 무작위 순서, 아니면 무작위 한 수(못 움직이면 넘김)
export function randomAction(m, only) {
  if (!m || m.phase === "done") return null;
  const need = needArrange(m).filter((s) => !only || s === only);
  if (need.length) return applyArrange(m, need[0], randomOrder());
  if (needArrange(m).length || (only && m.turn !== only)) return null;
  const mv = legalMoves(m, m.turn);
  if (!mv.length) return applyPass(m, m.turn);
  const x = mv[Math.floor(Math.random() * mv.length)];
  return applyMove(m, m.turn, x.from, x.to);
}

// ===== AI (혼자 연습·짝이 없는 학생의 상대) =====
// 쉬움: 이기는 수만 보고 나머지는 무작위 / 보통·어려움: 상대가 다음에 쓸(공개된) 카드로 내 큰 말이 위험한지 따짐
function bigAt(board, side) { return board.indexOf(side === "a" ? "A" : "B"); }
function threatened(board, side, oppCard) {
  // 상대가 oppCard로 내 큰 말을 잡거나 내 시작 칸에 들어올 수 있는지
  if (!oppCard) return false;
  const o = other(side), myBig = bigAt(board, side);
  for (let i = 0; i < CELLS; i++) {
    if (ownerOf(board[i]) !== o) continue;
    for (const t of dests(board, i, oppCard)) if (t === myBig || (isBig(board[i]) && t === HOME[side])) return true;
  }
  return false;
}
function attacked(board, cell, side, oppCard) {
  if (!oppCard) return false;
  const o = other(side);
  for (let i = 0; i < CELLS; i++) if (ownerOf(board[i]) === o && dests(board, i, oppCard).includes(cell)) return true;
  return false;
}
export function botAction(m, side, level = "normal") {
  if (!m || m.phase === "done") return null;
  if (!m["o" + side]) return applyArrange(m, side, randomOrder());
  if (!canPlay(m) || m.turn !== side) return null;
  const mv = legalMoves(m, side);
  if (!mv.length) return applyPass(m, side);
  const oppCard = curCard(m, other(side));
  const goal = HOME[other(side)];
  let best = null, bestScore = -Infinity;
  for (const x of mv) {
    const bd = m.board.split(""), pc = bd[x.from], cap = bd[x.to];
    bd[x.to] = pc; bd[x.from] = ".";
    const b2 = bd.join("");
    let s = Math.random() * (level === "easy" ? 40 : 6);
    if (isBig(cap) || (isBig(pc) && x.to === goal)) s += 10000;
    if (level !== "easy") {
      if (threatened(b2, side, oppCard)) s -= 5000;
      if (cap) s += 60;
      if (attacked(b2, x.to, side, oppCard)) s -= isBig(pc) ? 4000 : 35;
      if (isBig(pc)) { const r0 = Math.floor(x.from / W), r1 = Math.floor(x.to / W), gr = Math.floor(goal / W); s += (Math.abs(r0 - gr) - Math.abs(r1 - gr)) * (level === "hard" ? 12 : 6); }
      else { const r0 = Math.floor(x.from / W), r1 = Math.floor(x.to / W), gr = Math.floor(goal / W); s += (Math.abs(r0 - gr) - Math.abs(r1 - gr)) * 3; }
    }
    if (s > bestScore) { bestScore = s; best = x; }
  }
  return applyMove(m, side, best.from, best.to);
}

// ===== 그림 (HTML 문자열) =====
// 판: 나(me)를 아래쪽에 보이도록 a쪽 사람은 판을 뒤집어서 그림. 칸 버튼에 data-jc="칸 번호"
export function boardHTML(m, me, o = {}) {
  const flip = me === "a", sel = o.sel ?? -1, dst = new Set(o.dests || []);
  const last = m.last && m.last.f >= 0 ? m.last : null;
  let h = `<div class="jg-board${o.active ? " active" : ""}${o.small ? " small" : ""}">`;
  for (let k = 0; k < CELLS; k++) {
    const i = flip ? CELLS - 1 - k : k, ch = m.board[i], ow = ownerOf(ch);
    const cls = ["jg-cell"];
    if ((Math.floor(i / W) + (i % W)) % 2) cls.push("alt");
    if (i === sel) cls.push("sel");
    if (dst.has(i)) cls.push(ch !== "." ? "dst cap" : "dst");
    if (last && (i === last.f || i === last.t)) cls.push("last");
    const homeOf = i === HOME.a ? "a" : i === HOME.b ? "b" : "";
    if (homeOf && ch === ".") cls.push("home", "home-" + homeOf);
    const pc = ow ? `<span class="jg-pc side-${ow}${isBig(ch) ? " big" : ""}${ow === me ? " mine" : ""}">${isBig(ch) ? "👑" : ""}</span>` : (homeOf ? `<span class="jg-x">${homeOf === me ? "🏠" : "🏁"}</span>` : "");
    h += `<button class="${cls.join(" ")}" data-jc="${i}" type="button">${pc}</button>`;
  }
  return h + "</div>";
}
// 카드 한 장 (행마 그림 포함). st: cur(지금 카드) / used(쓴 카드) / off(이번 묶음에서 버림) / back(뒷면)
export function cardHTML(key, st = "", extra = "") {
  if (st === "back") return `<div class="jg-card back"><span class="jg-cback">?</span></div>`;
  const C = CARDS[key];
  if (!C) return `<div class="jg-card empty"></div>`;
  return `<div class="jg-card ${st}" ${extra}><span class="jg-em">${C.em}</span><b>${C.name}</b>${patHTML(key)}</div>`;
}
// 행마 그림: 5×5 칸 가운데에 말, 갈 수 있는 칸에 점
export function patHTML(key) {
  const C = CARDS[key], set = new Set(C.d.map(([r, c]) => (r + 2) * 5 + (c + 2)));
  let h = `<span class="jg-pat">`;
  for (let k = 0; k < 25; k++) h += `<i class="${k === 12 ? "me" : set.has(k) ? "go" : ""}"></i>`;
  return h + `</span>`;
}
// 내 카드 줄: 순서대로 5장 (쓴 카드는 흐리게, 지금 카드는 강조)
export function myCardsHTML(m, side) {
  const o = m["o" + side] || "", u = m["u" + side] || 0, cap = m["c" + side] || 5;
  if (!o) return "";
  return `<div class="jg-cards">${[...o].map((k, i) => cardHTML(k, i < u ? "used" : i === u ? "cur" : i >= cap ? "off" : "")).join("")}</div>`;
}
// 상대 카드 줄: 지금 공개된 카드만 앞면, 나머지는 뒷면
export function oppCardsHTML(m, side) {
  const o = m["o" + side] || "", u = m["u" + side] || 0, cap = m["c" + side] || 5;
  if (!o) return `<div class="jg-cards opp">${[0, 1, 2, 3, 4].map(() => cardHTML("", "back")).join("")}</div>`;
  return `<div class="jg-cards opp">${[...o].map((k, i) => (i < u ? `<div class="jg-card used gone"></div>` : i === u ? cardHTML(k, "cur") : i >= cap ? `<div class="jg-card off gone"></div>` : cardHTML("", "back"))).join("")}</div>`;
}
// 순서 정하기 화면: 고른 순서(pick) + 남은 카드 버튼(data-jk)
export function arrangeHTML(pick, note = "") {
  const slots = [0, 1, 2, 3, 4].map((i) => (pick[i] ? cardHTML(pick[i], "picked", `data-jk="${pick[i]}"`).replace("<b>", `<small class="jg-no">${i + 1}</small><b>`) : `<div class="jg-card slot"><small class="jg-no">${i + 1}</small></div>`)).join("");
  const left = CARD_KEYS.filter((k) => !pick.includes(k)).map((k) => cardHTML(k, "pick", `data-jk="${k}"`)).join("");
  return `<div class="jg-arrange"><div class="jg-cards slots">${slots}</div>${note ? `<p class="jg-note">${note}</p>` : ""}<div class="jg-cards pickable">${left}</div></div>`;
}
