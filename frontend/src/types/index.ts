export interface Point {
  x: number;
  y: number;
}

export interface Triangle {
  v: [number, number, number];
}

export interface Mesh {
  nodes: number[][];
  elements: number[][];
}

export interface BoundaryCondition {
  nodeIndex: number;
  value: number;
}

export interface PerformanceStats {
  assembleTimeMs: number;
  solveTimeMs: number;
  totalTimeMs: number;
  numThreads: number;
  numElements: number;
  numNodes: number;
}

export interface SpeedupData {
  threads: number;
  time: number;
  speedup: number;
}

export interface FEMModule {
  FEMSolver: new () => FEMSolver;
}

export interface FEMSolver {
  setMesh: (nodes: number[][], elements: number[][]) => void;
  setDirichletBC: (bcs: BoundaryCondition[]) => void;
  setNumThreads: (threads: number) => void;
  getNumThreads: () => number;
  solve: () => boolean;
  getSolution: () => number[];
  getNodes: () => number[][];
  getElements: () => number[][];
  getStats: () => PerformanceStats;
  clear: () => void;
  delete: () => void;
}
