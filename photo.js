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

    let initFailed = false;

    function showInitError() {
        if (!statusEl) return;
        statusEl.textContent = isTr()
            ? 'Bağlantı kurulamadı. Lütfen sayfayı yenileyip tekrar deneyin.'
            : 'Could not connect. Please refresh the page and try again.';
        statusEl.className = 'status status-error';
    }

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
        initFailed = true;
        showInitError();
        if (submitBtn) submitBtn.disabled = true;
        console.error('supabase client init failed', err);
    }

    const photoEditorCtrl = window.createPhotoEditor({ isTr });

    window.addEventListener('ykmun:lang', () => {
        photoEditorCtrl.syncLang();
        if (initFailed) showInitError();
    });

    function toAsciiSlug(str) {
        const map = { 'ğ': 'g', 'Ğ': 'g', 'ü': 'u', 'Ü': 'u', 'ş': 's', 'Ş': 's', 'ı': 'i', 'İ': 'i', 'ö': 'o', 'Ö': 'o', 'ç': 'c', 'Ç': 'c' };
        return str
            .replace(/[ğĞüÜşŞıİöÖçÇ]/g, (ch) => map[ch] || ch)
            .toLowerCase()
            .replace(/[^a-z0-9._-]+/g, '_')
            .replace(/^_+|_+$/g, '') || 'badge';
    }

    // ---- form submission -------------------------------------------------

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (submitBtn.disabled) return;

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

        if (!photoEditorCtrl.hasPhoto()) {
            photoEditorCtrl.setPhotoError(isTr() ? 'Lütfen bir fotoğraf yükleyin.' : 'Please upload a photo.');
            const dz = photoEditorCtrl.getDropzone();
            if (!firstBad && dz) firstBad = dz;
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
            const exportedPhoto = await photoEditorCtrl.exportCompositedPhoto();
            if (!exportedPhoto || !exportedPhoto.blob) {
                throw new Error('Could not export photo');
            }

            const safeName = toAsciiSlug(nameVal);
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
