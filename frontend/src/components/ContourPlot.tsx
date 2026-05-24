import React, { useRef, useEffect } from 'react';
import { Mesh } from '../types';
import { interpolateColor, getTriangleAverageValue } from '../utils/contour';

interface ContourPlotProps {
  mesh: Mesh | null;
  solution: number[] | null;
  showMesh: boolean;
}

const ContourPlot: React.FC<ContourPlotProps> = ({ mesh, solution, showMesh }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !mesh) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const padding = 30;

    ctx.clearRect(0, 0, width, height);

    const xs = mesh.nodes.map((n) => n[0]);
    const ys = mesh.nodes.map((n) => n[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const scaleX = (width - 2 * padding) / (maxX - minX || 1);
    const scaleY = (height - 2 * padding) / (maxY - minY || 1);
    const scale = Math.min(scaleX, scaleY);

    const toCanvasX = (x: number) => padding + (x - minX) * scale;
    const toCanvasY = (y: number) => height - padding - (y - minY) * scale;

    const minVal = solution ? Math.min(...solution) : 0;
    const maxVal = solution ? Math.max(...solution) : 1;

    mesh.elements.forEach((elem) => {
      const [i, j, k] = elem;
      const p0 = mesh.nodes[i];
      const p1 = mesh.nodes[j];
      const p2 = mesh.nodes[k];

      ctx.beginPath();
      ctx.moveTo(toCanvasX(p0[0]), toCanvasY(p0[1]));
      ctx.lineTo(toCanvasX(p1[0]), toCanvasY(p1[1]));
      ctx.lineTo(toCanvasX(p2[0]), toCanvasY(p2[1]));
      ctx.closePath();

      if (solution) {
        const avgValue = getTriangleAverageValue(elem, solution);
        ctx.fillStyle = interpolateColor(avgValue, minVal, maxVal);
        ctx.fill();
      } else {
        ctx.fillStyle = '#e0e0e0';
        ctx.fill();
      }

      if (showMesh) {
        ctx.strokeStyle = '#666';
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }
    });

    if (solution) {
      const numColors = 10;
      const barWidth = 20;
      const barHeight = height - 2 * padding;
      const barX = width - padding - barWidth - 10;

      for (let i = 0; i < numColors; i++) {
        const t = i / numColors;
        const val = minVal + (maxVal - minVal) * t;
        ctx.fillStyle = interpolateColor(val, minVal, maxVal);
        ctx.fillRect(barX, padding + (1 - t - 1 / numColors) * barHeight, barWidth, barHeight / numColors + 1);
      }

      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      ctx.strokeRect(barX, padding, barWidth, barHeight);

      ctx.fillStyle = '#000';
      ctx.font = '12px Arial';
      ctx.textAlign = 'left';
      ctx.fillText(maxVal.toFixed(2), barX + barWidth + 5, padding + 5);
      ctx.fillText(((minVal + maxVal) / 2).toFixed(2), barX + barWidth + 5, padding + barHeight / 2);
      ctx.fillText(minVal.toFixed(2), barX + barWidth + 5, padding + barHeight);
    }

    ctx.fillStyle = '#000';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('X', width / 2, height - 5);
    ctx.save();
    ctx.translate(15, height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Y', 0, 0);
    ctx.restore();

  }, [mesh, solution, showMesh]);

  return (
    <canvas
      ref={canvasRef}
      width={500}
      height={400}
      style={{ border: '1px solid #ccc' }}
    />
  );
};

export default ContourPlot;
