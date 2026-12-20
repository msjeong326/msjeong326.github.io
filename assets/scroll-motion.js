(() => {
    'use strict';

    const track = document.getElementById('workflow');
    if (!track) return;
    const panel = track.querySelector('.about-pipeline');
    const list = track.querySelector('.pipe-steps');
    const steps = [...list.children];
    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    const examples = document.createElement('div');
    examples.className = 'pipe-examples';
    const last = steps.length - 1;

    // Without JavaScript the examples stay directly below their headings.
    const buttons = steps.map((step, index) => {
        const overview = step.querySelector('.pipe-overview');
        const example = step.querySelector('.pipe-example');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = overview.className;
        button.append(...overview.childNodes);
        button.id = 'workflow-step-' + (index + 1);
        example.id = 'workflow-example-' + (index + 1);
        example.setAttribute('role', 'group');
        example.setAttribute('aria-labelledby', button.id);
        button.setAttribute('aria-controls', example.id);
        button.addEventListener('click', () => select(index));
        button.addEventListener('keydown', event => {
            const target = {
                ArrowLeft: Math.max(0, index - 1), ArrowRight: Math.min(last, index + 1),
                ArrowUp: Math.max(0, index - 1), ArrowDown: Math.min(last, index + 1),
                Home: 0, End: last
            }[event.key];
            if (target === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
            event.preventDefault();
            buttons[target].focus({ preventScroll: true });
            select(target);
        });
        overview.replaceWith(button);
        examples.append(example);
        return button;
    });
    panel.append(examples);
    track.classList.add('is-interactive');

    let current = -1;
    let selectedAt = null;
    let frame = 0;
    const clamp = x => Math.min(1, Math.max(0, x));
    function show(index) {
        if (current === index) return;
        current = index;
        buttons.forEach((button, i) => {
            const active = i === index;
            steps[i].classList.toggle('is-current', active);
            button.setAttribute('aria-pressed', String(active));
            const example = examples.children[i];
            example.setAttribute('aria-hidden', String(!active));
            if (active) button.setAttribute('aria-describedby', example.id);
            else button.removeAttribute('aria-describedby');
        });
    }

    function select(index) {
        show(index);
        list.style.setProperty('--progress', 100 * (index + 1) / steps.length + '%');
        // Bring the example into view when a small screen only shows the controls.
        const end = examples.getBoundingClientRect().bottom;
        const delta = end - innerHeight + 14;
        if (delta > 1) window.scrollBy({ top: delta, behavior: 'instant' });
        selectedAt = scrollY;
    }

    function draw() {
        frame = 0;
        if (selectedAt !== null && Math.abs(scrollY - selectedAt) < 54) return;
        selectedAt = null;
        const rect = track.getBoundingClientRect();
        const height = window.innerHeight;
        if (rect.top > height + 80 || rect.bottom < -80) return;
        const travel = track.classList.contains('can-stick') ? rect.height - panel.offsetHeight : 0;
        const middle = (height + 56 - panel.offsetHeight) / 2;
        // Use the track's natural position even when the panel is sticky.
        const span = travel ? Math.min(height * 0.2, Math.max(24, middle - 70)) : Math.max(height * 0.23, panel.offsetHeight * 0.34);
        const progress = clamp((middle + span - rect.top) / (2 * span + travel));
        show(Math.round(last * progress));
        list.style.setProperty('--progress', (100 * (1 + progress * last) / steps.length).toFixed(1) + '%');
    }

    function schedule() {
        if (motion.matches && !frame) frame = requestAnimationFrame(draw);
    }

    function layout() {
        const rest = (innerHeight + 56 - panel.offsetHeight) / 2;
        track.classList.toggle('can-stick', motion.matches && rest >= 78);
        track.style.setProperty('--rest', Math.round(rest) + 'px');
        schedule();
    }

    function configure() {
        track.classList.toggle('is-animated', motion.matches);
        cancelAnimationFrame(frame);
        frame = 0;
        selectedAt = null;
        window.removeEventListener('scroll', schedule);
        if (motion.matches) window.addEventListener('scroll', schedule, { passive: true });
        else list.style.setProperty('--progress', 100 * (current + 1) / steps.length + '%');
        layout();
    }

    show(0);
    configure();
    if ('ResizeObserver' in window) new ResizeObserver(layout).observe(panel);
    window.addEventListener('resize', layout);
    if (motion.addEventListener) motion.addEventListener('change', configure);
    else motion.addListener(configure);
})();
