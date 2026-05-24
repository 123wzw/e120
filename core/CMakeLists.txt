cmake_minimum_required(VERSION 3.15)
project(FEMSolver)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

include_directories(${CMAKE_CURRENT_SOURCE_DIR}/eigen)

add_executable(fem_solver
    fem_solver.cpp
    wasm_bindings.cpp
)

set_target_properties(fem_solver PROPERTIES
    LINK_FLAGS "\
        --bind \
        -s ALLOW_MEMORY_GROWTH=1 \
        -s MODULARIZE=1 \
        -s EXPORT_NAME='createFEMModule' \
        -s USE_PTHREADS=1 \
        -s PTHREAD_POOL_SIZE=8 \
        -s WASM_MEM_MAX=512MB \
        -O3 \
    "
    SUFFIX ".js"
)

target_compile_options(fem_solver PRIVATE
    -pthread
    -O3
)
