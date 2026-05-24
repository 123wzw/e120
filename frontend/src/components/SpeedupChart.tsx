import React from 'react';
import { SpeedupData } from '../types';

interface SpeedupChartProps {
  data: SpeedupData[];
  maxThreads: number;
}

const SpeedupChart: React.FC<SpeedupChartProps> = ({ data, maxThreads }) => {
  if (data.length === 0) {
    return (
      <div className="speedup-chart">
        <h4>并行加速比</h4>
        <p className="no-data">请运行不同线程数的基准测试</p>
      </div>
    );
  }

  const maxTime = Math.max(...data.map(d => d.time));
  const maxSpeedup = Math.max(...data.map(d => d.speedup), maxThreads);
  
  const chartWidth = 300;
  const chartHeight = 200;
  const padding = { top: 20, right: 20, bottom: 40, left: 50 };
  const plotWidth = chartWidth - padding.left - padding.right;
  const plotHeight = chartHeight - padding.top - padding.bottom;

  const getX = (threads: number) => padding.left + ((threads - 1) / (maxThreads - 1 || 1)) * plotWidth;
  const getY = (speedup: number) => padding.top + plotHeight - (speedup / (maxSpeedup || 1)) * plotHeight;

  const idealLine = [];
  for (let t = 1; t <= maxThreads; t++) {
    idealLine.push({ x: getX(t), y: getY(t) });
  }

  return (
    <div className="speedup-chart">
      <h4>并行加速比分析</h4>
      <svg width={chartWidth} height={chartHeight}>
        <defs>
          <linearGradient id="areaGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#4CAF50" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#4CAF50" stopOpacity="0.05" />
          </linearGradient>
        </defs>
        
        {[1, 2, 3, 4].map(s => (
          <line
            key={`grid-${s}`}
            x1={padding.left}
            y1={getY(s)}
            x2={chartWidth - padding.right}
            y2={getY(s)}
            stroke="#eee"
            strokeDasharray="3,3"
          />
        ))}
        
        <line
          x1={padding.left}
          y1={padding.top}
          x2={padding.left}
          y2={chartHeight - padding.bottom}
          stroke="#333"
          strokeWidth="1"
        />
        <line
          x1={padding.left}
          y1={chartHeight - padding.bottom}
          x2={chartWidth - padding.right}
          y2={chartHeight - padding.bottom}
          stroke="#333"
          strokeWidth="1"
        />

        <polyline
          points={idealLine.map(p => `${p.x},${p.y}`).join(' ')}
          fill="none"
          stroke="#ddd"
          strokeWidth="1"
          strokeDasharray="5,5"
        />

        {data.length > 1 && (
          <polyline
            points={data.map(d => `${getX(d.threads)},${getY(d.speedup)}`).join(' ')}
            fill="url(#areaGradient)"
            stroke="none"
          />
        )}

        {data.length > 1 && (
          <polyline
            points={data.map(d => `${getX(d.threads)},${getY(d.speedup)}`).join(' ')}
            fill="none"
            stroke="#4CAF50"
            strokeWidth="2"
          />
        )}

        {data.map((d, i) => (
          <circle
            key={i}
            cx={getX(d.threads)}
            cy={getY(d.speedup)}
            r="5"
            fill="#4CAF50"
            stroke="#fff"
            strokeWidth="2"
          />
        ))}

        <text x={chartWidth / 2} y={chartHeight - 8} textAnchor="middle" fontSize="10" fill="#666">
          线程数
        </text>
        <text x={12} y={chartHeight / 2} textAnchor="middle" fontSize="10" fill="#666"
          transform={`rotate(-90, 12, ${chartHeight / 2})`}>
          加速比
        </text>

        {data.slice(0, 1).concat(data.slice(-1)).map((d, i, arr) => (
          <text
            key={i}
            x={getX(d.threads) + (arr.length > 1 && i === 0 ? 15 : -15)}
            y={getY(d.speedup) - 10}
            textAnchor="middle"
            fontSize="9"
            fill="#4CAF50"
            fontWeight="bold"
          >
            {d.speedup.toFixed(2)}x
          </text>
        ))}
      </svg>

      <div className="legend">
        <span className="legend-item">
          <span className="legend-line actual"></span> 实际加速比
        </span>
        <span className="legend-item">
          <span className="legend-line ideal"></span> 理想线性加速
        </span>
      </div>

      <div className="stats-summary">
        <div className="stat">
          <span className="label">最佳加速比:</span>
          <span className="value">{data.length > 0 ? Math.max(...data.map(d => d.speedup)).toFixed(2) : 'N/A'}x</span>
        </div>
        <div className="stat">
          <span className="label">效率:</span>
          <span className="value">
            {data.length > 0 ? ((Math.max(...data.map(d => d.speedup)) / maxThreads) * 100).toFixed(1) : 'N/A'}%
          </span>
        </div>
      </div>
    </div>
  );
};

export default SpeedupChart;
