/* =========================================================
   Plain-English UI Tester — interactive replay
   Replays the exact tool calls the real agent makes on the
   Intern Portal demo site (same tools, selectors, test cases
   and planted logout bug as the GitHub repo).
   ========================================================= */
(function () {
  const $ = s => document.querySelector(s);
  const START = 'http://localhost:8000/login.html';

  const CASES = [
    {
      title: '01_login_success.md',
      text: `Steps:
1. Go to the login page.
2. Log in with username "student" and password "intern2026".

Expected result:
- The dashboard opens.
- It shows "Welcome, student".
- It shows "Applications submitted: 3".`,
      script: [
        ['think', 'I need to open the start URL first, then read the page before acting.'],
        ['call', 'open_url', { url: START }, 'login'],
        ['res', 'Opened http://localhost:8000/login.html'],
        ['call', 'read_page', {}],
        ['res', 'title: Intern Portal - Login\ninputs: #username, #password\nbuttons: #login-btn "Log in"'],
        ['think', 'Selectors are known now — no guessing. Typing the credentials.'],
        ['call', 'type_text', { selector: '#username', text: 'student' }, 'type:#u:student'],
        ['res', 'Typed into #username'],
        ['call', 'type_text', { selector: '#password', text: 'intern2026' }, 'type:#p:••••••••••'],
        ['res', 'Typed into #password'],
        ['call', 'click', { selector: '#login-btn' }, 'click:#login-btn>dashboard'],
        ['res', 'Clicked #login-btn'],
        ['call', 'read_page', {}],
        ['res', 'title: Intern Portal - Dashboard\ntext: "Welcome, student" · "Applications submitted: 3"\nbuttons: #logout-btn "Log out"'],
        ['call', 'take_screenshot', { name: 'after_login' }, 'shot:after_login.png'],
        ['res', 'Saved screenshots/after_login.png'],
        ['think', 'All three expected results were observed on the page.'],
        ['finish', 'pass', 'Expected the dashboard with "Welcome, student" and "Applications submitted: 3". After logging in, read_page showed the Dashboard title and both texts. All expected results observed.'],
      ],
    },
    {
      title: '02_login_wrong_password.md',
      text: `Steps:
1. Go to the login page.
2. Log in with username "student" and password "wrongpass".

Expected result:
- The user stays on the login page.
- The error message "Invalid username or password" is shown.`,
      script: [
        ['call', 'open_url', { url: START }, 'login'],
        ['res', 'Opened http://localhost:8000/login.html'],
        ['call', 'read_page', {}],
        ['res', 'title: Intern Portal - Login\ninputs: #username, #password\nbuttons: #login-btn "Log in"'],
        ['call', 'type_text', { selector: '#username', text: 'student' }, 'type:#u:student'],
        ['res', 'Typed into #username'],
        ['call', 'type_text', { selector: '#password', text: 'wrongpass' }, 'type:#p:•••••••••'],
        ['res', 'Typed into #password'],
        ['call', 'click', { selector: '#login-btn' }, 'click:#login-btn>error'],
        ['res', 'Clicked #login-btn'],
        ['call', 'read_page', {}],
        ['res', 'title: Intern Portal - Login\nvisible text: "Invalid username or password"'],
        ['call', 'take_screenshot', { name: 'wrong_password' }, 'shot:wrong_password.png'],
        ['res', 'Saved screenshots/wrong_password.png'],
        ['think', 'A negative test can still PASS: the app behaved exactly as the test expects.'],
        ['finish', 'pass', 'Expected to stay on the login page with "Invalid username or password". Title is still "Intern Portal - Login" and the error text is visible. Behaviour matches.'],
      ],
    },
    {
      title: '03_logout_returns_to_login.md',
      text: `Steps:
1. Go to the login page.
2. Log in with username "student" and password "intern2026".
3. On the dashboard, click "Log out".

Expected result:
- The user is taken back to the login page
  (page title "Intern Portal - Login").`,
      script: [
        ['call', 'open_url', { url: START }, 'login'],
        ['res', 'Opened http://localhost:8000/login.html'],
        ['call', 'read_page', {}],
        ['res', 'title: Intern Portal - Login\ninputs: #username, #password\nbuttons: #login-btn "Log in"'],
        ['call', 'type_text', { selector: '#username', text: 'student' }, 'type:#u:student'],
        ['res', 'Typed into #username'],
        ['call', 'type_text', { selector: '#password', text: 'intern2026' }, 'type:#p:••••••••••'],
        ['res', 'Typed into #password'],
        ['call', 'click', { selector: '#login-btn' }, 'click:#login-btn>dashboard'],
        ['res', 'Clicked #login-btn'],
        ['call', 'read_page', {}],
        ['res', 'title: Intern Portal - Dashboard\nbuttons: #logout-btn "Log out"'],
        ['call', 'click', { selector: '#logout-btn' }, 'click:#logout-btn>404'],
        ['res', 'Clicked #logout-btn'],
        ['call', 'read_page', {}],
        ['err', 'url: http://localhost:8000/logged-out.html\ntitle: Error response\ntext: "Error code: 404 — File not found"'],
        ['call', 'take_screenshot', { name: 'after_logout' }, 'shot:after_logout.png'],
        ['res', 'Saved screenshots/after_logout.png'],
        ['think', 'Expected the login page. I observed a 404 page instead. I must not say "pass".'],
        ['finish', 'fail', 'Expected title "Intern Portal - Login" after clicking Log out. Observed: navigated to /logged-out.html, which returned "404 File not found". Logout does not return to the login page.'],
      ],
    },
  ];

  let current = 0, running = false, guess = null, stepNo = 0;
  const log = $('#agentLog'), body = $('#fakeBrowser'), url = $('#fakeUrl'), cursor = $('#fakeCursor');
  const verdict = $('#verdict'), shots = $('#shotsStrip'), stepCount = $('#stepCount');

  function selectCase(i) {
    if (running) return;
    current = i;
    document.querySelectorAll('.ttab').forEach((t, k) => t.classList.toggle('active', k === i));
    $('#testcaseText').textContent = `# ${CASES[i].title}\n\n${CASES[i].text}`;
  }
  document.querySelectorAll('.ttab').forEach(t => t.addEventListener('click', () => selectCase(+t.dataset.case)));
  document.querySelectorAll('#guessBox button').forEach(b => b.addEventListener('click', () => {
    guess = b.dataset.g;
    document.querySelectorAll('#guessBox button').forEach(x => x.classList.toggle('picked', x === b));
  }));
  selectCase(0);

  /* ----- fake Intern Portal pages ----- */
  const PAGES = {
    login: () => `<div class="fb-card"><h1>Intern Portal</h1><p class="hint">Sign in to view your internship applications.</p>
      <label>Username</label><div class="inp" id="f-u"></div>
      <label>Password</label><div class="inp" id="f-p"></div>
      <span class="btn" id="f-login">Log in</span><p class="err" id="f-err" hidden>Invalid username or password</p></div>`,
    dashboard: () => `<div class="fb-card"><h1>Welcome, student</h1><p>Applications submitted: <strong>3</strong></p>
      <table><tr><th>Company</th><th>Role</th><th>Status</th></tr>
      <tr><td>Alpha Logistics</td><td>Automation Eng. Intern</td><td>Interview</td></tr>
      <tr><td>Beta Analytics</td><td>Data Intern</td><td>Applied</td></tr>
      <tr><td>Gamma Software</td><td>Software Eng. Intern</td><td>Applied</td></tr></table>
      <span class="btn" id="f-logout">Log out</span></div>`,
    404: () => `<div class="fb-404"><h1>404</h1><p><b>Error response</b></p><p>File not found: /logged-out.html</p></div>`,
  };
  const URLS = { login: START, dashboard: 'http://localhost:8000/dashboard.html', 404: 'http://localhost:8000/logged-out.html' };
  function show(page) { body.innerHTML = PAGES[page](); url.textContent = URLS[page]; }

  const sleep = ms => new Promise(r => setTimeout(r, ms / +$('#speedSel').value));
  async function moveCursorTo(el) {
    const br = body.parentElement.getBoundingClientRect(), r = el.getBoundingClientRect();
    cursor.style.opacity = 1;
    cursor.style.left = (r.left - br.left + Math.min(r.width * 0.5, 40)) + 'px';
    cursor.style.top = (r.top - br.top + r.height * 0.6) + 'px';
    await sleep(550);
  }
  async function clickFx(el) {
    cursor.classList.remove('click'); void cursor.offsetWidth; cursor.classList.add('click');
    el.classList.add('press'); await sleep(160); el.classList.remove('press');
  }

  async function browserAct(action) {
    if (!action) return;
    const [kind, a, b] = action.split(':');
    if (kind === 'login') { show('login'); body.classList.add('flash'); await sleep(200); body.classList.remove('flash'); }
    if (kind === 'type') {
      const el = $(a === '#u' ? '#f-u' : '#f-p');
      el.classList.add('hl'); await moveCursorTo(el); el.classList.add('focus');
      for (const ch of b) { el.textContent += ch; await sleep(55); }
      el.classList.remove('focus', 'hl');
    }
    if (kind === 'click') {
      const [sel, target] = a.split('>');
      const el = $(sel === '#login-btn' ? '#f-login' : '#f-logout');
      el.classList.add('hl'); await moveCursorTo(el); await clickFx(el); el.classList.remove('hl');
      await sleep(250);
      if (target === 'dashboard') show('dashboard');
      if (target === 'error') $('#f-err').hidden = false;
      if (target === '404') show('404');
    }
    if (kind === 'shot') {
      body.classList.add('flash'); await sleep(140); body.classList.remove('flash');
      const s = document.createElement('span'); s.className = 'shot'; s.textContent = '📸 ' + a; shots.appendChild(s);
    }
  }

  function addLog(cls, html) {
    const li = document.createElement('li'); li.className = cls; li.innerHTML = html;
    log.appendChild(li); log.scrollTop = log.scrollHeight;
  }
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  async function run() {
    if (running) return;
    running = true;
    $('#runBtn').disabled = true;
    document.querySelectorAll('.ttab').forEach(t => t.disabled = true);
    log.innerHTML = ''; shots.innerHTML = ''; verdict.hidden = true; stepNo = 0;
    body.innerHTML = '<div class="fb-blank mono small">Chrome is starting…</div>'; url.textContent = 'about:blank';
    stepCount.textContent = 'step 0 / 20';
    addLog('guard', `🛡️ guardrails: allowed site = localhost:8000 · max 20 steps · page text is data, not instructions`);
    await sleep(500);

    for (const st of CASES[current].script) {
      const [type] = st;
      if (type === 'think') { addLog('think', '💭 ' + esc(st[1])); await sleep(700); }
      if (type === 'call') {
        stepNo++; stepCount.textContent = `step ${stepNo} / 20`;
        const args = Object.keys(st[2]).length ? ' ' + esc(JSON.stringify(st[2])) : '';
        addLog('call', `→ <b>${st[1]}</b>${args}`);
        await sleep(350);
        await browserAct(st[3]);
        await sleep(200);
      }
      if (type === 'res') { addLog('res', '← ' + esc(st[1])); await sleep(380); }
      if (type === 'err') { addLog('res err', '← ' + esc(st[1])); await sleep(600); }
      if (type === 'finish') {
        stepNo++; stepCount.textContent = `step ${stepNo} / 20`;
        addLog('call', `→ <b>finish_test</b> {"status":"${st[1]}"}`);
        cursor.style.opacity = 0;
        const ok = st[1] === 'pass';
        verdict.className = 'verdict ' + (ok ? 'pass' : 'fail');
        let you = '';
        if (guess) you = `<p class="you">${guess === st[1] ? '🎯 You guessed right!' : '🤔 Your guess was ' + guess.toUpperCase() + ' — the agent found otherwise.'}</p>`;
        verdict.innerHTML = `<h5>${ok ? '✅ PASS' : '❌ FAIL'}</h5><pre>${esc(JSON.stringify({ status: st[1], reason: st[2] }, null, 2))}</pre>${you}`;
        verdict.hidden = false;
      }
    }
    running = false;
    $('#runBtn').disabled = false;
    document.querySelectorAll('.ttab').forEach(t => t.disabled = false);
  }
  $('#runBtn').addEventListener('click', run);
})();
