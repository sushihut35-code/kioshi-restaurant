// きよし管理ページ — ログインしてnoticesテーブルを読み書きする
(function () {
    const SUPABASE_URL = 'https://rucdviaspxfhlwvpvmyn.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_bssSANLfkLKEkHkJs-hong_ZNdjsU-8';

    const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

    const $ = id => document.getElementById(id);
    const loginSection = $('login');
    const appSection = $('app');
    let editingId = null; // 編集中の行ID（null=新規）
    let pendingFile = null; // 新しく選んだ画像ファイル
    let currentImageUrl = null; // 編集中のお知らせが持つ既存画像URL
    let imageCleared = false; // 「画像を外す」を押したか

    // ---- 画面切替 ----
    function showApp() {
        loginSection.style.display = 'none';
        appSection.style.display = 'block';
        loadList();
        loadCalendar();
        loadReservations();
    }
    function showLogin() {
        appSection.style.display = 'none';
        loginSection.style.display = 'block';
    }

    // ---- 認証 ----
    sb.auth.getSession().then(({ data }) => {
        if (data.session) showApp();
    });

    $('login-btn').addEventListener('click', async () => {
        const msg = $('login-msg');
        msg.textContent = '';
        msg.className = 'msg';
        const email = $('email').value.trim();
        const password = $('password').value;
        if (!email || !password) {
            msg.textContent = 'メールとパスワードを入れておくれ';
            msg.className = 'msg err';
            return;
        }
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) {
            msg.textContent = 'ログインできなんだ：' + (error.message === 'Invalid login credentials' ? 'メールかパスワードが違う' : error.message);
            msg.className = 'msg err';
            return;
        }
        showApp();
    });

    $('password').addEventListener('keydown', e => { if (e.key === 'Enter') $('login-btn').click(); });

    // パスワードの見せ隠し（👁ボタン）
    $('pw-toggle').addEventListener('click', () => {
        const pw = $('password');
        const show = pw.type === 'password';
        pw.type = show ? 'text' : 'password';
        $('pw-toggle').textContent = show ? '🙈' : '👁';
        $('pw-toggle').setAttribute('aria-label', show ? 'パスワードを隠す' : 'パスワードを見る');
    });

    $('logout-btn').addEventListener('click', async () => {
        await sb.auth.signOut();
        showLogin();
        $('password').value = '';
    });

    // ---- 一覧 ----
    async function loadList() {
        const list = $('list');
        list.innerHTML = '<p class="empty">読み込み中…</p>';
        const { data, error } = await sb.from('notices')
            .select('*')
            .order('start_date', { ascending: false })
            .limit(50);
        if (error) {
            list.innerHTML = '<p class="empty" style="color:var(--accent-red)">読み取りエラー：' + escapeHtml(error.message) + '</p>';
            return;
        }
        if (!data || data.length === 0) {
            list.innerHTML = '<p class="empty">まだ登録がない。「＋ 新しいお知らせ・休業を登録」から最初の1件をどうぞ。</p>';
            return;
        }
        list.innerHTML = '';
        data.forEach(n => list.appendChild(renderItem(n)));
    }

    function renderItem(n) {
        const div = document.createElement('div');
        div.className = 'item ' + (n.kind === 'closed' ? 'closed' : 'info');

        const titleLine = document.createElement('div');
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = n.kind === 'closed' ? '休業' : 'お知らせ';
        const t = document.createElement('span');
        t.className = 'item-title';
        t.textContent = n.title;
        titleLine.appendChild(badge);
        titleLine.appendChild(t);
        div.appendChild(titleLine);

        const dates = document.createElement('p');
        dates.className = 'item-dates';
        dates.textContent = '表示期間：' + n.start_date + ' 〜 ' + n.end_date;
        div.appendChild(dates);

        if (n.body) {
            const body = document.createElement('p');
            body.className = 'item-body';
            body.textContent = n.body;
            div.appendChild(body);
        }

        if (n.image_url) {
            const im = document.createElement('img');
            im.className = 'item-image';
            im.src = n.image_url;
            im.alt = n.title;
            im.loading = 'lazy';
            div.appendChild(im);
        }

        const btns = document.createElement('div');
        btns.className = 'item-btns';

        const editBtn = document.createElement('button');
        editBtn.textContent = '✏️ 編集';
        editBtn.addEventListener('click', () => openForm(n));
        btns.appendChild(editBtn);

        const delBtn = document.createElement('button');
        delBtn.className = 'del';
        delBtn.textContent = '🗑 削除';
        delBtn.addEventListener('click', async () => {
            if (!confirm('「' + n.title + '」を削除する？\nHPからも消えるがよいか？')) return;
            const { error } = await sb.from('notices').delete().eq('id', n.id);
            if (error) { flash('app-msg', '削除エラー：' + error.message, true); return; }
            flash('app-msg', '削除した。HPは再読み込みで消える', false);
            loadList();
        });
        btns.appendChild(delBtn);

        div.appendChild(btns);
        return div;
    }

    // ---- 登録・編集フォーム ----
    $('new-btn').addEventListener('click', () => openForm(null));

    function openForm(n) {
        editingId = n ? n.id : null;
        pendingFile = null;
        imageCleared = false;
        currentImageUrl = n && n.image_url ? n.image_url : null;
        $('title').value = n ? n.title : '';
        $('body').value = n ? (n.body || '') : '';
        // 画像UIのリセット
        $('image').value = '';
        const prev = $('image-preview');
        if (currentImageUrl) {
            prev.src = currentImageUrl;
            prev.style.display = 'block';
            $('image-clear').style.display = 'block';
        } else {
            prev.removeAttribute('src');
            prev.style.display = 'none';
            $('image-clear').style.display = 'none';
        }
        // 新規なら開始日=今日・終了日=今日+7日 を初期値に
        const today = new Date();
        const start = n ? n.start_date : toISO(today);
        const end = n ? n.end_date : toISO(new Date(today.getTime() + 7 * 86400000));
        $('start_date').value = start;
        $('end_date').value = end;
        $('form-msg').textContent = '';
        $('form-card').style.display = 'block';
        $('save-btn').textContent = editingId ? '変更を保存' : '保存してHPに反映';
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    $('cancel-btn').addEventListener('click', () => { $('form-card').style.display = 'none'; });

    // ---- 画像選択 ----
    $('image').addEventListener('change', () => {
        const f = $('image').files[0];
        pendingFile = f || null;
        const prev = $('image-preview');
        if (f) {
            prev.src = URL.createObjectURL(f);
            prev.style.display = 'block';
            $('image-clear').style.display = 'none'; // 新画像が優先なので「外す」は隠す
        } else {
            prev.style.display = 'none';
        }
    });

    $('image-clear').addEventListener('click', () => {
        imageCleared = true;
        pendingFile = null;
        $('image').value = '';
        const prev = $('image-preview');
        prev.removeAttribute('src');
        prev.style.display = 'none';
        $('image-clear').style.display = 'none';
    });

    $('save-btn').addEventListener('click', async () => {
        const msg = $('form-msg');

        // 画像：新規選択があれば縮小してアップロード、「外す」ならnull
        let image_url = currentImageUrl;
        if (pendingFile) {
            $('save-btn').disabled = true;
            $('save-btn').textContent = '画像を送信中…';
            try {
                const blob = await resizeImage(pendingFile);
                const path = Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.jpg';
                const { error: upErr } = await sb.storage.from('notices').upload(path, blob, { contentType: 'image/jpeg' });
                if (upErr) throw upErr;
                const { data } = await sb.storage.from('notices').getPublicUrl(path);
                image_url = data.publicUrl;
            } catch (e) {
                $('save-btn').disabled = false;
                $('save-btn').textContent = editingId ? '変更を保存' : '保存してHPに反映';
                flash('form-msg', '画像の送信に失敗：' + e.message, true);
                return;
            }
            $('save-btn').disabled = false;
            $('save-btn').textContent = editingId ? '変更を保存' : '保存してHPに反映';
        } else if (imageCleared) {
            image_url = null;
        }

        const record = {
            kind: 'info',
            title: $('title').value.trim(),
            body: $('body').value.trim() || null,
            start_date: $('start_date').value,
            end_date: $('end_date').value,
            image_url: image_url
        };
        if (!record.title) { flash('form-msg', '見出しを入れておくれ', true); return; }
        if (!record.start_date || !record.end_date) { flash('form-msg', '表示開始日と終了日を両方選んでおくれ', true); return; }
        if (record.start_date > record.end_date) { flash('form-msg', '終了日が開始日より前になっておる', true); return; }

        const query = editingId
            ? sb.from('notices').update(record).eq('id', editingId)
            : sb.from('notices').insert(record);
        const { error } = await query;
        if (error) { flash('form-msg', '保存エラー：' + error.message, true); return; }

        $('form-card').style.display = 'none';
        flash('app-msg', editingId ? '変更を保存した。HPは再読み込みで変わる' : '登録した。HPを開いて確認してみておくれ', false);
        loadList();
    });

    // ---- タブ切替 ----
    const TABS = ['news', 'cal', 'res'];
    function switchTab(name) {
        TABS.forEach(t => {
            $('view-' + t).style.display = (t === name) ? 'block' : 'none';
            $('tab-' + t).classList.toggle('active', t === name);
        });
    }
    $('tab-news').addEventListener('click', () => switchTab('news'));
    $('tab-cal').addEventListener('click', () => switchTab('cal'));
    $('tab-res').addEventListener('click', () => switchTab('res'));

    // ---- 休みのカレンダー ----
    let calMonth = new Date();
    calMonth.setDate(1);
    let closedMap = new Map(); // day -> 'full'(終日休み) | 'dinner'(夜のみ営業)

    async function loadCalendar() {
        const { data, error } = await sb.from('closed_days').select('day,kind').order('day');
        if (error) {
            flash('cal-msg', '読み取りエラー：' + error.message, true);
            return;
        }
        closedMap = new Map((data || []).map(r => [r.day, r.kind || 'full']));
        renderCalendar();
    }

    function renderCalendar() {
        $('cal-title').textContent = calMonth.getFullYear() + '年' + (calMonth.getMonth() + 1) + '月';
        const grid = $('cal-days');
        grid.innerHTML = '';
        const y = calMonth.getFullYear(), m = calMonth.getMonth();
        const firstW = new Date(y, m, 1).getDay();
        const lastD = new Date(y, m + 1, 0).getDate();
        const todayKey = toISO(new Date());
        for (let i = 0; i < firstW; i++) grid.appendChild(blankCell());
        for (let d = 1; d <= lastD; d++) {
            const key = toISO(new Date(y, m, d));
            const btn = document.createElement('button');
            btn.className = 'cal-day';
            const kind = closedMap.get(key);
            if (kind === 'full') btn.classList.add('off');
            else if (kind === 'dinner') btn.classList.add('half');
            if (key === todayKey) btn.classList.add('today');
            btn.textContent = d;
            btn.addEventListener('click', () => cycleDay(key));
            grid.appendChild(btn);
        }
        const trail = (7 - (firstW + lastD) % 7) % 7;
        for (let i = 0; i < trail; i++) grid.appendChild(blankCell());
    }

    function blankCell() {
        const b = document.createElement('button');
        b.className = 'cal-day blank';
        b.tabIndex = -1;
        b.setAttribute('aria-hidden', 'true');
        return b;
    }

    async function cycleDay(key) {
        const kind = closedMap.get(key);
        const next = kind === undefined ? 'full' : (kind === 'full' ? 'dinner' : null);
        const { error } = next
            ? await sb.from('closed_days').upsert({ day: key, kind: next })
            : await sb.from('closed_days').delete().eq('day', key);
        if (error) {
            flash('cal-msg', '保存エラー：' + error.message, true);
            return;
        }
        if (next) closedMap.set(key, next); else closedMap.delete(key);
        renderCalendar();
        flash('cal-msg',
            next === 'full' ? key + ' を終日お休みにした（HPの🔴）'
            : next === 'dinner' ? key + ' を夜のみ営業にした（HPの🟤・昼の予約不可）'
            : key + ' の設定を解除した', false);
    }

    $('cal-prev').addEventListener('click', () => { calMonth.setMonth(calMonth.getMonth() - 1); renderCalendar(); });
    $('cal-next').addEventListener('click', () => { calMonth.setMonth(calMonth.getMonth() + 1); renderCalendar(); });

    // ---- 予約リクエスト ----
    const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
    const STATUS_LABEL = { pending: '⏳未対応', approved: '✅確定', rejected: '✕お断り', canceled: '取消' };

    async function loadReservations() {
        const list = $('res-list');
        list.innerHTML = '<p class="empty">読み込み中…</p>';
        const today = toISO(new Date());
        const { data, error } = await sb.from('reservations')
            .select('*')
            .gte('res_date', today)
            .order('res_date', { ascending: true })
            .order('res_time', { ascending: true })
            .limit(100);
        if (error) {
            list.innerHTML = '<p class="empty" style="color:var(--accent-red)">読み取りエラー：' + escapeHtml(error.message) + '</p>';
            return;
        }
        if (!data || data.length === 0) {
            list.innerHTML = '<p class="empty">今後の予約リクエストはまだ無い。</p>';
            return;
        }
        list.innerHTML = '';
        data.forEach(r => list.appendChild(renderResItem(r)));
    }

    function renderResItem(r) {
        const div = document.createElement('div');
        div.className = 'item ' + (r.status === 'pending' ? 'closed' : 'info');
        div.style.opacity = r.status === 'rejected' ? '0.55' : '1';

        const head = document.createElement('div');
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = STATUS_LABEL[r.status] || r.status;
        if (r.status === 'approved') badge.style.background = '#2E7D32';
        const t = document.createElement('span');
        t.className = 'item-title';
        const [y, m, d] = r.res_date.split('-').map(Number);
        t.textContent = m + '/' + d + '(' + WEEK[new Date(y, m - 1, d).getDay()] + ') ' + r.res_time + '・' + r.party_size + '名';
        head.appendChild(badge);
        head.appendChild(t);
        div.appendChild(head);

        const who = document.createElement('p');
        who.className = 'item-dates';
        who.textContent = '👤 ' + r.name + '（📞' + r.phone + '）' + (r.line_name && r.line_name !== r.name ? '／LINE:' + r.line_name : '');
        div.appendChild(who);

        if (r.note) {
            const note = document.createElement('p');
            note.className = 'item-body';
            note.textContent = '📝 ' + r.note;
            div.appendChild(note);
        }

        if (r.status === 'pending') {
            const btns = document.createElement('div');
            btns.className = 'item-btns';

            const ok = document.createElement('button');
            ok.textContent = '✅ 確定する';
            ok.addEventListener('click', async () => {
                const { error } = await sb.from('reservations').update({ status: 'approved' }).eq('id', r.id);
                if (error) { flash('res-msg', 'エラー：' + error.message, true); return; }
                flash('res-msg', r.name + ' 様の予約を確定した', false);
                loadReservations();
            });
            btns.appendChild(ok);

            const ng = document.createElement('button');
            ng.className = 'del';
            ng.textContent = '✕ お断り';
            ng.addEventListener('click', async () => {
                if (!confirm(r.name + ' 様の予約をお断り（取消）にする？')) return;
                const { error } = await sb.from('reservations').update({ status: 'rejected' }).eq('id', r.id);
                if (error) { flash('res-msg', 'エラー：' + error.message, true); return; }
                flash('res-msg', 'お断りにした。お客様へはお電話でのご連絡を', false);
                loadReservations();
            });
            btns.appendChild(ng);

            div.appendChild(btns);
        }
        return div;
    }

    // ---- 小物 ----
    // アップロード前に長辺1200px・JPEG圧縮へ縮小する
    function resizeImage(file) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            const url = URL.createObjectURL(file);
            img.onload = () => {
                try {
                    const MAX = 1200;
                    const scale = Math.min(1, MAX / Math.max(img.width, img.height));
                    const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
                    const canvas = document.createElement('canvas');
                    canvas.width = w; canvas.height = h;
                    const ctx = canvas.getContext('2d');
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillRect(0, 0, w, h);
                    ctx.drawImage(img, 0, 0, w, h);
                    canvas.toBlob(b => {
                        URL.revokeObjectURL(url);
                        b ? resolve(b) : reject(new Error('画像の変換に失敗しました'));
                    }, 'image/jpeg', 0.85);
                } catch (e) {
                    URL.revokeObjectURL(url);
                    reject(e);
                }
            };
            img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('画像を読み込めませんでした')); };
            img.src = url;
        });
    }
    function toISO(d) {
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    function flash(id, text, isErr) {
        const el = $(id);
        el.textContent = text;
        el.className = 'msg ' + (isErr ? 'err' : 'ok');
        if (!isErr) setTimeout(() => { el.textContent = ''; }, 6000);
    }
    function escapeHtml(s) {
        return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }
})();
