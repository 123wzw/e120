import { FEMModule, FEMSolver, Mesh, BoundaryCondition, PerformanceStats } from '../types';

declare global {
  interface Window {
    createFEMModule: () => Promise<FEMModule>;
    crossOriginIsolated?: boolean;
  }
}

let femModule: FEMModule | null = null;
let solverPool: FEMSolver | null = null;
let serialBaseline: number | null = null;

export async function loadFEMModule(): Promise<FEMModule> {
  if (femModule) {
    return femModule;
  }

  const script = document.createElement('script');
  script.src = '/api/wasm/fem_solver.js';
  document.body.appendChild(script);

  await new Promise<void>((resolve, reject) => {
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load WASM module'));
  });

  femModule = await window.createFEMModule();
  return femModule;
}

export function isThreadsSupported(): boolean {
  return typeof SharedArrayBuffer !== 'undefined' && window.crossOriginIsolated === true;
}

export function getOrCreateSolver(): FEMSolver | null {
  if (!femModule) {
    return null;
  }
  
  if (!solverPool) {
    solverPool = new femModule.FEMSolver();
  } else {
    solverPool.clear();
  }
  
  return solverPool;
}

export function releaseSolver(): void {
  if (solverPool) {
    solverPool.clear();
    solverPool.delete();
    solverPool = null;
  }
  serialBaseline = null;
}

export function solvePoisson(
  solver: FEMSolver,
  mesh: Mesh,
  boundaryConditions: BoundaryCondition[],
  numThreads: number = 1
): { solution: number[] | null; stats: PerformanceStats | null } {
  solver.setMesh(mesh.nodes, mesh.elements);
  solver.setDirichletBC(boundaryConditions);
  solver.setNumThreads(numThreads);
  
  const success = solver.solve();
  if (!success) {
    return { solution: null, stats: null };
  }
  
  const solution = solver.getSolution();
  const stats = solver.getStats();
  
  solver.clear();
  
  return { solution, stats };
}

export function calculateSpeedup(
  parallelStats: PerformanceStats,
  serialTime: number
): number {
  if (serialTime === 0) return 1;
  return serialTime / parallelStats.assembleTimeMs;
}

export function setSerialBaseline(time: number): void {
  serialBaseline = time;
}

export function getSerialBaseline(): number | null {
  return serialBaseline;
}
