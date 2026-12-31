import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import init, { Engine, preview_moves } from "./apps/web/src/pkg/game_wasm.js";
import atlas from "./docs/move-atlas.json" with { type: "json" };
const bytes = readFileSync("apps/web/public" + atlas.path);
assert.equal(bytes.toString("ascii", 12, 16), "VP8X");
assert.ok(bytes[20] & 16);
assert.equal(bytes.readUIntLE(24, 3) + 1, 2048);
assert.equal(bytes.readUIntLE(27, 3) + 1, 2432);
const verify = JSON.parse(
  execFileSync("node", ["pack-moves.mjs", "--verify"], { encoding: "utf8" }),
);
assert.equal(verify.emptyTiles, 0);
assert.equal(verify.borderLeaks, 0);
assert.equal(verify.tiles, 152 * 8);
const hdVerify = JSON.parse(
  execFileSync("node", ["pack-moves-hd.mjs", "--verify"], { encoding: "utf8" }),
);
assert.equal(hdVerify.version, 4);
assert.equal(hdVerify.sheets, 27);
assert.equal(hdVerify.beamSheets, 2);
assert.equal(hdVerify.emptyTiles, 0);
assert.equal(hdVerify.borderLeaks, 0);
assert.equal(hdVerify.chromaLeaks, 0);
assert.equal(hdVerify.entries, 106);
const polarReport = hdVerify.pages.find((p) => p.page === "polar");
assert.ok(polarReport && polarReport.maxRowSeam < 25, "polar seam discontinuity too high");
await init({module_or_path:readFileSync('apps/web/src/pkg/game_wasm_bg.wasm')})
const core=new Engine(77)
core.send({Choose:0});core.send('EnterWild')
const save=core.save()
const rows=atlas.sheets.flatMap(s=>s.rows)
let total=0
for(let id=0;id<=108;id++){
 for(let lv=1;lv<=(id<18?6:id>=103?9:id<66||id>=97?3:1);lv++){
  const artId = [54,55,56,45,46,47,27,28,29,39,40,41][id-97] ?? id
  const row=rows.filter(r=>r.id===artId&&(!r.levels||r.levels.includes(lv)))
  assert.equal(row.length,1)
  const trajectory=preview_moves(id,lv,id>=88&&id<=94?3:0)
  assert.ok(trajectory.length&&trajectory.length%17===0&&trajectory.every(Number.isFinite))
  let impact=false
  for(let i=0;i<trajectory.length;i+=17){
    if(trajectory[i]===2&&trajectory[i+1]===id&&trajectory[i+6]===(id===83?1:2))impact=true
  }
  assert.ok(impact,'missing impact '+id+'/'+lv)
  total++
 }
}
assert.equal(core.save(),save)
core.free()
console.log(total,'preview timelines and save isolation passed')
