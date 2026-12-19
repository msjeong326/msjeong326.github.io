(() => {
    'use strict';

    const ko = document.documentElement.lang === 'ko';
    const label = (kr, en) => ko ? kr : en;
    const byId = id => document.getElementById(id);

    // Keep language changes and mobile navigation anchored to the current section.
    const menu = byId('gnbMenu');
    const toggle = byId('hamburger');
    const language = document.querySelector('.lang-toggle');
    const otherPage = language.getAttribute('href');
    const links = [...document.querySelectorAll('#gnbMenu a, #sideProgress a')];
    const sections = [...document.querySelectorAll('section[id], #workflow, #conferences, #funding')];
    const top = byId('backToTop');
    const narrow = matchMedia('(max-width: 1199px)');
    function positionTop() {
        if (narrow.matches) language.before(top);
        else document.body.append(top);
    }
    positionTop();
    narrow.addEventListener('change', positionTop);
    top.title = top.getAttribute('aria-label');
    const compact = matchMedia('(max-width: 1023px)');
    function setMenu(open) {
        menu.classList.toggle('open', open);
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? label('메뉴 닫기', 'Close menu') : label('메뉴 열기', 'Open menu'));
    }
    toggle.addEventListener('click', () => {
        const opening = !menu.classList.contains('open');
        setMenu(opening);
        if (opening) menu.querySelector('a').focus({ preventScroll: true });
    });
    document.addEventListener('click', event => {
        if (menu.classList.contains('open') && !toggle.contains(event.target)) setMenu(false);
    });
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !menu.classList.contains('open')) return;
        setMenu(false);
        toggle.focus();
    });
    document.addEventListener('focusin', event => {
        if (menu.classList.contains('open') && !byId('gnb').contains(event.target)) setMenu(false);
    });
    compact.addEventListener('change', () => setMenu(false));
    top.addEventListener('click', () => {
        byId('profile-name').focus({ preventScroll: true });
        window.scrollTo({ top: 0 });
    });
    let previous;
    function locationChanged() {
        const threshold = Math.max(122, Math.min(innerHeight * 0.32, 285));
        let current;
        for (const section of sections) {
            const box = section.getBoundingClientRect();
            if (box.top <= threshold && box.bottom > threshold) current = section;
            if (section.id === 'funding' && box.top <= threshold &&
                section.closest('section').getBoundingClientRect().bottom > threshold) current = section;
        }
        if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) current = byId('contact');
        const id = current?.id || '';
        if (previous !== id) {
            const parent = current?.closest('section')?.id;
            links.forEach(link => {
                const active = link.hash === '#' + parent;
                link.classList.toggle('active', active);
                if (active) link.setAttribute('aria-current', 'location');
                else link.removeAttribute('aria-current');
            });
            language.href = otherPage + (id ? '#' + id : '');
            previous = id;
        }
        top.classList.toggle('visible', scrollY > 500);
    }
    window.addEventListener('scroll', locationChanged, { passive: true });
    window.addEventListener('resize', locationChanged);
    window.addEventListener('pageshow', locationChanged);
    locationChanged();

    // Compose author filters with a local search over every article, including collapsed rows.
    const tabs = [...document.querySelectorAll('.pub-tab')];
    const panels = [...document.querySelectorAll('.pub-panel')];
    const all = byId('panel-all').querySelector('.pub-list-items');
    const items = [...all.querySelectorAll('.pub-item')];
    const more = byId('pubShowMore');
    const initialLimit = 5;
    let expanded = false;
    let selected = 'all';
    all.id = 'articleList';
    more.setAttribute('aria-controls', all.id);
    for (const tab of tabs) {
        const key = tab.dataset.tab;
        const panel = byId('panel-' + key);
        tab.setAttribute('aria-controls', panel.id);
        if (key !== 'all') {
            const list = document.createElement('div');
            list.className = 'pub-list-items';
            for (const row of items) {
                if (row.dataset.type.split(' ').includes(key)) list.append(row.cloneNode(true));
            }
            panel.append(list);
        }
        tab.addEventListener('click', () => {
            selected = key;
            filterArticles();
        });
    }
    const searchBox = document.createElement('div');
    searchBox.className = 'pub-search';
    searchBox.setAttribute('role', 'search');
    searchBox.innerHTML = '<label for="pubQuery"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15.5 15.5L21 21"/></svg></label>' +
        '<input id="pubQuery" type="search" autocomplete="off" spellcheck="false" enterkeyhint="search">' +
        '<button class="search-reset" type="button" hidden>×</button>';
    const query = searchBox.querySelector('input');
    const clear = searchBox.querySelector('button');
    query.placeholder = label('제목, 저자, 학술지, 연도 또는 DOI 검색', 'Title, author, journal, year or DOI');
    query.setAttribute('aria-label', label('논문 검색', 'Search publications'));
    clear.setAttribute('aria-label', label('검색어 지우기', 'Clear search'));
    const feedback = document.createElement('p');
    feedback.className = 'search-status';
    feedback.setAttribute('role', 'status');
    byId('pubTabs').before(searchBox);
    byId('pubTabs').after(feedback);

    function normalize(value) {
        return value.normalize('NFKC').toLowerCase().replace(/https?:\/\/(?:dx\.)?doi\.org\//g, '')
            .replace(/[\u2010-\u2015]/g, '-').replace(/\s+/g, ' ').trim();
    }
    const index = new Map();
    const journals = new Set();
    for (const row of document.querySelectorAll('.pub-item')) {
        const fields = [...row.querySelectorAll('.pub-title, .pub-authors, .pub-journal, .pub-badge--status')];
        const journal = normalize(row.querySelector('.pub-journal').textContent.split(',')[0]);
        journals.add(journal);
        index.set(row, { journal, text: normalize(fields.map(el => el.textContent).join(' ') + ' ' + row.dataset.doi) });
    }
    function filterArticles() {
        const phrase = normalize(query.value);
        // A complete journal name should not match unrelated words in different fields.
        const journalOnly = journals.has(phrase) && phrase.includes(' ');
        const terms = phrase.split(' ').filter(Boolean);
        const searching = terms.length > 0;
        const counts = {};
        clear.hidden = query.value.length === 0;
        all.classList.toggle('expanded', searching || expanded);
        more.hidden = searching || items.length <= initialLimit;
        more.setAttribute('aria-expanded', String(expanded));
        more.textContent = expanded ? label('논문 목록 접기', 'Show fewer articles') :
            label('논문 ' + (items.length - initialLimit) + '편 더 보기', 'Show ' + (items.length - initialLimit) + ' more articles');
        for (const panel of panels) {
            const key = panel.id.slice(6);
            panel.classList.toggle('active', key === selected);
            counts[key] = 0;
            for (const row of panel.querySelectorAll('.pub-item')) {
                const entry = index.get(row);
                row.hidden = journalOnly ? entry.journal !== phrase : !terms.every(term => entry.text.includes(term));
                if (!row.hidden) counts[key]++;
            }
        }
        for (const tab of tabs) {
            const key = tab.dataset.tab;
            tab.classList.toggle('active', key === selected);
            tab.setAttribute('aria-pressed', String(key === selected));
            tab.querySelector('.count').textContent = counts[key];
        }
        const n = counts[selected];
        feedback.textContent = !searching ? '' : n ?
            label('검색 결과 ' + n + '편', n + (n === 1 ? ' matching article' : ' matching articles')) :
            counts.all ? label('이 조건에 맞는 논문이 없습니다. 전체에서 ' + counts.all + '편을 확인할 수 있습니다.',
                'No matches in this filter. Select All articles to see ' + counts.all + '.') :
            label('검색 결과가 없습니다. 다른 검색어를 입력해 보세요.', 'No matching articles. Try a different search.');
    }
    query.addEventListener('input', filterArticles);
    query.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.isComposing) {
            event.preventDefault();
            query.blur();
        }
    });
    clear.addEventListener('click', () => {
        query.value = '';
        filterArticles();
        query.focus();
    });
    // Carry the active filter across a same-tab language switch without sending the query to a server.
    const pendingSearch = 'publications-language-switch';
    language.addEventListener('click', event => {
        if (language.hash !== '#publications' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        try {
            sessionStorage.setItem(pendingSearch, JSON.stringify({
                value: query.value, selected, expanded, target: language.pathname, time: Date.now()
            }));
        } catch { /* Private browsing may disallow session storage. */ }
    });
    try {
        const pending = JSON.parse(sessionStorage.getItem(pendingSearch));
        sessionStorage.removeItem(pendingSearch);
        if (pending && pending.target === location.pathname && location.hash === '#publications' &&
            Date.now() - pending.time < 60000 && tabs.some(tab => tab.dataset.tab === pending.selected)) {
            query.value = pending.value;
            selected = pending.selected;
            expanded = pending.expanded;
        }
    } catch { /* The default list is always available. */ }
    filterArticles();

    // On collapse, keep the same control in view. Tab into newly revealed rows.
    function disclosure(button, firstNew, update) {
        button.addEventListener('click', event => {
            const oldY = button.getBoundingClientRect().top;
            const opened = update();
            button.setAttribute('aria-expanded', String(opened));
            if (!opened) {
                window.scrollBy({ top: button.getBoundingClientRect().top - oldY, behavior: 'instant' });
            } else if (event.detail === 0) {
                const focus = firstNew.querySelector('a') || firstNew;
                if (focus === firstNew) focus.tabIndex = -1;
                focus.focus();
            }
        });
    }
    if (items.length > initialLimit) {
        disclosure(more, items[initialLimit], () => {
            expanded = !expanded;
            filterArticles();
            return expanded;
        });
    }
    const confMore = byId('confShowMore');
    const list = byId('conferenceList');
    const extra = list.querySelectorAll('.conf-hidden');
    if (extra.length) {
        const title = label('발표 ' + extra.length + '건 더 보기', 'Show ' + extra.length + ' more presentations');
        confMore.textContent = title;
        disclosure(confMore, extra[0], () => {
            const open = list.classList.toggle('conf-expanded');
            confMore.textContent = open ? label('발표 목록 접기', 'Show fewer presentations') : title;
            return open;
        });
    }

    // Keep addresses concealed until the visitor requests a specific one.
    const notice = document.createElement('div');
    notice.className = 'copy-notice';
    notice.setAttribute('role', 'status');
    document.body.append(notice);
    let timer;
    function announce(message) {
        clearTimeout(timer);
        notice.textContent = message;
        timer = setTimeout(() => { notice.textContent = ''; }, 2300);
    }
    function reveal(button) {
        const address = button.dataset.u + '@' + button.dataset.d;
        const row = document.createElement('span');
        row.className = 'email-open';
        const link = document.createElement('a');
        link.href = 'mailto:' + address;
        link.className = 'email-link';
        link.textContent = address;
        const copy = document.createElement('button');
        copy.className = 'email-copy';
        copy.type = 'button';
        copy.title = label('이메일 주소 복사', 'Copy email address');
        copy.setAttribute('aria-label', copy.title + ' · ' + address);
        copy.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h1"/></svg>';
        copy.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(address);
                announce(label('이메일 주소를 복사했습니다.', 'Email address copied.'));
            } catch {
                const range = document.createRange();
                range.selectNodeContents(link);
                window.getSelection().removeAllRanges();
                window.getSelection().addRange(range);
                announce(label('선택한 주소를 직접 복사해 주세요.', 'Copy the selected address manually.'));
            }
        });
        row.append(link, copy);
        button.replaceWith(row);
        link.focus({ preventScroll: true });
    }
    document.querySelectorAll('.email-reveal, .email-disclosure').forEach(button => {
        button.addEventListener('click', () => reveal(button));
    });
})();
