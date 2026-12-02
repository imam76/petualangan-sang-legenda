/**
 * Buang latar polos dari gambar tokoh atau bingkai, supaya bisa berdiri di atas
 * latar adegan. Pakai: `bun scripts/hapus-latar.ts [--lebar=<px>] aset-mentah/<jenis>/<nama>.png...`
 *
 * Gambar mentah disimpan di `aset-mentah/<jenis>/` (di luar `public/`, jadi tidak
 * ikut dimuat game). Hasilnya ditulis ke `public/assets/<jenis>/` dengan nama yang
 * sama; berkas mentah tidak diubah. `--lebar` memperkecil gambar lebih dulu ke
 * lebar itu (tinggi mengikuti). Butuh `ffmpeg` dan `ffprobe`.
 *
 * Syarat gambar: latarnya SATU warna polos (tanpa gradasi atau tekstur), dan
 * warna itu tidak dipakai tokohnya. Bayangan di kaki (latar yang digelapkan)
 * diubah menjadi bayangan hitam tembus pandang, jadi tetap wajar di latar apa pun.
 */
import { mkdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

/** Jarak warna (RGB) dari latar: di bawah `HARD` transparan penuh, sampai `SOFT` tepi yang memudar. */
const HARD = 28;
const SOFT = 60;

const args = Bun.argv.slice(2);
const widthArg = args.find((arg) => arg.startsWith('--lebar='));
const targetWidth = widthArg ? Number(widthArg.slice('--lebar='.length)) : null;
const files = args.filter((arg) => !arg.startsWith('--'));
if (files.length === 0 || (targetWidth !== null && !(targetWidth > 0))) {
  console.error('Pakai: bun scripts/hapus-latar.ts [--lebar=<px>] <gambar.png>...');
  process.exit(1);
}
for (const file of files) {
  const outDir = join('public/assets', basename(dirname(file)));
  mkdirSync(outDir, { recursive: true });
  await removeBackground(file, join(outDir, basename(file)));
}

async function removeBackground(input: string, output: string): Promise<void> {
  const probe = Bun.spawnSync([
    'ffprobe',
    '-v',
    'error',
    '-select_streams',
    'v:0',
    '-show_entries',
    'stream=width,height,pix_fmt',
    '-of',
    'csv=p=0',
    input,
  ]);
  const [sourceW = 0, sourceH = 0, format = ''] = new TextDecoder()
    .decode(probe.stdout)
    .trim()
    .split(',')
    .map((part, index) => (index < 2 ? Number(part) : part)) as [number, number, string];
  if (!sourceW || !sourceH) throw new Error(`${input}: bukan gambar yang bisa dibaca ffprobe`);
  if (/^(rgba|bgra|argb|abgr|ya|gbrap)/.test(format)) {
    console.log(`${input}: sudah transparan (${format}), dilewati`);
    return;
  }
  // Diperkecil sebelum latarnya dibuang, supaya tepi yang memudar dihitung di ukuran akhirnya.
  const w = targetWidth ?? sourceW;
  const h = targetWidth ? Math.round((sourceH * targetWidth) / sourceW) : sourceH;

  const raw = Bun.spawnSync([
    'ffmpeg',
    '-v',
    'error',
    '-i',
    input,
    ...(targetWidth ? ['-vf', `scale=${w}:${h}:flags=lanczos`] : []),
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-',
  ]).stdout;
  const rgb = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  const size = w * h;

  const border: number[] = [];
  for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1);
  const median = (pixels: readonly number[]) =>
    [0, 1, 2].map(
      (c) => pixels.map((i) => rgb[i * 3 + c] ?? 0).sort((a, b) => a - b)[pixels.length >> 1] ?? 0,
    ) as [number, number, number];
  // Warna latar: median piksel di tepi gambar. Gambar yang hampir memenuhi bidangnya (bingkai
  // kartu) hanya menyisakan latar di sudut-sudutnya; kalau median tepi jauh dari warna sudut,
  // warna sudut yang dipakai.
  const edge = median(border);
  const corner = median([0, w - 1, (h - 1) * w, h * w - 1]);
  const bg =
    Math.hypot(edge[0] - corner[0], edge[1] - corner[1], edge[2] - corner[2]) > HARD
      ? corner
      : edge;

  const channel = (i: number, c: number) => rgb[i * 3 + c] ?? 0;
  const distance = (i: number) =>
    Math.hypot(channel(i, 0) - bg[0], channel(i, 1) - bg[1], channel(i, 2) - bg[2]);
  /** Faktor gelap k kalau piksel = latar × k (rasio ketiga kanal seragam), selain itu 0. */
  const shade = (i: number) => {
    const ratios = [0, 1, 2].map((c) => channel(i, c) / Math.max(1, bg[c] ?? 1));
    const k = ratios.reduce((sum, r) => sum + r, 0) / 3;
    return Math.max(...ratios) - Math.min(...ratios) < 0.08 && k >= 0.5 && k < 0.97 ? k : 0;
  };

  // Isi banjir dari tepi gambar dan dari setiap piksel yang persis warna latar (kantong latar
  // yang terkurung, misalnya di sela kaki). Banjir berhenti di tepi tokoh.
  const alpha = new Uint8Array(size).fill(255);
  const shadow = new Uint8Array(size);
  const seen = new Uint8Array(size);
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;
  const push = (i: number) => {
    if (seen[i]) return;
    seen[i] = 1;
    queue[tail++] = i;
  };
  for (const i of border) push(i);
  for (let i = 0; i < size; i++) if (distance(i) <= HARD) push(i);

  while (head < tail) {
    const i = queue[head++] ?? 0;
    const d = distance(i);
    const k = shade(i);
    if (k > 0) {
      // Hitam dengan alpha (1 - k) menggelapkan latar apa pun sebanyak bayangan aslinya.
      shadow[i] = 1;
      alpha[i] = Math.round((1 - k) * 255);
    } else if (d >= SOFT) {
      continue;
    } else {
      alpha[i] = d <= HARD ? 0 : Math.round(((d - HARD) / (SOFT - HARD)) * 255);
      if (d > HARD) continue;
    }
    const x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < size - w) push(i + w);
  }

  // Warna tepi yang memudar dibersihkan dari campuran latar, supaya tidak ada pinggiran berwarna.
  const out = new Uint8Array(size * 4);
  for (let i = 0; i < size; i++) {
    const a = (alpha[i] ?? 255) / 255;
    for (let c = 0; c < 3; c++) {
      const value = channel(i, c);
      const clean = shadow[i] ? 0 : a > 0 && a < 1 ? (value - (1 - a) * (bg[c] ?? 0)) / a : value;
      out[i * 4 + c] = Math.max(0, Math.min(255, Math.round(clean)));
    }
    out[i * 4 + 3] = alpha[i] ?? 255;
  }
  const encoder = Bun.spawn(
    [
      'ffmpeg',
      '-v',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      `${w}x${h}`,
      '-i',
      '-',
      '-pix_fmt',
      'rgba',
      output,
    ],
    { stdin: 'pipe' },
  );
  encoder.stdin.write(out);
  await encoder.stdin.end();
  if ((await encoder.exited) !== 0) throw new Error(`${input}: ffmpeg gagal menulis ${output}`);
  console.log(`${input} -> ${output} (latar rgb ${bg.join(', ')})`);
}
