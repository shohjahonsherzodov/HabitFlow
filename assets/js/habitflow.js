const EMOJIS = ['📚', '🏃', '💧', '🧘', '💪', '🎯', '✍️', '🌱', '🍎', '😴', '🎨', '💰', '🧹', '🎵', '🧠', '☀️', '🚴', '🤸', '🏊', '🎮'];
const COLORS = ['#a78bfa', '#f472b6', '#34d399', '#fbbf24', '#60a5fa', '#fb923c', '#e879f9', '#4ade80', '#f87171', '#38bdf8'];
const WDAYS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];
const GOOGLE_CLIENT_ID = (document.querySelector('meta[name="google-client-id"]')?.content || 'YOUR_GOOGLE_CLIENT_ID').trim();

let habits = [];
let editId = null;
let selEmoji = EMOJIS[0];
let selColor = COLORS[0];
let activeCat = 'all';
let currentUser = null;
let barCI = null, lineCI = null;

function today() { return new Date().toISOString().slice(0, 10) }
function daysAgo(n) { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10) }
function dateStr(ds) { return new Date(ds).toLocaleDateString('uz-UZ', { month: 'short', day: 'numeric', year: 'numeric' }) }
function skey(k) { return 'hf4_' + (currentUser ? currentUser.id : 'demo') + '_' + k }
function saveH() { localStorage.setItem(skey('habits'), JSON.stringify(habits)) }
function loadH() { try { habits = JSON.parse(localStorage.getItem(skey('habits')) || '[]') } catch { habits = [] } }

function toast(msg) {
  const w = document.getElementById('toastWrap');
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg; w.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300) }, 2200);
}

function openAuth() { document.getElementById('authModal').classList.add('open') }
function closeAuth() { document.getElementById('authModal').classList.remove('open') }

function loginGoogle() {
  if (!window.google) {
    toast('⚠️ Google xizmatini yuklab bo\'lmadi. Internet va reklamalarni bloklashni tekshiring.');
    return;
  }
  if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID === 'YOUR_GOOGLE_CLIENT_ID') {
    toast('⚙️ Google sozlanmagan: Client ID ni o\'rnating.');
    return;
  }
  if (window.google && GOOGLE_CLIENT_ID && GOOGLE_CLIENT_ID !== 'YOUR_GOOGLE_CLIENT_ID') {
    try {
      google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleCredentialResponse
      });
      // Render a one-time button if needed
      const c = document.getElementById('g-btn-container');
      if (c && c.childElementCount === 0) {
        google.accounts.id.renderButton(c, { theme: 'outline', size: 'large', type: 'standard', text: 'signin_with' });
      }
      google.accounts.id.prompt((notification) => {
        if (notification && notification.isNotDisplayed()) {
          const reason = notification.getNotDisplayedReason && notification.getNotDisplayedReason();
          if (reason) toast('⚠️ Google oynasi ko\'rsatilmadi: ' + reason);
        } else if (notification && notification.isSkippedMoment && notification.isSkippedMoment()) {
          const reason = notification.getSkippedReason && notification.getSkippedReason();
          if (reason) toast('ℹ️ Google oynasi o\'tkazib yuborildi: ' + reason);
        } else if (notification && notification.isDismissedMoment && notification.isDismissedMoment()) {
          const reason = notification.getDismissedReason && notification.getDismissedReason();
          if (reason) toast('ℹ️ Google oynasi yopildi: ' + reason);
        }
      });
      return;
    } catch {}
  }
  // Fallback: local random user (dev only)
  const names = ['Asilbek Karimov', 'Malika Norova', 'Jasur Yusupov', 'Dilnoza Rahimova', 'Bobur Toshmatov'];
  const emails = ['asilbek@gmail.com', 'malika@gmail.com', 'jasur@gmail.com', 'dilnoza@gmail.com', 'bobur@gmail.com'];
  const i = Math.floor(Math.random() * names.length);
  const user = { id: 'g_' + Date.now(), name: names[i], email: emails[i], avatar: names[i].split(' ').map(n => n[0]).join('') };
  localStorage.setItem('hf4_lastUser', JSON.stringify(user));
  doLogin(user);
}

function loginDemo() {
  doLogin({ id: 'demo', name: 'Demo Foydalanuvchi', email: 'demo@habitflow.uz', avatar: 'D' });
}

function handleCredentialResponse(resp) {
  try {
    const payload = parseJwt(resp.credential);
    const name = payload.name || payload.given_name || 'Foydalanuvchi';
    const email = payload.email || '';
    const avatar = (name || 'U').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
    console.log('[Google] credential payload:', { sub: payload.sub, name, email });
    const user = { id: 'g_' + (payload.sub || Date.now()), name, email, avatar };
    localStorage.setItem('hf4_lastUser', JSON.stringify(user));
    doLogin(user);
  } catch {
    toast('⚠️ Google bilan kirishda xatolik');
  }
}

function parseJwt(token) {
  const base64Url = token.split('.')[1];
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
    return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
  }).join(''));
  return JSON.parse(jsonPayload);
}

function doLogin(user) {
  currentUser = user;
  localStorage.setItem('hf4_session', JSON.stringify(user));
  document.getElementById('userAvatar').textContent = user.avatar || user.name[0];
  document.getElementById('profAvatar').textContent = user.avatar || user.name[0];
  document.getElementById('profName').textContent = user.name;
  document.getElementById('profEmail').textContent = user.email;
  document.getElementById('greetText').textContent = 'Salom, ' + user.name.split(' ')[0] + '! 👋';
  closeAuth();
  loadH();
  // Only pre-seed for demo account. Google users start with zero habits.
  if (user.id === 'demo' && !habits.length) seedDemo();
  document.getElementById('landing').classList.add('hidden');
  document.getElementById('app').classList.add('visible');
  render();
  toast('👋 Xush kelibsiz, ' + user.name.split(' ')[0] + '!');
}

function logout() {
  if (!confirm('Chiqmoqchimisiz?')) return;
  localStorage.removeItem('hf4_session');
  currentUser = null; habits = [];
  document.getElementById('app').classList.remove('visible');
  document.getElementById('landing').classList.remove('hidden');
  // reset nav
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('nav-home').classList.add('active');
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-home').classList.add('active');
  toast('👋 Chiqildi');
}

function seedDemo() {
  const demo = [
    { id: 's1', name: "Kitob o'qish", emoji: '📚', color: '#a78bfa', cat: "o'qish", freq: 'Kunlik 1x', streak: 0, logs: [], created: daysAgo(29), startDate: daysAgo(29) },
    { id: 's2', name: 'Yugurish', emoji: '🏃', color: '#34d399', cat: 'sport', freq: 'Kunlik 1x', streak: 0, logs: [], created: daysAgo(29), startDate: daysAgo(29) },
    { id: 's3', name: 'Suv ichish', emoji: '💧', color: '#60a5fa', cat: "sog'liq", freq: 'Kunlik 3x', streak: 0, logs: [], created: daysAgo(29), startDate: daysAgo(29) },
    { id: 's4', name: 'Meditatsiya', emoji: '🧘', color: '#f472b6', cat: 'ruhiy', freq: 'Kunlik 1x', streak: 0, logs: [], created: daysAgo(29), startDate: daysAgo(29) },
  ];
  demo.forEach(h => {
    for (let i = 29; i >= 0; i--) { if (Math.random() > .28) h.logs.push(daysAgo(i)); }
    let s = 0; for (let i = 0; i < 7; i++) { if (h.logs.includes(daysAgo(i))) s++; else break; } h.streak = s;
  });
  habits = demo; saveH();
}

// Modal
function openModal(id) {
  editId = id || null;
  const isEdit = !!id;
  const editSVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>';
  const addSVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
  document.getElementById('modalTitle').innerHTML = (isEdit ? editSVG + ' Tahrirlash' : addSVG + " Yangi odat");
  if (isEdit) {
    const h = habits.find(x => x.id === id);
    if (!h) return;
    document.getElementById('inpName').value = h.name;
    document.getElementById('inpCat').value = h.cat;
    document.getElementById('inpFreq').value = h.freq;
    document.getElementById('inpStart').value = h.startDate || h.created || today();
    selEmoji = h.emoji; selColor = h.color;
  } else {
    document.getElementById('inpName').value = '';
    document.getElementById('inpStart').value = today();
    selEmoji = EMOJIS[0]; selColor = COLORS[0];
  }
  buildEP(); buildCP();
  document.getElementById('modalOv').classList.add('open');
  setTimeout(() => document.getElementById('inpName').focus(), 80);
}
function closeModal() { document.getElementById('modalOv').classList.remove('open'); editId = null }
function buildEP() { document.getElementById('emojiPick').innerHTML = EMOJIS.map(e => `<div class="ep${e === selEmoji ? ' sel' : ''}" onclick="pickE('${e}')">${e}</div>`).join('') }
function buildCP() { document.getElementById('colorPick').innerHTML = COLORS.map(c => `<div class="cp${c === selColor ? ' sel' : ''}" style="background:${c}" onclick="pickC('${c}')"></div>`).join('') }
function pickE(e) { selEmoji = e; buildEP() }
function pickC(c) { selColor = c; buildCP() }

function saveHabit() {
  const name = document.getElementById('inpName').value.trim();
  if (!name) { toast('⚠️ Ism kiriting'); document.getElementById('inpName').focus(); return }
  const cat = document.getElementById('inpCat').value;
  const freq = document.getElementById('inpFreq').value;
  const startDate = document.getElementById('inpStart').value || today();
  if (editId) {
    const idx = habits.findIndex(x => x.id === editId);
    if (idx !== -1) Object.assign(habits[idx], { name, cat, freq, emoji: selEmoji, color: selColor, startDate });
    toast('✅ Yangilandi');
  } else {
    habits.push({ id: Date.now() + '_' + Math.random().toString(36).slice(2, 5), name, cat, freq, emoji: selEmoji, color: selColor, streak: 0, logs: [], created: today(), startDate });
    toast('🎉 Yangi odat qo\'shildi!');
  }
  saveH(); closeModal(); render();
}

// DELETE — fixed with proper splice
function deleteHabit(id) {
  if (!confirm('Bu odatni o\'chirishni tasdiqlaysizmi?')) return;
  const idx = habits.findIndex(h => h.id === id);
  if (idx !== -1) {
    habits.splice(idx, 1);
    saveH(); render();
    toast('🗑 O\'chirildi');
  }
}

function toggleToday(id) {
  const h = habits.find(x => x.id === id);
  if (!h) return;
  const t = today();
  const idx = h.logs.indexOf(t);
  if (idx >= 0) { h.logs.splice(idx, 1); if (h.streak > 0) h.streak--; toast('↩ Bekor qilindi') }
  else { h.logs.push(t); h.streak++; toast('🔥 Bajarildi! Streak: ' + h.streak) }
  saveH(); render();
}

function clearAll() {
  if (!confirm('Barcha odatlar va tarix o\'chiriladi?')) return;
  habits = []; saveH(); render(); toast('🗑 Tozalandi');
}

function getWeekDots(h) {
  const arr = []; const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    const ds = d.toISOString().slice(0, 10);
    arr.push({ ds, label: WDAYS[d.getDay() === 0 ? 6 : d.getDay() - 1], done: h.logs.includes(ds), isToday: ds === today() });
  }
  return arr;
}

function render() {
  const now = new Date();
  document.getElementById('topDate').textContent = now.toLocaleDateString('uz-UZ', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  document.getElementById('dateLabel').textContent = now.toLocaleDateString('uz-UZ', { month: 'short', day: 'numeric' });
  const t = today();
  const doneToday = habits.filter(h => h.logs.includes(t)).length;
  const maxStreak = habits.length ? Math.max(...habits.map(h => h.streak)) : 0;
  const rate = habits.length ? Math.round(doneToday / habits.length * 100) : 0;

  document.getElementById('statsGrid').innerHTML = `
    <div class="sc"><div class="sc-icon" style="background:rgba(167,139,250,.12)">📋</div><div class="sc-val" style="color:var(--accent)">${habits.length}</div><div class="sc-lbl">Jami odatlar</div></div>
    <div class="sc"><div class="sc-icon" style="background:rgba(52,211,153,.12)">✅</div><div class="sc-val" style="color:var(--a3)">${doneToday}<span style="font-size:1rem;color:var(--text2)">/${habits.length}</span></div><div class="sc-lbl">Bugun bajarildi</div></div>
    <div class="sc"><div class="sc-icon" style="background:rgba(251,191,36,.12)">🔥</div><div class="sc-val" style="color:var(--a4)">${maxStreak}</div><div class="sc-lbl">Eng uzun streak</div></div>
    <div class="sc"><div class="sc-icon" style="background:rgba(96,165,250,.12)">📊</div><div class="sc-val" style="color:var(--a5)">${rate}%</div><div class="sc-lbl">Bugungi foiz</div></div>`;

  // Categories — use Array.from to avoid quote issues
  const cats = ['all', ...Array.from(new Set(habits.map(h => h.cat)))];
  document.getElementById('catBar').innerHTML = cats.map(c => {
    const label = c === 'all' ? '✦ Barchasi' : c.charAt(0).toUpperCase() + c.slice(1);
    const active = c === activeCat ? ' active' : '';
    return '<button class="cpill' + active + '" onclick="setCat(\'' + c + '\')">' + label + '</button>';
  }).join('');

  const filtered = activeCat === 'all' ? habits : habits.filter(h => h.cat === activeCat);
  document.getElementById('habitCount').textContent = filtered.length + ' ta';
  const doneF = filtered.filter(h => h.logs.includes(t)).length;
  document.getElementById('progressText').textContent = filtered.length ? doneF + '/' + filtered.length + ' bajarildi' : '';

  const list = document.getElementById('habitsList');
  if (!filtered.length) {
    list.innerHTML = '<div class="empty"><div class="empty-icon">' + (activeCat === 'all' ? '🌱' : '🔍') + '</div><h3>' + (activeCat === 'all' ? "Hali odat yo'q" : "Bu kategoriyada odat yo'q") + '</h3><p>' + (activeCat === 'all' ? 'Yuqoridagi <b>Yangi odat</b> tugmasini bosing.' : 'Boshqa kategoriyani tanlang yoki yangi odat qo\'shing.') + '</p></div>';
  } else {
    list.innerHTML = filtered.map(h => {
      const isDone = h.logs.includes(t);
      const week = getWeekDots(h);
      const wdots = week.map(w => '<div class="wd' + (w.done ? ' done' : '') + (w.isToday ? ' today' : '') + '" title="' + w.label + '">' + w.label[0] + '</div>').join('');
      const sd = h.startDate || h.created || today();
      const days = Math.max(1, Math.round((Date.now() - new Date(sd)) / 86400000) + 1);
      const pct = Math.min(100, Math.round(h.logs.length / days * 100));
      const sdFmt = new Date(sd).toLocaleDateString('uz-UZ', { month: 'short', day: 'numeric', year: 'numeric' });
      const checkBtn = '<button class="btn-check' + (isDone ? ' checked' : '') + '" onclick="toggleToday(\'' + h.id + '\')" title="' + (isDone ? 'Bekor' : 'Bajardim') + '">' + (isDone ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>' : '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/></svg>') + '</button>';
      const editBtn = '<button class="bico" onclick="openModal(\'' + h.id + '\')" title="Tahrirlash"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>';
      const delBtn = '<button class="bico del" onclick="deleteHabit(\'' + h.id + '\')" title="O\'chirish"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg></button>';
      return '<div class="hcard' + (isDone ? ' done' : '') + '"><div class="hcard-ico" style="background:' + h.color + '15"><div class="hcard-glow" style="background:' + h.color + '"></div>' + h.emoji + '</div><div class="hcard-body"><div class="hcard-name">' + h.name + '</div><div class="hcard-meta"><span class="badge bs">🔥 ' + h.streak + '</span><span class="badge bf">' + h.freq + '</span><span class="badge bc">' + h.cat + '</span></div><div class="hcard-week">' + wdots + '</div><div class="hcard-prog"><div class="hcard-prog-fill" style="width:' + pct + '%;background:' + h.color + '"></div></div><div class="hcard-start">📅 Boshlangan: ' + sdFmt + ' · Umumiy: ' + pct + '%</div></div><div class="hcard-actions">' + checkBtn + editBtn + delBtn + '</div></div>';
    }).join('');
  }

  // Heatmap
  document.getElementById('heatmap').innerHTML = Array.from({ length: 30 }, (_, i) => {
    const ds = daysAgo(29 - i);
    const cnt = habits.filter(h => h.logs.includes(ds)).length;
    const p = habits.length ? cnt / habits.length : 0;
    let l = 0; if (p > 0) l = 1; if (p >= .35) l = 2; if (p >= .65) l = 3; if (p >= .95) l = 4;
    return '<div class="hm' + (l ? ' l' + l : '') + '" title="' + new Date(ds).toLocaleDateString('uz-UZ', { month: 'short', day: 'numeric' }) + ': ' + cnt + '/' + (habits.length || 0) + '"></div>';
  }).join('');
}

function setCat(c) { activeCat = c; render() }

function showPage(id, btn) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('page-' + id).classList.add('active');
  if (btn) btn.classList.add('active');
  if (id === 'report') renderReport();
}

function renderReport() {
  if (!habits.length) {
    document.getElementById('reportRange').textContent = dateStr(today());
    document.getElementById('rptStats').innerHTML = '';
    document.getElementById('bestHabitCard').innerHTML = '';
    const b = document.getElementById('barChart')?.getContext?.('2d');
    if (barCI) { barCI.destroy(); barCI = null }
    if (lineCI) { lineCI.destroy(); lineCI = null }
    document.getElementById('rptTbody').innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text2);padding:18px 0">Hali odatlar yo‘q — hisobotlar 1-kundan boshlanadi.</td></tr>';
    return;
  }

  // Determine start from first habit's start/created, cap to 30 days
  const minStart = new Date(Math.min(...habits.map(h => new Date(h.startDate || h.created || today()).getTime())));
  const nowD = new Date();
  nowD.setHours(0, 0, 0, 0);
  const daysSpan = Math.max(1, Math.min(30, Math.floor((nowD - minStart) / 86400000) + 1));

  const now = new Date();
  const from = new Date(now); from.setDate(from.getDate() - (daysSpan - 1));
  document.getElementById('reportRange').textContent = dateStr(from.toISOString().slice(0, 10)) + ' — ' + dateStr(today());

  const days = [];
  for (let i = daysSpan - 1; i >= 0; i--) {
    const ds = daysAgo(i);
    const d = new Date(ds);
    const cnt = habits.filter(h => h.logs.includes(ds)).length;
    const total = habits.length;
    const pct = total ? Math.round(cnt / total * 100) : 0;
    days.push({ ds, d, cnt, total, pct, label: i === 0 ? 'Bugun' : d.getDate() + '' });
  }

  const totD = days.reduce((a, d) => a + d.cnt, 0);
  const totP = days.reduce((a, d) => a + d.total, 0);
  const oPct = totP ? Math.round(totD / totP * 100) : 0;
  const actD = days.filter(d => d.cnt > 0).length;
  const mxS = habits.length ? Math.max(...habits.map(h => h.streak)) : 0;
  const avg = habits.length ? (Math.round(totD / days.length * 10) / 10) : 0;

  document.getElementById('rptStats').innerHTML = `
    <div class="rst"><div class="rst-val" style="color:var(--accent)">${oPct}%</div><div class="rst-lbl">Umumiy foiz</div></div>
    <div class="rst"><div class="rst-val" style="color:var(--a3)">${actD}</div><div class="rst-lbl">Faol kunlar</div></div>
    <div class="rst"><div class="rst-val" style="color:var(--a4)">${mxS}</div><div class="rst-lbl">Eng streak</div></div>
    <div class="rst"><div class="rst-val" style="color:var(--a5)">${totD}</div><div class="rst-lbl">Jami bajarildi</div></div>
    <div class="rst"><div class="rst-val" style="color:var(--a2)">${avg}</div><div class="rst-lbl">Kun o'rtachasi</div></div>`;

  if (barCI) { barCI.destroy(); barCI = null }
  const bC = document.getElementById('barChart').getContext('2d');
  barCI = new Chart(bC, { type: 'bar', data: { labels: days.map(d => d.label), datasets: [{ label: 'Bajarilgan', data: days.map(d => d.cnt), backgroundColor: days.map(d => d.pct >= 80 ? 'rgba(52,211,153,.75)' : d.pct >= 50 ? 'rgba(167,139,250,.7)' : d.pct >= 20 ? 'rgba(251,191,36,.65)' : d.cnt > 0 ? 'rgba(248,113,113,.5)' : 'rgba(28,28,38,.5)'), borderRadius: 5, borderSkipped: false }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => `${ctx.raw} ta (${days[ctx.dataIndex].pct}%)` } } }, scales: { x: { grid: { color: 'rgba(255,255,255,.04)' }, ticks: { color: '#6a6888', font: { size: 9 }, maxTicksLimit: 15 } }, y: { grid: { color: 'rgba(255,255,255,.04)' }, ticks: { color: '#6a6888', font: { size: 10 }, stepSize: 1 }, beginAtZero: true } } } });

  const pcts = days.map(d => d.pct);
  const mav = pcts.map((_, i) => { const sl = pcts.slice(Math.max(0, i - 6), i + 1); return Math.round(sl.reduce((a, b) => a + b, 0) / sl.length) });
  if (lineCI) { lineCI.destroy(); lineCI = null }
  const lC = document.getElementById('lineChart').getContext('2d');
  const grd = lC.createLinearGradient(0, 0, 0, 210); grd.addColorStop(0, 'rgba(167,139,250,.2)'); grd.addColorStop(1, 'rgba(167,139,250,0)');
  lineCI = new Chart(lC, { type: 'line', data: { labels: days.map(d => d.label), datasets: [{ label: 'Kunlik foiz (%)', data: pcts, borderColor: 'rgba(167,139,250,.7)', backgroundColor: grd, tension: .35, pointRadius: 2, pointHoverRadius: 4, fill: true, borderWidth: 1.5 }, { label: "7-kunlik o'rtacha", data: mav, borderColor: 'rgba(244,114,182,.9)', backgroundColor: 'transparent', tension: .4, pointRadius: 0, borderWidth: 2, borderDash: [4, 3] }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#9e99bc', font: { size: 11 }, boxWidth: 10, padding: 12 } } }, scales: { x: { grid: { color: 'rgba(255,255,255,.04)' }, ticks: { color: '#6a6888', font: { size: 9 }, maxTicksLimit: 15 } }, y: { grid: { color: 'rgba(255,255,255,.04)' }, ticks: { color: '#6a6888', font: { size: 10 }, callback: v => v + '%' }, min: 0, max: 100 } } } });

  let bestH = null;
  if (habits.length) { const sc = habits.map(h => ({ ...h, score: h.logs.filter(l => l >= daysAgo(29)).length })); bestH = sc.sort((a, b) => b.score - a.score)[0] }
  document.getElementById('bestHabitCard').innerHTML = bestH ? `<div class="best-card"><div style="font-size:2.1rem">${bestH.emoji}</div><div><div class="best-badge">⭐ Eng yaxshi odat</div><div style="font-family:'Syne',sans-serif;font-size:1rem;font-weight:800">${bestH.name}</div><div style="font-size:11px;color:var(--text2);margin-top:3px">${bestH.score} marta · 🔥 ${bestH.streak} streak · ${bestH.cat}</div></div></div>` : '';

  const topD = days.reduce((a, b) => b.pct > a.pct ? b : a, days[0]);
  const wdn = ['Yak', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];
  const bwd = Array(7).fill(null).map(() => ({ done: 0, total: 0 }));
  days.forEach(d => { const wd = d.d.getDay(); bwd[wd].total += d.total; bwd[wd].done += d.cnt });
  const bestWD = bwd.reduce((best, v, i) => { const p = v.total ? v.done / v.total : 0; const bp = best.total ? best.done / best.total : 0; return p > bp ? { ...v, i } : best }, { done: 0, total: 1, i: 1 });

  document.getElementById('insightsGrid').innerHTML = `
    <div class="ins-card"><div class="ins-ico">🏆</div><div class="ins-title">Eng yaxshi kun</div><div class="ins-val" style="color:var(--a4)">${topD.pct}%</div><div class="ins-sub">${new Date(topD.ds).toLocaleDateString('uz-UZ', { month: 'long', day: 'numeric' })} — ${topD.cnt} ta odat</div></div>
    <div class="ins-card"><div class="ins-ico">📅</div><div class="ins-title">Faol hafta kuni</div><div class="ins-val" style="color:var(--accent)">${wdn[bestWD.i]}</div><div class="ins-sub">${wdn[bestWD.i]} kunlari o'rtacha ${bestWD.total ? Math.round(bestWD.done / bestWD.total * 100) : 0}% bajariladi</div></div>
    <div class="ins-card"><div class="ins-ico">📈</div><div class="ins-title">Konsistentlik</div><div class="ins-val" style="color:var(--a3)">${actD}/30</div><div class="ins-sub">30 kundan ${actD}tasida kamida 1 odat bajarildi</div></div>`;

  document.getElementById('rptTbody').innerHTML = days.slice().reverse().map((d, i) => {
    const dn = 30 - i;
    const clr = d.pct >= 80 ? 'var(--a3)' : d.pct >= 50 ? 'var(--accent)' : d.pct >= 20 ? 'var(--a4)' : 'var(--a2)';
    const hd = habits.map(h => '<div class="hdot' + (h.logs.includes(d.ds) ? ' done' : ' miss') + '" title="' + h.name + '">' + h.emoji + '</div>').join('');
    return '<tr><td><div class="day-num">#' + dn + '</div></td><td><div style="font-weight:600;font-size:12px">' + d.d.toLocaleDateString('uz-UZ', { month: 'long', day: 'numeric', year: 'numeric' }) + '</div><div style="font-size:10px;color:var(--text2)">' + d.d.toLocaleDateString('uz-UZ', { weekday: 'short' }) + '</div></td><td><span style="font-family:Syne,sans-serif;font-weight:700;font-size:13px">' + d.cnt + '</span><span style="font-size:11px;color:var(--text2)">/' + (d.total || 0) + '</span></td><td><div class="rate-bar-wrap"><div class="rbar-bg"><div class="rbar-fill" style="width:' + d.pct + '%;background:' + clr + '"></div></div><span class="rpct" style="color:' + clr + '">' + d.pct + '%</span></div></td><td><div class="hdots">' + (hd || '—') + '</div></td></tr>';
  }).join('');
}

// Init
document.getElementById('modalOv').addEventListener('click', function (e) { if (e.target === this) closeModal() });
document.getElementById('authModal').addEventListener('click', function (e) { if (e.target === this) closeAuth() });

const sess = localStorage.getItem('hf4_session');
if (sess) { try { doLogin(JSON.parse(sess)) } catch { localStorage.removeItem('hf4_session') } }

