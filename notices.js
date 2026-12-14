// きよしHP お知らせ・臨時休業の自動表示（Supabase読み取り専用）
// 取得に失敗した場合は何も表示しない（ページの静的な内容はそのまま残る）
(function () {
    const SUPABASE_URL = 'https://rucdviaspxfhlwvpvmyn.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_bssSANLfkLKEkHkJs-hong_ZNdjsU-8';

    function todayStr() {
        const d = new Date();
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0');
    }

    fetch(SUPABASE_URL + '/rest/v1/notices?select=*&order=start_date.desc&limit=20', {
        headers: {
            apikey: SUPABASE_KEY,
            Authorization: 'Bearer ' + SUPABASE_KEY
        }
    })
        .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(rows => {
            const today = todayStr();
            // 表示期間内のものだけ抜き出す（開始日 <= 今日 <= 終了日）
            const visible = rows.filter(n => n.start_date <= today && today <= n.end_date);
            if (visible.length === 0) return;

            const ul = document.getElementById('shop-notices');
            if (!ul) return;

            visible.forEach(n => {
                const li = document.createElement('li');
                li.className = 'shop-notice' + (n.kind === 'closed' ? ' is-closed' : '');

                const badge = document.createElement('span');
                badge.className = 'notice-badge';
                badge.textContent = n.kind === 'closed' ? '休業' : 'お知らせ';
                li.appendChild(badge);

                const title = document.createElement('span');
                title.className = 'notice-title';
                title.textContent = n.title;
                li.appendChild(title);

                if (n.body) {
                    const body = document.createElement('p');
                    body.className = 'notice-body';
                    body.textContent = n.body;
                    li.appendChild(body);
                }
                ul.appendChild(li);
            });
            ul.hidden = false;
        })
        .catch(() => { /* 取得失敗時は何もしない（静的表示を維持） */ });
})();
