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
            experience: true,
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
            experience: false,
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
            experience: false,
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
            motivation: true,
            experience: true,
            delegateProfile: true,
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
            experience: false,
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

    const DELEGATE_REQUIRED_IDS = [
        'f-birth-date',
        'f-gender',
        'f-school'
    ];
    const COMMITTEE_IDS = ['f-committee-1', 'f-committee-2', 'f-committee-3'];
    const TRAINEE_REQUIRED_IDS = ['f-trainee-q1', 'f-trainee-q2', 'f-trainee-q3', 'f-trainee-q4'];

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
        camera_model: 'f-camera',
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
        'UNDP',
        'UNHRC',
        'ILO',
        'AEGIS',
        'J-DISEC',
        'EBU',
        'Ankara Savaşı'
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
        const msg = isTr()
            ? 'Bağlantı kurulamadı. Lütfen sayfayı yenileyip tekrar deneyin.'
            : 'Could not connect. Please refresh the page and try again.';
        fail(msg, personStatus);
        fail(msg, groupStatus);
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

    const photoEditorCtrl = window.createPhotoEditor({ isTr });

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
        if (experienceEl) experienceEl.hidden = !config.experience;
        if (notesEl) notesEl.hidden = !config.delegateProfile;
        if (traineeEl) traineeEl.hidden = !config.trainee;

        for (const id of DELEGATE_REQUIRED_IDS) {
            const el = document.getElementById(id);
            if (el) el.required = Boolean(config.delegateProfile);
        }
        for (const id of COMMITTEE_IDS) {
            const el = document.getElementById(id);
            if (el) el.required = Boolean(config.committees);
        }
        for (const id of TRAINEE_REQUIRED_IDS) {
            const el = document.getElementById(id);
            if (el) el.required = Boolean(config.trainee);
        }
        const motivationInput = document.getElementById('f-motivation');
        if (motivationInput) motivationInput.required = Boolean(config.motivation);
        const experienceInput = document.getElementById('f-experience');
        if (experienceInput) experienceInput.required = Boolean(config.experience);
        const cameraInput = document.getElementById('f-camera');
        if (cameraInput) cameraInput.required = Boolean(config.camera);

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

        if (role && role.committees) {
            const seen = new Set();
            const missing = [];
            let repeated = null;
            for (const id of ['f-committee-1', 'f-committee-2', 'f-committee-3']) {
                const el = document.getElementById(id);
                const value = el ? el.value : '';
                if (!value) {
                    missing.push(el);
                    continue;
                }
                if (seen.has(value) && !repeated) repeated = id;
                seen.add(value);
            }
            for (const el of missing) {
                if (el) {
                    el.classList.add('is-invalid');
                    markBad(el);
                }
            }
            if (repeated) {
                const el = document.getElementById(repeated);
                if (el) {
                    el.classList.add('is-invalid');
                    markBad(el);
                }
            }
            if (repeated || missing.length) {
                const err = document.getElementById('err-committees');
                if (err) {
                    err.textContent = repeated
                        ? (isTr()
                            ? 'Aynı komiteyi birden fazla kez seçemezsiniz.'
                            : 'You cannot select the same committee more than once.')
                        : (isTr()
                            ? 'Lütfen üç komite tercihinizi de seçin.'
                            : 'Please select all three committee preferences.');
                }
            }
        }

        const consentEl = document.getElementById(CONSENT_INPUT);
        if (consentEl && !consentEl.checked) {
            flag(CONSENT_INPUT, isTr()
                ? 'Başvuru için açık rıza vermeniz gerekiyor.'
                : 'You must give explicit consent to apply.');
        }

        if (!photoEditorCtrl.hasPhoto()) {
            photoEditorCtrl.setPhotoError(isTr() ? 'Lütfen bir fotoğraf yükleyin.' : 'Please upload a photo.');
            markBad(photoEditorCtrl.getDropzone());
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
            if (exportedPhoto) {
                if (!exportedPhoto.blob || !client || !client.storage) {
                    fail(isTr()
                        ? 'Fotoğraf hazırlanamadı. Lütfen tekrar deneyin.'
                        : 'Could not prepare photo. Please try again.', status);
                    button.disabled = false;
                    return;
                }
                const safeEmail = (payload.email || 'applicant').replace(/[^a-z0-9._-]/gi, '_');
                const path = `${Date.now()}-${safeEmail}.jpg`;
                const { error: uploadErr } = await client.storage.from('application-photos').upload(path, exportedPhoto.blob, {
                    contentType: 'image/jpeg',
                    upsert: false
                });
                if (uploadErr) {
                    console.error('photo upload failed', uploadErr);
                    fail(isTr()
                        ? 'Fotoğraf yüklenemedi. Lütfen tekrar deneyin.'
                        : 'Could not upload photo. Please try again.', status);
                    button.disabled = false;
                    return;
                }
                payload.photo_path = path;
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

        payload.application_type = role ? role.type : 'delegate';
        payload.consent_at = new Date().toISOString();
        payload.consent_version = CONSENT_VERSION;

        const exportedPhoto = await photoEditorCtrl.exportCompositedPhoto();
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
        photoEditorCtrl.syncLang();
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
