#ifndef FEM_SOLVER_H
#define FEM_SOLVER_H

#include <vector>
#include <string>
#include <Eigen/Sparse>
#include <Eigen/Dense>

struct Point {
    double x, y;
    Point(double x = 0, double y = 0) : x(x), y(y) {}
};

struct Triangle {
    int v[3];
    Triangle(int v0 = 0, int v1 = 0, int v2 = 0) {
        v[0] = v0; v[1] = v1; v[2] = v2;
    }
};

struct BoundaryCondition {
    int nodeIndex;
    double value;
    BoundaryCondition(int idx = 0, double val = 0) : nodeIndex(idx), value(val) {}
};

struct PerformanceStats {
    double assembleTimeMs;
    double solveTimeMs;
    double totalTimeMs;
    int numThreads;
    int numElements;
    int numNodes;
};

class FEMSolver {
public:
    FEMSolver();
    ~FEMSolver();

    bool loadMesh(const std::string& filename);
    void setMesh(const std::vector<Point>& nodes, const std::vector<Triangle>& elements);
    void setDirichletBC(const std::vector<BoundaryCondition>& bcs);
    void setSourceFunction(double (*f)(double, double));
    void setNumThreads(int numThreads);
    int getNumThreads() const;
    bool solve();
    std::vector<double> getSolution() const;
    const std::vector<Point>& getNodes() const;
    const std::vector<Triangle>& getElements() const;
    PerformanceStats getStats() const;
    void clear();

private:
    void assembleStiffnessMatrix();
    void assembleStiffnessMatrixParallel();
    void assembleStiffnessMatrixSerial();
    void assembleLoadVector();
    void applyDirichletBC();
    double computeArea(const Triangle& tri) const;
    static double getTimeMs();

    std::vector<Point> nodes_;
    std::vector<Triangle> elements_;
    std::vector<BoundaryCondition> dirichletBCs_;
    Eigen::SparseMatrix<double> K_;
    Eigen::VectorXd F_;
    Eigen::VectorXd U_;
    double (*sourceFunc_)(double, double);
    int numThreads_;
    PerformanceStats stats_;
};

#endif
