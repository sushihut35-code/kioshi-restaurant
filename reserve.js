// きよし 席ご予約フォーム（LIFF / Supabase）
(function () {
    const LIFF_ID = '2013215351-J5QBq1Is';
    const SUPABASE_URL = 'https://rucdviaspxfhlwvpvmyn.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_bssSANLfkLKEkHkJs-hong_ZNdjsU-8';

    const $ = id => document.getElementById(id);
    const TIME_SLOTS = ['11:00', '11:30', '12:00', '12:30', '13:00', '13:30', '14:00', '14:30',
        '17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30'];

    function toISO(d) {
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0');
    }

    // ---- 選択肢の組み立て ----
    TIME_SLOTS.forEach(t => {
        const o = document.createElement('option');
        o.value = t; o.textContent = t;
        $('time').appendChild(o);
    });
    for (let n = 1; n <= 12; n++) {
        const o = document.createElement('option');
        o.value = n; o.textContent = n + '名';
        $('party').appendChild(o);
    }

    // ---- 締め切りの日（今日以前・火曜・臨時休業） ----
    const dateInput = $('date');
    dateInput.min = toISO(new Date());

    let closedSet = new Set();
    fetch(SUPABASE_URL + '/rest/v1/closed_days?select=day', {
        headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
    })
        .then(r => r.json())
        .then(rows => { closedSet = new Set((rows || []).map(r => r.day)); checkDate(); })
        .catch(() => { /* 取得失敗時は火曜だけ弾く */ });

    function isBanned(dayStr) {
        if (!dayStr) return false;
        if (closedSet.has(dayStr)) return true;                       // 臨時休業（塗った日）
        const [y, m, d] = dayStr.split('-').map(Number);
        return new Date(y, m - 1, d).getDay() === 2;                  // 毎週火曜定休
    }
    function checkDate() {
        const v = dateInput.value;
        if (!v) return;
        if (isBanned(v)) {
            flash('form-msg', v + ' はお休みを頂いております。別の日をお選びください', true);
            dateInput.value = '';
        }
    }
    dateInput.addEventListener('change', checkDate);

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
        const date = dateInput.value;
        const time = $('time').value;
        const party = $('party').value;
        const name = $('name').value.trim();
        const phone = $('phone').value.trim();

        if (!date) return flash('form-msg', 'ご来店日を選んでください', true);
        if (isBanned(date)) return flash('form-msg', 'その日はお休みを頂いております', true);
        if (!time) return flash('form-msg', 'ご来店時間を選んでください', true);
        if (!party) return flash('form-msg', '人数を選んでください', true);
        if (!name) return flash('form-msg', 'お名前を入れてください', true);
        if (!/^[0-9]{9,11}$/.test(phone.replace(/[-]/g, ''))) {
            return flash('form-msg', 'お電話番号を半角数字で入れてください', true);
        }

        $('submit-btn').disabled = true;
        $('submit-btn').textContent = '送信中…';

        const record = {
            res_date: date,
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
