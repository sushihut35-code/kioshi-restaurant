// きよし管理ページ — ログインしてnoticesテーブルを読み書きする
(function () {
    const SUPABASE_URL = 'https://rucdviaspxfhlwvpvmyn.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_bssSANLfkLKEkHkJs-hong_ZNdjsU-8';

    const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

    const $ = id => document.getElementById(id);
    const loginSection = $('login');
    const appSection = $('app');
    let editingId = null; // 編集中の行ID（null=新規）

    // ---- 画面切替 ----
    function showApp() {
        loginSection.style.display = 'none';
        appSection.style.display = 'block';
        loadList();
        loadCalendar();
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
        $('title').value = n ? n.title : '';
        $('body').value = n ? (n.body || '') : '';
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

    $('save-btn').addEventListener('click', async () => {
        const msg = $('form-msg');
        const record = {
            kind: 'info',
            title: $('title').value.trim(),
            body: $('body').value.trim() || null,
            start_date: $('start_date').value,
            end_date: $('end_date').value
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
    function switchTab(name) {
        const news = name === 'news';
        $('view-news').style.display = news ? 'block' : 'none';
        $('view-cal').style.display = news ? 'none' : 'block';
        $('tab-news').classList.toggle('active', news);
        $('tab-cal').classList.toggle('active', !news);
    }
    $('tab-news').addEventListener('click', () => switchTab('news'));
    $('tab-cal').addEventListener('click', () => switchTab('cal'));

    // ---- 休みのカレンダー ----
    let calMonth = new Date();
    calMonth.setDate(1);
    let closedSet = new Set();

    async function loadCalendar() {
        const { data, error } = await sb.from('closed_days').select('day').order('day');
        if (error) {
            flash('cal-msg', '読み取りエラー：' + error.message, true);
            return;
        }
        closedSet = new Set((data || []).map(r => r.day));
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
            if (closedSet.has(key)) btn.classList.add('off');
            if (key === todayKey) btn.classList.add('today');
            btn.textContent = d;
            btn.addEventListener('click', () => toggleDay(key));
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

    async function toggleDay(key) {
        const isOff = closedSet.has(key);
        const { error } = isOff
            ? await sb.from('closed_days').delete().eq('day', key)
            : await sb.from('closed_days').insert({ day: key });
        if (error) {
            flash('cal-msg', '保存エラー：' + error.message, true);
            return;
        }
        if (isOff) closedSet.delete(key); else closedSet.add(key);
        renderCalendar();
        flash('cal-msg', isOff ? key + ' の休みを解除した' : key + ' を休みにした（HPの「今後の臨時休業」へ表示）', false);
    }

    $('cal-prev').addEventListener('click', () => { calMonth.setMonth(calMonth.getMonth() - 1); renderCalendar(); });
    $('cal-next').addEventListener('click', () => { calMonth.setMonth(calMonth.getMonth() + 1); renderCalendar(); });

    // ---- 小物 ----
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
