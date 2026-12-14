// きよしHP お知らせ・お休みカレンダーの自動表示（Supabase読み取り専用）
// 取得に失敗した場合は何も表示しない（ページの静的な内容はそのまま残る）
(function () {
    const SUPABASE_URL = 'https://rucdviaspxfhlwvpvmyn.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_bssSANLfkLKEkHkJs-hong_ZNdjsU-8';
    const HEADERS = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY };

    function toISO(d) {
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0');
    }
    function todayStr() { return toISO(new Date()); }

    function getJSON(url) {
        return fetch(url, { headers: HEADERS })
            .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .catch(() => []); // 片方落ちても静的表示を維持
    }

    // ---- お休みカレンダー ----
    let calMonth = new Date();
    calMonth.setDate(1);
    let closedList = [];

    function bindCalNav() {
        const prev = document.getElementById('cal-prev');
        const next = document.getElementById('cal-next');
        if (prev) prev.addEventListener('click', () => {
            calMonth.setMonth(calMonth.getMonth() - 1);
            renderCalendar();
        });
        if (next) next.addEventListener('click', () => {
            calMonth.setMonth(calMonth.getMonth() + 1);
            renderCalendar();
        });
    }

    function renderCalendar() {
        const grid = document.getElementById('cal-days');
        const title = document.getElementById('cal-title');
        if (!grid || !title) return;

        const y = calMonth.getFullYear(), m = calMonth.getMonth();
        title.textContent = y + '年' + (m + 1) + '月';
        grid.innerHTML = '';

        const closed = new Set(closedList);
        const today = todayStr();
        const firstW = new Date(y, m, 1).getDay();
        const lastD = new Date(y, m + 1, 0).getDate();

        for (let i = 0; i < firstW; i++) grid.appendChild(document.createElement('span'));
        for (let d = 1; d <= lastD; d++) {
            const key = toISO(new Date(y, m, d));
            const cell = document.createElement('span');
            cell.className = 'cal-day';
            if (key < today) cell.classList.add('past');
            if (key === today) cell.classList.add('today');
            if (closed.has(key)) cell.classList.add('off');
            cell.textContent = d;
            grid.appendChild(cell);
        }
        const trail = (7 - (firstW + lastD) % 7) % 7;
        for (let i = 0; i < trail; i++) grid.appendChild(document.createElement('span'));
    }

    // ---- お知らせカード ----
    function renderNotices(rows) {
        const ul = document.getElementById('shop-notices');
        if (!ul) return;
        const today = todayStr();
        rows
            .filter(n => n.start_date <= today && today <= n.end_date)
            .forEach(n => {
                const li = document.createElement('li');
                li.className = 'shop-notice' + (n.kind === 'closed' ? ' is-closed' : '');
                const badge = document.createElement('span');
                badge.className = 'notice-badge';
                badge.textContent = n.kind === 'closed' ? 'お休み' : 'お知らせ';
                const title = document.createElement('span');
                title.className = 'notice-title';
                title.textContent = n.title;
                li.appendChild(badge);
                li.appendChild(title);
                if (n.body) {
                    const body = document.createElement('p');
                    body.className = 'notice-body';
                    body.textContent = n.body;
                    li.appendChild(body);
                }
                ul.appendChild(li);
            });
        if (ul.children.length > 0) ul.hidden = false;
    }

    // ---- 起動 ----
    bindCalNav();
    Promise.all([
        getJSON(SUPABASE_URL + '/rest/v1/notices?select=*&order=start_date.desc&limit=20'),
        getJSON(SUPABASE_URL + '/rest/v1/closed_days?select=day&order=day')
    ]).then(([rows, closed]) => {
        closedList = closed.map(c => c.day);
        renderCalendar();
        renderNotices(rows);
    });
})();
