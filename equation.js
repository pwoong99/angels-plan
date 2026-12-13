// 수식 신호등 — 규칙 엔진·신호 계산·무작위 수식·AI (2명 대결)
// 「데블스 플랜: 데드 어게인」 결승 3회전 게임을 본뜸 (방송을 정리한 팬 자료 기준, 제곱(^)은 뺌)
// - 각자 9칸짜리 "참인 수식"을 몰래 정함: 0~9 + − × ÷ =, 등호는 딱 1개
//   기호를 연달아 쓰거나 맨 앞·맨 끝에 쓰면 안 됨, 0으로 시작하는 수(05 등) 안 됨, 곱셈 생략 안 됨
//   계산 순서는 ×·÷ 먼저, 그다음 +·− (중간 계산이 분수·음수여도 등식만 맞으면 됨)
// - 차례마다 둘이 함께 상대 수식을 추측(추측은 9칸만 채우면 됨, 참이 아니어도 됨) → 칸마다 신호
//   🟢 초록: 자리까지 맞음 / 🟡 노랑: 정답에 있는 문자지만 자리가 다름(몇 번 나오는지는 세지 않음) / 🔴 빨강: 정답에 없는 문자
// - 모든 칸이 초록이면 승리. 같은 차례에 둘 다 맞히면 재경기(새로 수식을 정함, 2번까지)
// - 엔젤스 플랜에서 정한 것: 10차례까지 못 맞히면 마지막 추측의 초록 개수로 승부(같으면 무승부)
// 저장: 기호는 + - * / = 한 글자로, 기록은 "추측,추측,..." 문자열 (배열 안의 배열 없음)
export const LEN = 9;
export const MAX_TURNS = 10;
export const MAX_REMATCH = 2;
export const WRITE_SEC = 120, GUESS_SEC = 90;
export const SIDES = ["a", "b"];
export const other = (s) => (s === "a" ? "b" : "a");
export const sidesOf = () => ["a", "b"];
export const OPS = "+-*/=";
export const KEYS = "0123456789+-*/=".split("");
export const SHOW = { "+": "+", "-": "−", "*": "×", "/": "÷", "=": "=" };
export const show = (s) => [...String(s || "")].map((c) => SHOW[c] || c).join("");
export const WHY_TEXT = { solve: "상대 수식을 맞혔어요", limit: "10차례 동안 못 맞혀서 초록 개수로 정했어요", "limit-draw": "10차례 동안 못 맞혔고 초록 개수도 같아요", rematch: "재경기도 같은 차례에 맞혀서 무승부", time: "라운드가 끝났어요" };
const isOp = (c) => OPS.includes(c);

// ----- 계산: 분수(분자/분모)로 정확하게 -----
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
const fr = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return [n / g, d / g]; };
// 등호 없는 식 하나를 계산(×÷ 먼저). 잘못되면 null
function evalExpr(s) {
  if (!s || isOp(s[0]) || isOp(s[s.length - 1])) return null;
  const toks = s.match(/\d+|[+\-*/]/g);
  if (!toks || toks.join("") !== s) return null;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], num = /^\d/.test(t);
    if (num !== (i % 2 === 0)) return null;                 // 수·기호가 번갈아
    if (num && t.length > 1 && t[0] === "0") return null;   // 0으로 시작하는 수
  }
  // ×÷ 먼저
  const terms = []; let cur = fr(Number(toks[0])), sign = 1;
  for (let i = 1; i < toks.length; i += 2) {
    const op = toks[i], v = Number(toks[i + 1]);
    if (op === "*") cur = fr(cur[0] * v, cur[1]);
    else if (op === "/") { if (v === 0) return null; cur = fr(cur[0], cur[1] * v); }
    else { terms.push([sign * cur[0], cur[1]]); sign = op === "+" ? 1 : -1; cur = fr(v); }
    if (!Number.isSafeInteger(cur[0]) || !Number.isSafeInteger(cur[1])) return null;
  }
  terms.push([sign * cur[0], cur[1]]);
  return terms.reduce((a, b) => fr(a[0] * b[1] + b[0] * a[1], a[1] * b[1]), [0, 1]);
}
// 9칸 수식 검사 → { ok, err }
export function check(s) {
  s = String(s || "");
  if (s.length !== LEN) return { ok: false, err: `9칸을 모두 채워요. (지금 ${s.length}칸)` };
  if ([...s].some((c) => !KEYS.includes(c))) return { ok: false, err: "쓸 수 없는 문자가 있어요." };
  const eqs = [...s].filter((c) => c === "=").length;
  if (eqs !== 1) return { ok: false, err: eqs ? "등호(=)는 딱 1개만 써요." : "등호(=)가 1개 있어야 해요." };
  if (isOp(s[0]) || isOp(s[LEN - 1])) return { ok: false, err: "맨 앞이나 맨 끝에는 기호를 쓸 수 없어요." };
  for (let i = 1; i < LEN; i++) if (isOp(s[i]) && isOp(s[i - 1])) return { ok: false, err: "기호를 두 개 연달아 쓸 수 없어요." };
  if (/(^|[+\-*/=])0\d/.test(s)) return { ok: false, err: "0으로 시작하는 수(예: 05)는 쓸 수 없어요." };
  const parts = s.split("=").map(evalExpr);
  if (parts.some((v) => !v)) return { ok: false, err: "계산할 수 없는 식이 있어요. (0으로 나누기 등)" };
  if (parts.some((v) => v[0] !== parts[0][0] || v[1] !== parts[0][1])) return { ok: false, err: "등호 양쪽의 값이 달라요. 참인 수식이어야 해요." };
  return { ok: true };
}
// 추측 검사: 9칸만 채우면 됨(참이 아니어도 됨)
export function checkGuess(s) {
  s = String(s || "");
  if (s.length !== LEN) return { ok: false, err: `9칸을 모두 채워요. (지금 ${s.length}칸)` };
  if ([...s].some((c) => !KEYS.includes(c))) return { ok: false, err: "쓸 수 없는 문자가 있어요." };
  return { ok: true };
}
// 신호: g(추측)과 s(정답) → "GYR..." 9글자 (G 초록 · Y 노랑 · R 빨강)
export function signal(g, s) {
  let out = "";
  for (let i = 0; i < LEN; i++) out += g[i] === s[i] ? "G" : s.includes(g[i]) ? "Y" : "R";
  return out;
}
export const greens = (sig) => [...sig].filter((c) => c === "G").length;

// ----- 무작위 수식: "식 = 수" 꼴. cons(칸마다 쓸 수 있는 문자 판단)를 지키는 것만 -----
const rnd = (n) => Math.floor(Math.random() * n);
function randLhs(len, okAt) {
  // 수·기호를 번갈아, 기호는 1~3개
  let s = "";
  for (let i = 0; i < len; i++) {
    const prevOp = i === 0 || isOp(s[i - 1]), last = i === len - 1;
    let pool;
    if (prevOp || last) pool = "0123456789";
    else pool = Math.random() < 0.38 ? "+-*/" : "0123456789";
    if (!prevOp && (s[i - 1] === "0") && !/\d/.test(s[i - 2] || "")) pool = "+-*/";   // 0 다음엔 숫자 금지(0으로 시작)
    if (prevOp && !last && Math.random() < 0.5) pool = "123456789";
    const opts = [...pool].filter((c) => okAt(i, c));
    if (!opts.length) return null;
    s += opts[rnd(opts.length)];
  }
  return s;
}
export function randomEquation(cons = null, tries = 20000) {
  const okAt = cons ? (i, c) => cons(i, c) : () => true;
  for (let t = 0; t < tries; t++) {
    const p = 4 + rnd(4);            // 등호 자리 4~7 → 오른쪽 수 1~4자리
    if (!okAt(p, "=")) continue;
    const lhs = randLhs(p, okAt);
    if (!lhs || !/[+\-*/]/.test(lhs)) continue;
    if (/(^|[+\-*/])0[*/]|[*/]0(?!\d)|[*/]1(?!\d)/.test(lhs)) continue;   // 0×, ×0, ÷1 같은 싱거운 식은 예시로 안 씀
    const v = evalExpr(lhs);
    if (!v || v[1] !== 1 || v[0] < 0) continue;
    const rhs = String(v[0]);
    if (rhs.length !== LEN - 1 - p) continue;
    let ok = true;
    for (let k = 0; k < rhs.length; k++) if (!okAt(p + 1 + k, rhs[k])) { ok = false; break; }
    if (!ok) continue;
    const s = lhs + "=" + rhs;
    if (check(s).ok) return s;
  }
  return null;
}
// 지금까지의 추측·신호와 맞는지(정답 후보인지)
export function consistent(s, hist) {
  return hist.every(([g, sig]) => signal(g, s) === sig);
}
// 추측·신호 기록으로 칸마다 쓸 수 있는 문자 판단 만들기
function consFrom(hist) {
  const fixed = Array(LEN).fill(""), not = Array.from({ length: LEN }, () => new Set()), absent = new Set();
  for (const [g, sig] of hist) for (let i = 0; i < LEN; i++) {
    if (sig[i] === "G") fixed[i] = g[i];
    else { not[i].add(g[i]); if (sig[i] === "R") absent.add(g[i]); }
  }
  return (i, c) => (fixed[i] ? c === fixed[i] : !not[i].has(c) && !absent.has(c));
}
// AI 추측: 기록과 맞는 수식을 찾음(못 찾으면 초록 칸만 지킨 수식, 그것도 못 찾으면 아무 수식)
export function aiGuess(hist, level = "normal") {
  const tries = level === "easy" ? 2 : level === "hard" ? 30 : 12;
  const cons = consFrom(hist);
  for (let t = 0; t < tries; t++) {
    const s = randomEquation(cons, 6000);
    if (s && consistent(s, hist)) return s;
  }
  const greensOnly = (i, c) => hist.every(([g, sig]) => sig[i] !== "G" || g[i] === c);
  return randomEquation(greensOnly, 20000) || randomEquation();
}

// ----- 대결 진행 -----
// 대결 문서: phase write(수식 정하기) → guess(추측) → done
//   sa·sb 비밀 수식, ga·gb 이번 차례 추측("-" = 시간 초과로 못 냄), ha·hb 지난 추측들(쉼표로 이음), turnNo 지금 차례(1부터)
export function newMatch(extra = {}) {
  return { v: "eq", sides: ["a", "b"], phase: "write", sa: "", sb: "", ga: "", gb: "", ha: "", hb: "", turnNo: 1, rematch: 0, step: 0, ...extra };
}
export const histOf = (m, side) => (m["h" + side] ? m["h" + side].split(",") : []);
// side가 낸 추측들과 그 신호(상대 수식 기준)
export function historyPairs(m, side) {
  const sec = m["s" + other(side)];
  return histOf(m, side).map((g) => [g, g === "-" ? "" : signal(g, sec)]);
}
export function actorsOf(m) {
  if (!m || m.phase === "done") return [];
  if (m.phase === "write") return SIDES.filter((s) => !m["s" + s]);
  return SIDES.filter((s) => !m["g" + s]);
}
export function applySecret(m, side, s) {
  if (!m || m.phase !== "write" || m["s" + side] || !check(s).ok) return null;
  const d = { ["s" + side]: s, step: (m.step || 0) + 1 };
  if (m["s" + other(side)]) d.phase = "guess";
  return d;
}
// 추측 내기(둘 다 내면 그 자리에서 신호를 열고 승부 판단)
export function applyGuess(m, side, g) {
  if (!m || m.phase !== "guess" || m["g" + side]) return null;
  if (g !== "-" && !checkGuess(g).ok) return null;
  const d = { ["g" + side]: g, step: (m.step || 0) + 1 };
  const o = other(side);
  if (m["g" + o]) Object.assign(d, resolve({ ...m, ...d }));
  return d;
}
function resolve(m) {
  const d = { ga: "", gb: "", turnNo: (m.turnNo || 1) + 1 };
  for (const s of SIDES) d["h" + s] = (m["h" + s] ? m["h" + s] + "," : "") + m["g" + s];
  const hit = SIDES.filter((s) => m["g" + s] !== "-" && m["g" + s] === m["s" + other(s)]);
  if (hit.length === 1) return { ...d, ...done(hit[0], "solve") };
  if (hit.length === 2) {
    if ((m.rematch || 0) >= MAX_REMATCH) return { ...d, ...done("", "rematch") };
    // 재경기: 처음부터 다시 수식 정하기
    return { phase: "write", sa: "", sb: "", ga: "", gb: "", ha: "", hb: "", turnNo: 1, rematch: (m.rematch || 0) + 1, last: { rematch: true, sa: m.sa, sb: m.sb } };
  }
  if ((m.turnNo || 1) >= MAX_TURNS) {
    const gA = m.ga === "-" ? 0 : greens(signal(m.ga, m.sb)), gB = m.gb === "-" ? 0 : greens(signal(m.gb, m.sa));
    return { ...d, ...(gA === gB ? done("", "limit-draw") : done(gA > gB ? "a" : "b", "limit")) };
  }
  return d;
}
function done(winner, why) {
  return { phase: "done", winner, why, ranks: winner ? { [winner]: 1, [other(winner)]: 2 } : { a: 1, b: 1 } };
}
export function forceFinish() { return { ...done("", "time"), forced: true }; }
export function outcomeOf(m, side) {
  if (!m || m.phase !== "done") return "";
  return !m.winner ? "draw" : m.winner === side ? "win" : "lose";
}
// 시간 초과: 수식을 못 정했으면 무작위 수식, 추측을 못 냈으면 이번 차례는 "-"(신호 없음)
export function randomAction(m, only) {
  if (!m || m.phase === "done") return null;
  const who = actorsOf(m).filter((s) => !only || s === only);
  if (!who.length) return null;
  return m.phase === "write" ? applySecret(m, who[0], randomEquation()) : applyGuess(m, who[0], "-");
}
export function botAction(m, side, level = "normal") {
  if (!m || m.phase === "done" || !actorsOf(m).includes(side)) return null;
  if (m.phase === "write") return applySecret(m, side, randomEquation());
  const hist = historyPairs(m, side).filter(([g]) => g !== "-");
  return applyGuess(m, side, aiGuess(hist, level));
}

// ----- 그림 -----
// 한 줄: 9칸 (sig가 있으면 색칠)
export function rowHTML(s, sig = "", o = {}) {
  let h = `<div class="eq-row${o.cls ? " " + o.cls : ""}">`;
  for (let i = 0; i < LEN; i++) {
    const c = s[i] || "", k = sig ? ({ G: "g", Y: "y", R: "r" })[sig[i]] : "";
    h += `<span class="eq-cell${k ? " " + k : ""}${c ? " full" : ""}${o.cursor === i ? " cur" : ""}">${c ? SHOW[c] || c : ""}</span>`;
  }
  return h + "</div>";
}
// 기록 표: 지난 추측 + (지금 입력 줄) + 남은 빈 줄
export function boardHTML(pairs, input = null, o = {}) {
  let h = `<div class="eq-board${o.small ? " small" : ""}">`;
  pairs.forEach(([g, sig], i) => { h += g === "-" ? `<div class="eq-row eq-skiprow"><span class="eq-skip">${i + 1}차례: 시간 초과로 못 냈어요</span></div>` : rowHTML(g, sig); });
  let n = pairs.length;
  if (input !== null && n < MAX_TURNS) { h += rowHTML(input, "", { cls: "eq-in", cursor: input.length < LEN ? input.length : -1 }); n++; }
  for (; n < (o.rows ?? MAX_TURNS); n++) h += rowHTML("", "", { cls: "eq-empty" });
  return h + "</div>";
}
// 키패드: 지금까지의 신호로 키 색(초록 > 노랑 > 빨강)
export function keypadHTML(pairs, o = {}) {
  const best = {};
  const rank = { G: 3, Y: 2, R: 1 };
  for (const [g, sig] of pairs) if (sig) for (let i = 0; i < LEN; i++) if ((rank[sig[i]] || 0) > (rank[best[g[i]]] || 0)) best[g[i]] = sig[i];
  const key = (c) => `<button class="eq-key${best[c] ? " " + ({ G: "g", Y: "y", R: "r" })[best[c]] : ""}" data-ek="${c}" type="button">${SHOW[c] || c}</button>`;
  return `<div class="eq-keys">
    <div class="eq-krow">${"1234567890".split("").map(key).join("")}</div>
    <div class="eq-krow">${"+-*/=".split("").map(key).join("")}<button class="eq-key wide" data-ek="back" type="button">⌫ 지우기</button></div>
    <div class="eq-krow">${o.dice ? `<button class="eq-key wide2" data-ek="dice" type="button">🎲 예시 수식</button>` : ""}<button class="btn primary eq-ok" data-ek="ok" type="button" ${o.ready ? "" : "disabled"}>${o.okText || "✅ 내기"}</button></div>
  </div>`;
}
