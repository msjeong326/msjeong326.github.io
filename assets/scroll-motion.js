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

    let frame = 0;
    let nearby = false;

    // Follow the current scroll position immediately, including after a fast swipe.
    function draw() {
        frame = 0;
        const position = scrollPosition();
        const current = Math.round(position);
        steps.forEach((step, i) => {
            step.classList.toggle('is-current', i === current);
            if (i < last) {
                step.style.setProperty('--flow', (100 * clamp(position - i)).toFixed(1) + '%');
            }
        });
    }

    function schedule() {
        if (nearby && !frame) frame = requestAnimationFrame(draw);
    }

    function pause() {
        cancelAnimationFrame(frame);
        frame = 0;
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

    function configure() {
        track.classList.toggle('is-animated', motion.matches);
        if (motion.matches) {
            visibility.observe(track);
            if (resize) resize.observe(track);
            window.addEventListener('scroll', schedule, { passive: true });
            window.addEventListener('resize', schedule);
        } else {
            pause();
            visibility.disconnect();
            if (resize) resize.disconnect();
            window.removeEventListener('scroll', schedule);
            window.removeEventListener('resize', schedule);
            steps.forEach(step => {
                step.classList.remove('is-current');
                step.style.removeProperty('--flow');
            });
        }
    }

    configure();
    if (motion.addEventListener) motion.addEventListener('change', configure);
    else motion.addListener(configure);
})();
