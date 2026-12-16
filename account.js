/* refs. — personal accounts (Supabase): Google sign-in, favorites, private refs. Does nothing until config.js is filled in. */
(() => {
  const C = window.REFS_CONFIG || {}, configured = !!(C.supabaseUrl && C.supabaseKey);
  let sb = null, wired = () => {};
  const A = { configured, apple: !configured || !!C.apple, pro: false, user: null, favs: new Map(), mine: [], LIMIT: 50, onChange(f) { wired = f; } };
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  const row = r => ({ id: r.id, url: r.url, title: r.title, description: r.description, type: r.type, stack: r.stack, tags: r.tags, note: r.note, image: r.image });

  async function setUser(u) {
    if (!u) { A.user = null; A.favs = new Map(); A.mine = []; return; }
    const m = u.user_metadata || {};
    const [f, r] = await Promise.all([sb.from('favorites').select('ref_id,created_at'), sb.from('user_refs').select('*')]);
    A.favs = new Map(ok(f).map(x => [x.ref_id, Date.parse(x.created_at)]));
    A.mine = ok(r).map(({ user_id, created_at, ...x }) => ({ ...x, createdAt: Date.parse(created_at) }));
    A.user = { id: u.id, email: u.email || '', name: m.full_name || m.name || (u.email || '').split('@')[0], avatar: /^https:\/\//.test(m.avatar_url || '') ? m.avatar_url : '' };
  }
  A.ready = (async () => {
    if (!configured) return;
    await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/supabase-2.120.1.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { flowType: 'pkce' } });
    const { data } = await sb.auth.getSession();
    const back = sessionStorage.getItem('refs.back'); sessionStorage.removeItem('refs.back');
    if (data.session && back) history.replaceState(null, '', location.pathname + back);
    await setUser(data.session && data.session.user);
    sb.auth.onAuthStateChange((ev, s) => {
      const id = s && s.user ? s.user.id : null;
      if (ev === 'INITIAL_SESSION' || id === (A.user && A.user.id)) return;
      setTimeout(() => setUser(s && s.user).then(() => wired(), () => wired('error')), 0);   // outside the auth lock
    });
  })().catch(e => { console.error('accounts', e); A.failed = true; });

  A.signIn = async (provider = 'google') => {
    try { sessionStorage.setItem('refs.back', location.search + location.hash); } catch (e) {}
    ok(await sb.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + location.pathname } }));
  };
  // passwordless email: the letter carries a link and a code, either one signs the person in
  A.sendCode = async email => { ok(await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } })); };
  A.verifyCode = async (email, token) => { ok(await sb.auth.verifyOtp({ email, token, type: 'email' })); };
  A.joinWaitlist = async (email, plan) => { const { error } = await sb.from('waitlist').insert({ email: email.toLowerCase(), plan }); if (error && error.code !== '23505') throw error; };
  A.signOut = async () => { ok(await sb.auth.signOut({ scope: 'local' })); };
  A.setFav = async (id, on) => {
    const had = A.favs.get(id); on ? A.favs.set(id, Date.now()) : A.favs.delete(id);
    try { ok(on ? await sb.from('favorites').insert({ ref_id: id }) : await sb.from('favorites').delete().eq('ref_id', id)); }
    catch (e) { if (on && e.code === '23505') return; on ? A.favs.delete(id) : A.favs.set(id, had || Date.now()); throw e; }
  };
  A.saveMine = async r => {
    const i = A.mine.findIndex(x => x.id === r.id);
    ok(i >= 0 ? await sb.from('user_refs').update(row(r)).eq('id', r.id) : await sb.from('user_refs').insert(row(r)));
    if (i >= 0) A.mine[i] = { ...r, createdAt: A.mine[i].createdAt }; else A.mine.push(r);
  };
  A.removeMine = async id => { ok(await sb.from('user_refs').delete().eq('id', id)); A.mine = A.mine.filter(x => x.id !== id); };
  window.Account = A;
})();
