(() => {
  'use strict';
  const workshop = document.querySelector('.atelier');
  if (!workshop) return;

  // desk.js normally promotes the questions on phones. In this preview
  // keep the service slips next to the portrait at every breakpoint.
  const services = document.getElementById('services');
  const questions = document.querySelector('.su-situations-v1');
  const keepCollage = () => {
    if (questions?.nextElementSibling === services) services.after(questions);
  };
  keepCollage();
  matchMedia('(max-width: 767px)').addEventListener('change', keepCollage);

  // Without JS every story and its public links remain readable.
  const list = workshop.querySelector('.atelier-tabs');
  const tabs = [...list.querySelectorAll('button')];
  const stories = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const select = index => {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      stories[i].hidden = i !== index;
    });
  };
  tabs.forEach((tab, index) => {
    tab.setAttribute('role', 'tab');
    const panel = stories[index];
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', event => {
      const keys = {
        Home: 0, End: tabs.length - 1,
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length
      };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      select(keys[event.key]);
      tabs[keys[event.key]].focus({ preventScroll: true });
    });
  });
  select(0);
  list.hidden = false;

  // Everything in this demo, including the Word document, stays in the browser.
  const crm = workshop.querySelector('.crm-demo');
  if (typeof crm.showModal === 'function') {
    const rows = [...workshop.querySelectorAll('.docs-list button')];
    const search = workshop.querySelector('.docs-search input');
    const empty = workshop.querySelector('.docs-empty');
    const client = crm.querySelector('.crm-client');
    const rate = crm.querySelector('.crm-rate');
    const types = [...crm.querySelectorAll('.crm-switch button')];
    const paper = crm.querySelector('#crm-paper');
    const save = crm.querySelector('.crm-word');
    const records = rows.map(row => ({
      name: row.querySelector('b').textContent,
      ref: row.querySelector('small').textContent,
      service: row.dataset.service,
      price: Number(row.dataset.rate),
      visits: Number(row.dataset.visits)
    }));
    const money = n => (n / 1000) + '\u00a0000\u00a0р.';
    const frequency = n => n + (n < 5 ? '\u00a0выезда' : '\u00a0выездов');
    // Only the totals available in the sample rate cards.
    const amounts = {
      4: 'четыре тысячи', 6: 'шесть тысяч', 8: 'восемь тысяч',
      9: 'девять тысяч', 12: 'двенадцать тысяч', 16: 'шестнадцать тысяч',
      18: 'восемнадцать тысяч', 24: 'двадцать четыре тысячи'
    };
    const total = n => money(n) + ' (' + amounts[n / 1000] + ' рублей)';
    let lines, filename;

    function display(annex) {
      const {name, ref, service, visits, price} = records[client.selectedIndex];
      const count = Number(rate.value);
      const number = ref.match(/\d+/)[0];
      const next = document.createDocumentFragment();
      lines = [];
      filename = 'demo-' + (annex ? 'agreement-' : 'contract-') + number + '.docx';
      types.forEach((button, i) => button.setAttribute('aria-pressed', String(Boolean(i) === annex)));

      // Generate the preview and the downloadable text from the same fields.
      const line = kind => (strings, ...fields) => {
        const node = document.createElement('p');
        node.className = 'crm-' + kind;
        node.append(strings[0]);
        fields.forEach((value, i) => {
          const field = document.createElement('mark');
          field.textContent = value;
          node.append(field, strings[i + 1]);
        });
        lines.push({kind, text: node.textContent});
        next.append(node);
      };
      const title = line('title'), paragraph = line('body'), heading = line('heading');
      line('note')`Образец · Сервисное обслуживание`;
      if (annex) {
        title`Дополнительное соглашение № 1`;
        paragraph`К договору ${ref} 2026 года`;
        paragraph`Заказчик: ${name} · ${service}`;
        heading`1. Изменение графика`;
        paragraph`С 1 июня 2026 года исполнитель выполняет ${frequency(count)} в месяц вместо прежних ${visits}. Стоимость одного выезда остаётся прежней: ${money(price)}`;
        heading`2. Стоимость обслуживания`;
        paragraph`До 1 июня: ${money(visits * price)} в месяц.`;
        paragraph`С 1 июня: ${total(count * price)} в месяц.`;
        paragraph`Остальные условия договора сохраняются.`;
      } else {
        title`Договор ${ref} 2026 года`;
        paragraph`Заказчик: ${name}`;
        heading`1. Предмет договора`;
        paragraph`${service}. Исполнитель проводит осмотр, чистку и проверку оборудования на территории заказчика.`;
        heading`2. График и оплата`;
        paragraph`График обслуживания: ${frequency(visits)} в месяц. Стоимость одного выезда: ${money(price)}`;
        paragraph`Ежемесячная стоимость: ${total(visits * price)}.`;
        heading`3. Срок действия`;
        paragraph`С даты подписания по 31 декабря 2026 года.`;
      }
      line('note')`Демонстрационный документ. Все данные вымышлены.`;
      paper.replaceChildren(next);
    }

    function loadRecord(index) {
      client.selectedIndex = index;
      const {service, ref, visits, price} = records[index];
      crm.querySelector('.crm-service').textContent = service;
      crm.querySelector('.crm-ref').textContent = ref;
      crm.querySelector('.crm-initial').textContent = frequency(visits) + ' по ' + money(price);
      rate.replaceChildren();
      for (const n of [2, 3, 4, 6]) {
        if (n !== visits) rate.add(new Option(frequency(n) + ' · ' + money(n * price), n));
      }
      rate.value = String(visits === 4 ? 6 : visits + 1);
      display(false);
    }
    const filterRecords = () => {
      const term = search.value.toLowerCase().trim();
      rows.forEach((row, i) => {
        const {name, ref} = records[i];
        row.parentElement.hidden = !(name + ' ' + ref).toLowerCase().replace(/\s/g, ' ').includes(term);
      });
      empty.hidden = rows.some(row => !row.parentElement.hidden);
    };
    search.addEventListener('input', filterRecords);
    empty.querySelector('button').addEventListener('click', () => {
      search.value = '';
      filterRecords();
      search.focus();
    });
    rows.forEach((row, index) => {
      client.add(new Option(records[index].name + ' · ' + records[index].ref, index));
      row.setAttribute('aria-haspopup', 'dialog');
      row.disabled = false;
      row.addEventListener('click', () => {
        loadRecord(index);
        crm.showModal();
        crm.scrollTop = 0;
      });
    });
    search.parentElement.hidden = false;
    workshop.querySelector('.docs-tip').hidden = false;
    client.addEventListener('change', () => loadRecord(client.selectedIndex));
    rate.addEventListener('change', () => display(true));
    types.forEach((button, index) => button.addEventListener('click', () => display(index === 1)));
    crm.querySelector('.crm-close').addEventListener('click', () => crm.close());
    crm.addEventListener('click', event => {
      if (event.target !== crm) return;
      const r = crm.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) crm.close();
    });
    save.addEventListener('click', () => downloadDemoWord(filename, lines));
  }

  // Build a small Word file locally, from the same paragraphs as the preview.
  function downloadDemoWord(filename, lines) {
    const office = 'http://schemas.openxmlformats.org/officeDocument/2006';
    const pkg = 'http://schemas.openxmlformats.org/package/2006';
    const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const paragraphs = lines.map(({text, kind}) => {
      const heading = kind === 'title' || kind === 'heading';
      const size = {title: 34, heading: 25, body: 22, note: 20}[kind] || 22;
      const color = heading ? '135944' : kind === 'note' ? '526862' : '182722';
      const value = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
        .replace(/\r?\n/g, '</w:t><w:br/><w:t xml:space="preserve">');
      return `<w:p><w:pPr>${heading ? '<w:keepNext/>' : ''}
        <w:spacing w:before="${heading ? 140 : 0}" w:after="110" w:line="288" w:lineRule="auto"/></w:pPr>
        <w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>${heading ? '<w:b/>' : ''}
        <w:color w:val="${color}"/><w:sz w:val="${size}"/></w:rPr>
        <w:t xml:space="preserve">${value}</w:t></w:r></w:p>`;
    }).join('');
    const parts = {
      '[Content_Types].xml': `<Types xmlns="${pkg}/content-types">
        <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
        <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
        </Types>`,
      '_rels/.rels': `<Relationships xmlns="${pkg}/relationships">
        <Relationship Id="rId1" Type="${office}/relationships/officeDocument" Target="word/document.xml"/>
        </Relationships>`,
      'word/document.xml': `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>${paragraphs}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>
        <w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="540" w:footer="540" w:gutter="0"/>
        </w:sectPr></w:body></w:document>`
    };

    // ZIP (stored, no compression). All offsets, sizes and checksums use UTF-8 bytes.
    const encode = new TextEncoder();
    const u16 = n => [n & 255, (n >>> 8) & 255];
    const u32 = n => [...u16(n), ...u16(n >>> 16)];
    const files = [], directory = [];
    let offset = 0;
    for (const [path, content] of Object.entries(parts)) {
      const name = encode.encode(path);
      const bytes = encode.encode(xml + content);
      let crc = -1;
      for (const byte of bytes) {
        crc ^= byte;
        for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
      }
      const fields = [
        ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(33), // ZIP 2.0, 1980-01-01
        ...u32(~crc), ...u32(bytes.length), ...u32(bytes.length), ...u16(name.length), ...u16(0)
      ];
      const local = new Uint8Array([...u32(0x04034b50), ...fields, ...name]);
      files.push(local, bytes);
      directory.push(...u32(0x02014b50), ...u16(20), ...fields,
        ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...name);
      offset += local.length + bytes.length;
    }
    const count = Object.keys(parts).length;
    const end = new Uint8Array([...u32(0x06054b50), ...u32(0), ...u16(count), ...u16(count),
      ...u32(directory.length), ...u32(offset), ...u16(0)]);
    const blob = new Blob([...files, new Uint8Array(directory), end], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }

  const report = workshop.querySelector('.night-report');
  const fold = report.querySelector('.night-fold');
  fold.hidden = false;
  fold.addEventListener('click', () => {
    const summary = report.querySelector('summary');
    report.open = false;
    summary.focus({preventScroll: true});
    summary.scrollIntoView({block: 'nearest', behavior: 'instant'});
  });

  // This is a local example. No calls, storage or real customer data.
  const buttons = workshop.querySelector('.call-buttons');
  const status = workshop.querySelector('.call-slip strong');
  const hint = workshop.querySelector('.call-hint');
  buttons.hidden = hint.hidden = false;
  for (const choice of buttons.children) {
    choice.addEventListener('click', () => {
      for (const option of buttons.children) {
        option.setAttribute('aria-pressed', String(choice === option));
      }
      status.textContent = choice.textContent;
      hint.textContent = 'Статус изменён';
    });
  }
})();

// Preview-only: reuse the existing public business card, keeping its number
// out of the draft. The links download the card if the number is unavailable.
(async () => {
  const links = document.querySelectorAll('[data-preview-phone]');
  if (!links.length) return;
  try {
    const response = await fetch(links[0].href, { mode: 'same-origin', redirect: 'error' });
    if (!response.ok) return;
    const match = (await response.text()).match(/^TEL;TYPE=CELL:(\+7)(\d{3})(\d{3})(\d{2})(\d{2})\s*$/im);
    if (!match) return;
    const [, prefix, area, start, middle, end] = match;
    const label = prefix + ' (' + area + ') ' + start + '-' + middle + '-' + end;
    for (const link of links) {
      link.removeAttribute('download');
      link.href = 'tel:' + prefix + area + start + middle + end;
      link.textContent = label;
    }
    for (const strip of document.querySelectorAll('.su-contacts-v1__strips span')) {
      strip.textContent = label;
    }
  } catch {
    // The existing download still works without this enhancement.
  }
})();
