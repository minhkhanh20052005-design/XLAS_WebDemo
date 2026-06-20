# Hướng dẫn chạy Web Application phân loại tế bào máu

Chào các bạn, đây là hướng dẫn để cài đặt và chạy ứng dụng web (Flask) cho dự án phân loại hình ảnh tế bào máu (Blood Cell Classifier).

## 1. Yêu cầu tiên quyết

- Hệ thống đã cài đặt **Python 3.8+** và `pip`.
- Có file trọng số mô hình đã được huấn luyện (ví dụ: `resnet50_blood_cell.pth`).

## 2. Vị trí đặt file mô hình (Rất quan trọng)

Ứng dụng web được cấu hình mặc định để tìm kiếm file mô hình ở **thư mục gốc của project (thư mục cha của `webapp`)**.

Vì vậy, bạn cần đảm bảo file mô hình (được train tương tự như `resnet50_blood_cell.pth`) được đặt đúng vị trí như cấu trúc dưới đây:

```text
XLAS_V4/
├── resnet50_blood_cell.pth    <--- Đặt file weights của bạn tại đây
├── webapp/
│   ├── app.py
│   ├── requirements.txt
│   └── ...
└── ...
```

*Lưu ý: Nếu file weights của bạn có tên khác (ví dụ: `my_model.pth`), bạn cần đổi tên nó thành `resnet50_blood_cell.pth`, hoặc vào file `webapp/app.py` và cập nhật lại biến `MODEL_PATH` cho khớp với tên file của bạn.*

## 3. Cài đặt thư viện phụ thuộc

Mở Terminal (hoặc Command Prompt), di chuyển vào thư mục `webapp`:
```bash
cd webapp
```

Tiến hành cài đặt các thư viện cần thiết bằng lệnh sau:
```bash
pip install -r requirements.txt
```
*(Các thư viện chính bao gồm: Flask, PyTorch, Torchvision và Pillow).*

## 4. Chạy ứng dụng

Khi file mô hình đã nằm đúng vị trí và thư viện đã được cài đủ, bạn khởi động server bằng lệnh:
```bash
python app.py
```

Nếu thành công, terminal sẽ hiển thị dòng thông báo:
```text
[INFO] Loading ResNet50 model...
[INFO] Model loaded successfully from: ...
[INFO] Starting Blood Cell Classifier Web App...
[INFO] Open browser at: http://localhost:5000
```

## 5. Sử dụng

- Mở trình duyệt web của bạn và truy cập vào đường dẫn: **[http://localhost:5000](http://localhost:5000)**
- Giao diện web sẽ cho phép bạn tải lên hình ảnh tế bào máu (các định dạng hỗ trợ: JPG, PNG, BMP, TIFF, WEBP).
- Bấm để nhận diện, mô hình sẽ trả về kết quả phân loại gồm: tên loại tế bào, độ tự tin (confidence score) và các thông tin mô tả liên quan.

---
**Troubleshooting (Xử lý lỗi cơ bản):**
- **Lỗi `FileNotFoundError` khi chạy `app.py`**: Do bạn chưa đặt file `resnet50_blood_cell.pth` ở thư mục cha. Hãy kiểm tra lại bước 2.
- **Lỗi thiếu RAM/VRAM**: Mô hình ResNet50 tương đối nặng, nếu chạy trên CPU thì quá trình dự đoán mất vài giây. Nếu máy bạn có GPU hỗ trợ CUDA, PyTorch sẽ tự động nhận diện và tăng tốc xử lý.
