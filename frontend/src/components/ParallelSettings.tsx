import React, { useState } from 'react';

interface ParallelSettingsProps {
  numThreads: number;
  onThreadsChange: (threads: number) => void;
  onBenchmark: () => void;
  isBenchmarking: boolean;
  threadsSupported: boolean;
  maxThreads: number;
}

const ParallelSettings: React.FC<ParallelSettingsProps> = ({
  numThreads,
  onThreadsChange,
  onBenchmark,
  isBenchmarking,
  threadsSupported,
  maxThreads,
}) => {
  return (
    <div className="parallel-settings">
      <h3>并行计算设置</h3>

      {!threadsSupported && (
        <div className="warning">
          ⚠️ SharedArrayBuffer 不可用，仅支持单线程模式。
          <br />
          <small>请确保服务器配置了正确的COOP/COEP响应头</small>
        </div>
      )}

      <div className="form-row">
        <label>线程数:</label>
        <input
          type="range"
          min="1"
          max={maxThreads}
          value={numThreads}
          onChange={(e) => onThreadsChange(parseInt(e.target.value))}
          disabled={!threadsSupported}
        />
        <span className="thread-count">{numThreads}</span>
      </div>

      <div className="thread-info">
        <small>可用CPU核心: {navigator.hardwareConcurrency || '未知'}</small>
      </div>

      <button
        className="benchmark-btn"
        onClick={onBenchmark}
        disabled={!threadsSupported || isBenchmarking}
      >
        {isBenchmarking ? '基准测试中...' : '运行加速比基准测试'}
      </button>

      <div className="hint">
        <p>💡 提示:</p>
        <ul>
          <li>刚度矩阵组装阶段可并行加速</li>
          <li>建议线程数 ≤ CPU核心数</li>
          <li>小规模网格并行开销可能大于收益</li>
        </ul>
      </div>
    </div>
  );
};

export default ParallelSettings;
