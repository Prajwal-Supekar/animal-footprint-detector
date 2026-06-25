/* =====================================================
   WildTrack — main1.js
   Handles: file pick / drag-drop, preview, fetch /predict,
            scan animation, result render, 3-D card tilt.
   ===================================================== */

(function () {
  'use strict';

  // ── DOM refs ───────────────────────────────────────
  const dropZone      = document.getElementById('dropZone');
  const fileInput     = document.getElementById('imageUpload');
  const previewSec    = document.getElementById('previewSection');
  const previewImg    = document.getElementById('previewImg');
  const scanOverlay   = document.getElementById('scanOverlay');
  const loader        = document.getElementById('loader');
  const resultSec     = document.getElementById('resultSection');
  const resultBox     = document.getElementById('resultBox');
  const analyseBtn    = document.getElementById('analyseBtn');

  if (!dropZone) return; // Not on classify page — bail

  // ── Drag & Drop ───────────────────────────────────
  ['dragenter', 'dragover'].forEach(evt =>
    dropZone.addEventListener(evt, e => {
      e.preventDefault();
      dropZone.classList.add('drag-over');
    })
  );

  ['dragleave', 'drop'].forEach(evt =>
    dropZone.addEventListener(evt, e => {
      e.preventDefault();
      dropZone.classList.remove('drag-over');
    })
  );

  dropZone.addEventListener('drop', e => {
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      // DataTransfer is read-only so we rebuild via DataTransfer API
      const dt = new DataTransfer();
      dt.items.add(e.dataTransfer.files[0]);
      fileInput.files = dt.files;
      handleFile(e.dataTransfer.files[0]);
    }
  });

  // ── File input change ─────────────────────────────
  fileInput.addEventListener('change', () => {
    if (fileInput.files && fileInput.files[0]) {
      handleFile(fileInput.files[0]);
    }
  });

  function handleFile(file) {
    // Validate client-side
    const allowed = ['image/png', 'image/jpeg', 'image/gif', 'image/bmp'];
    if (!allowed.includes(file.type)) {
      showError('Unsupported file type. Please use PNG, JPG, GIF, or BMP.');
      return;
    }

    const reader = new FileReader();
    reader.onload = e => {
      previewImg.src     = e.target.result;
      previewSec.style.display  = 'block';
      resultSec.style.display   = 'none';
      resultBox.innerHTML       = '';
      scanOverlay.classList.remove('on');
      dropZone.classList.add('active');
    };
    reader.readAsDataURL(file);
  }

  // ── Analyse button ────────────────────────────────
  analyseBtn.addEventListener('click', () => {
    if (!fileInput.files || !fileInput.files[0]) return;

    const formData = new FormData();
    formData.append('file', fileInput.files[0]);

    // UI: start scanning
    scanOverlay.classList.add('on');
    analyseBtn.style.display   = 'none';
    loader.style.display       = 'block';
    resultSec.style.display    = 'none';

    fetch('/predict', { method: 'POST', body: formData })
      .then(res => {
        if (!res.ok && res.status !== 200) {
          return res.json().then(d => { throw new Error(d.error || 'Server error'); });
        }
        return res.json();
      })
      .then(data => {
        stopScanning();

        if (data.error) {
          showError(data.error);
          return;
        }

        const risk = data.risk || 'unknown';
        resultBox.innerHTML = `
          <div class="result-card ${risk}">
            <span class="res-emoji">${data.icon || '🦎'}</span>
            <h3 class="res-animal">${escHtml(data.animal)} Detected</h3>
            <p class="res-msg">${escHtml(data.message)}</p>
            <span class="risk-pill ${risk}">${risk.toUpperCase()} RISK</span>
          </div>`;
        resultSec.style.display = 'block';
      })
      .catch(err => {
        stopScanning();
        showError(err.message || 'Detection failed. Please try again.');
      });
  });

  function stopScanning() {
    scanOverlay.classList.remove('on');
    dropZone.classList.remove('active');
    loader.style.display     = 'none';
    analyseBtn.style.display = 'block';
  }

  function showError(msg) {
    resultBox.innerHTML = `
      <div class="result-card medium">
        <span class="res-emoji">⚠️</span>
        <h3 class="res-animal">Detection Error</h3>
        <p class="res-msg">${escHtml(msg)}</p>
      </div>`;
    resultSec.style.display = 'block';
  }

  function escHtml(str) {
    const d = document.createElement('div');
    d.appendChild(document.createTextNode(str));
    return d.innerHTML;
  }

  // ── 3-D tilt on feature cards ─────────────────────
  document.querySelectorAll('.card-tilt').forEach(card => {
    const inner = card.querySelector('.card-inner');
    if (!inner) return;

    card.addEventListener('mousemove', e => {
      const r  = card.getBoundingClientRect();
      const xRatio = (e.clientX - r.left) / r.width  - 0.5;
      const yRatio = (e.clientY - r.top)  / r.height - 0.5;
      inner.style.transform =
        `rotateY(${xRatio * 14}deg) rotateX(${-yRatio * 10}deg) scale(1.03)`;
    });

    card.addEventListener('mouseleave', () => {
      inner.style.transform = '';
    });
  });

})();
