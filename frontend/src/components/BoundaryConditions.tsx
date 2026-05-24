import React, { useState } from 'react';
import { Mesh, BoundaryCondition } from '../types';

interface BoundaryConditionsProps {
  mesh: Mesh | null;
  onBCSet: (bcs: BoundaryCondition[]) => void;
}

const BoundaryConditions: React.FC<BoundaryConditionsProps> = ({ mesh, onBCSet }) => {
  const [leftValue, setLeftValue] = useState(0);
  const [rightValue, setRightValue] = useState(0);
  const [bottomValue, setBottomValue] = useState(0);
  const [topValue, setTopValue] = useState(1);

  const detectBoundaryNodes = (): {
    left: number[];
    right: number[];
    bottom: number[];
    top: number[];
  } => {
    if (!mesh) return { left: [], right: [], bottom: [], top: [] };

    const left: number[] = [];
    const right: number[] = [];
    const bottom: number[] = [];
    const top: number[] = [];

    const xs = mesh.nodes.map((n) => n[0]);
    const ys = mesh.nodes.map((n) => n[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    mesh.nodes.forEach((node, index) => {
      const [x, y] = node;
      if (Math.abs(x - minX) < 1e-6) left.push(index);
      if (Math.abs(x - maxX) < 1e-6) right.push(index);
      if (Math.abs(y - minY) < 1e-6) bottom.push(index);
      if (Math.abs(y - maxY) < 1e-6) top.push(index);
    });

    return { left, right, bottom, top };
  };

  const applyBoundaryConditions = () => {
    const boundaries = detectBoundaryNodes();
    const bcs: BoundaryCondition[] = [];

    boundaries.left.forEach((idx) => bcs.push({ nodeIndex: idx, value: leftValue }));
    boundaries.right.forEach((idx) => bcs.push({ nodeIndex: idx, value: rightValue }));
    boundaries.bottom.forEach((idx) => bcs.push({ nodeIndex: idx, value: bottomValue }));
    boundaries.top.forEach((idx) => bcs.push({ nodeIndex: idx, value: topValue }));

    onBCSet(bcs);
  };

  return (
    <div className="boundary-conditions">
      <h3>边界条件设置</h3>
      
      <div className="form-row">
        <label>左边界值:</label>
        <input
          type="number"
          value={leftValue}
          onChange={(e) => setLeftValue(parseFloat(e.target.value))}
          step="0.1"
        />
      </div>
      <div className="form-row">
        <label>右边界值:</label>
        <input
          type="number"
          value={rightValue}
          onChange={(e) => setRightValue(parseFloat(e.target.value))}
          step="0.1"
        />
      </div>
      <div className="form-row">
        <label>下边界值:</label>
        <input
          type="number"
          value={bottomValue}
          onChange={(e) => setBottomValue(parseFloat(e.target.value))}
          step="0.1"
        />
      </div>
      <div className="form-row">
        <label>上边界值:</label>
        <input
          type="number"
          value={topValue}
          onChange={(e) => setTopValue(parseFloat(e.target.value))}
          step="0.1"
        />
      </div>
      
      <button onClick={applyBoundaryConditions} disabled={!mesh}>
        应用边界条件
      </button>
    </div>
  );
};

export default BoundaryConditions;
