// 비밀 코드 문제 모음 만들기: node tools/code_gen.mjs [단계마다 문제 수]
// 단계마다 정답이 딱 하나인 문제를 만들고, 모든 조합을 다시 따져 정답이 하나뿐인지 검증한 뒤 code_pool.js로 저장
import { writeFileSync } from "fs";
import { CODE_LEVELS, makeCodeProblem, encodeCodeProblem, decodeCodeProblem, clueOk, codeCorrect } from "../code.js";
const N = Number(process.argv[2] || 500);
function combos(n, k) { const out = [], cur = []; const go = (s) => { if (cur.length === k) { out.push([...cur]); return; } for (let i = s; i < n; i++) { cur.push(i); go(i + 1); cur.pop(); } }; go(0); return out; }
const pool = [];
for (let lv = 0; lv < CODE_LEVELS.length; lv++) {
  const L = CODE_LEVELS[lv], all = combos(L.deck, L.pick), seen = new Set(), list = [];
  let s = 0;
  while (list.length < N) {
    const pz = makeCodeProblem(lv, `pool${lv}-${s++}`);
    if (!pz) continue;
    const enc = encodeCodeProblem(pz);
    if (seen.has(enc)) continue;
    const back = decodeCodeProblem(lv, enc);
    const sols = all.filter((cb) => back.clues.every((c) => clueOk(c, back.cards, cb)));
    if (sols.length !== 1 || !codeCorrect(back, sols[0])) { console.error("검증 실패", lv, s); continue; }
    seen.add(enc); list.push(enc);
  }
  const avg = list.reduce((a, e) => a + e.split("|")[2].split(";").length, 0) / list.length;
  console.log(`${L.name}: ${list.length}문제 · 단서 평균 ${avg.toFixed(1)}개`);
  pool.push(list);
}
const js = `// 비밀 코드 미리 만든 문제 모음 (tools/code_gen.mjs로 만듦, 모두 정답이 하나뿐인지 검증함)\n// 단계마다 문제 글자 목록. 풀어 쓰기는 code.js의 decodeCodeProblem\nexport const CODE_POOL = ${JSON.stringify(pool)};\n`;
writeFileSync(new URL("../code_pool.js", import.meta.url), js);
console.log("code_pool.js", (js.length / 1024).toFixed(0), "KB");
