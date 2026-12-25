/* Builds the site menu, top-right language toggle, and navigation drawer.
 *
 * The pages share no component system, so injecting the markup here is what
 * keeps the menu and language controls identical everywhere without copying
 * them into each file. */

(() => {
    'use strict';

    const I18N = {
        en: {
            nav: [
                { href: '/', label: 'Home' },
                { href: 'apply', label: 'Apply' },
                { href: '/#committees', label: 'Committees' },
                { href: '/#team', label: 'Team' },
                { href: '/#faq', label: 'FAQ' },
                { href: 'kvkk', label: 'Privacy' }
            ],
            langAria: 'Switch language to Turkish',
            menuAria: 'Menu'
        },
        tr: {
            nav: [
                { href: '/', label: 'Ana Sayfa' },
                { href: 'apply', label: 'Başvuru' },
                { href: '/#committees', label: 'Komiteler' },
                { href: '/#team', label: 'Ekip' },
                { href: '/#faq', label: 'SSS' },
                { href: 'kvkk', label: 'Gizlilik' }
            ],
            langAria: 'Dili İngilizceye çevir',
            menuAria: 'Menü'
        }
    };

    function getInitialLanguage() {
        try {
            const stored = localStorage.getItem('ykmun_lang');
            if (stored === 'en' || stored === 'tr') return stored;
        } catch (_) {}
        const htmlLang = (document.documentElement.lang || '').toLowerCase();
        if (htmlLang.startsWith('tr')) return 'tr';
        if (htmlLang.startsWith('en')) return 'en';
        const navLang = (navigator.language || '').toLowerCase();
        if (navLang.startsWith('tr')) return 'tr';
        return 'en';
    }

    let currentLang = getInitialLanguage();

    const actions = document.createElement('div');
    actions.className = 'nav-actions';

    const topNav = document.createElement('nav');
    topNav.className = 'nav-bar';
    topNav.setAttribute('aria-label', 'Main');

    const topNavAnchors = [];
    for (let i = 0; i < I18N.en.nav.length; i++) {
        const item = I18N[currentLang].nav[i];
        const anchor = document.createElement('a');
        anchor.href = item.href;
        anchor.textContent = item.label;
        topNav.appendChild(anchor);
        topNavAnchors.push(anchor);
    }

    const langToggle = document.createElement('button');
    langToggle.type = 'button';
    langToggle.className = 'lang-toggle';
    langToggle.setAttribute('aria-label', I18N[currentLang].langAria);

    const enOpt = document.createElement('span');
    enOpt.className = 'lang-opt' + (currentLang === 'en' ? ' is-active' : '');
    enOpt.dataset.lang = 'en';
    enOpt.textContent = 'EN';

    const sep = document.createElement('span');
    sep.className = 'lang-sep';
    sep.setAttribute('aria-hidden', 'true');
    sep.textContent = '/';

    const trOpt = document.createElement('span');
    trOpt.className = 'lang-opt' + (currentLang === 'tr' ? ' is-active' : '');
    trOpt.dataset.lang = 'tr';
    trOpt.textContent = 'TR';

    langToggle.append(enOpt, sep, trOpt);

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'nav-toggle';
    toggle.setAttribute('aria-label', I18N[currentLang].menuAria);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', 'nav-drawer');

    for (let i = 0; i < 3; i++) {
        toggle.appendChild(document.createElement('span'));
    }

    actions.append(topNav, langToggle, toggle);

    const drawer = document.createElement('div');
    drawer.className = 'nav-drawer';
    drawer.id = 'nav-drawer';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-label', I18N[currentLang].menuAria);
    drawer.hidden = true;

    const nav = document.createElement('nav');
    nav.setAttribute('aria-label', 'Main');

    const navAnchors = [];
    for (let i = 0; i < I18N.en.nav.length; i++) {
        const item = I18N[currentLang].nav[i];
        const anchor = document.createElement('a');
        anchor.href = item.href;
        anchor.textContent = item.label;
        nav.appendChild(anchor);
        navAnchors.push(anchor);
    }

    const drawerLang = document.createElement('div');
    drawerLang.className = 'nav-drawer-lang';
    drawerLang.setAttribute('aria-label', 'Language');

    const drawerEn = document.createElement('button');
    drawerEn.type = 'button';
    drawerEn.className = 'drawer-lang-btn' + (currentLang === 'en' ? ' is-active' : '');
    drawerEn.dataset.lang = 'en';
    drawerEn.setAttribute('aria-pressed', String(currentLang === 'en'));
    drawerEn.textContent = 'English';

    const drawerSep = document.createElement('span');
    drawerSep.className = 'drawer-lang-sep';
    drawerSep.setAttribute('aria-hidden', 'true');
    drawerSep.textContent = '·';

    const drawerTr = document.createElement('button');
    drawerTr.type = 'button';
    drawerTr.className = 'drawer-lang-btn' + (currentLang === 'tr' ? ' is-active' : '');
    drawerTr.dataset.lang = 'tr';
    drawerTr.setAttribute('aria-pressed', String(currentLang === 'tr'));
    drawerTr.textContent = 'Türkçe';

    drawerLang.append(drawerEn, drawerSep, drawerTr);
    drawer.append(nav, drawerLang);

    document.body.append(actions, drawer);

    let lastFocused = null;

    function isVisible(el) {
        return Boolean(el && el.isConnected && el.getClientRects().length > 0);
    }

    function setOpen(open) {
        if (open && drawer.hidden) {
            lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }
        drawer.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        document.body.classList.toggle('nav-open', open);
        if (open) {
            if (navAnchors[0]) navAnchors[0].focus();
        } else if (isVisible(lastFocused)) {
            lastFocused.focus();
            lastFocused = null;
        } else if (lastFocused) {
            lastFocused = null;
            if (isVisible(topNavAnchors[0])) {
                topNavAnchors[0].focus();
            }
        }
    }

    toggle.addEventListener('click', () => setOpen(drawer.hidden));

    // A click on any link inside the drawer closes the drawer.
    nav.addEventListener('click', (event) => {
        if (event.target.closest('a')) setOpen(false);
    });

    // A click on the backdrop, rather than on a link, closes the drawer.
    drawer.addEventListener('click', (event) => {
        if (event.target === drawer) setOpen(false);
    });

    document.addEventListener('keydown', (event) => {
        if (drawer.hidden) return;
        if (event.key === 'Escape') {
            setOpen(false);
            return;
        }
        if (event.key === 'Tab') {
            const focusables = [toggle, ...navAnchors, drawerEn, drawerTr].filter(isVisible);
            if (!focusables.length) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (!focusables.includes(document.activeElement)) {
                event.preventDefault();
                (event.shiftKey ? last : first).focus();
            } else if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
    });

    if (typeof window !== 'undefined' && window.matchMedia) {
        const desktopMq = window.matchMedia('(min-width: 768px)');
        const closeOnDesktop = (mq) => {
            if (mq.matches && !drawer.hidden) setOpen(false);
        };
        if (desktopMq.addEventListener) {
            desktopMq.addEventListener('change', closeOnDesktop);
        } else if (desktopMq.addListener) {
            desktopMq.addListener(closeOnDesktop);
        }
    }

    function applyTranslations(lang, { userInitiated = false } = {}) {
        const isTr = lang === 'tr';

        // Update elements with explicit data-tr and data-en attributes
        document.querySelectorAll('[data-tr][data-en]').forEach((el) => {
            const val = el.getAttribute('data-' + lang);
            if (val) {
                if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
                    if (el.placeholder) el.placeholder = val;
                } else {
                    const req = el.querySelector('.req');
                    const icon = el.querySelector('i');
                    if (req) {
                        el.textContent = val + ' ';
                        el.appendChild(req);
                    } else if (icon && el.childElementCount === 1) {
                        icon.textContent = val;
                    } else {
                        el.textContent = val;
                    }
                }
            }
        });

        document.querySelectorAll('[data-tr-aria][data-en-aria]').forEach((el) => {
            const val = el.getAttribute('data-' + lang + '-aria');
            if (val) el.setAttribute('aria-label', val);
        });

        // 1. Home page
        const homeCta = document.querySelector('.stage-foot .cta');
        if (homeCta) {
            homeCta.textContent = isTr ? 'Başvur' : 'Apply';
        }
        const stageDate = document.querySelector('.meta-card .meta-card-text');
        if (stageDate) {
            stageDate.textContent = isTr ? '15–17 Ocak 2027' : '15–17 January 2027';
        }
        const counterImg = document.querySelector('.counter-plate');
        if (counterImg) {
            counterImg.alt = isTr ? "YKMUN'a kalan gün sayacı" : 'Countdown to YKMUN';
        }

        // 2. Team section
        const teamH1 = document.querySelector('#team .head h1');
        if (teamH1) {
            teamH1.textContent = isTr ? 'Ekibimiz' : 'Our Team';
        }
        const teamNote = document.querySelector('#team .head .note');
        if (teamNote) {
            teamNote.textContent = isTr ? "YKMUN'un arkasındaki ekip." : 'The people behind YKMUN.';
        }
        if (typeof updateTeamToggleState === 'function') {
            updateTeamToggleState(lang);
        }

        // 3. Document titles
        if (typeof document !== 'undefined' && document.title) {
            if (/home/i.test(document.title) || document.title === 'YKMUN - Ana Sayfa') {
                document.title = isTr ? 'YKMUN - Ana Sayfa' : 'YKMUN - Home';
            } else if (/team/i.test(document.title) || document.title === 'YKMUN - Ekip') {
                document.title = isTr ? 'YKMUN - Ekip' : 'YKMUN - Team';
            } else if (/badge photo/i.test(document.title) || document.title === 'YKMUN - Yaka Kartı Fotoğrafı') {
                document.title = isTr ? 'YKMUN - Yaka Kartı Fotoğrafı' : 'YKMUN - Badge Photo';
            } else if (/appl/i.test(document.title) || document.title === 'YKMUN - Başvuru') {
                document.title = isTr ? 'YKMUN - Başvuru' : 'YKMUN - Apply';
            }
        }

        // 4. KVKK page smooth scroll when toggled
        const loc = typeof window !== 'undefined' && window.location ? window.location.pathname : '';
        if (userInitiated && (loc.includes('kvkk') || document.querySelector('.form.legal'))) {
            if (typeof window !== 'undefined' && window.scrollTo) {
                const behavior = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
                    ? 'auto'
                    : 'smooth';
                if (isTr) {
                    window.scrollTo({ top: 0, behavior });
                } else {
                    const enSection = document.querySelector('.lang-title') || document.querySelector('[lang="en"]');
                    if (enSection && enSection.scrollIntoView) enSection.scrollIntoView({ behavior });
                }
            }
        }
    }

    function setLanguage(lang, options = {}) {
        if (lang !== 'en' && lang !== 'tr') return;
        currentLang = lang;
        document.documentElement.lang = lang;
        try {
            localStorage.setItem('ykmun_lang', lang);
        } catch (_) {}

        enOpt.classList.toggle('is-active', lang === 'en');
        trOpt.classList.toggle('is-active', lang === 'tr');
        langToggle.setAttribute('aria-label', I18N[lang].langAria);
        toggle.setAttribute('aria-label', I18N[lang].menuAria);
        drawer.setAttribute('aria-label', I18N[lang].menuAria);

        drawerEn.classList.toggle('is-active', lang === 'en');
        drawerEn.setAttribute('aria-pressed', String(lang === 'en'));
        drawerTr.classList.toggle('is-active', lang === 'tr');
        drawerTr.setAttribute('aria-pressed', String(lang === 'tr'));

        for (let i = 0; i < navAnchors.length; i++) {
            const label = I18N[lang].nav[i].label;
            navAnchors[i].textContent = label;
            topNavAnchors[i].textContent = label;
        }

        applyTranslations(lang, options);

        window.dispatchEvent(new CustomEvent('ykmun:lang', { detail: { lang } }));
    }

    langToggle.addEventListener('click', (event) => {
        const opt = event.target.closest('.lang-opt');
        if (opt && opt.dataset.lang) {
            setLanguage(opt.dataset.lang, { userInitiated: true });
        } else {
            setLanguage(currentLang === 'en' ? 'tr' : 'en', { userInitiated: true });
        }
    });

    drawerLang.addEventListener('click', (event) => {
        const btn = event.target.closest('.drawer-lang-btn');
        if (btn && btn.dataset.lang) {
            setLanguage(btn.dataset.lang, { userInitiated: true });
        }
    });

    function setupTeamCollapsible() {
        const depts = Array.from(document.querySelectorAll('details.dept'));
        if (!depts.length) return null;

        const prefersReduced = typeof window !== 'undefined' &&
            window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        // Group each .team-toggle-all button with the details.dept inside its
        // closest .page section so #team and #faq toggle independently.
        const groups = Array.from(document.querySelectorAll('.team-toggle-all')).map((btn) => {
            const scope = btn.closest('.page') || document;
            return {
                btn,
                items: Array.from(scope.querySelectorAll('details.dept'))
            };
        });

        function isExpanded(dept) {
            return dept.open && !dept.classList.contains('is-closing');
        }

        function updateToggleAll(lang = currentLang) {
            const isTr = lang === 'tr';
            groups.forEach(({ btn, items }) => {
                const allOpen = items.length > 0 && items.every(isExpanded);
                btn.setAttribute('aria-expanded', allOpen ? 'true' : 'false');
                btn.dataset.en = allOpen ? 'Collapse all' : 'Expand all';
                btn.dataset.tr = allOpen ? 'Tümünü kapat' : 'Tümünü aç';
                btn.textContent = isTr ? btn.dataset.tr : btn.dataset.en;
            });
        }

        function setDeptOpen(dept, shouldOpen) {
            const summary = dept.querySelector('.dept-summary');
            if (!summary || prefersReduced || typeof dept.animate !== 'function') {
                dept.classList.remove('is-closing');
                dept.open = shouldOpen;
                updateToggleAll();
                return;
            }

            const startHeight = dept.offsetHeight;

            if (dept._anim) {
                dept._anim.cancel();
                dept._anim = null;
            }

            if (shouldOpen) {
                dept.classList.remove('is-closing');
                dept.style.overflow = 'hidden';
                dept.open = true;
                const endHeight = dept.offsetHeight;
                updateToggleAll();

                const anim = dept.animate(
                    { height: [startHeight + 'px', endHeight + 'px'] },
                    { duration: 280, easing: 'cubic-bezier(0.25, 0.8, 0.25, 1)' }
                );
                dept._anim = anim;
                const finishOpen = () => {
                    if (dept._anim !== anim) return;
                    dept._anim = null;
                    dept.style.height = '';
                    dept.style.overflow = '';
                };
                anim.onfinish = finishOpen;
                anim.oncancel = finishOpen;
            } else {
                if (!dept.open) return;
                dept.classList.add('is-closing');
                dept.style.overflow = 'hidden';
                const cs = window.getComputedStyle(dept);
                const borderY = (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
                const endHeight = summary.offsetHeight + borderY;
                updateToggleAll();

                const anim = dept.animate(
                    { height: [startHeight + 'px', endHeight + 'px'] },
                    { duration: 240, easing: 'cubic-bezier(0.25, 0.8, 0.25, 1)' }
                );
                dept._anim = anim;
                anim.onfinish = () => {
                    if (dept._anim !== anim) return;
                    dept._anim = null;
                    dept.open = false;
                    dept.classList.remove('is-closing');
                    dept.style.height = '';
                    dept.style.overflow = '';
                    updateToggleAll();
                };
                anim.oncancel = () => {
                    if (dept._anim !== anim) return;
                    dept._anim = null;
                    dept.classList.remove('is-closing');
                    dept.style.height = '';
                    dept.style.overflow = '';
                };
            }
        }

        depts.forEach((dept) => {
            const summary = dept.querySelector('.dept-summary');
            if (summary) {
                summary.addEventListener('click', (event) => {
                    event.preventDefault();
                    setDeptOpen(dept, !isExpanded(dept));
                });
            }
            dept.addEventListener('toggle', () => {
                updateToggleAll();
            });
        });

        groups.forEach(({ btn, items }) => {
            btn.addEventListener('click', () => {
                const nextState = !items.every(isExpanded);
                items.forEach((dept) => {
                    if (isExpanded(dept) !== nextState) {
                        setDeptOpen(dept, nextState);
                    }
                });
            });
        });

        function openFromHash() {
            if (typeof window === 'undefined' || !window.location.hash) return;
            try {
                const target = document.querySelector(window.location.hash);
                if (target && target.matches('details.dept')) {
                    if (target._anim) {
                        target._anim.cancel();
                        target._anim = null;
                        target.style.height = '';
                        target.style.overflow = '';
                    }
                    target.open = true;
                    target.classList.remove('is-closing');
                    updateToggleAll();
                    target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'nearest' });
                }
            } catch (_) {}
        }

        openFromHash();
        if (typeof window !== 'undefined') {
            window.addEventListener('hashchange', openFromHash);
        }

        return updateToggleAll;
    }

    const updateTeamToggleState = setupTeamCollapsible();

    function setupCommitteeCards() {
        const cards = Array.from(document.querySelectorAll('.committee-card'));
        if (!cards.length) return;

        cards.forEach((card) => {
            const desc = card.querySelector('.committee-desc');
            const board = card.querySelector('.committee-board');
            if (!desc || !board) return;

            card.setAttribute('role', 'button');
            card.setAttribute('tabindex', '0');
            card.setAttribute('aria-pressed', 'false');

            const setBoardView = (showBoard) => {
                card.classList.toggle('is-board', showBoard);
                card.setAttribute('aria-pressed', String(showBoard));
                desc.setAttribute('aria-hidden', String(showBoard));
                board.setAttribute('aria-hidden', String(!showBoard));
            };

            card.addEventListener('click', (event) => {
                if (event.target.closest('a')) return;
                setBoardView(!card.classList.contains('is-board'));
            });

            card.addEventListener('keydown', (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setBoardView(!card.classList.contains('is-board'));
                }
            });
        });
    }

    setupCommitteeCards();

    window.YKMUN_LANG = {
        get: () => currentLang,
        set: (lang) => setLanguage(lang, { userInitiated: true })
    };

    setLanguage(currentLang);
})();
