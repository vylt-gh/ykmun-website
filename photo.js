(() => {
    'use strict';

    function isTr() {
        return (document.documentElement.lang || '').startsWith('tr');
    }

    const headEl = document.getElementById('head');
    const panelEl = document.getElementById('panel');
    const form = document.getElementById('photo-form');
    const nameInput = document.getElementById('f-name');
    const roleSelect = document.getElementById('f-role');
    const submitBtn = document.getElementById('submit-btn');
    const statusEl = document.getElementById('status-photo');

    const doneEl = document.getElementById('done');
    const doneTitle = document.getElementById('done-title');
    const donePhotoWrap = document.getElementById('done-photo-wrap');
    const donePhotoImg = document.getElementById('done-photo-img');
    const donePhotoDownload = document.getElementById('done-photo-download');

    let client;

    try {
        const { url, publishableKey } = window.YKMUN_CONFIG;
        const ANON_STORAGE = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

        client = window.supabase.createClient(url, publishableKey, {
            auth: {
                storage: ANON_STORAGE,
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false
            }
        });
    } catch (err) {
        if (statusEl) {
            statusEl.textContent = 'Could not connect. Please refresh the page and try again.';
            statusEl.className = 'status status-error';
        }
        if (submitBtn) submitBtn.disabled = true;
        console.error('supabase client init failed', err);
    }

    // ---- photo & sticker system ------------------------------------------

    const MAX_FILE_BYTES = 15 * 1024 * 1024;
    const MAX_CANVAS_DIM = 1400;

    function makeSvgSticker(id, label, svgMarkup, width, height) {
        const uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgMarkup);
        const img = new Image();
        img.src = uri;
        return { id, label, type: 'image', img, uri, baseW: width, baseH: height };
    }

    const STICKERS = [
        makeSvgSticker('ykmun27', "YKMUN '27", `
            <svg xmlns="http://www.w3.org/2000/svg" width="220" height="84" viewBox="0 0 220 84">
                <rect x="3" y="3" width="214" height="78" rx="18" fill="#012265" stroke="#7ae2d0" stroke-width="5"/>
                <text x="110" y="52" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="30" fill="#f2ece0" letter-spacing="3">YKMUN '27</text>
            </svg>`, 200, 76),
        makeSvgSticker('delegate', 'DELEGATE', `
            <svg xmlns="http://www.w3.org/2000/svg" width="210" height="72" viewBox="0 0 210 72">
                <rect x="3" y="3" width="204" height="66" rx="33" fill="#7ae2d0" stroke="#000c24" stroke-width="4"/>
                <text x="105" y="46" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="25" fill="#000c24" letter-spacing="3">DELEGATE</text>
            </svg>`, 190, 65),
        makeSvgSticker('point-of-order', 'POINT OF ORDER!', `
            <svg xmlns="http://www.w3.org/2000/svg" width="240" height="90" viewBox="0 0 240 90">
                <path d="M16 8 H224 A12 12 0 0 1 236 20 V56 A12 12 0 0 1 224 68 H74 L48 86 L54 68 H16 A12 12 0 0 1 4 56 V20 A12 12 0 0 1 16 8 Z" fill="#f2ece0" stroke="#012265" stroke-width="5"/>
                <text x="120" y="46" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="20" fill="#012265" letter-spacing="1">POINT OF ORDER!</text>
            </svg>`, 210, 79),
        makeSvgSticker('veto', 'VETO!', `
            <svg xmlns="http://www.w3.org/2000/svg" width="160" height="74" viewBox="0 0 160 74">
                <rect x="4" y="4" width="152" height="66" rx="10" fill="rgba(165,30,30,0.92)" stroke="#f3beb2" stroke-width="4"/>
                <text x="80" y="48" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="32" fill="#fff" letter-spacing="4">VETO!</text>
            </svg>`, 150, 69),
        makeSvgSticker('crisis', 'CRISIS', `
            <svg xmlns="http://www.w3.org/2000/svg" width="176" height="72" viewBox="0 0 176 72">
                <rect x="3" y="3" width="170" height="66" rx="14" fill="#231906" stroke="#f0c98a" stroke-width="4"/>
                <text x="88" y="46" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="28" fill="#f0c98a" letter-spacing="4">CRISIS</text>
            </svg>`, 166, 68),
        makeSvgSticker('press', 'PRESS', `
            <svg xmlns="http://www.w3.org/2000/svg" width="170" height="72" viewBox="0 0 170 72">
                <rect x="3" y="3" width="164" height="66" rx="14" fill="#000c24" stroke="#f2ece0" stroke-width="4"/>
                <circle cx="34" cy="36" r="10" fill="#e79a86"/>
                <text x="102" y="46" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="26" fill="#f2ece0" letter-spacing="3">PRESS</text>
            </svg>`, 160, 68)
    ];

    const photoInput = document.getElementById('f-photo');
    const photoDropzone = document.getElementById('photo-dropzone');
    const photoEditor = document.getElementById('photo-editor');
    const photoCanvas = document.getElementById('photo-canvas');
    const photoCtx = photoCanvas ? photoCanvas.getContext('2d') : null;
    const photoErr = document.querySelector('[data-err-for="f-photo"]');
    const photoChangeBtn = document.getElementById('photo-change-btn');
    const photoRemoveBtn = document.getElementById('photo-remove-btn');
    const stickerClearBtn = document.getElementById('sticker-clear-btn');
    const stickerInspector = document.getElementById('sticker-inspector');
    const stickerSizeInput = document.getElementById('sticker-size');
    const stickerRotateInput = document.getElementById('sticker-rotate');
    const stickerFrontBtn = document.getElementById('sticker-front-btn');
    const stickerBackBtn = document.getElementById('sticker-back-btn');
    const stickerDeleteBtn = document.getElementById('sticker-delete-btn');
    const stickerTextInput = document.getElementById('sticker-text-input');
    const stickerTextColor = document.getElementById('sticker-text-color');
    const stickerTextAdd = document.getElementById('sticker-text-add');
    const stickerTray = document.getElementById('sticker-tray');

    let loadedPhoto = null;
    let placedStickers = [];
    let selectedStickerId = null;
    let nextStickerUid = 1;
    let dragState = null;

    function setPhotoError(msg) {
        if (photoErr) photoErr.textContent = msg || '';
    }

    function getSelectedSticker() {
        return placedStickers.find((s) => s.id === selectedStickerId) || null;
    }

    function updateInspector() {
        const sel = getSelectedSticker();
        if (stickerClearBtn) stickerClearBtn.hidden = placedStickers.length === 0;
        if (!stickerInspector) return;
        if (!sel) {
            stickerInspector.hidden = true;
            return;
        }
        stickerInspector.hidden = false;
        if (stickerSizeInput) stickerSizeInput.value = String(sel.scale);
        if (stickerRotateInput) stickerRotateInput.value = String(sel.rotation);
    }

    function drawStickerOnContext(ctx, item, showSelection) {
        const w = item.def.baseW * item.scale;
        const h = item.def.baseH * item.scale;
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.rotate((item.rotation * Math.PI) / 180);

        if (item.def.type === 'image') {
            if (item.def.img.complete && item.def.img.naturalWidth > 0) {
                ctx.drawImage(item.def.img, -w / 2, -h / 2, w, h);
            }
        } else if (item.def.type === 'text') {
            const fontSize = Math.round((item.def.emojiOnly ? 86 : 52) * item.scale);
            ctx.font = item.def.emojiOnly
                ? `${fontSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
                : `800 ${fontSize}px "Inter", system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            if (!item.def.emojiOnly) {
                ctx.lineJoin = 'round';
                ctx.lineWidth = Math.max(4, fontSize * 0.14);
                ctx.strokeStyle = 'rgba(0, 12, 36, 0.88)';
                ctx.strokeText(item.def.text, 0, 0);
                ctx.fillStyle = item.def.color || '#f2ece0';
            }
            ctx.fillText(item.def.text, 0, 0);
        }

        if (showSelection) {
            ctx.strokeStyle = '#7ae2d0';
            ctx.lineWidth = Math.max(2, photoCanvas.width * 0.004);
            ctx.setLineDash([8, 6]);
            ctx.strokeRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12);
        }
        ctx.restore();
    }

    function renderCanvas(includeSelection = true) {
        if (!photoCanvas || !photoCtx || !loadedPhoto) return;
        photoCtx.clearRect(0, 0, photoCanvas.width, photoCanvas.height);
        photoCtx.drawImage(loadedPhoto, 0, 0, photoCanvas.width, photoCanvas.height);
        for (const item of placedStickers) {
            drawStickerOnContext(photoCtx, item, includeSelection && item.id === selectedStickerId);
        }
        updateInspector();
    }

    function hitTestSticker(cx, cy) {
        for (let i = placedStickers.length - 1; i >= 0; i--) {
            const item = placedStickers[i];
            const dx = cx - item.x;
            const dy = cy - item.y;
            const rad = (-item.rotation * Math.PI) / 180;
            const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
            const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
            const hw = (item.def.baseW * item.scale) / 2 + 10;
            const hh = (item.def.baseH * item.scale) / 2 + 10;
            if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) {
                return item;
            }
        }
        return null;
    }

    function canvasCoordsFromEvent(event) {
        const rect = photoCanvas.getBoundingClientRect();
        const scaleX = photoCanvas.width / rect.width;
        const scaleY = photoCanvas.height / rect.height;
        return {
            x: (event.clientX - rect.left) * scaleX,
            y: (event.clientY - rect.top) * scaleY
        };
    }

    function addSticker(def) {
        if (!loadedPhoto || !photoCanvas) return;
        const spread = Math.min(photoCanvas.width, photoCanvas.height) * 0.08;
        const offset = ((placedStickers.length % 5) - 2) * (spread * 0.35);
        const baseScale = Math.max(0.65, Math.min(1.4, Math.min(photoCanvas.width, photoCanvas.height) / 700));
        const item = {
            id: nextStickerUid++,
            def,
            x: photoCanvas.width / 2 + offset,
            y: photoCanvas.height / 2 + offset,
            scale: Number(baseScale.toFixed(2)),
            rotation: 0
        };
        placedStickers.push(item);
        selectedStickerId = item.id;
        renderCanvas(true);
    }

    function makeTextSticker(text, color) {
        const emojiOnly = /^[\p{Extended_Pictographic}\p{Emoji_Component}\u200d\ufe0f\s]+$/u.test(text);
        let baseW = Math.max(80, text.length * 32 + 24);
        const baseH = emojiOnly ? 100 : 66;
        if (photoCtx) {
            photoCtx.save();
            photoCtx.font = emojiOnly
                ? '86px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'
                : '800 52px "Inter", system-ui, sans-serif';
            baseW = Math.max(60, Math.ceil(photoCtx.measureText(text).width) + 24);
            photoCtx.restore();
        }
        return {
            id: `text-${Date.now()}`,
            label: text,
            type: 'text',
            text,
            emojiOnly,
            color: color || '#f2ece0',
            baseW,
            baseH
        };
    }

    function buildStickerTray() {
        if (!stickerTray) return;
        stickerTray.innerHTML = '';
        for (const def of STICKERS) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'sticker-chip';
            btn.title = def.label;
            btn.setAttribute('aria-label', def.label);
            const img = document.createElement('img');
            img.src = def.uri;
            img.alt = def.label;
            btn.appendChild(img);
            btn.addEventListener('click', () => addSticker(def));
            stickerTray.appendChild(btn);
        }
    }

    buildStickerTray();

    function addCustomTextSticker() {
        if (!stickerTextInput) return;
        const text = stickerTextInput.value.trim();
        if (!text) return;
        const color = stickerTextColor ? stickerTextColor.value : '#f2ece0';
        addSticker(makeTextSticker(text, color));
        stickerTextInput.value = '';
    }

    if (stickerTextAdd) {
        stickerTextAdd.addEventListener('click', addCustomTextSticker);
    }
    if (stickerTextInput) {
        stickerTextInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                addCustomTextSticker();
            }
        });
    }

    function loadPhotoFile(file) {
        setPhotoError('');
        if (!file) return;
        if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
            setPhotoError(isTr()
                ? 'Lütfen PNG, JPG veya WebP formatında bir fotoğraf seçin.'
                : 'Please choose a PNG, JPG, or WebP image.');
            return;
        }
        if (file.size > MAX_FILE_BYTES) {
            setPhotoError(isTr()
                ? 'Fotoğraf 15 MB sınırını aşıyor.'
                : 'Photo exceeds the 15 MB limit.');
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                let w = img.naturalWidth || img.width;
                let h = img.naturalHeight || img.height;
                if (w > MAX_CANVAS_DIM || h > MAX_CANVAS_DIM) {
                    const ratio = Math.min(MAX_CANVAS_DIM / w, MAX_CANVAS_DIM / h);
                    w = Math.round(w * ratio);
                    h = Math.round(h * ratio);
                }
                loadedPhoto = img;
                placedStickers = [];
                selectedStickerId = null;
                photoCanvas.width = w;
                photoCanvas.height = h;
                photoDropzone.hidden = true;
                photoEditor.hidden = false;
                renderCanvas(true);
            };
            img.onerror = () => {
                setPhotoError(isTr() ? 'Fotoğraf yüklenemedi.' : 'Could not load that image.');
            };
            img.src = String(reader.result || '');
        };
        reader.readAsDataURL(file);
    }

    function clearPhoto() {
        loadedPhoto = null;
        placedStickers = [];
        selectedStickerId = null;
        if (photoInput) photoInput.value = '';
        if (photoEditor) photoEditor.hidden = true;
        if (photoDropzone) photoDropzone.hidden = false;
        setPhotoError('');
        updateInspector();
    }

    async function exportCompositedPhoto() {
        if (!loadedPhoto || !photoCanvas) return null;
        const out = document.createElement('canvas');
        out.width = photoCanvas.width;
        out.height = photoCanvas.height;
        const ctx = out.getContext('2d');
        ctx.drawImage(loadedPhoto, 0, 0, out.width, out.height);
        for (const item of placedStickers) {
            drawStickerOnContext(ctx, item, false);
        }
        const dataUrl = out.toDataURL('image/jpeg', 0.9);
        const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/jpeg', 0.9));
        return { dataUrl, blob };
    }

    if (photoDropzone && photoInput) {
        photoDropzone.addEventListener('click', () => photoInput.click());
        photoDropzone.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                photoInput.click();
            }
        });
        photoDropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            photoDropzone.classList.add('is-dragover');
        });
        photoDropzone.addEventListener('dragleave', () => {
            photoDropzone.classList.remove('is-dragover');
        });
        photoDropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            photoDropzone.classList.remove('is-dragover');
            const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
            if (file) loadPhotoFile(file);
        });
        photoInput.addEventListener('change', () => {
            const file = photoInput.files && photoInput.files[0];
            if (file) loadPhotoFile(file);
        });
    }

    if (photoChangeBtn && photoInput) {
        photoChangeBtn.addEventListener('click', () => photoInput.click());
    }
    if (photoRemoveBtn) {
        let removeConfirmTimer = null;
        let awaitingRemoveConfirm = false;

        const resetRemoveConfirm = () => {
            awaitingRemoveConfirm = false;
            if (removeConfirmTimer) {
                clearTimeout(removeConfirmTimer);
                removeConfirmTimer = null;
            }
            photoRemoveBtn.textContent = isTr() ? 'Kaldır' : 'Remove';
            photoRemoveBtn.classList.remove('is-confirming');
        };

        photoRemoveBtn.addEventListener('click', () => {
            if (!awaitingRemoveConfirm) {
                awaitingRemoveConfirm = true;
                photoRemoveBtn.textContent = isTr() ? 'Emin misiniz?' : 'Confirm remove?';
                photoRemoveBtn.classList.add('is-confirming');
                removeConfirmTimer = setTimeout(resetRemoveConfirm, 3500);
                return;
            }
            resetRemoveConfirm();
            clearPhoto();
        });
    }
    if (stickerClearBtn) {
        stickerClearBtn.addEventListener('click', () => {
            placedStickers = [];
            selectedStickerId = null;
            renderCanvas(true);
        });
    }

    if (photoCanvas) {
        const activePointers = new Map();
        let pinchState = null;
        let pendingDeselect = false;

        function normalizeDeg(deg) {
            let d = ((deg + 180) % 360 + 360) % 360 - 180;
            return Math.round(d);
        }

        function getTwoPointerMetrics() {
            const pts = Array.from(activePointers.values());
            const p1 = pts[0];
            const p2 = pts[1];
            return {
                dist: Math.hypot(p2.x - p1.x, p2.y - p1.y),
                angle: Math.atan2(p2.y - p1.y, p2.x - p1.x) * (180 / Math.PI),
                midX: (p1.x + p2.x) / 2,
                midY: (p1.y + p2.y) / 2
            };
        }

        photoCanvas.addEventListener('pointerdown', (e) => {
            if (!loadedPhoto) return;
            const pt = canvasCoordsFromEvent(e);
            activePointers.set(e.pointerId, pt);
            try { photoCanvas.setPointerCapture(e.pointerId); } catch (_) {}

            if (activePointers.size === 1) {
                const hit = hitTestSticker(pt.x, pt.y);
                if (hit) {
                    pendingDeselect = false;
                    selectedStickerId = hit.id;
                    dragState = {
                        pointerId: e.pointerId,
                        sticker: hit,
                        offsetX: pt.x - hit.x,
                        offsetY: pt.y - hit.y
                    };
                    photoCanvas.classList.add('is-dragging');
                } else {
                    pendingDeselect = selectedStickerId !== null;
                    dragState = null;
                }
                pinchState = null;
            } else if (activePointers.size === 2) {
                pendingDeselect = false;
                const target = getSelectedSticker() || hitTestSticker(pt.x, pt.y);
                if (target) {
                    selectedStickerId = target.id;
                    dragState = null;
                    const m = getTwoPointerMetrics();
                    pinchState = {
                        sticker: target,
                        startDist: Math.max(1, m.dist),
                        startAngle: m.angle,
                        startMidX: m.midX,
                        startMidY: m.midY,
                        startScale: target.scale,
                        startRotation: target.rotation,
                        startX: target.x,
                        startY: target.y
                    };
                    photoCanvas.classList.add('is-dragging');
                }
            }
            renderCanvas(true);
        });

        photoCanvas.addEventListener('pointermove', (e) => {
            if (!activePointers.has(e.pointerId)) return;
            const pt = canvasCoordsFromEvent(e);
            activePointers.set(e.pointerId, pt);

            if (activePointers.size === 2 && pinchState) {
                const m = getTwoPointerMetrics();
                const s = pinchState.sticker;
                const nextScale = pinchState.startScale * (m.dist / pinchState.startDist);
                s.scale = Math.max(0.4, Math.min(2.5, Number(nextScale.toFixed(2))));
                s.rotation = normalizeDeg(pinchState.startRotation + (m.angle - pinchState.startAngle));
                s.x = Math.max(0, Math.min(photoCanvas.width, pinchState.startX + (m.midX - pinchState.startMidX)));
                s.y = Math.max(0, Math.min(photoCanvas.height, pinchState.startY + (m.midY - pinchState.startMidY)));
                renderCanvas(true);
            } else if (activePointers.size === 1 && dragState && e.pointerId === dragState.pointerId) {
                dragState.sticker.x = Math.max(0, Math.min(photoCanvas.width, pt.x - dragState.offsetX));
                dragState.sticker.y = Math.max(0, Math.min(photoCanvas.height, pt.y - dragState.offsetY));
                renderCanvas(true);
            }
        });

        const endPointer = (e) => {
            if (!activePointers.has(e.pointerId)) return;
            activePointers.delete(e.pointerId);

            if (activePointers.size === 1 && pinchState) {
                const [remainingId, remainingPt] = activePointers.entries().next().value;
                const s = pinchState.sticker;
                pinchState = null;
                dragState = {
                    pointerId: remainingId,
                    sticker: s,
                    offsetX: remainingPt.x - s.x,
                    offsetY: remainingPt.y - s.y
                };
            } else if (activePointers.size < 2) {
                pinchState = null;
            }

            if (activePointers.size === 0) {
                if (pendingDeselect) {
                    selectedStickerId = null;
                    pendingDeselect = false;
                    renderCanvas(true);
                }
                dragState = null;
                pinchState = null;
                photoCanvas.classList.remove('is-dragging');
            }
        };
        photoCanvas.addEventListener('pointerup', endPointer);
        photoCanvas.addEventListener('pointercancel', endPointer);
    }

    if (stickerSizeInput) {
        stickerSizeInput.addEventListener('input', () => {
            const sel = getSelectedSticker();
            if (!sel) return;
            sel.scale = Number(stickerSizeInput.value);
            renderCanvas(true);
        });
    }

    if (stickerRotateInput) {
        stickerRotateInput.addEventListener('input', () => {
            const sel = getSelectedSticker();
            if (!sel) return;
            sel.rotation = Number(stickerRotateInput.value);
            renderCanvas(true);
        });
    }

    if (stickerFrontBtn) {
        stickerFrontBtn.addEventListener('click', () => {
            const idx = placedStickers.findIndex((s) => s.id === selectedStickerId);
            if (idx === -1 || idx === placedStickers.length - 1) return;
            const [item] = placedStickers.splice(idx, 1);
            placedStickers.push(item);
            renderCanvas(true);
        });
    }

    if (stickerBackBtn) {
        stickerBackBtn.addEventListener('click', () => {
            const idx = placedStickers.findIndex((s) => s.id === selectedStickerId);
            if (idx <= 0) return;
            const [item] = placedStickers.splice(idx, 1);
            placedStickers.unshift(item);
            renderCanvas(true);
        });
    }

    if (stickerDeleteBtn) {
        stickerDeleteBtn.addEventListener('click', () => {
            placedStickers = placedStickers.filter((s) => s.id !== selectedStickerId);
            selectedStickerId = null;
            renderCanvas(true);
        });
    }

    // ---- form submission -------------------------------------------------

    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        for (const p of form.querySelectorAll('.err')) p.textContent = '';
        for (const el of form.querySelectorAll('.is-invalid')) el.classList.remove('is-invalid');

        let firstBad = null;
        const nameVal = nameInput ? nameInput.value.trim() : '';
        if (!nameVal) {
            const err = form.querySelector('[data-err-for="f-name"]');
            if (err) err.textContent = isTr() ? 'Bu alan zorunlu.' : 'This field is required.';
            if (nameInput) {
                nameInput.classList.add('is-invalid');
                firstBad = nameInput;
            }
        } else if (nameVal.length < 2) {
            const err = form.querySelector('[data-err-for="f-name"]');
            if (err) err.textContent = isTr() ? 'Lütfen biraz daha uzun yazın.' : 'Please write a little more.';
            if (nameInput) {
                nameInput.classList.add('is-invalid');
                firstBad = nameInput;
            }
        }

        const roleVal = roleSelect ? roleSelect.value.trim() : '';
        if (!roleVal) {
            const err = form.querySelector('[data-err-for="f-role"]');
            if (err) err.textContent = isTr() ? 'Bu alan zorunlu.' : 'This field is required.';
            if (roleSelect) {
                roleSelect.classList.add('is-invalid');
                if (!firstBad) firstBad = roleSelect;
            }
        }

        if (!loadedPhoto) {
            setPhotoError(isTr() ? 'Lütfen bir fotoğraf yükleyin.' : 'Please upload a photo.');
            if (!firstBad && photoDropzone) firstBad = photoDropzone;
        }

        if (firstBad) {
            firstBad.focus();
            return;
        }

        submitBtn.disabled = true;
        if (statusEl) {
            statusEl.textContent = isTr() ? 'Gönderiliyor…' : 'Submitting…';
            statusEl.className = 'status';
        }

        try {
            const exportedPhoto = await exportCompositedPhoto();
            if (!exportedPhoto || !exportedPhoto.blob) {
                throw new Error('Could not export photo');
            }

            const safeName = nameVal.replace(/[^a-z0-9._-]/gi, '_').toLowerCase();
            const path = `badges/${roleVal}/${Date.now()}-${safeName}.jpg`;

            const { error } = await client.storage.from('application-photos').upload(path, exportedPhoto.blob, {
                contentType: 'image/jpeg',
                upsert: false
            });

            if (error) {
                if (statusEl) {
                    statusEl.textContent = isTr()
                        ? 'Fotoğraf gönderilemedi. Lütfen daha sonra tekrar deneyin.'
                        : 'Could not upload photo. Please try again later.';
                    statusEl.className = 'status status-error';
                }
                console.error('photo upload failed', error);
                submitBtn.disabled = false;
                return;
            }

            if (donePhotoWrap && donePhotoImg && donePhotoDownload) {
                donePhotoImg.src = exportedPhoto.dataUrl;
                donePhotoDownload.href = exportedPhoto.dataUrl;
                donePhotoWrap.hidden = false;
            }
            if (doneTitle) {
                doneTitle.textContent = isTr() ? 'Fotoğraf gönderildi' : 'Photo submitted';
            }

            headEl.hidden = true;
            panelEl.hidden = true;
            doneEl.hidden = false;
            window.scrollTo(0, 0);
            doneEl.focus();
        } catch (err) {
            console.error('photo submit threw', err);
            if (statusEl) {
                statusEl.textContent = isTr()
                    ? 'Bağlantı hatası. Lütfen tekrar deneyin.'
                    : 'Connection error. Please try again.';
                statusEl.className = 'status status-error';
            }
            submitBtn.disabled = false;
        }
    });
})();
