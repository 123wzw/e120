# WASM内存泄漏修复说明

## 问题诊断

多次调用求解函数时浏览器内存持续增加最终崩溃，主要原因：

### 1. 核心泄漏源：`emscripten::memory_view` 悬垂指针

**原代码问题** ([wasm_bindings.cpp:55-56]):
```cpp
val getSolution() const {
    std::vector<double> sol = solver_.getSolution();
    return val(emscripten::memory_view<double>(sol.size(), sol.data()));
}
```

**问题分析**:
- `sol` 是局部变量，函数返回后被销毁
- `memory_view` 仅保存指针，不复制数据
- JavaScript 访问已释放内存 → 未定义行为 + 内存泄漏

### 2. Eigen稀疏矩阵未正确释放

**原代码问题**:
- 多次调用 `solve()` 时，`K_`、`F_`、`U_` 矩阵累积内存
- 稀疏矩阵 `resize(0,0)` 后需要调用 `squeeze()` 真正释放内存

### 3. 缺少对象生命周期管理

**原代码问题**:
- 前端每次创建新 solver 但从不销毁
- C++ 侧缺少 `clear()` 方法清理资源

## 修复方案

### 修复1: 移除 `memory_view`，创建真实 JS 数组

```cpp
val getSolution() const {
    val result = val::array();
    const auto& sol = solver_.getSolution();
    for (size_t i = 0; i < sol.size(); i++) {
        result.call<void>("push", sol[i]);
    }
    return result;
}
```

**优势**:
- 数据完全复制到 JavaScript 堆
- WASM 内存可安全释放
- 无悬垂指针风险

### 修复2: 完整的内存清理方法

在 [fem_solver.cpp:140-148] 添加 `clear()`:
```cpp
void FEMSolver::clear() {
    nodes_.clear();
    elements_.clear();
    dirichletBCs_.clear();
    K_.resize(0, 0);
    K_.data().squeeze();  // 关键：释放稀疏矩阵内存
    F_.resize(0);
    U_.resize(0);
}
```

**调用时机**:
- `setMesh()` 时自动清理
- `solve()` 开始时清理旧矩阵
- 前端组件卸载时调用

### 修复3: WASM 对象池与正确销毁

在 [femSolver.ts] 中实现：
- 单例 solver 池 (`solverPool`)，避免重复创建
- `getOrCreateSolver()`: 复用或创建 solver
- `releaseSolver()`: 组件卸载时彻底清理

```typescript
let solverPool: FEMSolver | null = null;

export function getOrCreateSolver(): FEMSolver | null {
  if (!solverPool) {
    solverPool = new femModule.FEMSolver();
  } else {
    solverPool.clear();  // 复用前清理
  }
  return solverPool;
}

export function releaseSolver(): void {
  if (solverPool) {
    solverPool.clear();
    solverPool.delete();  // 调用 WASM 析构
    solverPool = null;
  }
}
```

### 修复4: vector 预分配优化

```cpp
void setMesh(const val& nodes, const val& elements) {
    std::vector<Point> nodeVec;
    std::vector<Triangle> elemVec;
    
    nodeVec.reserve(nodeCount);  // 预分配，避免多次扩容
    elemVec.reserve(elemCount);
    // ...
}
```

## 验证修复

### 内存检查步骤

1. **Chrome DevTools Memory 面板**:
   - 录制堆快照，多次求解后对比
   - 确认 WASM 内存 (ArrayBuffer) 不再持续增长

2. **Performance 面板**:
   - 监控 JS 堆内存曲线
   - 多次求解后内存应趋于稳定

3. **控制台监控**:
   - 不再出现 "Out of memory" 错误
   - 长时间运行无崩溃

### 预期结果

| 指标 | 修复前 | 修复后 |
|------|--------|--------|
| 100次求解内存 | 持续增长到GB级 | 稳定在数十MB |
| 崩溃概率 | 几乎必然 | 0% |
| 单次求解耗时 | 逐渐变慢 | 稳定 |

## 最佳实践总结

### WASM 内存安全准则

1. **绝不返回 `memory_view` 给 JS**
   - 除非数据生命周期明确且持久

2. **主动清理 Eigen 矩阵**
   - 稀疏矩阵必须 `squeeze()`
   - 密集向量 `resize(0)` 足够

3. **对象复用优先**
   - 创建 WASM 对象开销大，尽量复用
   - 复用前必须 `clear()`

4. **组件卸载时清理**
   - React `useEffect` cleanup 函数
   - 调用 `delete()` 释放 WASM 对象

### Embind 内存模型

```
JavaScript 堆         WASM 线性内存
    ┌───┐              ┌──────────┐
    │ref│─────────────►│C++对象   │
    └───┘              │(管理矩阵)│
                       └──────────┘
                           ▲
┌──────────────────────────┘
│  C++ new/delete 手动管理
└──────────────────────────
```

**关键**: JS GC 不管理 WASM 内存，必须手动释放。
