/**
 * HemoScan AI – Frontend JavaScript
 * Handles drag-drop upload, AJAX inference, results rendering
 */

// =============================================
// DOM REFERENCES
// =============================================
const dropZone         = document.getElementById('dropZone');
const dropZoneInner    = document.getElementById('dropZoneInner');
const fileInput        = document.getElementById('fileInput');
const imagePreviewWrap = document.getElementById('imagePreviewWrap');
const imagePreview     = document.getElementById('imagePreview');
const imageInfo        = document.getElementById('imageInfo');
const btnChange        = document.getElementById('btnChange');
const btnAnalyze       = document.getElementById('btnAnalyze');
const btnAnalyzeInner  = document.getElementById('btnAnalyzeInner');
const btnAnalyzeLoading= document.getElementById('btnAnalyzeLoading');
const btnAgain         = document.getElementById('btnAgain');
const btnRetry         = document.getElementById('btnRetry');

const resultsEmpty   = document.getElementById('resultsEmpty');
const resultsContent = document.getElementById('resultsContent');
const resultsError   = document.getElementById('resultsError');
const errorMessage   = document.getElementById('errorMessage');

const resultHeroCard       = document.getElementById('resultHeroCard');
const resultCellIcon       = document.getElementById('resultCellIcon');
const resultClassName      = document.getElementById('resultClassName');
const resultClassVi        = document.getElementById('resultClassVi');
const resultDescription    = document.getElementById('resultDescription');
const resultConfidenceBadge= document.getElementById('resultConfidenceBadge');
const confidenceValue      = document.getElementById('confidenceValue');
const probBars             = document.getElementById('probBars');
const metaGrid             = document.getElementById('metaGrid');
const toast                = document.getElementById('toast');
const statusBadge          = document.getElementById('statusBadge');

// =============================================
// STATE
// =============================================
let currentFile = null;

// Cell metadata – mirrors Python's CELL_INFO dict
const CELL_INFO = {
  EOSINOPHIL: {
    vi: 'Tế bào Bạch cầu Ưa axit',
    description: 'Liên quan đến phản ứng dị ứng và nhiễm ký sinh trùng.',
    icon: '🔴',
    color: '#E63946',
    gradFrom: 'rgba(230,57,70,0.15)',
    gradBorder: 'rgba(230,57,70,0.3)'
  },
  LYMPHOCYTE: {
    vi: 'Tế bào Bạch cầu Lympho',
    description: 'Thành phần quan trọng của hệ miễn dịch, chống virus và vi khuẩn.',
    icon: '🔵',
    color: '#4361EE',
    gradFrom: 'rgba(67,97,238,0.15)',
    gradBorder: 'rgba(67,97,238,0.3)'
  },
  MONOCYTE: {
    vi: 'Tế bào Bạch cầu Đơn nhân',
    description: 'Tham gia vào phản ứng viêm và tiêu diệt mầm bệnh.',
    icon: '🟠',
    color: '#F4A261',
    gradFrom: 'rgba(244,162,97,0.15)',
    gradBorder: 'rgba(244,162,97,0.3)'
  },
  NEUTROPHIL: {
    vi: 'Tế bào Bạch cầu Trung tính',
    description: 'Tuyến phòng thủ đầu tiên chống lại nhiễm trùng vi khuẩn.',
    icon: '🟢',
    color: '#2EC4B6',
    gradFrom: 'rgba(46,196,182,0.15)',
    gradBorder: 'rgba(46,196,182,0.3)'
  }
};

// =============================================
// BACKGROUND PARTICLES
// =============================================
function createParticles() {
  const container = document.getElementById('bgParticles');
  const count = 28;
  const colors = ['#00B4D8', '#0077B6', '#48CAE4', '#90E0EF', '#023E8A'];

  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'particle';
    const size  = Math.random() * 5 + 2;
    const left  = Math.random() * 100;
    const dur   = (Math.random() * 12 + 8).toFixed(1);
    const delay = (Math.random() * 15).toFixed(1);
    const color = colors[Math.floor(Math.random() * colors.length)];
    const opacity = (Math.random() * 0.3 + 0.1).toFixed(2);

    el.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      left: ${left}%;
      background: ${color};
      --dur: ${dur}s;
      --delay: ${delay}s;
      --op: ${opacity};
      box-shadow: 0 0 ${size * 2}px ${color}80;
    `;
    container.appendChild(el);
  }
}

// =============================================
// FILE HANDLING
// =============================================
function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}

function setFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    showToast('⚠️ Vui lòng chọn file ảnh hợp lệ!', 'error');
    return;
  }
  if (file.size > 16 * 1024 * 1024) {
    showToast('⚠️ File quá lớn! Tối đa 16MB.', 'error');
    return;
  }

  currentFile = file;

  const reader = new FileReader();
  reader.onload = (e) => {
    imagePreview.src = e.target.result;
    imageInfo.textContent = `${file.name}  ·  ${formatBytes(file.size)}`;
    dropZoneInner.classList.add('hidden');
    imagePreviewWrap.classList.remove('hidden');
    btnAnalyze.disabled = false;
    showToast('✅ Ảnh đã sẵn sàng để phân tích', 'success');
  };
  reader.readAsDataURL(file);
}

// File input change
fileInput.addEventListener('change', () => {
  if (fileInput.files && fileInput.files[0]) {
    setFile(fileInput.files[0]);
  }
});

// Change button (re-trigger input)
btnChange.addEventListener('click', (e) => {
  e.stopPropagation();
  fileInput.value = '';
  fileInput.click();
});

// =============================================
// DRAG AND DROP
// =============================================
['dragenter', 'dragover', 'dragleave', 'drop'].forEach(evt => {
  dropZone.addEventListener(evt, (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
});

dropZone.addEventListener('dragenter', () => dropZone.classList.add('drag-over'));
dropZone.addEventListener('dragover',  () => dropZone.classList.add('drag-over'));
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));

dropZone.addEventListener('drop', (e) => {
  dropZone.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file) setFile(file);
});

// Click on drop zone (when no preview) → open file dialog
dropZone.addEventListener('click', (e) => {
  // Only trigger if clicking the empty zone, not the change button
  if (!imagePreviewWrap.classList.contains('hidden')) return;
  if (e.target === btnChange || btnChange.contains(e.target)) return;
  fileInput.click();
});

// =============================================
// ANALYZE BUTTON
// =============================================
btnAnalyze.addEventListener('click', runInference);
btnAgain.addEventListener('click', resetUI);
btnRetry.addEventListener('click', resetUI);

async function runInference() {
  if (!currentFile) return;

  // UI → loading state
  setAnalyzeLoading(true);
  showResults('empty'); // hide all

  try {
    const formData = new FormData();
    formData.append('file', currentFile);

    const t0 = performance.now();
    const response = await fetch('/predict', {
      method: 'POST',
      body: formData
    });

    const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Lỗi server không xác định');
    }

    // Render results
    renderResults(data, currentFile, elapsed);
    showResults('content');

  } catch (err) {
    console.error(err);
    errorMessage.textContent = err.message || 'Không kết nối được tới server.';
    showResults('error');
    showToast('❌ Phân tích thất bại', 'error');
  } finally {
    setAnalyzeLoading(false);
  }
}

// =============================================
// RESULTS RENDERING
// =============================================
function renderResults(data, file, elapsed) {
  const { predicted_class, confidence, probabilities, image_size } = data;
  const info = CELL_INFO[predicted_class] || {};

  // Hero card
  resultCellIcon.textContent = info.icon || '🔬';
  resultClassName.textContent = predicted_class;
  resultClassVi.textContent   = info.vi || '';
  resultDescription.textContent = info.description || '';

  // Dynamic card theme based on cell color
  resultHeroCard.style.setProperty('--card-bg', info.gradFrom || 'rgba(0,180,216,0.07)');
  resultHeroCard.style.setProperty('--card-border', info.gradBorder || 'rgba(0,180,216,0.2)');

  // Confidence
  confidenceValue.textContent = (confidence * 100).toFixed(1) + '%';

  // Probability bars
  probBars.innerHTML = '';
  const sortedClasses = Object.keys(probabilities).sort((a, b) => probabilities[b] - probabilities[a]);

  sortedClasses.forEach((cls, idx) => {
    const prob = probabilities[cls];
    const isPredicted = (cls === predicted_class);
    const clsInfo = CELL_INFO[cls] || {};
    const pct = (prob * 100).toFixed(2);

    const item = document.createElement('div');
    item.className = `prob-bar-item${isPredicted ? ' is-predicted' : ''}`;
    item.innerHTML = `
      <div class="prob-bar-header">
        <div class="prob-bar-label">
          <span class="prob-bar-class-dot" style="background:${clsInfo.color || '#00B4D8'}"></span>
          <span class="prob-bar-class-name">${cls}</span>
          <span class="prob-bar-class-vi">${clsInfo.vi || ''}</span>
        </div>
        <span class="prob-bar-value">${pct}%</span>
      </div>
      <div class="prob-bar-track">
        <div class="prob-bar-fill" 
             id="bar-${cls}" 
             style="background: linear-gradient(90deg, ${clsInfo.color || '#00B4D8'}99, ${clsInfo.color || '#00B4D8'})">
        </div>
      </div>
    `;
    probBars.appendChild(item);

    // Animate bar fill after DOM render
    setTimeout(() => {
      const fill = document.getElementById(`bar-${cls}`);
      if (fill) fill.style.width = pct + '%';
    }, 80 + idx * 60);
  });

  // Meta info
  metaGrid.innerHTML = `
    <div class="meta-item">
      <div class="meta-item-label">Tên file</div>
      <div class="meta-item-value">${file.name.length > 20 ? file.name.substring(0, 17) + '...' : file.name}</div>
    </div>
    <div class="meta-item">
      <div class="meta-item-label">Kích thước</div>
      <div class="meta-item-value">${formatBytes(file.size)}</div>
    </div>
    <div class="meta-item">
      <div class="meta-item-label">Độ phân giải</div>
      <div class="meta-item-value">${image_size ? image_size[0] + ' × ' + image_size[1] : 'N/A'} px</div>
    </div>
    <div class="meta-item">
      <div class="meta-item-label">Thời gian</div>
      <div class="meta-item-value">${elapsed}s</div>
    </div>
  `;

  showToast(`✅ Phân tích hoàn tất · ${predicted_class} · ${(confidence * 100).toFixed(1)}%`, 'success');
}

// =============================================
// UI STATE HELPERS
// =============================================
function showResults(state) {
  resultsEmpty.classList.add('hidden');
  resultsContent.classList.add('hidden');
  resultsError.classList.add('hidden');

  if (state === 'content') resultsContent.classList.remove('hidden');
  else if (state === 'error') resultsError.classList.remove('hidden');
  else resultsEmpty.classList.remove('hidden');
}

function setAnalyzeLoading(loading) {
  btnAnalyze.disabled = loading;
  btnAnalyzeInner.classList.toggle('hidden', loading);
  btnAnalyzeLoading.classList.toggle('hidden', !loading);
  statusBadge.innerHTML = loading
    ? '<span class="status-dot" style="background:#F4A261;box-shadow:0 0 8px #F4A261"></span><span>Đang phân tích...</span>'
    : '<span class="status-dot"></span><span>Hệ thống sẵn sàng</span>';
}

function resetUI() {
  currentFile = null;
  fileInput.value = '';
  imagePreview.src = '';
  dropZoneInner.classList.remove('hidden');
  imagePreviewWrap.classList.add('hidden');
  btnAnalyze.disabled = true;
  showResults('empty');
  statusBadge.innerHTML = '<span class="status-dot"></span><span>Hệ thống sẵn sàng</span>';
}

// =============================================
// TOAST NOTIFICATION
// =============================================
let toastTimeout = null;

function showToast(message, type = '') {
  clearTimeout(toastTimeout);
  toast.textContent = message;
  toast.className = `toast ${type} show`;
  toastTimeout = setTimeout(() => {
    toast.classList.remove('show');
  }, 3500);
}

// =============================================
// INIT
// =============================================
document.addEventListener('DOMContentLoaded', () => {
  createParticles();

  // Verify server health on load
  fetch('/health')
    .then(r => r.json())
    .then(data => {
      if (data.status === 'ok') {
        showToast(`🔬 Mô hình ${data.model} sẵn sàng · ${data.device.toUpperCase()}`, 'success');
      }
    })
    .catch(() => {
      showToast('⚠️ Không kết nối được server', 'error');
    });
});
