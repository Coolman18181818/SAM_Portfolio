/* =========================================================
   WhatsApp relay — mini simulation of the BMP problem
   ChromeDriver's send_keys only supports characters in the
   Basic Multilingual Plane (U+0000–U+FFFF). Emoji live above
   that, so typing them fails. Pasting via clipboard avoids it.
   ========================================================= */
(function () {
  const form = document.getElementById('relayForm');
  if (!form) return;
  const input = document.getElementById('relayInput');
  const A = document.getElementById('chatA'), B = document.getElementById('chatB');
  const fix = document.getElementById('fixToggle'), note = document.getElementById('relayNote');
  const bot = document.querySelector('.bot');

  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  // WhatsApp-style formatting: *bold* _italic_
  const fmt = s => esc(s).replace(/\*(.+?)\*/g, '<b>$1</b>').replace(/_(.+?)_/g, '<i>$1</i>');

  function bubble(chat, html) {
    const d = document.createElement('div'); d.className = 'msg'; d.innerHTML = html;
    chat.appendChild(d); chat.scrollTop = chat.scrollHeight;
  }

  fix.addEventListener('change', () => {
    note.textContent = fix.checked ? 'Fix ON: emoji & 中文 survive.' : 'Fix OFF: send_keys() can\'t type emoji (outside the BMP).';
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    bubble(A, fmt(text));
    bot.classList.remove('busy'); void bot.offsetWidth; bot.classList.add('busy');
    setTimeout(() => {
      if (fix.checked) {
        bubble(B, fmt(text));
      } else {
        // drop every code point above U+FFFF, mark where it was lost
        let out = '';
        for (const ch of text) out += ch.codePointAt(0) > 0xFFFF ? '\u0000' : ch;
        const html = fmt(out).replace(/\u0000/g, '<span class="lost">BMP✗</span>');
        bubble(B, html);
      }
    }, 900);
    input.value = '';
  });

  // seed the demo with one message
  bubble(A, fmt('Hi from the source chat 👋'));
  bubble(B, fmt('Hi from the source chat 👋'));
})();
