(() => {
    'use strict';

    // The MUN opens on this date, at 09:00 local time. Change this one line to
    // move the countdown; everything else derives from it.
    const TARGET = new Date(2027, 0, 15, 9, 0, 0);
    const DAY_MS = 86400000;

    const slots = Array.from(document.querySelectorAll('.window'));
    const live = document.getElementById('countdown-text');
    if (!slots.length && !live) return;

    let lastText = '';
    let lastLang = '';
    let timerId = null;

    function midnight(date) {
        return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    }

    function daysLeft(now) {
        // Calendar days between today and the opening day, so the figure steps
        // over at local midnight rather than drifting by 24h blocks (DST).
        return Math.round((midnight(TARGET) - midnight(now)) / DAY_MS);
    }

    function render(now) {
        const days = daysLeft(now);
        const isTr = (document.documentElement.lang || '').startsWith('tr');

        if (days <= 0) {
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

        const text = String(days);
        if (text === lastText && lastLang === isTr) return true;
        lastText = text;
        lastLang = isTr;

        // The plate has three painted cards, so the day count is zero-padded to
        // three digits. A count above 999 would overflow the windows and needs
        // revisiting then, not now.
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