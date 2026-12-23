// 비밀 코드 문제 모음(code_pool.js)의 문제마다 어려움 정도를 미리 계산해 code_diff.js로 저장
// 어려움 = 가장 센 단서 하나만 썼을 때 남는 후보 수와, 센 단서 둘을 썼을 때 남는 후보 수(사람이 거르는 순서를 흉내), 단서 개수
// 단계 안에서 10단계(0 쉬움 ~ 9 어려움)로 나눔(같은 수만큼씩)
import { CODE_POOL } from "../code_pool.js";
import { decodeCodeProblem, clueOk, CODE_LEVELS } from "../code.js";
import { writeFileSync } from "fs";
function combos(n, k) { const out = [], cur = []; const go = (s) => { if (cur.length === k) { out.push([...cur]); return; } for (let i = s; i < n; i++) { cur.push(i); go(i + 1); cur.pop(); } }; go(0); return out; }
const out = [];
for (let lv = 0; lv < CODE_POOL.length; lv++) {
  const L = CODE_LEVELS[lv], all = combos(L.deck, L.pick);
  const sc = CODE_POOL[lv].map((str) => {
    const pz = decodeCodeProblem(lv, str);
    const sets = pz.clues.map((c) => all.filter((cb) => clueOk(c, pz.cards, cb)));
    let best = Infinity, bi = 0; sets.forEach((s, i) => { if (s.length < best) { best = s.length; bi = i; } });
    let best2 = Infinity; pz.clues.forEach((c, j) => { if (j === bi) return; best2 = Math.min(best2, sets[bi].filter((cb) => clueOk(c, pz.cards, cb)).length); });
    if (!isFinite(best2)) best2 = 1;
    return Math.log2(best) + Math.log2(best2 + 1) + 0.6 * pz.clues.length;
  });
  const order = sc.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const tier = new Array(sc.length);
  order.forEach(([, i], r) => { tier[i] = Math.floor((r * 10) / sc.length); });
  out.push(tier.join(""));
  const q = (p) => order[Math.floor(p * (order.length - 1))][0].toFixed(1);
  console.log("lv", lv, "n", sc.length, "min", q(0), "p25", q(.25), "med", q(.5), "p75", q(.75), "max", q(1));
}
writeFileSync(new URL("../code_diff.js", import.meta.url), "// 비밀 코드 문제 모음의 어려움 단계(문제마다 0 쉬움 ~ 9 어려움, 단계 안에서 같은 수만큼씩). tools/code_diff.mjs로 만듦\nexport const CODE_DIFF = " + JSON.stringify(out) + ";\n");
