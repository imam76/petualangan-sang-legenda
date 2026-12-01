import { heroStart } from '../src/data';
import { loadGameContent } from '../src/story';
import { playRun, summarize } from './sim';

/** Cetak ringkasan tempo dari ratusan run bot: `bun run sim [jumlah] [wilayah]`. */
const content = loadGameContent();
const count = Number(process.argv[2] ?? 500);
const region = content.region(process.argv[3] ?? 'hutan_dalam');
const reports = Array.from({ length: count }, (_, i) =>
  playRun(`tempo-${i}`, content, region.id, heroStart),
);
const s = summarize(reports);
const f = (n: number) => n.toFixed(2);
console.log(`Wilayah ${region.id}, ${s.runs} run bot`);
console.log(`Run menang: ${(s.winRate * 100).toFixed(1)}%`);
console.log(
  `Battle per run: ${f(s.meanBattlesPerRun)}; lama run (perkiraan): ${(s.meanRunSeconds / 60).toFixed(1)} menit`,
);
console.log(
  `Biasa : ${s.normal.count} battle, ${f(s.normal.meanRounds)} giliran (p90 ${s.normal.p90Rounds}), ${f(s.normal.meanSeconds)} dtk (p95 ${f(s.normal.p95Seconds)}, maks ${f(s.normal.maxSeconds)})`,
);
console.log(
  `Elite : ${s.elite.count} battle, ${f(s.elite.meanRounds)} giliran, ${f(s.elite.meanSeconds)} dtk`,
);
console.log(
  `Boss  : ${s.boss.count} battle, ${f(s.boss.meanRounds)} giliran, ${f(s.boss.meanSeconds)} dtk`,
);
console.log(`Bahan per run: ${f(s.meanMaterialsGained)}`);
console.log(
  `Progresi: level akhir ${f(s.meanFinalLevel)}, perk ${f(s.meanPerks)}, lewati cepat ${f(s.meanQuickWins)}, item didapat ${f(s.meanItemsGained)}, kunjungan toko ${f(s.meanShopVisits)}, koin dibelanjakan ${f(s.meanCoinsSpent)}`,
);
