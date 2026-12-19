(() => {
    'use strict';

    const viewer = document.getElementById('imageViewer');
    if (!viewer || typeof viewer.showModal !== 'function') return;

    const image = viewer.querySelector('img');
    const error = viewer.querySelector('.image-viewer-error');
    const caption = viewer.querySelector('figcaption');
    const close = viewer.querySelector('.image-viewer-close');
    const stage = viewer.querySelector('.image-viewer-stage');
    const nav = viewer.querySelector('.viewer-nav');
    const count = viewer.querySelector('.viewer-count');
    const original = viewer.querySelector('.viewer-original');
    const preview = document.getElementById('pubPreview');
    const previewImg = preview.querySelector('img');
    const canPreview = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 769px)');
    const photos = '.activity-photo-card > a';
    const figures = '.research-focus-figure > a';
    const publications = '.pub-figure-link[data-image-viewer]';
    let opener, group, position, offset, touch;

    // Preview only on an intentional hover of the local figure action.
    function dismissPreview() {
        preview.classList.remove('visible');
    }
    document.querySelectorAll(publications).forEach(link => {
        link.addEventListener('pointerenter', event => {
            if (event.pointerType !== 'mouse' || !canPreview.matches || viewer.open) return;
            previewImg.src = link.href;
            preview.querySelector('.pub-preview-cap').textContent = link.closest('.pub-item').dataset.figCap;
            preview.style.right = event.clientX > innerWidth / 2 ? 'auto' : '1.5rem';
            preview.style.left = event.clientX > innerWidth / 2 ? '1.5rem' : 'auto';
            preview.classList.add('visible');
        });
        link.addEventListener('pointerleave', dismissPreview);
    });
    previewImg.addEventListener('error', dismissPreview);
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') dismissPreview();
    });
    window.addEventListener('scroll', dismissPreview, { passive: true });

    document.querySelectorAll(photos + ', [data-image-viewer]').forEach(link => {
        link.dataset.imageViewer = '';
        link.setAttribute('aria-haspopup', 'dialog');
        if (link.matches(photos)) {
            const title = link.closest('figure').querySelector('.activity-title');
            link.setAttribute('aria-label', viewer.dataset.openLabel + ' · ' + title.textContent.trim());
        }
    });

    // Stay within the open collection or the visible, filtered publication list.
    function collection(link) {
        if (link.matches(photos)) return [...link.closest('.activity-photo-grid').querySelectorAll(photos)];
        if (link.matches(figures)) return [...document.querySelectorAll(figures)];
        if (link.matches(publications)) {
            return [...link.closest('.pub-panel').querySelectorAll(publications)]
                .filter(item => item.getClientRects().length);
        }
        return [link];
    }

    function description(link) {
        const pub = link.closest('.pub-item');
        if (pub) return pub.dataset.figCap;
        const figure = link.closest('figure');
        if (!figure) return link.querySelector('img').alt;
        const parts = [...figure.querySelector('figcaption').childNodes]
            .filter(part => !part.classList?.contains('research-figure-links'))
            .map(part => part.textContent.trim()).filter(Boolean);
        return parts.join(' · ');
    }

    // Keep the close control anchored eight pixels inside photos, above figures to avoid obscuring labels.
    function placeClose() {
        if (!viewer.open) return;
        if (!image.complete || !image.naturalWidth || image.hidden) {
            close.removeAttribute('style');
            return;
        }
        const bounds = image.getBoundingClientRect();
        const dialog = viewer.getBoundingClientRect();
        close.style.right = 'auto';
        close.style.left = Math.max(8, bounds.right - dialog.left - close.offsetWidth - 8) + 'px';
        close.style.top = Math.max(8, bounds.top - dialog.top +
            (viewer.classList.contains('viewing-figure') ? -close.offsetHeight - 6 : 8)) + 'px';
    }
    function show(index) {
        position = (index + group.length) % group.length;
        const link = group[position];
        const text = description(link);
        nav.hidden = group.length < 2;
        count.textContent = (position + 1) + ' / ' + group.length;
        caption.textContent = text;
        caption.scrollTop = 0;
        error.hidden = true;
        image.hidden = false;
        image.alt = link.querySelector('img')?.alt || text;
        original.href = link.href;
        image.src = link.href;
        placeClose();
    }
    function open(link) {
        dismissPreview();
        opener = link;
        offset = [scrollX, scrollY];
        group = collection(link);
        document.documentElement.classList.add('image-viewer-open');
        viewer.classList.toggle('viewing-figure', link.matches(figures + ', ' + publications));
        viewer.showModal();
        show(group.indexOf(link));
        close.focus({ preventScroll: true });
    }

    document.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
            event.metaKey || event.shiftKey || event.altKey) return;
        const link = event.target.closest('a[data-image-viewer]');
        if (!link) return;
        event.preventDefault();
        open(link);
    });
    document.addEventListener('keydown', event => {
        if (event.key !== ' ' || event.defaultPrevented || event.repeat || viewer.open) return;
        const link = event.target.closest('a[data-image-viewer]');
        if (link) {
            event.preventDefault();
            open(link);
        }
    });
    viewer.querySelector('.viewer-prev').addEventListener('click', () => show(position - 1));
    viewer.querySelector('.viewer-next').addEventListener('click', () => show(position + 1));
    viewer.addEventListener('keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (!nav.hidden && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
            event.preventDefault();
            show(position + (event.key === 'ArrowLeft' ? -1 : 1));
        }
        if (event.key === 'Tab') {
            // Keep keyboard focus in the native dialog when cycling controls.
            const current = document.activeElement;
            if ((current === close && event.shiftKey) || (current === original && !event.shiftKey)) {
                event.preventDefault();
                (current === close ? original : close).focus();
            }
        }
    });
    stage.addEventListener('touchstart', event => {
        touch = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    stage.addEventListener('touchcancel', () => { touch = null; });
    stage.addEventListener('touchend', event => {
        if (!touch || nav.hidden || window.visualViewport?.scale > 1) return;
        const end = event.changedTouches[0];
        const dx = end.clientX - touch.clientX;
        const dy = end.clientY - touch.clientY;
        touch = null;
        if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 1.6)) show(position + (dx < 0 ? 1 : -1));
    }, { passive: true });

    close.addEventListener('click', () => viewer.close());
    viewer.addEventListener('click', event => {
        if (event.target === viewer || event.target === stage ||
            event.target.classList.contains('image-viewer-figure')) viewer.close();
    });
    viewer.addEventListener('close', () => {
        if (viewer.open) return;
        document.documentElement.classList.remove('image-viewer-open');
        close.removeAttribute('style');
        image.removeAttribute('src');
        image.hidden = true;
        original.removeAttribute('href');
        caption.textContent = '';
        if (opener?.isConnected) opener.focus({ preventScroll: true });
        if (offset) window.scrollTo({ left: offset[0], top: offset[1], behavior: 'instant' });
        group = opener = offset = touch = null;
    });
    image.addEventListener('load', placeClose);
    image.addEventListener('error', () => {
        if (!viewer.open) return;
        image.hidden = true;
        error.hidden = false;
        placeClose();
    });
    window.addEventListener('resize', placeClose);
    if ('ResizeObserver' in window) {
        const observer = new ResizeObserver(placeClose);
        observer.observe(image);
        observer.observe(stage);
    }
})();
