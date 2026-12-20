(() => {
    'use strict';

    const root = document.getElementById('expertise');
    if (!root) return;

    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    const pending = new Set(root.querySelectorAll('details:not([open])'));
    const running = new Map();
    let lastY = scrollY;
    let timer = 0;
    let navigating = false;
    let resumeAfterSlide = false;

    function cancelCheck() {
        resumeAfterSlide = false;
        clearTimeout(timer);
        timer = 0;
    }

    // Keep the native disclosure in charge of keyboard, mouse and touch interaction.
    root.addEventListener('click', event => {
        const item = event.target.closest('summary')?.parentElement;
        if (!item) return;
        pending.delete(item);
        running.get(item)?.cancel();
    });

    function unfold(item, startHeight) {
        pending.delete(item);
        item.open = true;
        if (!item.animate) return;
        const endHeight = item.getBoundingClientRect().height;
        const slide = item.animate([
            { height: startHeight + 'px', overflow: 'hidden' },
            { height: endHeight + 'px', overflow: 'hidden' }
        ], { duration: 480, easing: 'cubic-bezier(.22, .7, .25, 1)' });
        running.set(item, slide);
        slide.onfinish = slide.oncancel = () => {
            running.delete(item);
            if (!running.size && resumeAfterSlide) {
                resumeAfterSlide = false;
                revealRow();
            }
        };
    }

    function revealRow() {
        timer = 0;
        if (!motion.matches || navigating) return;
        if (running.size) {
            resumeAfterSlide = true;
            return;
        }
        const visible = [];
        for (const item of pending) {
            if (item.open) continue;
            const { top, height } = item.getBoundingClientRect();
            if (top >= 56 && top + height / 2 < innerHeight) visible.push({ item, top, height });
        }
        // Pair adjacent columns, but let the next row move down before measuring again.
        visible.sort((a, b) => a.top - b.top);
        const first = visible[0];
        if (!first || first.top + first.height / 2 > innerHeight * 0.64) return;
        for (const entry of visible) {
            if (entry.top - first.top < 56) unfold(entry.item, entry.height);
        }
    }

    function pauseForJump() {
        cancelCheck();
        navigating = true;
        timer = setTimeout(() => { navigating = false; timer = 0; }, 150);
    }

    function onScroll() {
        const down = scrollY > lastY;
        lastY = scrollY;
        if (navigating) {
            pauseForJump();
        } else if (!down) {
            cancelCheck();
        } else if (pending.size && motion.matches && !timer) {
            // Sample after movement so a fast pass over the section doesn't open offscreen rows.
            timer = setTimeout(revealRow, 85);
        }
    }

    // Do not change the destination of a smooth jump to publications or another section.
    document.addEventListener('click', event => {
        if (event.target.closest('a[href^="#"]')) pauseForJump();
    });
    if (location.hash) pauseForJump();
    window.addEventListener('hashchange', pauseForJump);
    window.addEventListener('scroll', onScroll, { passive: true });
    motion.addEventListener('change', () => {
        cancelCheck();
        navigating = false;
        for (const slide of running.values()) slide.cancel();
    });
})();
