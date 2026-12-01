// 비밀 코드 — 단서로 카드 중 정답 카드 몇 장을 찾는 추리 퍼즐 (데블스 플랜 시즌3 유배지 매치 「비밀 코드」를 본뜸)
// 카드: 알파벳 A~ (숫자 = 알파벳 순서 1~), 색 5가지·모양 5가지가 하나씩. 색·모양마다 장수가 다름
// 문제는 정답이 단 하나가 될 때까지 단서를 더해서 만듦. 같은 씨앗(seed)이면 어디서 만들어도 같은 문제

export const CODE_COLORS = [
  { k: "red", n: "빨강", c: "#ef4444" }, { k: "blue", n: "파랑", c: "#3b82f6" }, { k: "green", n: "초록", c: "#16a34a" },
  { k: "yellow", n: "노랑", c: "#eab308" }, { k: "purple", n: "보라", c: "#a855f7" }
];
export const CODE_SHAPES = [
  { k: "circle", n: "동그라미", s: "●" }, { k: "tri", n: "세모", s: "▲" }, { k: "square", n: "네모", s: "■" },
  { k: "star", n: "별", s: "★" }, { k: "heart", n: "하트", s: "♥" }
];
// 단계: deck = 카드 수, pick = 정답 카드 수, show = 색·모양 장수 알려 주기, types = 쓸 단서
// 연습 1·2는 숫자가 작고 덧셈·개수 단서만 → 학생 혼자 연습용, 1~3단계는 방송처럼 26장에서 4장
export const CODE_LEVELS = [
  { name: "연습 1", tut: true, desc: "카드 12장 · 3장 찾기 · 덧셈", deck: 12, pick: 3, show: true, counts: [4, 3, 2, 2, 1], types: { sum: 3, has: 3, rankAttr: 3, rankLt: 2 } },
  { name: "연습 2", tut: true, desc: "카드 16장 · 4장 찾기 · 덧셈", deck: 16, pick: 4, show: true, counts: [5, 4, 3, 2, 2], types: { sum: 3, has: 2, rankAttr: 3, rankLt: 2, pairSum: 2, kinds: 1 } },
  { name: "1단계", desc: "26장 · 4장 · 장수 알려 줌", deck: 26, pick: 4, show: true, counts: [8, 6, 5, 4, 3], types: { sum: 3, has: 2, kinds: 2, rankAttr: 3, pairSum: 3 } },
  { name: "2단계", desc: "26장 · 4장 · 차·많은 편 단서", deck: 26, pick: 4, show: false, counts: [8, 6, 5, 4, 3], types: { sum: 2, kinds: 2, rankAttr: 3, pairSum: 2, pairDiff: 3, many: 2 } },
  { name: "3단계", desc: "26장 · 4장 · 곱·차·순위 단서", deck: 26, pick: 4, show: false, counts: [8, 6, 5, 4, 3], types: { sum: 1, kinds: 2, rankAttr: 3, rankNot: 2, pairDiff: 3, pairProd: 3, many: 3 } }
];
export const letterOf = (i) => String.fromCharCode(65 + i);
// 받침에 맞춰 "이에요/예요" (숫자는 읽는 소리로)
function iyeyo(w) {
  w = String(w);
  const ch = w[w.length - 1];
  let bat;
  if (/[0-9]/.test(ch)) bat = "0136780".includes(ch) && !(ch === "0" && false);
  else { const c = ch.charCodeAt(0) - 0xac00; bat = c >= 0 && c <= 11171 && c % 28 !== 0; }
  return bat ? "이에요" : "예요";
}
const ga = (w) => { const c = String(w).slice(-1).charCodeAt(0) - 0xac00; return c >= 0 && c % 28 !== 0 ? "이" : "가"; };

// 글자열 → 늘 같은 난수열
export function codeRandom(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const RANK = (pick) => (pick === 3 ? ["가장 작은", "가운데", "가장 큰"] : ["가장 작은", "두 번째로 작은", "두 번째로 큰", "가장 큰"]);

function combos(n, k) {
  const out = [], cur = [];
  const go = (s) => { if (cur.length === k) { out.push([...cur]); return; } for (let i = s; i < n; i++) { cur.push(i); go(i + 1); cur.pop(); } };
  go(0);
  return out;
}
const COMBO_CACHE = {};

// 단서 하나 만들기: answer(정답 카드 번호, 작은 순)에 맞는 단서를 무작위로
function makeClue(type, L, cards, ans, rnd) {
  const R = RANK(L.pick), pickR = () => Math.floor(rnd() * L.pick);
  const num = (i) => cards[i].num;
  const attr = () => (rnd() < 0.5 ? "color" : "shape");
  const nameOf = (a, v) => (a === "color" ? CODE_COLORS[v].n : CODE_SHAPES[v].n);
  switch (type) {
    case "sum": { const s = ans.reduce((t, i) => t + num(i), 0); return { t: "sum", v: s }; }
    case "has": { const a = attr(), v = cards[ans[Math.floor(rnd() * ans.length)]][a], n = ans.filter((i) => cards[i][a] === v).length;
      return { t: "has", a, v, n }; }
    case "kinds": { const a = attr(), n = new Set(ans.map((i) => cards[i][a])).size;
      return { t: "kinds", a, n }; }
    case "rankAttr": { const r = pickR(), a = attr(), v = cards[ans[r]][a];
      return { t: "rankAttr", r, a, v }; }
    case "rankNot": { const r = pickR(), a = attr(); const others = [0, 1, 2, 3, 4].filter((x) => x !== cards[ans[r]][a]); const v = others[Math.floor(rnd() * others.length)];
      return { t: "rankNot", r, a, v }; }
    case "rankLt": { const r = pickR(), x = num(ans[r]); const lt = rnd() < 0.5; const b = lt ? x + 1 + Math.floor(rnd() * 3) : Math.max(1, x - 1 - Math.floor(rnd() * 3));
      if (!lt && b >= x) return null;
      return { t: "rankLt", r, lt, b }; }
    case "pairSum": case "pairDiff": case "pairProd": {
      let i = pickR(), j = pickR(); if (i === j) j = (i + 1) % L.pick; if (i > j) [i, j] = [j, i];
      const a = num(ans[i]), b = num(ans[j]);
      const v = type === "pairSum" ? a + b : type === "pairDiff" ? b - a : a * b;
      const op = type === "pairSum" ? "숫자를 더하면" : type === "pairDiff" ? "숫자 차이는" : "숫자를 곱하면";
      return { t: type, i, j, v };
    }
    case "many": { const r = pickR(), a = attr(); const v = cards[ans[r]][a]; const cnt = cards.filter((c) => c[a] === v).length;
      const sorted = [...new Set(cards.map((c) => c[a]))].map((x) => cards.filter((c) => c[a] === x).length).sort((p, q) => q - p);
      if (cnt === sorted[2]) return null;   // 가운데(5장)는 많지도 적지도 않음
      const many = cnt >= sorted[1];
      return { t: "many", r, a, many }; }
  }
  return null;
}
// 단서 글자 (pick = 정답 카드 수)
export function clueText(c, pick) {
  const R = RANK(pick), A = c.a === "color" ? "색" : "모양";
  const nameOf = (a, v) => (a === "color" ? CODE_COLORS[v].n : CODE_SHAPES[v].n);
  switch (c.t) {
    case "sum": return `${pick}장의 숫자를 모두 더하면 <b>${c.v}</b>${iyeyo(c.v)}.`;
    case "has": return `${nameOf(c.a, c.v)}${c.a === "color" ? "" : " 모양"} 카드가 <b>${c.n}장</b> 있어요.`;
    case "kinds": return `${pick}장에 쓰인 ${A}은 <b>${c.n}가지</b>예요.`;
    case "rankAttr": return `${R[c.r]} 카드의 ${A}은 <b>${nameOf(c.a, c.v)}</b>${iyeyo(nameOf(c.a, c.v))}.`;
    case "rankNot": return `${R[c.r]} 카드의 ${A}은 ${nameOf(c.a, c.v)}${ga(nameOf(c.a, c.v))} <b>아니에요</b>.`;
    case "rankLt": return `${R[c.r]} 카드의 숫자는 ${c.b}보다 <b>${c.lt ? "작아요" : "커요"}</b>.`;
    case "pairSum": case "pairDiff": case "pairProd": {
      const op = c.t === "pairSum" ? "숫자를 더하면" : c.t === "pairDiff" ? "숫자 차이는" : "숫자를 곱하면";
      return `${R[c.i]} 카드와 ${R[c.j]} 카드의 ${op} <b>${c.v}</b>${iyeyo(c.v)}.`;
    }
    case "many": return `${R[c.r]} 카드의 ${A}은 전체 카드 중 장수가 <b>${c.many ? "많은 편" : "적은 편"}</b>이에요. (${c.many ? "가장 많은 두 가지" : "가장 적은 두 가지"} 중 하나)`;
  }
  return "";
}
// 문제 ↔ 짧은 글자 (미리 만든 문제 모음 code_pool.js에 저장)
// "카드(색숫자모양숫자 × 장수)|정답 글자|단서;단서…", 단서 = 종류,값,…  (a: 0 색 · 1 모양)
const CT = { sum: "S", has: "H", kinds: "K", rankAttr: "A", rankNot: "N", rankLt: "L", pairSum: "P", pairDiff: "D", pairProd: "X", many: "M" };
const TC = Object.fromEntries(Object.entries(CT).map(([k, v]) => [v, k]));
const ab = (a) => (a === "color" ? 0 : 1), ba = (x) => (Number(x) ? "shape" : "color");
function encClue(c) {
  switch (c.t) {
    case "sum": return ["S", c.v];
    case "has": return ["H", ab(c.a), c.v, c.n];
    case "kinds": return ["K", ab(c.a), c.n];
    case "rankAttr": case "rankNot": return [CT[c.t], c.r, ab(c.a), c.v];
    case "rankLt": return ["L", c.r, c.lt ? 1 : 0, c.b];
    case "pairSum": case "pairDiff": case "pairProd": return [CT[c.t], c.i, c.j, c.v];
    case "many": return ["M", c.r, ab(c.a), c.many ? 1 : 0];
  }
}
function decClue(s) {
  const f = s.split(","), t = TC[f[0]], n = f.slice(1).map(Number);
  switch (t) {
    case "sum": return { t, v: n[0] };
    case "has": return { t, a: ba(n[0]), v: n[1], n: n[2] };
    case "kinds": return { t, a: ba(n[0]), n: n[1] };
    case "rankAttr": case "rankNot": return { t, r: n[0], a: ba(n[1]), v: n[2] };
    case "rankLt": return { t, r: n[0], lt: !!n[1], b: n[2] };
    case "pairSum": case "pairDiff": case "pairProd": return { t, i: n[0], j: n[1], v: n[2] };
    case "many": return { t, r: n[0], a: ba(n[1]), many: !!n[2] };
  }
}
export function encodeCodeProblem(pz) {
  return pz.cards.map((c) => `${c.color}${c.shape}`).join("") + "|" + codeStr(pz.ans) + "|" + pz.clues.map((c) => encClue(c).join(",")).join(";");
}
export function decodeCodeProblem(lv, str) {
  const L = CODE_LEVELS[lv] || CODE_LEVELS[0];
  const [cs, as, ls] = str.split("|");
  const cards = [];
  for (let i = 0; i < cs.length; i += 2) cards.push({ num: i / 2 + 1, color: Number(cs[i]), shape: Number(cs[i + 1]) });
  const counts = { color: [0, 0, 0, 0, 0], shape: [0, 0, 0, 0, 0] };
  cards.forEach((c) => { counts.color[c.color]++; counts.shape[c.shape]++; });
  const clues = ls.split(";").map(decClue).map((c) => ({ ...c, text: clueText(c, L.pick) }));
  return { lv, cards, ans: codeParse(as), clues, counts, show: L.show, pick: L.pick };
}
// 단서가 조합(작은 순 카드 번호)에 맞는지
export function clueOk(c, cards, combo) {
  const num = (i) => cards[i].num;
  switch (c.t) {
    case "sum": return combo.reduce((t, i) => t + num(i), 0) === c.v;
    case "has": return combo.filter((i) => cards[i][c.a] === c.v).length === c.n;
    case "kinds": return new Set(combo.map((i) => cards[i][c.a])).size === c.n;
    case "rankAttr": return cards[combo[c.r]][c.a] === c.v;
    case "rankNot": return cards[combo[c.r]][c.a] !== c.v;
    case "rankLt": return c.lt ? num(combo[c.r]) < c.b : num(combo[c.r]) > c.b;
    case "pairSum": return num(combo[c.i]) + num(combo[c.j]) === c.v;
    case "pairDiff": return num(combo[c.j]) - num(combo[c.i]) === c.v;
    case "pairProd": return num(combo[c.i]) * num(combo[c.j]) === c.v;
    case "many": {
      const v = cards[combo[c.r]][c.a], cnt = cards.filter((x) => x[c.a] === v).length;
      const sorted = [...new Set(cards.map((x) => x[c.a]))].map((x) => cards.filter((y) => y[c.a] === x).length).sort((p, q) => q - p);
      return c.many ? cnt >= sorted[1] : cnt <= sorted[3];
    }
  }
  return false;
}
// 문제 만들기: { lv, cards:[{num, color, shape}], ans:[번호…], clues:[…], counts:{color:[…], shape:[…]} }
export function makeCodeProblem(lv, seed) {
  const L = CODE_LEVELS[lv] || CODE_LEVELS[0];
  for (let attempt = 0; attempt < 40; attempt++) {
    const rnd = codeRandom(seed + "#" + attempt);
    const colorBag = shuffle(L.counts.flatMap((n, k) => Array(n).fill(k)), rnd);
    const ckeys = shuffle([0, 1, 2, 3, 4], rnd), skeys = shuffle([0, 1, 2, 3, 4], rnd);
    const shapeBag = shuffle(L.counts.flatMap((n, k) => Array(n).fill(k)), rnd);
    const cards = Array.from({ length: L.deck }, (_, i) => ({ num: i + 1, color: ckeys[colorBag[i]], shape: skeys[shapeBag[i]] }));
    const ans = shuffle([...Array(L.deck).keys()], rnd).slice(0, L.pick).sort((a, b) => a - b);
    const key = L.deck + "," + L.pick;
    const all = COMBO_CACHE[key] || (COMBO_CACHE[key] = combos(L.deck, L.pick));
    const bag = Object.entries(L.types).flatMap(([t, w]) => Array(w).fill(t));
    let cand = all, clues = [];
    for (let k = 0; k < 60 && cand.length > 1; k++) {
      const c = makeClue(bag[Math.floor(rnd() * bag.length)], L, cards, ans, rnd);
      if (c) c.text = clueText(c, L.pick);
      if (!c || clues.some((x) => x.text === c.text)) continue;
      const next = cand.filter((cb) => clueOk(c, cards, cb));
      if (next.length === cand.length) continue;   // 아무것도 걸러 내지 못하는 단서는 버림
      cand = next; clues.push(c);
    }
    if (cand.length !== 1) continue;
    // 없어도 정답이 하나뿐인 단서는 빼서 짧게
    for (let i = clues.length - 1; i >= 0; i--) {
      const rest = clues.filter((_, j) => j !== i);
      if (all.filter((cb) => rest.every((c) => clueOk(c, cards, cb))).length === 1) clues = rest;
    }
    if (clues.length < 2 || clues.length > 7) continue;
    const counts = { color: [0, 0, 0, 0, 0], shape: [0, 0, 0, 0, 0] };
    cards.forEach((c) => { counts.color[c.color]++; counts.shape[c.shape]++; });
    return { lv, cards, ans, clues: shuffle(clues, rnd), counts, show: L.show, pick: L.pick };
  }
  return null;
}
// 고른 카드(번호들)가 정답인지
export function codeCorrect(pz, picks) {
  const a = [...picks].sort((x, y) => x - y);
  return a.length === pz.ans.length && a.every((v, i) => v === pz.ans[i]);
}
// 저장용: 카드 번호들 ↔ 글자 ("ADGK")
export const codeStr = (picks) => [...picks].sort((a, b) => a - b).map(letterOf).join("");
export const codeParse = (s) => [...String(s || "")].map((ch) => ch.charCodeAt(0) - 65).filter((n) => n >= 0 && n < 26);
// 카드 한 장 그리기
export function codeCardHTML(card, i, cls = "") {
  const col = CODE_COLORS[card.color], sh = CODE_SHAPES[card.shape];
  return `<button class="cd-card ${cls}" data-cd="${i}" style="--cc:${col.c}" title="${letterOf(i)} · ${card.num} · ${col.n} ${sh.n}"><b>${letterOf(i)}</b><i>${sh.s}</i><small>${card.num}</small></button>`;
}
