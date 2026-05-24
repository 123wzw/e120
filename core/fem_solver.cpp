#include "fem_solver.h"
#include <fstream>
#include <sstream>
#include <iostream>
#include <cmath>
#include <chrono>
#include <mutex>
#include <atomic>

#ifdef __EMSCRIPTEN__
#include <emscripten/threading.h>
#include <pthread.h>
#endif

FEMSolver::FEMSolver() : sourceFunc_(nullptr), numThreads_(1) {
    stats_ = {0, 0, 0, 1, 0, 0};
}

FEMSolver::~FEMSolver() {}

void FEMSolver::setMesh(const std::vector<Point>& nodes, const std::vector<Triangle>& elements) {
    clear();
    nodes_ = nodes;
    elements_ = elements;
}

void FEMSolver::setDirichletBC(const std::vector<BoundaryCondition>& bcs) {
    dirichletBCs_ = bcs;
}

void FEMSolver::setSourceFunction(double (*f)(double, double)) {
    sourceFunc_ = f;
}

void FEMSolver::setNumThreads(int numThreads) {
    numThreads_ = std::max(1, numThreads);
}

int FEMSolver::getNumThreads() const {
    return numThreads_;
}

PerformanceStats FEMSolver::getStats() const {
    return stats_;
}

double FEMSolver::getTimeMs() {
    return std::chrono::duration<double, std::milli>(
        std::chrono::high_resolution_clock::now().time_since_epoch()
    ).count();
}

double FEMSolver::computeArea(const Triangle& tri) const {
    const Point& p0 = nodes_[tri.v[0]];
    const Point& p1 = nodes_[tri.v[1]];
    const Point& p2 = nodes_[tri.v[2]];
    return 0.5 * std::abs((p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x));
}

void FEMSolver::assembleStiffnessMatrixSerial() {
    int n = nodes_.size();
    K_.resize(n, n);
    std::vector<Eigen::Triplet<double>> triplets;
    triplets.reserve(elements_.size() * 9);

    for (const auto& tri : elements_) {
        double area = computeArea(tri);
        if (area < 1e-10) continue;

        const Point& p0 = nodes_[tri.v[0]];
        const Point& p1 = nodes_[tri.v[1]];
        const Point& p2 = nodes_[tri.v[2]];

        double b[3] = {p1.y - p2.y, p2.y - p0.y, p0.y - p1.y};
        double c[3] = {p2.x - p1.x, p0.x - p2.x, p1.x - p0.x};

        for (int i = 0; i < 3; i++) {
            for (int j = 0; j < 3; j++) {
                double val = (b[i] * b[j] + c[i] * c[j]) / (4.0 * area);
                triplets.emplace_back(tri.v[i], tri.v[j], val);
            }
        }
    }

    K_.setFromTriplets(triplets.begin(), triplets.end());
}

void FEMSolver::assembleStiffnessMatrixParallel() {
    int n = nodes_.size();
    K_.resize(n, n);

    int numElems = elements_.size();
    int chunkSize = (numElems + numThreads_ - 1) / numThreads_;

    std::vector<std::vector<Eigen::Triplet<double>>> localTriplets(numThreads_);
    for (auto& lt : localTriplets) {
        lt.reserve(chunkSize * 9);
    }

#ifdef __EMSCRIPTEN__
    std::atomic<int> nextChunk(0);
    
    auto workerFunc = [&](int threadId) {
        while (true) {
            int chunkIdx = nextChunk.fetch_add(1);
            if (chunkIdx >= numThreads_) break;

            int start = chunkIdx * chunkSize;
            int end = std::min(start + chunkSize, numElems);

            for (int e = start; e < end; e++) {
                const auto& tri = elements_[e];
                double area = computeArea(tri);
                if (area < 1e-10) continue;

                const Point& p0 = nodes_[tri.v[0]];
                const Point& p1 = nodes_[tri.v[1]];
                const Point& p2 = nodes_[tri.v[2]];

                double b[3] = {p1.y - p2.y, p2.y - p0.y, p0.y - p1.y};
                double c[3] = {p2.x - p1.x, p0.x - p2.x, p1.x - p0.x};

                for (int i = 0; i < 3; i++) {
                    for (int j = 0; j < 3; j++) {
                        double val = (b[i] * b[j] + c[i] * c[j]) / (4.0 * area);
                        localTriplets[threadId].emplace_back(tri.v[i], tri.v[j], val);
                    }
                }
            }
        }
    };

    std::vector<pthread_t> threads(numThreads_ - 1);
    for (int t = 1; t < numThreads_; t++) {
        pthread_create(&threads[t - 1], nullptr, [](void* arg) -> void* {
            auto* data = static_cast<std::pair<decltype(workerFunc)*, int>*>(arg);
            (*data->first)(data->second);
            return nullptr;
        }, new std::pair<decltype(workerFunc)*, int>{&workerFunc, t});
    }
    workerFunc(0);

    for (auto& th : threads) {
        pthread_join(th, nullptr);
    }
#else
    for (int chunkIdx = 0; chunkIdx < numThreads_; chunkIdx++) {
        int start = chunkIdx * chunkSize;
        int end = std::min(start + chunkSize, numElems);

        for (int e = start; e < end; e++) {
            const auto& tri = elements_[e];
            double area = computeArea(tri);
            if (area < 1e-10) continue;

            const Point& p0 = nodes_[tri.v[0]];
            const Point& p1 = nodes_[tri.v[1]];
            const Point& p2 = nodes_[tri.v[2]];

            double b[3] = {p1.y - p2.y, p2.y - p0.y, p0.y - p1.y};
            double c[3] = {p2.x - p1.x, p0.x - p2.x, p1.x - p0.x};

            for (int i = 0; i < 3; i++) {
                for (int j = 0; j < 3; j++) {
                    double val = (b[i] * b[j] + c[i] * c[j]) / (4.0 * area);
                    localTriplets[chunkIdx].emplace_back(tri.v[i], tri.v[j], val);
                }
            }
        }
    }
#endif

    std::vector<Eigen::Triplet<double>> allTriplets;
    size_t totalSize = 0;
    for (const auto& lt : localTriplets) totalSize += lt.size();
    allTriplets.reserve(totalSize);
    
    for (auto& lt : localTriplets) {
        allTriplets.insert(allTriplets.end(), 
            std::make_move_iterator(lt.begin()), 
            std::make_move_iterator(lt.end()));
    }

    K_.setFromTriplets(allTriplets.begin(), allTriplets.end());
}

void FEMSolver::assembleStiffnessMatrix() {
    if (numThreads_ > 1) {
        assembleStiffnessMatrixParallel();
    } else {
        assembleStiffnessMatrixSerial();
    }
}

void FEMSolver::assembleLoadVector() {
    int n = nodes_.size();
    F_.resize(n);
    F_.setZero();

    for (const auto& tri : elements_) {
        double area = computeArea(tri);
        if (area < 1e-10) continue;

        for (int i = 0; i < 3; i++) {
            const Point& p = nodes_[tri.v[i]];
            double fval = sourceFunc_ ? sourceFunc_(p.x, p.y) : 1.0;
            F_(tri.v[i]) += fval * area / 3.0;
        }
    }
}

void FEMSolver::applyDirichletBC() {
    for (const auto& bc : dirichletBCs_) {
        int idx = bc.nodeIndex;
        if (idx >= 0 && idx < K_.rows()) {
            for (Eigen::SparseMatrix<double>::InnerIterator it(K_, idx); it; ++it) {
                F_(it.row()) -= it.value() * bc.value;
            }

            K_.row(idx).setZero();
            K_.col(idx).setZero();
            K_.coeffRef(idx, idx) = 1.0;
            F_(idx) = bc.value;
        }
    }
}

bool FEMSolver::solve() {
    if (nodes_.empty() || elements_.empty()) {
        std::cerr << "Error: Mesh not set!" << std::endl;
        return false;
    }

    double totalStart = getTimeMs();

    K_.resize(0, 0);
    K_.data().squeeze();
    F_.resize(0);
    U_.resize(0);

    double assembleStart = getTimeMs();
    assembleStiffnessMatrix();
    assembleLoadVector();
    applyDirichletBC();
    double assembleEnd = getTimeMs();

    double solveStart = getTimeMs();
    Eigen::SparseLU<Eigen::SparseMatrix<double>> solver;
    solver.analyzePattern(K_);
    solver.factorize(K_);

    if (solver.info() != Eigen::Success) {
        std::cerr << "Error: Matrix factorization failed!" << std::endl;
        return false;
    }

    U_ = solver.solve(F_);

    if (solver.info() != Eigen::Success) {
        std::cerr << "Error: Linear solve failed!" << std::endl;
        return false;
    }
    double solveEnd = getTimeMs();

    stats_.assembleTimeMs = assembleEnd - assembleStart;
    stats_.solveTimeMs = solveEnd - solveStart;
    stats_.totalTimeMs = solveEnd - totalStart;
    stats_.numThreads = numThreads_;
    stats_.numElements = elements_.size();
    stats_.numNodes = nodes_.size();

    return true;
}

std::vector<double> FEMSolver::getSolution() const {
    return std::vector<double>(U_.data(), U_.data() + U_.size());
}

const std::vector<Point>& FEMSolver::getNodes() const {
    return nodes_;
}

const std::vector<Triangle>& FEMSolver::getElements() const {
    return elements_;
}

void FEMSolver::clear() {
    nodes_.clear();
    elements_.clear();
    dirichletBCs_.clear();
    K_.resize(0, 0);
    K_.data().squeeze();
    F_.resize(0);
    U_.resize(0);
    stats_ = {0, 0, 0, numThreads_, 0, 0};
}

bool FEMSolver::loadMesh(const std::string& filename) {
    clear();
    std::ifstream file(filename);
    if (!file.is_open()) {
        std::cerr << "Error: Cannot open file " << filename << std::endl;
        return false;
    }

    std::string line;
    std::vector<Point> nodes;
    std::vector<Triangle> elements;
    bool readingNodes = false;
    bool readingElements = false;

    while (std::getline(file, line)) {
        if (line.find("$Nodes") != std::string::npos) {
            readingNodes = true;
            continue;
        }
        if (line.find("$EndNodes") != std::string::npos) {
            readingNodes = false;
            continue;
        }
        if (line.find("$Elements") != std::string::npos) {
            readingElements = true;
            continue;
        }
        if (line.find("$EndElements") != std::string::npos) {
            readingElements = false;
            continue;
        }

        std::istringstream iss(line);
        if (readingNodes) {
            int id;
            double x, y, z;
            if (iss >> id >> x >> y >> z) {
                nodes.emplace_back(x, y);
            }
        }
        if (readingElements) {
            int id, type, tags;
            if (iss >> id >> type >> tags) {
                if (type == 2) {
                    int tag, v0, v1, v2;
                    if (iss >> tag >> v0 >> v1 >> v2) {
                        elements.emplace_back(v0 - 1, v1 - 1, v2 - 1);
                    }
                }
            }
        }
    }

    file.close();
    setMesh(nodes, elements);
    return !nodes.empty() && !elements.empty();
}
