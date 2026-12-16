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
    let closedKind = new Map(); // day -> 'full' | 'dinner'

    function ymOf(d) {
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    }
    function parseYM(ym) {
        const [y, m] = ym.split('-').map(Number);
        return new Date(y, m - 1, 1);
    }
    // 今日以降にお休みのある月のリスト（昇順）。お休みの無い月は表示しない。
    function activeMonths() {
        const today = todayStr();
        const s = new Set();
        closedList.forEach(day => { if (day >= today) s.add(day.slice(0, 7)); });
        return [...s].sort();
    }

    function bindCalNav() {
        const prev = document.getElementById('cal-prev');
        const next = document.getElementById('cal-next');
        if (prev) prev.addEventListener('click', () => shiftMonth(-1));
        if (next) next.addEventListener('click', () => shiftMonth(1));
    }

    // ‹ › は「お休みのある月」だけをめくる（空の月は飛ばす）
    function shiftMonth(dir) {
        const months = activeMonths();
        if (months.length === 0) return;
        const cur = ymOf(calMonth);
        const todayYM = todayStr().slice(0, 7);
        let target = null;
        if (dir > 0) {
            target = months.find(m => m > cur) || null;
        } else {
            const prevs = months.filter(m => m < cur && m >= todayYM);
            target = prevs.length ? prevs[prevs.length - 1] : null;
        }
        if (target) { calMonth = parseYM(target); renderCalendar(); }
    }

    function renderCalendar() {
        const wrap = document.getElementById('closed-calendar');
        const grid = document.getElementById('cal-days');
        const title = document.getElementById('cal-title');
        if (!wrap || !grid || !title) return;

        const months = activeMonths();
        // 今後お休みが1つも無ければカレンダーごと非表示
        if (months.length === 0) { wrap.style.display = 'none'; return; }
        wrap.style.display = '';

        // 表示月がお休みの無い月なら、最も近い対象月へ自動で移す
        const cur = ymOf(calMonth);
        if (!months.includes(cur)) {
            const todayYM = todayStr().slice(0, 7);
            const target = months.includes(todayYM)
                ? todayYM
                : (months.find(m => m > todayYM) || months[months.length - 1]);
            calMonth = parseYM(target);
        }

        // 月移動ボタンは行き先がある時だけ表示
        const prevBtn = document.getElementById('cal-prev');
        const nextBtn = document.getElementById('cal-next');
        const todayYM = todayStr().slice(0, 7);
        if (prevBtn) prevBtn.style.visibility =
            months.some(m => m < ymOf(calMonth) && m >= todayYM) ? 'visible' : 'hidden';
        if (nextBtn) nextBtn.style.visibility =
            months.some(m => m > ymOf(calMonth)) ? 'visible' : 'hidden';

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
            const kind = closedKind.get(key);
            if (kind === 'full') cell.classList.add('off');
            else if (kind === 'dinner') cell.classList.add('half');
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
                if (n.image_url) {
                    const im = document.createElement('img');
                    im.className = 'shop-notice-image';
                    im.src = n.image_url;
                    im.alt = n.title;
                    im.loading = 'lazy';
                    im.addEventListener('click', () => openLightbox(n.image_url, n.title));
                    li.appendChild(im);
                    const hint = document.createElement('span');
                    hint.className = 'notice-image-hint';
                    hint.textContent = '🔍 画像をタップで拡大';
                    li.appendChild(hint);
                }
                ul.appendChild(li);
            });
        if (ul.children.length > 0) ul.hidden = false;
    }

    // ---- 画像の拡大表示（暗幕） ----
    function openLightbox(src, alt) {
        const lb = document.createElement('div');
        lb.className = 'lightbox';
        const img = document.createElement('img');
        img.src = src;
        img.alt = alt || '';
        lb.appendChild(img);
        lb.addEventListener('click', () => lb.remove());
        document.body.appendChild(lb);
    }

    // ---- 起動 ----
    bindCalNav();
    Promise.all([
        getJSON(SUPABASE_URL + '/rest/v1/notices?select=*&order=start_date.desc&limit=20'),
        getJSON(SUPABASE_URL + '/rest/v1/closed_days?select=day,kind&order=day')
    ]).then(([rows, closed]) => {
        closedList = closed.map(c => c.day);
        closedKind = new Map(closed.map(c => [c.day, c.kind || 'full']));
        renderCalendar();
        renderNotices(rows);

        // カレンダーもお知らせも空なら、お知らせ欄（section#news）ごと隠す
        const cal = document.getElementById('closed-calendar');
        const ul = document.getElementById('shop-notices');
        if (cal && ul && cal.style.display === 'none' && ul.children.length === 0) {
            const sec = document.getElementById('news');
            if (sec) sec.style.display = 'none';
        }
    });
})();
