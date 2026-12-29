// Run after pnpm wasm. Exercise the actual wasm-bindgen ABI, not a JS model.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Engine, initSync, preview_moves } from "../../apps/web/src/pkg/game_wasm.js";

const module = readFileSync(
  new URL("../../apps/web/src/pkg/game_wasm_bg.wasm", import.meta.url),
);
const { memory } = initSync({ module });
const game = new Engine(77);
game.send({ Choose: 0 });
game.send("EnterWild");
const before = game.save();
let snapshots = 0;
let records = 0;

function variants(id) {
  if (id === 66) return [0, 1, 3, 5, 11];
  if ([75, 77, 78, 87].includes(id)) return [0, 1, 5];
  if (id >= 67 && id <= 80) return [0, 1];
  if (id >= 88 && id <= 94) return [3, 11];
  return [0];
}

for (let id = 0; id <= 96; id++) {
  const levels = id < 18 ? 6 : id < 66 ? 3 : 1;
  for (let level = 1; level <= levels; level++) {
    for (const flags of variants(id)) {
      const data = preview_moves(id, level, flags);
      assert.equal(data.length % 17, 0);
      assert.ok(data.every(Number.isFinite));
      let activated = false;
      for (let i = 0; i < data.length; i += 17) {
        assert.ok(data[i] >= 0 && data[i] <= 3);
        assert.equal(data[i + 3], Number(id >= 66 && id <= 94));
        // Rally is a non-damaging aura.
        if (data[i] === 2 && data[i + 1] === id && data[i + 6] === (id === 83 ? 1 : 2)) {
          activated = true;
        }
      }
      assert.ok(activated, `Missing impact for ${id}/${level}/${flags}`);
      snapshots++;
      records += data.length / 17;
    }
  }
}
assert.equal(before, game.save());
for (let i = 0; i < 90; i++) {
  game.tick(1 / 30, 0, 0, false);
  const rows = new Float32Array(memory.buffer, game.moves_ptr(), game.moves_len());
  assert.ok(rows.length > 0 && rows.length % 16 === 0);
  assert.ok(rows.every(Number.isFinite));
}
game.free();
console.log(`Verified ${snapshots} previews, ${records} records and 90 live frames.`);
