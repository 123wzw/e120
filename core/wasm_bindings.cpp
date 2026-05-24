#include <emscripten/bind.h>
#include "fem_solver.h"
#include <vector>

using namespace emscripten;

struct PerformanceStatsWrapper {
    double assembleTimeMs;
    double solveTimeMs;
    double totalTimeMs;
    int numThreads;
    int numElements;
    int numNodes;
};

class FEMSolverWASM {
public:
    FEMSolverWASM() : solver_() {}

    ~FEMSolverWASM() {
        solver_.clear();
    }

    void setMesh(const val& nodes, const val& elements) {
        std::vector<Point> nodeVec;
        std::vector<Triangle> elemVec;

        int nodeCount = nodes["length"].as<int>();
        nodeVec.reserve(nodeCount);
        for (int i = 0; i < nodeCount; i++) {
            val node = nodes[i];
            nodeVec.emplace_back(
                node[0].as<double>(),
                node[1].as<double>()
            );
        }

        int elemCount = elements["length"].as<int>();
        elemVec.reserve(elemCount);
        for (int i = 0; i < elemCount; i++) {
            val elem = elements[i];
            elemVec.emplace_back(
                elem[0].as<int>(),
                elem[1].as<int>(),
                elem[2].as<int>()
            );
        }

        solver_.setMesh(nodeVec, elemVec);
    }

    void setDirichletBC(const val& bcs) {
        std::vector<BoundaryCondition> bcVec;
        int bcCount = bcs["length"].as<int>();
        bcVec.reserve(bcCount);
        for (int i = 0; i < bcCount; i++) {
            val bc = bcs[i];
            bcVec.emplace_back(
                bc["nodeIndex"].as<int>(),
                bc["value"].as<double>()
            );
        }
        solver_.setDirichletBC(bcVec);
    }

    void setNumThreads(int numThreads) {
        solver_.setNumThreads(numThreads);
    }

    int getNumThreads() const {
        return solver_.getNumThreads();
    }

    bool solve() {
        return solver_.solve();
    }

    val getSolution() const {
        val result = val::array();
        const auto& sol = solver_.getSolution();
        for (size_t i = 0; i < sol.size(); i++) {
            result.call<void>("push", sol[i]);
        }
        return result;
    }

    val getNodes() const {
        val result = val::array();
        const auto& nodes = solver_.getNodes();
        for (size_t i = 0; i < nodes.size(); i++) {
            val point = val::array();
            point.call<void>("push", nodes[i].x);
            point.call<void>("push", nodes[i].y);
            result.call<void>("push", point);
        }
        return result;
    }

    val getElements() const {
        val result = val::array();
        const auto& elems = solver_.getElements();
        for (size_t i = 0; i < elems.size(); i++) {
            val tri = val::array();
            tri.call<void>("push", elems[i].v[0]);
            tri.call<void>("push", elems[i].v[1]);
            tri.call<void>("push", elems[i].v[2]);
            result.call<void>("push", tri);
        }
        return result;
    }

    val getStats() const {
        val result = val::object();
        const auto& stats = solver_.getStats();
        result.set("assembleTimeMs", stats.assembleTimeMs);
        result.set("solveTimeMs", stats.solveTimeMs);
        result.set("totalTimeMs", stats.totalTimeMs);
        result.set("numThreads", stats.numThreads);
        result.set("numElements", stats.numElements);
        result.set("numNodes", stats.numNodes);
        return result;
    }

    void clear() {
        solver_.clear();
    }

    void deleteSolver() {
        solver_.clear();
    }

private:
    FEMSolver solver_;
};

EMSCRIPTEN_BINDINGS(fem_module) {
    class_<FEMSolverWASM>("FEMSolver")
        .constructor<>()
        .function("setMesh", &FEMSolverWASM::setMesh)
        .function("setDirichletBC", &FEMSolverWASM::setDirichletBC)
        .function("setNumThreads", &FEMSolverWASM::setNumThreads)
        .function("getNumThreads", &FEMSolverWASM::getNumThreads)
        .function("solve", &FEMSolverWASM::solve)
        .function("getSolution", &FEMSolverWASM::getSolution)
        .function("getNodes", &FEMSolverWASM::getNodes)
        .function("getElements", &FEMSolverWASM::getElements)
        .function("getStats", &FEMSolverWASM::getStats)
        .function("clear", &FEMSolverWASM::clear)
        .function("delete", &FEMSolverWASM::deleteSolver);
}
