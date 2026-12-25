(() => {
    'use strict';

    const app = document.getElementById('app');
    const userBadge = document.getElementById('user-badge');
    const exportCsvBtn = document.getElementById('export-csv');
    const refreshBtn = document.getElementById('refresh');
    const signoutBtn = document.getElementById('signout');
    const searchInput = document.getElementById('search');
    const statusFilter = document.getElementById('status-filter');
    const badgeRoleFilter = document.getElementById('badge-role-filter');
    const listEl = document.getElementById('list');
    const emptyEl = document.getElementById('empty');
    const countEl = document.getElementById('count');
    const readonlyNote = document.getElementById('readonly-note');
    const saveErrorEl = document.getElementById('save-error');
    const tabsEl = document.querySelector('.tabs');

    const STATUS_OPTIONS = [['pending', 'Pending'], ['accepted', 'Accepted'], ['rejected', 'Rejected']];

    function isPaidState(state) {
        return state === 'paid' || state === 'paid_card' || state === 'paid_transfer' ||
            state === 'paid_cash' || state === 'waived';
    }

    // What an applicant applied for. Mirrors the check constraint in migration
    // 0009 / 0011.
    const TYPE_LABELS = {
        delegate: 'Delegate',
        admin: 'Admin',
        press: 'Press',
        trainee: 'Trainee',
        chair: 'Chair',
        staff: 'Staff',
        academy: 'Academy',
        secretariat: 'Secretariat',
        security: 'Security',
        entertainment: 'Entertainment',
        executive: 'Executive',
        photo: 'Unlinked photo'
    };

    const TYPE_OPTIONS = [
        ['delegate', 'Delegate'],
        ['admin', 'Admin'],
        ['press', 'Press'],
        ['trainee', 'Trainee']
    ];

    const GROUP_TYPE_OPTIONS = [
        ['School', 'School'],
        ['University', 'University'],
        ['Organisation', 'Organisation'],
        ['Other', 'Other']
    ];

    const COMMITTEE_OPTIONS = [
        ['', '—'],
        ['UNDP', 'UNDP'],
        ['UNHRC', 'UNHRC'],
        ['ILO', 'ILO'],
        ['AEGIS', 'AEGIS'],
        ['J-DISEC', 'J-DISEC'],
        ['EBU', 'EBU'],
        ['Ankara Savaşı', 'Ankara Savaşı']
    ];

    const APP_CARD_FIELDS = ['id', 'full_name', 'status', 'email', 'phone', 'tc_number',
        'birth_date', 'school_grade', 'experience',
        'motivation', 'notes', 'committee_1', 'committee_2',
        'committee_3', 'payment_state', 'application_type',
        'camera_model', 'trainee_q1', 'trainee_q2', 'trainee_q3',
        'trainee_q4', 'trainee_references', 'photo_path', 'created_at', 'deleted_at'];

    const APP_SEARCH_KEYS = ['full_name', 'email', 'phone', 'tc_number',
        'application_type', 'camera_model', 'school_grade'];

    function appTypeView(type, singular, plural) {
        return {
            table: 'applications',
            dataKey: 'applications',
            noun: [singular, plural],
            placeholder: 'Search name, email, phone, T.C. no...',
            searchKeys: APP_SEARCH_KEYS,
            cardFields: APP_CARD_FIELDS,
            filter: (row) => (row.application_type || 'delegate') === type,
            card: buildApplicationCard
        };
    }

    const VIEWS = {
        applications: {
            table: 'applications',
            dataKey: 'applications',
            noun: ['application', 'applications'],
            placeholder: 'Search name, email, phone, T.C. no...',
            searchKeys: APP_SEARCH_KEYS,
            cardFields: APP_CARD_FIELDS,
            card: buildApplicationCard
        },
        delegate: appTypeView('delegate', 'delegate', 'delegates'),
        admin: appTypeView('admin', 'admin', 'admins'),
        press: appTypeView('press', 'press', 'press'),
        trainee: appTypeView('trainee', 'trainee', 'trainees'),
        delegations: {
            table: 'delegations',
            dataKey: 'delegations',
            noun: ['delegation', 'delegations'],
            placeholder: 'Search school, contact, email, phone...',
            searchKeys: ['organisation', 'contact_name', 'email', 'phone', 'group_type',
                'member_names', 'member_emails', 'member_phones', 'member_tckns', 'member_experiences'],
            cardFields: ['id', 'organisation', 'status', 'group_type',
                'contact_name', 'email', 'phone', 'headcount', 'member_names', 'member_emails',
                'member_phones', 'member_tckns', 'member_experiences', 'roster_path', 'notes', 'created_at', 'deleted_at'],
            card: buildDelegationCard
        },
        badges: {
            table: null,
            dataKey: 'badges',
            noun: ['badge photo', 'badge photos'],
            placeholder: 'Search name or role...',
            searchKeys: ['name', 'role', 'path'],
            cardFields: ['path', 'created_at', 'name', 'role', 'deleted_at'],
            card: buildBadgeCard
        }
    };

    const rows = { applications: [], delegations: [], badges: [] };
    const loadError = { applications: null, delegations: null, badges: null };
    let badgesLoaded = false;

    let client;
    let canEdit = false;
    let authorized = false;
    let view = 'applications';
    let sessionEpoch = 0;
    let controlUid = 0;

    function resolveBadgeMeta(item) {
        const app = rows.applications.find((a) => a.photo_path === item.path);
        return {
            name: (app && app.full_name) || item.name || item.path,
            role: (app && app.application_type) || item.folderRole || item.role || 'photo',
            deleted_at: app ? app.deleted_at || '' : ''
        };
    }

    // ---- session --------------------------------------------------------

    let prompting = false;
    let leaving = false;
    let saveErrTimer = null;
    let searchTimer = null;
    let paintedKey = null;

    function showSaveError(msg) {
        if (!saveErrorEl) return;
        clearTimeout(saveErrTimer);
        saveErrorEl.textContent = msg;
        saveErrorEl.hidden = false;
        saveErrTimer = setTimeout(() => {
            saveErrorEl.hidden = true;
        }, 5000);
    }

    function promptLogin() {
        if (prompting) return;
        prompting = true;
        sessionEpoch++;
        authorized = false;
        canEdit = false;
        app.style.display = 'none';
        clearTimeout(searchTimer);
        clearTimeout(saveErrTimer);
        if (saveErrorEl) saveErrorEl.hidden = true;
        searchInput.value = '';
        statusFilter.value = '';
        if (badgeRoleFilter) badgeRoleFilter.value = '';
        listEl.textContent = '';
        rows.applications = [];
        rows.delegations = [];
        rows.badges = [];
        loadError.applications = null;
        loadError.delegations = null;
        loadError.badges = null;
        badgesLoaded = false;
        paintedKey = null;

        window.YKMUNAuth.openPrompt({
            onSuccess: async () => {
                prompting = false;
                await showApp();
            },
            onDismiss: () => {
                prompting = false;
                window.location.href = '/';
            }
        });
    }

    async function showApp(existingSession) {
        const session = existingSession || await window.YKMUNAuth.getSession();

        if (!session) {
            promptLogin();
            return;
        }

        app.style.display = 'block';
        const staffRole = window.YKMUNAuth.role(session);
        userBadge.textContent = window.YKMUNAuth.roleLabel(session) || 'Staff';
        authorized = Boolean(staffRole);
        canEdit = staffRole === 'editor';
        readonlyNote.hidden = canEdit;

        if (!staffRole) {
            listEl.textContent = '';
            emptyEl.textContent = 'Unauthorized account.';
            emptyEl.style.display = 'block';
            return;
        }

        await loadAll(view === 'badges');
    }

    (async function init() {
        try {
            client = await window.YKMUNAuth.getClient();
            const session = await window.YKMUNAuth.getSession();
            if (session) await showApp(session);
            else promptLogin();
        } catch (err) {
            console.error('supabase client init failed', err);
            app.style.display = 'block';
            emptyEl.textContent = 'Could not connect. Refresh the page and try again.';
            emptyEl.style.display = 'block';
            return;
        }

        client.auth.onAuthStateChange((event) => {
            if (event === 'SIGNED_OUT' && !leaving) promptLogin();
        });
    })();

    if (refreshBtn) {
        refreshBtn.addEventListener('click', async () => {
            if (!authorized) return;
            refreshBtn.disabled = true;
            try {
                await loadAll(view === 'badges' || badgesLoaded);
            } finally {
                refreshBtn.disabled = false;
            }
        });
    }

    signoutBtn.addEventListener('click', async () => {
        leaving = true;
        try {
            await window.YKMUNAuth.signOut();
        } catch (err) {
            console.error('sign out failed', err);
        }
        window.location.href = '/';
    });

    // ---- data -----------------------------------------------------------

    async function loadAll(includeBadges = false) {
        const epoch = sessionEpoch;
        const targets = ['applications', 'delegations'];
        if (includeBadges) targets.push('badges');
        await Promise.all(targets.map(load));
        if (epoch !== sessionEpoch) return;
        render();
    }

    const PAGE_SIZE = 1000;

    async function loadTable(name) {
        const all = [];
        let offset = 0;
        while (true) {
            const { data, error } = await client
                .from(VIEWS[name].table)
                .select('*')
                .order('created_at', { ascending: false })
                .range(offset, offset + PAGE_SIZE - 1);

            if (error) return { data: [], error };
            const batch = data || [];
            all.push(...batch);
            if (batch.length < PAGE_SIZE) break;
            offset += PAGE_SIZE;
        }
        return { data: all, error: null };
    }

    async function loadBadges() {
        const folders = [
            { prefix: '', role: '' },
            ...['delegate', 'admin', 'press', 'trainee', 'chair', 'staff',
                'academy', 'secretariat', 'security', 'entertainment', 'executive'].map((r) => ({
                prefix: 'badges/' + r,
                role: r
            }))
        ];

        const results = await Promise.all(folders.map(async ({ prefix, role }) => {
            const items = [];
            let offset = 0;
            while (true) {
                const { data, error } = await client.storage
                    .from('application-photos')
                    .list(prefix, { limit: PAGE_SIZE, offset, sortBy: { column: 'created_at', order: 'desc' } });
                if (error) return { error, items, prefix };
                const batch = data || [];
                for (const obj of batch) {
                    if (!obj || !obj.name || !obj.id) continue;
                    const path = prefix ? `${prefix}/${obj.name}` : obj.name;
                    items.push({
                        id: obj.id,
                        folderRole: role,
                        role: role || 'photo',
                        name: obj.name,
                        path,
                        created_at: obj.created_at || ''
                    });
                }
                if (batch.length < PAGE_SIZE) break;
                offset += PAGE_SIZE;
            }
            return { error: null, items, prefix };
        }));

        const firstErr = results.find((res) => res.error);
        const items = results.flatMap((res) => res.items);
        items.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
        return {
            data: items,
            error: items.length === 0 && firstErr ? firstErr.error : null,
            partialError: items.length > 0 && firstErr ? firstErr : null
        };
    }

    async function load(name) {
        const epoch = sessionEpoch;
        try {
            const result = name === 'badges' ? await loadBadges() : await loadTable(name);
            if (epoch !== sessionEpoch) return;
            loadError[name] = result.error || null;
            rows[name] = result.error ? [] : result.data;
            if (name === 'badges' && !result.error && !result.partialError) badgesLoaded = true;
            if (result.partialError) {
                showSaveError('Some badge photo folders could not be loaded.');
                console.error('partial badge load failed', result.partialError.prefix, result.partialError.error);
            }
            if (result.error) console.error('load ' + name + ' failed', result.error);
        } catch (err) {
            if (epoch !== sessionEpoch) return;
            loadError[name] = err;
            rows[name] = [];
            console.error('load ' + name + ' threw', err);
        }
    }

    // Which rows match, and what the count says. Split out from the painting
    // because the two answer at different speeds: the count follows every
    // keystroke, the cards do not.
    function match() {
        const source = VIEWS[view];
        const dataKey = source.dataKey || view;
        const query = searchInput.value.trim().toLowerCase();
        const status = statusFilter.value;
        const badgeRole = badgeRoleFilter ? badgeRoleFilter.value : '';

        const visible = rows[dataKey].filter((row) => {
            if (source.filter && !source.filter(row)) return false;
            if (view !== 'badges') {
                const isDeleted = Boolean(row.deleted_at);
                if (status === 'deleted') {
                    if (!isDeleted) return false;
                } else {
                    if (isDeleted) return false;
                    if (status && (row.status || 'pending') !== status) return false;
                }
                if (!query) return true;
                return source.searchKeys.some((key) =>
                    String(row[key] || '').toLowerCase().includes(query)
                );
            }
            const meta = resolveBadgeMeta(row);
            if (badgeRole && meta.role !== badgeRole) return false;
            if (!query) return true;
            return [meta.name, meta.role, row.path].some((val) =>
                String(val || '').toLowerCase().includes(query)
            );
        });

        countEl.textContent = visible.length + ' ' +
            (visible.length === 1 ? source.noun[0] : source.noun[1]);

        return visible;
    }

    function paint(visible) {
        const source = VIEWS[view];
        const dataKey = source.dataKey || view;

        // Every card carries five controls, so rebuilding the list is the
        // expensive part of this page. Keyed on what the cards would show: if
        // none of that changed, what is already on screen is correct and is
        // left untouched. The separators are control characters, which cannot
        // occur in the data, so two different lists cannot share a key.
        const key = view + '|' + (loadError[dataKey] ? 'error' : 'ok') + '|' +
            visible.map((row) => {
                if (view === 'badges') {
                    const meta = resolveBadgeMeta(row);
                    return [row.path, row.created_at, meta.name, meta.role, meta.deleted_at].join('\u0000');
                }
                return source.cardFields.map((field) => row[field]).join('\u0000');
            }).join('\u001f');

        if (key === paintedKey) return;
        paintedKey = key;

        const openDrawers = new Set();
        for (const openEl of listEl.querySelectorAll('.card[data-id] .card-details[open]')) {
            const cardEl = openEl.closest('.card[data-id]');
            if (cardEl && openEl.dataset.drawer) {
                openDrawers.add(cardEl.dataset.id + '::' + openEl.dataset.drawer);
            }
        }

        listEl.textContent = '';
        emptyEl.style.display = visible.length ? 'none' : 'block';
        emptyEl.textContent = loadError[dataKey]
            ? 'Could not load ' + source.noun[1] + '.'
            : 'No matching ' + source.noun[1] + '.';

        for (const row of visible) {
            const card = source.card(row);
            if (row.id != null) {
                card.dataset.id = String(row.id);
                for (const details of card.querySelectorAll('.card-details[data-drawer]')) {
                    if (openDrawers.has(String(row.id) + '::' + details.dataset.drawer)) {
                        details.open = true;
                    }
                }
            }
            listEl.appendChild(card);
        }
    }

    function render() {
        paint(match());
    }

    // ---- tabs -----------------------------------------------------------

    async function setView(next) {
        if (!authorized || !VIEWS[next] || next === view) return;
        view = next;

        for (const tab of tabsEl.querySelectorAll('[data-view]')) {
            const active = tab.dataset.view === next;
            tab.classList.toggle('is-active', active);
            tab.setAttribute('aria-pressed', String(active));
        }

        searchInput.placeholder = VIEWS[next].placeholder;
        const isBadges = next === 'badges';
        statusFilter.hidden = isBadges;
        statusFilter.disabled = isBadges;
        if (badgeRoleFilter) badgeRoleFilter.hidden = !isBadges;
        if (isBadges && !badgesLoaded) {
            const epoch = sessionEpoch;
            await load('badges');
            if (epoch !== sessionEpoch) return;
        }
        render();
    }

    tabsEl.addEventListener('click', (event) => {
        const tab = event.target.closest('[data-view]');
        if (tab) setView(tab.dataset.view);
    });

    // ---- cards ----------------------------------------------------------

    function buildApplicationCard(row) {
        const card = document.createElement('article');
        card.className = 'card';

        const head = document.createElement('div');
        head.className = 'card-head';

        const name = document.createElement('div');
        name.className = 'card-name';
        name.textContent = row.full_name || '(no name)';

        // What they applied for, next to where they are in the review. An
        // admin or press applicant is not waiting for a committee seat, so
        // the two badges answer different questions.
        const pills = document.createElement('div');
        pills.className = 'card-pills';
        const paid = isPaidState(row.payment_state);
        pills.append(typePill(row.application_type), statusPill(row.status));
        if (paid) pills.append(paidPill());
        if (row.deleted_at) pills.append(deletedPill());

        head.append(name, pills);

        const meta = document.createElement('div');
        meta.className = 'card-meta';

        const contact = [row.email, row.phone].filter(Boolean);
        if (contact.length) meta.appendChild(metaLine(contact.join(' · ')));
        if (row.tc_number) meta.appendChild(metaLine('T.C.: ' + row.tc_number));

        const birthDate = row.birth_date && /^\d{4}-\d{2}-\d{2}$/.test(row.birth_date)
            ? row.birth_date.split('-').reverse().join('.')
            : row.birth_date;
        const profile = [birthDate, row.school_grade].filter(Boolean);
        if (profile.length) meta.appendChild(metaLine(profile.join(' · ')));

        const preferences = [row.committee_1, row.committee_2, row.committee_3].filter(Boolean);
        if (preferences.length) meta.appendChild(metaLine('Committees: ' + preferences.join(' · ')));
        if (row.camera_model) meta.appendChild(metaLine('Camera: ' + row.camera_model));
        if (row.created_at) meta.appendChild(timestampLine(row.created_at));
        if (row.photo_path || canEdit) {
            const extMatch = (row.photo_path || '').match(/\.(jpe?g|png|webp)$/i);
            const dlExt = extMatch ? extMatch[0].toLowerCase() : '.jpg';
            meta.appendChild(buildPhotoControl(row.photo_path, (row.full_name || 'photo') + dlExt, canEdit ? row : null));
        }

        const appType = row.application_type || 'delegate';
        const isDelegate = appType === 'delegate';
        const isPress = appType === 'press';
        const isTrainee = appType === 'trainee';

        // Long-form text lives in a collapsed drawer so cards stay uniform and
        // scannable in the grid. Editors can edit responses that belong to the
        // applicant's role (plus any legacy non-empty values).
        const longFields = [
            ['Experience', 'experience', row.experience || '', true],
            ['Motivation', 'motivation', row.motivation || '', isDelegate || isTrainee],
            ['Notes', 'notes', row.notes || '', true],
            ['Question 1', 'trainee_q1', row.trainee_q1 || '', isTrainee],
            ['Question 2', 'trainee_q2', row.trainee_q2 || '', isTrainee],
            ['Question 3', 'trainee_q3', row.trainee_q3 || '', isTrainee],
            ['Question 4', 'trainee_q4', row.trainee_q4 || '', isTrainee],
            ['References', 'trainee_references', row.trainee_references || '', isTrainee]
        ]
            .filter(([, , val, inForm]) => Boolean(val) || (canEdit && inForm))
            .map(([label, col, val]) => [label, col, val]);

        const detailsEl = buildDetailsDrawer('applications', row.id, longFields, 'Responses', 'responses');

        let profileDrawer = null;
        if (canEdit) {
            profileDrawer = buildEditDrawer('Edit profile', 'profile', [
                textRow('applications', 'Name', 'full_name', row.id, row.full_name || '', { required: true }),
                selectRow('applications', 'Type', 'application_type', row.id, row.application_type || 'delegate', TYPE_OPTIONS),
                textRow('applications', 'Email', 'email', row.id, row.email || '', { required: true }),
                textRow('applications', 'Phone', 'phone', row.id, row.phone || ''),
                textRow('applications', 'T.C. No', 'tc_number', row.id, row.tc_number || ''),
                dateRow('applications', 'Birth', 'birth_date', row.id, row.birth_date || ''),
                textRow('applications', 'School', 'school_grade', row.id, row.school_grade || '')
            ]);
        }

        const actions = document.createElement('div');
        actions.className = 'card-actions';

        const bar = document.createElement('div');
        bar.className = 'action-bar';
        bar.append(
            selectRow('applications', 'Status', 'status', row.id, row.status || 'pending', STATUS_OPTIONS),
            checkboxRow('applications', 'Paid', 'payment_state', row.id, paid, 'paid', 'unpaid')
        );
        if (canEdit) {
            if (row.deleted_at) {
                bar.appendChild(restoreButton(() => setDeletedAt('applications', row.id, null)));
            } else {
                bar.appendChild(deleteButton(() => setDeletedAt('applications', row.id, new Date().toISOString())));
            }
        }
        actions.appendChild(bar);

        if (isDelegate || row.committee_1 || row.committee_2 || row.committee_3) {
            const prefs = document.createElement('div');
            prefs.className = 'edit-grid';
            prefs.append(
                selectRow('applications', '1st', 'committee_1', row.id, row.committee_1 || '', COMMITTEE_OPTIONS),
                selectRow('applications', '2nd', 'committee_2', row.id, row.committee_2 || '', COMMITTEE_OPTIONS),
                selectRow('applications', '3rd', 'committee_3', row.id, row.committee_3 || '', COMMITTEE_OPTIONS)
            );
            actions.appendChild(prefs);
        }
        if (isPress || row.camera_model) {
            actions.appendChild(
                textRow('applications', 'Camera', 'camera_model', row.id, row.camera_model || '')
            );
        }

        card.append(head, meta);
        if (profileDrawer) card.appendChild(profileDrawer);
        if (detailsEl) card.appendChild(detailsEl);
        card.appendChild(actions);
        return card;
    }

    function buildDelegationCard(row) {
        const card = document.createElement('article');
        card.className = 'card';

        const head = document.createElement('div');
        head.className = 'card-head';

        const name = document.createElement('div');
        name.className = 'card-name';
        name.textContent = row.organisation || '(no name)';

        if (row.deleted_at) {
            const delPills = document.createElement('div');
            delPills.className = 'card-pills';
            delPills.append(statusPill(row.status), deletedPill());
            head.append(name, delPills);
        } else {
            head.append(name, statusPill(row.status));
        }

        const meta = document.createElement('div');
        meta.className = 'card-meta';

        const details = [row.group_type, row.contact_name, row.email, row.phone].filter(Boolean);
        if (row.headcount) {
            details.push(row.headcount + (row.headcount === 1 ? ' delegate' : ' delegates'));
        }

        for (const value of details) meta.appendChild(metaLine(value));
        if (row.created_at) meta.appendChild(timestampLine(row.created_at));
        if (row.roster_path) meta.appendChild(buildRosterControl(row.roster_path));

        let editDrawer = null;
        if (canEdit) {
            editDrawer = buildEditDrawer('Edit details', 'delegation-edit', [
                textRow('delegations', 'Org', 'organisation', row.id, row.organisation || '', { required: true }),
                selectRow('delegations', 'Type', 'group_type', row.id, row.group_type || 'School', GROUP_TYPE_OPTIONS),
                textRow('delegations', 'Contact', 'contact_name', row.id, row.contact_name || '', { required: true }),
                textRow('delegations', 'Email', 'email', row.id, row.email || '', { required: true }),
                textRow('delegations', 'Phone', 'phone', row.id, row.phone || '')
            ]);
        }

        const memberFields = [
            ['All member names', 'member_names', row.member_names || '', !row.roster_path],
            ['All member emails', 'member_emails', row.member_emails || '', !row.roster_path],
            ['All member phone numbers', 'member_phones', row.member_phones || '', !row.roster_path],
            ['All member T.C. identity numbers', 'member_tckns', row.member_tckns || '', !row.roster_path],
            ['All member MUN experiences', 'member_experiences', row.member_experiences || '', !row.roster_path],
            ['Notes', 'notes', row.notes || '', true]
        ]
            .filter(([, , val, inForm]) => Boolean(val) || (canEdit && inForm))
            .map(([label, col, val]) => [label, col, val]);
        const detailsEl = buildDetailsDrawer('delegations', row.id, memberFields, 'Members', 'members');

        const actions = document.createElement('div');
        actions.className = 'card-actions';

        const bar = document.createElement('div');
        bar.className = 'action-bar';
        bar.append(
            selectRow('delegations', 'Status', 'status', row.id, row.status || 'pending', STATUS_OPTIONS),
            numberRow('delegations', 'Delegates', 'headcount', row.id, row.headcount)
        );
        if (canEdit) {
            if (row.deleted_at) {
                bar.appendChild(restoreButton(() => setDeletedAt('delegations', row.id, null)));
            } else {
                bar.appendChild(deleteButton(() => setDeletedAt('delegations', row.id, new Date().toISOString())));
            }
        }
        actions.appendChild(bar);

        card.append(head, meta);
        if (editDrawer) card.appendChild(editDrawer);
        if (detailsEl) card.appendChild(detailsEl);
        card.appendChild(actions);
        return card;
    }

    function buildEditDrawer(title, drawerKey, controlRows) {
        const detailsEl = document.createElement('details');
        detailsEl.className = 'card-details';
        detailsEl.dataset.drawer = drawerKey;

        const summary = document.createElement('summary');
        summary.className = 'card-details-toggle';
        summary.textContent = title;
        detailsEl.appendChild(summary);

        const body = document.createElement('div');
        body.className = 'card-details-body edit-drawer-grid';
        for (const r of controlRows) body.appendChild(r);
        detailsEl.appendChild(body);
        return detailsEl;
    }

    function buildDetailsDrawer(table, id, fields, titlePrefix, drawerKey) {
        if (!fields.length) return null;
        const detailsEl = document.createElement('details');
        detailsEl.className = 'card-details';
        detailsEl.dataset.drawer = drawerKey;

        const summary = document.createElement('summary');
        summary.className = 'card-details-toggle';
        const nonEmptyCount = fields.filter(([, , val]) => Boolean(val)).length;
        summary.textContent = titlePrefix + ' (' + nonEmptyCount + ')';
        detailsEl.appendChild(summary);

        const body = document.createElement('div');
        body.className = 'card-details-body';
        for (const [label, column, val] of fields) {
            const block = document.createElement('div');
            block.className = 'detail-block';
            const fieldId = 'adm-ctl-' + (++controlUid);
            const lbl = document.createElement(canEdit ? 'label' : 'span');
            lbl.className = 'detail-label';
            lbl.textContent = label;
            if (canEdit) lbl.htmlFor = fieldId;
            block.appendChild(lbl);

            if (canEdit) {
                const ta = document.createElement('textarea');
                ta.id = fieldId;
                ta.className = 'detail-textarea';
                ta.rows = 3;
                ta.value = val;
                ta.dataset.previous = val;
                ta.addEventListener('change', () => save(table, column, id, ta.value.trim(), ta));
                block.appendChild(ta);
            } else {
                const txt = document.createElement('p');
                txt.className = 'detail-text';
                txt.textContent = val;
                block.appendChild(txt);
            }
            body.appendChild(block);
        }
        detailsEl.appendChild(body);
        return detailsEl;
    }

    function statusPill(value) {
        const status = value || 'pending';
        const pill = document.createElement('span');
        pill.className = 'status-pill status-' + status;
        pill.textContent = statusLabel(status);
        return pill;
    }

    // Which kind of application this is. Rows written before migration 0009
    // have no type and are delegates, which is what the column defaults to.
    function typePill(value) {
        const type = value || 'delegate';
        const pill = document.createElement('span');
        pill.className = 'type-pill type-' + type;
        pill.textContent = TYPE_LABELS[type] || type;
        return pill;
    }

    function paidPill() {
        const pill = document.createElement('span');
        pill.className = 'paid-pill';
        pill.textContent = 'Paid';
        return pill;
    }

    function metaLine(text) {
        const line = document.createElement('div');
        line.className = 'card-meta-line';
        line.textContent = text;
        return line;
    }

    function deletedPill() {
        const pill = document.createElement('span');
        pill.className = 'status-pill status-rejected';
        pill.textContent = 'Deleted';
        return pill;
    }

    function restoreButton(onRestore) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'photo-view-btn';
        btn.textContent = 'Restore';
        btn.addEventListener('click', async () => {
            btn.disabled = true;
            btn.textContent = 'Restoring…';
            const ok = await onRestore();
            if (!ok) {
                btn.disabled = false;
                btn.textContent = 'Restore';
            }
        });
        return btn;
    }

    function timestampLine(iso) {
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return metaLine(String(iso));
        const line = metaLine(d.toLocaleString());
        line.title = String(Math.floor(d.getTime() / 1000));
        return line;
    }

    // ---- controls -------------------------------------------------------

    function editRow(label, control, initialValue) {
        const row = document.createElement('div');
        row.className = 'edit-row';

        const fieldId = control.id || ('adm-ctl-' + (++controlUid));
        control.id = fieldId;

        const labelEl = document.createElement('label');
        labelEl.htmlFor = fieldId;
        labelEl.textContent = label;

        control.dataset.previous = initialValue;
        control.disabled = !canEdit;

        row.append(labelEl, control);
        return row;
    }

    function checkboxRow(table, label, column, id, checked, onValue, offValue) {
        const row = document.createElement('label');
        row.className = 'check-row';

        const input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = checked;
        input.dataset.previous = checked ? onValue : offValue;
        input.dataset.onValue = onValue;
        input.disabled = !canEdit;

        input.addEventListener('change', () => {
            save(table, column, id, input.checked ? onValue : offValue, input);
        });

        const text = document.createElement('span');
        text.textContent = label;

        row.append(input, text);
        return row;
    }

    function selectRow(table, label, column, id, value, options) {
        const select = document.createElement('select');
        const opts = value && !options.some(([val]) => val === value)
            ? [...options, [value, value]]
            : options;
        for (const [val, text] of opts) {
            const option = document.createElement('option');
            option.value = val;
            option.textContent = text;
            if (val === value) option.selected = true;
            select.appendChild(option);
        }
        select.addEventListener('change', () => save(table, column, id, select.value, select));
        return editRow(label, select, value);
    }

    function textRow(table, label, column, id, value, { required = false } = {}) {
        const input = document.createElement('input');
        input.type = 'text';
        input.value = value;
        input.addEventListener('change', () => {
            const next = input.value.trim();
            if (required && !next) {
                input.value = input.dataset.previous;
                return;
            }
            save(table, column, id, next, input);
        });
        return editRow(label, input, value);
    }

    function dateRow(table, label, column, id, value) {
        const input = document.createElement('input');
        input.type = 'date';
        input.value = value;
        input.addEventListener('change', () => {
            save(table, column, id, input.value || null, input);
        });
        return editRow(label, input, value);
    }

    function deleteButton(onConfirm) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'delete-btn';
        btn.textContent = 'Delete';

        let timer = null;
        let armed = false;

        const reset = () => {
            armed = false;
            clearTimeout(timer);
            btn.classList.remove('is-confirming');
            btn.textContent = 'Delete';
        };

        btn.addEventListener('click', async () => {
            if (!armed) {
                armed = true;
                btn.classList.add('is-confirming');
                btn.textContent = 'Confirm delete?';
                timer = setTimeout(reset, 3500);
                return;
            }
            clearTimeout(timer);
            btn.disabled = true;
            btn.textContent = 'Deleting…';
            const ok = await onConfirm();
            if (!ok && btn.isConnected) {
                btn.disabled = false;
                reset();
            }
        });

        return btn;
    }

    function numberRow(table, label, column, id, value) {
        const input = document.createElement('input');
        input.type = 'number';
        input.min = '1';
        input.max = '500';
        input.step = '1';
        input.value = value == null ? '' : String(value);

        input.addEventListener('change', () => {
            const next = input.value.trim();
            const num = Number(next);
            if (!next || !Number.isInteger(num) || num < 1 || num > 500) {
                input.value = input.dataset.previous;
                return;
            }
            save(table, column, id, num, input);
        });

        return editRow(label, input, input.value);
    }

    function buildPhotoControl(path, downloadName, editableApp) {
        const wrap = document.createElement('div');
        const row = document.createElement('div');
        row.className = 'card-photo-row';

        if (path) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'photo-view-btn';
            btn.textContent = 'View photo';

            let previewImg = null;
            let downloadLink = null;
            let urlExpiresAt = 0;

            const resetPreview = () => {
                if (previewImg) { previewImg.remove(); previewImg = null; }
                if (downloadLink) { downloadLink.remove(); downloadLink = null; }
                urlExpiresAt = 0;
            };

            btn.addEventListener('click', async () => {
                if (previewImg && Date.now() < urlExpiresAt) {
                    previewImg.hidden = !previewImg.hidden;
                    btn.textContent = previewImg.hidden ? 'View photo' : 'Hide photo';
                    return;
                }

                resetPreview();
                btn.disabled = true;
                btn.textContent = 'Loading…';
                try {
                    const [{ data, error }, { data: viewData, error: viewErr }] = await Promise.all([
                        client.storage
                            .from('application-photos')
                            .createSignedUrl(path, 3600, { download: downloadName || 'photo.jpg' }),
                        client.storage
                            .from('application-photos')
                            .createSignedUrl(path, 3600)
                    ]);

                    if (viewErr || !viewData || !viewData.signedUrl) {
                        throw viewErr || new Error('No signed URL');
                    }

                    downloadLink = document.createElement('a');
                    downloadLink.className = 'photo-download-link';
                    downloadLink.href = (!error && data && data.signedUrl) ? data.signedUrl : viewData.signedUrl;
                    downloadLink.target = '_blank';
                    downloadLink.rel = 'noopener noreferrer';
                    downloadLink.textContent = 'Download';
                    row.appendChild(downloadLink);

                    previewImg = document.createElement('img');
                    previewImg.className = 'card-photo-preview';
                    previewImg.alt = downloadName || 'Applicant photo';
                    previewImg.onerror = () => {
                        resetPreview();
                        btn.textContent = 'Photo unavailable (retry)';
                    };
                    previewImg.src = viewData.signedUrl;
                    wrap.appendChild(previewImg);

                    urlExpiresAt = Date.now() + 50 * 60 * 1000;
                    btn.textContent = 'Hide photo';
                } catch (err) {
                    console.error('photo signed url failed', err);
                    btn.textContent = 'Photo unavailable (retry)';
                } finally {
                    btn.disabled = false;
                }
            });

            row.appendChild(btn);
        }

        if (editableApp) {
            const fileInput = document.createElement('input');
            fileInput.type = 'file';
            fileInput.accept = 'image/jpeg,image/png,image/webp';
            fileInput.hidden = true;

            const uploadBtn = document.createElement('button');
            uploadBtn.type = 'button';
            uploadBtn.className = 'photo-view-btn';
            uploadBtn.textContent = path ? 'Replace photo' : 'Upload photo';

            uploadBtn.addEventListener('click', () => fileInput.click());

            fileInput.addEventListener('change', async () => {
                const file = fileInput.files && fileInput.files[0];
                fileInput.value = '';
                if (!file) return;

                const allowedTypes = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
                const ext = allowedTypes[file.type];
                if (!ext) {
                    showSaveError('Please select a JPEG, PNG, or WebP image.');
                    return;
                }
                if (file.size > 15 * 1024 * 1024) {
                    showSaveError('Image must be 15 MB or smaller.');
                    return;
                }

                uploadBtn.disabled = true;
                const prevLabel = uploadBtn.textContent;
                uploadBtn.textContent = 'Uploading…';

                try {
                    const safeEmail = (editableApp.email || 'applicant').replace(/[^a-z0-9._-]/gi, '_');
                    const newPath = `${Date.now()}-${safeEmail}.${ext}`;

                    const { error: uploadErr } = await client.storage
                        .from('application-photos')
                        .upload(newPath, file, { contentType: file.type, upsert: false });
                    if (uploadErr) throw uploadErr;

                    const { data: updated, error: dbErr } = await client
                        .from('applications')
                        .update({ photo_path: newPath })
                        .eq('id', editableApp.id)
                        .select('id');
                    if (dbErr || !updated || updated.length === 0) {
                        console.warn('uploaded orphan photo because db update failed:', newPath);
                        throw dbErr || new Error('no rows updated');
                    }

                    editableApp.photo_path = newPath;
                    badgesLoaded = false;
                    paintedKey = null;
                    render();
                } catch (err) {
                    console.error('photo upload failed', err);
                    showSaveError('Could not upload photo. You may not have permission, or the connection dropped.');
                    uploadBtn.disabled = false;
                    uploadBtn.textContent = prevLabel;
                }
            });

            row.append(fileInput, uploadBtn);
        }

        wrap.appendChild(row);
        return wrap;
    }

    function buildRosterControl(path) {
        const wrap = document.createElement('div');
        wrap.className = 'card-photo-row';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'photo-view-btn';
        const cleanName = path.replace(/^\d+-/, '') || 'delegation-roster';
        btn.textContent = 'Download roster (' + cleanName + ')';
        btn.title = cleanName;

        btn.addEventListener('click', async () => {
            btn.disabled = true;
            try {
                const { data, error } = await client.storage
                    .from('delegation-rosters')
                    .createSignedUrl(path, 3600);
                if (error || !data || !data.signedUrl) throw error || new Error('no signed url');
                const resp = await fetch(data.signedUrl);
                if (!resp.ok) throw new Error('download failed: ' + resp.status);
                const blob = await resp.blob();
                const objUrl = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = objUrl;
                a.download = cleanName;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
            } catch (err) {
                console.error('roster download failed', err);
                showSaveError('Could not load roster file.');
            } finally {
                btn.disabled = false;
            }
        });

        wrap.appendChild(btn);
        return wrap;
    }

    function buildBadgeCard(item) {
        const card = document.createElement('article');
        card.className = 'card';

        const head = document.createElement('div');
        head.className = 'card-head';

        const metaInfo = resolveBadgeMeta(item);

        const name = document.createElement('div');
        name.className = 'card-name';
        name.textContent = metaInfo.name;

        if (metaInfo.deleted_at) {
            const delPills = document.createElement('div');
            delPills.className = 'card-pills';
            delPills.append(typePill(metaInfo.role), deletedPill());
            head.append(name, delPills);
        } else {
            head.append(name, typePill(metaInfo.role));
        }

        const meta = document.createElement('div');
        meta.className = 'card-meta';
        if (item.created_at) {
            meta.appendChild(timestampLine(item.created_at));
        }
        meta.appendChild(buildPhotoControl(item.path, item.name));

        card.append(head, meta);
        return card;
    }

    async function setDeletedAt(table, id, deletedAt) {
        try {
            const { data, error } = await client
                .from(table)
                .update({ deleted_at: deletedAt })
                .eq('id', id)
                .select('id, deleted_at');

            if (error || !data || data.length === 0) {
                throw error || new Error('no rows updated');
            }

            const row = rows[table].find((r) => r.id === id);
            if (row) row.deleted_at = data[0].deleted_at;
            render();
            return true;
        } catch (err) {
            console.error((deletedAt ? 'soft delete' : 'restore') + ' failed', err);
            showSaveError(deletedAt
                ? 'Could not delete. You may not have permission, or the connection dropped.'
                : 'Could not restore. You may not have permission, or the connection dropped.');
            return false;
        }
    }

    function statusLabel(status) {
        return { pending: 'Pending', accepted: 'Accepted', rejected: 'Rejected' }[status] || status;
    }

    // ---- writes ---------------------------------------------------------

    async function save(table, column, id, value, control) {
        const previous = control.dataset.previous;

        // Compared as strings: a number field arrives as a number while its
        // dataset copy is always a string, and 8 !== "8" would re-save an
        // unchanged value every time the field lost focus.
        if (String(value ?? '') === String(previous ?? '')) {
            if (control.type !== 'checkbox' && 'value' in control) {
                control.value = value ?? '';
            }
            return;
        }

        function revertControl() {
            if (control.type === 'checkbox') {
                control.checked = previous === control.dataset.onValue;
            } else {
                control.value = previous ?? '';
            }
        }

        control.disabled = true;
        let error = null;
        let updatedRows = null;

        try {
            const res = await client
                .from(table)
                .update({ [column]: value })
                .eq('id', id)
                .select('id');
            error = res.error;
            updatedRows = res.data;
        } catch (err) {
            error = err;
        } finally {
            control.disabled = !canEdit;
        }

        if (error || !updatedRows || updatedRows.length === 0) {
            // RLS rejects viewers with a policy error. Say so plainly rather
            // than surfacing the code, and put the control back.
            revertControl();
            console.error('save failed', error || 'no rows updated');
            showSaveError('Could not save. You may not have permission, or the connection dropped.');
            return;
        }

        control.dataset.previous = value ?? '';
        const row = rows[table].find((r) => r.id === id);
        if (row) row[column] = value;
        render();
    }

    // Typing in the search box matches against every row, and matching has to
    // be immediate for the count to feel live. The cards are the expensive
    // half, so they follow a short pause instead of every keystroke.

    function csvEscape(value) {
        if (value == null) return '';
        let str = String(value);
        // Prevent Excel/Sheets formula injection (including after leading whitespace/newlines)
        // while keeping genuine phone numbers like +90 555 000 00 00 readable.
        const isSafePhone = /^\+\d[\d ]{6,20}$/.test(str);
        if (/^[\s\u0000-\u001f]*[=+\-@]/.test(str) && !isSafePhone) {
            str = "'" + str;
        }
        return /[",\r\n]/.test(str) ? '"' + str.replace(/"/g, '""') + '"' : str;
    }

    function exportCurrentViewCsv() {
        const visible = match();
        if (!visible.length) return;

        const rowsToExport = view === 'badges'
            ? visible.map((item) => {
                const metaInfo = resolveBadgeMeta(item);
                return {
                    name: metaInfo.name,
                    role: metaInfo.role,
                    path: item.path,
                    created_at: item.created_at,
                    deleted_at: metaInfo.deleted_at
                };
            })
            : visible;

        const keySet = new Set();
        for (const row of rowsToExport) {
            for (const key of Object.keys(row)) keySet.add(key);
        }
        const headers = Array.from(keySet);
        const lines = [
            headers.map(csvEscape).join(','),
            ...rowsToExport.map((row) => headers.map((h) => csvEscape(row[h])).join(','))
        ];

        const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const stamp = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = `ykmun-${view}-${stamp}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
    }

    if (exportCsvBtn) {
        exportCsvBtn.addEventListener('click', exportCurrentViewCsv);
    }

    searchInput.addEventListener('input', () => {
        match();
        clearTimeout(searchTimer);
        searchTimer = setTimeout(render, 150);
    });
    statusFilter.addEventListener('change', render);
    if (badgeRoleFilter) badgeRoleFilter.addEventListener('change', render);
})();
