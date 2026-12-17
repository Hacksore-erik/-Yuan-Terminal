'use strict';
(() => {
  const SUPABASE_URL = 'https://uncaqoyabwdugjvsioiw.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_yKQNsgo2jyZWTl_eubZXRg_8TBRUU3s';
  const KEYS = { trades: 'yuan-terminal-trades', favorites: 'idea-scanner-favs', settings: 'idea-scanner-settings' };
  const avatarKey = userId => 'yuan-terminal-avatar-' + userId;
  let client, currentUser = null, hydratedUser = null, saveTimer = null, saving = Promise.resolve();
  const activationLocks = new Map();

  const read = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? fallback : v; } catch (_) { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} };
  const localSnapshot = () => ({
    trades: read(KEYS.trades, []),
    favorites: read(KEYS.favorites, []),
    scanner_settings: read(KEYS.settings, { universe: 60, minCandles: 50, maxHistoryAge: 7 })
  });
  const showApp = () => {
    document.documentElement.classList.remove('auth-pending');
    document.body.classList.remove('auth-locked');
    const overlay = document.getElementById('authGate'); if (overlay) overlay.remove();
  };
  const escapeHtml = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function mountGate() {
    if (document.getElementById('authGate')) return;
    const gate = document.createElement('div');
    gate.id = 'authGate';
    gate.className = 'auth-gate';
    gate.innerHTML = `
      <div class="auth-card">
        <div class="auth-brand"><span class="auth-mark">Y<span>·</span></span><div><b>YUAN TERMINAL</b><small>PERSONAL MARKET WORKSPACE</small></div></div>
        <div class="auth-eyebrow">ЛИЧНОЕ ПРОСТРАНСТВО</div>
        <h1 id="authTitle">Войти в аккаунт<span>.</span></h1>
        <p class="auth-lead">Твои сделки, избранное и настройки будут доступны на любом устройстве.</p>
        <form id="authForm" class="auth-form">
          <label>Email<input id="authEmail" type="email" autocomplete="email" placeholder="name@example.com" required></label>
          <label>Пароль<input id="authPassword" type="password" autocomplete="current-password" placeholder="Не менее 6 символов" minlength="6" required></label>
          <button id="authSubmit" class="auth-submit" type="submit">Войти</button>
        </form>
        <div class="auth-error" id="authMessage" role="status"></div>
        <button class="auth-switch" id="authSwitch" type="button">Создать аккаунт</button>
        <div class="auth-security"><span>◈</span> Защищённое подключение · Supabase Auth</div>
      </div>`;
    document.body.appendChild(gate);
    let mode = 'login';
    const title = gate.querySelector('#authTitle'), submit = gate.querySelector('#authSubmit'), sw = gate.querySelector('#authSwitch'), pass = gate.querySelector('#authPassword');
    sw.onclick = () => {
      mode = mode === 'login' ? 'signup' : 'login';
      title.innerHTML = mode === 'signup' ? 'Создать аккаунт<span>.</span>' : 'Войти в аккаунт<span>.</span>';
      submit.textContent = mode === 'signup' ? 'Зарегистрироваться' : 'Войти';
      pass.autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
      sw.textContent = mode === 'signup' ? 'У меня уже есть аккаунт' : 'Создать аккаунт';
      gate.querySelector('#authMessage').textContent = '';
    };
    gate.querySelector('#authForm').onsubmit = async e => {
      e.preventDefault();
      const email = gate.querySelector('#authEmail').value.trim();
      const password = pass.value;
      const msg = gate.querySelector('#authMessage');
      submit.disabled = true; msg.textContent = 'Подключаем аккаунт…'; msg.className = 'auth-error';
      try {
        const result = mode === 'signup'
          ? await client.auth.signUp({ email, password, options: { emailRedirectTo: 'https://hacksore-erik.github.io/-Yuan-Terminal/confirmation.html' } })
          : await client.auth.signInWithPassword({ email, password });
        if (result.error) throw result.error;
        if (mode === 'signup' && !result.data.session) {
          msg.textContent = 'Аккаунт создан. Подтверди email по ссылке из письма, затем вернись сюда и войди.';
          msg.className = 'auth-message success';
        } else if (result.data.session) {
          await activate(result.data.session.user);
        }
      } catch (err) {
        msg.textContent = err.message || 'Не удалось выполнить вход';
        msg.className = 'auth-error';
      } finally { submit.disabled = false; }
    };
  }
  async function activate(user) {
    if (!user) return;
    if (hydratedUser === user.id) { showApp(); mountAccount(); return; }
    if (activationLocks.has(user.id)) return activationLocks.get(user.id);

    const task = (async () => {
      currentUser = user;
      try {
        let { data, error } = await client.from('user_workspace')
          .select('trades,favorites,scanner_settings')
          .eq('user_id', user.id).maybeSingle();
        if (error) throw error;

        if (!data) {
          const local = localSnapshot();
          const { error: insertError } = await client.from('user_workspace')
            .insert({ user_id: user.id, ...local });
          if (insertError && insertError.code !== '23505') throw insertError;

          // Another auth callback/tab may have created the row first.
          if (insertError?.code === '23505') {
            const retry = await client.from('user_workspace')
              .select('trades,favorites,scanner_settings')
              .eq('user_id', user.id).single();
            if (retry.error) throw retry.error;
            data = retry.data;
          } else {
            data = local;
          }
        }

        applyWorkspace(data);
        hydratedUser = user.id;
        showApp();
        mountAccount();
        window.render?.();
        if (typeof window.renderTrades === 'function') window.renderTrades();
        if (typeof window.loadMarket === 'function') window.loadMarket(window.state?.market || 'shares');
      } catch (err) {
        currentUser = null;
        const msg = document.getElementById('authMessage');
        if (msg) {
          msg.textContent = 'Не удалось загрузить облачные данные: ' + (err.message || 'ошибка');
          msg.className = 'auth-error';
        } else {
          mountGate();
          const m = document.getElementById('authMessage');
          if (m) m.textContent = 'Не удалось загрузить облачные данные: ' + (err.message || 'ошибка');
        }
        throw err;
      } finally {
        activationLocks.delete(user.id);
      }
    })();
    activationLocks.set(user.id, task);
    return task;
  }
  function applyWorkspace(data) {
    const trades = Array.isArray(data.trades) ? data.trades : [];
    const favorites = Array.isArray(data.favorites) ? data.favorites : [];
    const settings = { universe: 60, minCandles: 50, maxHistoryAge: 7, ...(data.scanner_settings || {}) };
    write(KEYS.trades, trades); write(KEYS.favorites, favorites); write(KEYS.settings, settings);
    if (window.state) { window.state.trades = trades; window.state.favorites = favorites; }
    if (window.scannerSettings) Object.assign(window.scannerSettings, settings);
    const set = (id, value) => { const el=document.getElementById(id); if(el)el.value=String(value); };
    set('scannerUniverse', settings.universe); set('scannerMinCandles', settings.minCandles); set('scannerMaxAge', settings.maxHistoryAge);
  }
  window.persistWorkspace = function() {
    if (!client || !currentUser || hydratedUser !== currentUser.id) return;
    const snapshot = localSnapshot();
    saving = saving.then(async () => {
      const { error } = await client.from('user_workspace').upsert({ user_id: currentUser.id, ...snapshot, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
      if (error) throw error;
    }).catch(err => { console.error('Cloud sync failed:', err); return false; });
    return saving;
  };
  function scheduleSave() {
    if (!currentUser) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => window.persistWorkspace(), 500);
  }
  function mountAccount() {
    const header = document.querySelector('.topbar');
    let host = header?.querySelector('.top-actions');
    if (!host && header) { host=document.createElement('div'); host.className='top-actions'; header.appendChild(host); }
    if (!host || !currentUser) return;
    let control = document.getElementById('accountControl');
    if (!control) {
      control = document.createElement('div');
      control.id = 'accountControl';
      control.className = 'account-control';
      host.appendChild(control);
    }
    const email = escapeHtml(currentUser.email || 'Пользователь');
    const initial = (currentUser.email || 'U').trim().charAt(0).toUpperCase();
    const savedAvatar = localStorage.getItem(avatarKey(currentUser.id)) || '';
    const avatarMarkup = savedAvatar ? '<img src="' + savedAvatar + '" alt="Аватар">' : escapeHtml(initial);
    const created = currentUser.created_at ? new Date(currentUser.created_at).toLocaleDateString('ru-RU') : '—';
    const snap = localSnapshot();
    control.innerHTML = `
      <button type="button" class="profile-trigger" id="profileTrigger" aria-expanded="false" aria-controls="profilePanel">
        <span class="profile-avatar">${avatarMarkup}</span><span class="profile-trigger-label sr-only">Профиль</span>
      </button>
      <section class="profile-panel" id="profilePanel" hidden>
        <div class="profile-panel-head"><div class="profile-avatar large" id="profileAvatarPreview">${avatarMarkup}</div><div class="profile-identity"><b>Профиль</b><span title="${email}">${email}</span><button type="button" class="profile-upload-link" id="profileChooseAvatar">Изменить фото</button></div><input id="profileAvatarFile" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden></div>
        <div class="profile-status"><i></i><span>Аккаунт подключён</span><small>Облачная синхронизация</small></div>
        <div class="profile-details">
          <div><span>Дата регистрации</span><b>${created}</b></div>
          <div><span>Сделки в журнале</span><b id="profileTradesCount">${snap.trades.length}</b></div>
          <div><span>Избранные инструменты</span><b id="profileFavoritesCount">${snap.favorites.length}</b></div>
        </div>
        <div class="profile-panel-actions">
          <button type="button" class="profile-secondary" id="profileSync">Синхронизировать данные</button>
          <button type="button" class="profile-signout" id="accountSignOut">Выйти из аккаунта</button>
        </div>
        <div class="profile-feedback" id="profileFeedback" role="status"></div>
      </section>`;
    const trigger = control.querySelector('#profileTrigger');
    const panel = control.querySelector('#profilePanel');
    const avatarInput = control.querySelector('#profileAvatarFile');
    control.querySelector('#profileChooseAvatar').onclick = () => avatarInput.click();
    avatarInput.onchange = () => {
      const file = avatarInput.files?.[0];
      if (!file) return;
      const feedback = control.querySelector('#profileFeedback');
      if (!file.type.startsWith('image/')) { feedback.textContent = 'Выбери файл изображения.'; return; }
      if (file.size > 8 * 1024 * 1024) { feedback.textContent = 'Размер фото должен быть до 8 МБ.'; return; }
      const reader = new FileReader();
      reader.onload = () => {
        const image = new Image();
        image.onload = () => {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, 320 / Math.max(image.width, image.height));
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
          const data = canvas.toDataURL('image/jpeg', 0.84);
          try {
            localStorage.setItem(avatarKey(currentUser.id), data);
            const markup = '<img src="' + data + '" alt="Аватар">';
            control.querySelectorAll('.profile-avatar').forEach(el => { el.innerHTML = markup; });
            feedback.textContent = 'Фото профиля обновлено на этом устройстве.';
          } catch (_) { feedback.textContent = 'Не удалось сохранить фото. Попробуй изображение поменьше.'; }
        };
        image.onerror = () => { feedback.textContent = 'Не удалось прочитать изображение.'; };
        image.src = reader.result;
      };
      reader.onerror = () => { feedback.textContent = 'Ошибка загрузки фото.'; };
      reader.readAsDataURL(file);
    };
    trigger.onclick = () => {
      const open = panel.hidden;
      panel.hidden = !open;
      trigger.setAttribute('aria-expanded', String(open));
    };
    control.querySelector('#profileSync').onclick = async () => {
      const btn = control.querySelector('#profileSync');
      const feedback = control.querySelector('#profileFeedback');
      btn.disabled = true; feedback.textContent = 'Синхронизируем…';
      try {
        await window.persistWorkspace();
        feedback.textContent = 'Данные синхронизированы';
        control.querySelector('#profileTradesCount').textContent = localSnapshot().trades.length;
        control.querySelector('#profileFavoritesCount').textContent = localSnapshot().favorites.length;
      } catch (err) {
        feedback.textContent = 'Ошибка синхронизации: ' + (err.message || 'повтори попытку');
      } finally { btn.disabled = false; }
    };
    control.querySelector('#accountSignOut').onclick = async () => {
      const b=control.querySelector('#accountSignOut');
      const feedback=control.querySelector('#profileFeedback');
      b.disabled=true; feedback.textContent='Сохраняем данные перед выходом…';
      const saved = await window.persistWorkspace();
      if (saved === false) { b.disabled=false; feedback.textContent='Не удалось синхронизировать данные. Проверь подключение.'; return; }
      await client.auth.signOut();
      [KEYS.trades,KEYS.favorites,KEYS.settings].forEach(k => localStorage.removeItem(k));
      currentUser=null; hydratedUser=null; document.documentElement.classList.add('auth-pending'); mountGate();
    };
    if (!control.dataset.outsideBound) {
      document.addEventListener('click', e => {
        if (!control.contains(e.target)) {
          const p=control.querySelector('#profilePanel'), t=control.querySelector('#profileTrigger');
          if(p && !p.hidden){p.hidden=true;t?.setAttribute('aria-expanded','false');}
        }
      });
      control.dataset.outsideBound='1';
    }
  }
  window.addEventListener('storage', e => { if ([KEYS.trades,KEYS.favorites,KEYS.settings].includes(e.key)) scheduleSave(); });
  document.addEventListener('DOMContentLoaded', async () => {
    try {
      if (!window.supabase || !window.supabase.createClient) throw new Error('Не удалось загрузить библиотеку авторизации. Проверь подключение к интернету.');
      client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      window.supabaseClient = client;
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      if (data.session) await activate(data.session.user);
      else mountGate();
      client.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_IN' && session?.user && hydratedUser !== session.user.id) setTimeout(() => activate(session.user).catch(()=>{}), 0);
        if (event === 'SIGNED_OUT') { currentUser=null; hydratedUser=null; document.documentElement.classList.add('auth-pending'); mountGate(); }
      });
    } catch (err) {
      mountGate();
      const msg=document.getElementById('authMessage');
      if(msg){msg.textContent=err.message||'Ошибка подключения';msg.className='auth-error';}
    }
  });
})();