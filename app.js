// 엔젤스 플랜 — 우리 반 두뇌 게임 대회 (GitHub Pages + Firebase angels-plan 프로젝트)
// 게임: 울타리치기(개인 시간 경쟁) · 벽바둑 1(2~4명 조 대결) · 큐브 세기(개인 시간 경쟁, 한 판 1~10문제)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore, doc, collection, getDoc, getDocs, getDocFromServer, setDoc, updateDoc, deleteDoc,
  onSnapshot, serverTimestamp, increment, arrayUnion, writeBatch, deleteField, runTransaction, query, where
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getAuth, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { PUZZLES } from "./puzzles.js?v=v2.05";
import { PRACTICE } from "./practice.js?v=v2.05";
import { Board, checkSolution, diagnose, encodeEdges, decodeEdges, decodeAnswer } from "./board.js?v=v2.05";
import * as WG from "./wallgo.js?v=v2.05";
import * as JG from "./janggi.js?v=v2.05";
import * as CL from "./colorlink.js?v=v2.05";
import * as EQ from "./equation.js?v=v2.05";
import * as NC from "./numcode.js?v=v2.05";
import * as TD from "./tiles.js?v=v2.05";
import { CUBES, cubeSVG, cubeCount, cubeTopHTML } from "./cubes.js?v=v2.05";
import { SYM, symInfo, SymBoard, checkSym, decodeState, encodeState, initialState, answerState } from "./sym.js?v=v2.05";
import { SPOT_LEVELS, SpotGame, spotBoxes, spotTitle, preloadSpot } from "./spot.js?v=v2.05";
import { FLAG_NAMES, FLAG_SHOW, FLAG_PICK, TRAP_NAMES, FLAG_LEAD, FLAG_PICK_SEC, flagImg, decodeFlagSet, scoreFlagPicks, preloadFlags, flagTimes, flagPhaseAt, flagSetsFor } from "./flags.js?v=v2.05";
import { CODE_LEVELS, CODE_COLORS, CODE_SHAPES, makeCodeProblem, decodeCodeProblem, codeRandom, codeCorrect, codeStr, codeParse, clueOk, codeCardHTML, letterOf } from "./code.js?v=v2.05";
import { CODE_POOL } from "./code_pool.js?v=v2.05";
import { CODE_DIFF } from "./code_diff.js?v=v2.05";
import { avatarSVG, preloadAvatar, PARTS, PART_ORDER, OPTION_LABELS, randomAvatar, cleanAvatar, shownOptions, wingInfo, WING_LEVELS, DEFAULT_WING_TH, validWingTh, setWingThresholds } from "./avatar.js?v=v2.05";

const VERSION = "v2.05";

const firebaseConfig = {
  apiKey: "AIzaSyCcHVmlC3jmTnECeB4NwKh65TdXhuNt80w",
  authDomain: "angels-plan.firebaseapp.com",
  projectId: "angels-plan",
  storageBucket: "angels-plan.firebasestorage.app",
  messagingSenderId: "138666108538",
  appId: "1:138666108538:web:62a65f00e62829dcb93dc3"
};
const fbApp = initializeApp(firebaseConfig);
const db = getFirestore(fbApp);
const auth = getAuth(fbApp);

// ---------- 게임 목록 ----------
const GAMES = {
  fence: { name: "울타리치기", icon: "🧩", desc: "숫자를 보고 하나의 닫힌 울타리 완성하기 · 개인전", team: false },
  wallgo: { name: "벽바둑 1", icon: "🧱", desc: "2~4명이 한 조로 대결 · 벽을 세워 내 땅 넓히기", team: false },
  wallgo2: { name: "벽바둑 2", icon: "🔷", desc: "벽바둑에 네모 말(곧게 1~2칸)·동그라미 말(ㄱ자로 꼭 2칸)이 생겼어요 · 2~4명", team: false },
  equation: { name: "수식 신호등", icon: "🚦", desc: "9칸 비밀 수식을 정하고, 초록·노랑·빨강 신호로 상대 수식을 먼저 맞히기 · 2명 대결", team: false },
  colorlink: { name: "컬러 링크", icon: "🔗", desc: "같은 색 말끼리 6칸 이상 길로 이을 수 있게 번갈아 말 놓기, 불가능하면 선언·증명 · 2명 대결", team: false },
  davinci: { name: "다빈치 코드", icon: "🔢", desc: "검정·하양 숫자 타일을 숨겨 두고, 상대 타일의 숫자를 추리해서 먼저 모두 맞히기 · 2명 대결", team: false },
  tiles: { name: "루미큐브", icon: "🌈", desc: "알록달록 숫자 타일로 같은 숫자·이어지는 숫자 묶음을 만들어 받침대를 먼저 비우기 · 2명 대결", team: false },
  janggi: { name: "카드 장기", icon: "🐾", desc: "카드 5장의 순서를 몰래 정하고 그 순서대로 말을 움직여 상대 큰 말 잡기 · 2명 대결", team: false },
  sym: { name: "대칭 퍼즐", icon: "🦋", desc: "조각을 옮기고 돌려서 선대칭 모양 만들기 · 개인전", team: false },
  cube: { name: "큐브 세기", icon: "🧊", desc: "쌓인 큐브가 모두 몇 개인지 빨리 세기 · 개인전 · 한 판 문제 수는 선생님이 정함(처음 5문제)", team: false },
  flags: { name: "만국기", icon: "🚩", desc: "국기 10개를 1.5초씩 3번 보고 외운 뒤, 보기 20개 중 앞에서 본 국기 5개 고르기 · 개인전 · 모두 함께 시작 · 문제는 모두 같게/학생마다 다르게 고를 수 있음(난이도는 비슷하게) · 세트마다 맞힌 개수만큼 점수", team: false },
  code: { name: "비밀 코드", icon: "🔐", desc: "단서를 보고 카드 중 비밀 코드 카드를 찾아내기 · 개인전 · 문제는 모두 같게/학생마다 다르게 고를 수 있음(난이도는 비슷하게) · 승부가 아니라 시간 안에 푼 문제 수만큼 점수", team: false },
  spot: { name: "달라진 그림 찾기", icon: "🔍", desc: "원래 그림을 외운 뒤, 사라지고 나온 바뀐 그림에서 바뀐 곳 찾기 · 개인전 · 찾은 만큼 점수", team: false }
};
// 게임 고르기 타일: 처음 난이도(관리자가 끌어서 바꾸면 settings/levels가 우선. 1 초급·2 중급·3 고급) · 경기 방식(solo 개인전, duel 1:1, group 2~4명) · 한마디 소개
const LEVELS = { 1: "초급", 2: "중급", 3: "고급" };
const PLAY_TYPE = { solo: "👤 개인전", duel: "⚔️ 1:1 대결", group: "👥 2~4명 대결" };
const GAME_INFO = {
  cube: [1, "solo", "큐브 개수 세기"],
  davinci: [1, "duel", "숨은 숫자 추리"],
  fence: [2, "solo", "울타리 하나로 잇기"],
  sym: [2, "solo", "선대칭 모양 만들기"],
  flags: [2, "solo", "국기 보고 외우기"],
  code: [2, "solo", "단서로 카드 찾기"],
  spot: [2, "solo", "바뀐 곳 찾기"],
  janggi: [2, "duel", "카드 순서로 말 잡기"],
  colorlink: [2, "duel", "같은 색 길 잇기"],
  tiles: [2, "duel", "숫자 묶음 만들기"],
  wallgo: [2, "group", "벽 세워 땅 넓히기"],
  wallgo2: [3, "group", "두 가지 말로 땅 넓히기"],
  equation: [3, "duel", "비밀 수식 맞히기"]
};
// 만국기: 단계 = 비슷한 국기를 섞는 정도(1 적게 · 2 보통 · 3 많이), 세트 수·국기 하나 보는 시간·보여 주는 횟수는 선생님이 정함
// 데블스 플랜 규칙: 국기 10개를 1.5초씩, 같은 순서로 3번 보여 줌. 모두 같은 시각에 함께 진행, 문제는 학생마다 다름(같은 단계)
// 배율(다른 게임처럼 ×0.6 ~ ×1.5): 비슷한 국기 정도 + 국기 하나를 보는 시간(초 × 횟수)이 짧을수록 더 어려움
//   기본 설정(보통 · 1.5초 × 3번 = 4.5초) = ×1
const FLAG_TRAP_MULT = [0.8, 1, 1.2];
function flagMult(F) {
  const see = (F.sec || 1.5) * (F.reps || 3);
  const add = see <= 1.5 ? 0.3 : see <= 3 ? 0.15 : see <= 4.5 ? 0 : see <= 6 ? -0.1 : -0.2;
  return Math.round(Math.min(1.5, Math.max(0.6, (FLAG_TRAP_MULT[(F.trap || 2) - 1] || 1) + add)) * 10) / 10;
}
const DEFAULT_FLAGCFG = { n: 3, sec: 1.5, reps: 3, pick: 60, trap: 2 };
// 고르는 시간 글자: 90 → "1분 30초"
const pickLabel = (t) => { const m = Math.floor(t / 60), x = t % 60; return (m ? `${m}분` : "") + (m && x ? " " : "") + (x ? `${x}초` : ""); };
const flagCfgOf = (r) => ({ ...DEFAULT_FLAGCFG, ...((r && r.flags) || {}) });
const FS_CACHE = new Map();
const flagSets = (r, pid) => {
  if (!r || !r.flags) return [];
  const k = [r.round, r.flags.seed || "", r.flags.n, r.flags.trap, r.flags.same ? "*" : pid, r.flags.bal ? 1 : 0].join("|");
  if (!FS_CACHE.has(k)) { if (FS_CACHE.size > 200) FS_CACHE.clear(); FS_CACHE.set(k, flagSetsFor(r.flags, pid)); }
  return FS_CACHE.get(k);
};
const flagSync = (r) => !!(r && r.flags && !Array.isArray(r.flags.d));   // 함께 진행하는 새 방식인지
// 진행 저장: edges = "라운드:1세트고른번호/2세트…" (번호는 -로 이음, 뒤에 !가 붙으면 [결정]으로 확정한 세트)
function flagProg(p, round) {
  let t = null;
  if (p && p.sub && p.sub.round === round && typeof p.sub.edges === "string") t = p.sub.edges;
  else if (p && typeof p.edges === "string" && p.edges.startsWith(round + ":")) t = p.edges.slice(String(round).length + 1);
  if (!t) return { picks: [], locked: [] };
  const a = t.split("|")[0];
  const parts = a ? a.split("/") : [];
  return {
    picks: parts.map((x) => (x ? x.replace("!", "").split("-").map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < 20) : [])),
    locked: parts.map((x) => x.endsWith("!"))
  };
}
const flagScores = (r, picks, pid) => { const S = flagSets(r, pid); return picks.map((pk, i) => (S[i] ? scoreFlagPicks(S[i], pk) : 0)); };
const flagLabel = (r) => { const F = flagCfgOf(r); return `${F.n}세트 · 국기 ${F.sec}초씩 ${F.reps}번 · 비슷한 국기 ${TRAP_NAMES[F.trap] || "보통"}`; };
// 지금 몇 세트까지 고르기가 끝났는지(함께 진행 시간표 기준)
function flagSetsClosed(r) {
  if (!flagSync(r)) return Infinity;
  const s = ms(r.startAt); if (!s) return 0;
  const F = flagCfgOf(r), ph = flagPhaseAt(F, (now() - s) / 1000);
  return ph.phase === "end" ? F.n : ph.phase === "rest" ? ph.set + 1 : ph.set;
}
// 세트별 점수 표: 왼쪽 내 캐릭터, 위 줄 세트 이름, 아래 줄 점수
function flagTableHTML(p, n, scores) {
  const head = Array.from({ length: n }, (_, i) => `<th>${i + 1}세트</th>`).join("") + `<th>합계</th>`;
  const row = Array.from({ length: n }, (_, i) => `<td>${scores[i] === undefined ? "–" : `<b>${scores[i]}</b>점`}</td>`).join("");
  const sum = scores.reduce((a, b) => a + b, 0);
  return `<table class="flag-table"><tr><td class="ft-av" rowspan="2">${avHTML(p, "avatar ft-avatar")}</td>${head}</tr><tr>${row}<td class="ft-sum"><b>${sum}</b> / ${n * FLAG_PICK}</td></tr></table>`;
}
// 세트 하나 정답 보기: 앞에서 보여 준 10개 + 보기 20개(초록 = 맞힘, 빨강 = 잘못 고름, 점선 = 놓친 정답)
function flagReviewHTML(set, picks, i) {
  const shown = set.show.map((c) => `<img src="${flagImg(c)}" alt="${FLAG_NAMES[c] || c}" title="${FLAG_NAMES[c] || c}">`).join("");
  const grid = set.choices.map((c, k) => {
    const ans = set.ans.includes(k), mine = picks ? picks.includes(k) : false;
    const cls = mine && ans ? "hit" : mine ? "wrong" : ans ? "miss" : "";
    return `<div class="fl-cell ${cls}"><img src="${flagImg(c)}" alt=""><small>${FLAG_NAMES[c] || c}</small></div>`;
  }).join("");
  return `<div class="flag-rev"><h4>${i + 1}세트${picks ? ` · ${scoreFlagPicks(set, picks)}점` : ""}</h4><div class="fr-shown"><span>보여 준 국기</span>${shown}</div><div class="flag-grid small">${grid}</div></div>`;
}

// 비밀 코드: 5단계(연습 1·2 + 1~3단계), 문제 수·한 문제 시간은 선생님이 정함. 문제는 학생마다 다름(같은 단계)
// 승부가 아니라 시간 안에 푼 문제 수만큼 점수: 모두 풀면 기본 × 배율, 일부만 풀면 그 비율만큼
const CODE_MULT = [0.6, 0.7, 0.9, 1.2, 1.5];
const DEFAULT_CODECFG = { lv: 3, n: 2, sec: 180 };
const CODE_WRONG_WAIT = 10;   // 틀리면 10초 동안 다시 낼 수 없음
const codeCfgOf = (r) => ({ ...DEFAULT_CODECFG, ...((r && r.scode) || {}) });
const CD_CACHE = new Map();
// 미리 만든 문제 모음(code_pool.js, 단계마다 500문제)에서 씨앗 + 학생 id로 늘 같은 문제를 겹치지 않게 고름
// (pool이 없는 v1.4 첫 판은 그때그때 만드는 예전 방식)
// bal(난이도 맞추기): 그 단계 문제 중 어려움이 가운데쯤(10단계 중 4~7번째)인 문제에서만 고름 → 학생끼리·문제끼리 비슷해짐
function poolPick(lv, key, n, bal) {
  const list = CODE_POOL[lv] || [], rnd = codeRandom(key), got = [];
  const tiers = CODE_DIFF[lv] || "";
  let idx = list.map((_, i) => i);
  if (bal && tiers.length === list.length) idx = idx.filter((i) => { const t = Number(tiers[i]); return t >= 3 && t <= 6; });
  while (got.length < Math.min(n, idx.length)) { const i = idx[Math.floor(rnd() * idx.length)]; if (!got.includes(i)) got.push(i); }
  return got.map((i) => decodeCodeProblem(lv, list[i]));
}
function codeProblems(r, pid) {
  if (!r || !r.scode) return [];
  const C = r.scode, out = [];
  if (C.pool) {
    const who = C.same ? "*" : pid;   // same: 모두 같은 문제
    const k = ["P", C.lv, C.seed, who, C.n, C.bal ? 1 : 0].join("|");
    if (!CD_CACHE.has(k)) { if (CD_CACHE.size > 300) CD_CACHE.clear(); CD_CACHE.set(k, poolPick(C.lv - 1, `${C.seed}:${who}`, C.n, C.bal)); }
    return CD_CACHE.get(k);
  }
  for (let i = 0; i < C.n; i++) {
    const k = [C.lv, C.seed, pid, i].join("|");
    if (!CD_CACHE.has(k)) { if (CD_CACHE.size > 300) CD_CACHE.clear(); CD_CACHE.set(k, makeCodeProblem(C.lv - 1, `${C.seed}:${pid}:${i}`)); }
    out.push(CD_CACHE.get(k));
  }
  return out;
}
// 진행 저장: edges = "라운드:ADGK/BCEF" (푼 문제의 코드를 차례로)
function codeProg(p, round) {
  let t = null;
  if (p && p.sub && p.sub.round === round && typeof p.sub.edges === "string") t = p.sub.edges;
  else if (p && typeof p.edges === "string" && p.edges.startsWith(round + ":")) t = p.edges.slice(String(round).length + 1);
  return t ? t.split("/").filter(Boolean) : [];
}
// 맞게 푼 문제 수(앞에서부터 차례로)
function codeSolved(r, prog, pid) {
  const P = codeProblems(r, pid); let n = 0;
  for (let i = 0; i < prog.length && i < P.length; i++) { if (P[i] && codeCorrect(P[i], codeParse(prog[i]))) n++; else break; }
  return n;
}
const codeLabel = (r) => { const C = codeCfgOf(r), L = CODE_LEVELS[C.lv - 1] || CODE_LEVELS[0]; return `${L.name} · ${C.n}문제 · 한 문제 ${fmtTime(C.sec)}`; };
// 문제 화면: 단서 + (장수 표) + 카드 + 코드 칸. sel = 고른 카드, x = ✖ 표시한 카드, check = 단서마다 맞는지, reveal = 정답 보여 주기
function codeBoardHTML(pz, o = {}) {
  if (!pz) return `<p class="hint">문제를 만들지 못했어요.</p>`;
  const sel = o.sel || [], x = o.x || [], combo = [...sel].sort((a, b) => a - b), full = combo.length === pz.pick;
  const clues = pz.clues.map((c) => {
    const mark = o.check && full ? (clueOk(c, pz.cards, combo) ? `<i class="ok">✔</i>` : `<i class="bad">✖</i>`) : "";
    return `<li>${mark}<span>${c.text}</span></li>`;
  }).join("");
  const counts = pz.show ? `<div class="cd-counts"><div>${CODE_COLORS.map((C, k) => `<span><em style="--cc:${C.c}"></em>${C.n} ${pz.counts.color[k]}</span>`).join("")}</div><div>${CODE_SHAPES.map((S, k) => `<span>${S.s} ${S.n} ${pz.counts.shape[k]}</span>`).join("")}</div></div>` : "";
  const cards = pz.cards.map((c, i) => codeCardHTML(c, i, [sel.includes(i) ? "on" : "", x.includes(i) ? "x" : "", o.reveal && pz.ans.includes(i) ? "ans" : ""].join(" "))).join("");
  const shown = o.reveal ? pz.ans : combo;
  const slots = Array.from({ length: pz.pick }, (_, k) => { const i = shown[k]; return `<span class="cd-slot ${i === undefined ? "" : "on"}">${i === undefined ? "?" : letterOf(i)}</span>`; }).join("");
  return `<div class="cd-board ${o.lock ? "locked" : ""}"><div class="cd-clues"><h4>🔎 단서 <small>(숫자 = 알파벳 순서, A=1 · B=2 …)</small></h4><ol>${clues}</ol>${counts}</div>
    <div class="cd-right"><div class="cd-cards c${pz.cards.length}">${cards}</div><div class="cd-slots"><span>비밀 코드</span>${slots}</div></div></div>`;
}
// 문제마다 정답 보기
function codeReviewHTML(r, prog, pid) {
  return codeProblems(r, pid).map((pz, i) => {
    if (!pz) return "";
    const ok = prog[i] && codeCorrect(pz, codeParse(prog[i]));
    return `<div class="cd-rev"><h4>${i + 1}번 문제 · 정답 <b>${codeStr(pz.ans)}</b> · ${ok ? "⭕ 풀었어요" : "❌ 못 풀었어요"}</h4>${codeBoardHTML(pz, { reveal: true, lock: true })}</div>`;
  }).join("");
}

// 달라진 그림 찾기: 9단계(⭐ 세트 난이도 × 쉬움·보통·어려움), 단계별 기본 시간과 배율
const DEFAULT_PTIMES = [90, 120, 180, 90, 150, 180, 120, 180, 240];
const SPOT_MULT = [0.6, 0.7, 0.8, 0.8, 0.9, 1, 1.1, 1.3, 1.5];
// 외우는 시간(초): 원래 그림만 보여 주는 시간. ⭐ 작은 장면은 짧게, ⭐⭐⭐ 넓은 장면은 길게
const DEFAULT_PMEM = [15, 15, 15, 25, 25, 25, 40, 40, 40];
// 외우기가 끝나는 때(서버 시각). startAt이 아직 안 정해졌으면 외우는 중으로 봄
// 외우기가 끝나면 SPOT_GAP초 동안 빈 화면(잔상이 남지 않게) → 그다음 바뀐 그림
const SPOT_GAP = 2;
const spotMemEnd = (r) => { const s = ms(r && r.startAt); return s ? s + ((r.spot && r.spot.mem) || 0) * 1000 : Infinity; };
const spotKey = (r) => (r && r.spot && spotBoxes(r.spot.k).length ? r.spot.k : null);
// 진행 중 찾은 곳: edges 칸에 "라운드:번호,번호,…;t누른횟수", 다 찾거나 기회를 다 쓰면 sub로 제출
// 누를 기회 = 바뀐 곳 개수 (아무 데나 마구 누르지 못하게)
function spotText(p, round) {
  if (p && p.sub && p.sub.round === round && typeof p.sub.edges === "string") return p.sub.edges;
  if (p && typeof p.edges === "string" && p.edges.startsWith(round + ":")) return p.edges.slice(String(round).length + 1);
  return "";
}
function spotFound(p, round) {
  const t = spotText(p, round).split(";")[0];
  return t ? [...new Set(t.split(",").map(Number).filter((n) => Number.isInteger(n) && n >= 0))] : [];
}
function spotTaps(p, round) { const m = spotText(p, round).match(/;t(\d+)/); return m ? Number(m[1]) : spotFound(p, round).length; }
const isWG = (g) => g === "wallgo" || g === "wallgo2";
// 대결 게임(대결 문서 matches를 쓰는 게임): 벽바둑 1·2, 카드 장기
const isDuel = (g) => isWG(g) || !!PAIR[g];
// 1:1 짝 대결 게임(카드 장기·컬러 링크): 짝 짓기·시간·대신 두기·AI·채점을 같은 방식으로
//   sec(m) = 지금 단계의 제한 시간(초), bot = AI 한 수, why = 승부 이유 문구
const PAIR = {
  janggi: { E: JG, timer: "jgTimer", sec: (m) => (JG.needArrange(m).length ? (m.phase === "arrange" ? JG_ARRANGE_FIRST : JG_ARRANGE) : (m.turnSec || DEFAULT_TURN)), bot: (x, sd) => JG.botAction(x, sd, "normal") },
  colorlink: { E: CL, timer: "clTimer", sec: (m) => (m.phase === "proof" ? CL.PROOF_SEC : (m.turnSec || DEFAULT_TURN)), bot: (x, sd) => CL.botAction(x, sd, "normal") },
  // 수식 신호등: 시간은 수식 정하기 2분 · 추측 한 차례 90초(정해진 값). 수업 대결의 AI는 '쉬움'(5차례쯤에 맞힘)
  equation: { E: EQ, timer: "eqTimer", sec: (m) => (m.phase === "write" ? EQ.WRITE_SEC : EQ.GUESS_SEC), bot: (x, sd) => EQ.botAction(x, sd, "easy") },
  // 다빈치 코드: 한 단계(가져오기·맞히기·자리 고르기)마다 선생님이 정한 시간
  davinci: { E: NC, timer: "ncTimer", sec: (m) => m.turnSec || DEFAULT_TURN, bot: (x, sd) => NC.botAction(x, sd, "normal") },
  // 루미큐브: 한 차례 2분(정해진 값). 시간이 지나면 내려놓던 타일은 돌아가고 1개 가져오기
  tiles: { E: TD, timer: "tdTimer", sec: () => TD.TURN_SEC, bot: (x, sd) => TD.botAction(x, sd, "normal") }
};
const isPair = (g) => !!PAIR[g];
const PAIR_V = { cl: "colorlink", eq: "equation", nc: "davinci", td: "tiles" };
const pairOfMatch = (m) => PAIR[(m && PAIR_V[m.v]) || "janggi"];
// 카드 장기: 짝이 없는 학생의 상대(AI). AI의 수는 선생님 화면이 대신 둠
const JG_AI = "🤖 AI";
const JG_ARRANGE_FIRST = 60, JG_ARRANGE = 40;   // 카드 순서 정하는 시간(처음 / 다시 정할 때)
// 방마다 쓸 게임: 방 문서 off 칸(끈 게임 이름 목록). 끈 게임은 선생님 게임 고르기·학생 연습·게임 방법에서 빠짐
const gameOn = (r, g) => !(r && Array.isArray(r.off) && r.off.includes(g));
const onGames = (r) => { const l = Object.keys(GAMES).filter((g) => gameOn(r, g)); return l.length ? l : Object.keys(GAMES); };
// 대칭 퍼즐: 단계별 기본 제한 시간(0 = 제한 없음)
const DEFAULT_STIMES = [60, 60, 90, 120, 150, 180, 240, 300];
// 방 문서에는 문제 번호만 저장(Firestore는 배열 안의 배열을 못 담음) → 문제 내용은 sym.js에서 꺼냄
const symPz = (r) => { const q = r && r.sym; if (!q || q.lv === undefined) return null; const L = SYM.levels[q.lv - 1]; return (L && L.puzzles[q.i]) || null; };
const symLabel = (lv) => { const i = symInfo(lv); return `${i.name} · 조각 ${i.k}개 · ${i.size}`; };
const newWG = (game, n, extra) => (game === "wallgo2" ? WG.newMatch2(n, extra) : WG.newMatch(n, extra));
// 큐브 세기: 한 판 문제 수와 단계별 기본 시간(5문제 전체)
const CUBE_Q = 5;   // 한 판 문제 수 기본값(선생님이 1~10으로 바꿀 수 있음, 방 문서 cubeN)
const DEFAULT_CTIMES = [40, 50, 60, 75, 90, 100, 120, 140, 160, 180];
const cubeInfo = (lv) => { const L = CUBES[lv - 1] || CUBES[0]; return { name: L.name, size: `${L.w}×${L.h}`, max: L.max, tut: L.tut }; };
const cubeLabel = (lv) => { const i = cubeInfo(lv); return `${i.name} · ${i.size} 바닥 · 최대 ${i.max}층`; };
// 울타리치기 단계: 연습1·연습2(3×3) → 1~8단계(4×4~7×7)
const DEFAULT_TIMES = [60, 90, 120, 120, 180, 180, 240, 240, 360, 360];
// ===== 점수 기준 (모든 게임을 비슷한 크기로 맞춤) =====
// 혼자 푸는 게임: 시간 안에 다 맞히면 기본 15 × 단계 배율. 빨리 낸 순서로 더 주는 보너스는 없음(모두 같은 점수)
//   일부만 맞히는 게임(큐브 세기·달라진 그림 찾기·만국기·비밀 코드)은 기본 × 맞힌 비율 × 배율
//   이번 판에 참여한 학생(진행 기록이 있는 학생)은 틀리거나 시간 초과여도 참여 점수 2점, 참여하지 않으면 0점
//   단계 배율은 ×0.6 ~ ×1.5로 좁혀서 한 게임만 점수가 튀지 않게 함
const DEFAULT_PTS = { base: 15, mult: true, part: 2 };
// 대결 게임(벽바둑 1·2): 1등 20 · 중간/무승부 12 · 꼴찌 5
const LEVEL_MULT = [0.6, 0.6, 0.8, 0.8, 1, 1, 1.2, 1.2, 1.5, 1.5];
const PTS_V = 2;   // 점수 기준 판. 예전 판으로 저장된 방 설정은 무시하고 새 기본값을 씀
// 대칭 퍼즐은 8단계라 배율표가 따로 있음
const SYM_MULT = [0.6, 0.6, 0.8, 1, 1, 1.2, 1.2, 1.5];
const multOf = (game, level) => (game === "sym" ? SYM_MULT : game === "spot" ? SPOT_MULT : game === "code" ? CODE_MULT : LEVEL_MULT)[level - 1] || 1;
// 점수 = 기본 점수 × 맞힌 비율 × 배율 (다 맞히면 비율 1). 배율은 게임 단계로 정하고, 만국기는 설정(flagMult)으로 정함
function calcPoints(P, ratio, m) { return Math.round(P.base * ratio * (P.mult ? m : 1)); }
const gameMult = (r) => (r.game === "flags" ? flagMult(flagCfgOf(r)) : multOf(r.game, r.level));
// 이번 판에 참여했는지: 제출했거나 진행 기록(edges가 "라운드:"로 시작)이 있으면 참여
const joinedRound = (p, round) => !!((p.sub && p.sub.round === round) || (typeof p.edges === "string" && p.edges.startsWith(round + ":")));
// 벽바둑 점수와 한 수 시간
const DEFAULT_WG = { win: 20, draw: 12, lose: 5 };
const DEFAULT_TURN = 30;
const GRACE_MS = 1500;
const EST = { serverTimestamps: "estimate" };
// 팀
const TEAMS = [null,
  { name: "빨강 천사팀", icon: "🔴" }, { name: "파랑 천사팀", icon: "🔵" }, { name: "노랑 천사팀", icon: "🟡" },
  { name: "초록 천사팀", icon: "🟢" }, { name: "보라 천사팀", icon: "🟣" }, { name: "주황 천사팀", icon: "🟠" }];

// ---------- 공통 도구 ----------
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const levelInfo = (lv) => {
  const L = PUZZLES[lv - 1] || PUZZLES[0];
  return { name: L.name, size: `${L.w}×${L.h}`, kind: L.kind, tut: !!L.tut };
};
const levelLabel = (lv) => { const i = levelInfo(lv); return `${i.name} · ${i.size} · ${i.kind}`; };
const answerOf = (r) => {
  const L = r && PUZZLES[r.level - 1], P = L && L.puzzles[r.pid];
  return P && r.puzzle && P.c === r.puzzle.c ? decodeAnswer(P.a) : null;
};
const fmtTime = (sec) => { sec = Math.max(0, Math.ceil(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`; };
const ms = (ts) => (ts && typeof ts.toMillis === "function" ? ts.toMillis() : null);
const teamOf = (p, count) => (p && p.team >= 1 && p.team <= count ? p.team : 0);
const teamLabel = (t) => (TEAMS[t] ? `${TEAMS[t].icon} ${TEAMS[t].name}` : "");
document.querySelectorAll(".ver").forEach((el) => (el.textContent = VERSION));

// 배경의 수학 기호
(() => {
  const syms = ["+", "−", "×", "÷", "=", "π", "√", "∑", "%", "∞", "△", "□", "○", "1", "2", "3", "0", "≠", "<", ">"];
  const colors = ["#5b8def", "#ff7aa2", "#34c38f", "#ff9f43", "#a07cff"];
  const bg = $("mathBg");
  for (let i = 0; i < 26; i++) {
    const sp = document.createElement("span");
    sp.textContent = syms[i % syms.length];
    sp.style.left = Math.random() * 96 + "%";
    sp.style.top = Math.random() * 94 + "%";
    sp.style.fontSize = 22 + Math.random() * 34 + "px";
    sp.style.color = colors[i % colors.length];
    sp.style.animationDelay = -Math.random() * 7 + "s";
    bg.appendChild(sp);
  }
})();

function confetti() {
  const box = $("confetti");
  const colors = ["#5b8def", "#ff7aa2", "#34c38f", "#ffd166", "#ff9f43", "#a07cff"];
  for (let i = 0; i < 46; i++) {
    const el = document.createElement("i");
    if (i % 4 === 0) { el.className = "sym"; el.textContent = ["+", "×", "=", "π", "★"][i % 5]; el.style.color = colors[i % colors.length]; }
    else el.style.background = colors[i % colors.length];
    el.style.left = Math.random() * 100 + "vw";
    el.style.animationDuration = 1.6 + Math.random() * 1.6 + "s";
    el.style.animationDelay = Math.random() * .4 + "s";
    box.appendChild(el);
    setTimeout(() => el.remove(), 3800);
  }
}
function mascotMood(el, mood) {
  if (!el) return;
  el.classList.remove("jump", "sad", "bob");
  void el.getBoundingClientRect();
  el.classList.add(mood === "happy" ? "jump" : mood === "sad" ? "sad" : "bob");
  if (mood !== "idle") setTimeout(() => { el.classList.remove("jump", "sad"); el.classList.add("bob"); }, 2000);
}

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
let toastTimer;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}
function confirmBox(msg, yes = "확인") {
  return new Promise((resolve) => {
    $("confirmMsg").textContent = msg;
    $("confirmYes").textContent = yes;
    $("confirmModal").classList.remove("hidden");
    const done = (v) => {
      $("confirmModal").classList.add("hidden");
      $("confirmYes").onclick = $("confirmNo").onclick = null;
      resolve(v);
    };
    $("confirmYes").onclick = () => done(true);
    $("confirmNo").onclick = () => done(false);
  });
}
function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
}

// 서버 시계와 내 기기 시계 차이
let clockOffset = 0;
const now = () => Date.now() + clockOffset;
async function syncClock(ref, field) {
  try {
    const t0 = Date.now();
    await updateDoc(ref, { [field]: serverTimestamp() });
    const t1 = Date.now();
    const snap = await getDocFromServer(ref);
    const t = ms(snap.get(field));
    if (t) clockOffset = t - (t0 + t1) / 2;
  } catch (e) { console.warn("시계 맞추기 실패", e); }
}

function ranked(players) {
  const list = [...players].sort((a, b) => (b.score || 0) - (a.score || 0) || a.name.localeCompare(b.name, "ko"));
  let prev = null, rank = 0;
  list.forEach((p, i) => { if ((p.score || 0) !== prev) { rank = i + 1; prev = p.score || 0; } p.rank = rank; });
  return list;
}
// 팀 점수 = 팀원 점수 평균
function teamRanking(players, count) {
  const out = [];
  for (let t = 1; t <= count; t++) {
    const mem = players.filter((p) => teamOf(p, count) === t);
    const sum = mem.reduce((a, p) => a + (p.score || 0), 0);
    out.push({ t, n: mem.length, avg: mem.length ? Math.round((sum / mem.length) * 10) / 10 : 0 });
  }
  out.sort((a, b) => b.avg - a.avg);
  let prev = null, rank = 0;
  out.forEach((x, i) => { if (x.avg !== prev) { rank = i + 1; prev = x.avg; } x.rank = rank; });
  return out;
}

function resultText(res) {
  if (!res) return null;
  if (isPair(res.game)) {
    const why = PAIR[res.game].E.WHY_TEXT[res.why] || "", vs = esc(res.vs || "");
    if (res.outcome === "win") return { ok: true, big: "🏆 승리!", sm: `${vs}에게 이겼어요${why ? ` (${why})` : ""} · +${res.points}점` };
    if (res.outcome === "draw") return { ok: true, big: "🤝 무승부", sm: `${why ? why + " · " : ""}+${res.points}점` };
    return { ok: false, big: "😢 아쉽게 졌어요", sm: `${vs}에게 졌지만 참여 점수 +${res.points}점` };
  }
  if (isWG(res.game)) {
    const sc = res.my !== undefined ? ` (${res.my}:${res.opp})` : "";
    if (res.outcome === "bye") return { ok: true, big: "🍀 부전승!", sm: `+${res.points}점 · 이번 라운드는 짝이 없어서 승리로 쳐요` };
    if (res.n > 2) {
      const land = res.my !== undefined ? ` · 내 땅 ${res.my}칸` : "";
      if (res.outcome === "win") return { ok: true, big: `🏆 ${res.n}명 중 1등!`, sm: `+${res.points}점${land}` };
      if (res.outcome === "draw") return { ok: true, big: `🥈 ${res.n}명 중 ${res.rank}등`, sm: `+${res.points}점${land}` };
      return { ok: false, big: `😢 ${res.n}명 중 ${res.rank}등`, sm: `참여 점수 +${res.points}점${land}` };
    }
    if (res.outcome === "win") return { ok: true, big: `🏆 승리!${sc}`, sm: `${esc(res.vs || "")}에게 이겼어요 · +${res.points}점` };
    if (res.outcome === "draw") return { ok: true, big: `🤝 무승부${sc}`, sm: `${esc(res.vs || "")}와 비겼어요 · +${res.points}점` };
    return { ok: false, big: `😢 아쉽게 졌어요${sc}`, sm: `${esc(res.vs || "")}에게 졌지만 참여 점수 +${res.points}점` };
  }
  if (res.reason === "absent") return { ok: false, big: "🙋 이번 판은 참여하지 않았어요", sm: "다음 판에 함께해요!" };
  if (res.game === "flags") {
    if (res.correct) return { ok: true, big: `🎉 ${res.total}개 모두 맞혔어요!`, sm: `+${res.points}점을 얻었어요` };
    if (res.n > 0) return { ok: true, big: `👍 ${res.total}개 중 ${res.n}개 맞혔어요`, sm: `+${res.points}점 · 맞힌 개수만큼 점수를 받아요` };
    return { ok: false, big: "⏰ 시간 종료", sm: `맞힌 국기가 없어요 · 참여 점수 +${res.points || 0}점` };
  }
  if (res.game === "code") {
    if (res.correct) return { ok: true, big: `🎉 비밀 코드 ${res.total}개를 모두 풀었어요!`, sm: `+${res.points}점을 얻었어요` };
    if (res.n > 0) return { ok: true, big: `👍 ${res.total}문제 중 ${res.n}문제 풀었어요`, sm: `+${res.points}점 · 푼 문제 수만큼 점수를 받아요` };
    return { ok: false, big: "⏰ 시간 종료", sm: `푼 문제가 없어요 · 참여 점수 +${res.points || 0}점` };
  }
  if (res.game === "spot") {
    if (res.correct) return { ok: true, big: `🎉 ${res.total}곳 모두 찾았어요!`, sm: `+${res.points}점을 얻었어요` };
    if (res.n > 0) return { ok: true, big: `👍 ${res.total}곳 중 ${res.n}곳 찾았어요`, sm: `+${res.points}점 · 찾은 만큼 점수를 받아요` };
    return { ok: false, big: "⏰ 시간 종료", sm: `다른 곳을 찾지 못했어요 · 참여 점수 +${res.points || 0}점` };
  }
  if (res.game === "cube") {
    if (res.correct) return { ok: true, big: `🎉 ${res.total}문제 모두 정답!`, sm: `+${res.points}점을 얻었어요` };
    if (res.reason === "timeout") return { ok: false, big: "⏰ 시간 초과", sm: `시간 안에 답을 하나도 내지 못했어요 · 참여 점수 +${res.points || 0}점` };
    if (res.n > 0) return { ok: true, big: `👍 ${res.total}문제 중 ${res.n}개 정답`, sm: `+${res.points}점 · 맞힌 만큼 점수를 받아요` };
    return { ok: false, big: "😢 맞힌 문제가 없어요", sm: `보이지 않는 아래쪽 큐브도 세어 봐요 · 참여 점수 +${res.points || 0}점` };
  }
  if (res.correct) return { ok: true, big: "🎉 정답!", sm: `+${res.points}점을 얻었어요` };
  const pp = res.points ? ` · 참여 점수 +${res.points}점` : "";
  if (res.reason === "late") return { ok: false, big: "⏰ 시간 초과", sm: "제한 시간이 지난 뒤에 제출됐어요" + pp };
  if (res.reason === "timeout") return { ok: false, big: "⏰ 시간 초과", sm: "시간 안에 제출하지 못했어요" + pp };
  return { ok: false, big: "😢 아쉬워요, 오답!", sm: "다음 라운드에 다시 도전해요" + pp };
}

// ---------- 새 버전 알아채기 (브라우저에 저장된 예전 파일 대신 새 파일 불러오기) ----------
async function checkVersion() {
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: "no-store" });
    const j = await r.json();
    if (!j.version || j.version === VERSION) return;
    const reload = () => location.replace(location.pathname + "?v=" + encodeURIComponent(j.version));
    const onFront = $("intro").classList.contains("active") || $("entry").classList.contains("active");
    const key = "angel_reload_" + j.version;
    let tried = false;
    try { tried = !!sessionStorage.getItem(key); sessionStorage.setItem(key, "1"); } catch (e) { /* 없음 */ }
    if (onFront && !tried) return reload();
    $("updText").textContent = `새 버전(${j.version})이 나왔어요!`;
    $("updBar").classList.remove("hidden");
    $("updBtn").onclick = reload;
  } catch (e) { /* 오프라인 등 */ }
}
checkVersion();
preloadAvatar();
setInterval(checkVersion, 3 * 60 * 1000);

// ---------- 캐릭터 ----------
// 아직 캐릭터를 안 만든 학생은 이름으로 정해지는 기본 캐릭터
function avOf(p) {
  if (p && p.av) return p.av;
  let h = 0; const n = (p && (p.name || p.id)) || "";
  for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const a = {}; PART_ORDER.forEach((k, i) => { const o = shownOptions(k); a[k] = o[(h >>> (i * 3)) % o.length]; });
  return a;
}
// 날개 기준: 총 점수 (예전 학생은 총 점수가 없으면 이번 점수)
const wingScore = (p) => Math.max((p && p.total) || 0, (p && p.score) || 0);
const avHTML = (p, cls = "avatar") => avatarSVG(avOf(p), wingScore(p), { cls });

// ---------- 게임 설명 (설명 캐릭터가 장면마다 설명, 선생님이 넘김) ----------
// 설명 캐릭터 그림: 새 그림을 받으면 img/ 에 넣고 아래 이름만 바꾸면 됨
const GUIDE_IMG = {
  fence: ["guide-main", "guide-point", "guide-think", "guide-book", "guide-thumb"],
  wallgo: ["guide-main", "guide-point", "guide-three", "guide-book", "guide-think", "guide-bow"],
  wallgo2: ["guide-main", "guide-point", "guide-three", "guide-think", "guide-book", "guide-bow"],
  cube: ["guide-main", "guide-think", "guide-point", "guide-thumb"],
  sym: ["guide-main", "guide-point", "guide-think", "guide-thumb"],
  spot: ["guide-main", "guide-point", "guide-think", "guide-thumb"],
  flags: ["guide-main", "guide-point", "guide-think", "guide-thumb"],
  code: ["guide-main", "guide-book", "guide-point", "guide-think", "guide-thumb"],
  janggi: ["guide-main", "guide-book", "guide-point", "guide-think", "guide-three", "guide-bow"],
  colorlink: ["guide-main", "guide-book", "guide-point", "guide-think", "guide-three", "guide-bow"],
  equation: ["guide-main", "guide-book", "guide-point", "guide-think", "guide-three", "guide-bow"],
  davinci: ["guide-main", "guide-book", "guide-point", "guide-think", "guide-three", "guide-bow"],
  tiles: ["guide-main", "guide-book", "guide-point", "guide-think", "guide-three", "guide-bow"]
};
const FENCE_DEMO = (() => { const L = PUZZLES[0], P = L.puzzles[0]; return { w: L.w, h: L.h, c: P.c, ans: decodeAnswer(P.a) }; })();
const WG_DEMO = (() => {
  let m = WG.newMatch(2, { turnSec: DEFAULT_TURN });
  const snaps = { init: m };
  while (m.phase === "place") m = { ...m, ...WG.randomAction(m) };
  snaps.placed = m;
  for (let i = 0; i < 8 && m.phase === "play"; i++) m = { ...m, ...WG.randomAction(m) };
  snaps.mid = m;
  let g = 0; while (m.phase !== "done" && g++ < 400) m = { ...m, ...WG.randomAction(m) };
  snaps.end = m;
  return snaps;
})();
const WG2_DEMO = (() => {
  let m = WG.newMatch2(2, { turnSec: DEFAULT_TURN });
  const snaps = { init: m };
  while (m.phase === "place") m = { ...m, ...WG.randomAction(m) };
  snaps.placed = m;
  for (let i = 0; i < 8 && m.phase === "play"; i++) m = { ...m, ...WG.randomAction(m) };
  snaps.mid = m;
  let g = 0; while (m.phase !== "done" && g++ < 400) m = { ...m, ...WG.randomAction(m) };
  snaps.end = m;
  return snaps;
})();
const wg2Sel = (m, kind) => m.stones[m.turn].find((c, i) => c >= 0 && m.kinds[m.turn][i] === kind);
const exFence = new Board($("exFence"));
const exWall = new WG.WallBoard($("exWall"), {});
const pill = (t, c = "") => `<span class="ex-pill ${c}">${t}</span>`;
function fenceShow(edges, opt = {}) {
  noBoard();
  $("exFence").style.display = ""; $("exWall").style.display = "none";
  exFence.load(FENCE_DEMO.w, FENCE_DEMO.h, FENCE_DEMO.c, edges);
  if (opt.bad) exFence.setBad(opt.bad);
  if (opt.fill) exFence.setFill(true);
}
function wallShow(m, opt = {}) {
  noBoard(); $("exWall").style.display = "";
  exWall.render(m, opt.me || null, { active: !!opt.active, showRegions: !!opt.regions });
  if (opt.sel !== undefined) { exWall.me = m.turn; exWall.sel = opt.sel; exWall.dest = opt.dest !== undefined ? opt.dest : null; exWall.draw(); }
}
function noBoard() { $("exTile").style.display = "none"; $("exEq").style.display = "none"; $("exColor").style.display = "none"; $("exJanggi").style.display = "none"; $("exCode").style.display = "none"; $("exFlags").style.display = "none"; $("exSpot").style.display = "none"; $("exSym").style.display = "none"; $("exFence").style.display = "none"; $("exWall").style.display = "none"; $("exCube").innerHTML = ""; $("exCube").style.display = "none"; }
const SYM_DEMO = SYM.levels[2].puzzles[0];
let exSymBoard = null;
function symShow(answer) {
  noBoard();
  $("exSym").style.display = "";
  if (!exSymBoard) exSymBoard = new SymBoard($("exSym"));
  exSymBoard.load(SYM_DEMO, answer ? answerState(SYM_DEMO) : initialState(SYM_DEMO), { locked: true });
}
// 카드 장기 설명용 예시
function jgShow(html) {
  noBoard();
  const el = $("exJanggi"); el.style.display = ""; el.innerHTML = html;
  return "";
}
const JG_DEMO = { board: JG.INIT, last: null };
const JG_DEMO_MID = (() => {   // 몇 수 둔 판: 파랑 작은 말이 말(日자) 카드로 갈 수 있는 곳 보여 주기
  const bd = JG.INIT.split("");
  bd[7] = "."; bd[12] = "a"; bd[22] = "."; bd[17] = "b"; bd[26] = "."; bd[20] = "b";
  return { board: bd.join(""), last: { f: 26, t: 20 } };
})();
const JG_DEMO_WIN = (() => {   // 큰 말이 앞으로 나와서 🏁(상대 시작 칸)·🏠(내 시작 칸)이 보이는 판
  const bd = JG.INIT.split("");
  bd[2] = "."; bd[8] = "A"; bd[27] = "."; bd[17] = "B";
  return { board: bd.join(""), last: null };
})();
// 수식 신호등 설명용 예시 (정답 12+3×4=24)
function eqShow(html) {
  noBoard();
  const el = $("exEq"); el.style.display = ""; el.innerHTML = html;
  return "";
}
const EQ_DEMO_ANS = "12+3*4=24";
const EQ_DEMO = ["7+230=237", "13+2*4=21", "12+3*4=24"].map((g) => [g, EQ.signal(g, EQ_DEMO_ANS)]);
// 다빈치 코드·루미큐브 설명용 예시
function tileShow(html) {
  noBoard();
  const el = $("exTile"); el.style.display = ""; el.innerHTML = html;
  return "";
}
const NC_DEMO = {
  opp: [{ t: 2, open: false }, { t: 9, open: true }, { t: 15, open: false }, { t: 22, open: false }],
  mine: [{ t: 1, open: false }, { t: 24, open: false }, { t: 12, open: false }, { t: 19, open: false }],
  mid: [{ t: 4, open: true }, { t: 7, open: false }, { t: 11, open: true }, { t: 16, open: false }],
  open: [{ t: 0, open: true }, { t: 6, open: false }, { t: 13, open: false }, { t: 21, open: false }]
};
// 컬러 링크 설명용 예시
function clShow(html) {
  noBoard();
  const el = $("exColor"); el.style.display = ""; el.innerHTML = html;
  return "";
}
const CL_DEMO = (() => {   // 7×7 판에 몇 색이 놓인 모습과 그 풀이
  const bd = ".".repeat(49).split("");
  bd[8] = "A"; bd[12] = "A"; bd[22] = "B"; bd[40] = "B"; bd[23] = "C"; bd[30] = "H";
  const m = { board: bd.join(""), w: 7, h: 7, last: { cells: "40,30" } };
  const r = CL.solve(m.board, 7, 7, 40000);
  return { m, paths: r.paths || {} };
})();
const CL_ADJ = (() => {   // 붙어 있는 같은 색도 돌아서 6칸 이상이면 OK
  const bd = ".".repeat(49).split(""); bd[16] = "E"; bd[17] = "E";
  return { m: { board: bd.join(""), w: 7, h: 7 }, paths: { E: [16, 9, 2, 3, 10, 17] } };
})();
// 비밀 코드 설명용 예시(늘 같은 문제)
const CODE_DEMO = decodeCodeProblem(0, CODE_POOL[0][0]);
function codeShow(o = {}) {
  noBoard();
  const el = $("exCode"); el.style.display = "";
  el.innerHTML = codeBoardHTML(CODE_DEMO, { lock: true, ...o });
  return "";
}
// 만국기 설명용 예시(늘 같은 그림)
const FLAG_DEMO = decodeFlagSet("kr.jp.it.ie.ca.br.se.ke.in.th|ie.fr.ci.th.cr.kr.ru.ca.pe.mx.cn.jp.vn.no.fi.is.br.ar.de.be");
function flagShow(kind) {
  noBoard();
  const el = $("exFlags"); el.style.display = "";
  if (kind === "one") el.innerHTML = `<div class="flag-one ex"><img src="${flagImg("it")}" alt=""><b>3 / 10</b></div>`;
  else if (kind === "table") el.innerHTML = flagTableHTML(ST.me || {}, 3, [4, 5]);
  else {
    const picks = kind === "pick" ? [0, 5, 7, 11, 16] : [];
    el.innerHTML = `<div class="flag-grid ex">${FLAG_DEMO.choices.map((c, k) => `<div class="fl-cell ${picks.includes(k) ? "on" : ""}"><img src="${flagImg(c)}" alt=""></div>`).join("")}</div>`;
  }
  return "";
}
const SPOT_DEMO = "1_easy";
let exSpot = null;
function spotShow(found, view = "both") {
  noBoard();
  $("exSpot").style.display = "";
  if (!exSpot) exSpot = new SpotGame($("exSpot"));
  exSpot.load(SPOT_DEMO, found, { locked: true });
  exSpot.setView(view);
  return "";
}
const CUBE_DEMO = { L: CUBES[1], key: CUBES[1].puzzles[0] };
function cubeShow(top) {
  noBoard();
  const { L, key } = CUBE_DEMO;
  $("exCube").style.display = "";
  $("exCube").innerHTML = cubeSVG(key, L.w, L.h, { cls: "cube-svg ex" }) + (top ? `<div class="ex-cube-top"><small>위에서 보면 (칸마다 쌓인 수)</small>${cubeTopHTML(key, L.w, L.h)}</div>` : "");
}
const EXPLAIN = {
  fence: [
    { title: "🧩 울타리치기란?", text: "숫자를 보고 점과 점을 이어서\n끊기지 않는 울타리 하나를 완성하는 퍼즐이에요.", show: () => fenceShow(new Set()) },
    { title: "숫자의 뜻", text: "칸 안의 숫자는 그 칸을 둘러싼 울타리 개수예요.\n3이면 네 변 중 세 곳에 울타리가 있어요. 숫자가 없는 칸은 몰라요!",
      show: () => {
        const i = [...FENCE_DEMO.c].findIndex((ch) => ch === "3");
        const k = i < 0 ? [...FENCE_DEMO.c].findIndex((ch) => ch !== ".") : i;
        const r = Math.floor(k / FENCE_DEMO.w), c = k % FENCE_DEMO.w, w = FENCE_DEMO.w, HE = (FENCE_DEMO.h + 1) * w;
        const around = [r * w + c, (r + 1) * w + c, HE + r * (w + 1) + c, HE + r * (w + 1) + c + 1];
        fenceShow(new Set(around.filter((e) => FENCE_DEMO.ans.has(e))), { bad: [k] });
      } },
    { title: "하나로 닫힌 울타리", text: "울타리는 끊기지 않고 하나로 닫혀야 해요.\n두 개로 나뉘면 안 되고, 모든 점을 쓸 필요는 없어요.", show: () => fenceShow(FENCE_DEMO.ans, { fill: true }) },
    { title: "울타리 치는 법", text: "점과 점 사이를 톡 누르거나, 점을 따라 쭉 그어요.\n[지우기]를 켜고 울타리를 누르면 지워져요.", show: () => fenceShow(new Set([...FENCE_DEMO.ans].slice(0, Math.ceil(FENCE_DEMO.ans.size / 2)))) },
    { title: "점수", text: "제출은 딱 한 번! 시간 안에 맞히면 모두 같은 점수예요. 빨리 낸다고 더 주지 않으니 차분히 확인하고 내요.\n어려운 단계일수록 점수가 커져요.",
      show: (r) => { noBoard(); const P = roomPts(r, lvMult("fence")); return pill(`맞히면 ${P.base}점`, "g") + pill("빨리 내도 점수는 같아요", "y") + pill(P.mult ? "어려운 단계 ×1.5까지" : "배율 없음", "p") + pill(`틀려도 참여 ${P.part}점`); } }
  ],
  wallgo: [
    { title: "🧱 벽바둑 1이란?", text: "친구들과 2~4명이 겨루는 땅따먹기 게임이에요. 7×7 판을 써요.\n2명이면 말 4개씩, 3~4명이면 말 2개씩!", show: () => wallShow(WG_DEMO.init) },
    { title: "말 놓기", text: "처음엔 정해진 자리에 말이 놓여 있어요. 나머지 말은 순서대로 빈칸에 직접 놓아요.\n2명: 분홍 → 파랑 → 파랑 → 분홍 · 3~4명: 한 개씩 거꾸로 순서", show: () => wallShow(WG_DEMO.placed) },
    { title: "말 움직이기", text: "내 차례엔 내 말 하나를 꼭 1~2칸 움직여요. 제자리는 안 돼요!\n상하좌우로, 꺾어서 가도 돼요. 초록 칸이 갈 수 있는 곳! 움직일 말이 하나도 없으면 차례가 저절로 넘어가요.",
      show: () => wallShow(WG_DEMO.placed, { active: true, sel: WG_DEMO.placed.stones[WG_DEMO.placed.turn][0] }) },
    { title: "벽 세우기", text: "움직인 칸의 둘레 중 한 곳에 벽을 꼭 세워요. (주황 점선)\n벽과 다른 말은 지나갈 수 없고, 세운 벽은 없앨 수 없어요.",
      show: () => { const m = WG_DEMO.mid, lm = WG.legalMoves(m, m.turn)[0]; wallShow(m, lm ? { active: true, sel: lm.from, dest: lm.to } : {}); } },
    { title: "끝과 승부", text: "서로 다른 색 말이 같은 공간에 없으면 끝!\n내 말만 있는 공간의 칸 수가 내 땅이에요. 땅이 넓은 순서로 등수가 정해져요.",
      show: () => { const m = WG_DEMO.end; wallShow(m, { regions: true }); return pill(`분홍 땅 ${m.scores.a}칸`, "p") + pill(`파랑 땅 ${m.scores.b}칸`); } },
    { title: "시간과 점수", text: "한 수마다 제한 시간이 있어요. 시간이 지나면 아무 곳에나 저절로 둬요.\n져도 참여 점수를 받아요!",
      show: (r) => { noBoard(); const W = roomWg(r, lvMult("wallgo")); return pill(`한 수 ${(r && r.turnSec) || DEFAULT_TURN}초`) + pill(`1등 ${W.win}점`, "g") + pill(`중간 등수·무승부 ${W.draw}점`, "y") + pill(`꼴찌 ${W.lose}점`, "p"); } }
  ],
  wallgo2: [
    { title: "🔷 벽바둑 2란?", text: "벽바둑 1과 같은 땅따먹기인데, 말이 두 종류예요!\n네모 말과 동그라미 말을 잘 골라 써야 해요.", show: () => wallShow(WG2_DEMO.init) },
    { title: "말 놓기", text: "2명: 네모 2개 + 동그라미 2개 (정해진 자리에 하나씩, 직접 놓기도 하나씩)\n3~4명: 네모 1개(정해진 자리) + 동그라미 1개(직접 놓기)", show: () => wallShow(WG2_DEMO.placed) },
    { title: "🟦 네모 말", text: "한 방향으로 곧게 1~2칸 가요.\n꺾을 수는 없고, 제자리도 안 돼요.",
      show: () => { const m = WG2_DEMO.placed; wallShow(m, { active: true, sel: wg2Sel(m, "s") }); return pill("곧게 1~2칸", "y"); } },
    { title: "⚪ 동그라미 말", text: "꼭 2칸을 ㄱ자로 움직여요. 상하좌우로 한 칸 간 다음, 거기서 반드시 꺾어서 한 칸 더!\n그래서 대각선 칸에 도착해요. 한 칸만 가거나 곧게 2칸 가는 건 안 돼요. 지나가는 칸에 벽이나 말이 있으면 그 길로는 못 가요.",
      show: () => { const m = WG2_DEMO.placed; wallShow(m, { active: true, sel: wg2Sel(m, "r") }); return pill("한 칸 → 꺾어서 한 칸 (ㄱ자)", "g") + pill("한 칸만 ✕ · 곧게 2칸 ✕", "p"); } },
    { title: "벽 세우기와 끝", text: "움직인 칸 둘레에 벽을 꼭 하나 세워요.\n서로 다른 색 말이 같은 공간에 없으면 끝! 내 말만 있는 공간이 내 땅이에요.",
      show: () => { const m = WG2_DEMO.end; wallShow(m, { regions: true }); return pill(`분홍 땅 ${m.scores.a}칸`, "p") + pill(`파랑 땅 ${m.scores.b}칸`); } },
    { title: "시간과 점수", text: "한 수마다 제한 시간이 있어요. 시간이 지나면 아무 곳에나 저절로 둬요.\n져도 참여 점수를 받아요!",
      show: (r) => { noBoard(); const W = roomWg(r, lvMult("wallgo2")); return pill(`한 수 ${(r && r.turnSec) || DEFAULT_TURN}초`) + pill(`1등 ${W.win}점`, "g") + pill(`중간 등수·무승부 ${W.draw}점`, "y") + pill(`꼴찌 ${W.lose}점`, "p"); } }
  ],
  sym: [
    { title: "🦋 대칭 퍼즐이란?", text: "흩어진 조각들을 모아서 선대칭 모양을 만드는 퍼즐이에요.\n선대칭: 한 줄을 따라 접으면 양쪽이 꼭 겹치는 모양!", show: () => symShow(false) },
    { title: "옮기고 돌리기", text: "조각을 손가락으로 끌면 옮겨져요.\n조각을 한 번 톡 누르면 오른쪽으로 90° 돌아가요. (뒤집기는 안 돼요)", show: () => { symShow(false); return pill("끌기 = 옮기기", "y") + pill("톡 = 돌리기", "g"); } },
    { title: "완성하면 저절로 제출!", text: "조각을 모두 겹치지 않게 붙여서 선대칭 모양을 만들면 바로 제출돼요.\n대칭축은 세로·가로·대각선 어느 쪽이든 괜찮아요. 정답 모양이 여러 개일 수도 있어요!", show: () => { symShow(true); return pill("점선 = 대칭축", "p"); } },
    { title: "점수", text: "시간 안에 완성하면 모두 같은 점수예요!\n어려운 단계일수록 점수가 커져요.",
      show: (r) => { noBoard(); const P = roomPts(r, lvMult("sym")); return pill(`완성 ${P.base}점`, "g") + pill("빨리 해도 점수는 같아요", "y") + pill(P.mult ? "어려운 단계 ×1.5까지" : "배율 없음") + pill(`틀려도 참여 ${P.part}점`); } }
  ],
  flags: [
    { title: "🚩 만국기란?", text: "국기 10개가 1.5초씩 하나씩 나와요. 같은 순서로 3번 보여 줄 테니 잘 외워 두세요!\n그다음 국기 20개가 한꺼번에 나오면, 그중 앞에서 본 국기 5개를 골라요.", show: () => flagShow("one") + pill("① 👀 10개 × 1.5초 × 3번", "y") },
    { title: "20개 중 5개 고르기", text: "보기 20개 중 앞에서 나온 국기는 딱 5개뿐이에요. 톡 누르면 동그라미, 다시 누르면 취소!\n고르는 시간은 선생님이 정해요. 5개를 다 고르고 [✅ 결정]을 누르면 확정돼요. 시간이 끝나면 고른 것까지만 채점해요.",
      show: () => flagShow("pick") + pill("② 🔎 5개 고르기", "y") + pill("다시 누르면 취소") },
    { title: "😈 비슷한 국기 조심!", text: "색과 줄무늬가 비슷한 국기가 섞여 나와요. 이탈리아와 아일랜드, 코트디부아르처럼요!\n색의 순서와 가운데 무늬까지 꼼꼼히 외워야 해요.", show: () => flagShow("grid") + pill("비슷한 국기 = 함정", "p") },
    { title: "다 함께 시작!", text: "선생님이 스타트하면 10초 뒤에 모두 함께 1세트가 시작되고, 다음 세트도 함께 넘어가요.\n친구 화면을 보지 말고, 내가 외운 것만 골라요!\n세트마다 맞힌 개수가 점수예요(최대 5점).", show: () => flagShow("table") + pill("세트 점수 = 맞힌 개수", "g") },
    { title: "점수", text: "마지막 세트가 끝나면 저절로 제출돼요. 맞힌 국기 개수만큼 점수를 받아요.\n비슷한 국기가 많고, 국기를 보는 시간이 짧을수록 점수가 커져요.",
      show: (r) => { const P = roomPts(r, lvMult("flags")); flagShow("table"); const m = flagMult(flagCfgOf({ flags: (r && r.flagCfg) || (r && r.flags) })); return pill(`모두 맞히면 ${P.base}점`, "g") + pill("맞힌 개수만큼", "p") + pill(P.mult ? `이번 설정 ×${m}` : "배율 없음"); } }
  ],
  equation: [
    { title: "🚦 수식 신호등이란?", text: "둘이 각자 9칸짜리 비밀 수식을 정하고, 상대의 수식을 먼저 맞히는 대결이에요.\n추측을 내면 칸마다 신호등 색으로 힌트가 나와요.",
      show: () => eqShow(EQ.rowHTML(EQ_DEMO_ANS, "GGGGGGGGG", { cls: "eq-secret" })) + pill("2명 대결", "y") + pill("9칸 비밀 수식") },
    { title: "✍️ 비밀 수식 정하기", text: "0~9와 + − × ÷ = 로 9칸을 꽉 채운 참인 수식을 정해요. 등호는 딱 1개!\n기호를 연달아 쓰거나, 05처럼 0으로 시작하는 수, 곱셈 기호 생략은 안 돼요. ×·÷를 먼저 계산해요.",
      show: () => eqShow(["12+3*4=24", "15+3*4=27", "7+230=237"].map((g) => EQ.rowHTML(g, "", { cls: "eq-secret" })).join("")) + pill("× ÷ 먼저 계산", "y") + pill("등호는 딱 1개", "g") + pill("제곱은 없어요", "p") },
    { title: "🚦 신호 보기", text: "추측은 9칸만 채우면 돼요(참인 수식이 아니어도 돼요). 🟢 초록은 자리까지 맞음, 🟡 노랑은 정답에 있지만 자리가 다름, 🔴 빨강은 정답에 없는 문자예요.\n노랑은 그 문자가 정답에 몇 번 나오는지는 알려 주지 않아요.",
      show: () => eqShow(EQ.boardHTML(EQ_DEMO, null, { rows: 3 })) + pill("🟢 자리까지", "g") + pill("🟡 있지만 다른 자리", "y") + pill("🔴 없음", "p") },
    { title: "🏁 이기는 방법", text: "차례마다 둘이 함께 추측을 내고, 둘 다 내면 신호가 함께 열려요. 모든 칸이 초록이면 승리!\n같은 차례에 둘 다 맞히면 수식을 새로 정해서 재경기해요.",
      show: () => { noBoard(); return pill("먼저 다 초록 = 승리", "g") + pill("같은 차례에 둘 다 = 재경기", "y"); } },
    { title: "⌨️ 입력하기", text: "아래 키를 눌러 9칸을 채우고 [✅ 내기]를 눌러요. 키 색은 지금까지 나온 가장 좋은 신호예요.\n수식 정하기에서는 🎲 예시 수식으로 아무 수식이나 받아서 고쳐 써도 돼요.",
      show: () => eqShow(EQ.keypadHTML(EQ_DEMO.slice(0, 2), { ready: false })) },
    { title: "시간과 점수", text: "수식 정하기는 2분, 추측은 한 차례 90초예요. 시간이 지나면 수식은 아무거나 정해지고, 추측은 그 차례를 건너뛰어요.\n10차례까지 못 맞히면 마지막 추측의 초록이 많은 사람이 이겨요.",
      show: (r) => { noBoard(); const W = roomWg(r, lvMult("equation")); return pill(`정하기 ${EQ.WRITE_SEC / 60}분`) + pill(`추측 ${EQ.GUESS_SEC}초`) + pill(`최대 ${EQ.MAX_TURNS}차례`) + pill(`승리 ${W.win}점`, "g") + pill(`무승부 ${W.draw}점`, "y") + pill(`패배 ${W.lose}점`, "p"); } }
  ],
  davinci: [
    { title: "🔢 다빈치 코드란?", text: "검정·하양 숫자 타일(0~11)을 내 앞에 숨겨 세워 두고, 상대 타일의 숫자를 추리해서 맞히는 대결이에요.\n상대의 숨은 타일을 먼저 모두 열면 승리!",
      show: () => tileShow(NC.rowHTML(NC_DEMO.opp, {}) + NC.rowHTML(NC_DEMO.mine, { mine: true })) + pill("2명 대결", "y") + pill("각자 4장으로 시작") },
    { title: "📏 타일 놓는 순서", text: "타일은 언제나 왼쪽이 작은 숫자, 오른쪽이 큰 숫자예요. 숫자가 같으면 검정이 왼쪽!\n그래서 열린 타일 사이에 있는 숨은 타일은 그 사이 숫자예요. 이게 추리의 열쇠예요.",
      show: () => tileShow(NC.rowHTML(NC_DEMO.mid, {})) + pill("왼쪽 작은 수 → 오른쪽 큰 수", "y") + pill("같은 수면 검정이 왼쪽", "g") },
    { title: "⭐ 별 타일", text: "별 타일(★)은 숫자가 없어서 내가 원하는 자리에 놓을 수 있어요(처음 받았을 때도, 가져왔을 때도).\n상대 별 타일을 맞히려면 숫자 대신 ★을 골라요.",
      show: () => tileShow(NC.tileHTML(24) + NC.tileHTML(25)) + pill("★ = 자리를 내가 정함", "y") },
    { title: "🎯 내 차례", text: "① 더미에서 검정이나 하양 타일을 하나 가져와요.\n② 상대의 숨은 타일 하나를 누르고 숫자를 골라요.\n맞으면 그 타일이 열리고, 한 번 더 맞히거나 멈출 수 있어요. 멈추면 가져온 타일은 숨긴 채로 내 줄에 들어가요.",
      show: () => tileShow(NC.poolHTML({ pool: [0, 1, 2, 3, 4, 5] }, true) + NC.padHTML()) + pill("① 가져오기", "y") + pill("② 숫자 맞히기", "g") },
    { title: "❌ 틀리면", text: "틀리면 가져온 타일을 모두가 보게 열어서 내 줄에 놓아요(더미가 비었으면 내 숨은 타일 하나를 직접 열어요).\n내 타일이 모두 열리면 져요. 그러니 자신 있을 때만 한 번 더!",
      show: () => tileShow(NC.rowHTML(NC_DEMO.open, { mine: true })) + pill("틀리면 내 타일 공개", "p") },
    { title: "시간과 점수", text: "가져오기·맞히기·자리 고르기마다 제한 시간이 있어요. 시간이 지나면 아무렇게나 골라져요.\n선생님이 라운드를 끝내면 상대 타일을 더 많이 연 사람이 이겨요.",
      show: (r) => { noBoard(); const W = roomWg(r, lvMult("davinci")); return pill(`한 단계 ${(r && r.turnSec) || DEFAULT_TURN}초`) + pill(`승리 ${W.win}점`, "g") + pill(`무승부 ${W.draw}점`, "y") + pill(`패배 ${W.lose}점`, "p"); } }
  ],
  tiles: [
    { title: "🌈 루미큐브란?", text: "4가지 색(♥빨강 ◆파랑 ●주황 ▲검정) 1~13 숫자 타일과 만능 타일(★)로 묶음을 만들어 바닥에 내려놓는 대결이에요.\n각자 14장으로 시작하고, 받침대를 먼저 비우면 승리!",
      show: () => tileShow(`<div class="td-rack demo">${[0, 14, 28, 45, 5, 6, 7, 104].map((t) => TD.tileHTML(t)).join("")}</div>`) + pill("2명 대결", "y") + pill("각자 14장") },
    { title: "🧩 묶음 만들기", text: "묶음은 두 가지예요.\n그룹: 같은 숫자 · 서로 다른 색 3~4개. 연속: 같은 색 · 이어지는 숫자 3개 이상(13 다음은 1이 아니에요).\n만능 타일(★)은 어떤 타일 대신으로도 쓸 수 있어요.",
      show: () => tileShow([[6, 19, 32], [2, 3, 4, 5], [9, 104, 11]].map((x) => `<div class="td-set good">${x.map((t) => TD.tileHTML(t)).join("")}</div>`).join("")) + pill("그룹: 같은 숫자 다른 색", "y") + pill("연속: 같은 색 이어진 숫자", "g") },
    { title: "3️⃣0️⃣ 처음 내려놓기", text: "처음 내려놓을 때는 내 타일로만 만든 묶음의 숫자 합이 30 이상이어야 해요.\n예) 10·11·12(합 33)는 OK, 1·2·3(합 6)은 아직 안 돼요.",
      show: () => tileShow(`<div class="td-set good">${[9, 10, 11].map((t) => TD.tileHTML(t)).join("")}</div><div class="td-set bad">${[13, 14, 15].map((t) => TD.tileHTML(t)).join("")}</div>`) + pill("처음엔 합 30 이상", "y") + pill("내 타일로만", "p") },
    { title: "🔀 바닥 고쳐 쓰기", text: "한 번 내려놓은 뒤로는 바닥에 있는 묶음을 나누고 붙이며 고쳐 쓸 수 있어요.\n단, 바닥에 있던 타일은 받침대로 가져올 수 없고, 차례가 끝날 때 바닥의 모든 묶음이 맞아야 해요.",
      show: () => tileShow(`<div class="td-set good">${[2, 3, 4, 5].map((t) => TD.tileHTML(t)).join("")}</div><div class="td-set good">${[6, 7, 8].map((t) => TD.tileHTML(t)).join("")}</div>`) + pill("묶음 나누기·붙이기 OK", "g") + pill("바닥 → 받침대 X", "p") },
    { title: "✋ 내 차례", text: "타일을 눌러 고른 뒤 묶음이나 「새 묶음」을 누르면 옮겨져요(끌어서 놓아도 돼요).\n다 됐으면 [✅ 차례 끝내기]! 낼 게 없으면 [🎁 타일 가져오기]로 1개를 가져가요.",
      show: () => { noBoard(); return pill("누르고 → 놓을 곳 누르기", "y") + pill("✅ 차례 끝내기", "g") + pill("🎁 타일 가져오기"); } },
    { title: "시간과 점수", text: `한 차례는 ${TD.TURN_SEC / 60}분이에요. 시간이 지나면 내려놓던 타일은 받침대로 돌아가고 타일 1개를 가져와요.\n선생님이 라운드를 끝내면 남은 타일 숫자의 합이 작은 사람이 이겨요(만능은 30).`,
      show: (r) => { noBoard(); const W = roomWg(r, lvMult("tiles")); return pill(`한 차례 ${TD.TURN_SEC / 60}분`) + pill(`승리 ${W.win}점`, "g") + pill(`무승부 ${W.draw}점`, "y") + pill(`패배 ${W.lose}점`, "p"); } }
  ],
  colorlink: [
    { title: "🔗 컬러 링크란?", text: "둘이 번갈아 판에 색깔 말을 놓는 대결이에요. 14가지 색 말이 2개씩 있고 둘이 함께 써요.\n판 위의 같은 색 두 말은 언제나 길로 이어질 수 있어야 해요.",
      show: () => clShow(CL.boardHTML(CL_DEMO.m, { small: true })) + pill("2명 대결", "y") + pill("14색 × 2개 함께 쓰기") },
    { title: "말 놓기", text: "선공의 첫 차례는 말 1개, 그 뒤로는 차례마다 서로 다른 색 말 2개를 빈 칸에 놓아요.\n놓을 때는 정말 이어질 수 있는지 검사하지 않아요. 그래서 상대를 속이는 수(블러핑)도 돼요!",
      show: () => clShow(CL.trayHTML(CL_DEMO.m.board, { mode: "place" }).replace(/data-ck=/g, "data-x=")) + pill("① 색 고르기", "y") + pill("② 빈 칸 누르기", "g") + pill("한 차례에 같은 색 2개 X", "p") },
    { title: "🔗 잇는 규칙", text: "같은 색 두 말은 상하좌우로 이어진 길로 이어야 하고, 길은 양 끝 말까지 세어 6칸 이상!\n길끼리 겹치거나 다른 말을 지나가면 안 돼요. 바로 붙은 같은 색도 빙 돌아 6칸이면 돼요.",
      show: () => clShow(CL.boardHTML(CL_DEMO.m, { small: true, paths: CL_DEMO.paths, partner: new Set(["C", "H"]) }) + CL.boardHTML(CL_ADJ.m, { small: true, paths: CL_ADJ.paths })) + pill("6칸 이상", "g") + pill("겹치기 X", "p") + pill("짝 없는 말은 길 끝에 짝", "y") },
    { title: "🚫 불가능 선언", text: "상대가 놓은 판이 절대 다 이어질 수 없다고 생각하면, 내 차례에 놓는 대신 「불가능 선언」!\n놓을 빈 칸이나 남은 색이 모자라면 꼭 선언해야 해요.",
      show: () => { noBoard(); return pill("🚫 내 차례에 선언", "p") + pill("상대가 놓은 다음부터") + pill("못 놓으면 꼭 선언", "y"); } },
    { title: "✍️ 증명하기", text: "선언을 받으면 바로 전에 놓은 사람이 3분 안에 증명해요. 말을 누르고 이웃 칸을 차례로 누르거나 끌어서 모든 색의 길을 그려요.\n짝 없는 말은 6칸 이상 길을 그리면 길 끝에 짝이 놓여요. 증명하면 증명한 사람이, 못 하면 선언한 사람이 이겨요.",
      show: () => clShow(CL.boardHTML(CL_DEMO.m, { small: true, paths: CL_DEMO.paths, partner: new Set(["C", "H"]) })) + pill("증명 성공 = 증명한 사람 승", "g") + pill("포기·시간 초과 = 선언한 사람 승", "p") },
    { title: "시간과 점수", text: "한 차례(말 놓기)를 정해진 시간 안에 해요. 시간이 지나면 아무 곳에나 저절로 놓여요.\n오래 끌어서 끝나지 않거나 선생님이 라운드를 끝내면 무승부예요.",
      show: (r) => { noBoard(); const W = roomWg(r, lvMult("colorlink")); return pill(`한 차례 ${(r && r.turnSec) || DEFAULT_TURN}초`) + pill(`증명 ${CL.PROOF_SEC / 60}분`) + pill(`승리 ${W.win}점`, "g") + pill(`무승부 ${W.draw}점`, "y") + pill(`패배 ${W.lose}점`, "p"); } }
  ],
  janggi: [
    { title: "🐾 카드 장기란?", text: "가로 5칸, 세로 6칸 판에서 둘이 겨루는 장기예요. 각자 큰 말 👑 1개와 작은 말 3개!\n어떻게 움직일지는 내가 미리 정해 둔 카드 순서가 정해요.",
      show: () => jgShow(JG.boardHTML(JG_DEMO, "b", { small: true })) + pill("2명 대결", "y") + pill("👑 큰 말 1 + 작은 말 3") },
    { title: "카드 5장", text: "쥐·원숭이·코끼리·기린·말 카드가 한 장씩 있어요. 카드 그림의 점이 갈 수 있는 칸이에요.\n기린과 말은 다른 말을 뛰어넘어요. 코끼리는 가운데 칸이 막히면 2칸을 못 가요.",
      show: () => jgShow(`<div class="jg-cards">${JG.CARD_KEYS.map((k) => JG.cardHTML(k)).join("")}</div><div class="jg-hows">${JG.CARD_KEYS.map((k) => `<span>${JG.CARDS[k].em} <b>${JG.CARDS[k].name}</b> ${JG.CARDS[k].how}</span>`).join("")}</div>`) },
    { title: "🃏 순서 정하기", text: "시작하기 전에 카드 5장의 순서를 몰래 정해요. 첫 카드만 서로 공개돼요!\n후공은 첫 묶음에서 4장만 쓰고 5번째는 버려요. 카드를 다 쓰면 그 자리에서 다음 5장의 순서를 다시 정해요.",
      show: () => jgShow(JG.arrangeHTML("hgr", "")) + pill("카드를 쓸 순서대로 톡톡", "y") + pill("처음 1분 · 다시 정할 때 40초", "p") },
    { title: "움직이기", text: "내 차례에는 지금 공개된 내 카드의 행마로 내 말 하나를 움직여요. 큰 말도 작은 말도 돼요.\n상대 말이 있는 칸으로 가면 그 말을 잡아요. 움직일 말이 없으면 카드만 쓰고 넘어가요.",
      show: () => jgShow(JG.boardHTML(JG_DEMO_MID, "b", { small: true, sel: 17, dests: JG.dests(JG_DEMO_MID.board, 17, "h") }) + `<div class="jg-cards one">${JG.cardHTML("h", "cur")}</div>`) + pill("① 내 말 톡", "y") + pill("② 초록 점 톡", "g") + pill("상대 말 칸 = 잡기", "p") },
    { title: "🏆 이기는 방법", text: "상대 큰 말 👑을 잡거나, 내 큰 말이 상대 큰 말의 시작 칸 🏁에 들어가면 승리!\n상대의 다음 카드는 공개돼 있어요. 상대가 그 카드로 내 큰 말을 잡을 수 있는지 꼭 살펴요.",
      show: () => jgShow(JG.boardHTML(JG_DEMO_WIN, "b", { small: true })) + pill("👑 잡기 = 승리", "g") + pill("🏁 상대 시작 칸 = 승리", "g") + pill("내 🏠도 지켜요", "p") },
    { title: "시간과 점수", text: "한 수를 정해진 시간 안에 둬요. 시간이 지나면 아무 곳에나 저절로 둬요.\n둘이 합쳐 100수 동안 승부가 안 나거나 선생님이 라운드를 끝내면 무승부예요.",
      show: (r) => { noBoard(); const W = roomWg(r, lvMult("janggi")); return pill(`한 수 ${(r && r.turnSec) || DEFAULT_TURN}초`) + pill(`승리 ${W.win}점`, "g") + pill(`무승부 ${W.draw}점`, "y") + pill(`패배 ${W.lose}점`, "p"); } }
  ],
  code: [
    { title: "🔐 비밀 코드란?", text: "카드마다 알파벳·숫자·색·모양이 있어요. 숫자는 알파벳 순서예요(A=1, B=2 …).\n단서를 모두 지키는 카드 몇 장이 비밀 코드예요. 단서를 보고 그 카드를 찾아내요!", show: () => codeShow() + pill("카드 = 알파벳 · 숫자 · 색 · 모양", "y") },
    { title: "단서 읽기", text: "'가장 작은 카드'는 비밀 코드 카드 중에서 숫자가 가장 작은 카드예요.\n단서를 모두 지키는 카드 조합은 딱 하나뿐이에요! 정답을 고르면 단서마다 ✔가 붙어요.",
      show: () => codeShow({ sel: CODE_DEMO.ans, check: true }) + pill("단서를 모두 지키면 정답", "g") },
    { title: "고르고 열기", text: "카드를 톡 눌러 고르고, 다 고르면 [🔓 열기]를 눌러요.\n틀리면 10초 동안 다시 낼 수 없어요. [✖ 표시]로 아닌 카드를 흐리게 해 두면 생각하기 쉬워요.",
      show: () => codeShow({ sel: CODE_DEMO.ans.slice(0, 1), x: [0, 1, 2].filter((i) => !CODE_DEMO.ans.includes(i)) }) + pill("톡 = 고르기", "y") + pill("✖ 표시 = 흐리게") + pill("틀리면 10초 기다리기", "p") },
    { title: "문제와 시간", text: "한 게임에 문제가 여러 개 나와요. 한 문제를 풀면 바로 다음 문제!\n친구 화면을 보지 말고, 내 힘으로 풀어 봐요.",
      show: (r) => { noBoard(); const C = r && r.codeCfg ? { ...DEFAULT_CODECFG, ...r.codeCfg } : DEFAULT_CODECFG; return pill(`${C.n}문제`, "y") + pill(`한 문제 ${fmtTime(C.sec)} · 모두 ${fmtTime(C.n * C.sec)}`) + pill("문제는 친구마다 달라요", "p"); } },
    { title: "점수", text: "승부를 가리는 게임이 아니에요! 정해진 시간 안에 푼 문제 수만큼 점수를 받아요.\n어려운 단계일수록 점수가 커져요.",
      show: (r) => { noBoard(); const P = roomPts(r, lvMult("code")); return pill(`모두 풀면 ${P.base}점`, "g") + pill("푼 문제 수만큼", "y") + pill(P.mult ? "어려운 단계 ×1.5까지" : "배율 없음") + pill(`못 풀어도 참여 ${P.part}점`, "p"); } }
  ],
  spot: [
    { title: "🔍 달라진 그림 찾기란?", text: "먼저 원래 그림을 잘 보고 외워요. 시간이 지나면 원래 그림은 사라져요!\n그다음 몇 곳이 바뀐 그림이 나오면, 외운 것과 달라진 곳을 모두 찾아요.", show: () => spotShow([], "orig") + pill("① 👀 외우기", "y") },
    { title: "👀 외우는 시간", text: "원래 그림만 보여요. 무엇이 어디에, 무슨 색으로 있는지 잘 외워요.\n다 외웠으면 [✅ 다 외웠어요]를 눌러도 돼요. 외우기가 끝나면 2초 동안 빈 화면이 나온 뒤 바뀐 그림이 나와요.",
      show: () => spotShow([], "orig") + pill("시간이 끝나면 그림이 사라져요", "p") },
    { title: "🎯 누를 기회", text: "누를 수 있는 기회는 바뀐 곳 개수만큼이에요. 5곳이 바뀌었으면 5번!\n틀린 곳을 누르면 기회가 하나 줄어요. 아무 데나 누르지 말고 확실한 곳만 눌러요.",
      show: () => spotShow([0], "chg") + pill("기회 = 바뀐 곳 개수", "y") + pill("틀리면 기회 −1", "p") },
    { title: "찾으면 톡!", text: "원래 그림은 사라지고 바뀐 그림만 나와요.\n외운 것과 달라진 곳을 톡 눌러요. 맞으면 ⭕, 틀리면 ✕!\n기회를 다 쓰거나 모두 찾으면 저절로 제출돼요.",
      show: () => spotShow([0, 1], "chg") + pill("② 🔍 찾기", "y") + pill("맞으면 ⭕", "g") + pill("틀리면 ✕ · 기회 −1", "p") },
    { title: "🔍 크게 보기", text: "작은 곳이 잘 안 보이면 [🔍 크게]를 눌러요.\n크게 본 채로 그림을 끌면 둘러볼 수 있어요.", show: () => spotShow([], "chg") + pill("🔍 크게 / 작게", "y") + pill("끌기 = 둘러보기") },
    { title: "점수", text: "바뀐 곳을 모두 찾으면 저절로 제출! 시간 안에 찾으면 빨리 찾아도 늦게 찾아도 같은 점수예요.\n일부만 찾아도 찾은 만큼 점수를 받아요. ⭐가 많고 어려운 단계일수록 점수가 커져요.",
      show: (r) => { const P = roomPts(r, lvMult("spot")); return spotShow([0, 1, 2, 3, 4], "both") + pill(`모두 찾으면 ${P.base}점`, "g") + pill("일부만 찾으면 찾은 만큼", "p") + pill(P.mult ? "어려운 단계 ×1.5까지" : "배율 없음"); } }
  ],
  cube: [
    { title: "🧊 큐브 세기란?", text: "쌓여 있는 큐브가 모두 몇 개인지 세는 게임이에요.\n한 판에 여러 문제(선생님이 정해요)! 정확하게, 그리고 빠르게 세어 봐요.", show: () => cubeShow(false) },
    { title: "보이지 않는 큐브도 세요", text: "큐브는 공중에 떠 있지 않아요. 위에 큐브가 보이면 그 아래에도 큐브가 있어요.\n칸마다 몇 층인지 세어서 모두 더하면 돼요!", show: () => { cubeShow(true); return pill(`이 모양은 모두 ${cubeCount(CUBE_DEMO.key)}개`, "g"); } },
    { title: "답 입력하기", text: "숫자 버튼으로 개수를 누르고 [확인]을 눌러요.\n확인하면 바로 다음 문제로 넘어가고, 앞 문제는 고칠 수 없어요.", show: () => { cubeShow(false); return pill("숫자 누르기 → 확인", "y") + pill("⌫ 로 지우기"); } },
    { title: "점수", text: "모든 문제를 맞히면 기본 점수! 빨리 끝내도 점수는 같으니 차분히 세어요.\n일부만 맞혀도 맞힌 만큼 점수를 받아요. 어려운 단계일수록 점수가 커져요.",
      show: (r) => { noBoard(); const P = roomPts(r, lvMult("cube")); return pill(`모두 맞히면 ${P.base}점`, "g") + pill("일부만 맞히면 맞힌 만큼", "p") + pill(P.mult ? "어려운 단계 ×1.5까지" : "배율 없음"); } }
  ]
};
let exKey = null;
Object.values(GUIDE_IMG).flat().forEach((n) => { const im = new Image(); im.src = `img/${n}.jpg`; });
// 설명 화면 모드: room(선생님이 넘김, 학생은 보기만) / teacher(선생님 조작) / local(학생이 혼자 넘겨 봄)
const EXM = { mode: null, game: null, step: 0 };
function showExplain(r, teacher) {
  const ex = r && r.explain;
  if (!ex || !EXPLAIN[ex.game]) { hideExplain(); return; }
  EXM.mode = teacher ? "teacher" : "room";
  drawExplain(ex.game, ex.step || 0, r);
}
function openHowTo(game) {
  Object.assign(EXM, { mode: "local", game, step: 0 });
  drawExplain(game, 0, ST.room);
}
function drawExplain(game, stepIn, r) {
  const steps = EXPLAIN[game], local = EXM.mode === "local", ctrl = EXM.mode !== "room";
  const step = Math.max(0, Math.min(steps.length - 1, stepIn)), S = steps[step];
  $("explainView").classList.remove("hidden");
  $("exCtrl").classList.toggle("hidden", !ctrl);
  $("exWait").classList.toggle("hidden", ctrl);
  $("exPrev").disabled = step === 0;
  $("exNext").textContent = step === steps.length - 1 ? (local ? "다 봤어요" : "설명 다 했어요") : "다음";
  $("exEnd").textContent = local ? "닫기" : "설명 끝내기";
  $("exEnd").classList.toggle("danger", !local);
  $("exEnd").classList.toggle("ghost", local);
  const ex = { game, step };
  const key = game + ":" + step + ":" + EXM.mode;
  if (key === exKey) return;
  exKey = key;
  $("exGame").textContent = `${GAMES[ex.game].icon} ${GAMES[ex.game].name} 게임 설명`;
  $("exStep").textContent = `${step + 1} / ${steps.length}`;
  $("exDots").innerHTML = steps.map((_, k) => `<i class="${k === step ? "on" : ""}"></i>`).join("");
  const gi = GUIDE_IMG[ex.game] || GUIDE_IMG.fence;
  $("exImg").src = `img/${gi[step % gi.length]}.jpg`;
  $("exTitle").textContent = S.title;
  $("exText").textContent = S.text;
  const extra = S.show(r) || "";
  $("exExtra").innerHTML = extra;
}
function hideExplain() { $("explainView").classList.add("hidden"); exKey = null; EXM.mode = null; }

// ---------- 엔젤스 플랜 소개 (포롱이) ----------
const INTRO = [
  { img: "porong-host", text: "안녕! 나는 엔젤스 플랜의 구름 천사, 포롱이야! 뿅!" },
  { img: "porong-wand", text: "엔젤스 플랜은 우리 반 친구들이 함께 머리를 쓰는 두뇌 게임 대회야." },
  { img: "porong-wave", text: "여기서는 아무도 탈락하지 않아. 처음부터 끝까지 모두 함께 게임을 즐기는 거야!" },
  { img: "porong-oh", text: "이기는 것도 좋지만, 규칙을 지키고 친구를 응원하는 따뜻한 천사 마음이 더 중요해." },
  { img: "porong-cheerup", text: "틀리거나 져도 괜찮아. 다시 도전하는 친구가 진짜 멋진 천사야!" },
  { img: "porong-trophy", text: "게임에서 점수를 모으면 천사 날개가 쑥쑥 자라! 그럼 시작해 볼까? 두근두근~" }
];
const IN = { i: 0, typing: null, full: "" };
INTRO.forEach((x) => { const im = new Image(); im.src = `img/${x.img}.jpg`; });
function introShow(i) {
  IN.i = i;
  const step = INTRO[i], img = $("introImg");
  img.classList.add("swap");
  setTimeout(() => { img.src = `img/${step.img}.jpg`; img.classList.remove("swap"); }, 180);
  $("introDots").innerHTML = INTRO.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("");
  const last = i === INTRO.length - 1;
  $("introNext").textContent = last ? "엔젤스 플랜 시작하기" : "다음";
  $("introNext").classList.toggle("final", last);
  clearInterval(IN.typing);
  IN.full = step.text;
  let n = 0;
  $("introText").textContent = "";
  IN.typing = setInterval(() => {
    n++;
    $("introText").textContent = IN.full.slice(0, n);
    if (n >= IN.full.length) { clearInterval(IN.typing); IN.typing = null; }
  }, 45);
}
function introNext() {
  if (IN.typing) { clearInterval(IN.typing); IN.typing = null; $("introText").textContent = IN.full; return; }
  if (IN.i < INTRO.length - 1) introShow(IN.i + 1);
  else introEnd();
}
function introEnd() {
  clearInterval(IN.typing); IN.typing = null;
  try { sessionStorage.setItem("angel_intro_seen", "1"); } catch (e) { /* 저장 안 됨 */ }
  showScreen("entry");
  if (IN.i === INTRO.length - 1) confetti();
}
$("introNext").addEventListener("click", (e) => { e.stopPropagation(); introNext(); });
$("introStage").addEventListener("click", introNext);
$("introSkip").addEventListener("click", introEnd);
$("introAgain").addEventListener("click", () => { showScreen("intro"); introShow(0); });
(() => {
  let seen = false;
  try { seen = sessionStorage.getItem("angel_intro_seen") === "1"; } catch (e) { /* 없음 */ }
  if (seen || readTSess()) showScreen("entry"); else introShow(0);
})();

// ---------- 익명 로그인 ----------
let user = null;
const authReady = new Promise((resolve) => {
  onAuthStateChanged(auth, (u) => {
    if (u) { user = u; resolve(u); }
    else signInAnonymously(auth).catch((e) => {
      console.error(e);
      $("entryMsg").textContent = "접속 준비에 실패했어요. 잠시 뒤 새로고침해 주세요.";
    });
  });
});

// ---------- 날개 단계 기준 점수 (관리자가 settings/wings에서 정함, 모두가 읽음) ----------
let wingTh = DEFAULT_WING_TH;
authReady.then(() => onSnapshot(doc(db, "settings", "wings"), (snap) => {
  const th = snap.exists() ? snap.data().th : null;
  wingTh = validWingTh(th) ? th : DEFAULT_WING_TH;
  setWingThresholds(wingTh);
  try { if (ST.room) renderStudent(); if (T.room) renderTeacher(); } catch (e) { console.warn(e); }
}, (e) => console.warn("날개 설정", e)));

// ---------- 학생 연습 설정 (관리자가 settings/practice에서 정함, 모든 방이 함께 씀) ----------
let pracSet = { on: false, n: {} };
authReady.then(() => onSnapshot(doc(db, "settings", "practice"), (snap) => {
  const d = snap.exists() ? snap.data() : {};
  pracSet = { on: d.on === true, n: d.n && typeof d.n === "object" ? d.n : {} };
  try { if (ST.room) renderStudent(); renderPracCfg(); } catch (e) { console.warn(e); }
}, (e) => console.warn("연습 설정", e)));

// ---------- 라운드 시작·끝 효과음 (관리자가 settings/sound에서 정함, 모든 방이 함께 씀) ----------
// mode: "off" 끄기 · "teacher" 선생님 화면만(처음 값) · "all" 학생 화면도. 소리는 파일 없이 기기에서 바로 만듦
let sndMode = "teacher";
authReady.then(() => onSnapshot(doc(db, "settings", "sound"), (snap) => {
  const m = snap.exists() ? snap.data().mode : null;
  sndMode = ["off", "teacher", "all"].includes(m) ? m : "teacher";
  renderSnd();
}, (e) => console.warn("효과음 설정", e)));
function renderSnd() {
  $("sndState").textContent = { off: "꺼짐", teacher: "선생님 화면만", all: "모든 화면" }[sndMode];
  $("sndState").classList.toggle("on", sndMode !== "off");
  document.querySelectorAll("[data-snd]").forEach((b) => { b.className = `btn ${b.dataset.snd === sndMode ? "primary" : "ghost"}`; });
}
let sndCtx = null;
function sndReady() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { if (!sndCtx) sndCtx = new AC(); if (sndCtx.state !== "running") sndCtx.resume().catch(() => {}); } catch (e) { return null; }
  return sndCtx;
}
// 브라우저는 화면을 한 번 누른 뒤에만 소리를 내 줌 → 누를 때마다 준비해 둠
["pointerdown", "touchend", "keydown"].forEach((t) => document.addEventListener(t, sndReady, { capture: true, passive: true }));
// 종소리 두 번: 시작은 올라가는 딩↗동, 끝은 내려가는 딩↘동
function ringBell(ctx, out, kind) {
  const notes = kind === "start" ? [659.25, 880] : [880, 659.25], t0 = ctx.currentTime + 0.03;
  notes.forEach((f, i) => {
    const t = t0 + i * 0.38, len = i ? 1.5 : 1.1;
    [[1, 0.6], [2, 0.18], [3, 0.08]].forEach(([k, v]) => {   // 기본음 + 배음(종 느낌)
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f * k;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len / k);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + len / k + 0.05);
    });
  });
}
function chime(kind) {
  const ctx = sndReady();
  if (!ctx) return;
  if (ctx.state === "running") return ringBell(ctx, ctx.destination, kind);
  // 아직 준비가 안 됐으면 곧바로 풀릴 때만 울림(한참 뒤에 뒤늦게 울리지 않게)
  const at = Date.now();
  ctx.resume().then(() => { if (Date.now() - at < 700) ringBell(ctx, ctx.destination, kind); }).catch(() => {});
}
// 방 상태가 바뀐 순간만 울림. 처음 들어왔을 때·새로고침했을 때·방을 바꿨을 때는 울리지 않음
const sndPrev = { teacher: null, student: null };
function roundChime(who, code, r) {
  const p = sndPrev[who], n = { code, round: r.round || 0, st: r.status };
  sndPrev[who] = n;
  if (!p || p.code !== code || sndMode === "off" || (who === "student" && sndMode !== "all")) return;
  if (n.st === "playing" && (p.st !== "playing" || p.round !== n.round)) chime("start");
  else if (n.st === "ended" && p.st === "playing") chime("end");
}

// ---------- 게임 난이도·순서 (관리자가 타일을 끌어서 정함, settings/levels, 모든 방이 함께 씀) ----------
// 저장 모양: { l1: [게임…], l2: […], l3: […] }. 목록에 없는 게임(새로 만든 게임 등)은 GAME_INFO의 처음 난이도 끝에 붙임
let lvSaved = null;
authReady.then(() => onSnapshot(doc(db, "settings", "levels"), (snap) => {
  lvSaved = snap.exists() ? snap.data() : null;
  try { if (T.room) renderTeacher(); } catch (e) { console.warn(e); }
}, (e) => console.warn("난이도 설정", e)));
// 난이도별 점수 배율(관리자가 settings/levelpts에서 정함, 모든 방 공통)
const LVM_DEF = { 1: 0.75, 2: 1, 3: 1.25 }, LVM_OPTS = [0.5, 0.6, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
let lvmSet = { ...LVM_DEF };
authReady.then(() => onSnapshot(doc(db, "settings", "levelpts"), (snap) => {
  const d = snap.exists() ? snap.data() : {};
  for (const lv of [1, 2, 3]) { const v = d["m" + lv]; lvmSet[lv] = Number.isFinite(v) && v >= 0.1 && v <= 5 ? v : LVM_DEF[lv]; }
  renderLvm();
  try { if (T.room) renderTeacher(); } catch (e) { console.warn(e); }
}, (e) => console.warn("난이도 점수", e)));
const levelOf = (game) => { const L = gameLevels(); return [1, 2, 3].find((lv) => L[lv].includes(game)) || 2; };
const lvMult = (game) => lvmSet[levelOf(game)];
function renderLvm() {
  $("lvmRows").innerHTML = [1, 2, 3].map((lv) => `<label class="prac-cfg lvm lv${lv}"><span class="gt-level">${LEVELS[lv]}</span><small>승리 ${roomWg(T.room, lvmSet[lv]).win}점</small><select data-lvm="${lv}">${[...new Set([...LVM_OPTS, lvmSet[lv]])].sort((a, b) => a - b).map((o) => `<option value="${o}" ${o === lvmSet[lv] ? "selected" : ""}>×${o}</option>`).join("")}</select></label>`).join("");
}
function gameLevels() {
  const out = { 1: [], 2: [], 3: [] }, seen = new Set();
  for (const lv of [1, 2, 3]) for (const id of (lvSaved && Array.isArray(lvSaved["l" + lv]) ? lvSaved["l" + lv] : [])) if (GAME_INFO[id] && !seen.has(id)) { seen.add(id); out[lv].push(id); }
  for (const id of Object.keys(GAME_INFO)) if (!seen.has(id)) out[GAME_INFO[id][0]].push(id);
  return out;
}

// ---------- 입장 화면 ----------
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t === tab));
    $("studentForm").classList.toggle("hidden", tab.dataset.tab !== "student");
    $("teacherForm").classList.toggle("hidden", tab.dataset.tab !== "teacher");
    $("registerForm").classList.add("hidden");
    $("entryMsg").textContent = "";
  });
});
try {
  const saved = JSON.parse(localStorage.getItem("angel_student") || "null");
  if (saved) { $("roomCode").value = saved.code || ""; $("studentName").value = saved.name || ""; }
} catch (e) { /* 없음 */ }
$("roomCode").addEventListener("input", (e) => { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 4); });

$("studentForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const code = $("roomCode").value.trim();
  const name = $("studentName").value.trim().replace(/[\/\\.#$\[\]]/g, "").slice(0, 10);
  if (!/^\d{4}$/.test(code)) return ($("entryMsg").textContent = "방 번호 4자리를 적어 주세요.");
  if (!name) return ($("entryMsg").textContent = "이름을 적어 주세요.");
  const btn = e.submitter; btn.disabled = true;
  $("entryMsg").textContent = "";
  try { await joinStudent(code, name); }
  catch (err) { console.error(err); $("entryMsg").textContent = err.userMsg || "입장하지 못했어요. 다시 시도해 주세요."; }
  finally { btn.disabled = false; }
});
const cleanName = (n) => String(n || "").trim().replace(/[\/\\.#$\[\]]/g, "").slice(0, 20);
try { const tn = localStorage.getItem("angel_teacher_name"); if (tn) $("teacherName").value = tn; } catch (e) { /* 없음 */ }
$("toRegister").addEventListener("click", () => { $("teacherForm").classList.add("hidden"); $("registerForm").classList.remove("hidden"); $("entryMsg").textContent = ""; });
$("toLogin").addEventListener("click", () => { $("registerForm").classList.add("hidden"); $("teacherForm").classList.remove("hidden"); $("entryMsg").textContent = ""; });
$("registerForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = cleanName($("regName").value), school = $("regSchool").value.trim().slice(0, 30);
  const pw = $("regPw").value, pw2 = $("regPw2").value;
  const msg = (t) => ($("entryMsg").textContent = t);
  if (!name) return msg("이름을 적어 주세요.");
  if (pw.length < 4) return msg("비밀번호는 4자 이상으로 정해 주세요.");
  if (pw !== pw2) return msg("비밀번호 확인이 달라요.");
  const btn = e.submitter; btn.disabled = true; msg("");
  try {
    await authReady;
    const acc = doc(db, "teacherAccounts", name);
    if ((await getDoc(acc)).exists()) throw userErr("이미 등록된 이름이에요. 다른 이름(예: 김하늘2)으로 해 주세요.");
    const k = await sha256(`angels-teacher-acc:${name}:${pw}`);
    const batch = writeBatch(db);
    batch.set(acc, { name, school, approved: false, createdAt: serverTimestamp() });
    batch.set(doc(db, "teacherSecrets", name), { kh: await sha256(k) });
    await batch.commit();
    ["regName", "regSchool", "regPw", "regPw2"].forEach((id) => ($(id).value = ""));
    $("registerForm").classList.add("hidden"); $("teacherForm").classList.remove("hidden");
    $("teacherName").value = name;
    msg("");
    toast("등록 신청을 보냈어요! 관리자 선생님이 승인하면 입장할 수 있어요.");
    $("entryMsg").innerHTML = `<span class="ok-msg">✅ ${esc(name)} 선생님, 등록 신청을 보냈어요. 승인 후 입장해 주세요.</span>`;
  } catch (err) { console.error(err); msg(err.userMsg || "등록하지 못했어요. 다시 시도해 주세요."); }
  finally { btn.disabled = false; }
});
$("teacherForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pw = $("teacherPw").value.trim(), name = cleanName($("teacherName").value);
  if (!pw) return ($("entryMsg").textContent = "비밀번호를 적어 주세요.");
  const btn = e.submitter; btn.disabled = true;
  $("entryMsg").textContent = "";
  try { await teacherLogin(pw, name); $("teacherPw").value = ""; }
  catch (err) { console.error(err); $("entryMsg").textContent = err.userMsg || "입장하지 못했어요. 다시 시도해 주세요."; }
  finally { btn.disabled = false; }
});
const userErr = (msg) => Object.assign(new Error(msg), { userMsg: msg });

// 벽바둑 한 수 (트랜잭션: 두 기기가 동시에 두지 않도록)
// 결과: { ok, err } — err가 있으면 실패 이유
async function wgAct(mref, compute) {
  try {
    let did = false;
    await runTransaction(db, async (tx) => {
      const s = await tx.get(mref);
      if (!s.exists()) return;
      const m = s.data();
      const d = compute(m);
      if (!d) return;
      if (d.phase === "done") d.endedAt = now();
      tx.update(mref, d);
      did = true;
    });
    return { ok: did };
  } catch (e) { console.warn("벽바둑 수 저장 실패", e); return { ok: false, err: e && e.code ? e.code : String(e) }; }
}
// 1:1 대결 한 수 저장. 나 혼자 둘 차례이고 시간이 넉넉하면 트랜잭션 없이 바로 저장(서버 읽기 1번 아낌)
// 보안 규칙이 step이 정확히 1 늘어나는지 확인하므로, 낡은 화면에서 저장하면 막히고 → 그때는 트랜잭션으로 다시 해 봄
// 둘이 함께 정하는 단계(카드 순서·수식 정하기·추측·별 자리)나 시간이 다 되어 갈 때는 처음부터 트랜잭션
function pairWrite(mref, m, fn, solo) {
  const exp = (m && m.step) || 0, viaTx = () => wgAct(mref, (x) => ((x.step || 0) === exp ? fn(x) : null));
  if (!solo || !m) return viaTx();
  const d = fn(m);
  if (!d) return Promise.resolve({ ok: false });
  if (d.phase === "done") d.endedAt = now();
  return updateDoc(mref, d).then(() => ({ ok: true }), () => viaTx());
}
// 학생 기기: 지금 행동할 사람이 나 하나뿐이고 남은 시간이 3초보다 많을 때
function soloTurn(m, side, id) {
  if (!m || m.phase === "done" || !side) return false;
  const acts = pairOfMatch(m).E.actorsOf(m);
  return acts.length === 1 && acts[0] === side && pairLeft(m, id) > 3;
}
function stPairAct(fn, extraFail) {
  const m = ST.match, mt = ST.me && ST.me.mt;
  if (!m || !mt) return;
  pairWrite(ST.matchRef, m, fn, soloTurn(m, mt.side, mt.id)).then((r) => { const msg = wgFailMsg(r); if (msg) toast(msg); else if (extraFail && !r.ok && !r.err) toast(extraFail); });
}
function wgFailMsg(r) {
  if (!r || r.ok) return null;
  if (r.err === "permission-denied") return "보안 규칙 때문에 막혔어요. 선생님께 알려 주세요.";
  if (r.err) return "인터넷이 불안정해요. 다시 눌러 주세요.";
  return "이미 차례가 넘어갔어요.";
}
// 한 수 시간: 기기 시계와 상관없이, 이 기기가 새 수를 처음 본 때부터 셈
const turnClock = new Map();   // "대결id:수번호" → 처음 본 시각
function turnLeft(m, id, extra = 0) {
  const key = id + ":" + m.moveNo;
  if (!turnClock.has(key)) turnClock.set(key, Date.now());
  const sec = (m.turnSec || DEFAULT_TURN) + (m.moveNo === 0 ? 5 : 0);
  return sec - (Date.now() - turnClock.get(key)) / 1000 + extra;
}

// =====================================================================
// 학생
// =====================================================================
const ST = { unsubs: [], room: null, me: null, players: [], round: null, saveTimer: null, tick: null, joined: false, match: null, matchId: null, matchUnsub: null, autoKey: null };
const stBoard = new Board($("stBoard"), { interactive: true, onChange: scheduleSave });
const stAnswerBoard = new Board($("stAnswerBoard"));
let stAnswerKey = null;
const wgBoard = new WG.WallBoard($("wgBoard"), {
  onPlace: (cell) => {
    const m = ST.match, side = ST.me && ST.me.mt && ST.me.mt.side;
    if (!m || !side) return;
    const exp = m.moveNo;
    wgAct(ST.matchRef, (x) => (x.moveNo === exp ? WG.applyPlace(x, side, cell) : null)).then((r) => { const msg = wgFailMsg(r); if (msg) toast(msg); });
  },
  onMove: (from, to, wall) => {
    const m = ST.match, side = ST.me && ST.me.mt && ST.me.mt.side;
    if (!m || !side) return;
    const exp = m.moveNo;
    wgAct(ST.matchRef, (x) => (x.moveNo === exp ? WG.applyMove(x, side, from, to, wall) : null)).then((r) => { const msg = wgFailMsg(r); if (msg) toast(msg); });
  },
  onHint: (msg) => toast(msg)
});
wgBoard.onStep = () => {
  const st = $("wgStatus"), m = ST.match, side = ST.me && ST.me.mt && ST.me.mt.side;
  if (!st || !m || m.phase !== "play" || m.turn !== side) return;
  st.textContent = wgBoard.dest !== null ? "③ 벽을 세울 쪽을 눌러요 (주황 점선, 또는 그 방향 칸)"
    : wgBoard.sel !== null ? "② 갈 칸을 눌러요 (초록 칸, 제자리는 안 돼요)" : "내 차례! ① 움직일 내 말을 눌러요";
};

async function joinStudent(code, name) {
  await authReady;
  const roomRef = doc(db, "rooms", code);
  const rs = await getDoc(roomRef);
  if (!rs.exists()) throw userErr("방 번호를 다시 확인해 주세요.");
  const pRef = doc(db, "rooms", code, "players", name);
  const ps = await getDoc(pRef);
  if (ps.exists()) await updateDoc(pRef, { uid: user.uid, lastSeen: serverTimestamp() });
  else await setDoc(pRef, { name, uid: user.uid, score: 0, edges: "", joinedAt: serverTimestamp(), lastSeen: serverTimestamp() });
  await syncClock(pRef, "lastSeen");
  localStorage.setItem("angel_student", JSON.stringify({ code, name }));
  sndPrev.student = null;

  watchPlayers(false); peerAsked.clear();
  Object.assign(ST, { code, name, roomRef, pRef, room: null, me: null, players: [], round: null, joined: false, match: null, matchId: null, rankKey: null });
  $("stName").textContent = name;
  $("stRoom").textContent = `방 ${code}`;
  setTool("draw");
  showScreen("student");

  ST.unsubs.push(onSnapshot(roomRef, (s) => {
    if (!s.exists()) return leaveStudent("선생님이 방을 닫았어요.");
    ST.room = s.data(EST);
    roundChime("student", code, ST.room);
    $("stRoom").textContent = `방 ${code}${ST.room.memo ? " · " + ST.room.memo : ""}`;
    renderStudent();
  }));
  ST.unsubs.push(onSnapshot(pRef, (s) => {
    if (!s.exists()) { if (ST.joined) leaveStudent("선생님이 방에서 내보냈어요. 다시 입장할 수 있어요."); return; }
    ST.joined = true;
    ST.me = s.data(EST);
    watchMatch();
    renderStudent();
  }));
  // 친구들 목록(순위)은 대기 화면·라운드가 끝났을 때만 지켜봄 → watchPlayers (renderStudent에서 켜고 끔)
  clearInterval(ST.tick);
  ST.tick = setInterval(studentTick, 250);
}

// 내 벽바둑 대결 문서 지켜보기
function watchMatch() {
  const mt = ST.me && ST.me.mt;
  const id = mt && mt.id ? mt.id : null;
  if (id === ST.matchId) return;
  if (ST.matchUnsub) { ST.matchUnsub(); ST.matchUnsub = null; }
  ST.matchId = id; ST.match = null;
  if (!id) return;
  ST.matchRef = doc(db, "rooms", ST.code, "matches", id);
  ST.matchUnsub = onSnapshot(ST.matchRef, (s) => { ST.match = s.exists() ? s.data() : null; renderStudent(); });
}

// 친구들(players) 구독: 게임 중에는 끊어서, 친구가 저장할 때마다 반 전체가 읽기를 쓰지 않게 함
// (켜 두면 한 명이 저장할 때마다 방 인원 수만큼 읽기가 생겨 무료 한도를 금방 씀)
// 게임 중에는 마지막으로 받은 목록을 그대로 두고, 벽바둑 상대 정보는 필요할 때 한 번만 읽음
function watchPlayers(on) {
  // 선생님 화면이 방 문서에 순위 요약(rank)을 적어 두면 그것만 씀 → 학생 문서들을 지켜보지 않음
  const rk = ST.room && Array.isArray(ST.room.rank) ? ST.room.rank : null;
  if (rk) {
    if (ST.playersUnsub) { ST.playersUnsub(); ST.playersUnsub = null; }
    const key = JSON.stringify(rk);
    if (key !== ST.rankKey) {
      ST.rankKey = key;
      const old = new Map(ST.players.map((p) => [p.id, p]));
      ST.players = rk.map((x) => ({ ...(old.get(x.id) || {}), id: x.id, name: x.id, score: x.s, total: x.t, team: x.tm || undefined, av: x.av || undefined }));
      renderStudentRank();
    }
    return;
  }
  if (on && !ST.playersUnsub && ST.code) {
    ST.playersUnsub = onSnapshot(collection(db, "rooms", ST.code, "players"), (qs) => {
      ST.players = qs.docs.map((d) => ({ id: d.id, ...d.data() }));
      renderStudentRank();
    });
  } else if (!on && ST.playersUnsub) { ST.playersUnsub(); ST.playersUnsub = null; }
}
const peerAsked = new Set();
function fetchPeer(nm) {
  if (!nm || peerAsked.has(nm) || !ST.code) return;
  peerAsked.add(nm);
  getDoc(doc(db, "rooms", ST.code, "players", nm)).then((s) => {
    if (!s.exists()) return;
    const p = { id: s.id, ...s.data() }, i = ST.players.findIndex((x) => x.id === p.id);
    if (i >= 0) ST.players[i] = p; else ST.players.push(p);
    renderStudent();
  }).catch(() => {});
}

function leaveStudent(msg) {
  ST.unsubs.forEach((u) => u()); ST.unsubs = [];
  watchPlayers(false); peerAsked.clear();
  if (ST.matchUnsub) { ST.matchUnsub(); ST.matchUnsub = null; }
  ST.matchId = null;
  clearInterval(ST.tick); clearTimeout(ST.saveTimer);
  ST.joined = false;
  closePractice(); hideExplain(); $("avModal").classList.add("hidden");
  AV.asked = false; ST.wingLv = undefined; myAngelKey = null;
  showScreen("entry");
  $("entryMsg").textContent = msg || "";
}
$("stLeave").addEventListener("click", async () => {
  if (await confirmBox("게임방에서 나갈까요?\n같은 이름으로 다시 들어오면 점수가 이어져요.", "나가기")) leaveStudent("");
});

// 끝나는 시각. 제한 시간 없음(duration 0)이면 null → 시간 초과·늦은 제출 없이, 모두 끝내거나 선생님이 끝낼 때까지 진행
function endAtOf(r) { const s = ms(r && r.startAt); return s && r.duration > 0 ? s + r.duration * 1000 : null; }
const elapsedOf = (r) => { const s = ms(r && r.startAt); return s ? (now() - s) / 1000 : 0; };

let celebrated = null;
function porongFace(name) { const el = $("stMascot"); if (el) el.src = `img/porong-${name}.jpg`; }
function celebrate(res) {
  if (!res || celebrated === res.round) return;
  celebrated = res.round;
  porongFace(res.correct || res.outcome === "win" || res.outcome === "bye" ? "trophy" : res.outcome === "draw" ? "cheer" : "cheerup");
  if (res.correct || res.outcome === "win" || res.outcome === "bye") { confetti(); mascotMood($("stMascot"), "happy"); }
  else if (res.outcome !== "draw") mascotMood($("stMascot"), "sad");
}

function renderStudent() {
  if (PRAC_LBL !== pracStoreKey()) { PRAC_LBL = pracStoreKey(); pracLabels(); }
  const r = ST.room, me = ST.me;
  if (!r || !me) return;
  $("stScore").textContent = me.score || 0;
  $("stTotal").textContent = wingScore(me);
  renderMyAngel();
  if (r.explain && r.status !== "playing") showExplain(r, false);
  else if (EXM.mode === "local" && r.status !== "playing") { /* 학생이 혼자 보는 중 */ }
  else hideExplain();
  if (!me.av && !AV.asked && r.status !== "playing") { AV.asked = true; openAvatar(true); }
  const tc = GAMES[r.game] && GAMES[r.game].team ? r.teamCount || 0 : 0, tm = teamOf(me, tc);
  $("stTeam").textContent = teamLabel(tm);
  $("stTeam").classList.toggle("hidden", !tm);
  renderStudentRank();

  applyGameOn(r);
  const playing = r.status === "playing";
  watchPlayers(!playing);
  const res = me.result && me.result.round === r.round ? me.result : null;
  if (!res && celebrated !== null && celebrated !== r.round) porongFace("wave");
  $("stGame").classList.toggle("hidden", !playing);
  document.body.classList.toggle("st-playing", playing);   // 게임 중: 판을 화면 높이에 맞춰 크게
  $("stLobby").classList.toggle("hidden", playing);
  if (playing) closePractice();

  if (playing) {
    $("fenceArea").classList.toggle("hidden", r.game !== "fence");
    $("wgArea").classList.toggle("hidden", !isWG(r.game));
    $("jgArea").classList.toggle("hidden", r.game !== "janggi");
    $("clArea").classList.toggle("hidden", r.game !== "colorlink");
    $("eqArea").classList.toggle("hidden", r.game !== "equation");
    $("ncArea").classList.toggle("hidden", r.game !== "davinci");
    $("tdArea").classList.toggle("hidden", r.game !== "tiles");
    $("cubeArea").classList.toggle("hidden", r.game !== "cube");
    $("symArea").classList.toggle("hidden", r.game !== "sym");
    $("spotArea").classList.toggle("hidden", r.game !== "spot");
    $("flagsArea").classList.toggle("hidden", r.game !== "flags");
    $("codeArea").classList.toggle("hidden", r.game !== "code");
    if (isWG(r.game)) renderStudentWallgo(r, me, res);
    else if (r.game === "janggi") renderStudentJanggi(r, me, res);
    else if (r.game === "colorlink") renderStudentColorlink(r, me, res);
    else if (r.game === "equation") renderStudentEquation(r, me, res);
    else if (r.game === "davinci") renderStudentDavinci(r, me, res);
    else if (r.game === "tiles") renderStudentTiles(r, me, res);
    else if (r.game === "cube") renderStudentCube(r, me, res);
    else if (r.game === "spot") renderStudentSpot(r, me, res);
    else if (r.game === "flags") renderStudentFlags(r, me, res);
    else if (r.game === "code") renderStudentCode(r, me, res);
    else if (r.game === "sym") renderStudentSym(r, me, res);
    else renderStudentFence(r, me, res);
    renderWatch(r, me);
  } else {
    renderWatch(r, me);
    const box = $("stResult");
    const t = r.status === "ended" ? resultText(res) : null;
    box.classList.toggle("hidden", !t);
    if (t) {
      box.className = "result " + (t.ok ? "ok" : "bad");
      box.innerHTML = `<div class="big">${esc(t.big)}</div><div class="sm">${t.sm}</div>`;
      celebrate(res);
    }
    $("stBubble").textContent = t
      ? (t.ok ? "멋져! 천사 날개가 반짝반짝해! 뿅! 🎉" : "괜찮아! 다음 게임에서 꼭 해낼 수 있어!")
      : r.round > 0 ? "다음 게임을 기다리는 중이에요!" : "선생님이 게임을 시작하면 열려요!";
    const cubeEnd = r.status === "ended" && r.round > 0 && r.game === "cube" && r.cube;
    const symEnd = r.status === "ended" && r.round > 0 && r.game === "sym" && symPz(r);
    $("stSymAns").style.display = symEnd ? "" : "none";
    if (symEnd && stSymAnsKey !== r.round) { stSymAnsKey = r.round; stSymAns.load(symPz(r), answerState(symPz(r)), { locked: true }); }
    const flagsEnd = r.status === "ended" && r.round > 0 && r.game === "flags" && flagSets(r, ST.name).length;
    $("stFlagsAns").classList.toggle("hidden", !flagsEnd);
    if (flagsEnd && $("stFlagsAns").dataset.k !== String(r.round)) {
      $("stFlagsAns").dataset.k = String(r.round);
      const pk = flagProg(me, r.round).picks;
      $("stFlagsAns").innerHTML = flagTableHTML(me, r.flags.n, flagScores(r, pk, ST.name)) + flagSets(r, ST.name).map((st, i) => flagReviewHTML(st, pk[i] || [], i)).join("");
    }
    const codeEnd = r.status === "ended" && r.round > 0 && r.game === "code" && !!r.scode;
    $("stCodeAns").classList.toggle("hidden", !codeEnd);
    if (codeEnd && $("stCodeAns").dataset.k !== String(r.round)) { $("stCodeAns").dataset.k = String(r.round); $("stCodeAns").innerHTML = codeReviewHTML(r, codeProg(me, r.round), ST.name); }
    const spotEnd = r.status === "ended" && r.round > 0 && r.game === "spot" && spotKey(r);
    $("stSpotAns").classList.toggle("hidden", !spotEnd);
    if (spotEnd && stSpotAnsKey !== r.round) { stSpotAnsKey = r.round; stSpotAns.load(spotKey(r), spotFound(me, r.round), { locked: true, showAll: true }); stSpotAns.setView("both"); }
    const ans = r.status === "ended" && r.round > 0 && r.game === "fence" ? answerOf(r) : null;
    $("stAnswerCard").hidden = !ans && !cubeEnd && !symEnd && !spotEnd && !flagsEnd && !codeEnd;
    $("stAnswerBoard").style.display = ans ? "" : "none";
    $("stCubeAns").innerHTML = cubeEnd ? cubeReviewHTML(r, cubeMyAnswers(me, r.round)) : "";
    $("stAnswerTitle").textContent = cubeEnd ? "✅ 이번 판 정답" : symEnd ? "✅ 정답 예시 (다른 모양도 대칭이면 정답!)" : spotEnd ? "✅ 다른 곳 (초록 = 내가 찾은 곳, 주황 = 못 찾은 곳)" : flagsEnd ? "✅ 만국기 정답 (초록 = 맞힘, 빨강 = 잘못 고름, 점선 = 놓친 정답)" : codeEnd ? "✅ 비밀 코드 정답 (초록 카드 = 비밀 코드)" : "✅ 이번 문제 정답";
    if (ans && stAnswerKey !== r.round) {
      stAnswerKey = r.round;
      stAnswerBoard.load(r.puzzle.w, r.puzzle.h, r.puzzle.c);
      stAnswerBoard.showAnswer(ans);
    }
  }
}

// 선생님이 끈 게임은 연습 버튼·게임 방법 버튼을 숨기고, 열려 있던 연습 창도 닫음
const PRAC = [["practiceBtn", "practice", ["fence"]], ["wgPracBtn", "wgPractice", ["wallgo", "wallgo2"]], ["jgPracBtn", "jgPractice", ["janggi"]], ["clPracBtn", "clPractice", ["colorlink"]], ["eqPracBtn", "eqPractice", ["equation"]], ["ncPracBtn", "ncPractice", ["davinci"]], ["tdPracBtn", "tdPractice", ["tiles"]], ["cubePracBtn", "cubePractice", ["cube"]], ["symPracBtn", "symPractice", ["sym"]], ["codePracBtn", "codePractice", ["code"]]];
// ----- 혼자 연습 설정: 관리자만 정하고 모든 방에 똑같이 적용(settings/practice 문서), 처음 값은 연습 꺼짐 -----
// on: true일 때만 연습 가능. n: { 종목: 하루 횟수 } — 0 = 연습 안 함, -1 = 제한 없음, 없으면 5번
// 쓴 횟수는 학생 기기에 저장(방·이름·날짜별)
// 새 판(새 문제)을 열 때 남은 횟수를 확인하고, 그 판에서 처음 판을 만질 때 1번으로 셈
// (단계·AI 수준만 바꿔 보거나 열어만 보면 세지 않음)
const PRAC_DEF = 5;
function pracMax(k) {
  if (!pracSet.on) return 0;
  const v = pracSet.n[k];
  return !Number.isInteger(v) ? PRAC_DEF : v < 0 ? Infinity : v;
}
const PRAC_KEY = Object.fromEntries(PRAC.map(([btn, ov, games]) => [ov, games[0]]));   // 연습 창 → 종목(벽바둑 1·2는 함께 셈)
const PRAC_BTN = Object.fromEntries(PRAC.map(([btn, ov, games]) => [btn, games[0]]));
const kstDay = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const pracStoreKey = () => `angel_prac:${ST.code || ""}:${ST.name || ""}:${kstDay()}`;
function pracCounts() { try { return JSON.parse(localStorage.getItem(pracStoreKey()) || "{}") || {}; } catch (e) { return {}; } }
const pracLeft = (k) => Math.max(0, pracMax(k) - (pracCounts()[k] || 0));
const pracNoMsg = (k) => { const n = pracMax(k); return n ? `오늘 ${pracName(k)} 연습은 ${n}번을 모두 했어요. 내일 또 해요!` : `지금은 ${pracName(k)} 연습을 할 수 없어요.`; };
const PRAC_FRESH = {};
let PRAC_LBL = null;
const pracName = (k) => (GAMES[k] ? GAMES[k].name.replace(/ \d$/, "") : "이 게임");
function pracStart(k) {
  if (pracLeft(k) <= 0) { toast(pracNoMsg(k)); return false; }
  PRAC_FRESH[k] = true;
  return true;
}
function pracUse(k) {
  if (!PRAC_FRESH[k]) return;
  PRAC_FRESH[k] = false;
  const c = pracCounts(); c[k] = (c[k] || 0) + 1;
  try { localStorage.setItem(pracStoreKey(), JSON.stringify(c)); } catch (e) {}
  pracLabels();
  const left = pracLeft(k);
  if (left <= 1) toast(left ? `${pracName(k)} 연습이 오늘 1번 남았어요.` : `이번이 오늘 마지막 ${pracName(k)} 연습이에요.`);
}
// 연습 버튼에 남은 횟수 표시
function pracLabels() {
  for (const [btn, k] of Object.entries(PRAC_BTN)) {
    const b = $(btn); if (!b) continue;
    if (!b.dataset.base) b.dataset.base = b.textContent.trim();
    const left = pracLeft(k);
    b.innerHTML = `${esc(b.dataset.base)} <small class="prac-left${left ? "" : " none"}">${left === Infinity ? "마음껏" : left ? `남은 ${left}번` : "오늘 끝"}</small>`;
  }
}
// 연습 버튼: 남은 횟수가 없으면 열지 않음(버튼 자체의 열기보다 먼저 확인)
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("button");
  if (!b || !PRAC_BTN[b.id]) return;
  if (pracLeft(PRAC_BTN[b.id]) <= 0) { e.stopImmediatePropagation(); e.preventDefault(); toast(pracNoMsg(PRAC_BTN[b.id])); }
}, true);
// 연습 창 안에서 판을 처음 만지면 1번으로 셈(단계 고르기·새 판·닫기 같은 버튼 줄은 빼고)
document.addEventListener("pointerdown", (e) => {
  const ov = e.target.closest && e.target.closest(".overlay");
  if (!ov || !PRAC_KEY[ov.id]) return;
  if (e.target.closest(".pr-levels, .pr-head, .tools, .pr-coach")) return;
  pracUse(PRAC_KEY[ov.id]);
}, true);

let gameOnKey = null;
function applyGameOn(r) {
  const key = JSON.stringify([(r && r.off) || [], pracSet]);
  if (key === gameOnKey) return;
  gameOnKey = key;
  pracLabels();
  let any = false;
  for (const [btn, ov, games] of PRAC) {
    const gOn = games.some((g) => gameOn(r, g)), on = gOn && pracMax(games[0]) > 0;
    any = any || on;
    $(btn).classList.toggle("hidden", !on);
    if (!on && !$(ov).classList.contains("hidden")) {
      if (ov === "wgPractice") closeWgPractice(); else if (ov === "jgPractice") closeJgPractice(); else if (ov === "clPractice") closeClPractice(); else if (ov === "eqPractice") closeEqPractice(); else if (ov === "ncPractice") closeNcPractice(); else if (ov === "tdPractice") closeTdPractice(); else $(ov).classList.add("hidden");
      toast(gOn ? "선생님이 연습을 껐어요." : "선생님이 이 게임을 껐어요.");
    }
  }
  $("pracBox").classList.toggle("hidden", !any);
  document.querySelectorAll("[data-how]").forEach((b) => b.classList.toggle("hidden", !gameOn(r, b.dataset.how)));
  if (EXM.mode === "local" && EXM.game && !gameOn(r, EXM.game)) hideExplain();
  // 벽바둑 연습: 켜진 쪽만
  const wv = WP.v;
  if (!gameOn(r, WP.v === 2 ? "wallgo2" : "wallgo")) WP.v = gameOn(r, "wallgo2") ? 2 : 1;
  if (!$("wgPractice").classList.contains("hidden")) { if (WP.v !== wv) wpNew(); else $("wpLevels").querySelectorAll("[data-wpv]").forEach((x) => x.classList.toggle("hidden", !gameOn(r, x.dataset.wpv === "2" ? "wallgo2" : "wallgo"))); }
}

function renderStudentFence(r, me, res) {
  if (ST.round !== r.round) {
    ST.round = r.round;
    let edges = new Set();
    if (me.sub && me.sub.round === r.round) edges = decodeEdges(me.sub.edges);
    else if (me.edges && me.edges.startsWith(r.round + ":")) edges = decodeEdges(me.edges.split(":")[1]);
    stBoard.load(r.puzzle.w, r.puzzle.h, r.puzzle.c, edges);
    setTool("draw");
    $("stLevel").textContent = `🧩 울타리치기 · ${levelLabel(r.level)}`;
  }
  const submitted = !!(me.sub && me.sub.round === r.round);
  const end = endAtOf(r);
  const timeUp = end !== null && now() > end;
  const lock = submitted || timeUp || !!res;
  stBoard.setLocked(lock);
  ["toolDraw", "toolErase", "toolClear", "toolSubmit"].forEach((id) => ($(id).disabled = lock));
  const msg = $("stGameMsg");
  msg.className = "game-msg";
  if (res) {
    const t = resultText(res);
    msg.textContent = `${t.big} ${res.points ? `+${res.points}점` : "0점"}`;
    msg.classList.add(t.ok ? "ok" : "bad");
    if (t.ok && !stBoard.fill) stBoard.setFill(true);
    celebrate(res);
  } else if (submitted) msg.textContent = "📮 제출 완료! 채점 중이에요…";
  else if (timeUp) { msg.textContent = "⏰ 시간 종료!"; msg.classList.add("bad"); }
  else msg.textContent = "";
}

function renderStudentWallgo(r, me, res) {
  ST.round = r.round;
  const mt = me.mt && me.mt.round === r.round ? me.mt : null;
  const status = $("wgStatus"), vs = $("wgVs");
  status.className = "wg-status";
  $("wgBoardWrap").classList.toggle("hidden", !(mt && mt.id && ST.match));
  if (!mt) {
    vs.textContent = `${GAMES[r.game].icon} ${GAMES[r.game].name}`;
    status.textContent = "이번 대결은 이미 시작됐어요. 다음 게임에 함께해요!";
    $("wgTimer").textContent = "";
    return;
  }
  if (mt.bye) {
    vs.textContent = `${GAMES[r.game].icon} ${GAMES[r.game].name}`;
    status.textContent = "🍀 이번 라운드는 짝이 없어서 부전승이에요! 친구들 경기가 끝날 때까지 기다려요.";
    status.classList.add("ok");
    $("wgTimer").textContent = "";
    if (res) celebrate(res);
    return;
  }
  const m = ST.match;
  if (!m) { status.textContent = "대결 준비 중…"; return; }
  const side = mt.side, sides = WG.sidesOf(m);
  vs.innerHTML = sides.map((sd) => {
    const nm = m[sd], p = sd === side ? me : (ST.players.find((x) => x.id === nm) || (fetchPeer(nm), { name: nm }));
    const turn = m.phase !== "done" && m.turn === sd ? " turn" : "";
    return `<span class="vs-one${turn}"><span class="vs-av">${avHTML(p)}</span><span class="wg-tag side-${sd}">${sd === side ? "나 " : ""}${esc(nm)}</span></span>`;
  }).join(`<b class="vs-x">VS</b>`);
  const myTurn = m.phase !== "done" && m.turn === side;
  wgBoard.render(m, side, { active: myTurn, showRegions: m.phase === "done" });
  if (m.phase === "done") {
    const sc = m.scores || { a: m.scoreA, b: m.scoreB };
    const t = res ? resultText(res) : null;
    status.innerHTML = t ? `${esc(t.big)} <small>${t.sm}</small>` : `경기 끝! 내 땅 ${sc[side]}칸 · 점수 계산 중…`;
    status.classList.add(WG.outcomeOf(m, side) === "lose" ? "bad" : "ok");
    $("wgTimer").textContent = "";
    if (res) celebrate(res);
    return;
  }
  if (m.phase === "place") {
    const left = m.stones[side].filter((c) => c < 0).length;
    const order = WG.placeOrder(m).map((sd) => WG.SIDE_NAMES[sd]).join("→");
    const kd = m.v === 2 ? `${WG.KIND_NAMES[WG.nextPlaceKind(m, m.turn)]} 말을 ` : "말을 ";
    status.textContent = myTurn ? `내 차례! ${kd}놓을 빈칸을 눌러요 (남은 말 ${left}개)` : `${WG.SIDE_NAMES[m.turn]}(${m[m.turn]})가 말을 놓는 중… (순서: ${order})`;
  } else if (myTurn) {
    status.textContent = wgBoard.dest !== null ? "③ 벽을 세울 쪽을 눌러요 (주황 점선, 또는 그 방향 칸)"
      : wgBoard.sel !== null ? "② 갈 칸을 눌러요 (초록 칸, 제자리는 안 돼요)" : "내 차례! ① 움직일 내 말을 눌러요";
  } else {
    const skip = m.last && Array.isArray(m.last.skip) ? m.last.skip : [];
    status.textContent = skip.includes(side) ? `🚫 내 말이 모두 움직일 곳이 없어서 차례가 넘어갔어요. 지금은 ${WG.SIDE_NAMES[m.turn]}(${m[m.turn]}) 차례예요.`
      : `${WG.SIDE_NAMES[m.turn]}(${m[m.turn]}) 차례예요… 어디에 벽을 세울지 미리 생각해 봐요!`;
  }
  if (myTurn) status.classList.add("my");
}

// ----- 카드 장기 (학생 대결 · 혼자 연습 함께 씀) -----
// S = { pick: 정하는 중인 카드 순서, sel: 고른 내 말 칸 }
// 판·카드를 그림: 판(boardId), 상대 카드(oppId), 내 카드 또는 순서 정하기(mineId)
function jgDraw(ids, m, me, S, canAct) {
  const os = JG.other(me), mineSet = !!m["o" + me];
  if (mineSet) S.pick = "";
  const myTurn = canAct && JG.canPlay(m) && m.turn === me;
  if (!myTurn) S.sel = -1;
  const ds = myTurn && S.sel >= 0 ? JG.dests(m.board, S.sel, JG.curCard(m, me)) : [];
  $(ids.board).innerHTML = JG.boardHTML(m, me, { active: myTurn, sel: S.sel, dests: ds });
  $(ids.opp).innerHTML = JG.oppCardsHTML(m, os);
  if (!mineSet && m.phase !== "done") {
    const second = (m["c" + me] || 5) === 4;
    const note = canAct ? (S.pick.length < 5 ? "카드를 쓸 순서대로 하나씩 눌러요 (고른 카드를 다시 누르면 빠져요)" : "이 순서가 맞으면 [✅ 순서 확정]을 눌러요")
      + (second ? " · 후공이라 이번 묶음에서는 5번째 카드를 쓰지 않아요" : "") : "";
    $(ids.mine).innerHTML = JG.arrangeHTML(S.pick, note)
      + (canAct ? `<div class="jg-btns"><button class="btn ghost small" data-ja="reset" type="button">↺ 다시 고르기</button><button class="btn primary" data-ja="ok" type="button" ${S.pick.length === 5 ? "" : "disabled"}>✅ 순서 확정</button></div>` : "");
  } else $(ids.mine).innerHTML = JG.myCardsHTML(m, me);
}
// 상태 문장
function jgStatusText(m, me, S, oppName) {
  const os = JG.other(me), cn = (k) => (JG.CARDS[k] ? `${JG.CARDS[k].em} ${JG.CARDS[k].name}` : "");
  if (!m["o" + me]) return m.phase === "arrange" ? "🃏 카드 5장의 순서를 몰래 정해요. 첫 카드만 상대에게 공개돼요!" : "🃏 카드를 다 썼어요! 다음 5장의 순서를 새로 정해요.";
  if (!m["o" + os]) return `${oppName}이(가) 카드 순서를 정하는 중… 기다려요.`;
  if (m.turn === me) {
    const c = JG.curCard(m, me);
    return S.sel >= 0 ? `② 갈 칸을 눌러요 (${cn(c)} 카드 · 초록 점)` : `내 차례! ① ${cn(c)} 카드로 움직일 내 말을 눌러요`;
  }
  const last = m.last && m.last.by === me && m.last.pass ? "움직일 말이 없어서 카드만 쓰고 넘어갔어요. " : "";
  return `${last}${oppName} 차례… 상대 카드는 ${cn(JG.curCard(m, os))}! 내 큰 말이 위험하지 않은지 살펴봐요.`;
}
// 누르기: act(변화를 만드는 함수) → 저장, redraw → 다시 그리기
function jgTap(e, m, me, S, act, redraw) {
  const cell = e.target.closest("[data-jc]"), card = e.target.closest("[data-jk]"), btn = e.target.closest("[data-ja]");
  if (!m || m.phase === "done") return;
  if (!m["o" + me]) {
    if (card) {
      const k = card.dataset.jk;
      S.pick = S.pick.includes(k) ? S.pick.replace(k, "") : S.pick.length < 5 ? S.pick + k : S.pick;
      return redraw();
    }
    if (btn && btn.dataset.ja === "reset") { S.pick = ""; return redraw(); }
    if (btn && btn.dataset.ja === "ok" && S.pick.length === 5) { const order = S.pick; act((x) => JG.applyArrange(x, me, order)); }
    return;
  }
  if (!cell || !JG.canPlay(m) || m.turn !== me) return;
  const i = Number(cell.dataset.jc), c = JG.curCard(m, me);
  if (S.sel >= 0 && JG.dests(m.board, S.sel, c).includes(i)) { const f = S.sel; S.sel = -1; act((x) => JG.applyMove(x, me, f, i)); return; }
  if (JG.ownerOf(m.board[i]) === me) {
    S.sel = S.sel === i ? -1 : i;
    if (S.sel >= 0 && !JG.dests(m.board, i, c).length) { toast(`이 말은 ${JG.CARDS[c].name} 카드로 갈 곳이 없어요.`); S.sel = -1; }
  } else S.sel = -1;
  redraw();
}
// 카드 장기 시간: 이 기기가 새 단계(step)를 처음 본 때부터 셈. 순서 정하기는 처음 60초 · 다시 40초
// 1:1 짝 대결 시간: 이 기기가 새 단계(step)를 처음 본 때부터 셈
function pairLeft(m, id) {
  const key = id + ":j" + (m.step || 0);
  if (!turnClock.has(key)) turnClock.set(key, Date.now());
  return pairOfMatch(m).sec(m) - (Date.now() - turnClock.get(key)) / 1000;
}
const JS = { pick: "", sel: -1, step: null, passTry: null };
function jgStAct(fn) { stPairAct(fn); }
$("jgArea").addEventListener("click", (e) => {
  const side = ST.me && ST.me.mt && ST.me.mt.side;
  if (!side) return;
  jgTap(e, ST.match, side, JS, jgStAct, () => renderStudent());
});
function renderStudentJanggi(r, me, res) {
  ST.round = r.round;
  const mt = me.mt && me.mt.round === r.round ? me.mt : null;
  const status = $("jgStatus"), vs = $("jgVs");
  status.className = "wg-status";
  $("jgPlay").classList.toggle("hidden", !(mt && mt.id && ST.match));
  if (!mt) {
    vs.textContent = `${GAMES.janggi.icon} ${GAMES.janggi.name}`;
    status.textContent = "이번 대결은 이미 시작됐어요. 다음 게임에 함께해요!";
    $("jgTimer").textContent = "";
    return;
  }
  const m = ST.match;
  if (!m) { status.textContent = "대결 준비 중…"; return; }
  const side = mt.side, os = JG.other(side), oppName = m[os] || "상대";
  vs.innerHTML = JG.SIDES.map((sd) => {
    const nm = m[sd], bot = m.bot === sd;
    const p = sd === side ? me : bot ? null : (ST.players.find((x) => x.id === nm) || (fetchPeer(nm), { name: nm }));
    const turn = JG.canPlay(m) && m.turn === sd ? " turn" : "";
    return `<span class="vs-one${turn}"><span class="vs-av">${p ? avHTML(p) : "🤖"}</span><span class="wg-tag side-${sd}">${sd === side ? "나 " : ""}${esc(nm)}${m.first === sd ? " · 선공" : ""}</span></span>`;
  }).join(`<b class="vs-x">VS</b>`);
  if (JS.step !== (m.step || 0)) { JS.step = m.step || 0; JS.sel = -1; }
  jgDraw({ board: "jgBoard", opp: "jgOpp", mine: "jgMine" }, m, side, JS, m.phase !== "done");
  if (m.phase === "done") {
    const t = res ? resultText(res) : null, o = JG.outcomeOf(m, side);
    status.innerHTML = t ? `${esc(t.big)} <small>${t.sm}</small>` : `경기 끝! ${o === "win" ? "이겼어요" : o === "lose" ? "졌어요" : "비겼어요"} · 점수 계산 중…`;
    status.classList.add(o === "lose" ? "bad" : "ok");
    $("jgTimer").textContent = "";
    if (res) celebrate(res);
    return;
  }
  status.textContent = jgStatusText(m, side, JS, oppName);
  if (JG.actorsOf(m).includes(side)) status.classList.add("my");
  // 내 차례인데 공개된 카드로 움직일 말이 없으면 저절로 넘김
  if (JG.canPlay(m) && m.turn === side && !JG.legalMoves(m, side).length && JS.passTry !== m.step) {
    JS.passTry = m.step;
    toast(`${JG.CARDS[JG.curCard(m, side)].name} 카드로 움직일 수 있는 말이 없어서 차례를 넘겨요.`);
    jgStAct((x) => JG.applyPass(x, side));
  }
}

// ----- 컬러 링크 (학생 대결 · 혼자 연습 함께 씀) -----
// S = { pend: 놓는 중인 말 [{c, k}], pick: 고른 색, paths: 증명 중 그린 길 {색: [칸]}, cur: 그리는 색, err: 증명 오류 }
const clNewS = () => ({ pend: [], pick: "", paths: {}, cur: "", err: "", errK: "" });
const clCn = (k) => (CL.COLORS[k] ? CL.COLORS[k][0] : k);
function clDraw(ids, m, me, S, canAct) {
  const myPlace = canAct && m.phase === "place" && m.turn === me;
  const myProof = canAct && m.phase === "proof" && m.prover === me;
  if (!myPlace) { S.pend = []; S.pick = ""; }
  let paths = {};
  if (myProof) paths = S.paths;
  else if (m.phase === "done" && m.proof) paths = CL.decodePaths(m.proof);
  const pcs = CL.piecesOf(m.board), single = new Set(Object.keys(pcs).filter((k) => pcs[k].length === 1));
  $(ids.board).innerHTML = CL.boardHTML(m, { active: myPlace || myProof, pend: S.pend, paths, pick: myProof ? S.cur : S.pick, partner: single });
  let side = "";
  if (myPlace) {
    const need = CL.needCount(m), used = new Set(S.pend.map((p) => p.k));
    if (CL.canPlace(m)) {
      side += `<div class="jg-label">① 색 고르기 → ② 빈 칸 누르기 <small>(${need === 1 ? "첫 차례는 1개" : "서로 다른 색 2개"})</small></div>`;
      side += CL.trayHTML(m.board, { mode: "place", pick: S.pick, used });
      side += `<div class="jg-btns"><button class="btn ghost small" data-ca="undo" type="button">↺ 다시 놓기</button><button class="btn primary" data-ca="place" type="button" ${S.pend.length === need ? "" : "disabled"}>✅ 놓기 확정 (${S.pend.length}/${need})</button></div>`;
    } else side += `<p class="jg-note">놓을 빈 칸이나 남은 색이 모자라요. 불가능을 선언해야 해요!</p>`;
    if (CL.canDeclare(m)) side += `<div class="jg-btns"><button class="btn danger" data-ca="declare" type="button">🚫 불가능 선언</button></div><p class="jg-note">상대가 놓은 뒤의 판이 절대 다 이어질 수 없다고 생각하면 선언! 상대가 증명하지 못하면 내가 이겨요.</p>`;
  } else if (myProof) {
    const done = new Set(Object.keys(pcs).filter((k) => clPathOk(m, k, S.paths[k])));
    side += `<div class="jg-label">증명하기: 색마다 길 그리기 <small>(말을 누르고 이웃 칸을 차례로 누르거나 끌어요)</small></div>`;
    side += CL.trayHTML(m.board, { mode: "proof", pick: S.cur, done });
    side += `<p class="jg-note">같은 색 두 말을 6칸 이상 길로 이어요. 짝이 없는 말은 6칸 이상 길을 그리면 길 끝에 짝이 놓여요. 길은 서로 겹치면 안 돼요.</p>`;
    if (S.err) side += `<p class="jg-note bad">❗ ${esc(S.err)}</p>`;
    side += `<div class="jg-btns"><button class="btn ghost small" data-ca="clear" type="button" ${S.cur ? "" : "disabled"}>↺ ${S.cur ? clCn(S.cur) + " 길 지우기" : "길 지우기"}</button><button class="btn primary" data-ca="proof" type="button">✅ 증명 제출</button><button class="btn ghost small" data-ca="giveup" type="button">🏳 포기</button></div>`;
  } else {
    const n = CL.placedCount(m.board), left = CL.POOL.filter((k) => (n[k] || 0) < 2).length;
    side += `<div class="jg-label">남은 말</div>` + CL.trayHTML(m.board, { mode: "place" }).replace(/data-ck=/g, "data-x=");
    side += `<p class="jg-note">빈 칸 ${CL.emptyCount(m.board)}개 · 남은 색 ${left}가지</p>`;
  }
  $(ids.side).innerHTML = side;
}
// 증명 중인 한 색의 길이 규칙에 맞는지(다른 색과 겹침은 제출할 때 검사)
function clPathOk(m, k, path) { return !!path && CL.checkProof(m.board, m.w, m.h, { [k]: path }, k).ok; }
function clStatusText(m, me, S, oppName) {
  if (m.phase === "proof") {
    if (m.prover === me) return `🚫 ${oppName}이(가) 불가능을 선언했어요! 3분 안에 모든 색의 길을 그려 증명하면 내가 이겨요.`;
    return `🚫 불가능 선언! ${oppName}이(가) 증명하는 중… 증명하지 못하면 내가 이겨요.`;
  }
  if (m.turn === me) {
    if (!CL.canPlace(m)) return "더 놓을 수 없어요. 🚫 불가능 선언을 눌러요.";
    const need = CL.needCount(m);
    return S.pend.length >= need ? "이대로 놓으려면 [✅ 놓기 확정]!" : `내 차례! ${need === 1 ? "말 1개" : "서로 다른 색 말 2개"}를 놓아요. 모든 색이 6칸 이상 길로 이어질 수 있어야 해요.`;
  }
  return `${oppName} 차례… 상대가 놓은 뒤에 다 이을 수 없을 것 같으면 내 차례에 불가능 선언!`;
}
// 누르기(칸·색·버튼). 칸은 끌기(clDrag)로도 이어 그림
function clTap(e, m, me, S, act, redraw) {
  if (!m || m.phase === "done") return;
  const col = e.target.closest("[data-ck]"), btn = e.target.closest("[data-ca]");
  if (m.phase === "place" && m.turn === me) {
    if (col) { S.pick = S.pick === col.dataset.ck ? "" : col.dataset.ck; return redraw(); }
    if (!btn) return;
    const a = btn.dataset.ca;
    if (a === "undo") { S.pend = []; return redraw(); }
    if (a === "place") { const pend = S.pend; act((x) => CL.applyPlace(x, me, pend.map((p) => p.c), pend.map((p) => p.k))); S.pend = []; return; }
    if (a === "declare" && confirm("정말 불가능을 선언할까요?\n상대가 모든 색을 이어 증명하면 상대가 이기고, 증명하지 못하면 내가 이겨요.")) act((x) => CL.applyDeclare(x, me));
    return;
  }
  if (m.phase === "proof" && m.prover === me) {
    if (col) { S.cur = col.dataset.ck; S.paths[S.cur] = [CL.piecesOf(m.board)[S.cur][0]]; return redraw(); }
    if (!btn) return;
    const a = btn.dataset.ca;
    if (a === "clear" && S.cur) { delete S.paths[S.cur]; return redraw(); }
    if (a === "giveup" && confirm("증명을 포기할까요? 상대가 이겨요.")) act((x) => CL.applyGiveUp(x, me));
    if (a === "proof") {
      const r = CL.checkProof(m.board, m.w, m.h, S.paths);
      if (!r.ok) { S.err = r.err; S.cur = r.color || S.cur; return redraw(); }
      const proof = CL.encodePaths(S.paths);
      act((x) => CL.applyProof(x, me, proof));
    }
  }
}
// 판 칸 누르기·끌기: 놓기 차례면 말 놓기/빼기, 증명이면 길 잇기
function clCell(i, m, me, S, redraw, drag) {
  if (!m || m.phase === "done") return;
  const ch = m.board[i];
  if (m.phase === "place" && m.turn === me) {
    if (drag) return;
    const at = S.pend.findIndex((p) => p.c === i);
    if (at >= 0) { S.pend.splice(at, 1); return redraw(); }
    if (ch !== ".") return;
    const need = CL.needCount(m);
    if (S.pend.length >= need) return toast(`이번 차례는 ${need}개만 놓아요. 다시 놓으려면 놓은 말을 눌러 빼요.`);
    if (!S.pick) return toast("먼저 오른쪽에서 놓을 색을 골라요.");
    if (S.pend.some((p) => p.k === S.pick)) return toast("한 차례에 같은 색을 2개 놓을 수 없어요.");
    S.pend.push({ c: i, k: S.pick }); S.pick = ""; return redraw();
  }
  if (m.phase !== "proof" || m.prover !== me) return;
  S.err = "";
  // 말 칸: 그리는 길이 짝 말 바로 옆까지 왔으면 길 완성, 아니면(누를 때) 그 색 길을 새로 시작
  if (CL.isPiece(ch)) {
    const path = S.cur === ch ? S.paths[ch] : null;
    if (path && path.length && !path.includes(i) && CL.piecesOf(m.board)[ch].length === 2 && clAdj(path[path.length - 1], i, m.w)) { path.push(i); return redraw(); }
    if (drag) return;
    S.cur = ch; S.paths[ch] = [i]; return redraw();
  }
  if (!S.cur) return;
  const path = S.paths[S.cur] || (S.paths[S.cur] = []);
  if (!path.length) return;
  const at = path.indexOf(i);
  if (at >= 0) { if (at < path.length - 1) { path.length = at + 1; redraw(); } return; }   // 지나온 칸을 누르면 거기까지 되돌림
  const end = path[path.length - 1], pcs = CL.piecesOf(m.board)[S.cur];
  if (pcs.length === 2 && path.length > 1 && end === (path[0] === pcs[0] ? pcs[1] : pcs[0])) return;   // 이미 완성
  if (!clAdj(end, i, m.w)) return drag ? undefined : toast("길 끝 바로 옆 칸(상하좌우)을 눌러요.");
  if (ch !== ".") return drag ? undefined : toast("다른 말이 있는 칸은 지나갈 수 없어요.");
  for (const [k, p] of Object.entries(S.paths)) if (k !== S.cur && p.includes(i)) return drag ? undefined : toast(`${clCn(k)} 길과 겹쳐요.`);
  path.push(i); redraw();
}
const clAdj = (a, b, w) => (Math.abs(a - b) === 1 && Math.floor(a / w) === Math.floor(b / w)) || Math.abs(a - b) === w;
// 판에서 손가락으로 끌어 길 그리기 (누르기도 여기서 처리)
function clBindBoard(boardId, get) {
  const el = $(boardId);
  let down = false, lastCell = -1;
  const cellAt = (e) => { const t = document.elementFromPoint(e.clientX, e.clientY); const b = t && t.closest && t.closest("[data-cc]"); return b && el.contains(b) ? Number(b.dataset.cc) : -1; };
  el.addEventListener("pointerdown", (e) => {
    const c = cellAt(e); if (c < 0) return;
    const g = get(); if (!g) return;
    down = true; lastCell = c; e.preventDefault();
    clCell(c, g.m, g.me, g.S, g.redraw, false);
  });
  el.addEventListener("pointermove", (e) => {
    if (!down) return;
    const c = cellAt(e); if (c < 0 || c === lastCell) return;
    lastCell = c;
    const g = get(); if (!g || g.m.phase !== "proof") return;
    clCell(c, g.m, g.me, g.S, g.redraw, true);
  });
  const up = () => { down = false; lastCell = -1; };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("pointerleave", up);
}
const CS = clNewS();
CS.step = null;
function clStAct(fn) { stPairAct(fn, "그렇게는 할 수 없어요. 판이 바뀌었는지 확인해요."); }
$("clArea").addEventListener("click", (e) => {
  const side = ST.me && ST.me.mt && ST.me.mt.side;
  if (!side || e.target.closest("[data-cc]")) return;
  clTap(e, ST.match, side, CS, clStAct, () => renderStudent());
});
clBindBoard("clBoard", () => {
  const side = ST.me && ST.me.mt && ST.me.mt.side;
  return side && ST.match ? { m: ST.match, me: side, S: CS, redraw: () => renderStudent() } : null;
});
function renderStudentColorlink(r, me, res) {
  ST.round = r.round;
  const mt = me.mt && me.mt.round === r.round ? me.mt : null;
  const status = $("clStatus"), vs = $("clVs");
  status.className = "wg-status";
  $("clPlay").classList.toggle("hidden", !(mt && mt.id && ST.match));
  if (!mt) {
    vs.textContent = `${GAMES.colorlink.icon} ${GAMES.colorlink.name}`;
    status.textContent = "이번 대결은 이미 시작됐어요. 다음 게임에 함께해요!";
    $("clTimer").textContent = "";
    return;
  }
  const m = ST.match;
  if (!m) { status.textContent = "대결 준비 중…"; return; }
  const side = mt.side, os = CL.other(side), oppName = m[os] || "상대";
  vs.innerHTML = CL.SIDES.map((sd) => {
    const nm = m[sd], bot = m.bot === sd;
    const p = sd === side ? me : bot ? null : (ST.players.find((x) => x.id === nm) || (fetchPeer(nm), { name: nm }));
    const turn = m.phase !== "done" && CL.actorsOf(m).includes(sd) ? " turn" : "";
    return `<span class="vs-one${turn}"><span class="vs-av">${p ? avHTML(p) : "🤖"}</span><span class="wg-tag side-${sd}">${sd === side ? "나 " : ""}${esc(nm)}${m.first === sd ? " · 선공" : ""}</span></span>`;
  }).join(`<b class="vs-x">VS</b>`);
  if (CS.step !== (m.step || 0)) { const keep = m.phase === "proof" && CS.phase === "proof"; CS.step = m.step || 0; CS.phase = m.phase; CS.pend = []; CS.pick = ""; if (!keep) { CS.paths = {}; CS.cur = ""; CS.err = ""; } }
  clDraw({ board: "clBoard", side: "clSide" }, m, side, CS, m.phase !== "done");
  if (m.phase === "done") {
    const t = res ? resultText(res) : null, o = CL.outcomeOf(m, side);
    status.innerHTML = t ? `${esc(t.big)} <small>${t.sm}</small>` : `경기 끝! ${o === "win" ? "이겼어요" : o === "lose" ? "졌어요" : "비겼어요"} · 점수 계산 중…`;
    status.classList.add(o === "lose" ? "bad" : "ok");
    $("clTimer").textContent = "";
    if (res) celebrate(res);
    return;
  }
  status.textContent = clStatusText(m, side, CS, oppName);
  if (CL.actorsOf(m).includes(side)) status.classList.add("my");
}

// ----- 수식 신호등 (학생 대결 · 혼자 연습 함께 씀) -----
// S = { input: 쓰는 중인 9칸, err: 검사 오류 }
const eqNewS = () => ({ input: "", err: "" });
// ids: mine(내 추측 기록·입력), opp(상대 추측 기록), keys(키패드), secret(내 수식)
function eqDraw(ids, m, me, S, canAct) {
  const os = EQ.other(me), acting = canAct && EQ.actorsOf(m).includes(me);
  const myPairs = EQ.historyPairs(m, me), oppPairs = EQ.historyPairs(m, os);
  if (m.phase === "write") {
    $(ids.mine).innerHTML = m["s" + me]
      ? `<div class="jg-label">내 비밀 수식</div>${EQ.rowHTML(m["s" + me], "GGGGGGGGG", { cls: "eq-secret" })}<p class="jg-note">상대가 수식을 정하기를 기다려요…</p>`
      : `<div class="jg-label">내 비밀 수식 정하기 <small>(9칸 · 참인 수식 · 상대에게 안 보여요)</small></div>${EQ.rowHTML(S.input, "", { cls: "eq-in", cursor: S.input.length < EQ.LEN ? S.input.length : -1 })}${S.err ? `<p class="jg-note bad">❗ ${esc(S.err)}</p>` : `<p class="jg-note">예: 12+3×4=24 · 15+3×4=27 · 7+230=237</p>`}`;
    $(ids.opp).innerHTML = m.last && m.last.rematch ? `<p class="jg-note">🔁 지난 판에서 둘 다 같은 차례에 맞혀서 재경기예요! (지난 수식: ${esc(EQ.show(m.last["s" + me]))} / ${esc(EQ.show(m.last["s" + os]))})</p>` : "";
    $(ids.keys).innerHTML = acting ? EQ.keypadHTML([], { dice: true, ready: S.input.length === EQ.LEN, okText: "✅ 이 수식으로 정하기" }) : "";
    return;
  }
  const done = m.phase === "done", myG = m["g" + me];
  const input = acting ? S.input : (!done && myG && myG !== "-" ? myG : null);
  $(ids.mine).innerHTML = `<div class="jg-label">내 추측 <small>(상대 수식 맞히기 · ${Math.min(m.turnNo || 1, EQ.MAX_TURNS)}/${EQ.MAX_TURNS}차례)</small></div>`
    + EQ.boardHTML(myPairs, input) + (S.err ? `<p class="jg-note bad">❗ ${esc(S.err)}</p>` : "");
  $(ids.opp).innerHTML = `<div class="jg-label">내 비밀 수식</div>${EQ.rowHTML(m["s" + me], "", { cls: "eq-secret" })}`
    + `<div class="jg-label">상대의 추측 <small>(내 수식을 얼마나 맞혔는지)</small></div>${EQ.boardHTML(oppPairs, null, { small: true, rows: Math.max(oppPairs.length, 1) })}`
    + (done ? `<div class="jg-label">상대 수식</div>${EQ.rowHTML(m["s" + os], "GGGGGGGGG", { cls: "eq-secret" })}` : "");
  $(ids.keys).innerHTML = acting ? EQ.keypadHTML(myPairs, { ready: S.input.length === EQ.LEN, okText: "✅ 추측 내기" }) : "";
}
function eqStatusText(m, me, S, oppName) {
  const os = EQ.other(me);
  if (m.phase === "write") return m["s" + me] ? `${oppName}이(가) 수식을 정하는 중… 기다려요.` : "✍️ 상대가 맞힐 9칸 비밀 수식을 정해요. 참인 수식이어야 해요!";
  if (!m["g" + me]) return `${m.turnNo}차례! 상대 수식을 추측해서 9칸을 채워 내요(참이 아니어도 돼요). 🟢 자리까지 맞음 · 🟡 있지만 자리가 다름 · 🔴 없음`;
  return `내 추측을 냈어요. ${oppName}이(가) 추측을 내면 신호가 함께 열려요…`;
}
// 키 누르기
function eqTap(e, m, me, S, act, redraw) {
  const k = e.target.closest("[data-ek]");
  if (!k || !m || m.phase === "done" || !EQ.actorsOf(m).includes(me)) return;
  const c = k.dataset.ek;
  S.err = "";
  if (c === "back") S.input = S.input.slice(0, -1);
  else if (c === "dice") S.input = EQ.randomEquation() || "";
  else if (c === "ok") {
    const r = m.phase === "write" ? EQ.check(S.input) : EQ.checkGuess(S.input);
    if (!r.ok) { S.err = r.err; return redraw(); }
    const v = S.input;
    if (m.phase === "write") act((x) => EQ.applySecret(x, me, v));
    else act((x) => EQ.applyGuess(x, me, v));
    S.input = "";
    return;
  } else if (S.input.length < EQ.LEN) S.input += c;
  redraw();
}
const ES = eqNewS();
ES.step = null;
function eqStAct(fn) { stPairAct(fn); }
$("eqArea").addEventListener("click", (e) => {
  const side = ST.me && ST.me.mt && ST.me.mt.side;
  if (side) eqTap(e, ST.match, side, ES, eqStAct, () => renderStudent());
});
function renderStudentEquation(r, me, res) {
  ST.round = r.round;
  const mt = me.mt && me.mt.round === r.round ? me.mt : null;
  const status = $("eqStatus"), vs = $("eqVs");
  status.className = "wg-status";
  $("eqPlay").classList.toggle("hidden", !(mt && mt.id && ST.match));
  if (!mt) {
    vs.textContent = `${GAMES.equation.icon} ${GAMES.equation.name}`;
    status.textContent = "이번 대결은 이미 시작됐어요. 다음 게임에 함께해요!";
    $("eqTimer").textContent = "";
    return;
  }
  const m = ST.match;
  if (!m) { status.textContent = "대결 준비 중…"; return; }
  const side = mt.side, os = EQ.other(side), oppName = m[os] || "상대";
  vs.innerHTML = EQ.SIDES.map((sd) => {
    const nm = m[sd], bot = m.bot === sd;
    const p = sd === side ? me : bot ? null : (ST.players.find((x) => x.id === nm) || (fetchPeer(nm), { name: nm }));
    const turn = EQ.actorsOf(m).includes(sd) ? " turn" : "";
    return `<span class="vs-one${turn}"><span class="vs-av">${p ? avHTML(p) : "🤖"}</span><span class="wg-tag side-${sd}">${sd === side ? "나 " : ""}${esc(nm)}</span></span>`;
  }).join(`<b class="vs-x">VS</b>`);
  // 차례가 바뀌면(내 수를 낸 뒤 등) 쓰던 칸을 비움
  const key = m.phase + ":" + (m.turnNo || 0) + ":" + (m.rematch || 0);
  if (ES.step !== key) { ES.step = key; ES.input = ""; ES.err = ""; }
  eqDraw({ mine: "eqMine", opp: "eqOpp", keys: "eqKeys" }, m, side, ES, m.phase !== "done");
  if (m.phase === "done") {
    const t = res ? resultText(res) : null, o = EQ.outcomeOf(m, side);
    status.innerHTML = t ? `${esc(t.big)} <small>${t.sm}</small>` : `경기 끝! ${o === "win" ? "이겼어요" : o === "lose" ? "졌어요" : "비겼어요"} · 점수 계산 중…`;
    status.classList.add(o === "lose" ? "bad" : "ok");
    $("eqTimer").textContent = "";
    if (res) celebrate(res);
    return;
  }
  status.textContent = eqStatusText(m, side, ES, oppName);
  if (EQ.actorsOf(m).includes(side)) status.classList.add("my");
}

// ----- 1:1 짝 대결 학생 화면 공통: 상단 VS · 상태 문구 -----
function pairVsHTML(E, m, side, me) {
  return E.SIDES.map((sd) => {
    const nm = m[sd], bot = m.bot === sd;
    const p = sd === side ? me : bot ? null : (ST.players.find((x) => x.id === nm) || (fetchPeer(nm), { name: nm }));
    const turn = m.phase !== "done" && E.actorsOf(m).includes(sd) ? " turn" : "";
    return `<span class="vs-one${turn}"><span class="vs-av">${p ? avHTML(p) : "🤖"}</span><span class="wg-tag side-${sd}">${sd === side ? "나 " : ""}${esc(nm)}</span></span>`;
  }).join(`<b class="vs-x">VS</b>`);
}
// pre = 화면 id 앞글자(nc·td), draw(m, side, oppName), stText(m, side, oppName)
function renderPairStudent(game, pre, r, me, res, draw, stText) {
  ST.round = r.round;
  const E = PAIR[game].E, mt = me.mt && me.mt.round === r.round ? me.mt : null;
  const status = $(pre + "Status"), vs = $(pre + "Vs");
  status.className = "wg-status";
  $(pre + "Play").classList.toggle("hidden", !(mt && mt.id && ST.match));
  if (!mt) {
    vs.textContent = `${GAMES[game].icon} ${GAMES[game].name}`;
    status.textContent = "이번 대결은 이미 시작됐어요. 다음 게임에 함께해요!";
    $(pre + "Timer").textContent = "";
    return;
  }
  const m = ST.match;
  if (!m || !m.st) { status.textContent = "대결 준비 중…"; return; }
  const side = mt.side, oppName = m[E.other(side)] || "상대";
  vs.innerHTML = pairVsHTML(E, m, side, me);
  draw(m, side, oppName);
  if (m.phase === "done") {
    const t = res ? resultText(res) : null, o = E.outcomeOf(m, side);
    status.innerHTML = t ? `${esc(t.big)} <small>${t.sm}</small>` : `경기 끝! ${o === "win" ? "이겼어요" : o === "lose" ? "졌어요" : "비겼어요"} · 점수 계산 중…`;
    status.classList.add(o === "lose" ? "bad" : "ok");
    $(pre + "Timer").textContent = "";
    if (res) celebrate(res);
    return;
  }
  status.textContent = stText(m, side, oppName);
  if (E.actorsOf(m).includes(side)) status.classList.add("my");
}
// 학생 대결: 이 단계(step)일 때만 저장
function pairStAct(fn) { stPairAct(fn); }

// ----- 다빈치 코드 (학생 대결 · 혼자 연습 함께 씀) -----
// S = { pick: 고른 상대 타일 칸, key: 단계 }
const ncNewS = () => ({ pick: -1, key: null });
function ncEvText(s, me, oppName, names) {
  const e = s.ev;
  if (!e) return "";
  const who = names ? `${names[e.p]}이(가)` : e.p === me ? "내가" : `${oppName}이(가)`, num = (g) => (g === "S" ? "★" : g);
  if (e.k === "draw") return `${who} ${NC.CNAME[e.c]} 타일을 가져왔어요.`;
  if (e.k === "hit") return `🎯 ${who} ${num(e.g)}을(를) 맞혔어요!`;
  if (e.k === "miss") return `❌ ${who} ${num(e.g)}(이)라고 했지만 틀렸어요.${e.placed != null ? " 가져온 타일이 열렸어요." : ""}`;
  if (e.k === "stop") return `✋ ${who} 멈췄어요.`;
  if (e.k === "reveal") return `🔓 ${who} 타일 하나를 열었어요.`;
  if (e.k === "place") return e.open ? `🔓 ${who} 별 타일을 열어서 놓았어요.` : `⭐ ${who} 별 타일을 숨겨서 놓았어요.`;
  if (e.k === "setup") return `⭐ ${who} 별 타일 자리를 골랐어요.`;
  return "";
}
// ids: opp(상대 줄), mid(더미·숫자판·버튼), mine(내 줄)
function ncDraw(ids, m, me, S, canAct, oppName) {
  const s = NC.stOf(m), os = NC.other(me), done = m.phase === "done";
  const act = canAct && !done && NC.actorsOf(m).includes(me), myTurn = act && s.turn === me;
  if (S.key !== (m.step || 0)) { S.key = m.step || 0; S.pick = -1; }
  const guessing = myTurn && s.step === "guess";
  const oppHid = NC.hiddenCount(s.rows[os]);
  $(ids.opp).innerHTML = `<div class="jg-label">${esc(oppName)}의 타일 <small>(숨은 타일 ${oppHid}장)</small></div>`
    + `<div class="nc-line" data-row="opp">${NC.rowHTML(s.rows[os], { mine: done, can: guessing ? (i, x) => !x.open : null, pick: guessing ? S.pick : -1 })}`
    + (s.turn === os && s.pending != null ? `<div class="nc-pend"><small>가져온 타일</small>${NC.tileHTML(s.pending, { hide: true })}</div>` : "") + `</div>`;
  let mid = "";
  const ev = ncEvText(s, me, oppName);
  if (done) mid = "";
  else if (s.step === "setup") mid = s.stash[me].length && act
    ? `<p class="jg-note">⭐ 별 타일은 숫자가 없어요. 내 줄에서 놓고 싶은 자리(＋)를 눌러요.</p>`
    : `<p class="jg-note">${esc(oppName)}이(가) 별 타일 자리를 고르는 중…</p>`;
  else if (s.step === "draw") mid = NC.poolHTML(s, myTurn) + (myTurn ? `<p class="jg-note">더미에서 검정이나 하양 타일을 하나 가져와요.</p>` : "");
  else if (guessing) mid = S.pick < 0 ? `<p class="jg-note">👆 ${esc(oppName)}의 숨은 타일 하나를 눌러요.</p>` : `<p class="jg-note">이 타일의 숫자는? (${NC.CNAME[NC.colr(s.rows[os][S.pick].t)]})</p>${NC.padHTML()}`;
  else if (myTurn && s.step === "more") mid = `<p class="jg-note">맞혔어요! 한 번 더 맞히거나, 멈추고 가져온 타일을 숨겨서 놓아요.</p><div class="nc-btns"><button class="btn primary" data-nact="more" type="button">🎯 한 번 더 맞히기</button><button class="btn sun" data-nact="stop" type="button">✋ 멈추기</button></div>`;
  else if (myTurn && s.step === "reveal") mid = `<p class="jg-note">틀렸어요. 더미가 비어서 내 숨은 타일 하나를 직접 열어야 해요. 내 타일을 눌러요.</p>`;
  else if (myTurn && s.step === "slot") mid = `<p class="jg-note">⭐ 별 타일을 ${s.starOpen ? "열어서" : "숨겨서"} 놓을 자리(＋)를 눌러요.</p>`;
  else mid = `<p class="jg-note">${esc(oppName)}의 차례예요. 더미 ${s.pool.length}장</p>`;
  $(ids.mid).innerHTML = (ev ? `<p class="nc-ev">${esc(ev)}</p>` : "") + mid;
  const slots = act && ((s.step === "setup" && s.stash[me].length) || (myTurn && s.step === "slot"));
  const hold = s.step === "setup" && s.stash[me].length ? s.stash[me][0] : s.turn === me && s.pending != null ? s.pending : null;
  $(ids.mine).innerHTML = `<div class="jg-label">내 타일 <small>(🔒 = 상대에게 숨은 타일 ${NC.hiddenCount(s.rows[me])}장)</small></div>`
    + `<div class="nc-line" data-row="mine">${NC.rowHTML(s.rows[me], { mine: true, slots, can: myTurn && s.step === "reveal" ? (i, x) => !x.open : null })}`
    + (hold != null ? `<div class="nc-pend mine"><small>${s.step === "setup" ? "놓을 별 타일" : "가져온 타일"}</small>${NC.tileHTML(hold)}</div>` : "") + `</div>`;
}
function ncStatusText(m, me, S, oppName) {
  const s = NC.stOf(m);
  if (s.step === "setup") return s.stash[me].length ? "⭐ 별 타일을 받았어요! 놓을 자리를 골라요." : "상대가 별 타일 자리를 고르는 중이에요.";
  if (s.turn !== me) return `${oppName}의 차례예요. 내 타일을 맞히는지 지켜봐요.`;
  return { draw: "내 차례! 더미에서 타일을 하나 가져와요.", guess: "상대의 숨은 타일 숫자를 맞혀요.", more: "맞혔어요! 더 맞힐까요, 멈출까요?", reveal: "내 숨은 타일 하나를 열어요.", slot: "별 타일을 놓을 자리를 골라요." }[s.step] || "";
}
function ncTap(e, m, me, S, act, redraw) {
  if (!m || m.phase === "done") return;
  const s = NC.stOf(m);
  const heap = e.target.closest("[data-nh]");
  if (heap) { const c = Number(heap.dataset.nh); return act((x) => NC.apply(x, me, "draw", c)); }
  const b = e.target.closest("[data-nact]");
  if (b) { const k = b.dataset.nact; return act((x) => NC.apply(x, me, k)); }
  const slot = e.target.closest("[data-ns]");
  if (slot) { const pos = Number(slot.dataset.ns); return act((x) => NC.apply(x, me, s.step === "setup" ? "setup" : "slot", pos)); }
  const g = e.target.closest("[data-ng]");
  if (g && S.pick >= 0) { const v = g.dataset.ng === "S" ? "S" : Number(g.dataset.ng), i = S.pick; S.pick = -1; return act((x) => NC.apply(x, me, "guess", { i, g: v })); }
  const t = e.target.closest("[data-ni]"), row = t && t.closest("[data-row]");
  if (!t || !row) return;
  const i = Number(t.dataset.ni);
  if (row.dataset.row === "opp" && s.step === "guess" && s.turn === me && !s.rows[NC.other(me)][i].open) { S.pick = S.pick === i ? -1 : i; return redraw(); }
  if (row.dataset.row === "mine" && s.step === "reveal" && s.turn === me && !s.rows[me][i].open) return act((x) => NC.apply(x, me, "reveal", i));
}
const NS = ncNewS();
$("ncArea").addEventListener("click", (e) => {
  const side = ST.me && ST.me.mt && ST.me.mt.side;
  if (side) ncTap(e, ST.match, side, NS, pairStAct, () => renderStudent());
});
function renderStudentDavinci(r, me, res) {
  renderPairStudent("davinci", "nc", r, me, res,
    (m, side, opp) => ncDraw({ opp: "ncOpp", mid: "ncMid", mine: "ncMine" }, m, side, NS, m.phase !== "done", opp),
    (m, side, opp) => ncStatusText(m, side, NS, opp));
}

// ----- 루미큐브 (학생 대결 · 혼자 연습 함께 씀) -----
// 내 차례에 옮기는 것은 이 기기에만 두었다가 [차례 끝내기] 때 한 번에 저장
// S = { key: 단계, work: {board, hand}, undo: [], sel: Set, order: 받침대 순서, arm: 가져오기 한 번 더 누르기 }
const tdNewS = () => ({ key: null, work: null, undo: [], sel: new Set(), order: [], arm: false, bad: [], drag: null, pend: false });
const clone = (o) => JSON.parse(JSON.stringify(o));
function tdView(m, me, S, canAct) {
  const s = TD.stOf(m);
  if (S.key !== (m.step || 0)) { S.key = m.step || 0; S.work = { board: clone(s.board), hand: [...s.hands[me]] }; S.undo = []; S.sel.clear(); S.arm = false; S.bad = []; }
  const active = canAct && m.phase === "play" && s.turn === me;
  const hand = active ? S.work.hand : s.hands[me], board = active ? S.work.board : s.board;
  const orig = new Set(s.hands[me]), placed = new Set(active ? board.flat().filter((id) => orig.has(id)) : []);
  const movable = (id) => active && (S.work.hand.includes(id) || placed.has(id) || s.melded[me]);
  S.order = S.order.filter((id) => hand.includes(id)).concat(hand.filter((id) => !S.order.includes(id)));
  return { s, active, hand, board, placed, movable };
}
function tdDraw(ids, m, me, S, canAct, oppName) {
  if (S.drag) { S.pend = true; return; }
  const v = tdView(m, me, S, canAct), { s, active } = v, os = TD.other(me), done = m.phase === "done";
  const oppLast = new Set(s.lastBy === os ? s.last : []), myLast = new Set(s.lastBy === me && !active ? s.last : []);
  const meld = active && !s.melded[me] ? TD.meldSum(s, me, S.work) : null;
  $(ids.info).innerHTML = `<span class="td-chip">${esc(oppName)} <b>${s.hands[os].length}장</b>${s.melded[os] ? "" : " · 아직 안 내려놓음"}</span>`
    + `<span class="td-chip">🎁 더미 <b>${s.pool.length}장</b></span>`
    + (meld !== null ? `<span class="td-chip ${meld >= 30 ? "ok" : "warn"}">처음 내려놓기 합 <b>${meld}</b> / 30</span>` : "")
    + (s.ev && s.lastBy === os && !done ? `<span class="td-chip">${s.ev.endsWith("draw") ? `${esc(oppName)}: 타일 1개 가져감${s.ev.startsWith("time") ? "(시간 끝)" : ""}` : s.ev.endsWith("pass") ? `${esc(oppName)}: 넘김` : `${esc(oppName)}: ${s.last.length}개 내려놓음`}</span>` : "");
  const set = (x, i) => {
    const info = TD.setInfo(x), ord = info.ok ? info.order : x;
    const cls = !active ? "" : info.ok ? "good" : "bad";
    return `<div class="td-set ${cls}${S.bad.includes(i) ? " shake" : ""}" data-set="${i}">${ord.map((id) => TD.tileHTML(id, [S.sel.has(id) ? "sel" : "", v.placed.has(id) ? "mine" : "", oppLast.has(id) || myLast.has(id) ? "last" : "", active && !v.movable(id) ? "lock" : ""].join(" "))).join("")}</div>`;
  };
  $(ids.field).innerHTML = v.board.map(set).join("") + (active ? `<div class="td-newset" data-new="1">＋ 새 묶음</div>` : "")
    + (!v.board.length && !active ? `<p class="jg-note">아직 바닥에 묶음이 없어요.</p>` : "")
    + (done ? `<div class="td-end"><div class="jg-label">${esc(oppName)}의 남은 타일 (합 ${TD.handSum(s.hands[os])})</div><div class="td-rack ro">${TD.sortTiles(s.hands[os]).map((id) => TD.tileHTML(id)).join("") || "없음"}</div></div>` : "");
  const changed = active && (S.work.hand.length !== s.hands[me].length || S.undo.length);
  $(ids.dock).innerHTML = `<div class="td-rack" data-rack="1">${S.order.map((id) => TD.tileHTML(id, S.sel.has(id) ? "sel" : "")).join("") || `<span class="jg-note">받침대가 비었어요!</span>`}</div>`
    + `<div class="td-acts"><span class="td-sum">내 타일 ${v.hand.length}장${done ? ` · 합 ${TD.handSum(v.hand)}` : ""}</span>`
    + `<button class="btn ghost small" data-tact="sortn" type="button">🔢 숫자순</button><button class="btn ghost small" data-tact="sortc" type="button">🎨 색깔순</button>`
    + (active ? `<button class="btn ghost small" data-tact="undo" type="button" ${S.undo.length ? "" : "disabled"}>↩ 되돌리기</button><button class="btn ghost small" data-tact="reset" type="button" ${changed ? "" : "disabled"}>⟲ 처음으로</button>`
      + `<button class="btn sun" data-tact="draw" type="button">${S.arm ? "한 번 더 누르면 " : ""}${s.pool.length ? "🎁 타일 가져오기" : "⏭ 넘기기"}</button><button class="btn primary" data-tact="end" type="button">✅ 차례 끝내기</button>` : "")
    + `</div>`;
}
function tdStatusText(m, me, S, oppName) {
  const s = TD.stOf(m);
  if (s.turn !== me) return `${oppName}이(가) 생각하는 중이에요. 그동안 내 받침대를 정리해 봐요.`;
  if (!s.melded[me]) return "내 차례! 처음 내려놓을 때는 내 타일로만 만든 묶음의 합이 30 이상이어야 해요. 낼 게 없으면 🎁 타일 가져오기.";
  return "내 차례! 타일을 눌러 고르고 놓을 묶음을 눌러요(끌어도 돼요). 다 되면 ✅ 차례 끝내기.";
}
// 옮기기: tg = 묶음 번호 · "new" · "rack"
function tdMove(ctx, ids, tg, beforeId) {
  const { m, me, S } = ctx, v = tdView(m, me, S, true);
  if (!v.active) return;
  const w = S.work, s = v.s, orig = new Set(s.hands[me]);
  ids = ids.filter((id) => w.hand.includes(id) || v.movable(id));
  if (!ids.length) { if (!s.melded[me]) toast("처음 내려놓기 전에는 바닥 타일을 옮길 수 없어요."); return; }
  if (tg === "rack") {
    const back = ids.filter((id) => orig.has(id));
    if (back.length < ids.length) toast("바닥에 있던 타일은 받침대로 가져올 수 없어요.");
    ids = back; if (!ids.length) return;
  }
  S.undo.push(clone(w)); if (S.undo.length > 60) S.undo.shift();
  const target = typeof tg === "number" ? w.board[tg] : null;
  w.board.forEach((x) => { for (let i = x.length - 1; i >= 0; i--) if (ids.includes(x[i])) x.splice(i, 1); });
  w.hand = w.hand.filter((id) => !ids.includes(id));
  if (target) target.push(...ids);
  else if (tg === "new") w.board.push([...ids]);
  else if (tg === "rack") { w.hand.push(...ids); tdRackPlace(S, ids, beforeId); }
  w.board = w.board.filter((x) => x.length);
  S.sel.clear(); S.arm = false; S.bad = [];
  ctx.redraw();
}
function tdRackPlace(S, ids, beforeId) {
  S.order = S.order.filter((id) => !ids.includes(id));
  const k = beforeId != null ? S.order.indexOf(beforeId) : -1;
  if (k >= 0) S.order.splice(k, 0, ...ids); else S.order.push(...ids);
}
function tdAction(ctx, k) {
  const { m, me, S } = ctx;
  if (!m) return;
  const s = TD.stOf(m), active = m.phase === "play" && s.turn === me;
  if (k === "sortn" || k === "sortc") { S.order = TD.sortTiles(S.order, k === "sortc" ? "c" : "n"); return ctx.redraw(); }
  if (!active || ctx.busy()) return;
  if (k === "undo" && S.undo.length) { S.work = S.undo.pop(); S.sel.clear(); S.bad = []; return ctx.redraw(); }
  if (k === "reset") { S.undo.push(clone(S.work)); S.work = { board: clone(s.board), hand: [...s.hands[me]] }; S.sel.clear(); S.bad = []; return ctx.redraw(); }
  if (k === "draw") {
    const changed = S.work.hand.length !== s.hands[me].length || S.undo.length;
    if (changed && !S.arm) { S.arm = true; toast("내려놓은 타일은 받침대로 돌아가요. 한 번 더 누르면 가져와요."); return ctx.redraw(); }
    S.arm = false;
    return ctx.act((x) => TD.drawTile(x, me));
  }
  if (k === "end") {
    const c = TD.checkTurn(s, me, S.work);
    if (!c.ok) { S.bad = c.bad || []; toast(c.msg); return ctx.redraw(); }
    const w = clone(S.work);
    return ctx.act((x) => TD.commitWork(x, me, w));
  }
}
// 누르기·끌기. getCtx() = { m, me, S, act, redraw, busy } 또는 null
function tdBind(rootId, getCtx) {
  const root = $(rootId);
  let d = null, ghost = null, hot = null;
  const clearHot = () => { if (hot) { hot.classList.remove("hot"); hot = null; } };
  root.addEventListener("pointerdown", (e) => {
    const t = e.target.closest(".td-tile");
    const ctx = getCtx();
    if (!t || !ctx || e.button > 0 || t.closest(".ro") || t.closest(".td-end")) return;
    const id = Number(t.dataset.id), from = t.closest("[data-rack]") ? "rack" : t.closest(".td-set") ? "board" : null;
    if (!from) return;
    d = { id, from, x: e.clientX, y: e.clientY, moved: false, pid: e.pointerId, el: t };
  });
  window.addEventListener("pointermove", (e) => {
    if (!d || e.pointerId !== d.pid) return;
    const ctx = getCtx();
    if (!ctx) { d = null; return; }
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return;
      const v = tdView(ctx.m, ctx.me, ctx.S, true);
      const can = (v.active && !ctx.busy() && (d.from === "rack" || v.movable(d.id))) || d.from === "rack";
      if (!can) { d = null; return; }
      d.moved = true; ctx.S.drag = true;
      d.ids = v.active && ctx.S.sel.has(d.id) && ctx.S.sel.size > 1 ? [...ctx.S.sel] : [d.id];
      ghost = document.createElement("div"); ghost.className = "td-ghost";
      ghost.innerHTML = d.ids.slice(0, 4).map((id) => TD.tileHTML(id)).join("") + (d.ids.length > 1 ? `<span class="n">${d.ids.length}</span>` : "");
      document.body.appendChild(ghost);
      d.ids.forEach((id) => root.querySelectorAll(`.td-tile[data-id="${id}"]`).forEach((x) => x.classList.add("dim")));
    }
    ghost.style.transform = `translate(${e.clientX - 20}px,${e.clientY - 70}px)`;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const h = el && root.contains(el) && (el.closest(".td-set") || el.closest(".td-newset") || el.closest("[data-rack]"));
    if (h !== hot) { clearHot(); hot = h || null; if (hot) hot.classList.add("hot"); }
    e.preventDefault();
  }, { passive: false });
  const end = (e, cancel) => {
    if (!d || e.pointerId !== d.pid) return;
    const dd = d; d = null; clearHot();
    if (ghost) { ghost.remove(); ghost = null; }
    const ctx = getCtx();
    if (!ctx) return;
    ctx.S.drag = null;
    if (!dd.moved) {
      if (cancel) return ctx.S.pend && ((ctx.S.pend = false), ctx.redraw());
      const v = tdView(ctx.m, ctx.me, ctx.S, true);
      if (!v.active || ctx.busy()) return;
      if (dd.from === "board" && !v.movable(dd.id)) { if (!v.s.melded[ctx.me]) toast("처음 내려놓기 전에는 바닥 타일을 옮길 수 없어요."); return; }
      if (ctx.S.sel.has(dd.id)) ctx.S.sel.delete(dd.id); else ctx.S.sel.add(dd.id);
      return ctx.redraw();
    }
    ctx.S.pend = false;
    if (cancel) return ctx.redraw();
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const inRoot = el && root.contains(el);
    const setEl = inRoot && el.closest(".td-set"), ns = inRoot && el.closest(".td-newset"), rk = inRoot && el.closest("[data-rack]");
    const v = tdView(ctx.m, ctx.me, ctx.S, true);
    // 받침대 안에서 자리 바꾸기(내 차례가 아니어도 됨)
    if (rk && dd.ids.every((id) => v.hand.includes(id))) {
      const tile = el.closest(".td-tile"), before = tile && !dd.ids.includes(Number(tile.dataset.id)) ? Number(tile.dataset.id) : null;
      tdRackPlace(ctx.S, dd.ids, before);
      return ctx.redraw();
    }
    if (!v.active || ctx.busy()) return ctx.redraw();
    if (setEl) tdMove(ctx, dd.ids, Number(setEl.dataset.set));
    else if (ns) tdMove(ctx, dd.ids, "new");
    else if (rk) { const tile = el.closest(".td-tile"); tdMove(ctx, dd.ids, "rack", tile ? Number(tile.dataset.id) : null); }
    else { ctx.redraw(); toast("놓을 곳(묶음 · 새 묶음 · 받침대) 위에서 손을 떼요."); }
  };
  window.addEventListener("pointerup", (e) => end(e, false));
  window.addEventListener("pointercancel", (e) => end(e, true));
  root.addEventListener("click", (e) => {
    const ctx = getCtx();
    if (!ctx) return;
    const a = e.target.closest("[data-tact]");
    if (a) return tdAction(ctx, a.dataset.tact);
    if (e.target.closest(".td-tile")) return;
    const S = ctx.S;
    if (!S.sel.size || ctx.busy()) return;
    const setEl = e.target.closest(".td-set");
    if (setEl) return tdMove(ctx, [...S.sel], Number(setEl.dataset.set));
    if (e.target.closest(".td-newset")) return tdMove(ctx, [...S.sel], "new");
    if (e.target.closest("[data-rack]")) return tdMove(ctx, [...S.sel], "rack");
    if (e.target.closest(".td-field")) { S.sel.clear(); ctx.redraw(); }
  });
}
const TS = tdNewS();
tdBind("tdArea", () => {
  const side = ST.me && ST.me.mt && ST.me.mt.side, m = ST.match;
  return side && m && m.v === "td" && m.phase !== "done" ? { m, me: side, S: TS, act: pairStAct, redraw: () => renderStudent(), busy: () => false } : null;
});
function renderStudentTiles(r, me, res) {
  renderPairStudent("tiles", "td", r, me, res,
    (m, side, opp) => tdDraw({ info: "tdInfo", field: "tdField", dock: "tdDock" }, m, side, TS, m.phase !== "done", opp),
    (m, side, opp) => tdStatusText(m, side, TS, opp));
}

// ----- 1:1 대결 관람: 내 경기가 끝났거나 대결이 없는 학생이 다른 친구들의 경기를 봄 -----
// 숨긴 정보(카드 순서·비밀 수식·숨은 타일·받침대)는 보여 주지 않음. 경기가 끝나면 공개
// 읽기를 아끼려고 목록은 한 번만 읽고(🔄로 다시), 고른 경기 하나만 지켜봄
const WV = { round: null, list: [], id: null, m: null, unsub: null, loading: false };
const PLAY_ID = { janggi: "jgPlay", colorlink: "clPlay", equation: "eqPlay", davinci: "ncPlay", tiles: "tdPlay" };
function watchStop() { if (WV.unsub) WV.unsub(); WV.unsub = null; WV.id = null; WV.m = null; }
async function watchLoad(round) {
  if (WV.loading || !ST.code) return;
  WV.loading = true; renderStudent();
  const list = [];
  try {
    for (let k = 1; k < 80; k += 6) {   // 대결 번호 1, 2, 3 … 을 6개씩 읽다가 없는 번호가 나오면 멈춤
      const snaps = await Promise.all([0, 1, 2, 3, 4, 5].map((j) => getDoc(doc(db, "rooms", ST.code, "matches", `${round}-${k + j}`))));
      let end = false;
      for (const sn of snaps) { if (sn.exists()) list.push({ id: sn.id, ...sn.data() }); else end = true; }
      if (end) break;
    }
  } catch (e) { toast("경기 목록을 읽지 못했어요. 🔄을 다시 눌러 주세요."); }
  WV.loading = false;
  if (WV.round === round) WV.list = list;
  renderStudent();
}
function watchOpen(id) {
  watchStop();
  WV.id = id;
  WV.unsub = onSnapshot(doc(db, "rooms", ST.code, "matches", id), (sn) => {
    WV.m = sn.exists() ? sn.data() : null;
    const i = WV.list.findIndex((x) => x.id === id);
    if (i >= 0 && WV.m) WV.list[i] = { id, ...WV.m };
    renderStudent();
  });
  renderStudent();
}
const wvName = (m, sd) => esc(m[sd] || "");
const wvTag = (m, sd) => `<span class="wg-tag side-${sd}">${wvName(m, sd)}</span>`;
function watchState(game, m) {
  const E = PAIR[game].E;
  if (m.phase === "done") return m.winner ? `🏆 ${wvName(m, m.winner)} 승리 · ${E.WHY_TEXT[m.why] || ""}` : `🤝 무승부 · ${E.WHY_TEXT[m.why] || ""}`;
  if (game === "janggi") return JG.needArrange(m).length ? "🃏 카드 순서 정하는 중" : `${wvName(m, m.turn)} 차례 · ${(m.moveNo || 0) + 1}수째`;
  if (game === "colorlink") return m.phase === "proof" ? `🚫 ${wvName(m, m.declarer)} 불가능 선언 → ${wvName(m, m.prover)} 증명 중` : `${wvName(m, m.turn)} 놓는 중 · ${(m.turnNo || 0) + 1}번째 차례`;
  if (game === "equation") return m.phase === "write" ? `✍️ 비밀 수식 정하는 중${m.rematch ? ` (재경기 ${m.rematch})` : ""}` : `${m.turnNo}차례 · 추측하는 중`;
  if (game === "davinci") { const s = NC.stOf(m); return s.step === "setup" ? "⭐ 별 타일 자리 고르는 중" : `${wvName(m, s.turn)} 차례 · 더미 ${s.pool.length}장`; }
  if (game === "tiles") { const s = TD.stOf(m); return `${wvName(m, s.turn)} 차례 · 더미 ${s.pool.length}장`; }
  return "";
}
function watchHTML(game, m) {
  const done = m.phase === "done";
  if (game === "janggi") {
    return `<div class="wv-jg"><div class="wv-p">${wvTag(m, "a")}${JG.oppCardsHTML(m, "a")}</div>${JG.boardHTML(m, "x", {})}<div class="wv-p">${wvTag(m, "b")}${JG.oppCardsHTML(m, "b")}</div></div>`;
  }
  if (game === "colorlink") {
    const paths = done && m.proof ? CL.decodePaths(m.proof) : {};
    return `<div class="wv-cl">${CL.boardHTML(m, { paths })}<p class="jg-note">${wvTag(m, "a")} vs ${wvTag(m, "b")} · 빈 칸 ${CL.emptyCount(m.board)}개</p></div>`;
  }
  if (game === "equation") {
    return `<div class="wv-eq">${["a", "b"].map((sd) => {
      const pairs = EQ.historyPairs(m, sd);
      return `<div class="wv-p"><div class="jg-label">${wvTag(m, sd)}의 추측 <small>(상대 수식 맞히기)</small></div>${EQ.boardHTML(pairs, null, { small: true, rows: Math.max(pairs.length, 1) })}`
        + (done && m["s" + sd] ? `<div class="jg-label">${wvName(m, sd)}의 비밀 수식</div>${EQ.rowHTML(m["s" + sd], "GGGGGGGGG", { cls: "eq-secret" })}` : "") + `</div>`;
    }).join("")}</div>`;
  }
  if (game === "davinci") {
    const s = NC.stOf(m), names = { a: m.a, b: m.b }, ev = ncEvText(s, "", "", names);
    const row = (sd) => `<div class="nc-part"><div class="jg-label">${wvTag(m, sd)} <small>(숨은 타일 ${NC.hiddenCount(s.rows[sd])}장)</small></div><div class="nc-line">${NC.rowHTML(s.rows[sd], { mine: done })}`
      + (!done && s.turn === sd && s.pending != null ? `<div class="nc-pend"><small>가져온 타일</small>${NC.tileHTML(s.pending, { hide: true })}</div>` : "") + `</div></div>`;
    return `<div class="nc-play wv-nc">${row("a")}<div class="nc-mid">${ev ? `<p class="nc-ev">${esc(ev)}</p>` : ""}${done ? "" : NC.poolHTML(s, false)}</div>${row("b")}</div>`;
  }
  if (game === "tiles") {
    const s = TD.stOf(m), last = new Set(s.last || []);
    const chip = (sd) => `<span class="td-chip">${wvTag(m, sd)} <b>${s.hands[sd].length}장</b>${s.melded[sd] ? "" : " · 아직 안 내려놓음"}</span>`;
    return `<div class="td-play wv-td"><div class="td-info">${chip("a")}${chip("b")}<span class="td-chip">🎁 더미 <b>${s.pool.length}장</b></span></div>`
      + `<div class="td-field ro">${s.board.map((x) => `<div class="td-set">${x.map((id) => TD.tileHTML(id, `lock${last.has(id) ? " last" : ""}`)).join("")}</div>`).join("") || `<p class="jg-note">아직 바닥에 묶음이 없어요.</p>`}</div>`
      + (done ? ["a", "b"].map((sd) => `<div class="jg-label">${wvName(m, sd)}의 남은 타일 (합 ${TD.handSum(s.hands[sd])})</div><div class="td-rack ro">${TD.sortTiles(s.hands[sd]).map((id) => TD.tileHTML(id, "lock")).join("") || "없음"}</div>`).join("") : "")
      + `</div>`;
  }
  return "";
}
function renderWatch(r, me) {
  const box = $("watchBox");
  const mt = me && me.mt && me.mt.round === r.round ? me.mt : null;
  const mineDone = !mt || (ST.match && ST.match.phase === "done");
  const show = r.status === "playing" && isPair(r.game) && mineDone && ST.code;
  if (!show) {
    box.classList.add("hidden");
    if (WV.id || WV.round !== null) { watchStop(); WV.round = null; WV.list = []; }
    return;
  }
  if (WV.round !== r.round) { watchStop(); WV.round = r.round; WV.list = []; watchLoad(r.round); }
  box.classList.remove("hidden");
  const others = WV.list.filter((x) => !mt || x.id !== mt.id).sort((x, y) => Number(x.id.split("-")[1]) - Number(y.id.split("-")[1]));
  const live = others.filter((x) => x.phase !== "done");
  let h = `<div class="wv-head"><h3>👀 친구들 경기 관람</h3><button class="btn ghost small" data-wact="refresh" type="button" ${WV.loading ? "disabled" : ""}>🔄 ${WV.loading ? "불러오는 중" : "목록 새로 보기"}</button>`
    + (WV.id ? `<button class="btn ghost small" data-wact="close" type="button">✕ 관람 그만</button>` : "") + `</div>`;
  if (!WV.id) h += `<p class="hint">${mt ? "내 경기가 끝났어요! " : ""}아직 진행 중인 경기를 골라 구경해요. 숨긴 카드·수식·타일은 보이지 않아요.</p>`;
  h += `<div class="wv-list">${others.map((x) => `<button class="wv-item${x.id === WV.id ? " on" : ""}${x.phase === "done" ? " done" : ""}" data-wid="${x.id}" type="button"><b>${wvName(x, "a")} vs ${wvName(x, "b")}</b><small>${x.phase === "done" ? "끝" : "진행 중"}</small></button>`).join("")}</div>`;
  if (!WV.loading && !others.length) h += `<p class="jg-note">다른 경기가 없어요.</p>`;
  else if (!WV.loading && !live.length && !WV.id) h += `<p class="jg-note">모든 경기가 끝났어요. 곧 라운드가 끝나요!</p>`;
  if (WV.id && WV.m) {
    h += `<div class="wv-view"><p class="wv-state">${watchState(r.game, WV.m)}</p>${watchHTML(r.game, WV.m)}</div>`;
  } else if (WV.id) h += `<p class="jg-note">경기를 불러오는 중…</p>`;
  box.innerHTML = h;
  // 관람 중에는 끝난 내 판을 접어서 화면을 넓게
  const pid = PLAY_ID[r.game];
  if (pid && WV.id) $(pid).classList.add("hidden");
}
// 화면을 끄거나 다른 앱으로 가면 관람을 멈춤(돌아와서 다시 고르면 됨)
document.addEventListener("visibilitychange", () => { if (document.hidden && WV.id) { watchStop(); try { renderStudent(); } catch (e) {} } });
$("watchBox").addEventListener("click", (e) => {
  const it = e.target.closest("[data-wid]"), a = e.target.closest("[data-wact]");
  if (it) { if (it.dataset.wid === WV.id) return; return watchOpen(it.dataset.wid); }
  if (!a) return;
  if (a.dataset.wact === "refresh" && WV.round !== null) watchLoad(WV.round);
  if (a.dataset.wact === "close") { watchStop(); renderStudent(); }
});

// ----- 대칭 퍼즐 (학생) -----
// 옮길 때마다 edges 칸에 "라운드:상태" 저장(새로고침해도 이어짐), 선대칭이 되면 바로 제출
const SY = { round: null, saveT: null, sent: null };
const syBoard = new SymBoard($("syBoard"), { onChange: (st, res) => symChange(st, res) });
const stSymAns = new SymBoard($("stSymAns"));
let stSymAnsKey = null;
const SYM_WHY = { overlap: "조각끼리 겹쳐 있어요.", apart: "조각이 모두 붙어 있어야 해요.", notsym: "아직 선대칭이 아니에요. 접었을 때 꼭 맞는 모양을 만들어 봐요!", out: "" };
function renderStudentSym(r, me, res) {
  const pz = symPz(r);
  if (!pz) return;
  const submitted = !!(me.sub && me.sub.round === r.round);
  const end = endAtOf(r), timeUp = end !== null && now() > end;
  const lock = submitted || timeUp || !!res || SY.sent === r.round;
  if (SY.round !== r.round) {
    SY.round = r.round; SY.sent = null;
    let st = null;
    if (submitted) st = decodeState(me.sub.edges, pz.p.length);
    else if (typeof me.edges === "string" && me.edges.startsWith(r.round + ":")) st = decodeState(me.edges.slice(String(r.round).length + 1), pz.p.length);
    syBoard.load(pz, st || initialState(pz), { locked: lock });
    $("syLevel").textContent = `🦋 대칭 퍼즐 · ${symLabel(r.level)}`;
  } else if (syBoard.locked !== lock) syBoard.setLocked(lock);
  $("syReset").disabled = lock;
  const msg = $("syMsg");
  msg.className = "game-msg";
  if (res) {
    const t = resultText(res);
    msg.textContent = `${t.big} ${res.points ? `+${res.points}점` : "0점"}`;
    msg.classList.add(t.ok ? "ok" : "bad");
    celebrate(res);
  } else if (submitted || SY.sent === r.round) { msg.textContent = "🦋 완성! 채점 중이에요…"; msg.classList.add("ok"); }
  else if (timeUp) { msg.textContent = "⏰ 시간 종료!"; msg.classList.add("bad"); }
}
function symChange(st, res) {
  const r = ST.room, me = ST.me;
  if (!r || r.game !== "sym" || r.status !== "playing" || !ST.pRef) return;
  if (me && me.sub && me.sub.round === r.round) return;
  const txt = encodeState(st), round = r.round;
  clearTimeout(SY.saveT);
  if (res && res.ok) {
    SY.sent = round;
    renderStudent();
    updateDoc(ST.pRef, { sub: { round, edges: txt, at: serverTimestamp() }, edges: `${round}:${txt}` })
      .catch((e) => { console.error(e); SY.sent = null; toast("제출하지 못했어요. 시간이 끝났을 수 있어요."); renderStudent(); });
    return;
  }
  const why = res && SYM_WHY[res.why];
  $("syMsg").className = "game-msg"; $("syMsg").textContent = why || "";
  SY.saveT = setTimeout(() => updateDoc(ST.pRef, { edges: `${round}:${txt}` }).catch(console.warn), 700);
}
$("syReset").addEventListener("click", () => {
  const r = ST.room;
  const pz = symPz(r);
  if (!r || r.game !== "sym" || !pz || syBoard.locked) return;
  syBoard.load(pz, initialState(pz));
  symChange(syBoard.state(), checkSym(pz, syBoard.state()));
});

// ----- 만국기 (학생) -----
// 선생님이 스타트하면 모두 같은 시간표로 함께 진행(시작 시각 기준):
// 준비 10초 → 세트마다 [국기 10개를 1.5초씩 3번 → 잠깐 빈 화면 → 보기 20개 중 5개 고르기(선생님이 정한 시간, 기본 1분) → 다음 세트 준비] → 마지막 세트 뒤 저절로 제출
// 문제는 학생마다 다름(같은 단계). 고를 때마다 저장하므로 새로고침해도 이어지고, 지나간 국기는 다시 볼 수 없음
const FG = { round: null, picks: [], locked: [], key: "", iv: null, saveT: null, sent: null, ph: null };
const fgEncode = () => FG.picks.map((a, i) => (a || []).join("-") + (FG.locked[i] ? "!" : "")).join("/");
function fgSave(r, submit) {
  if (!ST.pRef) return;
  const round = r.round, txt = fgEncode();
  clearTimeout(FG.saveT);
  if (submit) {
    if (FG.sent === round) return;
    FG.sent = round;
    updateDoc(ST.pRef, { sub: { round, edges: txt, at: serverTimestamp() }, edges: `${round}:${txt}` })
      .catch((e) => { console.error(e); FG.sent = null; toast("제출하지 못했어요. 시간이 끝났을 수 있어요."); });
    return;
  }
  FG.saveT = setTimeout(() => updateDoc(ST.pRef, { edges: `${round}:${txt}` }).catch(console.warn), 300);
}
function fgPhase(r) { const s = ms(r.startAt); return flagPhaseAt(flagCfgOf(r), s ? (now() - s) / 1000 : 0); }
function fgStopTick() { clearInterval(FG.iv); FG.iv = null; }
// 0.1초마다: 단계가 바뀌면 다시 그리기, 고르기 시간이 끝난 세트는 저장(마지막 세트면 제출), 남은 시간 표시
function fgTick() {
  const r = ST.room, me = ST.me;
  if (!r || !me || r.game !== "flags" || r.status !== "playing" || !flagSync(r) || FG.round !== r.round) return fgStopTick();
  const F = flagCfgOf(r), ph = fgPhase(r);
  const prev = FG.ph; FG.ph = ph;
  if (prev && prev.phase === "pick" && ph.phase !== "pick") fgSave(r, false);            // 고르기 시간 끝 → 지금까지 고른 것 저장
  const submitted = !!(me.sub && me.sub.round === r.round);
  if (!submitted && ((ph.phase === "rest" && ph.last) || ph.phase === "end")) fgSave(r, true);
  if (ph.phase === "show" || ph.phase === "lead") {                                        // 다음에 나올 국기 미리 불러오기
    const set = flagSets(r, ST.name)[ph.set];
    if (set && FG.pre !== r.round + ":" + ph.set) { FG.pre = r.round + ":" + ph.set; preloadFlags([...set.show, ...set.choices]); }
  }
  const el = $("fgTimer");
  const left = Math.max(0, ph.left || 0);
  el.classList.remove("free");
  el.textContent = ph.phase === "pick" ? fmtTime(left) : ph.phase === "lead" || ph.phase === "rest" ? `⏳ ${Math.ceil(left)}` : "👀";
  el.classList.toggle("warn", ph.phase === "pick" && left <= 10);
  const key = [r.round, ph.phase, ph.set, ph.pass, ph.idx, ph.phase === "lead" || ph.phase === "rest" ? Math.ceil(left) : ""].join(":");
  if (key !== FG.tickKey) { FG.tickKey = key; renderStudent(); }
}
function renderStudentFlags(r, me, res) {
  if (!r.flags) return;
  const n = r.flags.n;
  $("fgLevel").textContent = ""; $("fgLevel").style.display = "none";   // 학생 화면 위쪽은 세트 정보만
  if (!flagSync(r)) {   // 예전 방식 라운드(업데이트 전에 시작한 판): 결과만 보여 줌
    $("fgProg").textContent = `${n}세트`;
    $("fgStage").innerHTML = ""; $("fgTable").innerHTML = "";
    $("fgMsg").textContent = res ? `${resultText(res).big} ${res.points ? `+${res.points}점` : "0점"}` : "이 판은 예전 방식이에요. 다음 판부터 새 방식으로 진행돼요.";
    return;
  }
  if (FG.round !== r.round) {
    const pr = flagProg(me, r.round);
    FG.round = r.round; FG.picks = pr.picks.slice(0, n); FG.locked = pr.locked.slice(0, n); FG.key = ""; FG.tickKey = ""; FG.ph = null; FG.sent = null;
  }
  if (!FG.iv) FG.iv = setInterval(fgTick, 100);
  const ph = fgPhase(r), sets = flagSets(r, ST.name);
  const cur = Math.min(ph.set, n - 1), set = sets[cur];
  const submitted = !!(me.sub && me.sub.round === r.round);
  const closed = flagSetsClosed(r);
  $("fgProg").textContent = ph.phase === "lead" ? `곧 1세트 시작` : ph.phase === "end" || (ph.phase === "rest" && ph.last) ? `${n}세트 끝!` : `${cur + 1} / ${n}세트`;
  // 점수 표: 고르기가 끝난 세트(또는 [결정]한 세트)만 점수 표시
  const sc = [];
  for (let i = 0; i < n; i++) { if (i < closed || FG.locked[i]) sc.push(sets[i] ? scoreFlagPicks(sets[i], FG.picks[i] || []) : 0); else break; }
  $("fgTable").innerHTML = flagTableHTML(me, n, sc);
  const sel = FG.picks[cur] || [], locked = !!FG.locked[cur];
  const key = [r.round, ph.phase, cur, ph.pass, ph.idx, sel.join("-"), locked, ph.phase === "lead" || ph.phase === "rest" ? Math.ceil(ph.left) : ""].join(":");
  if (FG.key !== key) {
    FG.key = key;
    const st = $("fgStage");
    const reps = flagCfgOf(r).reps;
    if (ph.phase === "lead") {
      st.innerHTML = `<div class="fg-ready"><h3>곧 시작해요!</h3><p>국기가 하나씩 나와요. 잘 보고 외워요!</p><div class="fg-count">${Math.ceil(ph.left)}</div></div>`;
    } else if (ph.phase === "show" && set) {
      const c = set.show[ph.idx];
      st.innerHTML = `<div class="flag-one"><img src="${flagImg(c)}" alt=""><b>${ph.idx + 1} / ${set.show.length}</b>${reps > 1 ? `<i>${ph.pass + 1}번째 보기</i>` : ""}</div>`;
    } else if (ph.phase === "pass") {
      st.innerHTML = `<div class="flag-one blank"><span>🔁 한 번 더! (${ph.pass + 2}번째 보기)</span></div>`;
    } else if (ph.phase === "gap") {
      st.innerHTML = `<div class="flag-one blank"><span>⏳ 곧 보기 20개가 나와요</span></div>`;
    } else if (ph.phase === "pick" && set) {
      st.innerHTML = `<div class="flag-grid ${locked ? "locked" : ""}">${set.choices.map((c, k) => `<button class="fl-cell ${sel.includes(k) ? "on" : ""}" data-fgk="${k}" ${locked ? "disabled" : ""}><img src="${flagImg(c)}" alt=""></button>`).join("")}</div>
        <div class="fg-foot"><span>고른 국기 <b>${sel.length}</b> / ${FLAG_PICK}</span>${locked ? `<span class="fg-wait">✅ 결정했어요! 친구들을 기다려요</span>` : `<button class="btn sun" data-fg="ok" ${sel.length === FLAG_PICK ? "" : "disabled"}>✅ 결정</button>`}</div>`;
    } else if (ph.phase === "rest" || ph.phase === "end") {
      const got = set ? scoreFlagPicks(set, FG.picks[cur] || []) : 0;
      const last = ph.phase === "end" || ph.last;
      st.innerHTML = `<div class="fg-ready"><h3>${cur + 1}세트: ${got}점!</h3><p>${last ? "모든 세트가 끝났어요." : `곧 ${cur + 2}세트가 시작돼요.`}</p>${last ? "" : `<div class="fg-count">${Math.ceil(ph.left)}</div>`}</div>`;
    } else st.innerHTML = "";
  }
  const msg = $("fgMsg");
  msg.className = "game-msg";
  if (res) { const t = resultText(res); msg.textContent = `${t.big} ${res.points ? `+${res.points}점` : "0점"}`; msg.classList.add(t.ok ? "ok" : "bad"); celebrate(res); }
  else if (submitted || ph.phase === "end" || (ph.phase === "rest" && ph.last)) msg.textContent = "📮 채점 중이에요…";
  else if (ph.phase === "pick" && !locked) msg.textContent = `앞에서 본 국기 ${FLAG_PICK}개를 골라요. 다시 누르면 취소돼요.`;
  else msg.textContent = "";
}
$("fgStage").addEventListener("click", (e) => {
  const r = ST.room;
  if (!r || r.game !== "flags" || r.status !== "playing" || !flagSync(r)) return;
  const b = e.target.closest("[data-fg],[data-fgk]");
  if (!b) return;
  const ph = fgPhase(r), cur = ph.set;
  if (ph.phase !== "pick" || FG.locked[cur]) return;
  for (let i = 0; i <= cur; i++) if (!FG.picks[i]) FG.picks[i] = [];
  const sel = FG.picks[cur];
  if (b.dataset.fgk !== undefined) {
    const k = Number(b.dataset.fgk);
    if (sel.includes(k)) FG.picks[cur] = sel.filter((x) => x !== k);
    else if (sel.length >= FLAG_PICK) return toast(`${FLAG_PICK}개까지만 고를 수 있어요. 바꾸려면 고른 국기를 다시 눌러 취소해요.`);
    else FG.picks[cur] = [...sel, k];
    fgSave(r, false);
    renderStudent();
    return;
  }
  if (b.dataset.fg === "ok" && sel.length === FLAG_PICK) {
    FG.locked[cur] = true;
    fgSave(r, cur >= r.flags.n - 1);   // 마지막 세트를 결정하면 바로 제출
    renderStudent();
  }
});

// ----- 달라진 그림 찾기 (학생) -----
// 찾을 때마다 edges 칸에 "라운드:번호,…" 저장(새로고침해도 이어짐), 모두 찾으면 바로 제출
const PT = { round: null, sent: null, saveT: null, msgT: null };
const zoomLabel = (z) => (z >= 3 ? "↩ 원래 크기" : z >= 2 ? "🔍 더 크게" : "🔍 크게");
const ptGame = new SpotGame($("ptBoard"), {
  maxTaps: true, wrongWait: 600,
  onFind: (i, found, taps) => spotFindSave(found, taps),
  onWrong: (wait, found, taps) => { spotMsg($("ptMsg"), `✕ 거기는 똑같아요! 남은 기회 ${ptGame.tapsLeft}번`, "bad", 2000); spotFindSave(found, taps); },
  onZoom: (z) => ($("ptZoom").textContent = zoomLabel(z))
});
const stSpotAns = new SpotGame($("stSpotAns"));
let stSpotAnsKey = null;
function spotMsg(el, text, cls, wait) {
  clearTimeout(PT.msgT);
  el.className = "game-msg" + (cls ? " " + cls : ""); el.textContent = text;
  if (wait) PT.msgT = setTimeout(() => { if (el.textContent === text) { el.textContent = ""; el.className = "game-msg"; } }, wait);
}
function spotProg() { $("ptProg").textContent = `찾은 곳 ${ptGame.found.length}/${ptGame.total} · 🎯 남은 기회 ${ptGame.tapsLeft}`; }
// 지금 단계: 외우기(mem) → 빈 화면(gap, 2초) → 찾기(find)
// [다 외웠어요]를 누르면 그때부터 2초 뒤 찾기. 이미 눌러 본 곳이 있거나(새로고침) 제출했으면 바로 찾기
function spotPhase(r, me) {
  if ((me && me.sub && me.sub.round === r.round) || spotTaps(me, r.round) > 0) return "find";
  const t = now();
  const memEnd = PT.ready === r.round ? Math.min(PT.readyAt, spotMemEnd(r)) : spotMemEnd(r);
  if (t < memEnd) return "mem";
  return t < memEnd + SPOT_GAP * 1000 ? "gap" : "find";
}
function renderStudentSpot(r, me, res) {
  const key = spotKey(r);
  if (!key) return;
  const submitted = !!(me.sub && me.sub.round === r.round);
  const end = endAtOf(r), timeUp = end !== null && now() > end;
  const phase = res || timeUp ? "find" : spotPhase(r, me);
  const lock = submitted || timeUp || !!res || PT.sent === r.round || phase !== "find";
  if (PT.round !== r.round) {
    PT.round = r.round; PT.sent = null; PT.phase = null; PT.lastN = spotFound(me, r.round).length;
    ptGame.load(key, spotFound(me, r.round), { locked: lock, taps: spotTaps(me, r.round) });
    $("ptLevel").textContent = `🔍 ${spotTitle(key)}`;
  } else if (ptGame.locked !== lock) ptGame.setLocked(lock);
  if (PT.phase !== phase) { PT.phase = phase; ptGame.setZoom(1); ptGame.setView(phase === "mem" ? "orig" : "chg"); }
  $("ptBoard").classList.toggle("blank", phase === "gap");
  $("ptReady").classList.toggle("hidden", phase !== "mem");
  $("ptZoom").disabled = false;
  spotProg();
  const msg = $("ptMsg");
  if (phase === "mem") { $("ptProg").textContent = `바뀔 곳 ${ptGame.total}곳 · 🎯 기회 ${ptGame.total}번`; spotMsg(msg, "👀 원래 그림을 잘 외워요! 시간이 끝나면 사라지고 바뀐 그림이 나와요", ""); return; }
  if (phase === "gap") { spotMsg(msg, "⏳ 잠깐! 곧 바뀐 그림이 나와요", ""); return; }
  if (PT.shownFind !== r.round && !res && !submitted && !timeUp) { PT.shownFind = r.round; spotMsg(msg, `🔍 원래 그림이 사라졌어요! 바뀐 곳을 찾아 톡 눌러요 (기회 ${ptGame.total}번)`, "", 3000); }
  if (res) {
    const t = resultText(res);
    spotMsg(msg, `${t.big} ${res.points ? `+${res.points}점` : "0점"}`, t.ok ? "ok" : "bad");
    celebrate(res);
  } else if (submitted || PT.sent === r.round) spotMsg(msg, ptGame.found.length >= ptGame.total ? "🔍 모두 찾았어요! 채점 중이에요…" : `🎯 기회를 다 썼어요 (${ptGame.found.length}곳 찾음). 채점 중이에요…`, "ok");
  else if (timeUp) spotMsg(msg, "⏰ 시간 종료!", "bad");
}
function spotFindSave(found, taps) {
  const r = ST.room, me = ST.me;
  spotProg();
  if (!r || r.game !== "spot" || r.status !== "playing" || !ST.pRef) return;
  if (me && me.sub && me.sub.round === r.round) return;
  const txt = found.join(",") + ";t" + taps, round = r.round;
  clearTimeout(PT.saveT);
  if (found.length >= ptGame.total || taps >= ptGame.total) {
    PT.sent = round;
    ptGame.setLocked(true);
    renderStudent();
    updateDoc(ST.pRef, { sub: { round, edges: txt, at: serverTimestamp() }, edges: `${round}:${txt}` })
      .catch((e) => { console.error(e); PT.sent = null; toast("제출하지 못했어요. 시간이 끝났을 수 있어요."); renderStudent(); });
    return;
  }
  if (found.length && found[found.length - 1] !== undefined && PT.lastN !== found.length) { PT.lastN = found.length; spotMsg($("ptMsg"), `⭕ 찾았어요! 남은 곳 ${ptGame.total - found.length}곳 · 남은 기회 ${ptGame.tapsLeft}번`, "ok", 2000); }
  PT.saveT = setTimeout(() => updateDoc(ST.pRef, { edges: `${round}:${txt}` }).catch(console.warn), 300);
}
$("ptZoom").addEventListener("click", () => ptGame.setZoom(ptGame.zoom >= 3 ? 1 : ptGame.zoom + 1));
$("ptReady").addEventListener("click", () => { if (ST.room) { PT.ready = ST.room.round; PT.readyAt = now(); renderStudent(); } });

// ----- 큐브 세기 (학생) -----
// 진행 중 답은 edges 칸에 "라운드:답,답,…"로 저장(새로고침해도 이어짐), 다 풀면 sub로 제출
const CB = { round: null, ans: [], input: "" };
function cubeMyAnswers(me, round) {
  if (me && me.sub && me.sub.round === round && typeof me.sub.edges === "string") return me.sub.edges ? me.sub.edges.split(",") : [];
  if (me && typeof me.edges === "string" && me.edges.startsWith(round + ":")) { const t = me.edges.slice(String(round).length + 1); return t ? t.split(",") : []; }
  return [];
}
function cubeReviewHTML(r, mine) {
  const L = CUBES[(r.cube.lv || 1) - 1];
  return `<div class="cube-review">` + r.cube.qs.map((key, i) => {
    const right = cubeCount(key), my = mine[i], ok = my !== undefined && Number(my) === right;
    return `<div class="cr ${my === undefined ? "" : ok ? "ok" : "bad"}"><div class="cr-pic">${cubeSVG(key, L.w, L.h)}</div>
      <b>${i + 1}번 · 정답 ${right}개</b><small>${my === undefined ? "못 풀었어요" : `내 답 ${esc(my)}개 ${ok ? "⭕" : "❌"}`}</small></div>`;
  }).join("") + `</div>`;
}
function renderStudentCube(r, me, res) {
  const C = r.cube;
  if (!C) return;
  if (CB.round !== r.round) { CB.round = r.round; CB.ans = cubeMyAnswers(me, r.round); CB.input = ""; }
  const L = CUBES[C.lv - 1];
  const submitted = !!(me.sub && me.sub.round === r.round);
  if (submitted) CB.ans = cubeMyAnswers(me, r.round);
  const end = endAtOf(r), timeUp = end !== null && now() > end;
  const q = CB.ans.length, done = q >= C.qs.length;
  const lock = submitted || timeUp || !!res || done;
  $("cbLevel").textContent = `🧊 큐브 세기 · ${cubeLabel(C.lv)}`;
  $("cbProg").textContent = done ? `${C.qs.length}문제 끝!` : `${q + 1} / ${C.qs.length}번`;
  const key = done ? null : C.qs[q];
  const picKey = r.round + ":" + q + ":" + (res ? "r" : "");
  if ($("cbPic").dataset.k !== picKey) {
    $("cbPic").dataset.k = picKey;
    $("cubeArea").classList.toggle("review", !!res);
    $("cbPic").innerHTML = key && !res ? cubeSVG(key, L.w, L.h, { cls: "cube-svg big" }) : "";
  }
  $("cbAsk").classList.toggle("hidden", lock);
  $("cbPad").classList.toggle("hidden", lock);
  $("cbIn").textContent = CB.input || "?";
  $("cbPad").querySelectorAll("button").forEach((b) => (b.disabled = lock));
  const msg = $("cbMsg");
  msg.className = "game-msg";
  const rv = $("cbReview");
  if (res) {
    const t = resultText(res);
    msg.textContent = `${t.big} ${res.points ? `+${res.points}점` : "0점"}`;
    msg.classList.add(t.ok ? "ok" : "bad");
    rv.innerHTML = cubeReviewHTML(r, CB.ans); rv.classList.remove("hidden");
    celebrate(res);
  } else {
    rv.classList.add("hidden"); rv.innerHTML = "";
    if (submitted || done) msg.textContent = "📮 다 풀었어요! 채점 중이에요…";
    else if (timeUp) { msg.textContent = "⏰ 시간 종료! 푼 문제까지만 채점해요."; msg.classList.add("bad"); }
    else msg.textContent = "";
  }
}
async function cubeConfirm() {
  const r = ST.room, me = ST.me;
  if (!r || r.status !== "playing" || r.game !== "cube" || !r.cube) return;
  if (me && me.sub && me.sub.round === r.round) return;
  const end = endAtOf(r);
  if (end !== null && now() > end) return toast("시간이 끝났어요.");
  if (!CB.input) return toast("먼저 숫자를 눌러 개수를 넣어 주세요.");
  CB.ans = [...CB.ans, String(Number(CB.input))]; CB.input = "";
  const txt = CB.ans.join(",");
  const last = CB.ans.length >= r.cube.qs.length;
  renderStudent();
  try {
    if (last) await updateDoc(ST.pRef, { sub: { round: r.round, edges: txt, at: serverTimestamp() }, edges: `${r.round}:${txt}` });
    else await updateDoc(ST.pRef, { edges: `${r.round}:${txt}` });
  } catch (e) { console.error(e); toast(last ? "제출하지 못했어요. 시간이 끝났을 수 있어요." : "답을 저장하지 못했어요. 인터넷을 확인해 주세요."); }
}
$("cbPad").addEventListener("click", (e) => {
  const b = e.target.closest("[data-k]");
  if (!b || b.disabled) return;
  const k = b.dataset.k;
  if (k === "ok") return cubeConfirm();
  if (k === "del") CB.input = CB.input.slice(0, -1);
  else if (CB.input.length < 3) CB.input = (CB.input + k).replace(/^0+(?=\d)/, "");
  $("cbIn").textContent = CB.input || "?";
});

// ----- 비밀 코드 (학생) -----
// 푼 문제의 코드는 edges 칸에 "라운드:ADGK/BCEF"로 저장(새로고침해도 이어짐), 모두 풀면 sub로 제출
const CD = { key: null, sel: [], x: [], mode: "pick", wait: 0, timer: null };
function renderStudentCode(r, me, res) {
  const C = r.scode;
  if (!C) return;
  const P = codeProblems(r, ST.name), prog = codeProg(me, r.round), n = P.length;
  const idx = Math.min(codeSolved(r, prog, ST.name), n);
  const key = r.round + ":" + idx;
  if (CD.key !== key) { CD.key = key; CD.sel = []; CD.x = []; CD.mode = "pick"; CD.wait = 0; }
  const submitted = !!(me.sub && me.sub.round === r.round);
  const end = endAtOf(r), timeUp = end !== null && now() > end;
  const done = idx >= n, lock = submitted || timeUp || !!res || done;
  $("cdLevel").textContent = `🔐 비밀 코드 · ${(CODE_LEVELS[C.lv - 1] || CODE_LEVELS[0]).name}`;
  $("cdProg").textContent = done ? `${n}문제 모두 풀었어요!` : `${idx + 1} / ${n}번 문제`;
  const msg = $("cdMsg");
  msg.className = "game-msg";
  if (res) {
    const t = resultText(res);
    msg.textContent = `${t.big} ${res.points ? `+${res.points}점` : "0점"}`;
    msg.classList.add(t.ok ? "ok" : "bad");
    $("cdTools").classList.add("hidden");
    if ($("cdBoard").dataset.k !== "r" + r.round) { $("cdBoard").dataset.k = "r" + r.round; $("cdBoard").innerHTML = codeReviewHTML(r, prog, ST.name); }
    celebrate(res);
    return;
  }
  $("cdBoard").dataset.k = "";
  $("cdTools").classList.toggle("hidden", lock);
  if (done || submitted) { $("cdBoard").innerHTML = ""; msg.textContent = "🎉 모두 풀었어요! 채점 중이에요…"; msg.classList.add("ok"); return; }
  const pz = P[idx];
  $("cdBoard").innerHTML = codeBoardHTML(pz, { sel: CD.sel, x: CD.x, lock });
  const waiting = CD.wait > now();
  if (timeUp) { msg.textContent = "⏰ 시간 종료! 푼 문제까지만 점수를 받아요."; msg.classList.add("bad"); }
  else if (waiting) { msg.textContent = `❌ 비밀 코드가 아니에요! ${Math.ceil((CD.wait - now()) / 1000)}초 뒤에 다시 열 수 있어요.`; msg.classList.add("bad"); }
  else msg.textContent = CD.mode === "x" ? "✖ 표시: 아닌 것 같은 카드를 눌러 흐리게 해 두세요. 다시 누르면 지워져요." : `카드 ${pz ? pz.pick : 4}장을 골라 [🔓 열기]를 눌러요.`;
  $("cdMode").textContent = CD.mode === "x" ? "✖ 표시하는 중" : "👆 고르는 중";
  $("cdMode").classList.toggle("on", CD.mode === "x");
  $("cdOpen").disabled = lock || !pz || CD.sel.length !== pz.pick || waiting;
}
function cdRedraw() {
  const r = ST.room, me = ST.me;
  if (!r || !me || r.game !== "code" || r.status !== "playing") return;
  renderStudentCode(r, me, me.result && me.result.round === r.round ? me.result : null);
}
async function cdOpenCode() {
  const r = ST.room, me = ST.me;
  if (!r || !me || r.game !== "code" || r.status !== "playing" || !r.scode) return;
  if (me.sub && me.sub.round === r.round) return;
  const end = endAtOf(r);
  if (end !== null && now() > end) return toast("시간이 끝났어요.");
  if (CD.wait > now()) return;
  const P = codeProblems(r, ST.name), prog = codeProg(me, r.round), idx = codeSolved(r, prog, ST.name), pz = P[idx];
  if (!pz) return;
  if (CD.sel.length !== pz.pick) return toast(`카드 ${pz.pick}장을 골라 주세요.`);
  if (!codeCorrect(pz, CD.sel)) {
    // 처음 틀렸을 때 한 번만 "이번 판 참여" 기록을 남김 → 못 풀어도 참여 점수를 받음
    if (!(typeof me.edges === "string" && me.edges.startsWith(r.round + ":"))) {
      ST.me = { ...me, edges: `${r.round}:${prog.join("/")}` };
      updateDoc(ST.pRef, { edges: ST.me.edges }).catch(console.warn);
    }
    CD.wait = now() + CODE_WRONG_WAIT * 1000;
    clearInterval(CD.timer);
    CD.timer = setInterval(() => { cdRedraw(); if (CD.wait <= now()) clearInterval(CD.timer); }, 500);
    cdRedraw();
    return;
  }
  confetti();
  const list = [...prog.slice(0, idx), codeStr(CD.sel)], txt = list.join("/"), last = list.length >= P.length;
  ST.me = { ...me, edges: `${r.round}:${txt}` };   // 화면은 바로 다음 문제로
  cdRedraw();
  if (!last) toast(`🎉 정답! 비밀 코드는 ${codeStr(CD.sel.length ? CD.sel : pz.ans)} · 다음 문제!`);
  try {
    if (last) await updateDoc(ST.pRef, { sub: { round: r.round, edges: txt, at: serverTimestamp() }, edges: `${r.round}:${txt}` });
    else await updateDoc(ST.pRef, { edges: `${r.round}:${txt}` });
  } catch (e) { console.error(e); toast(last ? "제출하지 못했어요. 시간이 끝났을 수 있어요." : "답을 저장하지 못했어요. 인터넷을 확인해 주세요."); }
}
$("cdBoard").addEventListener("click", (e) => {
  const b = e.target.closest("[data-cd]");
  const r = ST.room;
  if (!b || !r || r.status !== "playing" || r.game !== "code" || b.closest(".locked")) return;
  const i = Number(b.dataset.cd), pz = codeProblems(r, ST.name)[Math.min(codeSolved(r, codeProg(ST.me, r.round), ST.name), r.scode.n - 1)];
  if (CD.mode === "x") {
    CD.x = CD.x.includes(i) ? CD.x.filter((v) => v !== i) : [...CD.x, i];
    CD.sel = CD.sel.filter((v) => v !== i);
  } else if (CD.sel.includes(i)) CD.sel = CD.sel.filter((v) => v !== i);
  else {
    if (pz && CD.sel.length >= pz.pick) return toast(`${pz.pick}장까지만 고를 수 있어요. 고른 카드를 다시 누르면 빠져요.`);
    CD.sel = [...CD.sel, i]; CD.x = CD.x.filter((v) => v !== i);
  }
  cdRedraw();
});
$("cdMode").addEventListener("click", () => { CD.mode = CD.mode === "x" ? "pick" : "x"; cdRedraw(); });
$("cdClear").addEventListener("click", () => { CD.sel = []; CD.x = []; cdRedraw(); });
$("cdOpen").addEventListener("click", cdOpenCode);

// ----- 나의 천사 (캐릭터 + 날개 성장) -----
let myAngelKey = null;
function renderMyAngel() {
  const me = ST.me;
  if (!me) return;
  const ws = wingScore(me), info = wingInfo(ws);
  $("stAngelTitle").textContent = `😇 ${me.name || ST.name}의 천사`;
  const key = JSON.stringify(avOf(me)) + ":" + info.lv;
  if (key !== myAngelKey) {
    myAngelKey = key;
    $("stAv").innerHTML = avHTML(me);
    $("stHeadAv").innerHTML = avHTML(me);
  }
  $("stWingName").textContent = `🪽 ${info.name} (Lv.${info.lv + 1})`;
  const cur = WING_LEVELS[info.lv].min, nxt = WING_LEVELS[info.lv + 1];
  $("stWingBar").style.width = nxt ? Math.min(100, (ws - cur) / (nxt.min - cur) * 100) + "%" : "100%";
  $("stWingNext").textContent = `총 점수 ${ws}점 · ` + (nxt ? `${info.nextName}까지 ${info.next}점` : "가장 멋진 전설의 날개예요! ✨");
  if (ST.wingLv !== undefined && info.lv > ST.wingLv) { confetti(); toast(`🪽 새 날개를 얻었어요! 이제 「${info.name}」`); }
  ST.wingLv = info.lv;
}
const AV = { draft: null, tab: "face", forced: false, asked: false };
function openAvatar(forced) {
  AV.draft = cleanAvatar(ST.me && ST.me.av ? ST.me.av : randomAvatar());
  AV.forced = forced;
  $("avClose").textContent = forced ? "나중에 할게요" : "닫기";
  $("avModal").classList.remove("hidden");
  renderAvatarModal();
}
function renderAvatarModal() {
  const score = wingScore(ST.me), info = wingInfo(score);
  $("avPreview").innerHTML = avatarSVG(AV.draft, score);
  $("avWingNote").textContent = `지금 날개: ${info.name} · 게임에서 점수를 모으면 날개가 자라요!`;
  $("avTabs").innerHTML = PART_ORDER.map((k) => `<button class="av-tab ${k === AV.tab ? "active" : ""}" data-avtab="${k}">${PARTS[k].name}</button>`).join("");
  let h = "";
  for (const i of shownOptions(AV.tab)) {
    const a = { ...AV.draft, [AV.tab]: i };
    h += `<button class="av-opt ${AV.draft[AV.tab] === i ? "active" : ""}" data-avopt="${i}"><span class="av-mini">${avatarSVG(a, score, { view: AV.tab === "body" ? "0 0 120 150" : "14 2 92 96" })}</span>${esc(OPTION_LABELS[AV.tab][i])}</button>`;
  }
  $("avOpts").innerHTML = h;
}
$("avTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-avtab]"); if (b) { AV.tab = b.dataset.avtab; renderAvatarModal(); } });
$("avOpts").addEventListener("click", (e) => { const b = e.target.closest("[data-avopt]"); if (b) { AV.draft[AV.tab] = Number(b.dataset.avopt); renderAvatarModal(); } });
$("avRandom").addEventListener("click", () => { AV.draft = randomAvatar(); renderAvatarModal(); });
$("avClose").addEventListener("click", () => $("avModal").classList.add("hidden"));
$("avEditBtn").addEventListener("click", () => openAvatar(false));
$("avSave").addEventListener("click", async () => {
  if (!ST.pRef) return;
  $("avSave").disabled = true;
  try {
    await updateDoc(ST.pRef, { av: cleanAvatar(AV.draft) });
    $("avModal").classList.add("hidden");
    toast("나만의 천사가 완성됐어요! 😇");
  } catch (e) {
    console.error(e);
    toast(e && e.code === "permission-denied" ? "캐릭터 저장이 보안 규칙에 막혔어요. 선생님께 알려 주세요." : "저장하지 못했어요. 다시 눌러 주세요.");
  } finally { $("avSave").disabled = false; }
});

function renderStudentRank() {
  if (!ST.me) return;
  const list = ranked(ST.players.map((p) => ({ ...p })));
  const mine = list.find((p) => p.id === ST.name);
  $("stRankTxt").textContent = mine ? `${mine.rank}등 / ${list.length}명` : "-";
  const medal = (n) => (n === 1 ? "🥇" : n === 2 ? "🥈" : n === 3 ? "🥉" : n);
  const row = (p) => `<li class="${p.id === ST.name ? "me" : ""}"><span class="no">${medal(p.rank)}</span><span class="rk-av">${avHTML(p)}</span><span class="nm">${esc(p.name)}<small>🪽 ${wingInfo(wingScore(p)).name}</small></span><span class="sc">${p.score || 0}점<small>총 ${wingScore(p)}</small></span></li>`;
  $("stRankList").innerHTML = list.slice(0, 10).map(row).join("") + (mine && mine.rank > 10 ? row(mine) : "");
  const r0 = ST.room, tc = r0 && GAMES[r0.game] && GAMES[r0.game].team ? r0.teamCount || 0 : 0;
  const hasTeams = tc > 0 && ST.players.some((p) => teamOf(p, tc));
  $("stTeamCard").hidden = !hasTeams;
  if (hasTeams) {
    const myT = teamOf(ST.me, tc);
    $("stTeamList").innerHTML = teamRanking(ST.players, tc).map((x) =>
      `<li class="${x.t === myT ? "me" : ""}"><span class="no">${x.rank}</span><span class="nm">${teamLabel(x.t)} <small>${x.n}명</small></span><span class="sc">${x.avg}점</span></li>`).join("");
  }
}

let stWasUp = false;
function studentTick() {
  const r = ST.room;
  if (!r || r.status !== "playing") return;
  if (isPair(r.game)) {
    const P = PAIR[r.game], E = P.E, m = ST.match, mt = ST.me && ST.me.mt;
    if (!m || !mt || m.phase === "done" || mt.round !== r.round) { $(P.timer).textContent = ""; return; }
    const left = pairLeft(m, mt.id), el = $(P.timer);
    el.textContent = fmtTime(left);
    el.classList.toggle("warn", left <= 8 && left > 0);
    // 시간이 지나면 대신 하기: 내 몫은 바로, 상대 기기가 멈춰 있으면 6초 뒤 내가 대신. 실패하면 3초마다 다시
    const mine = E.actorsOf(m).includes(mt.side);
    if (left <= (mine ? 0 : -6) && Date.now() - (ST.autoTry || 0) > 3000) {
      ST.autoTry = Date.now();
      const exp = m.step || 0;
      const msg = r.game === "janggi" ? (JG.needArrange(m).includes(mt.side) ? "⏰ 시간이 지나서 카드 순서를 아무렇게나 정했어요." : "⏰ 시간이 지나서 아무 곳에나 두었어요.")
        : r.game === "equation" ? (m.phase === "write" ? "⏰ 시간이 지나서 수식을 아무거나 정했어요." : "⏰ 시간이 지나서 이번 차례 추측을 못 냈어요.")
        : r.game === "davinci" ? "⏰ 시간이 지나서 아무렇게나 골랐어요."
        : r.game === "tiles" ? "⏰ 시간이 지나서 내려놓던 타일은 돌아가고, 타일 1개를 가져왔어요."
        : m.phase === "proof" ? "⏰ 증명 시간이 끝났어요." : "⏰ 시간이 지나서 아무 곳에나 놓았어요.";
      wgAct(ST.matchRef, (x) => ((x.step || 0) === exp ? E.randomAction(x, mine ? mt.side : undefined) : null))
        .then((res) => { if (res.ok && mine) toast(msg); else if (res.err) toast(wgFailMsg(res)); });
    }
    return;
  }
  if (isWG(r.game)) {
    const m = ST.match, mt = ST.me && ST.me.mt;
    if (!m || !mt || mt.bye || m.phase === "done" || mt.round !== r.round) { $("wgTimer").textContent = ""; return; }
    const left = turnLeft(m, mt.id);
    const el = $("wgTimer");
    el.textContent = fmtTime(left);
    el.classList.toggle("warn", left <= 8 && left > 0);
    // 시간이 지나면 자동으로 두기 (상대 기기가 멈춰 있으면 4초 뒤 내가 대신). 실패하면 3초마다 다시
    const myTurn = m.turn === mt.side;
    if (left <= (myTurn ? 0 : -4) && Date.now() - (ST.autoTry || 0) > 3000) {
      ST.autoTry = Date.now();
      const exp = m.moveNo;
      wgAct(ST.matchRef, (x) => (x.moveNo === exp && x.phase !== "done" ? WG.randomAction(x) : null))
        .then((res) => { if (res.ok && myTurn) toast("⏰ 시간이 지나서 아무 곳에나 두었어요."); else if (res.err) toast(wgFailMsg(res)); });
    }
    return;
  }
  // 달라진 그림 찾기: 외우는 동안은 남은 외우기 시간, 외우기가 끝나면 찾기 화면으로
  let spotMem = false;
  if (r.game === "spot") {
    const ph = spotPhase(r, ST.me);
    if (ph !== PT.phase && PT.round === r.round) renderStudent();
    if (ph === "mem") {
      spotMem = true;
      const ml = spotMemEnd(r) === Infinity ? (r.spot && r.spot.mem) || 0 : (spotMemEnd(r) - now()) / 1000;
      $("ptTimer").textContent = "👀 " + fmtTime(ml); $("ptTimer").classList.remove("free"); $("ptTimer").classList.toggle("warn", ml <= 5);
    } else if (ph === "gap") {
      spotMem = true;
      $("ptTimer").textContent = "⏳"; $("ptTimer").classList.remove("free", "warn");
    }
  }
  const end = endAtOf(r);
  if (end === null) {   // 제한 시간 없음: 지난 시간만 보여 줌
    for (const el of [$("stTimer"), $("cbTimer"), $("syTimer"), $("ptTimer"), $("fgTimer"), $("cdTimer")]) {
      if (spotMem && el.id === "ptTimer") continue;
      if (el.id === "fgTimer" && flagSync(r)) continue;   // 만국기는 fgTick이 표시
      const el2 = r.game === "spot" && el.id === "ptTimer" && spotMemEnd(r) !== Infinity ? Math.max(0, (now() - spotMemEnd(r)) / 1000 - SPOT_GAP) : elapsedOf(r);
      el.textContent = "⏱ " + fmtTime(el2); el.classList.remove("warn"); el.classList.add("free");
    }
    return;
  }
  const left = (end - now()) / 1000;
  for (const el of [$("stTimer"), $("cbTimer"), $("syTimer"), $("ptTimer"), $("fgTimer"), $("cdTimer")]) {
    if (spotMem && el.id === "ptTimer") continue;
    if (el.id === "fgTimer" && flagSync(r)) continue;   // 만국기는 fgTick이 표시
    el.classList.remove("free");
    el.textContent = fmtTime(left);
    el.classList.toggle("warn", left <= 10 && left > 0);
  }
  const up = left <= 0;
  if (up !== stWasUp) { stWasUp = up; renderStudent(); }
}

function setTool(m) {
  stBoard.setMode(m);
  $("toolDraw").classList.toggle("active", m === "draw");
  $("toolErase").classList.toggle("active", m === "erase");
}
$("toolDraw").addEventListener("click", () => setTool("draw"));
$("toolErase").addEventListener("click", () => setTool("erase"));
$("toolClear").addEventListener("click", async () => {
  if (!stBoard.edges.size) return;
  if (await confirmBox("그린 울타리를 모두 지울까요?", "모두 지우기")) stBoard.clear();
});
function scheduleSave() {
  clearTimeout(ST.saveTimer);
  ST.saveTimer = setTimeout(() => {
    const r = ST.room;
    if (!r || r.status !== "playing" || r.game !== "fence" || !ST.pRef) return;
    if (ST.me && ST.me.sub && ST.me.sub.round === r.round) return;
    updateDoc(ST.pRef, { edges: `${r.round}:${encodeEdges(stBoard.edges, stBoard.w, stBoard.h)}` }).catch(console.warn);
  }, 700);
}
$("toolSubmit").addEventListener("click", async () => {
  const r = ST.room;
  if (!r || r.status !== "playing") return;
  if (!stBoard.edges.size) return toast("먼저 울타리를 그려 주세요.");
  if (!(await confirmBox("정말 제출할까요?\n제출은 딱 한 번만 할 수 있어요!", "제출하기"))) return;
  if (ST.room.round !== r.round || ST.room.status !== "playing") return toast("이미 라운드가 끝났어요.");
  clearTimeout(ST.saveTimer);
  const bits = encodeEdges(stBoard.edges, stBoard.w, stBoard.h);
  $("toolSubmit").disabled = true;
  try {
    await updateDoc(ST.pRef, { sub: { round: r.round, edges: bits, at: serverTimestamp() }, edges: `${r.round}:${bits}` });
  } catch (e) {
    console.error(e);
    toast("제출하지 못했어요. 시간이 끝났거나 이미 제출했어요.");
    renderStudent();
  }
});

// =====================================================================
// 울타리치기 혼자 연습하기 (점수 없음)
// =====================================================================
// 혼자 연습: 연습 1·2와 1·2단계만, 연습 전용 문제(게임 문제와 겹치지 않음, practice.js)
// 연습 전용 문제를 게임 문제 수의 2배만큼 못 만든 작은 단계(연습 1·2)는 게임 문제도 함께 씀
const PRAC_N = 4;
function pracPool(kind, i) {
  const game = { fence: PUZZLES, sym: SYM.levels, cube: CUBES }[kind][i].puzzles, extra = PRACTICE[kind][i].puzzles;
  return extra.length >= 2 * game.length ? extra : [...game, ...extra];
}
const PR_LEVELS = [0, 1, 2, 3];
const PR_INTRO = [
  "숫자는 그 칸을 둘러싼 울타리 개수야. 3이 있는 칸부터 울타리 3개를 쳐 볼까?",
  "이번엔 숫자가 몇 개 빠졌어. 0 둘레에는 울타리를 치면 안 된다는 것도 기억해!",
  "4×4에 도전! 끊기지 않는 하나의 울타리로 닫아야 해.",
  "숫자가 더 적어졌어! 0과 3 둘레부터 차근차근 생각해 봐."
];
const PR_MSG = {
  empty: "먼저 점과 점 사이를 톡 눌러 울타리를 그려 봐!",
  branch: "한 점에서 울타리가 세 갈래로 갈라졌어. 울타리는 한 줄로만 이어져야 해!",
  open: "울타리가 끊긴 곳이 있어. 끝과 끝이 꼭 만나도록 닫아 줘!",
  clue: "깜빡이는 숫자를 봐! 그 칸을 둘러싼 울타리 개수가 숫자와 달라.",
  multi: "울타리가 여러 개로 나뉘었어. 하나로 이어진 울타리여야 해!",
  ok: "정답! 울타리가 빈틈없이 닫혔어. 뿅! 🎉"
};
const PR = { lv: 0, idx: -1 };
const prBoard = new Board($("prBoard"), { interactive: true, onChange: () => prSay(PR_INTRO[PR_LEVELS.indexOf(PR.lv)]) });
let prLastMsg = "";
function prSay(msg) { if (msg === prLastMsg) return; prLastMsg = msg; $("prMsg").textContent = msg; }
function prSetTool(m) {
  prBoard.setMode(m);
  $("prDraw").classList.toggle("active", m === "draw");
  $("prErase").classList.toggle("active", m === "erase");
}
function prLoad(lv) {
  if (!pracStart("fence")) return;
  PR.lv = lv;
  const L = PUZZLES[lv], pool = pracPool("fence", lv);
  let i;
  do { i = Math.floor(Math.random() * pool.length); } while (pool.length > 1 && i === PR.idx);
  PR.idx = i;
  prBoard.load(L.w, L.h, pool[i].c);
  prBoard.setLocked(false);
  $("prMascot").src = "img/porong-oh.jpg";
  prSetTool("draw");
  prSay(PR_INTRO[PR_LEVELS.indexOf(lv)]);
  $("prLevels").innerHTML = PR_LEVELS.map((x) => {
    const I = levelInfo(x + 1);
    return `<button class="pr-lv ${x === lv ? "active" : ""}" data-prlv="${x}">${I.tut ? "🐣 " : ""}${I.name} · ${I.size}</button>`;
  }).join("");
}
function openPractice() { $("practice").classList.remove("hidden"); prLoad(PR.lv); }
function closePractice() { $("practice").classList.add("hidden"); closeWgPractice(); closeJgPractice(); closeClPractice(); closeEqPractice(); closeNcPractice(); closeTdPractice(); const cp = document.getElementById("cubePractice"); if (cp) cp.classList.add("hidden"); const sp = document.getElementById("symPractice"); if (sp) sp.classList.add("hidden"); $("codePractice").classList.add("hidden"); }
$("practiceBtn").addEventListener("click", openPractice);
$("prClose").addEventListener("click", closePractice);
$("prLevels").addEventListener("click", (e) => { const b = e.target.closest("[data-prlv]"); if (b) prLoad(Number(b.dataset.prlv)); });
$("prDraw").addEventListener("click", () => prSetTool("draw"));
$("prErase").addEventListener("click", () => prSetTool("erase"));
$("prClear").addEventListener("click", () => { prBoard.clear(); prSay(PR_INTRO[PR_LEVELS.indexOf(PR.lv)]); });
$("prNext").addEventListener("click", () => prLoad(PR.lv));
// 힌트: 틀린 울타리가 있으면 하나 치우고, 없으면 맞는 울타리를 하나 쳐 줌
$("prHint").addEventListener("click", () => {
  if (prBoard.locked) return;
  const ans = decodeAnswer(pracPool("fence", PR.lv)[PR.idx].a);
  const wrong = [...prBoard.edges].find((e) => !ans.has(e));
  prLastMsg = "";
  if (wrong !== undefined) { prBoard.edges.delete(wrong); prSay("틀린 울타리 하나를 치웠어! 다시 생각해 봐."); }
  else {
    const miss = [...ans].filter((e) => !prBoard.edges.has(e));
    if (!miss.length) return prSay("이미 다 맞았어! [정답 확인]을 눌러 봐.");
    prBoard.edges.add(miss[Math.floor(Math.random() * miss.length)]);
    prSay("울타리 하나를 대신 쳐 줬어. 나머지는 직접 해 봐!");
  }
  prBoard.bad = []; prBoard.fill = false; prBoard.draw();
});

// =====================================================================
// 벽바둑 AI와 연습 (점수 없음, 내 기기에서만)
// =====================================================================
const WP_LEVELS = [["easy", "🐣 쉬움"], ["normal", "🙂 보통"], ["hard", "🔥 어려움"]];
const WP = { m: null, level: "easy", me: "a", n: 2, v: 1, busy: false, timer: null };
const wpBoard = new WG.WallBoard($("wpBoard"), {
  onPlace: (c) => wpHuman((x) => WG.applyPlace(x, WP.me, c)),
  onMove: (f, t, w) => wpHuman((x) => WG.applyMove(x, WP.me, f, t, w)),
  onHint: (msg) => toast(msg)
});
wpBoard.onStep = () => wpStatus();
function wpNew() {
  if (!pracStart("wallgo")) return;
  clearTimeout(WP.timer); WP.busy = false;
  WP.m = WP.v === 2 ? WG.newMatch2(WP.n) : WG.newMatch(WP.n);
  WP.me = WP.m.sides[Math.floor(Math.random() * WP.n)];
  $("wpLevels").innerHTML = [1, 2].filter((v) => gameOn(ST.room, v === 2 ? "wallgo2" : "wallgo")).map((v) => `<button class="pr-lv ${v === WP.v ? "active" : ""}" data-wpv="${v}">벽바둑 ${v}</button>`).join("") + `<span class="pr-gap"></span>` + [2, 3, 4].map((k) => `<button class="pr-lv ${k === WP.n ? "active" : ""}" data-wpn="${k}">${k}명</button>`).join("")
    + `<span class="pr-gap"></span>` + WP_LEVELS.map(([k, n]) => `<button class="pr-lv ${k === WP.level ? "active" : ""}" data-wplv="${k}">AI ${n}</button>`).join("");
  $("wpFace").src = "img/porong-wave.jpg";
  wpRender(); wpBot();
}
function wpHuman(fn) {
  if (!WP.m || WP.busy || WP.m.turn !== WP.me || WP.m.phase === "done") return;
  const d = fn(WP.m);
  if (!d) return toast("거기는 둘 수 없어요.");
  WP.m = { ...WP.m, ...d }; wpRender(); wpBot();
}
function wpBot() {
  const m = WP.m;
  if (!m || m.phase === "done" || m.turn === WP.me) return;
  WP.busy = true; wpRender();
  WP.timer = setTimeout(() => {
    const d = WG.botAction(WP.m, WP.level);
    if (d) WP.m = { ...WP.m, ...d };
    WP.busy = false; wpRender(); wpBot();
  }, 650);
}
function wpRender() {
  const m = WP.m;
  wpBoard.render(m, WP.me, { active: m.phase !== "done" && m.turn === WP.me && !WP.busy, showRegions: m.phase === "done" });
  wpStatus();
}
function wpStatus() {
  const m = WP.m, el = $("wpMsg");
  if (!m) return;
  const color = WG.SIDE_NAMES[WP.me];
  if (m.phase === "done") {
    const o = WG.outcomeOf(m, WP.me), win = o === "win", draw = o === "draw";
    const others = m.sides.filter((sd) => sd !== WP.me).map((sd) => `${WG.SIDE_NAMES[sd]} ${m.scores[sd]}칸`).join(", ");
    const head = WP.n === 2 ? (win ? "🏆 이겼어!" : draw ? "🤝 비겼어!" : "😢 AI가 이겼어.") : `${win ? "🏆" : draw ? "🥈" : "😢"} ${WP.n}명 중 ${m.ranks[WP.me]}등!`;
    el.textContent = `${head} 내 땅 ${m.scores[WP.me]}칸 (AI: ${others}). [새 판 시작]으로 다시 해 봐!`;
    $("wpFace").src = `img/porong-${win ? "trophy" : draw ? "cheer" : "cheerup"}.jpg`;
    if (win) confetti();
    return;
  }
  if (WP.busy || m.turn !== WP.me) { el.textContent = m.last && Array.isArray(m.last.skip) && m.last.skip.includes(WP.me) ? "네 말이 모두 움직일 곳이 없어서 차례가 넘어갔어. AI가 두는 중이야…" : "AI가 생각하는 중이야… 🤔"; return; }
  if (m.phase === "place") el.textContent = `나는 ${color}! ${m.v === 2 ? WG.KIND_NAMES[WG.nextPlaceKind(m, m.turn)] + " " : ""}말을 놓을 빈칸을 눌러 봐. (순서: ${WG.placeOrder(m).map((sd) => WG.SIDE_NAMES[sd]).join("→")})`;
  else el.textContent = wpBoard.dest !== null ? "③ 벽을 세울 쪽을 눌러 (주황 점선, 또는 그 방향 칸)"
    : wpBoard.sel !== null ? "② 갈 칸을 눌러 (초록 칸, 제자리는 안 돼요)" : `내 차례(${color})! ① 움직일 내 말을 눌러 봐`;
}
function closeWgPractice() { clearTimeout(WP.timer); WP.busy = false; $("wgPractice").classList.add("hidden"); }
$("wgPracBtn").addEventListener("click", () => { $("wgPractice").classList.remove("hidden"); wpNew(); });

// =====================================================================
// 카드 장기 AI와 연습 (점수 없음, 내 기기에서만)
// =====================================================================
const JP = { m: null, level: "easy", me: "b", busy: false, timer: null, S: { pick: "", sel: -1 } };
function jpNew() {
  if (!pracStart("janggi")) return;
  clearTimeout(JP.timer); JP.busy = false;
  JP.me = Math.random() < 0.5 ? "a" : "b";
  JP.m = JG.newMatch({});
  JP.m = { ...JP.m, ...JG.botAction(JP.m, JG.other(JP.me), JP.level) };   // AI는 바로 순서를 정함
  JP.S = { pick: "", sel: -1 };
  $("jpLevels").innerHTML = WP_LEVELS.map(([k, n]) => `<button class="pr-lv ${k === JP.level ? "active" : ""}" data-jplv="${k}">AI ${n}</button>`).join("");
  $("jpFace").src = "img/porong-wave.jpg";
  jpRender(); jpBot();
}
function jpAct(fn) {
  if (!JP.m || JP.busy) return;
  const d = fn(JP.m);
  if (!d) return toast("그렇게는 할 수 없어요.");
  JP.m = { ...JP.m, ...d }; jpRender(); jpBot();
}
function jpBot() {
  const m = JP.m, bot = JG.other(JP.me);
  if (!m || m.phase === "done" || !JG.actorsOf(m).includes(bot)) return;
  JP.busy = true; jpRender();
  JP.timer = setTimeout(() => {
    const d = JG.botAction(JP.m, bot, JP.level);
    if (d) JP.m = { ...JP.m, ...d };
    JP.busy = false; jpRender(); jpBot();
  }, 700);
}
function jpRender() {
  const m = JP.m, me = JP.me, el = $("jpMsg");
  jgDraw({ board: "jpBoard", opp: "jpOpp", mine: "jpMine" }, m, me, JP.S, !JP.busy && m.phase !== "done");
  if (m.phase === "done") {
    const o = JG.outcomeOf(m, me), why = JG.WHY_TEXT[m.why] || "";
    el.textContent = `${o === "win" ? "🏆 이겼어!" : o === "draw" ? "🤝 비겼어!" : "😢 AI가 이겼어."} ${why}. [새 판 시작]으로 다시 해 봐!`;
    $("jpFace").src = `img/porong-${o === "win" ? "trophy" : o === "draw" ? "cheer" : "cheerup"}.jpg`;
    if (o === "win") confetti();
    return;
  }
  el.textContent = (JP.busy ? "AI가 생각하는 중… " : "") + `(나는 ${JG.SIDE_NAMES[me]}${m.first === me ? " · 선공" : " · 후공"}) ` + jgStatusText(m, me, JP.S, "AI");
  // 움직일 말이 없으면 저절로 넘김
  if (!JP.busy && JG.canPlay(m) && m.turn === me && !JG.legalMoves(m, me).length) {
    toast(`${JG.CARDS[JG.curCard(m, me)].name} 카드로 움직일 수 있는 말이 없어서 차례를 넘겨요.`);
    jpAct((x) => JG.applyPass(x, me));
  }
}
$("jgPractice").addEventListener("click", (e) => {
  const lv = e.target.closest("[data-jplv]");
  if (lv) { JP.level = lv.dataset.jplv; return jpNew(); }
  if (JP.busy) return;
  jgTap(e, JP.m, JP.me, JP.S, jpAct, jpRender);
});
function closeJgPractice() { clearTimeout(JP.timer); JP.busy = false; $("jgPractice").classList.add("hidden"); }
$("jpNew").addEventListener("click", jpNew);
$("jpClose").addEventListener("click", closeJgPractice);
$("jgPracBtn").addEventListener("click", () => { $("jgPractice").classList.remove("hidden"); jpNew(); });

// =====================================================================
// 컬러 링크 AI와 연습 (점수 없음, 내 기기에서만)
// =====================================================================
const CLP = { m: null, level: "easy", size: 7, me: "b", busy: false, timer: null, S: clNewS() };
function cpNew() {
  if (!pracStart("colorlink")) return;
  clearTimeout(CLP.timer); CLP.busy = false;
  CLP.me = Math.random() < 0.5 ? "a" : "b";
  CLP.m = CL.newMatch({ size: CLP.size });
  CLP.S = clNewS();
  $("clpLevels").innerHTML = WP_LEVELS.map(([k, n]) => `<button class="pr-lv ${k === CLP.level ? "active" : ""}" data-cplv="${k}">AI ${n}</button>`).join("")
    + [7, 9].map((z) => `<button class="pr-lv ${z === CLP.size ? "active" : ""}" data-cpsz="${z}">${z}×${z}${z === 9 ? " 고정 말" : ""}</button>`).join("");
  $("clpFace").src = "img/porong-wave.jpg";
  cpRender(); cpBot();
}
function cpAct(fn) {
  if (!CLP.m || CLP.busy) return;
  const d = fn(CLP.m);
  if (!d) return toast("그렇게는 할 수 없어요.");
  CLP.m = { ...CLP.m, ...d }; CLP.S.pend = []; CLP.S.pick = "";
  if (CLP.m.phase !== "proof") { CLP.S.paths = {}; CLP.S.cur = ""; CLP.S.err = ""; }
  cpRender(); cpBot();
}
function cpBot() {
  const m = CLP.m, bot = CL.other(CLP.me);
  if (!m || m.phase === "done" || !CL.actorsOf(m).includes(bot)) return;
  CLP.busy = true; cpRender();
  CLP.timer = setTimeout(() => {
    const d = CL.botAction(CLP.m, bot, CLP.level);
    if (d) CLP.m = { ...CLP.m, ...d };
    CLP.S.paths = {}; CLP.S.cur = "";
    CLP.busy = false; cpRender(); cpBot();
  }, 700);
}
function cpRender() {
  const m = CLP.m, me = CLP.me, el = $("clpMsg");
  clDraw({ board: "clpBoard", side: "clpSide" }, m, me, CLP.S, !CLP.busy && m.phase !== "done");
  if (m.phase === "done") {
    const o = CL.outcomeOf(m, me), why = CL.WHY_TEXT[m.why] || "";
    el.textContent = `${o === "win" ? "🏆 이겼어!" : o === "draw" ? "🤝 비겼어!" : "😢 AI가 이겼어."} ${why}. ${m.why === "proof" ? "그려진 길이 증명이야. " : ""}[새 판 시작]으로 다시 해 봐!`;
    $("clpFace").src = `img/porong-${o === "win" ? "trophy" : o === "draw" ? "cheer" : "cheerup"}.jpg`;
    if (o === "win") confetti();
    return;
  }
  el.textContent = (CLP.busy ? (m.phase === "proof" ? "AI가 증명하는 중… " : "AI가 생각하는 중… ") : "") + `(나는 ${m.first === me ? "선공" : "후공"}) ` + clStatusText(m, me, CLP.S, "AI");
}
$("clPractice").addEventListener("click", (e) => {
  const lv = e.target.closest("[data-cplv]"), sz = e.target.closest("[data-cpsz]");
  if (lv) { CLP.level = lv.dataset.cplv; return cpNew(); }
  if (sz) { CLP.size = Number(sz.dataset.cpsz); return cpNew(); }
  if (CLP.busy || e.target.closest("[data-cc]")) return;
  clTap(e, CLP.m, CLP.me, CLP.S, cpAct, cpRender);
});
clBindBoard("clpBoard", () => (CLP.m && !CLP.busy ? { m: CLP.m, me: CLP.me, S: CLP.S, redraw: cpRender } : null));
function closeClPractice() { clearTimeout(CLP.timer); CLP.busy = false; $("clPractice").classList.add("hidden"); }
$("clpNew").addEventListener("click", cpNew);
$("clpClose").addEventListener("click", closeClPractice);
$("clPracBtn").addEventListener("click", () => { $("clPractice").classList.remove("hidden"); cpNew(); });

// =====================================================================
// 수식 신호등 AI와 연습 (점수 없음, 내 기기에서만) — AI도 내 수식을 맞히려고 함
// =====================================================================
const EP = { m: null, level: "easy", me: "a", busy: false, timer: null, S: eqNewS() };
function epNew() {
  if (!pracStart("equation")) return;
  clearTimeout(EP.timer); EP.busy = false;
  EP.m = EQ.newMatch({});
  EP.m = { ...EP.m, ...EQ.botAction(EP.m, "b", EP.level) };   // AI는 바로 수식을 정함
  EP.S = eqNewS();
  $("epLevels").innerHTML = WP_LEVELS.map(([k, n]) => `<button class="pr-lv ${k === EP.level ? "active" : ""}" data-eplv="${k}">AI ${n}</button>`).join("");
  $("epFace").src = "img/porong-wave.jpg";
  epRender();
}
function epAct(fn) {
  if (!EP.m || EP.busy) return;
  const d = fn(EP.m);
  if (!d) return toast("그렇게는 할 수 없어요.");
  EP.m = { ...EP.m, ...d };
  epRender(); epBot();
}
function epBot() {
  const m = EP.m;
  if (!m || m.phase === "done" || !EQ.actorsOf(m).includes("b")) return;
  EP.busy = true; epRender();
  EP.timer = setTimeout(() => {
    const d = EQ.botAction(EP.m, "b", EP.level);
    if (d) EP.m = { ...EP.m, ...d };
    EP.busy = false; epRender(); epBot();
  }, 600);
}
function epRender() {
  const m = EP.m, el = $("epMsg");
  eqDraw({ mine: "epMine", opp: "epOpp", keys: "epKeys" }, m, "a", EP.S, !EP.busy && m.phase !== "done");
  if (m.phase === "done") {
    const o = EQ.outcomeOf(m, "a"), why = EQ.WHY_TEXT[m.why] || "";
    el.textContent = `${o === "win" ? "🏆 이겼어!" : o === "draw" ? "🤝 비겼어!" : "😢 AI가 먼저 맞혔어."} ${why}. AI 수식은 ${EQ.show(m.sb)}. [새 판 시작]으로 다시 해 봐!`;
    $("epFace").src = `img/porong-${o === "win" ? "trophy" : o === "draw" ? "cheer" : "cheerup"}.jpg`;
    if (o === "win") confetti();
    return;
  }
  el.textContent = (EP.busy ? "AI가 생각하는 중… " : "") + eqStatusText(m, "a", EP.S, "AI");
}
$("eqPractice").addEventListener("click", (e) => {
  const lv = e.target.closest("[data-eplv]");
  if (lv) { EP.level = lv.dataset.eplv; return epNew(); }
  if (EP.busy) return;
  eqTap(e, EP.m, "a", EP.S, epAct, epRender);
});
function closeEqPractice() { clearTimeout(EP.timer); EP.busy = false; $("eqPractice").classList.add("hidden"); }
$("epNew").addEventListener("click", epNew);
$("epClose").addEventListener("click", closeEqPractice);
$("eqPracBtn").addEventListener("click", () => { $("eqPractice").classList.remove("hidden"); epNew(); });

// =====================================================================
// 다빈치 코드 AI와 연습 (점수 없음, 내 기기에서만)
// =====================================================================
const NP = { m: null, level: "normal", me: "a", busy: false, timer: null, S: ncNewS() };
function npNew() {
  if (!pracStart("davinci")) return;
  clearTimeout(NP.timer); NP.busy = false;
  NP.me = Math.random() < 0.5 ? "a" : "b";
  NP.m = { ...NC.newMatch({}), a: "나", b: "AI" };
  NP.S = ncNewS();
  $("npLevels").innerHTML = WP_LEVELS.map(([k, n]) => `<button class="pr-lv ${k === NP.level ? "active" : ""}" data-nplv="${k}">AI ${n}</button>`).join("");
  $("npFace").src = "img/porong-wave.jpg";
  npRender(); npBot();
}
function npAct(fn) {
  if (!NP.m || NP.busy) return;
  const d = fn(NP.m);
  if (!d) return toast("그렇게는 할 수 없어요.");
  NP.m = { ...NP.m, ...d };
  npRender(); npBot();
}
function npBot() {
  const m = NP.m, ai = NC.other(NP.me);
  if (!m || m.phase === "done" || !NC.actorsOf(m).includes(ai)) return;
  if (NC.actorsOf(m).includes(NP.me)) return;   // 둘 다 별 자리를 고를 때는 내가 먼저
  NP.busy = true; npRender();
  NP.timer = setTimeout(() => {
    const d = NC.botAction(NP.m, ai, NP.level);
    if (d) NP.m = { ...NP.m, ...d };
    NP.busy = false; npRender(); npBot();
  }, 900);
}
function npRender() {
  const m = NP.m, el = $("npMsg");
  ncDraw({ opp: "npOpp", mid: "npMid", mine: "npMine" }, m, NP.me, NP.S, !NP.busy && m.phase !== "done", "AI");
  if (m.phase === "done") {
    const o = NC.outcomeOf(m, NP.me), why = NC.WHY_TEXT[m.why] || "";
    el.textContent = `${o === "win" ? "🏆 이겼어!" : o === "draw" ? "🤝 비겼어!" : "😢 AI가 이겼어."} ${why}. [새 판 시작]으로 다시 해 봐!`;
    $("npFace").src = `img/porong-${o === "win" ? "trophy" : o === "draw" ? "cheer" : "cheerup"}.jpg`;
    if (o === "win") confetti();
    return;
  }
  const s = NC.stOf(m);
  el.textContent = (NP.busy ? "AI가 생각하는 중… " : "") + `(나는 ${s.first === NP.me ? "선공" : "후공"}) ` + ncStatusText(m, NP.me, NP.S, "AI");
}
$("ncPractice").addEventListener("click", (e) => {
  const lv = e.target.closest("[data-nplv]");
  if (lv) { NP.level = lv.dataset.nplv; return npNew(); }
  if (NP.busy) return;
  ncTap(e, NP.m, NP.me, NP.S, npAct, npRender);
});
function closeNcPractice() { clearTimeout(NP.timer); NP.busy = false; $("ncPractice").classList.add("hidden"); }
$("npNew").addEventListener("click", npNew);
$("npClose").addEventListener("click", closeNcPractice);
$("ncPracBtn").addEventListener("click", () => { $("ncPractice").classList.remove("hidden"); npNew(); });

// =====================================================================
// 루미큐브 AI와 연습 (점수 없음, 내 기기에서만)
// =====================================================================
const TP = { m: null, level: "normal", me: "a", busy: false, timer: null, S: tdNewS() };
function tpNew() {
  if (!pracStart("tiles")) return;
  clearTimeout(TP.timer); TP.busy = false;
  TP.me = "a";
  TP.m = { ...TD.newMatch({}), a: "나", b: "AI" };
  TP.S = tdNewS();
  $("tpLevels").innerHTML = WP_LEVELS.slice(0, 2).map(([k, n]) => `<button class="pr-lv ${k === TP.level ? "active" : ""}" data-tplv="${k}">AI ${n}</button>`).join("");
  $("tpFace").src = "img/porong-wave.jpg";
  tpRender(); tpBot();
}
function tpAct(fn) {
  if (!TP.m || TP.busy) return;
  const d = fn(TP.m);
  if (!d) return toast("그렇게는 할 수 없어요.");
  TP.m = { ...TP.m, ...d };
  tpRender(); tpBot();
}
function tpBot() {
  const m = TP.m;
  if (!m || m.phase === "done" || !TD.actorsOf(m).includes("b")) return;
  TP.busy = true; tpRender();
  TP.timer = setTimeout(() => {
    const d = TD.botAction(TP.m, "b", TP.level);
    if (d) TP.m = { ...TP.m, ...d };
    TP.busy = false; tpRender(); tpBot();
  }, 1200);
}
function tpRender() {
  const m = TP.m, el = $("tpMsg");
  tdDraw({ info: "tpInfo", field: "tpField", dock: "tpDock" }, m, "a", TP.S, !TP.busy && m.phase !== "done", "AI");
  if (m.phase === "done") {
    const o = TD.outcomeOf(m, "a"), why = TD.WHY_TEXT[m.why] || "";
    el.textContent = `${o === "win" ? "🏆 이겼어!" : o === "draw" ? "🤝 비겼어!" : "😢 AI가 이겼어."} ${why}. [새 판 시작]으로 다시 해 봐!`;
    $("tpFace").src = `img/porong-${o === "win" ? "trophy" : o === "draw" ? "cheer" : "cheerup"}.jpg`;
    if (o === "win") confetti();
    return;
  }
  el.textContent = TP.busy ? "AI가 생각하는 중… 그동안 받침대를 정리해 봐!" : tdStatusText(m, "a", TP.S, "AI");
}
tdBind("tdPractice", () => (TP.m && TP.m.phase !== "done" && !$("tdPractice").classList.contains("hidden") ? { m: TP.m, me: "a", S: TP.S, act: tpAct, redraw: tpRender, busy: () => TP.busy } : null));
$("tdPractice").addEventListener("click", (e) => {
  const lv = e.target.closest("[data-tplv]");
  if (lv) { TP.level = lv.dataset.tplv; tpNew(); }
});
function closeTdPractice() { clearTimeout(TP.timer); TP.busy = false; $("tdPractice").classList.add("hidden"); }
$("tpNew").addEventListener("click", tpNew);
$("tpClose").addEventListener("click", closeTdPractice);
$("tdPracBtn").addEventListener("click", () => { $("tdPractice").classList.remove("hidden"); tpNew(); });

// =====================================================================
// 대칭 퍼즐 혼자 연습하기 (점수 없음)
// =====================================================================
const SP = { lv: 0, i: -1, pz: null };
const spBoard = new SymBoard($("spBoard"), { onChange: (st, res) => spChange(res) });
function spLoad(lv, next = true) {
  const fresh = next || SP.i < 0;
  if (fresh && !pracStart("sym")) return;
  SP.lv = lv;
  const pool = pracPool("sym", lv);
  if (next || SP.i < 0 || SP.i >= pool.length) { let i; do { i = Math.floor(Math.random() * pool.length); } while (pool.length > 1 && i === SP.i); SP.i = i; }
  SP.pz = pool[SP.i];
  spBoard.load(SP.pz, initialState(SP.pz));
  $("spLevels").innerHTML = SYM.levels.slice(0, PRAC_N).map((x, i) => `<button class="pr-lv ${i === lv ? "active" : ""}" data-splv="${i}">${x.tut ? "🐣 " : ""}${x.name}</button>`).join("");
  $("spMsg").textContent = "조각을 끌어서 옮기고, 톡 누르면 돌아가. 선대칭 모양을 만들어 봐!";
  $("spMsg").className = "bubble";
}
function spChange(res) {
  if (res && res.ok) { $("spMsg").textContent = "완성! 🦋 점선이 대칭축이야. 다른 문제도 풀어 볼까?"; $("spMsg").className = "bubble ok"; spBoard.setLocked(true); confetti(); return; }
  $("spMsg").textContent = (res && SYM_WHY[res.why]) || "조각을 끌어서 옮기고, 톡 누르면 돌아가.";
  $("spMsg").className = "bubble";
}
$("symPracBtn").addEventListener("click", () => { $("symPractice").classList.remove("hidden"); spLoad(SP.lv, SP.i < 0); });
$("spClose").addEventListener("click", () => $("symPractice").classList.add("hidden"));
$("spNext").addEventListener("click", () => spLoad(SP.lv));
$("spReset").addEventListener("click", () => spLoad(SP.lv, false));
$("spAnswer").addEventListener("click", () => { spBoard.load(SP.pz, answerState(SP.pz), { locked: true }); $("spMsg").textContent = "이렇게 하면 돼! (다른 모양도 대칭이면 정답이야)"; $("spMsg").className = "bubble"; });
$("spLevels").addEventListener("click", (e) => { const b = e.target.closest("[data-splv]"); if (b) spLoad(Number(b.dataset.splv)); });

// =====================================================================
// 비밀 코드 혼자 연습하기 (연습 1·2만, 점수 없음, 단서 확인·정답 보기)
// =====================================================================
const CX_LEVELS = CODE_LEVELS.map((L, i) => (L.tut ? i : -1)).filter((i) => i >= 0);
const CX = { lv: 0, i: -1, pz: null, sel: [], x: [], mode: "pick", check: false, done: false, n: 0 };
const CX_INTRO = [
  "단서를 하나씩 읽고, 단서를 모두 지키는 카드 3장을 찾아봐! 숫자는 알파벳 순서야(A=1, B=2 …).",
  "이번엔 카드 4장! 덧셈 단서로 숫자를 좁히고, 색·모양 단서로 골라내 봐."
];
function cxSay(t, cls = "") { $("cxMsg").textContent = t; $("cxMsg").className = "bubble " + cls; }
function cxLoad(lv) {
  if (!pracStart("code")) return;
  CX.lv = lv; CX.sel = []; CX.x = []; CX.mode = "pick"; CX.check = false; CX.done = false;
  const list = CODE_POOL[lv] || [];
  let i;
  do { i = Math.floor(Math.random() * list.length); } while (list.length > 1 && i === CX.i);
  CX.i = i; CX.n++;
  CX.pz = list.length ? decodeCodeProblem(lv, list[i]) : makeCodeProblem(lv, "prac:" + Math.random());
  $("cxMascot").src = "img/porong-oh.jpg";
  cxSay(CX_INTRO[CX_LEVELS.indexOf(lv)] || CX_INTRO[0]);
  cxDraw();
}
function cxDraw() {
  $("cxLevels").innerHTML = CX_LEVELS.map((i) => `<button class="pr-lv ${i === CX.lv ? "active" : ""}" data-cxlv="${i}">🐣 ${CODE_LEVELS[i].name} · ${CODE_LEVELS[i].desc}</button>`).join("");
  $("cxBoard").innerHTML = codeBoardHTML(CX.pz, { sel: CX.sel, x: CX.x, check: CX.check, reveal: CX.done, lock: CX.done });
  $("cxMode").textContent = CX.mode === "x" ? "✖ 표시하는 중" : "👆 고르는 중";
  $("cxMode").classList.toggle("on", CX.mode === "x");
  $("cxCheck").textContent = CX.check ? "🔎 단서 확인 끄기" : "🔎 단서 확인";
  ["cxMode", "cxCheck", "cxAnswer", "cxOpen", "cxClear"].forEach((id) => $(id).classList.toggle("hidden", CX.done));
}
function cxOpen() {
  const pz = CX.pz;
  if (!pz || CX.done) return;
  if (CX.sel.length !== pz.pick) return toast(`카드 ${pz.pick}장을 골라 주세요.`);
  if (codeCorrect(pz, CX.sel)) {
    CX.done = true; CX.check = true;
    $("cxMascot").src = "img/porong-trophy.jpg";
    cxSay(`정답! 비밀 코드는 ${codeStr(pz.ans)}야. 뿅! 🎉`, "ok");
    confetti();
  } else {
    CX.check = true;
    $("cxMascot").src = "img/porong-cheerup.jpg";
    cxSay("아쉬워! ✖가 붙은 단서를 다시 읽어 봐. 그 단서를 지키도록 카드를 바꿔 보자!", "bad");
  }
  cxDraw();
}
$("codePracBtn").addEventListener("click", () => { $("codePractice").classList.remove("hidden"); if (!CX.pz) cxLoad(CX_LEVELS[0]); else cxDraw(); });
$("cxClose").addEventListener("click", () => $("codePractice").classList.add("hidden"));
$("cxNext").addEventListener("click", () => cxLoad(CX.lv));
$("cxLevels").addEventListener("click", (e) => { const b = e.target.closest("[data-cxlv]"); if (b) cxLoad(Number(b.dataset.cxlv)); });
$("cxMode").addEventListener("click", () => { CX.mode = CX.mode === "x" ? "pick" : "x"; cxDraw(); });
$("cxClear").addEventListener("click", () => { CX.sel = []; CX.x = []; cxDraw(); });
$("cxCheck").addEventListener("click", () => {
  CX.check = !CX.check;
  if (CX.check && CX.pz && CX.sel.length !== CX.pz.pick) cxSay(`카드 ${CX.pz.pick}장을 다 고르면 단서마다 ✔(맞음) ✖(틀림)를 알려 줄게!`);
  cxDraw();
});
$("cxAnswer").addEventListener("click", () => {
  if (!CX.pz) return;
  CX.sel = [...CX.pz.ans]; CX.done = true; CX.check = true;
  cxSay(`비밀 코드는 ${codeStr(CX.pz.ans)}야. 단서마다 ✔가 붙은 걸 확인해 봐!`);
  cxDraw();
});
$("cxOpen").addEventListener("click", cxOpen);
$("cxBoard").addEventListener("click", (e) => {
  const b = e.target.closest("[data-cd]");
  if (!b || CX.done || !CX.pz) return;
  const i = Number(b.dataset.cd);
  if (CX.mode === "x") { CX.x = CX.x.includes(i) ? CX.x.filter((v) => v !== i) : [...CX.x, i]; CX.sel = CX.sel.filter((v) => v !== i); }
  else if (CX.sel.includes(i)) CX.sel = CX.sel.filter((v) => v !== i);
  else { if (CX.sel.length >= CX.pz.pick) return toast(`${CX.pz.pick}장까지만 고를 수 있어요.`); CX.sel = [...CX.sel, i]; CX.x = CX.x.filter((v) => v !== i); }
  if (CX.sel.length < CX.pz.pick && /아쉬워/.test($("cxMsg").textContent)) cxSay(CX_INTRO[CX_LEVELS.indexOf(CX.lv)] || CX_INTRO[0]);
  cxDraw();
});

// =====================================================================
// 큐브 세기 혼자 연습하기 (점수 없음, 바로 정답 확인)
// =====================================================================
const CP = { lv: 0, key: null, input: "", done: false, streak: 0 };
function cpLoad(lv) {
  if (!pracStart("cube")) return;
  CP.lv = lv; CP.input = ""; CP.done = false;
  const L = CUBES[lv], pool = pracPool("cube", lv);
  let k;
  do { k = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && k === CP.key);
  CP.key = k;
  $("cpLevels").innerHTML = CUBES.slice(0, PRAC_N).map((x, i) => `<button class="pr-lv ${i === lv ? "active" : ""}" data-cplv="${i}">${x.tut ? "🐣 " : ""}${x.name}</button>`).join("");
  $("cpPic").innerHTML = cubeSVG(k, L.w, L.h, { cls: "cube-svg big" });
  $("cpTop").innerHTML = "";
  $("cpMsg").textContent = "큐브가 모두 몇 개일까? 보이지 않는 아래쪽 큐브도 세어 봐!";
  $("cpMsg").className = "bubble";
  cpDraw();
}
function cpDraw() {
  $("cpIn").textContent = CP.input || "?";
  $("cpPad").classList.toggle("hidden", CP.done);
  $("cpNext").classList.toggle("hidden", !CP.done);
}
function cpCheck() {
  if (!CP.input) return toast("먼저 숫자를 눌러 개수를 넣어 주세요.");
  const L = CUBES[CP.lv], right = cubeCount(CP.key), ok = Number(CP.input) === right;
  CP.done = true; CP.streak = ok ? CP.streak + 1 : 0;
  $("cpMsg").textContent = ok ? `정답! 모두 ${right}개야. 🎉${CP.streak > 1 ? ` ${CP.streak}문제 연속 정답!` : ""}` : `아쉬워! 정답은 ${right}개야. 위에서 본 모양으로 칸마다 몇 층인지 확인해 봐.`;
  $("cpMsg").className = "bubble " + (ok ? "ok" : "bad");
  $("cpTop").innerHTML = `<small>위에서 보면 (칸마다 쌓인 수)</small>${cubeTopHTML(CP.key, L.w, L.h)}`;
  if (ok) confetti();
  cpDraw();
}
$("cubePracBtn").addEventListener("click", () => { $("cubePractice").classList.remove("hidden"); cpLoad(CP.lv); });
$("cpClose").addEventListener("click", () => $("cubePractice").classList.add("hidden"));
$("cpNext").addEventListener("click", () => cpLoad(CP.lv));
$("cpLevels").addEventListener("click", (e) => { const b = e.target.closest("[data-cplv]"); if (b) cpLoad(Number(b.dataset.cplv)); });
$("cpPad").addEventListener("click", (e) => {
  const b = e.target.closest("[data-k]");
  if (!b || CP.done) return;
  const k = b.dataset.k;
  if (k === "ok") return cpCheck();
  if (k === "del") CP.input = CP.input.slice(0, -1);
  else if (CP.input.length < 3) CP.input = (CP.input + k).replace(/^0+(?=\d)/, "");
  cpDraw();
});
$("wpClose").addEventListener("click", closeWgPractice);
$("wpNew").addEventListener("click", wpNew);
$("wpLevels").addEventListener("click", (e) => {
  const b = e.target.closest("[data-wplv]"), c = e.target.closest("[data-wpn]");
  if (b) { WP.level = b.dataset.wplv; wpNew(); }
  if (c) { WP.n = Number(c.dataset.wpn); wpNew(); }
  const v = e.target.closest("[data-wpv]");
  if (v) { WP.v = Number(v.dataset.wpv); wpNew(); }
});
$("prCheck").addEventListener("click", () => {
  const L = PUZZLES[PR.lv];
  const d = diagnose(L.w, L.h, pracPool("fence", PR.lv)[PR.idx].c, prBoard.edges);
  prLastMsg = "";
  prSay(PR_MSG[d.reason]);
  if (d.ok) { prBoard.setFill(true); prBoard.setLocked(true); confetti(); $("prMascot").src = "img/porong-trophy.jpg"; mascotMood($("prMascot"), "happy"); }
  else { prBoard.setBad(d.reason === "clue" ? d.bad : []); $("prMascot").src = "img/porong-cheerup.jpg"; mascotMood($("prMascot"), "sad"); }
});

// =====================================================================
// 교사
// =====================================================================
const T = { unsubs: [], room: null, players: [], matches: [], graded: new Map(), putStep: new Map(), queue: Promise.resolve(), ending: false, sel: null, csel: null, ssel: null, psel: null, game: null, boardKey: null, answer: false, tick: null, autoTry: new Map() };
const tBoard = new Board($("tBoard"));

// 관리자: 이름 없이 관리자 비밀번호 / 선생님: 등록한 이름 + 비밀번호 (관리자 승인 필요)
async function teacherLogin(pw, name = "") {
  await authReady;
  if (!name) {
    const k = await sha256("angels-teacher:" + pw);
    const tRef = doc(db, "teachers", user.uid);
    let ok = false;
    try {
      const s = await getDoc(tRef);
      if (s.exists()) ok = s.get("k") === k;
      else { await setDoc(tRef, { k, at: serverTimestamp() }); ok = true; }
    } catch (e) { console.warn(e); ok = false; }
    if (!ok) throw userErr("관리자 비밀번호가 맞지 않아요. 등록한 선생님은 이름도 적어 주세요.");
    Object.assign(T, { role: "admin", owner: "admin", tname: "관리자" });
  } else {
    const acc = await getDoc(doc(db, "teacherAccounts", name)).catch(() => null);
    if (!acc || !acc.exists()) throw userErr("등록되지 않은 이름이에요. 먼저 선생님으로 등록해 주세요.");
    if (!acc.get("approved")) throw userErr("아직 관리자 승인을 기다리는 중이에요.");
    const k = await sha256(`angels-teacher-acc:${name}:${pw}`);
    try { await setDoc(doc(db, "tsessions", user.uid), { name, k, at: serverTimestamp() }); }
    catch (e) { console.warn(e); throw userErr("비밀번호가 맞지 않아요."); }
    Object.assign(T, { role: "teacher", owner: name, tname: name });
    localStorage.setItem("angel_teacher_name", name);
  }
  startTeacher(await pickRoom());
}
// ----- 새로고침해도 선생님·관리자 화면 이어가기 -----
// 이 탭에만 { role, name, room }을 적어 둠(sessionStorage: 새로고침하면 남고, 탭을 닫거나 [나가기]를 누르면 사라짐). 비밀번호는 저장하지 않음
// 이어갈 때는 서버의 입장 기록(teachers·tsessions)과 승인 여부를 다시 확인함
function readTSess() { try { const v = JSON.parse(sessionStorage.getItem("angel_tsess") || "null"); return v && (v.role === "admin" || (v.role === "teacher" && v.name)) ? v : null; } catch (e) { return null; } }
function saveTSess(v) { try { if (v) sessionStorage.setItem("angel_tsess", JSON.stringify(v)); else sessionStorage.removeItem("angel_tsess"); } catch (e) { /* 저장 안 됨 */ } }
async function resumeTeacher() {
  const v = readTSess();
  if (!v) return;
  let cancel = false;
  const entry = $("entry");
  const done = (msg) => { entry.classList.remove("resuming"); $("resumeBox").classList.add("hidden"); if (msg) { document.querySelector('.tab[data-tab="teacher"]').click(); $("entryMsg").textContent = msg; } };
  $("resumeBox").classList.remove("hidden"); entry.classList.add("resuming");
  $("resumeCancel").onclick = () => { cancel = true; saveTSess(null); done(); };
  try {
    await authReady;
    let ok = false;
    if (v.role === "admin") ok = (await getDoc(doc(db, "teachers", user.uid))).exists();
    else {
      const [ss, acc] = await Promise.all([getDoc(doc(db, "tsessions", user.uid)), getDoc(doc(db, "teacherAccounts", v.name))]);
      ok = ss.exists() && ss.get("name") === v.name && acc.exists() && acc.get("approved") === true;
    }
    if (cancel) return;
    if (!ok) { saveTSess(null); return done("입장 기록이 끝났어요. 다시 입장해 주세요."); }
    Object.assign(T, v.role === "admin" ? { role: "admin", owner: "admin", tname: "관리자" } : { role: "teacher", owner: v.name, tname: v.name });
    if (v.room) localStorage.setItem(roomKey(), v.room);   // 이 탭에서 쓰던 방
    const code = await pickRoom();
    if (cancel) return;
    done();
    startTeacher(code);
  } catch (e) {
    console.error(e);
    if (!cancel) done("다시 들어가지 못했어요. 인터넷 연결을 확인하고 새로고침하거나, 비밀번호로 입장해 주세요.");
  }
}
const roomKey = () => "angel_teacher_room_" + T.owner;
const canUseRoom = (r) => T.role === "admin" || (r && r.owner === T.owner);
async function pickRoom() {
  let code = localStorage.getItem(roomKey());
  if (code) {
    const s = await getDoc(doc(db, "rooms", code)).catch(() => null);
    if (!s || !s.exists() || !canUseRoom(s.data())) code = null;
  }
  if (!code) {
    const qs = await getDocs(collection(db, "rooms")).catch(() => null);
    const mine = qs ? qs.docs.filter((d) => (d.data().owner || "admin") === T.owner)
      .sort((a, b) => (ms(b.data().touchedAt) || 0) - (ms(a.data().touchedAt) || 0)) : [];
    code = mine.length ? mine[0].id : await createRoom(T.role === "teacher" ? T.owner + " 선생님 방" : "");
  }
  return code;
}

async function createRoom(memo = "") {
  for (let i = 0; i < 20; i++) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    const ref = doc(db, "rooms", code);
    const s = await getDoc(ref);
    if (s.exists()) continue;
    await setDoc(ref, {
      status: "waiting", round: 0, game: "fence", level: 1, times: DEFAULT_TIMES, pts: DEFAULT_PTS, wg: DEFAULT_WG, ptsV: PTS_V, turnSec: DEFAULT_TURN,
      teamCount: 0, used: {}, memo: String(memo).slice(0, 30), owner: T.owner || "admin", createdAt: serverTimestamp(), touchedAt: serverTimestamp()
    });
    return code;
  }
  throw userErr("방을 만들지 못했어요. 다시 시도해 주세요.");
}

function stopTeacher() { T.unsubs.forEach((u) => u()); T.unsubs = []; clearInterval(T.tick); if (T.matchUnsub) T.matchUnsub(); T.matchUnsub = null; T.matchRound = null; clearTimeout(T.rankTimer); }

async function startTeacher(code) {
  stopTeacher();
  localStorage.setItem(roomKey(), code);
  sndPrev.teacher = null;
  saveTSess({ role: T.role, name: T.role === "teacher" ? T.tname : "", room: code });
  $("tWho").textContent = T.role === "admin" ? "👑 관리자" : `🧑‍🏫 ${T.tname} 선생님`;
  $("tAdminBtn").classList.toggle("hidden", T.role !== "admin");
  const roomRef = doc(db, "rooms", code);
  Object.assign(T, { code, roomRef, room: null, players: [], matches: [], graded: new Map(), putStep: new Map(), queue: Promise.resolve(), ending: false, sel: null, csel: null, ssel: null, psel: null, game: null, boardKey: null, answer: false, autoTry: new Map() });
  $("tCode").textContent = code;
  hideExplain();
  showScreen("teacher");
  await syncClock(roomRef, "touchedAt");
  T.unsubs.push(onSnapshot(roomRef, (s) => {
    if (!s.exists()) return;
    T.room = s.data(EST);
    roundChime("teacher", code, T.room);
    $("tMemo").textContent = T.room.memo || "";
    $("tMemo").classList.toggle("hidden", !T.room.memo);
    if (T.sel === null || T.sel > PUZZLES.length) T.sel = Math.min(T.room.level || 1, PUZZLES.length);
    if (T.game === null) T.game = GAMES[T.room.game] ? T.room.game : "fence";
    if (T.ssel === null || T.ssel > SYM.levels.length) T.ssel = Math.min((T.room.game === "sym" && T.room.level) || 1, SYM.levels.length);
    if (T.csel === null || T.csel > CUBES.length) T.csel = Math.min((T.room.cube && T.room.cube.lv) || 1, CUBES.length);
    if (T.psel === null || T.psel > SPOT_LEVELS.length) T.psel = Math.min((T.room.spot && T.room.spot.lv) || 1, SPOT_LEVELS.length);
    watchRoundMatches(T.room.round || 0);
    renderTeacher(); gradePending(); gradeMatches();
  }));
  T.unsubs.push(onSnapshot(collection(db, "rooms", code, "players"), (qs) => {
    T.players = qs.docs.map((d) => ({ id: d.id, ...d.data(EST) }));
    renderTeacher(); gradePending(); gradeMatches(); scheduleRank();
  }));
  T.matchRound = null;
  T.tick = setInterval(teacherTick, 250);
  if (T.role === "admin") {
    T.unsubs.push(onSnapshot(collection(db, "teacherAccounts"), (qs) => {
      T.accounts = qs.docs.map((d) => ({ id: d.id, ...d.data() }));
      const n = T.accounts.filter((a) => !a.approved).length;
      $("tPendingCnt").textContent = n ? n : "";
      if (!$("adminModal").classList.contains("hidden")) renderAdmin();
    }, (e) => console.warn("교사 목록", e)));
  }
}

const pRefOf = (id) => doc(db, "rooms", T.code, "players", id);
const mRefOf = (id) => doc(db, "rooms", T.code, "matches", id);
const times = () => { const t = T.room && T.room.times; return Array.isArray(t) && t.length === PUZZLES.length ? t : DEFAULT_TIMES; };
const stimes = () => { const t = T.room && T.room.stimes; return Array.isArray(t) && t.length === SYM.levels.length ? t : DEFAULT_STIMES; };   // 0 = 제한 시간 없음
const ctimes = () => { const t = T.room && T.room.ctimes; return Array.isArray(t) && t.length === CUBES.length ? t : DEFAULT_CTIMES; };   // 0 = 제한 시간 없음
const pmems = () => { const t = T.room && T.room.pmem; return Array.isArray(t) && t.length === SPOT_LEVELS.length ? t : DEFAULT_PMEM; };
const ptimes = () => { const t = T.room && T.room.ptimes; return Array.isArray(t) && t.length === SPOT_LEVELS.length ? t : DEFAULT_PTIMES; };   // 0 = 제한 시간 없음
// m = 게임 난이도 배율(초급·중급·고급). 기본 점수와 승리·무승부 점수에만 곱하고, 참여·패배 점수는 그대로
const roomPts = (r, m = 1) => {
  const p = (r && r.ptsV === PTS_V && r.pts) || {};
  const n = (v, d) => (Number.isFinite(v) ? v : d);
  return { base: Math.round(n(p.base, DEFAULT_PTS.base) * m), mult: typeof p.mult === "boolean" ? p.mult : DEFAULT_PTS.mult, part: n(p.part, DEFAULT_PTS.part) };
};
const roomWg = (r, m = 1) => {
  const w = { ...DEFAULT_WG, ...((r && r.ptsV === PTS_V && r.wg) || {}) };
  const win = Math.max(w.lose, Math.round(w.win * m));
  return { win, draw: Math.min(win, Math.max(w.lose, Math.round(w.draw * m))), lose: w.lose };
};
// 이번 라운드에 쓸 배율: 스타트할 때 방 문서 lvm에 적어 둔 값(라운드 도중 난이도나 배율을 바꿔도 점수가 섞이지 않게)
const roundMult = (r) => (r && Number.isFinite(r.lvm) ? r.lvm : r && r.game ? lvMult(r.game) : 1);
const pts = () => roomPts(T.room, roundMult(T.room));
const wgPts = () => roomWg(T.room, roundMult(T.room));
const turnSec = () => (T.room && T.room.turnSec) || DEFAULT_TURN;
// 대결 문서는 이번 라운드 것만 지켜봄(지난 라운드 문서까지 다시 읽지 않게). 1:1 짝 기록은 방 문서 pairLog에
function watchRoundMatches(round) {
  if (T.matchRound === round) return;
  if (T.matchUnsub) T.matchUnsub();
  T.matchRound = round; T.matches = [];
  if (!round) { T.matchUnsub = null; return; }
  T.matchUnsub = onSnapshot(query(collection(db, "rooms", T.code, "matches"), where("round", "==", round)), (qs) => {
    if (T.matchRound !== round) return;
    T.matches = qs.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderTeacher(); gradeMatches();
  });
}
// 학생 대기실 순위판: 학생마다 모든 학생 문서를 지켜보는 대신, 선생님 화면이 방 문서 rank 칸에 순위 요약을 적어 둠
// (점수·날개·팀·캐릭터만, 바뀌었을 때만 2초 모아서 저장)
function rankList() {
  return [...T.players].sort((a, b) => (a.id < b.id ? -1 : 1)).map((p) => ({ id: p.id, s: p.score || 0, t: p.total || 0, tm: p.team || 0, av: p.av || null }));
}
function scheduleRank() {
  clearTimeout(T.rankTimer);
  T.rankTimer = setTimeout(() => {
    if (!T.room || !T.roomRef) return;
    const list = rankList(), key = JSON.stringify(list);
    if (key === JSON.stringify(T.room.rank || null) || key === T.rankSent) return;
    T.rankSent = key;
    updateDoc(T.roomRef, { rank: list }).catch(() => { T.rankSent = null; });
  }, 2000);
}
const roundMatches = () => (T.room ? T.matches.filter((m) => m.round === T.room.round) : []);

function playerState(p, r) {
  if (!r || r.round < 1) return { cls: "", txt: "대기 중" };
  const res = p.result && p.result.round === r.round ? p.result : (T.graded.get(r.round + "|" + p.id) || null);
  if (isDuel(r.game)) {
    if (res && res !== "pending") {
      const o = res.outcome;
      const lbl = res.n > 2 ? { win: "🏆 1등", draw: `🥈 ${res.rank}등`, lose: `😢 ${res.rank}등` }[o] : { win: "🏆 승리", draw: "🤝 무승부", lose: "😢 패배", bye: "🍀 부전승" }[o];
      return { cls: o === "lose" ? "bad" : "ok", txt: `${lbl} +${res.points}`, done: true };
    }
    const mt = p.mt && p.mt.round === r.round ? p.mt : null;
    if (!mt) return { cls: "", txt: r.status === "playing" ? "다음 게임부터" : "대기 중", done: r.status === "playing", spectator: true };
    const m = T.matches.find((x) => x.id === mt.id);
    if (m && m.phase === "done") return { cls: "wait", txt: "점수 계산 중…" };
    return { cls: "", txt: `⚔️ 대결 중`, solving: true };
  }
  if (res && res !== "pending" && res.reason === "absent") return { cls: "", txt: "🙋 참여 안 함 · 0점", done: true };
  if (res && res !== "pending" && r.game !== "cube" && r.game !== "spot" && r.game !== "flags" && r.game !== "code") {
    if (res.correct) return { cls: "ok", txt: `✅ 정답 · +${res.points}점`, done: true, ok: true };
    if (res.reason === "wrong") return { cls: "bad", txt: "❌ 오답", done: true, bad: true };
    return { cls: "bad", txt: "⏰ 시간 초과", done: true, late: true };
  }
  if (r.game === "cube" && res && res !== "pending") {
    if (res.correct) return { cls: "ok", txt: `✅ ${res.total}/${res.total} · +${res.points}점`, done: true, ok: true };
    if (res.reason === "timeout") return { cls: "bad", txt: "⏰ 시간 초과", done: true, late: true };
    return { cls: res.n ? "ok" : "bad", txt: `🟡 ${res.n}/${res.total} 정답 · +${res.points}점`, done: true, bad: !res.n };
  }
  if (r.game === "flags" && res && res !== "pending") {
    if (res.correct) return { cls: "ok", txt: `✅ ${res.total}/${res.total} · +${res.points}점`, done: true, ok: true };
    return { cls: res.n ? "ok" : "bad", txt: `🟡 ${res.n}/${res.total}개 · +${res.points}점`, done: true, bad: !res.n };
  }
  if (r.status === "playing" && r.game === "flags" && !(p.sub && p.sub.round === r.round)) {
    const n = (r.flags && r.flags.n) || 0, closed = Math.min(n, flagSetsClosed(r));
    const pk = flagProg(p, r.round).picks.slice(0, closed), sc = flagScores(r, pk, p.id).reduce((a, b) => a + b, 0);
    return { cls: "", txt: closed >= n ? `🚩 ${n}세트 끝 · ${sc}개` : `🚩 ${closed + 1}/${n}세트 · ${sc}개`, solving: true };
  }
  if (r.game === "code" && res && res !== "pending") {
    if (res.correct) return { cls: "ok", txt: `✅ ${res.total}/${res.total}문제 · +${res.points}점`, done: true, ok: true };
    return { cls: res.n ? "ok" : "bad", txt: `🟡 ${res.n}/${res.total}문제 · +${res.points}점`, done: true, bad: !res.n };
  }
  if (r.status === "playing" && r.game === "code" && !(p.sub && p.sub.round === r.round)) {
    const n = (r.scode && r.scode.n) || 0, k = codeSolved(r, codeProg(p, r.round), p.id);
    return { cls: "", txt: `🔐 푸는 중 ${k}/${n}`, solving: true };
  }
  if (r.game === "spot" && res && res !== "pending") {
    if (res.correct) return { cls: "ok", txt: `✅ ${res.total}/${res.total} · +${res.points}점`, done: true, ok: true };
    return { cls: res.n ? "ok" : "bad", txt: `🟡 ${res.n}/${res.total}곳 · +${res.points}점`, done: true, bad: !res.n };
  }
  if (p.sub && p.sub.round === r.round) return { cls: "wait", txt: "📮 채점 중…" };
  if (r.status === "playing" && r.game === "spot") return { cls: "", txt: `🔍 찾는 중 ${spotFound(p, r.round).length}/${spotBoxes(spotKey(r)).length}`, solving: true };
  if (r.status === "playing" && r.game === "cube") return { cls: "", txt: `✏️ 푸는 중 ${cubeMyAnswers(p, r.round).length}/${(r.cube && r.cube.qs.length) || CUBE_Q}`, solving: true };
  if (r.status === "playing") return { cls: "", txt: "✏️ 푸는 중", solving: true };
  return { cls: "", txt: "대기 중" };
}

// 학생 연습 설정 상자. 고르는 목록이 열려 있을 때 닫히지 않게, 설정이 바뀌었을 때만 다시 그림
// (＋−가 아니라 고르기 목록인 까닭: 누를 때마다 저장하면 학생 수만큼 읽기가 생김)
const PRAC_OPTS = [0, 1, 2, 3, 4, 5, 7, 10, -1];
const pracOptName = (v) => (v === 0 ? "연습 안 함" : v < 0 ? "제한 없음" : `하루 ${v}번`);
const pracCfgName = (k) => (k === "wallgo" ? "벽바둑 1·2" : GAMES[k].name);
let pracCfgKey = null;
function renderPracCfg() {
  const key = JSON.stringify(pracSet);
  if (key === pracCfgKey) return;
  pracCfgKey = key;
  const on = pracSet.on;
  $("pracCfgState").textContent = on ? "켜짐" : "꺼짐";
  $("pracCfgState").classList.toggle("on", on);
  $("pracOffBtn").className = `btn ${on ? "ghost" : "primary"}`;
  $("pracOnBtn").className = `btn ${on ? "primary" : "ghost"}`;
  const val = (k) => (Number.isInteger(pracSet.n[k]) ? pracSet.n[k] : PRAC_DEF);
  const opts = (v) => PRAC_OPTS.map((o) => `<option value="${o}" ${o === v ? "selected" : ""}>${pracOptName(o)}</option>`).join("");
  $("pracCfgRows").innerHTML = !on ? "" : `<label class="prac-cfg all"><span>모든 게임 한꺼번에</span><select data-pracall="1"><option value="" selected>고르기</option>${PRAC_OPTS.map((o) => `<option value="${o}">${pracOptName(o)}</option>`).join("")}</select></label>`
    + `<div class="prac-cfg-grid">${PRAC.map(([, , games]) => {
      const k = games[0];
      return `<label class="prac-cfg${val(k) !== 0 ? "" : " no"}"><span>${pracCfgName(k)}</span><select data-prack="${k}">${opts(val(k))}</select></label>`;
    }).join("")}</div>`;
  $("pracCfgNote").textContent = on ? "학생 한 명이 하루에 연습할 수 있는 횟수예요. '연습 안 함'으로 둔 게임은 학생 화면에서 연습 버튼이 사라져요. 만국기와 달라진 그림 찾기는 연습이 없어요." : "학생 화면에 연습 버튼이 보이지 않아요. 켜면 게임마다 횟수를 정할 수 있어요.";
}

// ----- 고른 게임 소개 카드: 하는 법 3단계 · 점수(이기는 법) · 알아 두기, 자세한 규칙은 접어 둠 -----
const NOTE_AI = "한 명이 남으면 AI와 대결해요. 끝날 때까지 이 화면을 켜 두세요.";
const MORE_PAIR = "짝은 무작위로 정하고, 오늘 만난 상대는 되도록 피해요.";
const GAME_GUIDE = {
  cube: { steps: ["쌓인 큐브 그림 보기", "안 보이는 아래 큐브까지 세기", "개수를 넣고 다음 문제로"], win: ["점수", "맞힌 문제 수만큼"],
    more: ["모든 학생에게 같은 문제가 나가요.", "모두 맞히면 기본 점수 × 단계 배율이에요.", "빨리 끝내도 점수는 같아요."] },
  davinci: { steps: ["더미에서 타일 하나 가져오기", "상대의 숨은 타일 숫자 맞히기", "맞으면 한 번 더 또는 멈추기"], win: ["승리", "상대 타일을 먼저 모두 열기"], note: NOTE_AI,
    more: ["0~11 검정·하양 24장 + 별 타일 2장, 각자 4장으로 시작해요.", "왼쪽부터 작은 수 순서, 같은 수면 검정이 왼쪽이에요. 별은 원하는 자리에 놓아요.", "맞히고 멈추면 가져온 타일을 숨겨서, 틀리면 열어서 놓아요.", "[한 수 시간]은 가져오기·맞히기 같은 한 단계의 시간이에요.", "라운드를 끝내면 상대 타일을 더 많이 연 학생이 이겨요.", MORE_PAIR] },
  fence: { steps: ["칸 숫자만큼 둘레에 울타리 치기", "끊기지 않게 하나로 잇기", "확인하고 한 번만 제출"], win: ["점수", "시간 안에 맞히면 모두 같은 점수"],
    more: ["숫자는 그 칸을 둘러싼 울타리 개수예요. 빈칸은 몇 개인지 몰라요.", "울타리가 두 개로 나뉘면 안 되고, 모든 점을 쓸 필요는 없어요.", "모든 학생에게 같은 문제가 나가요."] },
  sym: { steps: ["조각을 끌어서 옮기기", "톡 눌러 90° 돌리기", "선대칭이 되면 저절로 제출"], win: ["점수", "시간 안에 완성하면 모두 같은 점수"],
    more: ["대칭축은 세로·가로·대각선 모두 괜찮아요.", "정답 예시와 모양이 달라도 선대칭이면 정답이에요.", "조각을 뒤집을 수는 없어요.", "모든 학생에게 같은 문제가 나가요."] },
  flags: { steps: ["국기 10개 보고 외우기", "보기 20개 중 본 국기 5개 고르기", "다 함께 다음 세트로"], win: ["점수", "맞힌 국기 수만큼"],
    more: ["스타트를 누르면 10초 뒤에 모두 함께 시작해요.", "세트마다 최대 5점이고, 마지막 세트가 끝나면 저절로 제출돼요.", "빨리 고른다고 점수를 더 주지 않아요.", "학생마다 문제가 달라도 난이도는 비슷하게 맞춰요."] },
  code: { steps: ["단서 읽기", "단서를 모두 지키는 카드 고르기", "[🔓 열기]로 확인하고 다음 문제로"], win: ["점수", "시간 안에 푼 문제 수만큼"],
    more: ["연습 1은 카드 3장, 나머지 단계는 4장을 찾아요. 정답은 하나뿐이에요.", "틀리면 10초 동안 다시 열 수 없어요.", "모두 풀면 기본 점수 × 단계 배율이에요.", "학생마다 문제가 달라도 난이도는 비슷하게 맞춰요."] },
  spot: { steps: ["원래 그림 외우기", "그림이 사라지고 바뀐 그림 나오기", "달라진 곳 톡 누르기"], win: ["점수", "찾은 곳 수만큼"],
    more: ["누를 기회는 바뀐 곳 개수만큼이에요. 틀리면 하나 줄어요.", "학생은 [✅ 다 외웠어요]로 먼저 넘어갈 수 있어요.", "⭐가 많을수록 멀리서 본 넓은 장면이라 어려워요.", "모든 학생에게 같은 그림이 나가고, 빨리 찾아도 점수는 같아요."] },
  janggi: { steps: ["카드 5장 순서 몰래 정하기", "나온 카드의 방법대로 말 움직이기", "번갈아 두며 큰 말 노리기"], win: ["승리", "상대 큰 말 잡기, 또는 내 큰 말이 상대 큰 말의 시작 칸에 들어가기"], note: NOTE_AI,
    more: ["판은 5×6칸, 각자 큰 말 1개와 작은 말 3개예요.", "카드는 쥐·원숭이·코끼리·기린·말이에요.", "카드 순서는 처음 1분, 다시 정할 때는 40초 안에 정해요.", "둘이 합쳐 100수 동안 승부가 안 나면 무승부예요.", MORE_PAIR] },
  colorlink: { steps: ["서로 다른 색 말 2개 놓기", "같은 색끼리 6칸 이상 길로 이을 수 있게", "못 잇겠다 싶으면 「불가능 선언」"], win: ["승리", "선언이 맞거나, 길을 그려 증명하기"], note: NOTE_AI,
    more: ["14가지 색 말을 2개씩 둘이 함께 써요. 첫 차례에는 1개만 놓아요.", "길끼리는 겹칠 수 없어요.", "선언하면 바로 전에 놓은 학생이 3분 안에 모든 길을 그려요. 성공하면 증명한 학생, 실패하면 선언한 학생이 이겨요.", "[한 수 시간]은 말 놓기 한 차례의 시간이에요.", MORE_PAIR] },
  tiles: { steps: ["같은 숫자나 이어지는 숫자 3개 이상 모으기", "묶음을 바닥에 내려놓기", "낼 게 없으면 타일 1개 가져오기"], win: ["승리", "받침대를 먼저 비우기"], note: NOTE_AI,
    more: ["4색 1~13 타일 2벌 + 만능 2장, 각자 14장으로 시작해요.", "같은 숫자는 서로 다른 색 3~4개, 이어지는 숫자는 같은 색이어야 해요.", "처음에는 내 타일로만 합 30 이상, 그 뒤로는 바닥 묶음을 고쳐 써도 돼요.", "한 차례는 2분이에요. 시간이 지나면 타일 1개를 가져가요.", "오래 걸리는 게임이라, 라운드를 끝내면 남은 타일 합이 작은 학생이 이겨요.", MORE_PAIR] },
  wallgo: { steps: ["내 말 하나를 1~2칸 움직이기", "움직인 칸 둘레에 벽 하나 세우기", "벽으로 막아 내 땅 만들기"], win: ["등수", "내 땅이 넓은 순서"],
    more: ["7×7 판을 써요. 2명이면 말 4개씩, 3~4명이면 2개씩이에요.", "벽과 다른 말은 지나갈 수 없고, 벽은 없앨 수 없어요.", "서로 다른 색 말이 같은 공간에 없으면 끝나요.", "조는 무작위로 짜고, 나누어떨어지지 않으면 몇 조만 인원이 달라요."] },
  wallgo2: { steps: ["네모 말은 곧게 1~2칸", "동그라미 말은 ㄱ자로 꼭 2칸", "움직인 칸 둘레에 벽 하나 세우기"], win: ["등수", "내 땅이 넓은 순서"],
    more: ["벽바둑 1과 같은 판에서 두 가지 말을 써요.", "2명이면 네모 2개와 동그라미 2개, 3~4명이면 하나씩이에요.", "동그라미 말은 지나가는 칸에 벽이나 말이 있으면 그 길로 못 가요.", "서로 다른 색 말이 같은 공간에 없으면 끝나요.", "조는 무작위로 짜고, 나누어떨어지지 않으면 몇 조만 인원이 달라요."] },
  equation: { steps: ["9칸짜리 비밀 수식 정하기", "상대 수식 추측하기", "초록·노랑·빨강 신호로 좁히기"], win: ["승리", "상대 수식을 먼저 모두 초록으로 만들기"], note: NOTE_AI,
    more: ["비밀 수식은 2분 안에 정해요. 0~9와 + − × ÷ =를 쓰고, 등호는 1개, 참인 식이어야 해요.", "추측은 90초, 9칸만 채우면 되고 참이 아니어도 돼요.", "🟢 자리까지 맞음 · 🟡 있지만 자리가 다름 · 🔴 없음", "같은 차례에 둘 다 맞히면 재경기, 10차례까지 못 맞히면 초록 개수로 정해요.", MORE_PAIR] }
};
let giKey = null;
function renderGameInfo(game) {
  const L = gameLevels(), lv = [1, 2, 3].find((x) => L[x].includes(game)), type = GAME_INFO[game][1], m = lvmSet[lv];
  const pt = type === "solo" ? `기본 ${roomPts(T.room, m).base}점` : `${type === "duel" ? "승리" : "1등"} ${roomWg(T.room, m).win}점`, key = [game, lv, pt].join();
  if (key === giKey) return;   // 펼쳐 둔 자세한 규칙이 저절로 접히지 않게, 게임이 바뀔 때만 다시 그림
  giKey = key;
  const g = GAME_GUIDE[game];
  $("gameDesc").className = `gi lv${lv}`;
  $("gameDesc").innerHTML = `<div class="gi-head"><b>${GAMES[game].name}</b><span class="gi-chip">${PLAY_TYPE[type]}</span></div>
    <ol class="gi-steps">${g.steps.map((t) => `<li>${t}</li>`).join("")}</ol>
    <p class="gi-win"><span>🏆 ${g.win[0]}</span><em>${g.win[1]}</em><b>${pt}</b></p>
    ${g.note ? `<p class="gi-note">🤖 ${g.note}</p>` : ""}
    <details class="gi-more"><summary>자세한 규칙</summary><ul>${g.more.map((t) => `<li>${t}</li>`).join("")}</ul></details>`;
}

// 게임 고르기 타일. 관리자는 끌어서 난이도·순서를 바꿀 수 있어 빈 난이도 칸도 보여 줌
function renderGameTabs(r, game, ons, playing) {
  if (GD.on) { GD.dirty = true; return; }   // 끄는 중에는 다시 그리지 않음(놓은 뒤에 그림)
  const L = gameLevels(), admin = T.role === "admin", drag = admin && !playing;
  $("gameTabs").classList.toggle("can-drag", drag);
  $("gameDragNote").classList.toggle("hidden", !drag);
  $("gameTabs").innerHTML = [1, 2, 3].map((lv) => {
    const ids = L[lv].filter((id) => ons.includes(id) || (playing && r.game === id));
    if (!ids.length && !drag) return "";
    return `<div class="gt-group lv${lv}" data-lvbox="${lv}"><div class="gt-level">${LEVELS[lv]}</div><span class="gt-mult">점수 ×${lvmSet[lv]}</span><div class="game-tabs">${ids.map((id) => {
      const [, type, info] = GAME_INFO[id];
      return `<button class="game-tab ${id === game ? "active" : ""}" data-game="${id}" ${playing ? "disabled" : ""}><span class="gt-line gt-name">${GAMES[id].name}</span><span class="gt-line gt-type">${PLAY_TYPE[type]}</span><span class="gt-line gt-info">${info}</span></button>`;
    }).join("") || `<div class="gt-empty">여기로 끌어 놓을 수 있어요</div>`}</div></div>`;
  }).join("");
  fitRows($("gameTabs"), ".gt-line");
}
// ----- 관리자: 타일 끌어서 옮기기 (마우스는 바로, 손가락은 길게 눌러서 — 화면 넘기기와 헷갈리지 않게) -----
const GD = { on: false, dirty: false, cand: null, noClick: false };
function gdMark(x, y) {
  document.querySelectorAll("#gameTabs .hot, #gameTabs .drop-before, #gameTabs .drop-after").forEach((e) => e.classList.remove("hot", "drop-before", "drop-after"));
  GD.to = null;
  const el = document.elementFromPoint(x, y), box = el && el.closest("#gameTabs [data-lvbox]");
  if (!box) return;
  box.classList.add("hot");
  const lv = Number(box.dataset.lvbox), tile = el.closest(".game-tab");
  if (tile && tile.dataset.game === GD.id) { GD.to = { lv, same: true }; return; }
  let before = null;
  if (tile) {
    const b = tile.getBoundingClientRect(), left = x < b.left + b.width / 2;
    tile.classList.add(left ? "drop-before" : "drop-after");
    GD.to = { lv, near: tile.dataset.game, after: !left };
  } else GD.to = { lv, near: null };
}
function gdStart() {
  const c = GD.cand, el = c.el, b = el.getBoundingClientRect();
  clearTimeout(c.timer);
  Object.assign(GD, { on: true, dirty: false, id: el.dataset.game, dx: c.x - b.left, dy: c.y - b.top, to: null });
  const g = el.cloneNode(true);
  g.className = `game-tab gt-ghost ${el.closest(".gt-group").className}`; g.style.width = b.width + "px";
  g.style.left = b.left + "px"; g.style.top = b.top + "px";
  document.body.appendChild(g); GD.ghost = g;
  el.classList.add("dragging"); document.body.classList.add("gt-dragging");
  GD.x = c.x; GD.y = c.y;
  GD.scroll = setInterval(() => {   // 화면 위·아래 끝에 대면 저절로 넘김
    const d = GD.y < 110 ? -14 : GD.y > innerHeight - 70 ? 14 : 0;
    if (d) { scrollBy(0, d); gdMark(GD.x, GD.y); }
  }, 16);
  gdMark(c.x, c.y);
}
function gdEnd(drop) {
  const c = GD.cand; GD.cand = null;
  if (c) clearTimeout(c.timer);
  if (!GD.on) return;
  clearInterval(GD.scroll); GD.ghost.remove(); document.body.classList.remove("gt-dragging");
  GD.on = false; GD.noClick = true; setTimeout(() => (GD.noClick = false), 60);
  const to = GD.to, id = GD.id;
  if (drop && to && !to.same && T.role === "admin") {
    const L = gameLevels(), from = [1, 2, 3].find((lv) => L[lv].includes(id)), was = JSON.stringify(L);
    L[from] = L[from].filter((x) => x !== id);
    const k = to.near ? L[to.lv].indexOf(to.near) + (to.after ? 1 : 0) : L[to.lv].length;
    L[to.lv].splice(k, 0, id);
    if (JSON.stringify(L) !== was) {
      setDoc(doc(db, "settings", "levels"), { l1: L[1], l2: L[2], l3: L[3], at: serverTimestamp() })
        .catch((e) => { console.error(e); toast("옮기지 못했어요. 관리자로 입장했는지 확인해 주세요."); });
      if (from !== to.lv) toast(`${GAMES[id].name} → ${LEVELS[to.lv]}으로 옮겼어요. 모든 방에 적용돼요.`);
    }
  }
  renderTeacher();
}
$("gameTabs").addEventListener("pointerdown", (e) => {
  const el = e.target.closest(".game-tab");
  if (!el || el.disabled || e.button > 0 || GD.on || T.role !== "admin") return;
  const touch = e.pointerType !== "mouse";
  GD.cand = { el, x: e.clientX, y: e.clientY, pid: e.pointerId, touch };
  if (touch) GD.cand.timer = setTimeout(() => { if (GD.cand && !GD.on && GD.cand.el.isConnected) gdStart(); }, 350);
});
window.addEventListener("pointermove", (e) => {
  const c = GD.cand;
  if (!c || e.pointerId !== c.pid) return;
  if (!GD.on) {
    const far = Math.hypot(e.clientX - c.x, e.clientY - c.y);
    if (c.touch) { if (far > 10) gdEnd(false); return; }   // 길게 누르기 전에 움직이면 화면 넘기기로 봄
    if (far < 6) return;
    if (!c.el.isConnected) { GD.cand = null; return; }
    gdStart();
  }
  GD.x = e.clientX; GD.y = e.clientY;
  GD.ghost.style.left = e.clientX - GD.dx + "px"; GD.ghost.style.top = e.clientY - GD.dy + "px";
  gdMark(e.clientX, e.clientY);
});
window.addEventListener("pointerup", (e) => { if (GD.cand && e.pointerId === GD.cand.pid) gdEnd(true); });
window.addEventListener("pointercancel", (e) => { if (GD.cand && e.pointerId === GD.cand.pid) gdEnd(false); });
window.addEventListener("keydown", (e) => { if (e.key === "Escape" && GD.on) gdEnd(false); });
window.addEventListener("touchmove", (e) => { if (GD.on) e.preventDefault(); }, { passive: false });
$("gameTabs").addEventListener("contextmenu", (e) => { if (GD.cand || GD.on) e.preventDefault(); });
$("gameTabs").addEventListener("dragstart", (e) => e.preventDefault());

function renderTeacher() {
  const r = T.room;
  if (!r) return;
  const playing = r.status === "playing";
  const game = playing ? r.game : T.game;
  $("tCount").textContent = T.players.length;

  // 게임 고르기
  const ons = onGames(r);
  if (!playing && !ons.includes(T.game)) { T.game = ons[0]; return renderTeacher(); }
  $("gameOnBtns").innerHTML = Object.entries(GAMES).map(([id, g]) => {
    const on = gameOn(r, id), lock = playing && r.game === id;
    return `<button class="tc-btn game-on ${on ? "active" : ""}" data-gon="${id}" ${lock ? "disabled title=\"지금 하는 게임은 끌 수 없어요\"" : ""}>${on ? "✅" : "⬜"} ${g.name}</button>`;
  }).join("");
  $("gameOnNote").textContent = `켠 게임 ${ons.length}개 · 끈 게임은 학생 연습과 게임 방법에서도 사라져요`;
  renderGameTabs(r, game, ons, playing);
  renderGameInfo(game);
  $("fencePanel").classList.toggle("hidden", game !== "fence");
  $("wgPanel").classList.toggle("hidden", !isDuel(game));
  $("wgPanel").querySelector(".wg-only").classList.toggle("hidden", !isWG(game));
  $("wgPanel").querySelector(".cl-only").classList.toggle("hidden", game !== "colorlink");
  $("wgPanel").querySelector(".turn-row").classList.toggle("hidden", game === "equation" || game === "tiles");
  $("clSizeBtns").innerHTML = [7, 9].map((z) => `<button class="tc-btn ${clSize() === z ? "active" : ""}" data-clsz="${z}">${z}×${z}${z === 9 ? " · 고정 말 X·Y" : ""}</button>`).join("");
  $("cubePanel").classList.toggle("hidden", game !== "cube");
  $("symPanel").classList.toggle("hidden", game !== "sym");
  $("spotPanel").classList.toggle("hidden", game !== "spot");
  $("flagsPanel").classList.toggle("hidden", game !== "flags");
  $("codePanel").classList.toggle("hidden", game !== "code");
  const DC = codeCfg();
  $("codeLevelBtns").innerHTML = CODE_LEVELS.map((L, i) => `<button class="level-btn ${L.tut ? "tut" : ""} ${i + 1 === DC.lv ? "active" : ""}" data-cdlv="${i + 1}" ${playing ? "disabled" : ""}><b>${L.tut ? "🐣 " : ""}${L.name}</b>${L.desc}${pts().mult ? `<br><small>×${CODE_MULT[i]}</small>` : ""}</button>`).join("");
  $("cdNLabel").textContent = `${DC.n}문제`;
  $("cdSecLabel").textContent = fmtTime(DC.sec);
  ["cdNMinus", "cdNPlus", "cdSecMinus", "cdSecPlus"].forEach((id) => ($(id).disabled = playing));
  $("cdTimeNote").textContent = `한 게임 ${fmtTime(DC.n * DC.sec)} (${DC.n}문제 × ${fmtTime(DC.sec)}) · 빨리 푼 학생은 남은 시간을 다음 문제에 써요`;
  const FC = flagCfg();
  $("fgNLabel").textContent = `${FC.n}세트`;
  $("fgSecLabel").textContent = `${FC.sec}초`;
  $("fgRepsLabel").textContent = `${FC.reps}번`;
  $("fgPickLabel").textContent = pickLabel(FC.pick);
  $("fgSameRow").innerHTML = qSameHTML(playing);
  $("cdSameRow").innerHTML = qSameHTML(playing);
  $("fgTrapBtns").innerHTML = [1, 2, 3].map((t) => `<button class="level-btn ${t === FC.trap ? "active" : ""}" data-trap="${t}" ${playing ? "disabled" : ""}><b>비슷한 국기 ${TRAP_NAMES[t]}</b>${["", "엉뚱한 국기가 많아요", "절반쯤 비슷한 국기", "거의 다 비슷한 국기"][t]}</button>`).join("");
  ["fgNMinus", "fgNPlus", "fgSecMinus", "fgSecPlus", "fgRepsMinus", "fgRepsPlus", "fgPickMinus", "fgPickPlus"].forEach((id) => ($(id).disabled = playing));
  $("fgMultNote").textContent = pts().mult ? `🎯 지금 설정의 점수 배율 ×${flagMult(FC)} (비슷한 국기가 많고 국기 보는 시간(초 × 횟수)이 짧을수록 커짐, ×0.6 ~ ×1.5)` : "";
  $("fgTimeNote").textContent = `한 게임 약 ${fmtTime(flagDuration(FC))} (준비 ${FLAG_LEAD}초 + 세트마다 국기 보기 ${Math.round(flagTimes(FC).show)}초 + 고르기 ${pickLabel(FC.pick)} + 쉬는 시간)`;
  $("spotLevelBtns").innerHTML = SPOT_LEVELS.map((L, i) => {
    const lv = i + 1, t = ptimes()[i];
    return `<button class="level-btn ${lv === T.psel ? "active" : ""}" data-plv="${lv}" ${playing ? "disabled" : ""}>
      <b>${L.name}</b>바뀐 곳 ${L.count} · 그림 ${L.keys.length}개<br><small>👀 ${pmems()[i]}초 → 🔍 ${t > 0 ? fmtTime(t) : "제한 없음"}${pts().mult ? ` · ×${SPOT_MULT[i]}` : ""}</small></button>`;
  }).join("");
  const ptt = ptimes()[T.psel - 1];
  $("ptimeLabel").textContent = ptt > 0 ? fmtTime(ptt) : "제한 없음";
  $("ptimeLabel").classList.toggle("free", !(ptt > 0));
  $("ptimeFree").textContent = ptt > 0 ? "♾️ 제한 없음" : "⏱ 시간 정하기";
  $("ptimeFree").classList.toggle("on", !(ptt > 0));
  $("ptimeNote").classList.toggle("hidden", ptt > 0);
  ["ptimePlus", "ptimeFree"].forEach((id) => ($(id).disabled = playing));
  $("pmemLabel").textContent = `${pmems()[T.psel - 1]}초`;
  ["pmemMinus", "pmemPlus"].forEach((id) => ($(id).disabled = playing));
  $("ptimeMinus").disabled = playing || !(ptt > 0);
  $("symLevelBtns").innerHTML = SYM.levels.map((L, i) => {
    const lv = i + 1, t = stimes()[i];
    return `<button class="level-btn ${L.tut ? "tut" : ""} ${lv === T.ssel ? "active" : ""}" data-slv="${lv}" ${playing ? "disabled" : ""}>
      <b>${L.tut ? "🐣 " : ""}${L.name}</b>조각 ${L.k}개 · ${L.size}<br><small>${t > 0 ? fmtTime(t) : "시간 제한 없음"}${pts().mult ? ` · ×${SYM_MULT[i]}` : ""}</small></button>`;
  }).join("");
  const stt = stimes()[T.ssel - 1];
  $("stimeLabel").textContent = stt > 0 ? fmtTime(stt) : "제한 없음";
  $("stimeLabel").classList.toggle("free", !(stt > 0));
  $("stimeFree").textContent = stt > 0 ? "♾️ 제한 없음" : "⏱ 시간 정하기";
  $("stimeFree").classList.toggle("on", !(stt > 0));
  $("stimeNote").classList.toggle("hidden", stt > 0);
  ["stimePlus", "stimeFree"].forEach((id) => ($(id).disabled = playing));
  $("stimeMinus").disabled = playing || !(stt > 0);
  $("cubeLevelBtns").innerHTML = CUBES.map((L, i) => {
    const lv = i + 1;
    return `<button class="level-btn ${L.tut ? "tut" : ""} ${lv === T.csel ? "active" : ""}" data-clv="${lv}" ${playing ? "disabled" : ""}>
      <b>${L.tut ? "🐣 " : ""}${L.name}</b>${L.w}×${L.h} · ${L.max}층<br><small>${cubeN()}문제 · ${ctimes()[i] > 0 ? fmtTime(ctimes()[i]) : "시간 제한 없음"}${pts().mult ? ` · ×${LEVEL_MULT[i]}` : ""}</small></button>`;
  }).join("");
  const cn = cubeN();
  $("cubeNLabel").textContent = `${cn}문제`;
  $("ctimeTitle").textContent = `⏱ 제한 시간(${cn}문제)`;
  document.querySelectorAll(".cubeNText").forEach((x) => (x.textContent = cn));
  $("cubeNMinus").disabled = playing || cn <= 1; $("cubeNPlus").disabled = playing || cn >= 10;
  const ct = ctimes()[T.csel - 1];
  $("ctimeLabel").textContent = ct > 0 ? fmtTime(ct) : "제한 없음";
  $("ctimeLabel").classList.toggle("free", !(ct > 0));
  $("ctimeFree").textContent = ct > 0 ? "♾️ 제한 없음" : "⏱ 시간 정하기";
  $("ctimeFree").classList.toggle("on", !(ct > 0));
  $("ctimeNote").classList.toggle("hidden", ct > 0);
  ["ctimeMinus", "ctimePlus", "ctimeFree"].forEach((id) => ($(id).disabled = playing));
  $("ctimeMinus").disabled = playing || !(ct > 0);

  // 울타리치기 단계
  $("levelBtns").innerHTML = PUZZLES.map((L, i) => {
    const lv = i + 1, info = levelInfo(lv);
    return `<button class="level-btn ${info.tut ? "tut" : ""} ${lv === T.sel ? "active" : ""}" data-lv="${lv}" ${playing ? "disabled" : ""}>
      <b>${info.tut ? "🐣 " : ""}${info.name}</b>${info.size}<br><small>${info.kind} · ${fmtTime(times()[i])}${pts().mult ? ` · ×${LEVEL_MULT[i]}` : ""}</small></button>`;
  }).join("");
  $("timeLabel").textContent = fmtTime(times()[T.sel - 1]);
  $("turnLabel").textContent = `${turnSec()}초`;
  const sz = wgSize();
  $("wgSizeBtns").innerHTML = [2, 3, 4].map((k) => `<button class="tc-btn ${k === sz ? "active" : ""}" data-wgsize="${k}" ${playing ? "disabled" : ""}>${k}명씩</button>`).join("");
  const cnt = {}; makeGroups(T.players, sz).forEach((g) => (cnt[g.length] = (cnt[g.length] || 0) + 1));
  $("wgSizeNote").textContent = T.players.length < 2 ? "학생이 2명 이상 들어오면 조가 짜여요."
    : `지금 ${T.players.length}명 → ` + Object.keys(cnt).sort().map((k) => `${k}명 조 ${cnt[k]}개`).join(", ") + " (2명 조는 말 4개, 3~4명 조는 말 2개)";
  ["timeMinus", "timePlus", "turnMinus", "turnPlus"].forEach((id) => ($(id).disabled = playing));
  $("startBtn").classList.toggle("hidden", playing);
  $("endBtn").classList.toggle("hidden", !playing);
  $("startBtn").textContent = `▶ ${GAMES[game].name} ${r.round > 0 ? r.round + 1 + "라운드 " : ""}스타트`;

  // 설명 중이면 설명 화면 (선생님이 넘김)
  if (r.explain) showExplain(r, true); else hideExplain();
  $("explainBtn").classList.toggle("hidden", playing);
  $("explainBtn").textContent = `📖 ${GAMES[game].name} 게임 설명 시작`;
  // 팀: 팀 게임에서만
  const teamGame = !!GAMES[game].team;
  $("teamCard").classList.toggle("hidden", !teamGame);
  const tc = teamGame ? r.teamCount || 0 : 0;
  $("teamCountBtns").innerHTML = [0, 2, 3, 4, 5, 6].map((n) =>
    `<button class="tc-btn ${n === tc ? "active" : ""}" data-tc="${n}">${n ? n + "팀" : "팀 없음"}</button>`).join("");
  $("teamSplitBtn").classList.toggle("hidden", !tc);

  // 울타리치기 문제판 / 벽바둑 대결 현황
  const showPuzzle = r.round > 0 && r.game === "fence" && r.puzzle;
  const showCube = r.round > 0 && r.game === "cube" && r.cube;
  const showSym = r.round > 0 && r.game === "sym" && symPz(r);
  const showSpot = r.round > 0 && r.game === "spot" && spotKey(r);
  const showFlags = r.round > 0 && r.game === "flags" && !!r.flags;
  const showCode = r.round > 0 && r.game === "code" && !!r.scode;
  $("tPuzzleCard").classList.toggle("hidden", !showPuzzle && !showCube && !showSym && !showSpot && !showFlags && !showCode);
  $("tCodeView").classList.toggle("hidden", !showCode);
  if (showCode) {
    $("tRoundInfo").textContent = `${r.round}라운드 · 비밀 코드 · ${codeLabel(r)}${r.status === "ended" ? " · 끝" : ""}`;
    const k = r.round + ":" + T.answer + ":" + r.status + ":" + (T.cdView || "");
    if ($("tCodeView").dataset.k !== k) {
      $("tCodeView").dataset.k = k;
      $("tCodeView").innerHTML = T.answer ? codeTeacherAns(r)
        : `<p class="hint">${r.status === "ended" ? "[✅ 정답 보기]를 누르면 학생을 골라 그 학생이 받은 문제와 정답을 볼 수 있어요." : "학생마다 다른 문제를 풀고 있어요. 정답은 라운드가 끝난 뒤 볼 수 있어요."}</p>`;
    }
    $("answerBtn").classList.toggle("hidden", r.status !== "ended");
    $("answerBtn").textContent = T.answer ? "🙈 정답 숨기기" : "✅ 정답 보기";
  }
  $("tFlags").classList.toggle("hidden", !showFlags);
  if (showFlags) {
    $("tRoundInfo").textContent = `${r.round}라운드 · 만국기 · ${flagLabel(r)}${r.status === "ended" ? " · 끝" : ""}`;
    const k = r.round + ":" + T.answer + ":" + r.status + ":" + (T.fgView || "");
    if ($("tFlags").dataset.k !== k) {
      $("tFlags").dataset.k = k;
      $("tFlags").innerHTML = T.answer ? flagTeacherAns(r)
        : `<p class="hint">${r.status === "ended" ? "[✅ 정답 보기]를 누르면 학생을 골라 그 학생이 받은 국기와 고른 답을 볼 수 있어요." : "모두 함께 세트를 진행해요. 문제는 학생마다 달라요. 정답은 라운드가 끝난 뒤 볼 수 있어요."}</p>`;
    }
    $("answerBtn").classList.toggle("hidden", r.status !== "ended");
    $("answerBtn").textContent = T.answer ? "🙈 정답 숨기기" : "✅ 정답 보기";
  }
  $("tSpot").classList.toggle("hidden", !showSpot);
  if (showSpot) {
    $("tRoundInfo").textContent = `${r.round}라운드 · 달라진 그림 찾기 · ${spotTitle(spotKey(r))} · ${spotBoxes(spotKey(r)).length}곳 · 👀 ${(r.spot && r.spot.mem) || 0}초${r.status === "playing" && now() < spotMemEnd(r) ? "(외우는 중)" : ""}${r.duration > 0 ? "" : " · 시간 제한 없음"}${r.status === "ended" ? " · 끝" : ""}`;
    const k = r.round + ":" + T.answer;
    if (T.spotKey !== k) { T.spotKey = k; tSpotGame.load(spotKey(r), [], { locked: true, showAll: T.answer }); tSpotGame.setView("both"); }
    $("answerBtn").classList.toggle("hidden", r.status !== "ended");
    $("answerBtn").textContent = T.answer ? "🙈 다른 곳 숨기기" : "✅ 다른 곳 보기";
  }
  $("tSym").style.display = showSym ? "" : "none";
  if (showSym) {
    $("tRoundInfo").textContent = `${r.round}라운드 · 대칭 퍼즐 · ${symLabel(r.level)}${r.duration > 0 ? "" : " · 시간 제한 없음"}${r.status === "ended" ? " · 끝" : ""}`;
    const k = r.round + ":" + T.answer;
    if (T.symKey !== k) { T.symKey = k; const pz = symPz(r); tSymBoard.load(pz, T.answer ? answerState(pz) : initialState(pz), { locked: true }); }
    $("answerBtn").classList.toggle("hidden", r.status !== "ended");
    $("answerBtn").textContent = T.answer ? "🙈 정답 예시 숨기기" : "✅ 정답 예시 보기";
  }
  $("tBoard").style.display = showPuzzle ? "" : "none";
  $("tCubes").classList.toggle("hidden", !showCube);
  if (showCube) {
    $("tRoundInfo").textContent = `${r.round}라운드 · 큐브 세기 · ${cubeLabel(r.cube.lv)}${r.duration > 0 ? "" : " · 시간 제한 없음"}${r.status === "ended" ? " · 끝" : ""}`;
    const L = CUBES[r.cube.lv - 1], k = r.round + ":" + T.answer;
    if ($("tCubes").dataset.k !== k) {
      $("tCubes").dataset.k = k;
      $("tCubes").innerHTML = r.cube.qs.map((key, i) => `<div class="tc-q"><div class="cr-pic">${cubeSVG(key, L.w, L.h)}</div><b>${i + 1}번${T.answer ? ` · ${cubeCount(key)}개` : ""}</b></div>`).join("");
    }
    $("answerBtn").classList.toggle("hidden", r.status !== "ended");
    $("answerBtn").textContent = T.answer ? "🙈 정답 숨기기" : "✅ 정답 보기";
  }
  if (showPuzzle) {
    $("tRoundInfo").textContent = `${r.round}라운드 · 울타리치기 · ${levelLabel(r.level)}${r.status === "ended" ? " · 끝" : ""}`;
    if (T.boardKey !== r.round) { T.boardKey = r.round; T.answer = false; tBoard.load(r.puzzle.w, r.puzzle.h, r.puzzle.c); }
    $("answerBtn").classList.toggle("hidden", r.status !== "ended");
    $("answerBtn").textContent = T.answer ? "🙈 정답 숨기기" : "✅ 정답 보기";
  }
  if (!playing) { $("tTimer").textContent = ""; $("tTimer").classList.remove("warn"); }
  renderMatches();

  // 학생 카드 (팀이 있으면 팀별로 묶어서)
  const list = ranked(T.players.map((p) => ({ ...p })));
  let nOk = 0, nBad = 0, nSolve = 0, nWait = 0;
  const card = (p) => {
    const st = playerState(p, r);
    if (st.ok || (st.done && st.cls === "ok")) nOk++; else if (st.done && !st.spectator) nBad++; else if (st.solving) nSolve++; else if (st.cls === "wait") nWait++;
    const t = teamOf(p, tc);
    return `<div class="pc ${st.cls}">
      <div class="pc-line pc-top"><span class="pc-av">${avHTML(p)}</span><span class="pc-name">${esc(p.name)}</span></div>
      <div class="pc-line pc-mid"><span class="pc-rank">${p.rank}등</span>${tc ? `<button class="team-badge" data-team="${esc(p.id)}" title="눌러서 팀 바꾸기">${t ? TEAMS[t].icon + " " + TEAMS[t].name.replace(" 천사팀", "") : "팀 없음"}</button>` : ""}<span class="pc-score">${p.score || 0}점</span></div>
      <div class="pc-line pc-st">${st.txt}</div>
      <button class="kick" data-kick="${esc(p.id)}" title="내보내기">✕</button>
    </div>`;
  };
  const grouped = tc > 0 && list.some((p) => teamOf(p, tc));
  let html = "";
  if (!list.length) html = `<div class="empty">학생들이 방 번호 <b>${esc(T.code)}</b>로 들어오면 여기에 나타나요.</div>`;
  else if (grouped) {
    const tr = teamRanking(T.players, tc);
    for (const x of tr) {
      const mem = list.filter((p) => teamOf(p, tc) === x.t);
      html += `<div class="team-group t${x.t}">${teamLabel(x.t)} <small>${mem.length}명 · 평균 ${x.avg}점 · 팀 ${x.rank}등</small></div>` + mem.map(card).join("");
    }
    const none = list.filter((p) => !teamOf(p, tc));
    if (none.length) html += `<div class="team-group t0">팀 없음 <small>${none.length}명</small></div>` + none.map(card).join("");
  } else html = list.map(card).join("");
  $("tPlayers").innerHTML = html;
  fitRows($("tPlayers"), ".pc-line");
  // 점수 순위 목록
  const medal = (n) => (n === 1 ? "🥇" : n === 2 ? "🥈" : n === 3 ? "🥉" : n);
  $("tRankList").innerHTML = list.map((p) => {
    const w = wingInfo(wingScore(p));
    return `<li class="${p.rank <= 3 ? "top" + p.rank : ""}"><span class="no">${medal(p.rank)}</span><span class="pc-av">${avHTML(p)}</span><span class="nm">${esc(p.name)}<small>🪽 ${w.name}</small></span><span class="sc">${p.score || 0}<small>총 ${wingScore(p)}</small></span></li>`;
  }).join("") || `<li>아직 학생이 없어요.</li>`;
  fitRows($("tRankList"), "li");
  $("tSummary").textContent = r.round > 0
    ? (isDuel(r.game) ? `대결 ${roundMatches().filter((m) => m.phase === "done").length} / ${roundMatches().length} 끝`
      : `정답 ${nOk} · 틀림/시간 초과 ${nBad} · 채점 중 ${nWait} · 푸는 중 ${nSolve}`) : "";
  if (!$("rankOverlay").classList.contains("hidden")) renderBigRank();
}

// 한 줄에 다 들어가게: 넘치는 줄만 글자 크기(--fs)를 줄임. 줄 안의 크기는 모두 em이라 함께 줄어듦
function fitRows(box, sel) {
  const rows = [...box.querySelectorAll(sel)];
  let todo = rows.map((el) => { el.style.removeProperty("--fs"); return { el, fs: 1 }; });
  for (let k = 0; k < 5 && todo.length; k++) {
    todo = todo.filter((x) => { x.c = x.el.clientWidth; x.w = x.el.scrollWidth; return x.c > 0 && x.w > x.c; });   // 먼저 모두 재고
    todo.forEach((x) => { x.fs = Math.max(0.5, x.fs * (x.c / x.w) * 0.98); x.el.style.setProperty("--fs", x.fs.toFixed(3)); });   // 그다음 한꺼번에 바꿈
  }
}
let fitW = 0;
const refit = () => { fitRows($("gameTabs"), ".gt-line"); fitRows($("tPlayers"), ".pc-line"); fitRows($("tRankList"), "li"); };
new ResizeObserver(() => { const w = $("tPlayers").clientWidth; if (w && w !== fitW) { fitW = w; refit(); } }).observe($("tPlayers"));
if (document.fonts) document.fonts.addEventListener("loadingdone", refit);

function renderMatches() {
  const r = T.room;
  const show = r && r.round > 0 && isDuel(r.game);
  $("tMatchesWrap").classList.toggle("hidden", !show);
  if (!show) { T.watchId = null; return; }
  if (isPair(r.game)) { renderJgMatches(r); return renderTeacherWatch(r); }
  const ms_ = roundMatches().sort((a, b) => Number(a.id.split("-")[1]) - Number(b.id.split("-")[1]));
  const byes = T.players.filter((p) => p.mt && p.mt.round === r.round && p.mt.bye);
  $("tMatchInfo").textContent = `${r.round}라운드 · ${GAMES[r.game].name} · 한 수 ${r.turnSec || DEFAULT_TURN}초${r.status === "ended" ? " · 끝" : ""}`;
  $("tMatches").innerHTML = ms_.map((m, i) => {
    let st, cls = "";
    const sides = WG.sidesOf(m), done = m.phase === "done";
    const sc = m.scores || { a: m.scoreA, b: m.scoreB };
    if (done) {
      const order = [...sides].sort((x, y) => (sc[y] || 0) - (sc[x] || 0));
      st = "끝 · " + order.map((sd) => `${(m.ranks || {})[sd] || ""}등 <b>${esc(m[sd])}</b>(${sc[sd] || 0})`).join(" · ");
      if (m.forced) st += " · 시간 종료";
      cls = "done";
    } else if (m.phase === "place") st = "말 놓는 중";
    else st = `경기 중 · ${Math.max(1, m.moveNo - WG.placeOrder(m).length + 1)}수째 · ${esc(m[m.turn] || "")} 차례`;
    const ps = sides.map((sd) => `<span class="mc-p side-${sd} ${done && (m.ranks || {})[sd] === 1 ? "win" : ""}">${esc(m[sd])}</span>`).join(`<span class="mc-vs">vs</span>`);
    return `<div class="mc ${cls}${m.id === T.watchId ? " on" : ""}" data-tmid="${m.id}" title="눌러서 이 대결 보기"><span class="mc-no">${i + 1}</span>${ps}<span class="mc-st">${st}</span><span class="mc-eye">👀</span></div>`;
  }).join("") + byes.map((p) => `<div class="mc done bye"><span class="mc-no">🍀</span><span class="mc-p">${esc(p.name)}</span><span class="mc-st">부전승</span></div>`).join("");
  renderTeacherWatch(r);
}

// 선생님: 대결 목록에서 고른 대결을 크게 보기 (학생 관람과 같은 화면, 숨긴 정보는 가림)
const tWallBoard = new WG.WallBoard($("tWatchWall"), {});
function renderTeacherWatch(r) {
  const box = $("tWatch"), m = T.watchId && roundMatches().find((x) => x.id === T.watchId);
  box.classList.toggle("hidden", !m);
  if (!m) { T.watchId = null; return; }
  const no = Number(m.id.split("-")[1]);
  if (isPair(r.game)) {
    $("tWatchTitle").innerHTML = `👀 ${no}번 대결 · ${wvTag(m, "a")} vs ${wvTag(m, "b")}`;
    $("tWatchState").innerHTML = watchState(r.game, m);
    $("tWatchBody").innerHTML = watchHTML(r.game, m);
    $("tWatchBody").classList.remove("hidden"); $("tWatchWallWrap").classList.add("hidden");
    return;
  }
  const sides = WG.sidesOf(m), sc = m.scores || { a: m.scoreA, b: m.scoreB };
  $("tWatchTitle").innerHTML = `👀 ${no}조 · ${sides.map((sd) => wvTag(m, sd)).join(" vs ")}`;
  $("tWatchState").innerHTML = m.phase === "done" ? "끝 · " + [...sides].sort((x, y) => (sc[y] || 0) - (sc[x] || 0)).map((sd) => `${(m.ranks || {})[sd] || ""}등 ${wvName(m, sd)}(${sc[sd] || 0}칸)`).join(" · ")
    : m.phase === "place" ? "말 놓는 중" : `${wvName(m, m.turn)} 차례`;
  $("tWatchBody").classList.add("hidden"); $("tWatchWallWrap").classList.remove("hidden");
  tWallBoard.render(m, null, { active: false, showRegions: m.phase === "done" });
}
$("tMatches").addEventListener("click", (e) => {
  const it = e.target.closest("[data-tmid]");
  if (!it) return;
  T.watchId = T.watchId === it.dataset.tmid ? null : it.dataset.tmid;
  renderTeacher();
  if (T.watchId) $("tWatch").scrollIntoView({ behavior: "smooth", block: "nearest" });
});
$("tWatchClose").addEventListener("click", () => { T.watchId = null; renderTeacher(); });
function renderJgMatches(r) {
  const ms_ = roundMatches().sort((a, b) => Number(a.id.split("-")[1]) - Number(b.id.split("-")[1]));
  const E = PAIR[r.game].E;
  $("tMatchInfo").textContent = `${r.round}라운드 · ${GAMES[r.game].name} · ${r.game === "equation" ? `수식 정하기 ${EQ.WRITE_SEC / 60}분 · 추측 한 차례 ${EQ.GUESS_SEC}초` : r.game === "tiles" ? `한 차례 ${TD.TURN_SEC / 60}분` : `한 ${r.game === "colorlink" ? "차례" : r.game === "davinci" ? "단계" : "수"} ${r.turnSec || DEFAULT_TURN}초`}${r.status === "ended" ? " · 끝" : ""}`;
  $("tMatches").innerHTML = ms_.map((m, i) => {
    let st, cls = "";
    if (m.phase === "done") {
      st = m.winner ? `끝 · 🏆 <b>${esc(m[m.winner])}</b> 승 (${E.WHY_TEXT[m.why] || ""})` : `끝 · 🤝 무승부 (${E.WHY_TEXT[m.why] || ""})`;
      cls = "done";
    } else if (r.game === "equation") st = m.phase === "write" ? `✍️ ${EQ.actorsOf(m).map((sd) => esc(m[sd])).join(", ")} 수식 정하는 중${m.rematch ? ` (재경기 ${m.rematch})` : ""}` : `${m.turnNo}차례 · ${EQ.actorsOf(m).length ? EQ.actorsOf(m).map((sd) => esc(m[sd])).join(", ") + " 추측 중" : "신호 여는 중"}`;
    else if (r.game === "davinci") { const s = NC.stOf(m), op = (sd) => s.rows[NC.other(sd)].filter((x) => x.open).length; st = s.step === "setup" ? "⭐ 별 타일 자리 고르는 중" : `${esc(m[s.turn] || "")} 차례 · 연 타일 ${op("a")} : ${op("b")} · 더미 ${s.pool.length}장`; }
    else if (r.game === "tiles") { const s = TD.stOf(m); st = `${esc(m[s.turn] || "")} 차례 · 남은 타일 ${s.hands.a.length} : ${s.hands.b.length} · 더미 ${s.pool.length}장`; }
    else if (r.game === "colorlink") st = m.phase === "proof" ? `🚫 ${esc(m[m.declarer])} 불가능 선언 → ${esc(m[m.prover])} 증명 중` : `${(m.turnNo || 0) + 1}번째 차례 · ${esc(m[m.turn] || "")} 놓는 중`;
    else if (JG.needArrange(m).length) st = `🃏 ${JG.needArrange(m).map((sd) => esc(m[sd])).join(", ")} 카드 순서 정하는 중`;
    else st = `경기 중 · ${(m.moveNo || 0) + 1}수째 · ${esc(m[m.turn] || "")} 차례`;
    const ps = JG.SIDES.map((sd) => `<span class="mc-p side-${sd} ${m.phase === "done" && m.winner === sd ? "win" : ""}">${esc(m[sd])}</span>`).join(`<span class="mc-vs">vs</span>`);
    return `<div class="mc ${cls}${m.id === T.watchId ? " on" : ""}" data-tmid="${m.id}" title="눌러서 이 대결 보기"><span class="mc-no">${i + 1}</span>${ps}<span class="mc-st">${st}</span><span class="mc-eye">👀</span></div>`;
  }).join("");
}

function renderBigRank() {
  const tab = $("rankOverlay").dataset.tab || "solo";
  const g = T.room && GAMES[T.room.status === "playing" ? T.room.game : T.game];
  const tc = g && g.team ? (T.room.teamCount || 0) : 0;
  $("rankTabs").classList.toggle("hidden", !tc);
  document.querySelectorAll(".rank-tab").forEach((b) => b.classList.toggle("active", b.dataset.rt === (tc ? tab : "solo")));
  const medal = (n) => (n === 1 ? "🥇" : n === 2 ? "🥈" : n === 3 ? "🥉" : n);
  if (tc && tab === "team") {
    $("bigRank").className = "big-rank teams";
    $("bigRank").innerHTML = teamRanking(T.players, tc).map((x) =>
      `<li class="${x.rank <= 3 ? "top" + x.rank : ""}"><span class="no">${medal(x.rank)}</span><span class="nm">${teamLabel(x.t)} <small>${x.n}명</small></span><span class="sc">평균 ${x.avg}점</span></li>`).join("");
    return;
  }
  $("bigRank").className = "big-rank";
  $("bigRank").innerHTML = ranked(T.players.map((p) => ({ ...p }))).map((p) =>
    `<li class="${p.rank <= 3 ? "top" + p.rank : ""}"><span class="no">${medal(p.rank)}</span><span class="big-av">${avHTML(p)}</span><span class="nm">${esc(p.name)}</span><span class="sc">${p.score || 0}점</span></li>`
  ).join("") || "<li>아직 학생이 없어요.</li>";
}

function teacherTick() {
  const r = T.room;
  if (!r || r.status !== "playing") return;
  if (isPair(r.game)) {
    $("tTimer").textContent = "";
    const P = PAIR[r.game], E = P.E;
    for (const m of roundMatches()) {
      if (m.phase === "done") continue;
      const left = pairLeft(m, m.id), acts = E.actorsOf(m);
      const bot = m.bot && acts.includes(m.bot) && P.sec(m) - left > 1.2;   // AI 차례: 1.2초 뒤에 둠
      if (!bot && left > -9) continue;                                     // 두 기기가 다 멈추면 9초 뒤 대신 둠
      const lastTry = T.autoTry.get(m.id) || 0;
      if (Date.now() - lastTry < (bot ? 1500 : 4000)) continue;
      T.autoTry.set(m.id, Date.now());
      const exp = m.step || 0;
      // AI 차례: AI만 둘 수 있으니 바로 저장. 같은 단계에 두 번 바로 저장하지 않게(화면이 아직 안 바뀌었으면 트랜잭션)
      const direct = bot && left > -3 && acts.length === 1 && (T.putStep.get(m.id) ?? -1) < exp;
      if (direct) T.putStep.set(m.id, exp);
      (direct
        ? pairWrite(mRefOf(m.id), m, (x) => P.bot(x, m.bot), true)
        : wgAct(mRefOf(m.id), (x) => ((x.step || 0) !== exp || x.phase === "done" ? null : bot ? P.bot(x, m.bot) : E.randomAction(x))))
        .then((res) => { if (res.err === "permission-denied") toast(`${GAMES[r.game].name} 대결 저장이 보안 규칙에 막혔어요. angels-plan 보안 규칙을 다시 게시해 주세요.`); });
    }
    gradeMatches();
    const ms_ = roundMatches();
    if (ms_.length && ms_.every((m) => m.phase === "done") && T.players.every((p) => playerState(p, r).done)) endRound();
    if (!ms_.length && T.players.every((p) => playerState(p, r).done)) endRound();
    return;
  }
  if (isWG(r.game)) {
    $("tTimer").textContent = "";
    // 두 기기가 다 멈춘 대결은 교사 화면이 대신 둠
    for (const m of roundMatches()) {
      if (m.phase === "done" || turnLeft(m, m.id) > -7) continue;
      const last = T.autoTry.get(m.id) || 0;
      if (Date.now() - last < 4000) continue;
      T.autoTry.set(m.id, Date.now());
      const exp = m.moveNo;
      wgAct(mRefOf(m.id), (x) => (x.moveNo === exp && x.phase !== "done" ? WG.randomAction(x) : null))
        .then((res) => { if (res.err === "permission-denied") toast("벽바둑 대결 저장이 보안 규칙에 막혔어요. angels-plan 규칙을 다시 게시해 주세요."); });
    }
    const ms_ = roundMatches();
    if (ms_.length && ms_.every((m) => m.phase === "done") && T.players.every((p) => playerState(p, r).done)) endRound();
    if (!ms_.length && T.players.every((p) => playerState(p, r).done)) endRound();
    return;
  }
  const end = endAtOf(r);
  const allDone = T.players.length && T.players.every((p) => playerState(p, r).done);
  if (end === null) {   // 제한 시간 없음: 지난 시간 표시, 모두 끝내면 자동 종료(아니면 선생님이 [라운드 끝내기])
    if (!ms(r.startAt)) return;
    $("tTimer").textContent = "⏱ " + fmtTime(elapsedOf(r));
    $("tTimer").classList.remove("warn"); $("tTimer").classList.add("free");
    if (allDone) endRound();
    return;
  }
  const left = (end - now()) / 1000;
  $("tTimer").classList.remove("free");
  $("tTimer").textContent = fmtTime(left);
  $("tTimer").classList.toggle("warn", left <= 10 && left > 0);
  if (now() > end + GRACE_MS + 800) return endRound();
  if (T.players.length && T.players.every((p) => playerState(p, r).done)) endRound();
}

// ----- 울타리치기 채점 -----
function gradePending() {
  const r = T.room;
  if (!r || r.status !== "playing" || !["fence", "cube", "sym", "spot", "flags", "code"].includes(r.game)) return;
  const round = r.round;
  const pend = T.players
    .filter((p) => p.sub && p.sub.round === round && ms(p.sub.at) && !(p.result && p.result.round === round) && !T.graded.has(round + "|" + p.id))
    .sort((a, b) => ms(a.sub.at) - ms(b.sub.at));
  for (const p of pend) {
    T.graded.set(round + "|" + p.id, "pending");
    T.queue = T.queue.then(() => gradeOne(p, round)).catch((e) => { console.error(e); T.graded.delete(round + "|" + p.id); });
  }
}
// 큐브 세기 채점: 맞힌 비율만큼 (다 맞히면 기본 점수 × 배율, 순서 보너스 없음)
function cubeResult(r, answers, round, late) {
  const qs = r.cube.qs, P = pts();
  const n = qs.reduce((a, key, i) => a + (answers[i] !== undefined && Number(answers[i]) === cubeCount(key) ? 1 : 0), 0);
  const perfect = !late && n === qs.length;
  const points = Math.max(P.part, calcPoints(P, n / qs.length, gameMult(r)));
  return { round, game: "cube", correct: perfect, n, total: qs.length, rank: 0, points, reason: perfect ? "ok" : answers.length ? "partial" : "timeout" };
}
// 달라진 그림 찾기 채점: 찾은 비율만큼
function spotResult(r, found, round, late) {
  const total = spotBoxes(spotKey(r)).length, P = pts();
  const n = found.filter((i) => i < total).length;
  const perfect = !late && total > 0 && n >= total;
  const points = Math.max(P.part, calcPoints(P, n / (total || 1), gameMult(r)));
  return { round, game: "spot", correct: perfect, n, total, rank: 0, points, reason: perfect ? "ok" : n ? "partial" : "timeout" };
}
// 만국기 채점: 맞힌 국기 개수 비율만큼, 배율은 만국기 설정(flagMult)
function flagsResult(r, picks, round, late, pid) {
  const n = (r.flags && r.flags.n) || 0, total = n * FLAG_PICK, P = pts();
  const sets = flagScores(r, picks.slice(0, n), pid);
  const got = sets.reduce((a, b) => a + b, 0);
  const perfect = !late && total > 0 && got >= total;
  const points = Math.max(P.part, calcPoints(P, got / (total || 1), gameMult(r)));
  return { round, game: "flags", correct: perfect, n: got, total, sets, rank: 0, points, reason: perfect ? "ok" : got ? "partial" : "timeout" };
}
// 비밀 코드 채점: 푼 문제 수 비율만큼, 못 풀면 참여 점수
function codeResult(r, prog, round, pid) {
  const n = (r.scode && r.scode.n) || 0, P = pts();
  const got = codeSolved(r, prog, pid), all = n > 0 && got >= n;
  const points = got ? Math.max(P.part, calcPoints(P, got / n, gameMult(r))) : P.part;
  return { round, game: "code", correct: all, n: got, total: n, rank: 0, points, reason: all ? "ok" : got ? "partial" : "timeout" };
}
async function gradeOne(p, round) {
  const r = T.room;
  if (!r || r.round !== round) return;
  if (r.game === "code") {
    const result = codeResult(r, codeProg(p, round), round, p.id);
    T.graded.set(round + "|" + p.id, result);
    await updateDoc(pRefOf(p.id), { result, score: increment(result.points), total: increment(result.points) });
    return;
  }
  if (r.game === "flags") {
    const end = endAtOf(r);
    const late = end !== null && ms(p.sub.at) > end + GRACE_MS;
    const result = flagsResult(r, flagProg(p, round).picks, round, late, p.id);
    T.graded.set(round + "|" + p.id, result);
    await updateDoc(pRefOf(p.id), { result, score: increment(result.points), total: increment(result.points) });
    return;
  }
  if (r.game === "spot") {
    const end = endAtOf(r);
    const late = end !== null && ms(p.sub.at) > end + GRACE_MS;
    const result = spotResult(r, spotFound(p, round), round, late);
    T.graded.set(round + "|" + p.id, result);
    await updateDoc(pRefOf(p.id), { result, score: increment(result.points), total: increment(result.points) });
    return;
  }
  if (r.game === "cube") {
    const end = endAtOf(r);
    const late = end !== null && ms(p.sub.at) > end + GRACE_MS;
    const result = cubeResult(r, cubeMyAnswers(p, round), round, late);
    T.graded.set(round + "|" + p.id, result);
    await updateDoc(pRefOf(p.id), { result, score: increment(result.points), total: increment(result.points) });
    return;
  }
  if (r.game === "sym") {
    const end = endAtOf(r);
    const late = end !== null && ms(p.sub.at) > end + GRACE_MS;
    const pz = symPz(r);
    const ok = !late && !!pz && checkSym(pz, decodeState(p.sub.edges, pz.p.length)).ok;
    const points = ok ? calcPoints(pts(), 1, gameMult(r)) : pts().part;
    const result = { round, game: "sym", correct: ok, rank: 0, points, reason: ok ? "ok" : late ? "late" : "wrong" };
    T.graded.set(round + "|" + p.id, result);
    await updateDoc(pRefOf(p.id), { result, score: increment(points), total: increment(points) });
    return;
  }
  const end = endAtOf(r);
  const late = end !== null && ms(p.sub.at) > end + GRACE_MS;
  const ok = !late && checkSolution(r.puzzle.w, r.puzzle.h, r.puzzle.c, decodeEdges(p.sub.edges));
  const points = ok ? calcPoints(pts(), 1, gameMult(r)) : pts().part;
  const result = { round, game: "fence", correct: ok, rank: 0, points, reason: ok ? "ok" : late ? "late" : "wrong" };
  T.graded.set(round + "|" + p.id, result);
  await updateDoc(pRefOf(p.id), { result, score: increment(points), total: increment(points) });
}

// ----- 벽바둑 점수 -----
function wgResult(m, side, round) {
  const P = wgPts(), sides = WG.sidesOf(m);
  const sc = m.scores || { a: m.scoreA || 0, b: m.scoreB || 0 };
  const ranks = m.ranks || WG.ranksOf(sc);
  const o = WG.outcomeOf({ ...m, ranks }, side);
  const others = sides.filter((sd) => sd !== side);
  return { round, game: "wallgo", outcome: o, points: P[o], rank: ranks[side], n: sides.length, my: sc[side] || 0,
    opp: Math.max(...others.map((sd) => sc[sd] || 0)), vs: others.map((sd) => m[sd]).join(", ") };
}
// 1:1 짝 대결 점수: 승리·무승부·패배 (벽바둑과 같은 점수 설정)
function pairResult(game, m, side, round) {
  const E = PAIR[game].E, o = E.outcomeOf(m, side) || "draw";
  return { round, game, outcome: o, points: wgPts()[o], n: 2, vs: m[E.other(side)] || "", why: m.why || "" };
}
const duelSides = (r, m) => (isPair(r.game) ? ["a", "b"].filter((sd) => sd !== m.bot) : WG.sidesOf(m));
const duelResult = (r, m, side, round) => (isPair(r.game) ? pairResult(r.game, m, side, round) : wgResult(m, side, round));
function gradeMatches() {
  const r = T.room;
  if (!r || r.status !== "playing" || !isDuel(r.game)) return;
  const round = r.round;
  for (const m of roundMatches()) {
    if (m.phase !== "done") continue;
    for (const side of duelSides(r, m)) {
      const name = m[side], key = round + "|" + name;
      const p = T.players.find((x) => x.id === name);
      if (!p || (p.result && p.result.round === round) || T.graded.has(key)) continue;
      const result = duelResult(r, m, side, round);
      T.graded.set(key, result);
      T.queue = T.queue.then(() => updateDoc(pRefOf(name), { result, score: increment(result.points), total: increment(result.points) }))
        .catch((e) => { console.error(e); T.graded.delete(key); });
    }
  }
}

async function endRound() {
  const r = T.room;
  if (T.ending || !r || r.status !== "playing") return;
  T.ending = true;
  try {
    const round = r.round;
    const batch = writeBatch(db);
    if (isDuel(r.game)) {
      gradeMatches();
      await T.queue;
      for (const m of roundMatches()) {
        let mm = m;
        if (m.phase !== "done") { const f = isPair(r.game) ? PAIR[r.game].E.forceFinish(m) : WG.forceFinish(m); batch.update(mRefOf(m.id), { ...f, endedAt: now() }); mm = { ...m, ...f }; }
        for (const side of duelSides(r, mm)) {
          const name = mm[side], key = round + "|" + name;
          const p = T.players.find((x) => x.id === name);
          if (!p || (p.result && p.result.round === round) || T.graded.has(key)) continue;
          const result = duelResult(r, mm, side, round);
          T.graded.set(key, result);
          batch.update(pRefOf(name), { result, score: increment(result.points), total: increment(result.points) });
        }
      }
    } else {
      gradePending();
      await T.queue;
      T.players.forEach((p) => {
        const has = (p.result && p.result.round === round) || T.graded.has(round + "|" + p.id);
        const sub = p.sub && p.sub.round === round;
        if (has || sub) return;
        // 이번 판에 아무 진행 기록이 없는 학생(결석·안 함)은 참여 점수 없이 0점
        if (!joinedRound(p, round)) {
          const result = { round, game: r.game, correct: false, rank: 0, points: 0, reason: "absent" };
          T.graded.set(round + "|" + p.id, result);
          batch.update(pRefOf(p.id), { result });
          return;
        }
        if (r.game === "code") {
          const result = codeResult(r, codeProg(p, round), round, p.id);
          T.graded.set(round + "|" + p.id, result);
          batch.update(pRefOf(p.id), { result, score: increment(result.points), total: increment(result.points) });
        } else if (r.game === "flags") {
          const result = flagsResult(r, flagProg(p, round).picks, round, true, p.id);
          T.graded.set(round + "|" + p.id, result);
          batch.update(pRefOf(p.id), { result, score: increment(result.points), total: increment(result.points) });
        } else if (r.game === "spot") {
          const result = spotResult(r, spotFound(p, round), round, true);
          T.graded.set(round + "|" + p.id, result);
          batch.update(pRefOf(p.id), { result, score: increment(result.points), total: increment(result.points) });
        } else if (r.game === "cube") {
          const result = cubeResult(r, cubeMyAnswers(p, round), round, true);
          T.graded.set(round + "|" + p.id, result);
          batch.update(pRefOf(p.id), { result, score: increment(result.points), total: increment(result.points) });
        } else {
          const pp = pts().part;
          batch.update(pRefOf(p.id), { result: { round, game: r.game, correct: false, rank: 0, points: pp, reason: "timeout" }, score: increment(pp), total: increment(pp) });
        }
      });
    }
    batch.update(T.roomRef, { status: "ended", endedAt: serverTimestamp() });
    await batch.commit();
  } catch (e) {
    console.error(e); toast("라운드를 끝내지 못했어요. 다시 눌러 주세요.");
  } finally { T.ending = false; }
}

async function startFence() {
  const r = T.room;
  const lv = T.sel, L = PUZZLES[lv - 1];
  const used = (r.used && r.used["L" + lv]) || [];
  let cand = L.puzzles.map((_, i) => i).filter((i) => !used.includes(i));
  const reset = !cand.length;
  if (reset) cand = L.puzzles.map((_, i) => i);
  const pid = cand[Math.floor(Math.random() * cand.length)];
  await updateDoc(T.roomRef, {
    status: "playing", lvm: lvMult("fence"), game: "fence", round: (r.round || 0) + 1, level: lv, pid,
    puzzle: { w: L.w, h: L.h, c: L.puzzles[pid].c },
    startAt: serverTimestamp(), duration: times()[lv - 1], explain: deleteField(),
    [`used.L${lv}`]: reset ? [pid] : arrayUnion(pid)
  });
}

async function startSym() {
  const r = T.room;
  const lv = T.ssel, L = SYM.levels[lv - 1];
  const used = (r.used && r.used["S" + lv]) || [];
  let cand = L.puzzles.map((_, i) => i).filter((i) => !used.includes(i));
  const reset = !cand.length;
  if (reset) cand = L.puzzles.map((_, i) => i);
  const pick = cand[Math.floor(Math.random() * cand.length)];
  await updateDoc(T.roomRef, {
    status: "playing", lvm: lvMult("sym"), game: "sym", round: (r.round || 0) + 1, level: lv, sym: { lv, i: pick },
    startAt: serverTimestamp(), duration: stimes()[lv - 1], explain: deleteField(),
    [`used.S${lv}`]: reset ? [pick] : arrayUnion(pick)
  });
}
// 만국기 설정(방 문서 flagCfg): 세트 수 n(1~5), 국기 하나 보는 시간 sec(1~3초, 0.5초씩), 보여 주는 횟수 reps(1~3번), 비슷한 국기 trap(1~3)
// 예전 설정(reps 없음)은 데블스 플랜 규칙(1.5초 × 3번)으로 바꿔 읽음
const flagCfg = () => { const c = { ...((T.room && T.room.flagCfg) || {}) }; if (!("reps" in c)) { delete c.sec; } return { ...DEFAULT_FLAGCFG, ...c }; };
const flagDuration = (F) => Math.ceil(flagTimes(F).total);
function changeFlagCfg(k, d) {
  const F = flagCfg();
  const lim = { n: [1, 5], sec: [1, 3], reps: [1, 3], pick: [30, 300], trap: [1, 3] }[k];
  const step = k === "sec" ? 0.5 : k === "pick" ? 30 : 1;
  F[k] = d === "set" ? F[k] : Math.min(lim[1], Math.max(lim[0], Math.round((F[k] + d * step) * 2) / 2));
  updateDoc(T.roomRef, { flagCfg: F }).catch(() => toast("바꾸지 못했어요."));
}
// 개인전 문제(만국기·비밀 코드): 모두 같은 문제(true) / 학생마다 다른 문제(false, 처음 값). 방 문서 qSame
// 어느 쪽이든 난이도를 맞춰 고름(학생마다 다를 때는 학생끼리, 한 판에 여러 문제면 문제끼리 비슷하게)
const qSame = () => !!(T.room && T.room.qSame);
function qSameHTML(playing) {
  const on = qSame();
  return `<span>🧩 문제</span><button class="btn small ${on ? "primary" : "ghost"}" data-qsame="1" type="button" ${playing ? "disabled" : ""}>모두 같은 문제</button><button class="btn small ${on ? "ghost" : "primary"}" data-qsame="0" type="button" ${playing ? "disabled" : ""}>학생마다 다른 문제</button>`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-qsame]");
  if (!b || b.disabled || !T.roomRef) return;
  updateDoc(T.roomRef, { qSame: b.dataset.qsame === "1" }).catch(() => toast("바꾸지 못했어요."));
});
async function startFlags() {
  const r = T.room, F = flagCfg();
  const seed = Math.random().toString(36).slice(2, 10);   // 학생마다 다른 문제를 만드는 씨앗(학생 id와 섞어 씀)
  await updateDoc(T.roomRef, {
    status: "playing", lvm: lvMult("flags"), game: "flags", round: (r.round || 0) + 1, level: F.trap,
    flags: { n: F.n, sec: F.sec, reps: F.reps, pick: F.pick, trap: F.trap, seed, same: qSame(), bal: 1 },
    startAt: serverTimestamp(), duration: flagDuration(F), explain: deleteField()
  });
}
// 비밀 코드 설정(방 문서 codeCfg): 단계 lv(1~5), 문제 수 n(1~5), 한 문제 시간 sec(60~600초, 30초씩)
const codeCfg = () => ({ ...DEFAULT_CODECFG, ...((T.room && T.room.codeCfg) || {}) });
function changeCodeCfg(k, v) {
  const D = codeCfg();
  const lim = { lv: [1, CODE_LEVELS.length], n: [1, 5], sec: [60, 600] }[k];
  D[k] = Math.min(lim[1], Math.max(lim[0], v));
  updateDoc(T.roomRef, { codeCfg: D }).catch(() => toast("바꾸지 못했어요."));
}
async function startCode() {
  const r = T.room, D = codeCfg();
  const seed = Math.random().toString(36).slice(2, 10);   // 학생 id와 섞어서 학생마다 다른 문제
  await updateDoc(T.roomRef, {
    status: "playing", lvm: lvMult("code"), game: "code", round: (r.round || 0) + 1, level: D.lv,
    scode: { lv: D.lv, n: D.n, sec: D.sec, seed, pool: 1, same: qSame(), bal: 1 },
    startAt: serverTimestamp(), duration: D.n * D.sec, explain: deleteField()
  });
}
async function startSpot() {
  const r = T.room;
  const lv = T.psel, L = SPOT_LEVELS[lv - 1];
  const used = (r.used && r.used["P" + lv]) || [];
  let cand = L.keys.filter((k) => !used.includes(k));
  const reset = !cand.length;
  if (reset) cand = [...L.keys];
  const k = cand[Math.floor(Math.random() * cand.length)];
  await updateDoc(T.roomRef, {
    // duration = 외우는 시간 + 빈 화면 2초 + 찾는 시간 (찾는 시간 제한이 없으면 0)
    status: "playing", lvm: lvMult("spot"), game: "spot", round: (r.round || 0) + 1, level: lv, spot: { lv, k, mem: pmems()[lv - 1] },
    startAt: serverTimestamp(), duration: ptimes()[lv - 1] > 0 ? pmems()[lv - 1] + SPOT_GAP + ptimes()[lv - 1] : 0, explain: deleteField(),
    [`used.P${lv}`]: reset ? [k] : arrayUnion(k)
  });
}
async function startCube() {
  const r = T.room;
  const lv = T.csel, L = CUBES[lv - 1];
  const used = (r.used && r.used["C" + lv]) || [];
  let cand = L.puzzles.map((_, i) => i).filter((i) => !used.includes(i));
  const N = cubeN();
  const reset = cand.length < N;
  if (reset) cand = L.puzzles.map((_, i) => i);
  for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
  // 한 판 문제들은 되도록 답(큐브 개수)이 서로 다르게, 앞 판에서 나온 답도 되도록 피함
  if (!reset) { const before = new Set(used.map((i) => cubeCount(L.puzzles[i]))); cand.sort((x, y) => before.has(cubeCount(L.puzzles[x])) - before.has(cubeCount(L.puzzles[y]))); }
  const pick = [], got = new Set();
  for (const i of cand) { if (pick.length >= N) break; const n = cubeCount(L.puzzles[i]); if (!got.has(n)) { got.add(n); pick.push(i); } }
  for (const i of cand) { if (pick.length >= N) break; if (!pick.includes(i)) pick.push(i); }
  await updateDoc(T.roomRef, {
    status: "playing", lvm: lvMult("cube"), game: "cube", round: (r.round || 0) + 1, level: lv,
    cube: { lv, qs: pick.map((i) => L.puzzles[i]) },
    startAt: serverTimestamp(), duration: ctimes()[lv - 1], explain: deleteField(),
    [`used.C${lv}`]: reset ? pick : arrayUnion(...pick)
  });
}

// 정한 인원(2~4명)에 가깝게, 부전승 없이 모두 2~4명 조로 나누기
function makeGroups(list, k) {
  const n = list.length;
  if (n < 2) return [];
  let g = Math.round(n / k);
  g = Math.max(g, Math.ceil(n / 4));
  g = Math.max(1, Math.min(g, Math.floor(n / 2)));
  const base = Math.floor(n / g), extra = n % g, groups = [];
  let i = 0;
  for (let j = 0; j < g; j++) { const sz = base + (j < extra ? 1 : 0); groups.push(list.slice(i, i + sz)); i += sz; }
  return groups;
}
const wgSize = () => { const v = T.room && T.room.wgSize; return v >= 2 && v <= 4 ? v : 2; };
async function startWallgo() {
  const r = T.room;
  const list = [...T.players];
  if (list.length < 2) return toast("벽바둑은 2명 이상 들어와야 시작할 수 있어요.");
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  const round = (r.round || 0) + 1, sec = turnSec(), size = wgSize();
  const batch = writeBatch(db);
  makeGroups(list, size).forEach((grp, gi) => {
    const id = `${round}-${gi + 1}`, m = newWG(T.game, grp.length, { round, turnSec: sec });
    m.sides.forEach((sd, k) => {
      m[sd] = grp[k].id;
      batch.update(pRefOf(grp[k].id), { mt: { round, id, side: sd } });
    });
    batch.set(mRefOf(id), m);
  });
  batch.update(T.roomRef, { status: "playing", lvm: lvMult(T.game), game: T.game, round, startAt: serverTimestamp(), turnSec: sec, wgSize: size, explain: deleteField() });
  await batch.commit();
}

// 컬러 링크 판 크기(방 설정): 7×7 빈 판(기본) / 9×9 고정 말 X·Y
const clSize = () => (T.room && T.room.clSize === 9 ? 9 : 7);
$("clSizeBtns").addEventListener("click", (e) => {
  const b = e.target.closest("[data-clsz]");
  if (!b || !T.roomRef) return;
  updateDoc(T.roomRef, { clSize: Number(b.dataset.clsz) }).catch((err) => toast("저장하지 못했어요: " + err.message));
});
// 1:1 짝 정하기: 오늘(오늘 점수를 새로 시작한 뒤) 1:1 대결 게임에서 이미 만난 짝은 되도록 피함
//   모두가 서로 한 번씩 만나면(한 바퀴) 다시 처음부터 — 만난 횟수가 적은 짝을 먼저 고르므로 저절로 그렇게 됨
//   짝이 홀수일 때 AI와 하는 학생도 AI와 덜 해 본 학생부터
function pairHistory(ids) {
  const met = new Map(), ai = new Map(), key = (x, y) => (x < y ? x + "|" + y : y + "|" + x);
  // 방 문서 pairLog: "가온|나래,~|다솜" (~ = AI와 대결)
  for (const e of String((T.room && T.room.pairLog) || "").split(",")) {
    const [x, y] = e.split("|");
    if (!x || !y) continue;
    if (x === "~") ai.set(y, (ai.get(y) || 0) + 1);
    else met.set(key(x, y), (met.get(key(x, y)) || 0) + 1);
  }
  return { met: (x, y) => met.get(key(x, y)) || 0, ai: (x) => ai.get(x) || 0 };
}
const E_other = (sd) => (sd === "a" ? "b" : "a");
// list(학생 id) → [[id, id], …, [id]] (마지막 한 명은 AI와)
function planPairs(ids) {
  const H = pairHistory(ids), n = ids.length;
  const cost = (order) => {
    let c = 0;
    for (let i = 0; i + 1 < n; i += 2) { const k = H.met(order[i], order[i + 1]); c += k * k * 100 + k; }
    if (n % 2) c += H.ai(order[n - 1]) * 50;
    return c;
  };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let best = null, bestC = Infinity;
  for (let t = 0; t < 300 && bestC > 0; t++) {
    const o = shuffle([...ids]);
    let c = cost(o), better = true;
    while (better) {   // 두 학생 자리 바꾸기로 더 나아지면 계속
      better = false;
      for (let i = 0; i < n && !better; i++) for (let j = i + 1; j < n; j++) {
        if ((i >> 1) === (j >> 1)) continue;
        [o[i], o[j]] = [o[j], o[i]];
        const c2 = cost(o);
        if (c2 < c) { c = c2; better = true; break; }
        [o[i], o[j]] = [o[j], o[i]];
      }
    }
    if (c < bestC) { bestC = c; best = [...o]; }
  }
  const out = [];
  for (let i = 0; i < n; i += 2) out.push(best.slice(i, i + 2));
  return out;
}
// 1:1 짝 대결(카드 장기·컬러 링크 등): 2명씩 짝(이미 만난 짝은 되도록 피함), 한 명이 남으면 AI와 대결
async function startPairs(game) {
  const E = PAIR[game].E;
  const r = T.room;
  if (!T.players.length) return toast("학생이 들어와야 시작할 수 있어요.");
  const byId = new Map(T.players.map((p) => [p.id, p]));
  const list = planPairs(T.players.map((p) => p.id)).flat().map((id) => byId.get(id));
  const round = (r.round || 0) + 1, sec = turnSec(), log = [];
  const batch = writeBatch(db);
  for (let gi = 0; gi * 2 < list.length; gi++) {
    const extra = game === "colorlink" ? { size: clSize() } : {};
    const pair = list.slice(gi * 2, gi * 2 + 2), id = `${round}-${gi + 1}`, m = E.newMatch({ round, turnSec: sec, ...extra });
    if (pair.length === 1) {   // 짝 없는 학생: AI와 (AI 자리는 무작위)
      const bot = Math.random() < 0.5 ? "a" : "b", me = E.other(bot);
      m[bot] = JG_AI; m.bot = bot; m[me] = pair[0].id;
      batch.update(pRefOf(pair[0].id), { mt: { round, id, side: me } });
    } else ["a", "b"].forEach((sd, k) => { m[sd] = pair[k].id; batch.update(pRefOf(pair[k].id), { mt: { round, id, side: sd } }); });
    log.push(pair.length === 1 ? `~|${pair[0].id}` : `${pair[0].id}|${pair[1].id}`);
    batch.set(mRefOf(id), m);
  }
  const pairLog = [r.pairLog, ...log].filter(Boolean).join(",");
  batch.update(T.roomRef, { status: "playing", lvm: lvMult(game), game, round, startAt: serverTimestamp(), turnSec: sec, pairLog, ...(game === "colorlink" ? { clSize: clSize() } : {}), explain: deleteField() });
  await batch.commit();
}

async function startRound() {
  const r = T.room;
  if (!r || r.status === "playing") return;
  $("startBtn").disabled = true;
  try { if (isWG(T.game)) await startWallgo(); else if (isPair(T.game)) await startPairs(T.game); else if (T.game === "cube") await startCube(); else if (T.game === "sym") await startSym(); else if (T.game === "spot") await startSpot(); else if (T.game === "flags") await startFlags(); else if (T.game === "code") await startCode(); else await startFence(); }
  catch (e) { console.error(e); toast("시작하지 못했어요. 다시 눌러 주세요."); }
  finally { $("startBtn").disabled = false; }
}

// ----- 교사 버튼 -----
$("gameOnBtn").addEventListener("click", () => $("gameOnBox").classList.toggle("hidden"));
// 관리자만(보안 규칙에서도 settings는 관리자만 쓸 수 있음)
function savePrac(on, n) {
  if (T.role !== "admin") return;
  setDoc(doc(db, "settings", "practice"), { on, n, at: serverTimestamp() }).catch((e) => { console.error(e); pracCfgKey = null; renderPracCfg(); toast("바꾸지 못했어요. 관리자로 입장했는지 확인해 주세요."); });
}
$("lvmRows").addEventListener("change", (e) => {
  const lv = Number(e.target.dataset.lvm);
  if (!lv || T.role !== "admin") return;
  const m = { ...lvmSet, [lv]: Number(e.target.value) };
  setDoc(doc(db, "settings", "levelpts"), { m1: m[1], m2: m[2], m3: m[3], at: serverTimestamp() }).catch((err) => { console.error(err); renderLvm(); toast("바꾸지 못했어요. 관리자로 입장했는지 확인해 주세요."); });
});
$("sndBox").addEventListener("click", (e) => {
  const b = e.target.closest("[data-snd]"), t = e.target.closest("[data-sndtest]");
  if (t) return chime(t.dataset.sndtest);
  if (!b || T.role !== "admin" || b.dataset.snd === sndMode) return;
  setDoc(doc(db, "settings", "sound"), { mode: b.dataset.snd, at: serverTimestamp() }).catch((err) => { console.error(err); toast("바꾸지 못했어요. 관리자로 입장했는지 확인해 주세요."); });
});
$("pracCfgBox").addEventListener("click", (e) => {
  const b = e.target.closest("[data-pracon]");
  if (b && (b.dataset.pracon === "1") !== pracSet.on) savePrac(b.dataset.pracon === "1", pracSet.n);
});
$("pracCfgBox").addEventListener("change", (e) => {
  const x = e.target;
  if (x.value === "") return;
  const v = Number(x.value), n = { ...pracSet.n };
  if (x.dataset.pracall) PRAC.forEach(([, , games]) => { n[games[0]] = v; });
  else if (x.dataset.prack) n[x.dataset.prack] = v;
  else return;
  savePrac(pracSet.on, n);
});
$("gameOnBtns").addEventListener("click", (e) => {
  const b = e.target.closest("[data-gon]");
  if (!b || b.disabled || !T.room) return;
  const id = b.dataset.gon, off = new Set(Array.isArray(T.room.off) ? T.room.off : []);
  if (off.has(id)) off.delete(id);
  else {
    if (onGames(T.room).length <= 1) return toast("게임을 하나는 켜 두어야 해요.");
    off.add(id);
  }
  updateDoc(T.roomRef, { off: [...off] }).catch(() => toast("바꾸지 못했어요."));
});
$("gameTabs").addEventListener("click", (e) => {
  const b = e.target.closest("[data-game]");
  if (!b || b.disabled || GD.noClick) return;
  T.game = b.dataset.game; renderTeacher();
});
$("levelBtns").addEventListener("click", (e) => {
  const b = e.target.closest("[data-lv]");
  if (!b || b.disabled) return;
  T.sel = Number(b.dataset.lv); renderTeacher();
});
function changeTime(d) {
  const arr = [...times()];
  arr[T.sel - 1] = Math.min(1800, Math.max(30, arr[T.sel - 1] + d));
  updateDoc(T.roomRef, { times: arr }).catch(() => toast("시간을 바꾸지 못했어요."));
}
$("timeMinus").addEventListener("click", () => changeTime(-30));
$("cubeLevelBtns").addEventListener("click", (e) => {
  const b = e.target.closest("[data-clv]");
  if (!b || b.disabled) return;
  T.csel = Number(b.dataset.clv); renderTeacher();
});
function changeCTime(d) {
  const arr = [...ctimes()];
  const cur = arr[T.csel - 1];
  arr[T.csel - 1] = d === "free" ? (cur > 0 ? 0 : DEFAULT_CTIMES[T.csel - 1])
    : !(cur > 0) ? DEFAULT_CTIMES[T.csel - 1] : Math.min(900, Math.max(20, cur + d));
  updateDoc(T.roomRef, { ctimes: arr }).catch(() => toast("시간을 바꾸지 못했어요."));
}
$("ctimeMinus").addEventListener("click", () => changeCTime(-10));
$("ctimePlus").addEventListener("click", () => changeCTime(10));
$("ctimeFree").addEventListener("click", () => changeCTime("free"));
// 큐브 세기 한 판 문제 수: 바꾸면 단계마다 제한 시간도 같은 비율로(10초 단위, 시간 제한 없음은 그대로)
const cubeN = () => { const v = T.room && T.room.cubeN; return v >= 1 && v <= 10 ? v : CUBE_Q; };
function changeCubeN(d) {
  const old = cubeN(), n = Math.min(10, Math.max(1, old + d));
  if (n === old) return;
  const ct = ctimes().map((t) => (t > 0 ? Math.max(10, Math.round((t * n) / old / 10) * 10) : t));
  updateDoc(T.roomRef, { cubeN: n, ctimes: ct }).catch(() => toast("바꾸지 못했어요."));
}
$("cubeNMinus").addEventListener("click", () => changeCubeN(-1));
$("cubeNPlus").addEventListener("click", () => changeCubeN(1));
$("symLevelBtns").addEventListener("click", (e) => {
  const b = e.target.closest("[data-slv]");
  if (!b || b.disabled) return;
  T.ssel = Number(b.dataset.slv); renderTeacher();
});
function changeSTime(d) {
  const arr = [...stimes()], i = T.ssel - 1, cur = arr[i];
  arr[i] = d === "free" ? (cur > 0 ? 0 : DEFAULT_STIMES[i]) : !(cur > 0) ? DEFAULT_STIMES[i] : Math.min(900, Math.max(20, cur + d));
  updateDoc(T.roomRef, { stimes: arr }).catch(() => toast("시간을 바꾸지 못했어요."));
}
$("stimeMinus").addEventListener("click", () => changeSTime(-30));
$("stimePlus").addEventListener("click", () => changeSTime(30));
$("stimeFree").addEventListener("click", () => changeSTime("free"));
const tSymBoard = new SymBoard($("tSym"));
const tSpotGame = new SpotGame($("tSpot"), { wrongWait: 0 });
$("spotLevelBtns").addEventListener("click", (e) => {
  const b = e.target.closest("[data-plv]");
  if (!b || b.disabled) return;
  T.psel = Number(b.dataset.plv); renderTeacher();
  const L = SPOT_LEVELS[T.psel - 1]; if (L) L.keys.forEach(preloadSpot);
});
function changePTime(d) {
  const arr = [...ptimes()], i = T.psel - 1, cur = arr[i];
  arr[i] = d === "free" ? (cur > 0 ? 0 : DEFAULT_PTIMES[i]) : !(cur > 0) ? DEFAULT_PTIMES[i] : Math.min(900, Math.max(20, cur + d));
  updateDoc(T.roomRef, { ptimes: arr }).catch(() => toast("시간을 바꾸지 못했어요."));
}
function changePMem(d) {
  const arr = [...pmems()], i = T.psel - 1;
  arr[i] = Math.min(120, Math.max(5, arr[i] + d));
  updateDoc(T.roomRef, { pmem: arr }).catch(() => toast("시간을 바꾸지 못했어요."));
}
$("pmemMinus").addEventListener("click", () => changePMem(-5));
$("fgNMinus").addEventListener("click", () => changeFlagCfg("n", -1));
$("fgNPlus").addEventListener("click", () => changeFlagCfg("n", 1));
$("fgSecMinus").addEventListener("click", () => changeFlagCfg("sec", -1));
$("fgSecPlus").addEventListener("click", () => changeFlagCfg("sec", 1));
$("fgRepsMinus").addEventListener("click", () => changeFlagCfg("reps", -1));
$("fgRepsPlus").addEventListener("click", () => changeFlagCfg("reps", 1));
$("fgPickMinus").addEventListener("click", () => changeFlagCfg("pick", -1));
$("fgPickPlus").addEventListener("click", () => changeFlagCfg("pick", 1));
$("codeLevelBtns").addEventListener("click", (e) => { const b = e.target.closest("[data-cdlv]"); if (b && !b.disabled) changeCodeCfg("lv", Number(b.dataset.cdlv)); });
$("cdNMinus").addEventListener("click", () => changeCodeCfg("n", codeCfg().n - 1));
$("cdNPlus").addEventListener("click", () => changeCodeCfg("n", codeCfg().n + 1));
$("cdSecMinus").addEventListener("click", () => changeCodeCfg("sec", codeCfg().sec - 30));
$("cdSecPlus").addEventListener("click", () => changeCodeCfg("sec", codeCfg().sec + 30));
function codeTeacherAns(r) {
  const list = T.players;
  if (!list.length) return `<p class="hint">학생이 없어요.</p>`;
  if (!list.some((p) => p.id === T.cdView)) T.cdView = list[0].id;
  const p = list.find((x) => x.id === T.cdView);
  const opts = list.map((x) => `<option value="${esc(x.id)}" ${x.id === T.cdView ? "selected" : ""}>${esc(x.name || x.id)}</option>`).join("");
  return `<label class="fg-who">학생 고르기 <select id="cdWho">${opts}</select></label>` + codeReviewHTML(r, codeProg(p, r.round), p.id);
}
$("tCodeView").addEventListener("change", (e) => { if (e.target.id === "cdWho") { T.cdView = e.target.value; renderTeacher(); } });
// 선생님 정답 보기: 학생마다 문제가 다르므로 학생을 골라서 봄
function flagTeacherAns(r) {
  const list = T.players;
  if (!flagSync(r)) return flagSets(r, "").map((st, i) => flagReviewHTML(st, null, i)).join("");
  if (!list.length) return `<p class="hint">학생이 없어요.</p>`;
  if (!list.some((p) => p.id === T.fgView)) T.fgView = list[0].id;
  const p = list.find((x) => x.id === T.fgView), pk = flagProg(p, r.round).picks;
  const opts = list.map((x) => `<option value="${esc(x.id)}" ${x.id === T.fgView ? "selected" : ""}>${esc(x.name || x.id)}</option>`).join("");
  return `<label class="fg-who">학생 고르기 <select id="fgWho">${opts}</select></label>` + flagTableHTML(p, r.flags.n, flagScores(r, pk, p.id)) +
    flagSets(r, p.id).map((st, i) => flagReviewHTML(st, pk[i] || [], i)).join("");
}
$("tFlags").addEventListener("change", (e) => { if (e.target.id === "fgWho") { T.fgView = e.target.value; renderTeacher(); } });
$("fgTrapBtns").addEventListener("click", (e) => { const b = e.target.closest("[data-trap]"); if (b && !b.disabled) changeFlagCfg("trap", Number(b.dataset.trap) - flagCfg().trap); });
$("pmemPlus").addEventListener("click", () => changePMem(5));
$("ptimeMinus").addEventListener("click", () => changePTime(-30));
$("ptimePlus").addEventListener("click", () => changePTime(30));
$("ptimeFree").addEventListener("click", () => changePTime("free"));
$("timePlus").addEventListener("click", () => changeTime(30));
function changeTurn(d) {
  updateDoc(T.roomRef, { turnSec: Math.min(120, Math.max(10, turnSec() + d)) }).catch(() => toast("시간을 바꾸지 못했어요."));
}
$("turnMinus").addEventListener("click", () => changeTurn(-5));
$("wgSizeBtns").addEventListener("click", (e) => {
  const b = e.target.closest("[data-wgsize]");
  if (!b || b.disabled) return;
  updateDoc(T.roomRef, { wgSize: Number(b.dataset.wgsize) }).catch(() => toast("인원을 바꾸지 못했어요."));
});
$("turnPlus").addEventListener("click", () => changeTurn(5));
$("startBtn").addEventListener("click", startRound);
$("explainBtn").addEventListener("click", () => {
  if (!T.room || T.room.status === "playing") return;
  updateDoc(T.roomRef, { explain: { game: T.game, step: 0 } }).catch(() => toast("설명을 시작하지 못했어요."));
});
function exGo(d) {
  const ex = T.room && T.room.explain;
  if (!ex) return;
  const n = EXPLAIN[ex.game].length, step = (ex.step || 0) + d;
  if (step >= n) return exStop();
  updateDoc(T.roomRef, { "explain.step": Math.max(0, step) }).catch(() => toast("넘기지 못했어요."));
}
function exStop() { updateDoc(T.roomRef, { explain: deleteField() }).catch(() => toast("설명을 끝내지 못했어요.")); }
function exLocal(d) {
  const n = EXPLAIN[EXM.game].length, step = EXM.step + d;
  if (step >= n) return hideExplain();
  EXM.step = Math.max(0, step);
  drawExplain(EXM.game, EXM.step, ST.room);
}
$("exPrev").addEventListener("click", () => (EXM.mode === "local" ? exLocal(-1) : exGo(-1)));
$("exNext").addEventListener("click", () => (EXM.mode === "local" ? exLocal(1) : exGo(1)));
$("exEnd").addEventListener("click", () => (EXM.mode === "local" ? hideExplain() : exStop()));
document.querySelectorAll("[data-how]").forEach((b) => b.addEventListener("click", () => openHowTo(b.dataset.how)));
$("endBtn").addEventListener("click", async () => {
  const msg = T.room && isWG(T.room.game)
    ? "지금 라운드를 끝낼까요?\n아직 끝나지 않은 대결은 지금까지 만든 땅 넓이로 승부를 정해요."
    : T.room && T.room.game === "tiles"
      ? "지금 라운드를 끝낼까요?\n아직 끝나지 않은 대결은 남은 타일 합이 작은 학생이 이겨요."
    : T.room && T.room.game === "davinci"
      ? "지금 라운드를 끝낼까요?\n아직 끝나지 않은 대결은 상대 타일을 더 많이 연 학생이 이겨요."
    : T.room && isPair(T.room.game)
      ? "지금 라운드를 끝낼까요?\n아직 끝나지 않은 대결은 무승부로 해요."
    : T.room && T.room.game === "cube"
      ? "지금 라운드를 끝낼까요?\n다 풀지 못한 학생은 지금까지 푼 문제만 채점해요."
      : T.room && T.room.game === "spot"
        ? "지금 라운드를 끝낼까요?\n다 찾지 못한 학생은 지금까지 찾은 곳만큼 점수를 받아요."
      : T.room && T.room.game === "flags"
        ? "지금 라운드를 끝낼까요?\n모든 세트를 끝내지 못한 학생은 끝낸 세트까지만 점수를 받아요."
      : T.room && T.room.game === "code"
        ? "지금 라운드를 끝낼까요?\n다 풀지 못한 학생은 지금까지 푼 문제 수만큼 점수를 받아요."
      : "지금 라운드를 끝낼까요?\n아직 제출하지 않은 학생은 0점이에요.";
  if (await confirmBox(msg, "끝내기")) endRound();
});
$("answerBtn").addEventListener("click", () => {
  const r = T.room;
  if (r && (r.game === "cube" || r.game === "sym" || r.game === "spot" || r.game === "flags" || r.game === "code")) { T.answer = !T.answer; renderTeacher(); return; }
  if (!r || !r.puzzle) return;
  const ans = answerOf(r);
  if (!ans) return toast("이 라운드의 정답을 찾을 수 없어요.");
  T.answer = !T.answer;
  tBoard.showAnswer(T.answer ? ans : null);
  renderTeacher();
});
$("tPlayers").addEventListener("click", async (e) => {
  const tb = e.target.closest("[data-team]");
  if (tb) {
    const tc = (T.room && T.room.teamCount) || 0;
    const p = T.players.find((x) => x.id === tb.dataset.team);
    const next = (teamOf(p, tc) % tc) + 1;
    updateDoc(pRefOf(tb.dataset.team), { team: next }).catch(() => toast("팀을 바꾸지 못했어요."));
    return;
  }
  const b = e.target.closest("[data-kick]");
  if (!b) return;
  const id = b.dataset.kick;
  if (await confirmBox(`${id} 학생을 방에서 내보낼까요?\n점수도 함께 지워져요.`, "내보내기")) deleteDoc(pRefOf(id)).catch(() => toast("내보내지 못했어요."));
});
// 팀
$("teamCountBtns").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tc]");
  if (!b) return;
  updateDoc(T.roomRef, { teamCount: Number(b.dataset.tc) }).catch(() => toast("팀 수를 바꾸지 못했어요."));
});
$("teamSplitBtn").addEventListener("click", async () => {
  const tc = (T.room && T.room.teamCount) || 0;
  if (!tc || !T.players.length) return toast("학생이 들어온 뒤에 나눌 수 있어요.");
  if (T.players.some((p) => teamOf(p, tc)) && !(await confirmBox(`지금 팀을 지우고 ${tc}팀으로 다시 나눌까요?`, "다시 나누기"))) return;
  const list = [...T.players];
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  const batch = writeBatch(db);
  list.forEach((p, i) => batch.update(pRefOf(p.id), { team: (i % tc) + 1 }));
  try { await batch.commit(); toast(`${tc}팀으로 나눴어요.`); } catch (e) { toast("팀을 나누지 못했어요."); }
});
// 순위판
$("tRankBtn").addEventListener("click", () => { renderBigRank(); $("rankOverlay").classList.remove("hidden"); });
$("rankClose").addEventListener("click", () => $("rankOverlay").classList.add("hidden"));
$("rankTabs").addEventListener("click", (e) => {
  const b = e.target.closest("[data-rt]");
  if (!b) return;
  $("rankOverlay").dataset.tab = b.dataset.rt; renderBigRank();
});
// 점수 설정
$("tPtsBtn").addEventListener("click", () => {
  const P = roomPts(T.room), W = roomWg(T.room);   // 배율을 곱하기 전 값
  $("ptsBase").value = P.base; $("ptsMult").checked = P.mult; $("ptsPart").value = P.part;
  $("wgWin").value = W.win; $("wgDraw").value = W.draw; $("wgLose").value = W.lose;
  ptsPreview();
  $("ptsModal").classList.remove("hidden");
});
$("ptsCancel").addEventListener("click", () => $("ptsModal").classList.add("hidden"));
$("ptsDefault").addEventListener("click", () => {
  $("ptsBase").value = DEFAULT_PTS.base; $("ptsMult").checked = DEFAULT_PTS.mult; $("ptsPart").value = DEFAULT_PTS.part;
  $("wgWin").value = DEFAULT_WG.win; $("wgDraw").value = DEFAULT_WG.draw; $("wgLose").value = DEFAULT_WG.lose; ptsPreview();
});
function readPts() { return { base: Math.round(Number($("ptsBase").value)), mult: $("ptsMult").checked, part: Math.round(Number($("ptsPart").value)) }; }
function readWg() { return { win: Math.round(Number($("wgWin").value)), draw: Math.round(Number($("wgDraw").value)), lose: Math.round(Number($("wgLose").value)) }; }
function ptsPreview() {
  const P = readPts();
  if (!(P.base >= 1)) { $("ptsPreview").textContent = ""; return; }
  const lv = T.sel || 3, I = levelInfo(lv);
  $("ptsPreview").textContent = `예) 울타리치기 ${I.name}: 맞히면 ${calcPoints(P, 1, multOf("fence", lv))}점 · 오답 ${P.part}점 · 참여 안 함 0점`;
}
["ptsBase", "ptsMult", "ptsPart"].forEach((id) => $(id).addEventListener("input", ptsPreview));
$("ptsSave").addEventListener("click", async () => {
  const P = readPts(), W = readWg();
  if (!(P.base >= 1 && P.base <= 100 && P.part >= 0 && P.part <= 50)) return toast("혼자 푸는 게임: 기본 점수 1~100, 참여 점수 0~50으로 정해 주세요.");
  if (![W.win, W.draw, W.lose].every((v) => v >= 0 && v <= 100)) return toast("벽바둑 점수는 0~100으로 정해 주세요.");
  try { await updateDoc(T.roomRef, { pts: P, wg: W, ptsV: PTS_V }); $("ptsModal").classList.add("hidden"); toast("점수 설정을 저장했어요."); }
  catch (e) { toast("저장하지 못했어요."); }
});
// 새 이벤트 시작: 점수·팀·대결 기록 초기화 (방과 학생 명단은 그대로)
$("tResetBtn").addEventListener("click", async () => {
  if (T.room && T.room.status === "playing") return toast("라운드가 끝난 뒤에 시작할 수 있어요.");
  if (!(await confirmBox("오늘 점수를 새로 시작할까요?\n모든 학생의 '오늘 점수'(순위판 점수)와 팀이 0으로 돌아가요.\n'총 점수'와 천사 날개는 그대로 남아요.", "오늘 점수 새로 시작"))) return;
  try {
    const all = await getDocs(collection(db, "rooms", T.code, "matches"));   // 지난 라운드 대결까지 모두 지움
    const batch = writeBatch(db);
    T.players.forEach((p) => batch.update(pRefOf(p.id), { score: 0, result: deleteField(), sub: deleteField(), mt: deleteField(), team: deleteField(), edges: "" }));
    all.docs.forEach((d) => batch.delete(mRefOf(d.id)));
    batch.update(T.roomRef, { status: "waiting", round: 0, used: {}, pairLog: deleteField() });
    await batch.commit();
    T.graded = new Map();
    toast("오늘 점수를 새로 시작했어요! (총 점수·날개는 그대로)");
  } catch (e) { console.error(e); toast("초기화하지 못했어요."); }
});

// ----- 방 관리: 여러 방을 두고 바꿔 쓰기, 방마다 메모 -----
const fmtDate = (t) => { const d = new Date(t); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`; };
async function renderRooms() {
  const box = $("roomList");
  box.innerHTML = `<div class="empty">방 목록을 불러오는 중…</div>`;
  try {
    const qs = await getDocs(collection(db, "rooms"));
    const rooms = qs.docs.map((d) => ({ id: d.id, ...d.data() }))
      .filter((r) => T.role === "admin" || r.owner === T.owner)
      .sort((a, b) => (a.id === T.code ? -1 : b.id === T.code ? 1 : (ms(b.touchedAt) || 0) - (ms(a.touchedAt) || 0)));
    box.innerHTML = rooms.map((r) => {
      const cur = r.id === T.code, made = ms(r.createdAt), used = ms(r.touchedAt);
      return `<div class="room-item ${cur ? "current" : ""}">
        <span class="rc">${esc(r.id)}</span>
        <input class="memo-in" data-memo="${esc(r.id)}" maxlength="30" placeholder="메모 (예: 6학년 3반)" value="${esc(r.memo || "")}">
        ${cur ? `<span class="now">지금 방</span>` : `<button class="btn primary small" data-use="${esc(r.id)}">이 방으로</button>`}
        <button class="btn ghost small" data-del="${esc(r.id)}">지우기</button>
        <span class="meta">${T.role === "admin" ? `<span class="room-owner">${esc(!r.owner || r.owner === "admin" ? "👑 관리자" : r.owner + " 선생님")}</span> ` : ""}${made ? "만든 날 " + fmtDate(made) : ""}${used ? " · 마지막 사용 " + fmtDate(used) : ""} · ${r.round || 0}라운드 진행</span>
      </div>`;
    }).join("") || `<div class="empty">아직 방이 없어요.</div>`;
  } catch (e) { console.error(e); box.innerHTML = `<div class="empty">방 목록을 불러오지 못했어요.</div>`; }
}
async function saveMemo(input) {
  const code = input.dataset.memo, memo = input.value.trim().slice(0, 30);
  if (input.dataset.saved === memo) return;
  try { await updateDoc(doc(db, "rooms", code), { memo }); input.dataset.saved = memo; toast(`방 ${code} 메모를 저장했어요.`); }
  catch (e) { toast("메모를 저장하지 못했어요."); }
}
async function leaveCurrentRoomOk() {
  if (T.room && T.room.status === "playing") return confirmBox("지금 라운드가 진행 중이에요.\n방을 바꾸면 이 라운드 채점이 멈춰요. 그래도 바꿀까요?", "바꾸기");
  return true;
}
$("tNewRoomBtn").addEventListener("click", () => { $("newRoomMemo").value = ""; $("roomsModal").classList.remove("hidden"); renderRooms(); });
$("roomsClose").addEventListener("click", () => $("roomsModal").classList.add("hidden"));
$("roomList").addEventListener("focusin", (e) => { const inp = e.target.closest("[data-memo]"); if (inp && inp.dataset.saved === undefined) inp.dataset.saved = inp.value.trim(); });
$("roomList").addEventListener("change", (e) => { const inp = e.target.closest("[data-memo]"); if (inp) saveMemo(inp); });
$("roomList").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.closest("[data-memo]")) e.target.blur(); });
$("roomList").addEventListener("click", async (e) => {
  const use = e.target.closest("[data-use]"), del = e.target.closest("[data-del]");
  if (use) {
    if (!(await leaveCurrentRoomOk())) return;
    $("roomsModal").classList.add("hidden");
    startTeacher(use.dataset.use);
    toast(`방 ${use.dataset.use}(으)로 바꿨어요.`);
  } else if (del) {
    const code = del.dataset.del, cur = code === T.code;
    if (cur && T.room && T.room.status === "playing") return toast("라운드가 끝난 뒤에 지울 수 있어요.");
    if (!(await confirmBox(`방 ${code}을(를) 지울까요?\n학생 점수도 모두 지워지고, 되돌릴 수 없어요.`, "지우기"))) return;
    try {
      const batch = writeBatch(db);
      for (const sub of ["players", "matches"]) {
        const qs = await getDocs(collection(db, "rooms", code, sub));
        qs.docs.forEach((d) => batch.delete(doc(db, "rooms", code, sub, d.id)));
      }
      batch.delete(doc(db, "rooms", code));
      if (cur) stopTeacher();
      await batch.commit();
      toast(`방 ${code}을(를) 지웠어요.`);
      if (cur) {
        const left = await getDocs(collection(db, "rooms"));
        const mine = left.docs.filter((d) => T.role === "admin" || d.data().owner === T.owner);
        startTeacher(mine.length ? mine[0].id : await createRoom());
      }
      renderRooms();
    } catch (e) { console.error(e); toast("방을 지우지 못했어요."); }
  }
});
$("newRoomBtn").addEventListener("click", async () => {
  if (!(await leaveCurrentRoomOk())) return;
  $("newRoomBtn").disabled = true;
  try {
    const code = await createRoom($("newRoomMemo").value.trim());
    $("roomsModal").classList.add("hidden");
    startTeacher(code);
    toast(`새 방 ${code}을(를) 만들었어요.`);
  } catch (e) { toast(e.userMsg || "새 방을 만들지 못했어요."); }
  finally { $("newRoomBtn").disabled = false; }
});
$("tLeave").addEventListener("click", async () => {
  stopTeacher(); saveTSess(null); hideExplain(); showScreen("entry");
  if (T.role === "teacher" && user) deleteDoc(doc(db, "tsessions", user.uid)).catch(() => {});
});
// ----- 관리자: 교사 승인 -----
function renderWingSet(th) {
  $("wingSet").innerHTML = WING_LEVELS.map((w, i) => `<label class="ws-row"><span>${i + 1}단계 · ${w.name}</span>
    <input type="number" min="0" step="10" data-wt="${i}" value="${th[i]}" ${i === 0 ? "disabled" : ""}>
    <small>${i === 0 ? "처음부터" : `앞 단계보다 +${th[i] - th[i - 1]}`}</small></label>`).join("");
}
function readWingSet() { return [...document.querySelectorAll("[data-wt]")].map((el) => Math.round(Number(el.value))); }
$("wingSet").addEventListener("input", () => {
  const th = readWingSet();
  document.querySelectorAll(".ws-row small").forEach((el, i) => (el.textContent = i === 0 ? "처음부터" : `앞 단계보다 +${th[i] - th[i - 1]}`));
});
$("wingDefault").addEventListener("click", () => renderWingSet(DEFAULT_WING_TH));
$("wingSave").addEventListener("click", async () => {
  const th = readWingSet();
  if (!validWingTh(th)) return toast("단계가 올라갈수록 점수가 커지게 넣어 주세요 (1단계는 0).");
  try { await setDoc(doc(db, "settings", "wings"), { th, at: serverTimestamp() }); toast("날개 기준 점수를 저장했어요. 모든 방에 바로 적용돼요."); }
  catch (e) { console.error(e); toast("저장하지 못했어요. 보안 규칙을 새로 게시했는지 확인해 주세요."); }
});
function renderAdmin() {
  renderPracCfg(); renderSnd(); renderLvm();
  renderWingSet(wingTh);
  const acc = (T.accounts || []).slice().sort((a, b) => (ms(b.createdAt) || 0) - (ms(a.createdAt) || 0));
  const row = (a, btns) => `<div class="acc"><b>${esc(a.name)}</b><small>${esc(a.school || "")}${ms(a.createdAt) ? " · 신청 " + fmtDate(ms(a.createdAt)) : ""}</small>${btns}</div>`;
  const pend = acc.filter((a) => !a.approved), ok = acc.filter((a) => a.approved);
  $("adminPending").innerHTML = pend.map((a) => row(a, `<button class="btn primary" data-approve="${esc(a.id)}">승인</button><button class="btn ghost" data-remove="${esc(a.id)}">거절</button>`)).join("") || `<div class="empty">기다리는 신청이 없어요.</div>`;
  $("adminApproved").innerHTML = ok.map((a) => row(a, `<button class="btn ghost" data-revoke="${esc(a.id)}">승인 취소</button><button class="btn ghost" data-remove="${esc(a.id)}">삭제</button>`)).join("") || `<div class="empty">아직 승인한 선생님이 없어요.</div>`;
}
$("tAdminBtn").addEventListener("click", () => { renderAdmin(); $("adminModal").classList.remove("hidden"); });
$("adminClose").addEventListener("click", () => $("adminModal").classList.add("hidden"));
$("adminModal").addEventListener("click", async (e) => {
  const ap = e.target.closest("[data-approve]"), rv = e.target.closest("[data-revoke]"), rm = e.target.closest("[data-remove]");
  try {
    if (ap) { await updateDoc(doc(db, "teacherAccounts", ap.dataset.approve), { approved: true }); toast(`${ap.dataset.approve} 선생님을 승인했어요.`); }
    else if (rv) { await updateDoc(doc(db, "teacherAccounts", rv.dataset.revoke), { approved: false }); toast("승인을 취소했어요."); }
    else if (rm) {
      const n = rm.dataset.remove;
      if (!(await confirmBox(`${n} 선생님 등록을 지울까요?\n다시 쓰려면 새로 등록해야 해요.`, "지우기"))) return;
      const b = writeBatch(db);
      b.delete(doc(db, "teacherAccounts", n)); b.delete(doc(db, "teacherSecrets", n));
      await b.commit(); toast("등록을 지웠어요.");
    }
  } catch (err) { console.error(err); toast("처리하지 못했어요. 보안 규칙을 게시했는지 확인해 주세요."); }
});

// ---------- 전체화면 (위쪽 막대의 버튼) ----------
function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement; }
function fsSync() {
  const on = !!fsEl();
  document.querySelectorAll(".fs-btn").forEach((b) => { b.textContent = on ? "⛶ 전체화면 끄기" : "⛶ 전체화면"; b.classList.toggle("on", on); });
}
async function fsToggle() {
  const d = document.documentElement;
  try {
    if (fsEl()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else if (d.requestFullscreen) await d.requestFullscreen({ navigationUI: "hide" });
    else if (d.webkitRequestFullscreen) d.webkitRequestFullscreen();
    else toast("이 기기에서는 전체화면을 지원하지 않아요.");
  } catch (e) { console.warn(e); toast("전체화면으로 바꾸지 못했어요."); }
}
document.querySelectorAll(".fs-btn").forEach((b) => b.addEventListener("click", fsToggle));
document.addEventListener("fullscreenchange", fsSync);
document.addEventListener("webkitfullscreenchange", fsSync);
if (!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)) document.querySelectorAll(".fs-btn").forEach((b) => (b.style.display = "none"));

// 새로고침한 선생님·관리자는 쓰던 방으로 바로 들어감
resumeTeacher();
