(() => {
  const {telegram = '', email = ''} = window.ZVENO || {};
  const user = telegram.trim().replace(/^@/, '');
  const address = email.trim();
  const dialog = document.querySelector('dialog');
  const draft = dialog.querySelector('.draft');
  const copy = dialog.querySelector('.copy');
  const standard = 'Здравствуйте, команда «Звено»! Хотим обсудить автоматизацию.\n\nНаша задача — ';
  const validMail = /^[^@\s?&#]+@[^@\s?&#]+\.[^@\s?&#]+$/.test(address);
  const validUser = /^[a-zA-Z0-9_]+$/.test(user);

  function setMail(message) {
    if (!validMail) return;
    document.querySelectorAll('.email, .address').forEach(link => {
      link.hidden = false;
      link.href = 'mailto:' + address + '?subject=' + encodeURIComponent('Задача для «Звена»') +
        '&body=' + encodeURIComponent(message);
    });
    document.querySelector('.address').textContent = address;
  }
  setMail(standard);

  function showDraft(message) {
    draft.textContent = message + '…';
    copy.textContent = 'Скопировать текст';
    setMail(message);
    dialog.showModal();
  }
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.addEventListener('close', () => setMail(standard));
  dialog.addEventListener('click', event => {
    const box = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom)) dialog.close();
  });
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(draft.innerText);
      copy.textContent = 'Текст скопирован';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(draft);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copy.textContent = 'Скопируйте выделенный текст';
    }
  });

  const messageFor = link => {
    if (link.dataset.topic) {
      return 'Здравствуйте! Хотим обсудить направление «' + link.dataset.topic +
        '» с командой «Звено».\n\nНаша задача — ';
    }
    if (!link.classList.contains('demo-cta')) return standard;
    const topic = document.querySelector('.choices [aria-pressed=true] strong').textContent;
    return 'Здравствуйте! На сайте «Звено» заинтересовало демо «' + topic +
      '». Хотим обсудить похожее решение.\n\nНаша задача — ';
  };
  const links = document.querySelectorAll('[data-tg]');
  function updateLinks() {
    if (!validUser) return;
    const url = 'https://t.me/' + user;
    const handle = document.querySelector('.handle');
    handle.hidden = false;
    handle.textContent = '@' + user;
    handle.href = url + '?text=' + encodeURIComponent(standard);
    links.forEach(link => {
      link.href = url + '?text=' + encodeURIComponent(messageFor(link));
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    });
  }
  updateLinks();
  document.addEventListener('demochange', updateLinks);
  if (!validUser) links.forEach(link => {
    link.tabIndex = 0;
    link.role = 'button';
    link.setAttribute('aria-haspopup','dialog');
    link.onclick = () => showDraft(messageFor(link));
    link.onkeydown = event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        link.click();
      }
    };
  });

  const directions = document.querySelectorAll('.directions button');
  directions.forEach(button => {
    button.addEventListener('click', () => {
      directions.forEach(item => {
        item.setAttribute('aria-pressed', item === button);
        document.getElementById(item.getAttribute('aria-controls')).inert = item !== button;
      });
    });
  });

  const menu = document.querySelector('.menu');
  const nav = document.querySelector('nav');
  function toggleNav(open) {
    menu.setAttribute('aria-expanded', open);
    nav.classList.toggle('open', open);
  }
  menu.addEventListener('click', () => {
    const open = !nav.classList.contains('open');
    toggleNav(open);
    if (open) requestAnimationFrame(() => {
      if (nav.classList.contains('open')) nav.querySelector('a').focus({preventScroll:true});
    });
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      toggleNav(false);
      menu.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) toggleNav(false);
  });
  document.addEventListener('focusin', event => {
    if (!nav.contains(event.target) && event.target !== menu) toggleNav(false);
  });
  matchMedia('(min-width:980px)').addEventListener('change', () => toggleNav(false));

  document.querySelectorAll('.question button').forEach(button => {
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    button.addEventListener('click', () => {
      const open = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', !open);
      panel.setAttribute('aria-hidden', open);
    });
  });
  const sticky = document.querySelector('.sticky');
  const start = document.querySelector('.intro .button');
  const end = document.querySelector('#contacts');
  const otherActions = [...document.querySelectorAll('.business, .custom .button, .demos, .quote .button, .faq')];
  function updateSticky() {
    const spaceFree = otherActions.every(el => {
      const rect = el.getBoundingClientRect();
      return rect.top >= innerHeight || rect.bottom <= 75;
    });
    sticky.classList.toggle('show', spaceFree && start.getBoundingClientRect().bottom <= 75 &&
      end.getBoundingClientRect().top >= innerHeight);
  }
  const observer = new IntersectionObserver(updateSticky, {rootMargin:'-75px 0px 0px'});
  [start, end, ...otherActions].forEach(el => observer.observe(el));

  // Four wireframe studies drawn as rotated, repeated contours.
  document.querySelectorAll('.wire').forEach((el, i) => {
    const curves = Array.from({length:16}, (_, n) => [
      '<ellipse cx="70" cy="70" rx="26" ry="52" transform="rotate('+n*11+' 70 70)"/>',
      '<path d="M22 43 70 20 118 43 70 67Z" transform="translate(0 '+n*3.4+')"/>',
      '<circle cx="'+(43+n*3.6)+'" cy="'+(70+16*Math.sin(n/2.4))+'" r="26"/>',
      '<rect x="34" y="34" width="72" height="72" rx="13" transform="rotate('+n*5+' 70 70)"/>'
    ][i]).join('');
    el.innerHTML = '<svg viewBox="0 0 140 140" fill="none" stroke="currentColor" stroke-width=".8">'+curves+'</svg>';
  });
})();
