import { readdirSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const dir = "apps/web/dist/",
  files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && f.name !== "sw.js")
    .map((f) => f.parentPath.replace(/\/$/, "") + "/" + f.name);
const hash = createHash("sha256");
for (let f of files) hash.update(readFileSync(f));
writeFileSync(
  dir + "sw.js",
  `
const id='vale-${hash.digest("hex").slice(0, 16)}'
self.oninstall=e=>e.waitUntil(caches.open(id).then(c=>c.addAll(${JSON.stringify(["/", ...files.map((f) => "/" + f.slice(dir.length))])})))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('vale-')&&k!==id).map(k=>caches.delete(k)))))
self.onfetch=e=>{if(e.request.method==='GET')e.respondWith(caches.open(id).then(c=>c.match(e.request,{ignoreVary:true})).then(r=>r||fetch(e.request)))}
`,
);
