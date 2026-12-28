// Arma apps/web/data/alimentos.tsv.gz desde el CSV oficial de USDA SR Legacy (dominio publico).
// Uso: node scripts/armar-alimentos.mjs <carpeta con los csv>
import fs from "node:fs";
import readline from "node:readline";
import zlib from "node:zlib";
import path from "node:path";
const dir = process.argv[2];
const NUTR = { 1008: "kcal", 1003: "p", 1005: "c", 1004: "g", 1079: "f" };
const SKIP = new Set(["3", "24"]); // comida de bebe y platos regionales de EE.UU.
const row = (l) => [...l.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1].replaceAll('""', '"'));
const lines = (f) => readline.createInterface({ input: fs.createReadStream(path.join(dir, f)), crlfDelay: Infinity });
const foods = new Map();
let head = true;
for await (const l of lines("food.csv")) {
  if (head) { head = false; continue; }
  const [id, , name, cat] = row(l);
  if (id && !SKIP.has(cat)) foods.set(id, { name });
}
let H = null;
for await (const l of lines("food_nutrient.csv")) {
  const r = row(l);
  if (!H) { H = r; continue; }
  const k = NUTR[r[2]];
  const f = k && foods.get(r[1]);
  if (f) f[k] = Number(r[3]);
}
const out = [];
for (const [id, f] of foods) {
  if (f.kcal === undefined || f.p === undefined || f.g === undefined || f.c === undefined) continue;
  out.push([id, f.name, f.kcal, f.p, f.c, f.g, f.f ?? 0].join("\t"));
}
fs.writeFileSync("apps/web/data/alimentos.tsv.gz", zlib.gzipSync(out.join("\n"), { level: 9 }));
console.log(out.length, "alimentos,", fs.statSync("apps/web/data/alimentos.tsv.gz").size, "bytes");
console.log(out.filter((x) => /Chicken, broilers or fryers, breast, meat only, cooked, roasted|^\S+\tRice, white, long-grain, regular, enriched, cooked|Bananas, raw/.test(x)).join("\n"));
