/* Shared badge photo & sticker canvas editor used by apply.js and photo.js. */
(() => {
    'use strict';

    const MAX_FILE_BYTES = 15 * 1024 * 1024;
    const MAX_CANVAS_DIM = 1400;

    function createPhotoEditor({ isTr = () => false } = {}) {
        const photoInput = document.getElementById('f-photo');
        const photoDropzone = document.getElementById('photo-dropzone');
        const photoEditor = document.getElementById('photo-editor');
        const photoCanvas = document.getElementById('photo-canvas');
        const photoCtx = photoCanvas ? photoCanvas.getContext('2d') : null;
        const photoErr = document.querySelector('[data-err-for="f-photo"]');
        const photoChangeBtn = document.getElementById('photo-change-btn');
        const photoCropBtn = document.getElementById('photo-crop-btn');
        const photoCropBar = document.getElementById('photo-crop-bar');
        const photoCropApplyBtn = document.getElementById('photo-crop-apply');
        const photoCropCancelBtn = document.getElementById('photo-crop-cancel');
        const photoRemoveBtn = document.getElementById('photo-remove-btn');
        const stickerClearBtn = document.getElementById('sticker-clear-btn');
        const stickerTrayWrap = document.querySelector('.sticker-tray-wrap');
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
        const stickerFileInput = document.getElementById('sticker-file-input');

        let loadedPhoto = null;
        let placedStickers = [];
        let selectedStickerId = null;
        let nextStickerUid = 1;
        let dragState = null;
        let cropMode = false;
        let cropMandatory = false;
        const cropAspect = 1;
        let cropRect = { x: 0, y: 0, w: 0, h: 0 };
        let cropDrag = null;
        let photoLoadToken = 0;
        let resetPointerState = () => {};
        const customStickerUrls = new Set();

        window.addEventListener('pagehide', (event) => {
            if (event.persisted) return;
            for (const url of customStickerUrls) URL.revokeObjectURL(url);
            customStickerUrls.clear();
        });

        function setPhotoError(msg) {
            if (photoErr) photoErr.textContent = msg || '';
            if (photoDropzone) photoDropzone.classList.toggle('is-invalid', Boolean(msg));
        }

        function getSelectedSticker() {
            return placedStickers.find((s) => s.id === selectedStickerId) || null;
        }

        function updateInspector() {
            const sel = getSelectedSticker();
            if (stickerClearBtn) stickerClearBtn.hidden = cropMode || placedStickers.length === 0;
            if (!stickerInspector) return;
            if (cropMode || !sel) {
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
                }
                ctx.fillStyle = item.def.color || '#f2ece0';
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

        function getUiScale() {
            if (!photoCanvas) return 1;
            const rect = photoCanvas.getBoundingClientRect();
            return rect.width > 0 ? Math.max(1, photoCanvas.width / rect.width) : 1;
        }

        function drawCropOverlay(ctx) {
            const cw = photoCanvas.width;
            const ch = photoCanvas.height;
            const { x, y, w, h } = cropRect;
            const s = getUiScale();

            ctx.save();
            ctx.fillStyle = 'rgba(2, 9, 24, 0.62)';
            ctx.fillRect(0, 0, cw, y);
            ctx.fillRect(0, y + h, cw, ch - (y + h));
            ctx.fillRect(0, y, x, h);
            ctx.fillRect(x + w, y, cw - (x + w), h);

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
            ctx.lineWidth = Math.max(1, 1 * s);
            ctx.beginPath();
            ctx.moveTo(x + w / 3, y);
            ctx.lineTo(x + w / 3, y + h);
            ctx.moveTo(x + (2 * w) / 3, y);
            ctx.lineTo(x + (2 * w) / 3, y + h);
            ctx.moveTo(x, y + h / 3);
            ctx.lineTo(x + w, y + h / 3);
            ctx.moveTo(x, y + (2 * h) / 3);
            ctx.lineTo(x + w, y + (2 * h) / 3);
            ctx.stroke();

            ctx.strokeStyle = '#7ae2d0';
            ctx.lineWidth = Math.max(2, 2 * s);
            ctx.strokeRect(x, y, w, h);

            const arm = Math.min(22 * s, w * 0.35, h * 0.35);
            ctx.strokeStyle = '#eafffb';
            ctx.lineWidth = Math.max(3, 4 * s);
            ctx.lineCap = 'round';
            const corners = [
                [x, y, 1, 1],
                [x + w, y, -1, 1],
                [x, y + h, 1, -1],
                [x + w, y + h, -1, -1]
            ];
            ctx.beginPath();
            for (const [cx, cy, dx, dy] of corners) {
                ctx.moveTo(cx + dx * arm, cy);
                ctx.lineTo(cx, cy);
                ctx.lineTo(cx, cy + dy * arm);
            }
            ctx.stroke();
            ctx.restore();
        }

        function renderCanvas(includeSelection = true) {
            if (!photoCanvas || !photoCtx || !loadedPhoto) return;
            photoCtx.clearRect(0, 0, photoCanvas.width, photoCanvas.height);
            photoCtx.drawImage(loadedPhoto, 0, 0, photoCanvas.width, photoCanvas.height);
            if (cropMode) {
                drawCropOverlay(photoCtx);
            } else {
                for (const item of placedStickers) {
                    drawStickerOnContext(photoCtx, item, includeSelection && item.id === selectedStickerId);
                }
            }
            updateInspector();
        }

        function makeImageSticker(id, label, uri, width, height) {
            const img = new Image();
            img.onload = () => {
                if (loadedPhoto) renderCanvas(true);
            };
            img.src = uri;
            return { id, label, type: 'image', img, uri, baseW: width, baseH: height };
        }

        const STICKERS = [
            makeImageSticker('crown', 'Crown', 'stickers/crown.png', 190, 113),
            makeImageSticker('gavel', 'Gavel', 'stickers/gavel.png', 190, 137)
        ];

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
            const withoutKeycaps = text.replace(/[0-9#*]\ufe0f?\u20e3/gu, '');
            const hasEmoji = /\p{Extended_Pictographic}/u.test(text)
                || /[0-9#*]\ufe0f?\u20e3/u.test(text)
                || /\p{Regional_Indicator}{2}/u.test(text);
            const emojiOnly = hasEmoji
                && !/[0-9#*]/u.test(withoutKeycaps)
                && /^[\p{Extended_Pictographic}\p{Emoji_Component}\p{Regional_Indicator}\u200d\ufe0f\u20e3\s]+$/u.test(text);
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

        function makeStickerChip(def) {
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
            return btn;
        }

        function buildStickerTray() {
            if (!stickerTray) return;
            stickerTray.textContent = '';
            for (const def of STICKERS) {
                stickerTray.appendChild(makeStickerChip(def));
            }
            if (stickerFileInput) {
                const uploadBtn = document.createElement('button');
                uploadBtn.type = 'button';
                uploadBtn.className = 'sticker-chip sticker-chip--upload';
                uploadBtn.title = isTr() ? 'Özel görsel çıkartma yükle' : 'Upload custom image sticker';
                uploadBtn.setAttribute('aria-label', uploadBtn.title);

                const plus = document.createElement('span');
                plus.className = 'sticker-chip-plus';
                plus.setAttribute('aria-hidden', 'true');
                plus.textContent = '+';

                const lbl = document.createElement('span');
                lbl.className = 'sticker-chip-label';
                lbl.dataset.en = 'Image';
                lbl.dataset.tr = 'Görsel';
                lbl.textContent = isTr() ? 'Görsel' : 'Image';

                uploadBtn.append(plus, lbl);
                uploadBtn.addEventListener('click', () => stickerFileInput.click());
                stickerTray.appendChild(uploadBtn);
            }
        }

        buildStickerTray();

        function validateImageFile(file, inputEl) {
            setPhotoError('');
            if (!file) return false;
            const validType = (/^image\//i.test(file.type) && !/^image\/svg\+xml$/i.test(file.type))
                || (!file.type && /\.(png|jpe?g|webp|avif|heic|heif|jxl|tiff?|bmp|gif)$/i.test(file.name || ''));
            if (!validType) {
                if (inputEl) inputEl.value = '';
                setPhotoError(isTr()
                    ? 'Lütfen geçerli bir görsel dosyası seçin.'
                    : 'Please choose a valid image file.');
                return false;
            }
            if (file.size > MAX_FILE_BYTES) {
                if (inputEl) inputEl.value = '';
                setPhotoError(isTr()
                    ? 'Fotoğraf 15 MB sınırını aşıyor.'
                    : 'Photo exceeds the 15 MB limit.');
                return false;
            }
            return true;
        }

        function loadCustomStickerFile(file) {
            if (!validateImageFile(file, stickerFileInput)) return;
            const objectUrl = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                customStickerUrls.add(objectUrl);
                const natW = img.naturalWidth || img.width || 190;
                const natH = img.naturalHeight || img.height || 190;
                const scale = 190 / Math.max(natW, natH);
                const def = {
                    id: `custom-${Date.now()}`,
                    label: file.name || 'Custom sticker',
                    type: 'image',
                    img,
                    uri: objectUrl,
                    baseW: Math.max(40, Math.round(natW * scale)),
                    baseH: Math.max(40, Math.round(natH * scale))
                };
                if (stickerTray) {
                    const uploadBtn = stickerTray.querySelector('.sticker-chip--upload');
                    const chip = makeStickerChip(def);
                    if (uploadBtn) stickerTray.insertBefore(chip, uploadBtn);
                    else stickerTray.appendChild(chip);
                }
                addSticker(def);
                if (stickerFileInput) stickerFileInput.value = '';
            };
            img.onerror = () => {
                URL.revokeObjectURL(objectUrl);
                if (stickerFileInput) stickerFileInput.value = '';
                setPhotoError(isTr() ? 'Çıkartma görseli yüklenemedi.' : 'Could not load that sticker image.');
            };
            img.src = objectUrl;
        }

        if (stickerFileInput) {
            stickerFileInput.addEventListener('change', () => {
                const file = stickerFileInput.files && stickerFileInput.files[0];
                if (file) loadCustomStickerFile(file);
            });
        }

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

        function fitCropRect(aspect) {
            if (!photoCanvas) return;
            const cw = photoCanvas.width;
            const ch = photoCanvas.height;
            const pad = 0.06;
            let w = cw * (1 - pad * 2);
            let h = ch * (1 - pad * 2);
            if (aspect) {
                if (w / h > aspect) w = h * aspect;
                else h = w / aspect;
            }
            cropRect = {
                x: Math.round((cw - w) / 2),
                y: Math.round((ch - h) / 2),
                w: Math.round(w),
                h: Math.round(h)
            };
        }

        function enterCropMode(mandatory = false) {
            if (!loadedPhoto || !photoCanvas) return;
            cropMode = true;
            cropMandatory = Boolean(mandatory);
            cropDrag = null;
            fitCropRect(cropAspect);
            if (photoCropBtn) photoCropBtn.classList.add('is-active');
            if (photoCropBar) photoCropBar.hidden = false;
            if (photoCropCancelBtn) photoCropCancelBtn.hidden = cropMandatory;
            if (stickerTrayWrap) stickerTrayWrap.hidden = true;
            photoCanvas.classList.add('is-cropping');
            renderCanvas(true);
        }

        function exitCropMode() {
            cropMode = false;
            cropMandatory = false;
            cropDrag = null;
            if (photoCropBtn) photoCropBtn.classList.remove('is-active');
            if (photoCropBar) photoCropBar.hidden = true;
            if (photoCropCancelBtn) photoCropCancelBtn.hidden = false;
            if (stickerTrayWrap) stickerTrayWrap.hidden = false;
            if (photoCanvas) photoCanvas.classList.remove('is-cropping');
            if (loadedPhoto) renderCanvas(true);
            else updateInspector();
        }

        function applyCrop() {
            if (!loadedPhoto || !photoCanvas || !cropMode) return;
            let sx = Math.max(0, Math.round(cropRect.x));
            let sy = Math.max(0, Math.round(cropRect.y));
            let sw = Math.max(1, Math.min(photoCanvas.width - sx, Math.round(cropRect.w)));
            let sh = Math.max(1, Math.min(photoCanvas.height - sy, Math.round(cropRect.h)));
            if (cropAspect === 1) {
                const side = Math.min(sw, sh);
                sw = side;
                sh = side;
            }

            const srcW = loadedPhoto.naturalWidth || loadedPhoto.width;
            const srcH = loadedPhoto.naturalHeight || loadedPhoto.height;
            const scaleX = srcW / photoCanvas.width;
            const scaleY = srcH / photoCanvas.height;

            const cropped = document.createElement('canvas');
            cropped.width = sw;
            cropped.height = sh;
            cropped.getContext('2d').drawImage(
                loadedPhoto,
                sx * scaleX, sy * scaleY, sw * scaleX, sh * scaleY,
                0, 0, sw, sh
            );

            loadedPhoto = cropped;
            photoCanvas.width = sw;
            photoCanvas.height = sh;
            for (const s of placedStickers) {
                s.x = Math.max(0, Math.min(sw, s.x - sx));
                s.y = Math.max(0, Math.min(sh, s.y - sy));
            }
            exitCropMode();
        }

        function hitTestCrop(pt) {
            const r = 24 * getUiScale();
            const { x, y, w, h } = cropRect;
            const corners = [
                ['nw', x, y],
                ['ne', x + w, y],
                ['sw', x, y + h],
                ['se', x + w, y + h]
            ];
            for (const [handle, cx, cy] of corners) {
                if (Math.hypot(pt.x - cx, pt.y - cy) <= r) return handle;
            }
            if (pt.x >= x - r && pt.x <= x + w + r && pt.y >= y - r && pt.y <= y + h + r) {
                if (Math.abs(pt.y - y) <= r * 0.8 && pt.x > x && pt.x < x + w) return 'n';
                if (Math.abs(pt.y - (y + h)) <= r * 0.8 && pt.x > x && pt.x < x + w) return 's';
                if (Math.abs(pt.x - x) <= r * 0.8 && pt.y > y && pt.y < y + h) return 'w';
                if (Math.abs(pt.x - (x + w)) <= r * 0.8 && pt.y > y && pt.y < y + h) return 'e';
                if (pt.x >= x && pt.x <= x + w && pt.y >= y && pt.y <= y + h) return 'move';
            }
            return null;
        }

        function updateCropDrag(pt) {
            if (!cropDrag || !photoCanvas) return;
            const cw = photoCanvas.width;
            const ch = photoCanvas.height;
            const minSize = Math.min(80, cw * 0.25, ch * 0.25);
            const dx = pt.x - cropDrag.startPt.x;
            const dy = pt.y - cropDrag.startPt.y;
            const sr = cropDrag.startRect;
            const type = cropDrag.type;

            if (type === 'move') {
                cropRect.x = Math.max(0, Math.min(cw - sr.w, sr.x + dx));
                cropRect.y = Math.max(0, Math.min(ch - sr.h, sr.y + dy));
                return;
            }

            let left = sr.x;
            let top = sr.y;
            let right = sr.x + sr.w;
            let bottom = sr.y + sr.h;

            if (type.includes('w')) left = Math.max(0, Math.min(right - minSize, sr.x + dx));
            if (type.includes('e')) right = Math.min(cw, Math.max(left + minSize, sr.x + sr.w + dx));
            if (type.includes('n')) top = Math.max(0, Math.min(bottom - minSize, sr.y + dy));
            if (type.includes('s')) bottom = Math.min(ch, Math.max(top + minSize, sr.y + sr.h + dy));

            let w = right - left;
            let h = bottom - top;

            if (cropAspect) {
                const anchorLeft = type.includes('w') ? right : left;
                const anchorTop = type.includes('n') ? bottom : top;
                if (type === 'n' || type === 's') {
                    w = h * cropAspect;
                    if (w > cw) { w = cw; h = w / cropAspect; }
                    left = Math.max(0, Math.min(cw - w, sr.x + sr.w / 2 - w / 2));
                    if (type === 'n') top = bottom - h;
                } else if (type === 'w' || type === 'e') {
                    h = w / cropAspect;
                    if (h > ch) { h = ch; w = h * cropAspect; }
                    top = Math.max(0, Math.min(ch - h, sr.y + sr.h / 2 - h / 2));
                    if (type === 'w') left = right - w;
                } else {
                    if (w / h > cropAspect) w = h * cropAspect;
                    else h = w / cropAspect;
                    const maxW = type.includes('w') ? anchorLeft : cw - anchorLeft;
                    const maxH = type.includes('n') ? anchorTop : ch - anchorTop;
                    if (w > maxW) { w = maxW; h = w / cropAspect; }
                    if (h > maxH) { h = maxH; w = h * cropAspect; }
                    left = type.includes('w') ? anchorLeft - w : anchorLeft;
                    top = type.includes('n') ? anchorTop - h : anchorTop;
                }
            }

            let finalW = Math.max(minSize, Math.min(cw, w));
            let finalH = Math.max(minSize, Math.min(ch, h));
            if (cropAspect === 1) {
                const side = Math.min(finalW, finalH);
                finalW = side;
                finalH = side;
            }

            cropRect = {
                x: Math.max(0, Math.min(cw - finalW, left)),
                y: Math.max(0, Math.min(ch - finalH, top)),
                w: finalW,
                h: finalH
            };
        }

        if (photoCropBtn) {
            photoCropBtn.addEventListener('click', () => {
                if (cropMode && !cropMandatory) exitCropMode();
                else if (!cropMode) enterCropMode(false);
            });
        }
        if (photoCropApplyBtn) photoCropApplyBtn.addEventListener('click', applyCrop);
        if (photoCropCancelBtn) {
            photoCropCancelBtn.addEventListener('click', () => {
                if (cropMandatory) return;
                exitCropMode();
            });
        }

        function loadPhotoFile(file) {
            if (!validateImageFile(file, photoInput)) return;

            const token = ++photoLoadToken;
            const objectUrl = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                URL.revokeObjectURL(objectUrl);
                if (token !== photoLoadToken) return;
                resetPointerState();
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
                if (photoDropzone) photoDropzone.hidden = true;
                if (photoEditor) photoEditor.hidden = false;
                if (Math.abs(w - h) > 2) {
                    enterCropMode(true);
                } else {
                    exitCropMode();
                    renderCanvas(true);
                }
            };
            img.onerror = () => {
                URL.revokeObjectURL(objectUrl);
                if (token !== photoLoadToken) return;
                if (photoInput) photoInput.value = '';
                setPhotoError(isTr()
                    ? 'Bu görsel tarayıcınızda açılamadı. Lütfen JPG veya PNG deneyin.'
                    : 'Could not open that image in your browser. Please try JPG or PNG.');
            };
            img.src = objectUrl;
        }

        function clearPhoto() {
            photoLoadToken++;
            resetPointerState();
            loadedPhoto = null;
            placedStickers = [];
            selectedStickerId = null;
            exitCropMode();
            if (photoInput) photoInput.value = '';
            if (photoEditor) photoEditor.hidden = true;
            if (photoDropzone) photoDropzone.hidden = false;
            setPhotoError('');
            updateInspector();
        }

        async function exportCompositedPhoto() {
            if (!loadedPhoto || !photoCanvas) return null;
            if (cropMode) applyCrop();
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

        let resetRemoveConfirm = null;
        if (photoRemoveBtn) {
            let removeConfirmTimer = null;
            let awaitingRemoveConfirm = false;

            resetRemoveConfirm = () => {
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
                const d = ((deg + 180) % 360 + 360) % 360 - 180;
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

            function initPinch(target) {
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
            }

            photoCanvas.addEventListener('pointerdown', (e) => {
                if (!loadedPhoto) return;
                const pt = canvasCoordsFromEvent(e);
                activePointers.set(e.pointerId, pt);
                try { photoCanvas.setPointerCapture(e.pointerId); } catch (_) {}

                if (cropMode) {
                    if (activePointers.size === 1) {
                        const hit = hitTestCrop(pt);
                        if (hit) {
                            cropDrag = { pointerId: e.pointerId, type: hit, startPt: pt, startRect: { ...cropRect } };
                            photoCanvas.classList.add('is-dragging');
                        }
                    }
                    return;
                }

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
                        initPinch(target);
                        photoCanvas.classList.add('is-dragging');
                    }
                }
                renderCanvas(true);
            });

            photoCanvas.addEventListener('pointermove', (e) => {
                if (!activePointers.has(e.pointerId)) return;
                const pt = canvasCoordsFromEvent(e);
                activePointers.set(e.pointerId, pt);

                if (cropMode) {
                    if (cropDrag && e.pointerId === cropDrag.pointerId) {
                        updateCropDrag(pt);
                        renderCanvas(true);
                    }
                    return;
                }

                if (activePointers.size === 2 && pinchState) {
                    const m = getTwoPointerMetrics();
                    const s = pinchState.sticker;
                    const nextScale = pinchState.startScale * (m.dist / pinchState.startDist);
                    s.scale = Math.max(0.4, Math.min(4, Number(nextScale.toFixed(2))));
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

                if (cropMode) {
                    if (cropDrag && e.pointerId === cropDrag.pointerId) {
                        cropDrag = null;
                        photoCanvas.classList.remove('is-dragging');
                    }
                    return;
                }

                if (activePointers.size === 2) {
                    const target = getSelectedSticker();
                    if (target) initPinch(target);
                } else if (activePointers.size === 1 && pinchState) {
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
            resetPointerState = () => {
                activePointers.clear();
                dragState = null;
                pinchState = null;
                cropDrag = null;
                pendingDeselect = false;
                photoCanvas.classList.remove('is-dragging');
            };
            photoCanvas.addEventListener('pointerup', endPointer);
            photoCanvas.addEventListener('pointercancel', endPointer);
            photoCanvas.addEventListener('lostpointercapture', endPointer);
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

        return {
            hasPhoto: () => Boolean(loadedPhoto),
            getDropzone: () => photoDropzone,
            setPhotoError,
            clearPhoto,
            exportCompositedPhoto,
            syncLang: () => {
                if (resetRemoveConfirm) resetRemoveConfirm();
                const uploadBtn = stickerTray && stickerTray.querySelector('.sticker-chip--upload');
                if (uploadBtn) {
                    const label = isTr() ? 'Özel görsel çıkartma yükle' : 'Upload custom image sticker';
                    uploadBtn.title = label;
                    uploadBtn.setAttribute('aria-label', label);
                }
            }
        };
    }

    window.createPhotoEditor = createPhotoEditor;
})();
