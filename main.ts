// Rubik's Cube solver for make.fun rubiks-cube-solver-01-run-20261206.
// Primary: C two-phase + MITM sandwich solver compiled to WebAssembly (solver.wasm.br, Brotli-compressed
// WASM decoded at runtime; every executed byte derives from the committed compressed file), node-budgeted, deterministic.
// Fallback (only if the WASM path fails): cubejs two-phase (cube.mjs/twophase.mjs, MIT, see file headers).
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve as jsSolve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const BUDGET_KNODES = 850000;

function writeSolution(id: string, movesText: string) {
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), movesText + '\n');
}

function jsFallback(id: string, facelets: string) {
  const cube = Cube.fromFacelets(facelets);
  if (cube === null) { writeSolution(id, ''); return; }
  const { moves } = jsSolve(cube, { maxLength: 22, first: true });
  writeSolution(id, (moves ?? []).map(moveName).join(' '));
}

const ids = readdirSync(I).sort();
const cubes: string[] = [];
for (const id of ids) {
  const raw = readFileSync(join(I, id, 'cube.txt'), 'utf8');
  const m = raw.match(/[URFDLB]{54}/);
  cubes.push(m ? m[0] : raw.trim().slice(0, 54));
}

let wasmOk = false;
if (ids.length === 10) {
  try {
    const wasmPath = fileURLToPath(new URL('./solver.wasm.br', import.meta.url));
    const bytes = brotliDecompressSync(readFileSync(wasmPath));
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const ex: any = instance.exports;
    const mem: WebAssembly.Memory = ex.memory;
    const inp: number = ex.getInput();
    const u8 = new Uint8Array(mem.buffer);
    for (let i = 0; i < 10; i++) for (let j = 0; j < 54; j++) u8[inp + i * 54 + j] = cubes[i].charCodeAt(j);
    const outLen: number = ex.solve(BUDGET_KNODES);
    const out = new TextDecoder().decode(new Uint8Array(mem.buffer, ex.getOutput(), outLen));
    const lines = out.split('\n');
    const moveRe = /^([URFDLB][2']?\s*)*$/;
    let allValid = lines.length >= 10;
    for (let i = 0; i < 10 && allValid; i++) {
      const line = (lines[i] ?? '').trim();
      if (!line || !moveRe.test(line)) allValid = false;
    }
    if (allValid) {
      for (let i = 0; i < 10; i++) writeSolution(ids[i], lines[i].trim());
      wasmOk = true;
    }
  } catch {
    wasmOk = false;
  }
}
if (!wasmOk) {
  initTables();
  for (let i = 0; i < ids.length; i++) jsFallback(ids[i], cubes[i]);
}
