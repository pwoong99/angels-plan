// 만국기 — 국기 외우기 게임 (데블스 플랜 유배지 매치 「만국기」를 본뜸)
// 한 세트: 국기 10개를 하나씩 보여 줌 → 보기 20개(그중 5개만 앞에서 나온 국기) 중 5개 고르기, 맞힌 개수 = 세트 점수
// 국기 그림: flag-icons(MIT, img/flags/LICENSE-flag-icons.txt)를 320×240 webp로 바꿈
export const FLAG_NAMES = {"kr":"대한민국","jp":"일본","cn":"중국","vn":"베트남","th":"태국","ph":"필리핀","id":"인도네시아","my":"말레이시아","sg":"싱가포르","bn":"브루나이","in":"인도","pk":"파키스탄","bd":"방글라데시","np":"네팔","lk":"스리랑카","mn":"몽골","la":"라오스","kh":"캄보디아","mm":"미얀마","tr":"튀르키예","ae":"아랍에미리트","sa":"사우디아라비아","om":"오만","kw":"쿠웨이트","jo":"요르단","ps":"팔레스타인","iq":"이라크","sy":"시리아","ye":"예멘","eg":"이집트","lb":"레바논","il":"이스라엘","ir":"이란","qa":"카타르","bh":"바레인","az":"아제르바이잔","am":"아르메니아","ge":"조지아","kz":"카자흐스탄","uz":"우즈베키스탄","fr":"프랑스","it":"이탈리아","ie":"아일랜드","be":"벨기에","de":"독일","nl":"네덜란드","lu":"룩셈부르크","ru":"러시아","hu":"헝가리","bg":"불가리아","lt":"리투아니아","ee":"에스토니아","at":"오스트리아","lv":"라트비아","pl":"폴란드","mc":"모나코","ch":"스위스","dk":"덴마크","se":"스웨덴","no":"노르웨이","fi":"핀란드","is":"아이슬란드","gb":"영국","es":"스페인","pt":"포르투갈","gr":"그리스","ua":"우크라이나","ro":"루마니아","rs":"세르비아","hr":"크로아티아","sk":"슬로바키아","si":"슬로베니아","cz":"체코","by":"벨라루스","md":"몰도바","al":"알바니아","us":"미국","ca":"캐나다","mx":"멕시코","cu":"쿠바","pr":"푸에르토리코","cr":"코스타리카","pa":"파나마","br":"브라질","ar":"아르헨티나","uy":"우루과이","cl":"칠레","pe":"페루","bo":"볼리비아","co":"콜롬비아","ec":"에콰도르","ve":"베네수엘라","py":"파라과이","ni":"니카라과","hn":"온두라스","sv":"엘살바도르","gt":"과테말라","au":"오스트레일리아","nz":"뉴질랜드","fj":"피지","to":"통가","ws":"사모아","pw":"팔라우","za":"남아프리카공화국","ke":"케냐","et":"에티오피아","ng":"나이지리아","gh":"가나","ci":"코트디부아르","sn":"세네갈","ml":"말리","gn":"기니","cm":"카메룬","td":"차드","ne":"니제르","dz":"알제리","tn":"튀니지","ly":"리비아","ma":"모로코","sd":"수단","ga":"가봉","sl":"시에라리온","cg":"콩고","sc":"세이셸","lr":"라이베리아","tz":"탄자니아","bw":"보츠와나","mg":"마다가스카르","bj":"베냉","bf":"부르키나파소","gw":"기니비사우"};
// 서로 헷갈리기 쉬운 국기 묶음 (비슷한 색·줄무늬·무늬)
const GROUPS = [["fr","it","ie","be","ci","ro","td","ml","gn","sn","cm","mx","ng"],["de","be","nl","lu","ru","hu","bg","lt","ee","at","lv","bo","gh","am","ye","eg","iq","sy","sl","ga","co","ec","ve","ir","in","ne","ni","hn","sv","sk","si","rs","hr","py"],["id","mc","pl","jp","bd","pw","ch","dk","at","lv","ca","pe","to","bh","qa"],["se","no","fi","is","dk","ch","gr","ge"],["us","lr","my","cl","cu","pr","cz","ph","pa","gr","uy","to"],["gb","au","nz","fj","ws"],["ae","jo","ps","kw","sd","om","iq","sy","ye","eg","ly"],["tr","tn","dz","pk","ly","az","my","sg","mn","uz"],["kr","jp","cn","vn","mn","la","kh","mm","bd","pw","np","lk","th"],["br","ar","uy","cr","th","py","pe","cl","bo","co","ec","ve","gt","sv","ni","hn"],["za","ke","et","gh","ng","sn","cg","sc","tz","bw","mg","bj","bf","gw","ma","lb","by","md","al","ua","es","pt","kz"],["et","gh","bo","bj","bf","gw","cm","sn","ml","gn","cg","lt","ma"],["ru","rs","sk","si","hr","cz","nl","lu","fr","py","cr","th"]];
export const FLAG_CODES = Object.keys(FLAG_NAMES);
export const FLAG_SHOW = 10, FLAG_PICK = 5, FLAG_CHOICES = 20;
export const TRAP_NAMES = ["", "적게", "보통", "많이"];
export const flagImg = (c) => `img/flags/${c}.webp`;

// 같은 세트를 모두에게: 방 문서에 세트를 문자열로 저장 "보여 준 10개|보기 20개" (국기 코드는 .로 이음)
export const encodeFlagSet = (s) => s.show.join(".") + "|" + s.choices.join(".");
export function decodeFlagSet(str) {
  const [a, b] = String(str || "").split("|");
  const show = (a || "").split(".").filter(Boolean), choices = (b || "").split(".").filter(Boolean);
  return { show, choices, ans: choices.map((c, i) => (show.includes(c) ? i : -1)).filter((i) => i >= 0) };
}
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// trap: 1 적게 · 2 보통 · 3 많이 — 틀린 보기 15개 중 앞에서 본 국기와 비슷한 국기의 비율
export function makeFlagSet(trap = 2) {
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
// 고른 보기 번호들 → 맞힌 개수
export function scoreFlagPicks(set, picks) { return picks.filter((i) => set.ans.includes(i)).length; }
export function preloadFlags(codes) { codes.forEach((c) => { const im = new Image(); im.src = flagImg(c); }); }
