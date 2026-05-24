@echo off
echo Building FEM Solver WASM module with Threads support...

if not exist "eigen" (
    echo Downloading Eigen library...
    powershell -Command "Invoke-WebRequest -Uri 'https://gitlab.com/libeigen/eigen/-/archive/3.4.0/eigen-3.4.0.zip' -OutFile 'eigen.zip'"
    powershell -Command "Expand-Archive -Path 'eigen.zip' -DestinationPath '.' -Force"
    powershell -Command "Rename-Item -Path 'eigen-3.4.0' -NewName 'eigen' -Force"
    del eigen.zip
)

if not exist "build" mkdir build
cd build

emcmake cmake .. -G "MinGW Makefiles"
emmake make

echo Build complete!
cd ..
