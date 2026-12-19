(() => {
    'use strict';

    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    const track = document.querySelector('.workflow-track');
    if (!track || !('IntersectionObserver' in window)) return;
    const steps = Array.from(track.querySelectorAll('.pipe-step'));
    const list = track.querySelector('.pipe-steps');
    const last = steps.length - 1;
    const clamp = n => Math.min(1, Math.max(0, n));

    // The grid itself never scales. Measure its natural positions, not the animated text.
    function scrollPosition() {
        const height = window.innerHeight;
        if (steps[0].offsetTop !== steps[last].offsetTop) {
            const bounds = list.getBoundingClientRect();
            const firstY = steps[0].offsetTop + steps[0].offsetHeight / 2;
            const lastY = steps[last].offsetTop + steps[last].offsetHeight / 2;
            return last * clamp((height * 0.52 - bounds.top - firstY) / (lastY - firstY));
        }
        const box = track.getBoundingClientRect();
        const panel = track.firstElementChild;
        const travel = box.height - panel.offsetHeight;
        const iconCenter = box.top + list.offsetTop + steps[0].firstElementChild.offsetHeight / 2;
        return last * clamp((height * 0.79 - iconCenter) / (height * 0.51 + travel));
    }

    function highlight(position) {
        const current = Math.round(position);
        steps.forEach((step, i) => {
            const distance = clamp(1 - Math.abs(position - i));
            const weight = distance * distance * (3 - 2 * distance);
            step.style.setProperty('--weight', weight.toFixed(3));
            step.style.setProperty('--flow', (100 * clamp(position - i)).toFixed(1) + '%');
            step.classList.toggle('is-current', i === current);
        });
    }

    let frame = 0;
    let position;
    let previousTime;
    let nearby = false;

    function draw(now) {
        const target = scrollPosition();
        // Smooth wheel deltas without altering the browser's scroll position or speed.
        const dt = Math.min(64, now - previousTime || 16);
        previousTime = now;
        if (position === undefined) position = target;
        // Limit the speed of the emphasis when a swipe crosses several steps.
        const delta = (target - position) * (1 - Math.exp(-dt / 75));
        position += Math.sign(delta) * Math.min(Math.abs(delta), dt / 125);
        const settled = Math.abs(position - target) < 0.002;
        if (settled) position = target;
        highlight(position);
        frame = settled ? 0 : requestAnimationFrame(draw);
    }

    function schedule() {
        if (nearby && !frame) {
            previousTime = performance.now();
            frame = requestAnimationFrame(draw);
        }
    }

    function pause() {
        cancelAnimationFrame(frame);
        frame = 0;
        position = undefined;
        nearby = false;
    }

    const visibility = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && motion.matches) {
            nearby = true;
            schedule();
        } else {
            pause();
        }
    }, { rootMargin: '120px 0px' });
    const resize = 'ResizeObserver' in window ? new ResizeObserver(schedule) : null;

    // Enter once per item. Leave publication rows and interactive controls stationary.
    function finishEntry(event) {
        if (event.animationName !== 'enter-section') return;
        event.target.classList.remove('scroll-enter');
        event.target.style.removeProperty('--delay');
    }

    document.addEventListener('animationend', finishEntry);
    document.addEventListener('animationcancel', finishEntry);
    const enter = new IntersectionObserver(entries => {
        let previousTop = -Infinity;
        let delay = 0;
        for (const entry of entries) {
            if (!entry.isIntersecting || !motion.matches) continue;
            enter.unobserve(entry.target);
            const top = entry.boundingClientRect.top;
            if (top < innerHeight * 0.35 || entry.target.matches(':focus-within')) continue;
            delay = Math.abs(top - previousTop) < 24 ? Math.min(delay + 85, 170) : 0;
            previousTop = top;
            entry.target.style.setProperty('--delay', delay + 'ms');
            entry.target.classList.add('scroll-enter');
        }
    });
    // Large images and grouped items grow with scroll in both directions.
    // Older browsers use the same one-time entrance as the headings.
    const canScrub = CSS.supports('animation-timeline: view()') &&
        CSS.supports('animation-range: cover 0% cover 18%');
    const groups = document.querySelectorAll([
        '.about-intro > p', '.research-focus-copy', '.research-focus-figure',
        '.card-grid > .card', '.timeline-content', '.activity-photo-card',
        '.skill-group', '.media-card'
    ].join(','));
    const items = Array.from(document.querySelectorAll([
        '.section-header', '.pipe-label', '.pipe-desc', '.two-col > div',
        '.grant-line', '.compact-grid > div', '.contact-refs > div'
    ].join(',')));
    if (canScrub) groups.forEach(el => el.classList.add('scroll-grow'));
    else items.push(...groups);

    function configure() {
        track.classList.toggle('is-animated', motion.matches);
        if (motion.matches) {
            visibility.observe(track);
            if (resize) resize.observe(track);
            window.addEventListener('scroll', schedule, { passive: true });
            window.addEventListener('resize', schedule);
            items.forEach(el => enter.observe(el));
        } else {
            pause();
            visibility.disconnect();
            if (resize) resize.disconnect();
            enter.disconnect();
            window.removeEventListener('scroll', schedule);
            window.removeEventListener('resize', schedule);
            items.forEach(el => {
                el.classList.remove('scroll-enter');
                el.style.removeProperty('--delay');
            });
            steps.forEach(step => {
                step.classList.remove('is-current');
                step.style.removeProperty('--weight');
                step.style.removeProperty('--flow');
            });
        }
    }

    configure();
    if (motion.addEventListener) motion.addEventListener('change', configure);
    else motion.addListener(configure);
})();
