import React, { useState, useEffect } from 'react';
import MeshGenerator from './components/MeshGenerator';
import BoundaryConditions from './components/BoundaryConditions';
import ContourPlot from './components/ContourPlot';
import ParallelSettings from './components/ParallelSettings';
import SpeedupChart from './components/SpeedupChart';
import { Mesh, BoundaryCondition, FEMSolver, SpeedupData, PerformanceStats } from './types';
import {
  loadFEMModule,
  getOrCreateSolver,
  releaseSolver,
  solvePoisson,
  isThreadsSupported,
} from './utils/femSolver';
import './App.css';

const App: React.FC = () => {
  const [mesh, setMesh] = useState<Mesh | null>(null);
  const [boundaryConditions, setBoundaryConditions] = useState<BoundaryCondition[]>([]);
  const [solution, setSolution] = useState<number[] | null>(null);
  const [showMesh, setShowMesh] = useState(true);
  const [wasmLoaded, setWasmLoaded] = useState(false);
  const [solver, setSolver] = useState<FEMSolver | null>(null);
  const [isSolving, setIsSolving] = useState(false);
  const [numThreads, setNumThreads] = useState(4);
  const [threadsSupported, setThreadsSupported] = useState(false);
  const [performanceStats, setPerformanceStats] = useState<PerformanceStats | null>(null);
  const [speedupData, setSpeedupData] = useState<SpeedupData[]>([]);
  const [isBenchmarking, setIsBenchmarking] = useState(false);

  const maxThreads = Math.min(navigator.hardwareConcurrency || 4, 8);

  useEffect(() => {
    const initWASM = async () => {
      try {
        await loadFEMModule();
        const newSolver = getOrCreateSolver();
        setSolver(newSolver);
        setWasmLoaded(true);
        setThreadsSupported(isThreadsSupported());
      } catch (error) {
        console.error('Failed to load WASM module:', error);
      }
    };
    initWASM();

    return () => {
      releaseSolver();
    };
  }, []);

  const handleSolve = () => {
    if (!solver || !mesh || boundaryConditions.length === 0) {
      alert('请先生成网格并设置边界条件');
      return;
    }

    setIsSolving(true);
    setTimeout(() => {
      const actualThreads = threadsSupported ? numThreads : 1;
      const { solution: sol, stats } = solvePoisson(solver, mesh, boundaryConditions, actualThreads);
      setSolution(sol);
      setPerformanceStats(stats);
      setIsSolving(false);
    }, 10);
  };

  const runBenchmark = async () => {
    if (!solver || !mesh || boundaryConditions.length === 0) {
      alert('请先生成网格并设置边界条件');
      return;
    }

    setIsBenchmarking(true);
    setSpeedupData([]);

    const results: SpeedupData[] = [];
    let serialTime = 0;

    for (let t = 1; t <= maxThreads; t++) {
      await new Promise<void>((resolve) => {
        setTimeout(() => {
          const { stats } = solvePoisson(solver, mesh, boundaryConditions, t);
          if (stats) {
            if (t === 1) {
              serialTime = stats.assembleTimeMs;
            }
            results.push({
              threads: t,
              time: stats.assembleTimeMs,
              speedup: serialTime > 0 ? serialTime / stats.assembleTimeMs : 1,
            });
          }
          resolve();
        }, 50);
      });
      setSpeedupData([...results]);
    }

    setIsBenchmarking(false);
  };

  const handleReset = () => {
    setMesh(null);
    setBoundaryConditions([]);
    setSolution(null);
    setPerformanceStats(null);
    setSpeedupData([]);
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>二维泊松方程有限元求解器</h1>
        <p>2D Poisson Equation FEM Solver - 支持并行计算</p>
      </header>

      <div className="app-container">
        <div className="sidebar">
          <MeshGenerator
            onMeshGenerated={(m) => {
              setMesh(m);
              setSolution(null);
              setPerformanceStats(null);
              setSpeedupData([]);
            }}
            onFileUpload={(m) => {
              setMesh(m);
              setSolution(null);
              setPerformanceStats(null);
              setSpeedupData([]);
            }}
          />

          <BoundaryConditions
            mesh={mesh}
            onBCSet={(bcs) => {
              setBoundaryConditions(bcs);
              setSolution(null);
            }}
          />

          <ParallelSettings
            numThreads={numThreads}
            onThreadsChange={setNumThreads}
            onBenchmark={runBenchmark}
            isBenchmarking={isBenchmarking}
            threadsSupported={threadsSupported}
            maxThreads={maxThreads}
          />

          <div className="control-panel">
            <h3>求解控制</h3>
            <div className="status">
              WASM模块: {wasmLoaded ? '✓ 已加载' : '加载中...'}
            </div>
            <div className="status">
              并行支持: {threadsSupported ? '✓ 已启用' : '✗ 不可用'}
            </div>
            <div className="status">
              网格节点数: {mesh ? mesh.nodes.length : 0}
            </div>
            <div className="status">
              单元数: {mesh ? mesh.elements.length : 0}
            </div>

            {performanceStats && (
              <div className="perf-stats">
                <h4>性能统计</h4>
                <p>使用线程数: {performanceStats.numThreads}</p>
                <p>矩阵组装: {performanceStats.assembleTimeMs.toFixed(2)} ms</p>
                <p>线性求解: {performanceStats.solveTimeMs.toFixed(2)} ms</p>
                <p>总耗时: {performanceStats.totalTimeMs.toFixed(2)} ms</p>
              </div>
            )}
            
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={showMesh}
                onChange={(e) => setShowMesh(e.target.checked)}
              />
              显示网格线
            </label>

            <button
              className="solve-btn"
              onClick={handleSolve}
              disabled={!wasmLoaded || !mesh || isSolving || isBenchmarking}
            >
              {isSolving ? '求解中...' : '开始求解'}
            </button>

            <button className="reset-btn" onClick={handleReset}>
              重置
            </button>
          </div>
        </div>

        <div className="main-content">
          <div className="plot-container">
            <h3>{solution ? '求解结果 (等值线图)' : '网格预览'}</h3>
            <ContourPlot mesh={mesh} solution={solution} showMesh={showMesh} />
            
            {solution && (
              <div className="solution-info">
                <p>最小值: {Math.min(...solution).toFixed(4)}</p>
                <p>最大值: {Math.max(...solution).toFixed(4)}</p>
              </div>
            )}
          </div>

          <div className="bottom-row">
            <div className="speedup-container">
              <SpeedupChart data={speedupData} maxThreads={maxThreads} />
            </div>

            <div className="info-panel">
              <h3>使用说明</h3>
              <ol>
                <li>生成结构化网格或上传 .msh 文件</li>
                <li>设置四个边界的Dirichlet条件值</li>
                <li>选择并行计算线程数（可选）</li>
                <li>点击"开始求解"运行有限元计算</li>
                <li>点击"基准测试"查看并行加速比</li>
              </ol>
              <div className="tech-info">
                <h4>技术实现</h4>
                <ul>
                  <li><strong>并行方案:</strong> WASM Threads + SharedArrayBuffer</li>
                  <li><strong>加速阶段:</strong> 刚度矩阵并行组装</li>
                  <li><strong>调度策略:</strong> 动态任务窃取</li>
                  <li><strong>求解器:</strong> Eigen SparseLU (串行)</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
