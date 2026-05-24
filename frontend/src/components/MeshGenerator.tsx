import React, { useState } from 'react';
import axios from 'axios';
import { Mesh } from '../types';

interface MeshGeneratorProps {
  onMeshGenerated: (mesh: Mesh) => void;
  onFileUpload: (mesh: Mesh) => void;
}

const MeshGenerator: React.FC<MeshGeneratorProps> = ({ onMeshGenerated, onFileUpload }) => {
  const [width, setWidth] = useState(1);
  const [height, setHeight] = useState(1);
  const [nx, setNx] = useState(10);
  const [ny, setNy] = useState(10);
  const [file, setFile] = useState<File | null>(null);

  const handleGenerate = async () => {
    try {
      const response = await axios.post('/api/generate-mesh', {
        width,
        height,
        nx,
        ny,
      });
      if (response.data.success) {
        onMeshGenerated(response.data.mesh);
      }
    } catch (error) {
      console.error('Failed to generate mesh:', error);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post('/api/upload-mesh', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (response.data.success) {
        onFileUpload(response.data.mesh);
      }
    } catch (error) {
      console.error('Failed to upload mesh:', error);
    }
  };

  return (
    <div className="mesh-generator">
      <h3>网格生成</h3>
      
      <div className="section">
        <h4>结构化网格</h4>
        <div className="form-row">
          <label>宽度:</label>
          <input
            type="number"
            value={width}
            onChange={(e) => setWidth(parseFloat(e.target.value))}
            step="0.1"
            min="0.1"
          />
        </div>
        <div className="form-row">
          <label>高度:</label>
          <input
            type="number"
            value={height}
            onChange={(e) => setHeight(parseFloat(e.target.value))}
            step="0.1"
            min="0.1"
          />
        </div>
        <div className="form-row">
          <label>X方向划分:</label>
          <input
            type="number"
            value={nx}
            onChange={(e) => setNx(parseInt(e.target.value))}
            min="2"
          />
        </div>
        <div className="form-row">
          <label>Y方向划分:</label>
          <input
            type="number"
            value={ny}
            onChange={(e) => setNy(parseInt(e.target.value))}
            min="2"
          />
        </div>
        <button onClick={handleGenerate}>生成网格</button>
      </div>

      <div className="section">
        <h4>上传网格文件 (.msh)</h4>
        <input type="file" accept=".msh" onChange={handleFileChange} />
        <button onClick={handleUpload} disabled={!file}>
          上传
        </button>
      </div>
    </div>
  );
};

export default MeshGenerator;
