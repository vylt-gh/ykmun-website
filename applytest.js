(() => {
    'use strict';

    const ROLES = {
        delegate: {
            key: 'delegate',
            title: { en: 'Delegate application', tr: 'Delege başvurusu' },
            note: null,
            button: { en: 'Apply', tr: 'Başvur' },
            type: 'delegate',
            committees: true,
            camera: false,
            motivation: true,
            delegateProfile: true,
            trainee: false
        },
        admin: {
            key: 'admin',
            title: { en: 'Admin team application', tr: 'Admin ekibi başvurusu' },
            note: null,
            button: { en: 'Apply', tr: 'Başvur' },
            type: 'admin',
            committees: false,
            camera: false,
            motivation: false,
            delegateProfile: false,
            trainee: false
        },
        press: {
            key: 'press',
            title: { en: 'Press team application', tr: 'Basın ekibi başvurusu' },
            note: null,
            button: { en: 'Apply', tr: 'Başvur' },
            type: 'press',
            committees: false,
            camera: true,
            motivation: false,
            delegateProfile: false,
            trainee: false
        },
        trainee: {
            key: 'trainee',
            title: { en: 'Trainee application', tr: 'Trainee başvurusu' },
            note: null,
            button: { en: 'Apply', tr: 'Başvur' },
            type: 'trainee',
            committees: false,
            camera: false,
            motivation: false,
            delegateProfile: false,
            trainee: true
        },
        group: {
            key: 'group',
            title: { en: 'Delegation registration', tr: 'Delegasyon kaydı' },
            note: null,
            button: { en: 'Submit', tr: 'Gönder' },
            type: null,
            committees: false,
            camera: false,
            motivation: false,
            delegateProfile: false,
            trainee: false
        }
    };

    function isTr() {
        return (document.documentElement.lang || '').startsWith('tr');
    }

    function t(val) {
        if (!val) return '';
        if (typeof val === 'string') return val;
        return isTr() ? (val.tr || val.en || '') : (val.en || val.tr || '');
    }

    const chooseEl = document.getElementById('choose');
    const panelEl = document.getElementById('panel');
    const headEl = document.getElementById('head');
    const formTitle = document.getElementById('form-title');
    const formNote = document.getElementById('form-note');
    const backBtn = document.getElementById('back');

    const personForm = document.getElementById('apply-form');
    const groupForm = document.getElementById('group-form');
    const personStatus = document.getElementById('status-person');
    const groupStatus = document.getElementById('status-group');
    const personButton = document.getElementById('submit-btn');
    const groupButton = document.getElementById('submit-group-btn');
    const prefsEl = document.getElementById('prefs');
    const cameraEl = document.getElementById('row-camera');
    const motivationEl = document.getElementById('row-motivation');
    const birthDateEl = document.getElementById('row-birth-date');
    const genderEl = document.getElementById('row-gender');
    const schoolEl = document.getElementById('row-school');
    const experienceEl = document.getElementById('row-experience');
    const notesEl = document.getElementById('row-notes');
    const traineeEl = document.getElementById('row-trainee');

    const DELEGATE_REQUIRED_IDS = ['f-birth-date', 'f-gender', 'f-school'];
    const TRAINEE_REQUIRED_IDS = ['f-trainee-q1', 'f-trainee-q2', 'f-trainee-q3'];

    const doneEl = document.getElementById('done');
    const doneTitle = document.getElementById('done-title');
    const doneEmail = document.getElementById('done-email');
    const donePhotoWrap = document.getElementById('done-photo-wrap');
    const donePhotoImg = document.getElementById('done-photo-img');
    const donePhotoDownload = document.getElementById('done-photo-download');

    let role = null;

    // ---- fields ----------------------------------------------------------

    const PERSON_FIELDS = {
        email: 'f-email',
        full_name: 'f-name',
        birth_date: 'f-birth-date',
        phone: 'f-phone',
        tc_number: 'f-tc',
        gender: 'f-gender',
        school_grade: 'f-school',
        experience: 'f-experience',
        motivation: 'f-motivation',
        notes: 'f-notes',
        trainee_q1: 'f-trainee-q1',
        trainee_q2: 'f-trainee-q2',
        trainee_q3: 'f-trainee-q3',
        trainee_q4: 'f-trainee-q4'
    };

    const COMMITTEE_FIELDS = {
        committee_1: 'f-committee-1',
        committee_2: 'f-committee-2',
        committee_3: 'f-committee-3'
    };

    const GROUP_FIELDS = {
        group_type: 'f-group-type',
        organisation: 'f-organisation',
        contact_name: 'f-contact',
        email: 'f-group-email',
        headcount: 'f-headcount'
    };

    const MAX_HEADCOUNT = 500;
    const CONSENT_VERSION = '2026-11-17';
    const CONSENT_INPUT = 'f-consent';

    const COMMITTEES = [
        'Security Council',
        'Human Rights',
        'Environment',
        'Economic and Financial',
        'Prime Minister\'s Council'
    ];

    for (const id of ['f-committee-1', 'f-committee-2', 'f-committee-3']) {
        const select = document.getElementById(id);
        if (!select) continue;
        for (const name of COMMITTEES) {
            const option = document.createElement('option');
            option.textContent = name;
            select.appendChild(option);
        }
    }

    const TC_NEVER_ISSUED = new Set([
        '11111111110', '22222222220', '33333333330', '44444444440',
        '55555555550', '66666666660', '77777777770', '88888888880',
        '99999999990'
    ]);

    function isValidTC(value) {
        if (!/^[1-9][0-9]{10}$/.test(value)) return false;
        if (TC_NEVER_ISSUED.has(value)) return false;
        const d = value.split('').map(Number);
        const odd = d[0] + d[2] + d[4] + d[6] + d[8];
        const even = d[1] + d[3] + d[5] + d[7];
        const tenth = ((odd * 7 - even) % 10 + 10) % 10;
        const eleventh = d.slice(0, 10).reduce((a, b) => a + b, 0) % 10;
        return d[9] === tenth && d[10] === eleventh;
    }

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
        fail('Could not connect. Please refresh the page and try again.');
        disable();
        console.error('supabase client init failed', err);
    }

    function disable() {
        if (personButton) personButton.disabled = true;
        if (groupButton) groupButton.disabled = true;
    }

    function fail(message, status) {
        const el = status || personStatus;
        if (!el) return;
        el.textContent = message;
        el.className = 'status status-error';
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

    // ---- the first screen ------------------------------------------------

    function showChoice() {
        role = null;
        headEl.hidden = false;
        panelEl.hidden = true;
        chooseEl.hidden = false;

        if (location.search) {
            const url = new URL(location.href);
            url.searchParams.delete('as');
            history.replaceState(null, '', url);
        }

        window.scrollTo(0, 0);
        const first = chooseEl.querySelector('.choose-card');
        if (first) first.focus();
    }

    function showRole(next) {
        const config = ROLES[next];
        if (!config) return;

        role = config;
        headEl.hidden = true;
        chooseEl.hidden = true;
        panelEl.hidden = false;

        formTitle.textContent = t(config.title);
        if (formNote) {
            formNote.textContent = t(config.note);
            formNote.hidden = !config.note;
        }

        const isGroup = next === 'group';
        personForm.hidden = isGroup;
        groupForm.hidden = !isGroup;

        prefsEl.hidden = !config.committees;
        if (cameraEl) cameraEl.hidden = !config.camera;
        if (motivationEl) motivationEl.hidden = !config.motivation;
        if (birthDateEl) birthDateEl.hidden = !config.delegateProfile;
        if (genderEl) genderEl.hidden = !config.delegateProfile;
        if (schoolEl) schoolEl.hidden = !config.delegateProfile;
        if (experienceEl) experienceEl.hidden = !config.delegateProfile;
        if (notesEl) notesEl.hidden = !config.delegateProfile;
        if (traineeEl) traineeEl.hidden = !config.trainee;

        for (const id of DELEGATE_REQUIRED_IDS) {
            const el = document.getElementById(id);
            if (el) el.required = Boolean(config.delegateProfile);
        }
        for (const id of TRAINEE_REQUIRED_IDS) {
            const el = document.getElementById(id);
            if (el) el.required = Boolean(config.trainee);
        }

        personButton.textContent = t(config.button);
        groupButton.textContent = t(config.button);

        clearErrors(personForm);
        clearErrors(groupForm);
        setStatus(personStatus, '');
        setStatus(groupStatus, '');

        const url = new URL(location.href);
        url.searchParams.set('as', config.key);
        history.replaceState(null, '', url);

        window.scrollTo(0, 0);
        const focus = isGroup
            ? document.getElementById('f-group-type')
            : document.getElementById('f-name');
        if (focus) focus.focus();
    }

    for (const card of chooseEl.querySelectorAll('.choose-card')) {
        card.addEventListener('click', () => showRole(card.dataset.role));
    }

    backBtn.addEventListener('click', showChoice);

    // ---- shared form machinery -------------------------------------------

    function setStatus(el, message) {
        if (!el) return;
        el.textContent = message;
        el.className = 'status';
    }

    function showDone(payload, title, photoDataUrl) {
        if (payload.email) doneEmail.textContent = payload.email;
        doneTitle.textContent = title;

        if (donePhotoWrap && donePhotoImg && donePhotoDownload) {
            if (photoDataUrl) {
                donePhotoImg.src = photoDataUrl;
                donePhotoDownload.href = photoDataUrl;
                donePhotoWrap.hidden = false;
            } else {
                donePhotoWrap.hidden = true;
            }
        }

        setStatus(personStatus, '');
        setStatus(groupStatus, '');

        headEl.hidden = true;
        chooseEl.hidden = true;
        panelEl.hidden = true;
        doneEl.hidden = false;

        window.scrollTo(0, 0);
        doneEl.focus();
    }

    function clearErrors(form) {
        for (const p of form.querySelectorAll('.err')) p.textContent = '';
        for (const el of form.querySelectorAll('.is-invalid')) {
            el.classList.remove('is-invalid');
        }
    }

    function validate(form, fields, extra) {
        clearErrors(form);
        let firstBad = null;

        const markBad = (el) => {
            if (el && !firstBad) firstBad = el;
        };

        const flag = (id, message) => {
            const el = document.getElementById(id);
            const err = form.querySelector(`[data-err-for="${id}"]`);
            if (err) err.textContent = message;
            if (el) {
                el.classList.add('is-invalid');
                markBad(el);
            }
        };

        for (const [name, id] of Object.entries(fields)) {
            const el = document.getElementById(id);
            if (!el || el.closest('[hidden]')) continue;

            const value = el.value.trim();
            let message = '';

            if (el.required && !value) {
                message = isTr() ? 'Bu alan zorunlu.' : 'This field is required.';
            } else if (el.type === 'email' && value &&
                       !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) {
                message = isTr() ? 'Geçerli bir e-posta adresi girin.' : 'Enter a valid email address.';
            } else if (el.type === 'number' && value) {
                const count = Number(value);
                if (!Number.isInteger(count) || count < 1 || count > MAX_HEADCOUNT) {
                    message = isTr()
                        ? '1 ile ' + MAX_HEADCOUNT + ' arasında bir tam sayı girin.'
                        : 'Enter a whole number between 1 and ' + MAX_HEADCOUNT + '.';
                }
            } else if (el.minLength > 0 && value && value.length < el.minLength) {
                message = isTr() ? 'Lütfen biraz daha uzun yazın.' : 'Please write a little more.';
            }

            if (message) flag(id, message);
        }

        if (extra) extra(flag, markBad);

        if (firstBad) firstBad.focus();
        return !firstBad;
    }

    function checkPerson(flag, markBad) {
        const tcEl = document.getElementById('f-tc');
        if (tcEl && tcEl.value.trim() && !isValidTC(tcEl.value.trim())) {
            flag('f-tc', isTr()
                ? 'Geçersiz T.C. Kimlik Numarası. 11 haneli ve doğrulanabilir olmalı.'
                : 'Invalid T.C. Identity Number. It must be 11 digits and pass the checksum.');
        }

        const seen = new Set();
        let repeated = null;
        for (const id of ['f-committee-1', 'f-committee-2', 'f-committee-3']) {
            const el = document.getElementById(id);
            const value = el ? el.value : '';
            if (!value) continue;
            if (seen.has(value) && !repeated) repeated = id;
            seen.add(value);
        }
        if (repeated) {
            const err = document.getElementById('err-committees');
            if (err) {
                err.textContent = isTr()
                    ? 'Aynı komiteyi birden fazla kez seçemezsiniz.'
                    : 'You cannot select the same committee more than once.';
            }
            const el = document.getElementById(repeated);
            if (el) {
                el.classList.add('is-invalid');
                markBad(el);
            }
        }

        const consentEl = document.getElementById(CONSENT_INPUT);
        if (consentEl && !consentEl.checked) {
            flag(CONSENT_INPUT, isTr()
                ? 'Başvuru için açık rıza vermeniz gerekiyor.'
                : 'You must give explicit consent to apply.');
        }

        if (!loadedPhoto) {
            setPhotoError(isTr() ? 'Lütfen bir fotoğraf yükleyin.' : 'Please upload a photo.');
            markBad(photoDropzone);
        }
    }

    function collect(form, fields) {
        const row = {};

        for (const [key, id] of Object.entries(fields)) {
            const el = document.getElementById(id);
            if (!el || el.closest('[hidden]')) continue;
            const value = el.value.trim();
            if (!value) continue;
            row[key] = key === 'headcount' ? Number(value) : value;
        }

        return row;
    }

    async function send(form, table, payload, button, status, doneTitleText, exportedPhoto) {
        button.disabled = true;
        setStatus(status, isTr() ? 'Gönderiliyor…' : 'Submitting…');

        try {
            if (exportedPhoto && exportedPhoto.blob && client && client.storage) {
                try {
                    const safeEmail = (payload.email || 'applicant').replace(/[^a-z0-9@._-]/gi, '_');
                    const path = `${Date.now()}-${safeEmail}.jpg`;
                    const { error: uploadErr } = await client.storage.from('application-photos').upload(path, exportedPhoto.blob, {
                        contentType: 'image/jpeg',
                        upsert: false
                    });
                    if (!uploadErr) {
                        payload.photo_path = path;
                    }
                } catch (_) {
                    // Storage bucket is optional until migration 0013 is applied.
                }
            }

            let { error } = await client
                .from(table)
                .insert(payload);

            if (error && error.code === 'PGRST204' && payload.photo_path) {
                const { photo_path: _omit, ...fallback } = payload;
                ({ error } = await client.from(table).insert(fallback));
            }

            if (error) {
                if (error.code === '23505') {
                    fail(isTr()
                        ? 'Bu e-posta adresiyle daha önce başvuru yapılmış.'
                        : 'An application has already been made with this email address.', status);
                } else if (error.code === '42501') {
                    fail(isTr()
                        ? 'Başvuru gönderilemedi. Lütfen daha sonra tekrar deneyin.'
                        : 'This could not be submitted. Please try again later.', status);
                } else {
                    fail(isTr()
                        ? 'Bir hata oluştu. Lütfen tekrar deneyin.'
                        : 'Something went wrong. Please try again.', status);
                }
                console.error('insert failed', error);
                button.disabled = false;
                return;
            }

            clearErrors(form);
            showDone(payload, doneTitleText, exportedPhoto ? exportedPhoto.dataUrl : null);

        } catch (err) {
            console.error('submit threw', err);
            fail(isTr()
                ? 'Bağlantı hatası. Lütfen tekrar deneyin.'
                : 'Connection error. Please try again.', status);
            button.disabled = false;
        }
    }

    // ---- the person form --------------------------------------------------

    personForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!validate(personForm, PERSON_FIELDS, checkPerson)) return;

        const payload = collect(personForm, PERSON_FIELDS);

        if (role && role.committees) {
            for (const [key, id] of Object.entries(COMMITTEE_FIELDS)) {
                const el = document.getElementById(id);
                if (!el) continue;
                const value = el.value.trim();
                if (value) payload[key] = value;
            }
        }

        if (role && role.camera) {
            const el = document.getElementById('f-camera');
            if (el) {
                const value = el.value.trim();
                if (value) payload.camera_model = value;
            }
        }

        payload.application_type = role ? role.type : 'delegate';
        payload.consent_at = new Date().toISOString();
        payload.consent_version = CONSENT_VERSION;

        const exportedPhoto = await exportCompositedPhoto();
        await send(personForm, 'applications', payload, personButton, personStatus,
            isTr() ? 'Başvuru alındı' : 'Application submitted', exportedPhoto);
    });

    // ---- the group form ---------------------------------------------------

    groupForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!validate(groupForm, GROUP_FIELDS)) return;

        const payload = collect(groupForm, GROUP_FIELDS);

        await send(groupForm, 'delegations', payload, groupButton, groupStatus,
            isTr() ? 'Delegasyon kaydedildi' : 'Delegation submitted', null);
    });

    window.addEventListener('ykmun:lang', () => {
        if (role) {
            formTitle.textContent = t(role.title);
            if (formNote) {
                formNote.textContent = t(role.note);
                formNote.hidden = !role.note;
            }
            personButton.textContent = t(role.button);
            groupButton.textContent = t(role.button);
        }
    });

    // ---- first paint ------------------------------------------------------

    const params = new URLSearchParams(location.search);
    const requested = params.get('as');

    const preview = params.get('preview');
    const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

    if (preview === 'done' && isLocal) {
        const isGroup = requested === 'group';
        showDone({ email: 'deniz@example.com' },
            isGroup ? 'Delegation submitted' : 'Application submitted', null);
    } else if (requested && ROLES[requested]) {
        showRole(requested);
    } else {
        showChoice();
    }
})();
