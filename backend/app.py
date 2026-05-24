from flask import Flask, request, jsonify, send_from_directory, make_response
from flask_cors import CORS
import os
import meshio
import numpy as np

app = Flask(__name__)
CORS(app)

UPLOAD_FOLDER = 'uploads'
STATIC_FOLDER = '../frontend/build'
WASM_FOLDER = '../core/build'
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

@app.after_request
def add_coop_headers(response):
    response.headers['Cross-Origin-Opener-Policy'] = 'same-origin'
    response.headers['Cross-Origin-Embedder-Policy'] = 'require-corp'
    response.headers['Cross-Origin-Resource-Policy'] = 'same-origin'
    return response

def read_msh_file(filepath):
    try:
        mesh = meshio.read(filepath)
        points = mesh.points[:, :2].tolist()
        cells = []
        for cell_block in mesh.cells:
            if cell_block.type == 'triangle':
                cells.extend(cell_block.data.tolist())
        return {'nodes': points, 'elements': cells}
    except Exception as e:
        return None

@app.route('/api/upload-mesh', methods=['POST'])
def upload_mesh():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
    
    if file and file.filename.endswith('.msh'):
        filepath = os.path.join(UPLOAD_FOLDER, file.filename)
        file.save(filepath)
        
        mesh_data = read_msh_file(filepath)
        if mesh_data:
            return jsonify({
                'success': True,
                'mesh': mesh_data,
                'filename': file.filename
            })
        else:
            return jsonify({'error': 'Failed to parse mesh file'}), 400
    
    return jsonify({'error': 'Invalid file format'}), 400

@app.route('/api/wasm/<path:filename>')
def serve_wasm(filename):
    response = make_response(send_from_directory(WASM_FOLDER, filename))
    response.headers['Cross-Origin-Opener-Policy'] = 'same-origin'
    response.headers['Cross-Origin-Embedder-Policy'] = 'require-corp'
    if filename.endswith('.wasm'):
        response.headers['Content-Type'] = 'application/wasm'
    return response

@app.route('/api/generate-mesh', methods=['POST'])
def generate_mesh():
    data = request.json
    width = data.get('width', 1.0)
    height = data.get('height', 1.0)
    nx = data.get('nx', 10)
    ny = data.get('ny', 10)
    
    nodes = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x = (i / nx) * width
            y = (j / ny) * height
            nodes.append([x, y])
    
    elements = []
    for j in range(ny):
        for i in range(nx):
            n0 = j * (nx + 1) + i
            n1 = j * (nx + 1) + i + 1
            n2 = (j + 1) * (nx + 1) + i
            n3 = (j + 1) * (nx + 1) + i + 1
            elements.append([n0, n1, n2])
            elements.append([n1, n3, n2])
    
    return jsonify({
        'success': True,
        'mesh': {'nodes': nodes, 'elements': elements}
    })

@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve(path):
    if path != "" and os.path.exists(os.path.join(STATIC_FOLDER, path)):
        return send_from_directory(STATIC_FOLDER, path)
    else:
        return send_from_directory(STATIC_FOLDER, 'index.html')

if __name__ == '__main__':
    app.run(debug=True, port=5000, threaded=True)
