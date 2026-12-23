// 만국기 — 국기 외우기 게임 (데블스 플랜 유배지 매치 「만국기」를 본뜸)
// 한 세트: 국기 10개를 1.5초씩 하나씩, 같은 순서로 3번 되풀이해 보여 줌 → 보기 20개(그중 5개만 앞에서 나온 국기) 중 5개 고르기, 맞힌 개수 = 세트 점수
// 모든 학생이 같은 시각에 함께 진행(시작 시각 기준 시간표), 문제는 학생마다 다르지만 같은 단계(비슷한 국기 정도)로 만듦
// 국기 그림: flag-icons(MIT, img/flags/LICENSE-flag-icons.txt)를 320×240 webp로 바꿈
export const FLAG_NAMES = {"kr":"대한민국","jp":"일본","cn":"중국","vn":"베트남","th":"태국","ph":"필리핀","id":"인도네시아","my":"말레이시아","sg":"싱가포르","bn":"브루나이","in":"인도","pk":"파키스탄","bd":"방글라데시","np":"네팔","lk":"스리랑카","mn":"몽골","la":"라오스","kh":"캄보디아","mm":"미얀마","tr":"튀르키예","ae":"아랍에미리트","sa":"사우디아라비아","om":"오만","kw":"쿠웨이트","jo":"요르단","ps":"팔레스타인","iq":"이라크","sy":"시리아","ye":"예멘","eg":"이집트","lb":"레바논","il":"이스라엘","ir":"이란","qa":"카타르","bh":"바레인","az":"아제르바이잔","am":"아르메니아","ge":"조지아","kz":"카자흐스탄","uz":"우즈베키스탄","fr":"프랑스","it":"이탈리아","ie":"아일랜드","be":"벨기에","de":"독일","nl":"네덜란드","lu":"룩셈부르크","ru":"러시아","hu":"헝가리","bg":"불가리아","lt":"리투아니아","ee":"에스토니아","at":"오스트리아","lv":"라트비아","pl":"폴란드","mc":"모나코","ch":"스위스","dk":"덴마크","se":"스웨덴","no":"노르웨이","fi":"핀란드","is":"아이슬란드","gb":"영국","es":"스페인","pt":"포르투갈","gr":"그리스","ua":"우크라이나","ro":"루마니아","rs":"세르비아","hr":"크로아티아","sk":"슬로바키아","si":"슬로베니아","cz":"체코","by":"벨라루스","md":"몰도바","al":"알바니아","us":"미국","ca":"캐나다","mx":"멕시코","cu":"쿠바","pr":"푸에르토리코","cr":"코스타리카","pa":"파나마","br":"브라질","ar":"아르헨티나","uy":"우루과이","cl":"칠레","pe":"페루","bo":"볼리비아","co":"콜롬비아","ec":"에콰도르","ve":"베네수엘라","py":"파라과이","ni":"니카라과","hn":"온두라스","sv":"엘살바도르","gt":"과테말라","au":"오스트레일리아","nz":"뉴질랜드","fj":"피지","to":"통가","ws":"사모아","pw":"팔라우","za":"남아프리카공화국","ke":"케냐","et":"에티오피아","ng":"나이지리아","gh":"가나","ci":"코트디부아르","sn":"세네갈","ml":"말리","gn":"기니","cm":"카메룬","td":"차드","ne":"니제르","dz":"알제리","tn":"튀니지","ly":"리비아","ma":"모로코","sd":"수단","ga":"가봉","sl":"시에라리온","cg":"콩고","sc":"세이셸","lr":"라이베리아","tz":"탄자니아","bw":"보츠와나","mg":"마다가스카르","bj":"베냉","bf":"부르키나파소","gw":"기니비사우"};
// 서로 헷갈리기 쉬운 국기 묶음 (비슷한 색·줄무늬·무늬)
const GROUPS = [["fr","it","ie","be","ci","ro","td","ml","gn","sn","cm","mx","ng"],["de","be","nl","lu","ru","hu","bg","lt","ee","at","lv","bo","gh","am","ye","eg","iq","sy","sl","ga","co","ec","ve","ir","in","ne","ni","hn","sv","sk","si","rs","hr","py"],["id","mc","pl","jp","bd","pw","ch","dk","at","lv","ca","pe","to","bh","qa"],["se","no","fi","is","dk","ch","gr","ge"],["us","lr","my","cl","cu","pr","cz","ph","pa","gr","uy","to"],["gb","au","nz","fj","ws"],["ae","jo","ps","kw","sd","om","iq","sy","ye","eg","ly"],["tr","tn","dz","pk","ly","az","my","sg","mn","uz"],["kr","jp","cn","vn","mn","la","kh","mm","bd","pw","np","lk","th"],["br","ar","uy","cr","th","py","pe","cl","bo","co","ec","ve","gt","sv","ni","hn"],["za","ke","et","gh","ng","sn","cg","sc","tz","bw","mg","bj","bf","gw","ma","lb","by","md","al","ua","es","pt","kz"],["et","gh","bo","bj","bf","gw","cm","sn","ml","gn","cg","lt","ma"],["ru","rs","sk","si","hr","cz","nl","lu","fr","py","cr","th"]];
export const FLAG_CODES = Object.keys(FLAG_NAMES);
export const FLAG_SHOW = 10, FLAG_PICK = 5, FLAG_CHOICES = 20;
export const TRAP_NAMES = ["", "적게", "보통", "많이"];
// 시간표(초): 시작 전 준비 → [국기 보기(되풀이 사이 쉼) → 잠깐 빈 화면 → 고르기 → 다음 세트 준비] × 세트 수
export const FLAG_LEAD = 10, FLAG_PASS_GAP = 1.5, FLAG_GAP = 2, FLAG_PICK_SEC = 60, FLAG_REST = 6;
export function flagTimes(F) {
  const sec = Number(F.sec) || 1.5, reps = Number(F.reps) || 1;
  const show = reps * FLAG_SHOW * sec + (reps - 1) * FLAG_PASS_GAP;
  const pick = Number(F.pick) || FLAG_PICK_SEC;   // 세트마다 고르는 시간(선생님이 정함, 기본 1분)
  const set = show + FLAG_GAP + pick + FLAG_REST;
  return { sec, reps, show, pick, set, total: FLAG_LEAD + F.n * set };
}
// 시작 뒤 t초가 지났을 때 어디인지: phase = lead · show · pass(되풀이 사이) · gap · pick · rest · end
export function flagPhaseAt(F, t) {
  const T = flagTimes(F);
  if (t < FLAG_LEAD) return { phase: "lead", set: 0, left: FLAG_LEAD - t };
  let u = t - FLAG_LEAD;
  const set = Math.floor(u / T.set);
  if (set >= F.n) return { phase: "end", set: F.n, left: 0 };
  u -= set * T.set;
  if (u < T.show) {
    const passLen = FLAG_SHOW * T.sec + FLAG_PASS_GAP;
    const pass = Math.floor(u / passLen), v = u - pass * passLen;
    if (v >= FLAG_SHOW * T.sec) return { phase: "pass", set, pass, left: passLen - v };
    return { phase: "show", set, pass, idx: Math.min(FLAG_SHOW - 1, Math.floor(v / T.sec)), left: T.sec - (v % T.sec) };
  }
  u -= T.show;
  if (u < FLAG_GAP) return { phase: "gap", set, left: FLAG_GAP - u };
  u -= FLAG_GAP;
  if (u < T.pick) return { phase: "pick", set, left: T.pick - u };
  u -= T.pick;
  return { phase: "rest", set, left: FLAG_REST - u, last: set === F.n - 1 };
}
export const flagImg = (c) => `img/flags/${c}.webp`;

// 같은 세트를 모두에게: 방 문서에 세트를 문자열로 저장 "보여 준 10개|보기 20개" (국기 코드는 .로 이음)
export const encodeFlagSet = (s) => s.show.join(".") + "|" + s.choices.join(".");
export function decodeFlagSet(str) {
  const [a, b] = String(str || "").split("|");
  const show = (a || "").split(".").filter(Boolean), choices = (b || "").split(".").filter(Boolean);
  return { show, choices, ans: choices.map((c, i) => (show.includes(c) ? i : -1)).filter((i) => i >= 0) };
}
const shuffleBy = (rnd) => (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// 글자열 → 늘 같은 난수열(학생마다 다른 문제를 어디서 계산해도 똑같이 만들려고)
export function seededRandom(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// trap: 1 적게 · 2 보통 · 3 많이 — 틀린 보기 15개 중 앞에서 본 국기와 비슷한 국기의 비율
export function makeFlagSet(trap = 2, rnd = Math.random) {
  const shuffle = shuffleBy(rnd);
  const show = shuffle([...FLAG_CODES]).slice(0, FLAG_SHOW);
  const ans = shuffle([...show]).slice(0, FLAG_PICK);
  const similar = new Set();
  for (const g of GROUPS) if (g.some((c) => show.includes(c))) g.forEach((c) => similar.add(c));
  const simPool = shuffle([...similar].filter((c) => !show.includes(c)));
  const others = shuffle(FLAG_CODES.filter((c) => !show.includes(c) && !similar.has(c)));
  const need = FLAG_CHOICES - FLAG_PICK;
  const nSim = Math.min(simPool.length, Math.round(need * ([0, 0.15, 0.5, 0.9][trap] ?? 0.5)));
  let wrong = [...simPool.slice(0, nSim), ...others.slice(0, need - nSim)];
  if (wrong.length < need) wrong = [...wrong, ...simPool.slice(nSim)].slice(0, need);
  if (wrong.length < need) wrong = [...wrong, ...FLAG_CODES.filter((c) => !show.includes(c) && !wrong.includes(c))].slice(0, need);
  return { show, choices: shuffle([...ans, ...wrong]) };
}
// 학생 한 명의 세트들: 방 시작 때 정한 seed + 학생 id + 세트 번호로 늘 같게 만듦
// F.same: 모두 같은 문제(학생 id 대신 "*"로 만듦)
// F.bal: 난이도 맞추기 — 그 단계의 보통 어려움을 기준으로 정하고, 세트마다 후보 30개 중 어려움이 그와 가장 가까운 것을 고름
//   (학생끼리도, 한 판의 세트끼리도 비슷해짐)
export function flagSetsFor(F, pid) {
  if (!F) return [];
  if (Array.isArray(F.d)) return F.d.map(decodeFlagSet); // 예전 방식(모두 같은 문제)
  const who = F.same ? "*" : pid;
  if (!F.bal) return Array.from({ length: F.n }, (_, i) => decodeFlagSet(encodeFlagSet(makeFlagSet(F.trap, seededRandom(`${F.seed}|${who}|${i}`)))));
  // 기준 어려움: 이 판의 씨앗으로 만든 세트 15개의 가운데값(그 단계의 보통 어려움)
  const refs = Array.from({ length: 15 }, (_, k) => flagDiff(makeFlagSet(F.trap, seededRandom(`${F.seed}|기준|${k}`)))).sort((x, y) => x - y);
  const target = refs[7];
  return Array.from({ length: F.n }, (_, i) => {
    let best = null, bd = Infinity;
    for (let k = 0; k < 30 && bd > 0; k++) {
      const set = makeFlagSet(F.trap, seededRandom(`${F.seed}|${who}|${i}|${k}`)), d = Math.abs(flagDiff(set) - target);
      if (d < bd) { bd = d; best = set; }
    }
    return decodeFlagSet(encodeFlagSet(best));
  });
}
// 세트의 어려움: 틀린 보기 중 정답 국기와 헷갈리는 국기 ×2, 앞에서 보기만 한(정답 아닌) 국기와 헷갈리는 국기 ×1
const GROUP_OF = (() => { const m = new Map(); GROUPS.forEach((g, gi) => g.forEach((c) => { if (!m.has(c)) m.set(c, new Set()); m.get(c).add(gi); })); return m; })();
const near = (x, y) => { const a = GROUP_OF.get(x), b = GROUP_OF.get(y); if (!a || !b) return false; for (const g of a) if (b.has(g)) return true; return false; };
export function flagDiff(set) {
  const { show, choices } = set, ans = choices.filter((c) => show.includes(c)), seenOnly = show.filter((c) => !ans.includes(c));
  return choices.filter((c) => !show.includes(c)).reduce((t, c) => t + (ans.some((a) => near(a, c)) ? 2 : seenOnly.some((a) => near(a, c)) ? 1 : 0), 0);
}
// 고른 보기 번호들 → 맞힌 개수
export function scoreFlagPicks(set, picks) { return picks.filter((i) => set.ans.includes(i)).length; }
export function preloadFlags(codes) { codes.forEach((c) => { const im = new Image(); im.src = flagImg(c); }); }
