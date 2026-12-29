(() => {
  const root = document.querySelector('#demo');
  const get = selector => root.querySelector(selector);
  const selected = id => get('#' + id + ' [aria-pressed=true]').textContent;
  const index = id => [...get('#' + id).children].findIndex(item => item.matches('[aria-pressed=true]'));

  function choose(group, onChange) {
    group.addEventListener('click', event => {
      const current = event.target.closest('button');
      if (!current || current.matches('[aria-pressed=true]')) return;
      [...group.children].forEach(button => button.setAttribute('aria-pressed', button === current));
      if (onChange) onChange([...group.children].indexOf(current));
    });
  }

  const panels = [...root.querySelectorAll('.demo-panel')];
  choose(get('.choices'), active => {
    panels.forEach((panel, i) => {
      panel.hidden = i !== active;
      get('.demo-copy').children[i].hidden = panel.hidden;
    });
    get('#preview').dataset.demo = panels[active].id;
    if (panels[active].id === 'kiosk') drawCard();
    document.dispatchEvent(new Event('demochange'));
  });

  // Keep the chosen settings available for edits after confirmation.
  function confirmation(id, title, summary, disclaimer) {
    const form = get('#' + id + ' .demo-form');
    const result = document.createElement('div');
    result.className = 'demo-result';
    result.hidden = true;
    result.innerHTML = '<div role="status"><b>✓ ' + title +
      '</b><div></div><small>' + disclaimer + '</small></div><button class="run">Изменить выбор</button>';
    form.after(result);
    const submit = form.querySelector('button.run');
    const back = result.querySelector('button');
    function show(done) {
      form.hidden = done;
      result.hidden = !done;
      (done ? back : submit).focus({preventScroll:true});
    }
    submit.onclick = () => {
      result.querySelector('b + div').textContent = summary().join('\n');
      show(true);
    };
    back.onclick = () => show(false);
  }

  // Each pair gives a possible start time and the free minutes before the next visit.
  const schedules = [
    [['10:00', 60], ['11:30', 30], ['14:00', 90], ['17:00', 60]],
    [['09:30', 30], ['12:00', 90], ['15:00', 60], ['18:30', 90]]
  ];
  const cuts = [...get('#cuts').children];
  const checked = button => button.matches('[aria-pressed=true]');
  function updateSlots() {
    const minutes = (checked(cuts[0]) ? 60 : 0) + (checked(cuts[1]) ? 30 : 0);
    get('#duration').textContent = minutes + ' мин';
    const slots = get('#slots');
    const previous = slots.querySelector('[aria-pressed=true]')?.textContent;
    const available = schedules[index('masters')].filter(([, free]) => free >= minutes).map(([time]) => time);
    slots.replaceChildren(...available.map((time, i) => {
      const button = document.createElement('button');
      button.textContent = time;
      button.setAttribute('aria-pressed', available.includes(previous) ? time === previous : i === 0);
      return button;
    }));
  }
  cuts.forEach(button => button.onclick = () => {
    if (checked(button) && cuts.filter(checked).length === 1) return;
    button.setAttribute('aria-pressed', !checked(button));
    updateSlots();
  });
  choose(get('#masters'), updateSlots);
  choose(get('#slots'));
  updateSlots();
  confirmation('booking', 'Время выбрано', () => [
    'Завтра в ' + selected('slots') + ' · ' + get('#duration').textContent,
    cuts.filter(checked).map(button => button.textContent).join(' + '),
    'Мастер — ' + selected('masters')
  ], 'Это демо. Время в салоне не забронировано.');

  const steps = [
    ['Новая', 'Заказ на замер кухни попал в CRM. Менеджер получил уведомление в Telegram.', 'Взять в работу'],
    ['В работе', 'Задача на сегодня — позвонить клиенту и согласовать время замера.', 'Согласовать замер'],
    ['Заказ', 'Время согласовано. В CRM создан заказ на замер, осталось получить оплату.', 'Отметить оплату'],
    ['Оплачено', 'Заказ закрыт. Оплата появилась в сводке за неделю и за месяц.', 'Начать заново']
  ];
  let step = 0;
  function sales() {
    const [status, task, action] = steps[step];
    get('#status').textContent = status;
    get('#next').textContent = task;
    get('#sales .run').textContent = action;
    [...get('.track').children].forEach((el, i) => el.classList.toggle('filled', i <= step));
    const month = index('period') === 1;
    const leads = month ? [43, 56, 49, 51] : [5, 9, 7, 12, 6, 8, 4];
    const paid = month ? [24, 35, 29, 30] : [3, 5, 4, 8, 4, 4, 2];
    const labels = month ? ['1 нед.', '2 нед.', '3 нед.', '4 нед.'] : ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
    if (step === 3) paid[paid.length - 1]++;
    const total = items => items.reduce((sum, item) => sum + item, 0);
    get('.stats').innerHTML = '<span>Заявки <b>' + total(leads) + '</b></span><span>Оплаты <b>' + total(paid) + '</b></span>';
    const max = Math.max(...leads);
    // CSSOM keeps the chart compatible with a CSP that forbids inline styles.
    get('.plot').replaceChildren(...labels.map((day, i) => {
      const column = document.createElement('div');
      column.title = day + ' · заявки ' + leads[i] + ' · оплаты ' + paid[i];
      for (const value of [leads[i], paid[i]]) {
        const bar = document.createElement('i');
        bar.style.height = (100 * value / max) + '%';
        column.append(bar);
      }
      const label = document.createElement('span');
      label.textContent = day;
      column.append(label);
      return column;
    }));
  }
  choose(get('#period'), sales);
  get('#sales .run').onclick = () => {
    step = (step + 1) % steps.length;
    sales();
  };
  sales();

  const trips = [
    ['coast', 'Анталья', 'Пляжи и морская прогулка'],
    ['peaks', 'Домбай', 'Трекинг и горные озёра'],
    ['city', 'Стамбул', 'Старый город и Босфор']
  ];
  function tour() {
    const [photo, place, route] = trips[index('theme')];
    get('#tour img').src = 'assets/images/' + photo + '.webp';
    get('#tour b').textContent = place;
    get('#tour .cover span').textContent = route;
  }
  choose(get('#theme'), tour);
  choose(get('#nights'));
  choose(get('#guests'));
  tour();
  confirmation('tour', 'Заявка для менеджера', () => [
    trips[index('theme')][1] + ' · ' + selected('theme').toLowerCase(),
    selected('nights') + ' · ' + selected('guests'),
    trips[index('theme')][2]
  ], 'Это демо. Запрос не отправлен.');

  const canvas = get('#kiosk canvas');
  const professions = [
    [['Навигатор','спутников'], ['Пилот','звездолёта'], ['Архитектор','лунных баз']],
    [['Инженер','роботов'], ['Пилот','дронов'], ['Дизайнер','андроидов']],
    [['Инженер','энергосетей'], ['Оператор','турбин'], ['Архитектор','экогородов']]
  ];
  function drawCard() {
    const ctx = canvas.getContext('2d');
    const topic = index('interest');
    const power = index('skill');
    const job = professions[topic][power];
    const color = ['#80adff', '#58fdd3', '#ff92cb'][index('ink')];
    const caption = selected('interest') + '  /  ' + selected('skill');
    canvas.setAttribute('aria-label', job.join(' ') + '. ' + caption);
    const bg = ctx.createRadialGradient(840, 240, 16, 840, 240, 670);
    bg.addColorStop(0, color + '88');
    bg.addColorStop(1, '#080e21');
    ctx.fillStyle = '#080e21';
    ctx.fillRect(0, 0, 1080, 540);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 540);
    ctx.save();
    ctx.translate(825, 265);
    ctx.rotate(-0.54);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 9;
    for (let i = 0; i < 38; i++) {
      const t = i / 37;
      ctx.beginPath();
      ctx.ellipse(0, (t - .5) * (topic === 1 ? 290 : 100),
        210 - 60 * Math.sin(t * Math.PI * (topic + 1)), 40 + 95 * t,
        t * Math.PI * (power + 1) / (topic + 1), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = color;
    ctx.font = '600 35px "JetBrains Mono", monospace';
    ctx.fillText('ПРОФЕССИЯ БУДУЩЕГО', 56, 102);
    ctx.fillStyle = 'white';
    ctx.font = '800 82px Nunito, sans-serif';
    job.forEach((line, i) => ctx.fillText(line, 52, 250 + i * 87, 550));
    ctx.font = '600 39px Nunito, sans-serif';
    ctx.fillText(caption, 56, 453);
  }
  ['interest','skill','ink'].forEach(id => choose(get('#' + id), drawCard));
  document.fonts.ready.then(() => {
    if (!get('#kiosk').hidden) drawCard();
  });
  get('#kiosk .run').onclick = () => {
    const download = document.createElement('a');
    download.download = 'Профессия будущего.png';
    download.href = canvas.toDataURL('image/png');
    download.click();
  };
})();
