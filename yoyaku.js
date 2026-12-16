// きよし予約ボード（スタッフ用）— 予約の確認・承認だけの専用アプリ
(function () {
    const SUPABASE_URL = 'https://rucdviaspxfhlwvpvmyn.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_bssSANLfkLKEkHkJs-hong_ZNdjsU-8';

    const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

    const $ = id => document.getElementById(id);
    const loginSection = $('login');
    const appSection = $('app');
    const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
    const STATUS_LABEL = { pending: '⏳未対応', approved: '✅確定', rejected: '✕お断り', canceled: '取消' };

    function toISO(d) {
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0');
    }
    function flash(text, isErr) {
        const el = $('app-msg');
        el.textContent = text;
        el.className = 'msg ' + (isErr ? 'err' : 'ok');
        if (!isErr) setTimeout(() => { el.textContent = ''; }, 6000);
    }
    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    function showApp() {
        loginSection.style.display = 'none';
        appSection.style.display = 'block';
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
            msg.textContent = 'メールとパスワードを入れてください';
            msg.className = 'msg err';
            return;
        }
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) {
            msg.textContent = 'ログインできません：' + (error.message === 'Invalid login credentials' ? 'メールかパスワードが違います' : error.message);
            msg.className = 'msg err';
            return;
        }
        showApp();
    });

    $('password').addEventListener('keydown', e => { if (e.key === 'Enter') $('login-btn').click(); });

    $('pw-toggle').addEventListener('click', () => {
        const pw = $('password');
        const show = pw.type === 'password';
        pw.type = show ? 'text' : 'password';
        $('pw-toggle').textContent = show ? '🙈' : '👁';
    });

    $('logout-btn').addEventListener('click', async () => {
        await sb.auth.signOut();
        showLogin();
        $('password').value = '';
    });

    // ---- 予約一覧 ----
    let lastMaxId = null; // 初回ロード時は音を鳴らさない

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
            list.innerHTML = '<p class="empty">今後の予約リクエストはまだありません。</p>';
            if (lastMaxId === null) lastMaxId = 0;
            return;
        }
        // 新しい予約の検知（IDの最大値が増えたら）
        const maxId = Math.max(...data.map(r => r.id));
        if (lastMaxId !== null && maxId > lastMaxId) {
            flash('🔔 新しい予約が入りました！', false);
            playChime();
        }
        lastMaxId = maxId;
        list.innerHTML = '';
        data.forEach(r => list.appendChild(renderResItem(r)));
    }

    // ---- 新着チャイム（Web Audioで生成・ファイル不要） ----
    let audioCtx = null;
    let soundOn = localStorage.getItem('yoyaku-sound') === 'on';

    function playChime() {
        if (!soundOn) return;
        try {
            audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
            const t0 = audioCtx.currentTime;
            // ポンポーン（2音のドアベル風）
            [[830.6, 0], [622.3, 0.3]].forEach(([freq, delay]) => {
                const o = audioCtx.createOscillator();
                const g = audioCtx.createGain();
                o.type = 'sine';
                o.frequency.value = freq;
                g.gain.setValueAtTime(0.0001, t0 + delay);
                g.gain.exponentialRampToValueAtTime(0.5, t0 + delay + 0.04);
                g.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + 0.55);
                o.connect(g);
                g.connect(audioCtx.destination);
                o.start(t0 + delay);
                o.stop(t0 + delay + 0.6);
            });
        } catch (e) { /* 音が出せない環境では黙って諦める */ }
    }

    function syncSoundBtn() {
        $('sound-btn').textContent = soundOn ? '🔔 音:ON' : '🔔 音:OFF';
    }
    syncSoundBtn();
    $('sound-btn').addEventListener('click', () => {
        soundOn = !soundOn;
        localStorage.setItem('yoyaku-sound', soundOn ? 'on' : 'off');
        syncSoundBtn();
        if (soundOn) { playChime(); flash('音をONにしました（テスト音が鳴ります）', false); }
    });

    // ---- 30秒ごとの自動確認 ----
    setInterval(() => {
        if (appSection.style.display === 'block') loadReservations();
    }, 30000);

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
                if (error) { flash('エラー：' + error.message, true); return; }
                flash(r.name + ' 様の予約を確定しました', false);
                loadReservations();
            });
            btns.appendChild(ok);

            const ng = document.createElement('button');
            ng.className = 'del';
            ng.textContent = '✕ お断り';
            ng.addEventListener('click', async () => {
                if (!confirm(r.name + ' 様の予約をお断り（取消）にしますか？')) return;
                const { error } = await sb.from('reservations').update({ status: 'rejected' }).eq('id', r.id);
                if (error) { flash('エラー：' + error.message, true); return; }
                flash('お断りにしました。お客様へはお電話でのご連絡を', false);
                loadReservations();
            });
            btns.appendChild(ng);

            div.appendChild(btns);
        }
        return div;
    }

    $('reload-btn').addEventListener('click', loadReservations);
})();
