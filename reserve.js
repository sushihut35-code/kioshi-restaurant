// きよし 席ご予約フォーム（LIFF / Supabase）— 休み見える化カレンダー版
(function () {
    const LIFF_ID = '2013215351-J5QBq1Is';
    const SUPABASE_URL = 'https://rucdviaspxfhlwvpvmyn.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_bssSANLfkLKEkHkJs-hong_ZNdjsU-8';

    const $ = id => document.getElementById(id);
    const DEFAULT_RANGES = [['11:00', '15:00'], ['17:00', '21:00']]; // 通常営業（昼の部・夜の部）
    const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

    function toISO(d) {
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0');
    }
    function weekdayJP(dayStr) {
        const [y, m, d] = dayStr.split('-').map(Number);
        return WEEK[new Date(y, m - 1, d).getDay()];
    }
    const t2m = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
    const m2t = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

    // ---- 休み・営業時間の情報（closed_days＋毎週火曜） ----
    let closedMap = new Map(); // day -> {kind,open1,close1,open2,close2}
    const todayStr = toISO(new Date());

    // その日の営業枠。通常営業=DEFAULT_RANGES、終日休み=null
    function dayRanges(dayStr) {
        const row = closedMap.get(dayStr);
        if (!row) return DEFAULT_RANGES;
        if (row.kind === 'full') return null;
        const r = [];
        if (row.open1 && row.close1) r.push([row.open1, row.close1]);
        if (row.open2 && row.close2) r.push([row.open2, row.close2]);
        return r.length ? r : DEFAULT_RANGES;
    }
    // 営業枠から予約時間の選択肢を生成（終了30分前まで・30分刻み）
    function slotsFor(dayStr) {
        const rs = dayRanges(dayStr);
        if (!rs) return [];
        const out = [];
        rs.forEach(([o, c]) => {
            for (let m = t2m(o); m <= t2m(c) - 30; m += 30) out.push(m2t(m));
        });
        return out;
    }
    function isSpecial(dayStr) {
        return !!closedMap.get(dayStr);
    }

    let sameDayClosed = false; // 当日予約の受付不可（スタッフアプリで切替）

    function isBanned(dayStr) {
        if (sameDayClosed && dayStr === todayStr) return true;         // 当日予約締め切り中
        if (dayRanges(dayStr) === null) return true;                   // 終日休み（設定した日）
        const [y, m, d] = dayStr.split('-').map(Number);
        return new Date(y, m - 1, d).getDay() === 2;                   // 毎週火曜定休
    }

    fetch(SUPABASE_URL + '/rest/v1/closed_days?select=day,kind,open1,close1,open2,close2', {
        headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
    })
        .then(r => r.json())
        .then(rows => {
            closedMap = new Map((rows || []).map(r => [r.day, {
                kind: r.kind || 'full',
                open1: r.open1 || null, close1: r.close1 || null,
                open2: r.open2 || null, close2: r.close2 || null
            }]));
            renderCal();
            if (selectedDate) rebuildTimeSlots(selectedDate);
        })
        .catch(() => renderCal()); // 取得失敗時は火曜だけ休み扱い

    // 当日予約の受付設定を読む（app_settings テーブル）
    fetch(SUPABASE_URL + '/rest/v1/app_settings?key=eq.same_day&select=value', {
        headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
    })
        .then(r => r.json())
        .then(rows => {
            sameDayClosed = !!(rows && rows[0] && rows[0].value === 'closed');
            renderCal();
            const hint = document.querySelector('.cal-hint');
            if (hint && sameDayClosed) {
                hint.textContent = '🔴はお休み（毎週火曜日・臨時休業）・🔵は特別な営業時間の日です／※当日の予約受付は終了しています';
            }
        })
        .catch(() => { /* 設定が読めなければ通常扱い */ });

    // ---- 選択肢の組み立て ----
    function rebuildTimeSlots(dayKey) {
        const slots = dayKey ? slotsFor(dayKey) : [];
        const keep = $('time').value;
        $('time').innerHTML = '';
        const head = document.createElement('option');
        head.value = ''; head.textContent = '選んでください';
        $('time').appendChild(head);
        slots.forEach(t => {
            const o = document.createElement('option');
            o.value = t; o.textContent = t;
            $('time').appendChild(o);
        });
        if (slots.includes(keep)) $('time').value = keep;
        else $('time').value = '';
    }
    rebuildTimeSlots(null);
    for (let n = 1; n <= 12; n++) {
        const o = document.createElement('option');
        o.value = n; o.textContent = n + '名';
        $('party').appendChild(o);
    }

    // ---- ご来店日カレンダー ----
    let calMonth = new Date();
    calMonth.setDate(1);
    let selectedDate = null;

    function renderCal() {
        const grid = $('cal-days');
        const title = $('cal-title');
        if (!grid) return;

        const y = calMonth.getFullYear(), m = calMonth.getMonth();
        title.textContent = y + '年' + (m + 1) + '月';
        grid.innerHTML = '';

        // 今月より前へは戻れない
        const nowYM = new Date().getFullYear() * 12 + new Date().getMonth();
        const curYM = y * 12 + m;
        $('cal-prev').style.visibility = curYM <= nowYM ? 'hidden' : 'visible';

        const firstW = new Date(y, m, 1).getDay();
        const lastD = new Date(y, m + 1, 0).getDate();

        for (let i = 0; i < firstW; i++) grid.appendChild(document.createElement('span'));
        for (let d = 1; d <= lastD; d++) {
            const key = toISO(new Date(y, m, d));
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cal-day';
            if (key < todayStr) { btn.classList.add('past'); btn.disabled = true; }
            else if (isBanned(key)) { btn.classList.add('off'); btn.disabled = true; }
            else if (isSpecial(key)) btn.classList.add('half');
            if (key === todayStr) btn.classList.add('today');
            if (key === selectedDate) btn.classList.add('sel');
            btn.textContent = d;
            if (!btn.disabled) {
                btn.addEventListener('click', () => {
                    selectedDate = key;
                    rebuildTimeSlots(key);
                    const sd = $('selected-date');
                    sd.hidden = false;
                    const ranges = dayRanges(key);
                    sd.textContent = '🗓 ' + key.slice(5).replace('-', '/') + '(' + weekdayJP(key) + ') を選択中'
                        + (ranges && JSON.stringify(ranges) !== JSON.stringify(DEFAULT_RANGES)
                            ? '・営業時間 ' + ranges.map(r => r[0] + '〜' + r[1]).join('／') : '');
                    renderCal();
                });
            }
            grid.appendChild(btn);
        }
        const trail = (7 - (firstW + lastD) % 7) % 7;
        for (let i = 0; i < trail; i++) grid.appendChild(document.createElement('span'));
    }

    $('cal-prev').addEventListener('click', () => { calMonth.setMonth(calMonth.getMonth() - 1); renderCal(); });
    $('cal-next').addEventListener('click', () => { calMonth.setMonth(calMonth.getMonth() + 1); renderCal(); });
    renderCal();

    // ---- LIFF：LINEの表示名でお名前を自動入力 ----
    let lineName = null;
    try {
        liff.init({ liffId: LIFF_ID }).then(() => {
            if (liff.isLoggedIn() && liff.getContext().type !== 'none') {
                return liff.getProfile().then(p => {
                    lineName = p.displayName;
                    if (!$('name').value) $('name').value = p.displayName;
                });
            }
        }).catch(() => { /* LINE外で開いた時は普通のフォーム */ });
    } catch (e) { /* SDK無し環境 */ }

    // ---- 送信 ----
    $('submit-btn').addEventListener('click', async () => {
        const time = $('time').value;
        const party = $('party').value;
        const name = $('name').value.trim();
        const phone = $('phone').value.trim();

        if (!selectedDate || isBanned(selectedDate)) return flash('form-msg', 'ご来店日をカレンダーから選び直してください', true);
        if (!time) return flash('form-msg', 'ご来店時間を選んでください', true);
        if (!party) return flash('form-msg', '人数を選んでください', true);
        if (!name) return flash('form-msg', 'お名前を入れてください', true);
        if (!/^[0-9]{9,11}$/.test(phone.replace(/[-]/g, ''))) {
            return flash('form-msg', 'お電話番号を半角数字で入れてください', true);
        }

        $('submit-btn').disabled = true;
        $('submit-btn').textContent = '送信中…';

        const record = {
            res_date: selectedDate,
            res_time: time,
            party_size: Number(party),
            name: name,
            phone: phone.replace(/-/g, ''),
            note: $('note').value.trim() || null,
            line_name: lineName,
            status: 'pending'
        };

        try {
            const res = await fetch(SUPABASE_URL + '/rest/v1/reservations', {
                method: 'POST',
                headers: {
                    apikey: SUPABASE_KEY,
                    Authorization: 'Bearer ' + SUPABASE_KEY,
                    'Content-Type': 'application/json',
                    Prefer: 'return=minimal'
                },
                body: JSON.stringify(record)
            });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            $('form').style.display = 'none';
            $('done').style.display = 'block';
            window.scrollTo({ top: 0 });
        } catch (e) {
            $('submit-btn').disabled = false;
            $('submit-btn').textContent = '予約リクエストを送る';
            flash('form-msg', '送信に失敗しました。電波の良い所でもう一度、またはお電話ください', true);
        }
    });

    function flash(text, isErr) {
        const el = $('form-msg');
        el.textContent = text;
        el.className = 'msg ' + (isErr ? 'err' : 'ok');
    }
})();
