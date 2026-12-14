// きよしHP お知らせ・臨時休業の自動表示（Supabase読み取り専用）
// 取得に失敗した場合は何も表示しない（ページの静的な内容はそのまま残る）
(function () {
    const SUPABASE_URL = 'https://rucdviaspxfhlwvpvmyn.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_bssSANLfkLKEkHkJs-hong_ZNdjsU-8';
    const HEADERS = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY };
    const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

    function toISO(d) {
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0');
    }
    function todayStr() { return toISO(new Date()); }
    function plusDays(n) {
        const d = new Date();
        d.setDate(d.getDate() + n);
        return toISO(d);
    }
    function weekdayJP(dayStr) {
        const [y, m, d] = dayStr.split('-').map(Number);
        return WEEK[new Date(y, m - 1, d).getDay()];
    }

    function getJSON(url) {
        return fetch(url, { headers: HEADERS })
            .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .catch(() => []); // 片方落ちても静的表示を維持
    }

    Promise.all([
        getJSON(SUPABASE_URL + '/rest/v1/notices?select=*&order=start_date.desc&limit=20'),
        getJSON(SUPABASE_URL + '/rest/v1/closed_days?select=day&order=day')
    ]).then(([rows, closed]) => {
        const today = todayStr();
        const ul = document.getElementById('shop-notices');
        if (!ul) return;

        // 1) 今後2週間以内の臨時休業を1枚のカードにまとめる
        const soon = closed
            .map(c => c.day)
            .filter(day => day >= today && day <= plusDays(13));
        if (soon.length > 0) {
            const li = document.createElement('li');
            li.className = 'shop-notice is-closed';
            const badge = document.createElement('span');
            badge.className = 'notice-badge';
            badge.textContent = '休業';
            const title = document.createElement('span');
            title.className = 'notice-title';
            title.textContent = '今後の臨時休業：' +
                soon.map(day => day.slice(5).replace('-', '/') + '(' + weekdayJP(day) + ')').join('、');
            li.appendChild(badge);
            li.appendChild(title);
            ul.appendChild(li);
        }

        // 2) お知らせ（表示期間内のもの）
        rows
            .filter(n => n.start_date <= today && today <= n.end_date)
            .forEach(n => {
                const li = document.createElement('li');
                li.className = 'shop-notice' + (n.kind === 'closed' ? ' is-closed' : '');
                const badge = document.createElement('span');
                badge.className = 'notice-badge';
                badge.textContent = n.kind === 'closed' ? '休業' : 'お知らせ';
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
    });
})();
