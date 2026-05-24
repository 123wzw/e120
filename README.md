# 二维泊松方程有限元求解器

一个完整的有限元分析库，包含C++核心求解器（编译为WASM）、Python后端和React前端。

## 项目结构

```
e120/
├── core/                    # C++核心模块
│   ├── fem_solver.h         # 求解器头文件
│   ├── fem_solver.cpp       # 求解器实现
│   ├── wasm_bindings.cpp    # WASM绑定
│   ├── CMakeLists.txt       # CMake配置
│   └── build_wasm.bat       # 编译脚本
├── backend/                 # Python后端
│   ├── app.py               # Flask应用
│   └── requirements.txt     # Python依赖
├── frontend/                # React前端
│   ├── src/
│   │   ├── components/      # React组件
│   │   ├── utils/           # 工具函数
│   │   ├── types/           # TypeScript类型
│   │   ├── App.tsx          # 主应用
│   │   └── index.tsx        # 入口文件
│   ├── public/
│   ├── package.json
│   └── tsconfig.json
└── README.md
```

## 功能特性

### 核心求解器 (C++/WASM)
- 使用Eigen库进行稀疏矩阵运算
- 实现二维泊松方程的有限元求解
- 支持Dirichlet边界条件
- 编译为WebAssembly，可在浏览器中运行

### 前端界面 (TypeScript+React)
- 结构化三角形网格生成
- Gmsh .msh 文件上传
- 四边Dirichlet边界条件设置
- Canvas等值线图可视化
- 颜色条显示

### 后端服务 (Python+Flask)
- WASM模块静态文件服务
- .msh网格文件解析
- 程序化网格生成API

## 快速开始

### 1. 编译C++ WASM模块

**前置要求：**
- Emscripten SDK
- CMake
- MinGW Makefiles (Windows)

```bash
cd core
build_wasm.bat
```

脚本会自动下载Eigen库并编译WASM模块。

### 2. 启动Python后端

```bash
cd backend
pip install -r requirements.txt
python app.py
```

后端将在 `http://localhost:5000` 启动

### 3. 启动React前端开发服务器

```bash
cd frontend
npm install
npm start
```

前端将在 `http://localhost:3000` 启动

## 使用说明

1. **生成网格**：
   - 在左侧面板设置网格参数（宽度、高度、划分数量）
   - 点击"生成网格"
   - 或上传Gmsh .msh格式的网格文件

2. **设置边界条件**：
   - 设置左、右、下、上四个边界的Dirichlet值
   - 点击"应用边界条件"

3. **求解**：
   - 点击"开始求解"运行有限元计算
   - 求解完成后在右侧查看等值线图

## 技术细节

### 有限元方法

本项目使用线性三角形单元求解泊松方程：

```
-∇²u = f  在Ω内
 u = g    在∂Ω上
```

- 刚度矩阵装配：基于单元形函数导数计算
- 载荷向量装配：源项数值积分
- 边界条件处理：直接修正刚度矩阵和载荷向量
- 求解器：Eigen SparseLU分解

### WASM绑定

使用Emscripten的Embind技术将C++类暴露给JavaScript：
- `FEMSolver` 类完全绑定
- 支持JavaScript数组直接传递
- 内存自动管理

## 文件格式支持

### Gmsh .msh 格式
- 支持2D三角形网格
- 版本2.2和4.1格式
- 自动提取节点和单元信息

## 依赖库

- **C++**: Eigen 3.4.0
- **Python**: Flask, flask-cors, meshio, numpy
- **JavaScript**: React 18, TypeScript, Axios

## 开发说明

### 核心求解器扩展
在 `core/fem_solver.cpp` 中可以添加：
- Neumann边界条件
- 源项函数设置
- 高阶单元支持
- 后处理计算

### 前端扩展
在 `frontend/src/` 中可以添加：
- 更多可视化选项
- 网格编辑功能
- 参数化研究
- 结果导出

## 许可证

MIT License
