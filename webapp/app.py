"""
Blood Cell Classifier - Flask Web Application
Backend inference API using trained ResNet50 model.
"""

import os
import io
import base64
import logging
from PIL import Image

import torch
import torch.nn as nn
from torchvision import transforms
from torchvision.models import resnet50

from flask import Flask, request, jsonify, render_template

# ==========================================
# LOGGING SETUP
# ==========================================
logging.basicConfig(level=logging.INFO, format='[%(levelname)s] %(message)s')
logger = logging.getLogger(__name__)

# ==========================================
# CONFIGURATION
# ==========================================
MODEL_PATH = os.path.join(os.path.dirname(__file__), '..', 'resnet50_blood_cell.pth')
CLASS_NAMES = ['EOSINOPHIL', 'LYMPHOCYTE', 'MONOCYTE', 'NEUTROPHIL']

# Cell descriptions for richer UI
CELL_INFO = {
    'EOSINOPHIL': {
        'vi': 'Tế bào Bạch cầu Ưa axit',
        'description': 'Liên quan đến phản ứng dị ứng và nhiễm ký sinh trùng.',
        'icon': '🔴',
        'color': '#E63946'
    },
    'LYMPHOCYTE': {
        'vi': 'Tế bào Bạch cầu Lympho',
        'description': 'Thành phần quan trọng của hệ miễn dịch, chống virus và vi khuẩn.',
        'icon': '🔵',
        'color': '#4361EE'
    },
    'MONOCYTE': {
        'vi': 'Tế bào Bạch cầu Đơn nhân',
        'description': 'Tham gia vào phản ứng viêm và tiêu diệt mầm bệnh.',
        'icon': '🟠',
        'color': '#F4A261'
    },
    'NEUTROPHIL': {
        'vi': 'Tế bào Bạch cầu Trung tính',
        'description': 'Tuyến phòng thủ đầu tiên chống lại nhiễm trùng vi khuẩn.',
        'icon': '🟢',
        'color': '#2EC4B6'
    }
}

# ==========================================
# IMAGE TRANSFORM (matches val_test_transform in training)
# ==========================================
inference_transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406],
                         std=[0.229, 0.224, 0.225])
])

# ==========================================
# MODEL LOADING
# ==========================================
device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
logger.info(f'Using device: {device}')

def build_model():
    """Rebuilds the exact same ResNet50 architecture used during training."""
    model = resnet50(weights=None)
    num_features = model.fc.in_features  # 2048
    model.fc = nn.Sequential(
        nn.Dropout(0.4),
        nn.Linear(num_features, 256),
        nn.ReLU(),
        nn.Dropout(0.3),
        nn.Linear(256, len(CLASS_NAMES))
    )
    return model

def load_model():
    """Loads model weights from .pth file. Called once at startup."""
    if not os.path.exists(MODEL_PATH):
        raise FileNotFoundError(
            f"Model file not found at: {os.path.abspath(MODEL_PATH)}\n"
            "Make sure 'resnet50_blood_cell.pth' is in the XLAS_V4 root directory."
        )
    model = build_model()
    state_dict = torch.load(MODEL_PATH, map_location=device)
    model.load_state_dict(state_dict)
    model.to(device)
    model.eval()
    logger.info(f'Model loaded successfully from: {os.path.abspath(MODEL_PATH)}')
    return model

# Load model once globally
logger.info('Loading ResNet50 model...')
model = load_model()

# ==========================================
# FLASK APP
# ==========================================
app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16 MB max upload


@app.route('/')
def index():
    """Serve the main page."""
    return render_template('index.html', cell_info=CELL_INFO)


@app.route('/predict', methods=['POST'])
def predict():
    """
    Accepts a multipart image upload, runs inference, returns JSON.
    Response format:
    {
        "predicted_class": "NEUTROPHIL",
        "confidence": 0.9823,
        "probabilities": {
            "EOSINOPHIL": 0.0043,
            "LYMPHOCYTE": 0.0081,
            "MONOCYTE": 0.0053,
            "NEUTROPHIL": 0.9823
        },
        "cell_info": { ... }
    }
    """
    if 'file' not in request.files:
        return jsonify({'error': 'Không tìm thấy file ảnh trong request.'}), 400

    file = request.files['file']

    if file.filename == '':
        return jsonify({'error': 'Chưa chọn file ảnh.'}), 400

    allowed_extensions = {'.jpg', '.jpeg', '.png', '.bmp', '.tiff', '.tif', '.webp'}
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in allowed_extensions:
        return jsonify({'error': f'Định dạng file không hỗ trợ: {ext}. Hãy dùng JPG, PNG, BMP, TIFF.'}), 400

    try:
        # Read image bytes
        img_bytes = file.read()

        # Open with PIL and convert to RGB
        image = Image.open(io.BytesIO(img_bytes)).convert('RGB')

        # Apply inference transform
        input_tensor = inference_transform(image).unsqueeze(0).to(device)

        # Run inference
        with torch.no_grad():
            outputs = model(input_tensor)
            probabilities = torch.softmax(outputs, dim=1)[0]

        # Build result
        prob_dict = {CLASS_NAMES[i]: round(float(probabilities[i].item()), 6)
                     for i in range(len(CLASS_NAMES))}

        predicted_idx = int(torch.argmax(probabilities).item())
        predicted_class = CLASS_NAMES[predicted_idx]
        confidence = round(float(probabilities[predicted_idx].item()), 6)

        # Encode image as base64 for preview (thumbnail)
        thumb = image.copy()
        thumb.thumbnail((400, 400), Image.LANCZOS)
        buf = io.BytesIO()
        thumb.save(buf, format='JPEG', quality=85)
        img_b64 = base64.b64encode(buf.getvalue()).decode('utf-8')

        logger.info(f'Prediction: {predicted_class} ({confidence:.4f})')

        return jsonify({
            'predicted_class': predicted_class,
            'confidence': confidence,
            'probabilities': prob_dict,
            'cell_info': CELL_INFO[predicted_class],
            'image_preview': f'data:image/jpeg;base64,{img_b64}',
            'image_size': list(image.size)
        })

    except Exception as e:
        logger.error(f'Inference error: {e}', exc_info=True)
        return jsonify({'error': f'Lỗi xử lý ảnh: {str(e)}'}), 500


@app.route('/health')
def health():
    """Health check endpoint."""
    return jsonify({
        'status': 'ok',
        'device': str(device),
        'model': 'ResNet50',
        'classes': CLASS_NAMES
    })


if __name__ == '__main__':
    logger.info('Starting Blood Cell Classifier Web App...')
    logger.info(f'Open browser at: http://localhost:5000')
    app.run(host='0.0.0.0', port=5000, debug=False)
