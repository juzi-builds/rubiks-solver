# rubiks-solver

Entry for the make.fun bounty [rubiks-cube-solver-01-run-20261206](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206).

A Kociemba two-phase solver written in C and compiled to WebAssembly (`solver.wasm`, loaded by `main.ts`):
six symmetry views, exact phase-1/phase-2 meet-in-the-middle tables, and a two-sided (sandwich) MITM search
that meets a premove tail against an A-side index. Search is budgeted by node count only (no clock reads),
so output is deterministic across runs.

Fallback if the WASM path fails: `cube.mjs`/`twophase.mjs` are the cubejs two-phase implementation (MIT,
see headers in those files), used at its first solution of at most 22 moves.
