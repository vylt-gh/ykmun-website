(() => {
    'use strict';

    // The MUN opens on this date in Istanbul time (UTC+3). Change this one
    // line to move the countdown; everything else derives from it.
    const TARGET_ISO = '2027-01-15T09:00:00+03:00';
    const TARGET_MS = Date.parse(TARGET_ISO);
    const TR_OFFSET_MS = 3 * 3600000;
    const DAY_MS = 86400000;

    const slots = Array.from(document.querySelectorAll('.window'));
    const live = document.getElementById('countdown-text');
    if (!slots.length && !live) return;

    let lastText = '';
    let lastLang = '';
    let timerId = null;

    function trMidnight(ms) {
        const shifted = ms + TR_OFFSET_MS;
        return Math.floor(shifted / DAY_MS) * DAY_MS;
    }

    function daysLeft(nowMs) {
        if (nowMs >= TARGET_MS) return 0;
        // Calendar days between today (Istanbul time) and opening day (Istanbul time).
        const diff = Math.round((trMidnight(TARGET_MS) - trMidnight(nowMs)) / DAY_MS);
        return Math.max(1, diff);
    }

    function render(now) {
        const nowMs = now.getTime();
        const days = daysLeft(nowMs);
        const isTr = (document.documentElement.lang || '').startsWith('tr');

        if (nowMs >= TARGET_MS) {
            slots.forEach((slot) => {
                slot.textContent = '0';
            });
            if (lastText !== 'done' || lastLang !== isTr) {
                lastText = 'done';
                lastLang = isTr;
                if (live) live.textContent = isTr ? 'YKMUN başladı.' : 'YKMUN has begun.';
            }
            return false;
        }

        const displayDays = Math.min(999, days);
        const text = String(displayDays);
        if (text === lastText && lastLang === isTr) return true;
        lastText = text;
        lastLang = isTr;

        const padded = text.padStart(3, '0');
        slots.forEach((slot, i) => {
            slot.textContent = padded[i];
        });

        if (live) {
            live.textContent = isTr
                ? (days + ' gün kaldı.')
                : (days + (days === 1 ? ' day left.' : ' days left.'));
        }
        return true;
    }

    function tick() {
        clearTimeout(timerId);
        if (render(new Date())) {
            // Re-check on the next minute: the figure only changes at midnight, but
            // this keeps the page correct after a sleep or a clock change.
            timerId = setTimeout(tick, 60000 - (Date.now() % 60000));
        }
    }

    window.addEventListener('ykmun:lang', () => {
        lastText = '';
        lastLang = '';
        render(new Date());
    });

    tick();
})();