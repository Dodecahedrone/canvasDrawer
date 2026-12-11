// ===== CONFIG: fill these in =====
const ENDPOINT_URL = 'https://script.google.com/macros/s/AKfycbwnUnZeUGxQh_Gwiu6IcY6RinC_RqZKWgL_7skB29gVjq93th_k8PldRlgg4RQYy-VdPg/exec';
const SECRET = 'ivibecodedthisimsorrybutimrunningoutoftime';
const JPEG_QUALITY = 0.7;
// =================================

const canvas = document.getElementById('drawing-board');
const toolbar = document.getElementById('toolbar');
const statusEl = document.getElementById('status');
const saveBtn = document.getElementById('save');
const ctx = canvas.getContext('2d');

const CANVAS_W = canvas.width;
const CANVAS_H = canvas.height;

// Qualtrics response ID, passed in the iframe URL as ?rid=...
const rid = new URLSearchParams(window.location.search).get('rid') || 'unknown';

let isDrawing = false;
let strokeColor = '#000000';
let lineWidth = 5;
let lastX = 0;
let lastY = 0;
let hasDrawn = false;
let isEraser = false;
const eraserBtn = document.getElementById('eraser');

function setEraser(on) {
    isEraser = on;
    eraserBtn.classList.toggle('active', on);
    eraserBtn.setAttribute('aria-pressed', String(on));
}

function setStatus(msg, cls) {
    statusEl.textContent = msg;
    statusEl.className = cls || '';
}

/* ---------- Drawing (mouse + touch + pen) ---------- */

function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: (e.clientX - rect.left) * (CANVAS_W / rect.width),
        y: (e.clientY - rect.top) * (CANVAS_H / rect.height)
    };
}

function setPenStyle() {
    // "destination-out" removes pixels instead of painting over them,
    // so erased areas become transparent (white in the exported JPG).
    ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
    ctx.strokeStyle = isEraser ? '#000000' : strokeColor;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
}

canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    isDrawing = true;
    hasDrawn = true;
    const { x, y } = getPos(e);
    lastX = x;
    lastY = y;
    setPenStyle();
    // Draw a dot so single clicks show up
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y);
    ctx.stroke();
});

canvas.addEventListener('pointermove', e => {
    if (!isDrawing) return;
    const { x, y } = getPos(e);
    setPenStyle();
    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(x, y);
    ctx.stroke();
    lastX = x;
    lastY = y;
});

function stopDrawing() {
    isDrawing = false;
}
canvas.addEventListener('pointerup', stopDrawing);
canvas.addEventListener('pointercancel', stopDrawing);

/* ---------- Saving ---------- */

// Export with a white background (JPEG has no transparency, so
// transparent areas would otherwise turn black).
function getImageDataURL() {
    const tmp = document.createElement('canvas');
    tmp.width = CANVAS_W;
    tmp.height = CANVAS_H;
    const tctx = tmp.getContext('2d');
    tctx.fillStyle = '#ffffff';
    tctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    tctx.drawImage(canvas, 0, 0);
    return tmp.toDataURL('image/jpeg', JPEG_QUALITY);
}

async function saveDrawing() {
    if (!hasDrawn) {
        setStatus('Draw something first, then click Save.', 'error');
        return;
    }

    saveBtn.disabled = true;
    setStatus('Saving...');

    try {
        // "text/plain" avoids a CORS preflight, which Apps Script can't answer.
        const res = await fetch(ENDPOINT_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
                secret: SECRET,
                rid: rid,
                image: getImageDataURL()
            })
        });
        const result = await res.json();

        if (!result.ok) throw new Error(result.error || 'Unknown error');

        // Tell the Qualtrics page the upload worked and give it the Drive file ID
        window.parent.postMessage({ type: 'DRAWING_SAVED', fileId: result.id }, '*');
        setStatus('Drawing saved.', 'ok');
    } catch (err) {
        console.error('Save failed:', err);
        window.parent.postMessage({ type: 'DRAWING_SAVE_FAILED', error: String(err) }, '*');
        setStatus('Saving failed. Please try again.', 'error');
    } finally {
        saveBtn.disabled = false;
    }
}

/* ---------- Toolbar ---------- */

toolbar.addEventListener('click', e => {
    if (e.target.id === 'clear') {
        ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        hasDrawn = false;
        setStatus('');
    } else if (e.target.id === 'eraser') {
        setEraser(!isEraser);
    } else if (e.target.id === 'save') {
        saveDrawing();
    }
});

toolbar.addEventListener('change', e => {
    if (e.target.id === 'stroke') {
        strokeColor = e.target.value;
        setEraser(false); // picking a color switches back to the pen
    }
    if (e.target.id === 'lineWidth') lineWidth = e.target.value;
});