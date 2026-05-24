import { Mesh } from '../types';

export function generateContourLevels(
  solution: number[],
  numLevels: number = 10
): number[] {
  const min = Math.min(...solution);
  const max = Math.max(...solution);
  const levels: number[] = [];
  
  for (let i = 0; i <= numLevels; i++) {
    levels.push(min + (max - min) * (i / numLevels));
  }
  
  return levels;
}

export function interpolateColor(value: number, min: number, max: number): string {
  const t = max === min ? 0 : (value - min) / (max - min);
  
  const r = Math.round(255 * t);
  const g = Math.round(255 * (1 - Math.abs(2 * t - 1)));
  const b = Math.round(255 * (1 - t));
  
  return `rgb(${r}, ${g}, ${b})`;
}

export function getTriangleCenter(
  triangle: number[],
  nodes: number[][]
): { x: number; y: number } {
  const [i, j, k] = triangle;
  return {
    x: (nodes[i][0] + nodes[j][0] + nodes[k][0]) / 3,
    y: (nodes[i][1] + nodes[j][1] + nodes[k][1]) / 3,
  };
}

export function getTriangleAverageValue(
  triangle: number[],
  solution: number[]
): number {
  return (
    (solution[triangle[0]] + solution[triangle[1]] + solution[triangle[2]]) / 3
  );
}
