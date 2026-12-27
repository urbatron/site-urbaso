(() => {
  'use strict';
  const motion = window.UrbaMotion;
  if (!motion) return;
  const drift = 'cubic-bezier(.45,0,.2,1)';
  const snap = 'cubic-bezier(.2,.52,.33,1)';
  const drop = 'cubic-bezier(.43,.02,.78,.62)';

  function prop(parent, className, markup = '') {
    const node = document.createElement('span');
    node.className = 'um-prop ' + className;
    node.setAttribute('aria-hidden', 'true');
    node.innerHTML = markup;
    parent.append(node);
    return node;
  }

  // Tuples describe a single trajectory in milliseconds, including pauses.
  function move(scope, element, cues) {
    const start = cues[0][0];
    const duration = cues[cues.length - 1][0] - start;
    scope.animate(element, cues.map(([at, transform, opacity = 1, easing = drift]) => ({
      offset: (at - start) / duration, transform, opacity, easing
    })), { delay: start, duration, fill: 'both' });
  }

  // Only mount the selected sketch. The original paper stays in the layout.
  function sketch(scope, parent, cls, art) {
    const el = prop(parent, cls, art);
    scope.cleanup(() => el.remove());
    return el;
  }
  function dissolve(scope, originals, overlay, duration = 4150) {
    const offset = [0,.08,.91,1];
    for (const original of originals) scope.animate(original, {opacity:[1,0,0,1],offset}, {duration});
    scope.animate(overlay, {opacity:[0,1,1,0],offset}, {duration});
  }
  function answer(scope, original, copy) {
    const sign = sketch(scope, original.parentElement, original.className + ' um-margin', copy);
    const angle = original.classList.contains('ads-note') ? 5 : -5;
    scope.animate(original, {opacity:[1,0,0,1],offset:[0,.12,.89,1]}, {delay:1420,duration:2680});
    move(scope, sign, [
      [1680,'translateY(12%) rotate(9deg)',0],
      [2060,'rotate('+angle+'deg)'], [3690,'rotate('+angle+'deg)'],
      [3990,'translateY(5%) rotate(3deg)',0]
    ]);
  }

  function adBreak(scope, log, memo) {
    const royal = scope.variant === 1;
    const slip = sketch(scope, log,'um-audit', `
      <svg viewBox="0 0 420 150" fill="#171611">
        ${royal ? `
          <text x="35" y="58" class="um-hand">Цена за клик</text>
          <text x="35" y="100" font-size="32">Дороговато…</text>
          <g stroke="#191815" stroke-linejoin="round" stroke-width="3">
            <path d="M296 62l15 72 17-28 33-1z" fill="#074ad7" />
            <g class="um-crown" fill="#ffb901">
              <path d="M267 36l25 9 10-26 13 24 24-18-6 34-56 8Z"/>
              <path d="M278 60l55-8-1 8-53 8Z" fill="#ffde58"/>
              <circle cx="266" cy="33" r="4"/><circle cx="302" cy="17" r="4"/><circle cx="340" cy="24" r="4"/>
              <path d="M300 46l5-8 7 6-5 8Z" fill="#f95329" stroke-width="1"/>
            </g>
          </g>` : `
          <text x="29" y="42" class="um-hand">Поиск для автосервиса</text>
          <text x="29" y="80" font-size="26">купить ремень</text>
          <text x="217" y="80" font-size="26" fill="#bd3814" class="um-tail">для брюк</text>
          <g class="um-belt">
            <path d="M20 111q163-12 361-4l22 10-22 11Q240 121 20 132Z" fill="#613620"/>
            <path d="M22 114q150-12 360-4m-360 18q150-12 360-4" fill="none" stroke="#fdd4a4" stroke-dasharray="4 3"/>
            <path d="M48 105h39v29H48z M75 119h16" fill="none" stroke="#eba941" stroke-width="6" stroke-linejoin="round"/>
            ${[278,301,324,347,370].map(x => '<circle cx="'+x+'" cy="117" r="3" fill="#fbf8eb"/>').join('')}
          </g>`}
      </svg>`);
    const totals = log.querySelector('dl');
    slip.style.top = totals.offsetTop + (totals.offsetHeight - slip.offsetHeight) / 2 + 'px';
    dissolve(scope,[totals],slip);
    if (royal) {
      move(scope, slip.querySelector('.um-crown'),[
        [500,'translate(-12px,-38px) rotate(-8deg)',0,drop],
        [1190,'translateY(3px) rotate(0deg)',1,snap],[1390,'translateY(-3px)'],[1620,'translateY(0)']
      ]);
    } else {
      scope.animate(slip.querySelector('.um-tail'),{clipPath:['inset(0 100% 0 0)','inset(0)']},
        {delay:630,duration:720,easing:drift});
      move(scope,slip.querySelector('.um-belt'),[
        [1250,'translateX(-22%)',0],[1930,'translateX(1%)'],[2280,'translateX(0)']
      ]);
    }
    answer(scope,memo,royal ? 'Ваше Кличество,<br>а где заявки?' : 'Вам не в сервис.<br>Вам в примерочную!');
  }

  const report = document.querySelector('#story-ads .ads-art');
  if (report) motion.add({
    id: 'direct', label: 'Ночная смена', tab: 'story-ads', target: report, duration: [4800,4300,4300],
    variants: ['Ночная смена','Ваше Кличество','Ремень для брюк'],
    setup() {
      const log = report.querySelector('.ads-log');
      const memo = report.querySelector('.ads-note');
      const sign = prop(report, 'ads-note um-margin', 'За&nbsp;запчастями?<br>Вам в&nbsp;соседнюю вкладку');
      const light = prop(log, 'um-light');
      const lamp = prop(log, 'um-lamp', `
        <svg viewBox="0 0 70 103" fill="none">
          <path stroke="#302a23" stroke-width="3" d="M35 0v42"/>
          <path fill="#292923" d="M27 50V38q8-10 16 0v12z"/>
          <circle class="um-bulb" cx="35" cy="72" r="13" fill="#fff3b7"/>
          <path d="M4 71C14 63 18 42 27 42h16c9 0 13 21 23 29z" fill="#ff9546" stroke="#26231d" stroke-width="2.5"/>
          <path d="M23 63l9-15" stroke="#ffc884" stroke-width="4" stroke-linecap="round"/>
          <path class="um-rays" d="M12 82l-6 7m29 2v10m21-19 6 7" stroke="#ffca71" stroke-linecap="round" stroke-width="3"/>
        </svg>`);
      // Same two queries, client type and timestamp as in the detailed report.
      const audit = prop(log, 'um-audit', `
        <svg viewBox="0 0 420 150" fill="#171611">
          <text class="um-hand" x="24" y="36">Автосервис</text>
          <text x="391" y="34" text-anchor="end" font-size="16">01:24</text>
          <path d="M24 46h369" stroke="#473c2a" opacity=".25"/>
          <text x="24" y="77">купить ремень отдельно</text>
          <text x="24" y="112">замена ремня вариатора в сервисе</text>
          <g fill="none" stroke-linecap="round">
            <path class="um-red" d="M21 71q90 3 248 -4" stroke="#fa510d" stroke-width="4"/>
            <path class="um-blue" d="M22 120q131 -4 352 -1l-57 4" stroke="#0045e5" stroke-width="3"/>
          </g>
          <g class="um-pen">
            <rect x="10" y="-8" width="91" height="16" rx="2" fill="#161615"/>
            <path d="M12 1H99v-6H12z" fill="#434242"/>
            <path d="M0-1L8-4v8L0 2Z" fill="#f2571a"/>
            <path d="M111-1l-8-3v8l8-2z" fill="#0147c3"/>
            <path d="M5-3l6-3v12L5 3ZM106-3l-6-3v12l6-3Z" fill="#e1dacf"/>
            <path d="M14-8V8" stroke="#f96923" stroke-width="6"/>
            <path d="M97-8V8" stroke="#0053da" stroke-width="6"/>
          </g>
        </svg>`);

      return scope => {
        if (scope.variant) return adBreak(scope, log, memo);
        const totals = log.querySelector('dl');
        audit.style.top = totals.offsetTop + (totals.offsetHeight - audit.offsetHeight) / 2 + 'px';
        scope.animate(totals, {opacity: [1,0,0,1],offset: [0,.08,.92,1]}, {delay: 280,duration: 3880});
        move(scope, lamp, [
          [0,'translateY(-42%) rotate(-18deg)',0,snap],
          [330,'translateY(0) rotate(9deg)'], [670,'rotate(-4deg)'], [960,'rotate(0deg)'],
          [4240,'rotate(0deg)'], [4610,'translateY(-40%) rotate(9deg)',0]
        ]);
        for (const node of [light, lamp.querySelector('.um-rays'), lamp.querySelector('.um-bulb')]) {
          scope.animate(node, {opacity: [0,1,1,0], offset: [0,.03,.95,1]}, {delay: 350,duration: 4050});
        }
        move(scope, audit, [
          [330,'translateY(10%) rotate(-5deg)',0,snap],
          [710,'translateY(0) rotate(1.5deg)'], [3710,'translateY(0) rotate(1.5deg)'],
          [4050,'translateY(-10%) rotate(5deg)',0]
        ]);
        // The blue end turns under the text, not across the second query.
        move(scope, audit.querySelector('.um-pen'), [
          [750,'translate(4px,45px) rotate(-35deg)',0],
          [1040,'translate(21px,71px) rotate(-28deg)'],
          [1510,'translate(268px,67px) rotate(-28deg)'],
          [1950,'translate(18px,104px) rotate(-36deg)'],
          [2140,'translate(18px,104px) rotate(-36deg)',1,'cubic-bezier(.44,0,.7,.52)'],
          [2360,'translate(48px,145px) rotate(-119deg)',1,'cubic-bezier(.32,.54,.55,1)'],
          [2610,'translate(131px,139px) rotate(-170deg)'],
          [3140,'translate(483px,138px) rotate(-170deg)'],
          [3320,'translate(426px,142px) rotate(-170deg)'],
          [3550,'translate(476px,148px) rotate(-170deg)',0]
        ]);
        scope.animate(memo, {opacity:[1,0,0,1],offset:[0,.09,.91,1]}, {delay:1420,duration:2900});
        move(scope, sign, [
          [1630,'translate(4%,9%) rotate(9deg)',0],
          [1930,'translate(0,0) rotate(5deg)'],
          [3900,'translate(0,0) rotate(5deg)'],
          [4110,'translate(1%,6%) rotate(7deg)',0]
        ]);
        for (const [selector,delay,duration] of [['.um-red',1040,470],['.um-blue',2610,530]]) {
          const path = audit.querySelector(selector);
          const length = path.getTotalLength();
          path.style.strokeDasharray = length;
          const values = selector === '.um-blue' ? [length, 57, 0] : [length,0];
          scope.animate(path, {opacity:[0,1]}, {delay, duration: 40});
          const times = selector === '.um-blue' ? [0,530/710,1] : [0,1];
          scope.animate(path, values.map((value,i) => ({
            strokeDashoffset: String(value), offset: times[i], easing: drift
          })), {delay, duration: duration / times[1]});
        }
        scope.animate(log.querySelector('strong'), {color: ['#ffbc78','#fffed7','#ffbc78']}, {delay: 3950, duration: 600});
      };
    }
  });

  function filing(scope, header) {
    const keys = scope.variant === 1;
    const sheet = sketch(scope,header,'um-files um-office',`
      <svg viewBox="0 0 400 74" fill="#162019">
        ${keys ? `
          <text x="200" y="46" text-anchor="middle" class="um-verdict">Ушли в отпуск</text>
          ${['Ctrl','C','V'].map((key,i) => `<g transform="translate(${96+i*73} 8)">
            <g class="um-key">
              <rect x="0" y="4" width="62" height="46" rx="8" fill="#1b2025"/>
              <rect width="62" height="45" rx="8" fill="#363d49"/>
              <path d="M5 8Q5 4 9 4H54" stroke="#66717a" stroke-width="1.5" fill="none"/>
              <text x="31" y="31" text-anchor="middle" font-size="24" fill="#fff">${key}</text>
            </g>
          </g>`).join('')}` : `
          <text x="18" y="48" font-size="25">Место для печати</text>
          <g class="um-print" fill="#0048d7" transform="translate(319 37) rotate(-13)">
            <circle r="35" stroke="currentColor" color="#0048d7" stroke-width="3" fill="none"/>
            <path d="M-16 12q-2-9 12-17q5-4 9 0q13 9 11 17c-2 10-10 4-16 4s-13 6-16-4Z"/>
            <ellipse cx="-18" cy="-6" rx="4" ry="6"/><ellipse cx="-7" cy="-15" rx="5" ry="7"/>
            <ellipse cx="7" cy="-15" rx="5" ry="7"/><ellipse cx="18" cy="-6" rx="4" ry="6"/>
          </g>
          <g class="um-paw" stroke="#784521" stroke-width="2.6" stroke-linecap="round">
            <path fill="#f3a043" d="M395-19l-66 26c-51-8-64 61-20 62 22 3 35-5 41-15l51-36Z"/>
            <path d="M313 11c-38 14-30 65 6 57 23-5 31-23 23-34" fill="#fff4dd" stroke="none"/>
            <path d="M289 53q-2-12 8-15m7 29q-8-10 1-19m15 19q-6-4-3-13" fill="none"/>
            <path d="M341 2l12 15-1-20m9-3 10 13-1-17" fill="#ae5d22" stroke="none"/>
          </g>`}
      </svg>
      <i class="um-edit">${keys ? 'Анкета заполняется один раз' : 'Котдел контроля одобрил'}</i>`);
    dissolve(scope, Array.from(header.children).filter(el => !el.classList.contains('um-prop')), sheet);
    if (keys) {
      sheet.querySelectorAll('.um-key').forEach((el,i) => {
        const start = 510 + (2-i)*215;
        move(scope,el,[
          [start,'translate(0,0)'], [start+230,'translate(6px,-7px) rotate(4deg)'],
          [start+760,'translate(100px,0) rotate(0)',0]
        ]);
      });
      move(scope,sheet.querySelector('.um-verdict'),[
        [1540,'translateY(12px)',0], [1950,'translateY(0)']
      ]);
    } else {
      move(scope,sheet.querySelector('.um-paw'),[
        [500,'translate(40px,-24px)',0,drop],[1160,'translate(-4px,1px)'],
        [1430,'translate(-4px,1px)'],[2030,'translate(38px,-17px)',0]
      ]);
      scope.animate(sheet.querySelector('.um-print'),{opacity:[0,.9]},{delay:1160,duration:160});
    }
    move(scope,sheet.querySelector('.um-edit'),[
      [1950,'translateY(10%) rotate(-7deg)',0], [2410,'rotate(2deg)']
    ]);
  }

  const docs = document.querySelector('#story-docs .docs-art');
  if (docs) motion.add({
    id: 'crm', label: 'Точно финал', tab: 'story-docs', target: docs, duration: [4650,4300,4300],
    variants: ['Точно финал','Отпуск клавиш','Место для печати'],
    setup() {
      const header = docs.querySelector('.docs-head');
      const files = prop(header, 'um-files', `
        <i class="um-copy">Договор.docx</i>
        <i class="um-copy">Договор_финал.docx</i>
        <i class="um-copy">Договор_точно_финал.docx</i>
        <i class="um-copy">Ну_теперь_точно_финал.docx</i>
        <i class="um-edit">А&nbsp;вернём первый вариант?</i>
        <i class="um-signed">Договор № 104<small>4 выезда</small></i>
        <i class="um-signed">Допсоглашение № 1<small>6 выездов</small></i>`);
      return scope => {
        if (scope.variant) return filing(scope,header);
        scope.animate(files,{opacity:[0,1,1,0],offset:[0,.035,.92,1]},{duration:4430});
        for (const element of header.children) {
          if (element === files) continue;
          scope.animate(element,{opacity:[1,0,0,1],offset:[0,.03,.94,1]},{duration:4460});
        }
        files.querySelectorAll('.um-copy').forEach((el,i) => {
          const start = 80 + i * 460;
          const angle = [-2.8,1.9,-1.7,.9][i];
          const laid = 'rotate(' + angle + 'deg)';
          move(scope, el, [
            [start,'translateY(-46%) rotate(-7deg) scale(1.05)',0,drop],
            [start+160,'translateY(4%) rotate(' + angle + 'deg)',1,snap],
            [start+245,laid], [2450,laid], [2700,'translateY(13%) rotate(0) scale(.93)'],
            [2910,'translate(9%,-50%) rotate(7deg) scale(.86)',0]
          ]);
        });
        move(scope, files.querySelector('.um-edit'), [
          [1770,'translateY(-20%) scale(1.1) rotate(9deg)',0],
          [2030,'translateY(0) scale(1) rotate(3deg)'],
          [2640,'rotate(3deg)'], [2880,'translate(9%,-28%) rotate(10deg)',0]
        ]);
        files.querySelectorAll('.um-signed').forEach((el,i) => {
          const start = 2790 + 100*i;
          const sign = i ? 1 : -1;
          move(scope, el, [
            [start,'translateX(' + (-42*sign) + '%) scale(.79)',0,snap],
            [start+380,'translateX(' + sign + '%) scale(1.02) rotate(' + 1.5*sign + 'deg)'],
            [start+550,'rotate(' + sign + 'deg)']
          ]);
        });
      };
    }
  });

  function callback(scope,sheet,note) {
    const lunch = scope.variant === 1;
    const list = sheet.querySelector('ol');
    const card = sketch(scope,sheet,'um-call',`
      <svg viewBox="0 0 400 170" fill="#141412">
        ${lunch ? `
          <text x="21" y="46">Перезвоню</text>
          <text x="21" y="79">до обеда</text>
          <text x="21" y="132" class="um-late">Уже 16:00</text>
          <g transform="translate(308 82)" stroke="#151617" stroke-width="4" fill="none">
            <circle r="69" fill="#fff2cf"/>
            ${Array.from({length:12},(_,i)=>'<path d="M0 -63v8" transform="rotate('+30*i+')"/>').join('')}
            <path class="um-hour" d="M0 0V-33" stroke-width="7" stroke-linecap="round"/>
            <path class="um-minute" d="M0 0V-48" stroke="#154ab9" stroke-linecap="round"/>
            <circle r="4" fill="#ff8031"/>
          </g>` : `
          <text x="22" y="60">Горячий клиент</text>
          <text x="22" y="117" class="um-late">Через 6 часов…</text>
          <g stroke="#18283d" stroke-width="4">
            <path d="M300 112V30a15 15 0 0 1 30 0v82a26 26 0 1 1-30 0Z" fill="#fff"/>
            <path d="M338 33h18m-18 17h10m-10 17h18m-18 17h10"/>
            <path class="um-temperature" d="M315 129V30" stroke-width="17" stroke-linecap="round"/>
            <circle class="um-ice" cx="315" cy="133" r="18" stroke="none"/>
          </g>
          <g stroke="#075fe5" stroke-width="3.7" fill="none" stroke-linejoin="round" class="um-flake">
            ${[0,60,120].map(i=>'<path transform="translate(247 84) rotate('+i+')" d="M0-29v58m-9-53 9 8 9-8M-9 24l9-8 9 8"/>').join('')}
          </g>`}
      </svg>`);
    card.style.top = list.offsetTop + list.offsetHeight/2 + 'px';
    dissolve(scope,[list],card);
    if (lunch) {
      for (const [part,from,to] of [['hour',30,120],['minute',0,1080]]) {
        scope.animate(card.querySelector('.um-'+part),{transform:['rotate('+from+'deg)','rotate('+to+'deg)']},
          {delay:350,duration:1510,easing:'ease-in-out'});
      }
    } else {
      const paint = ['#ea511e','#075fe5'];
      scope.animate(card.querySelector('.um-temperature'),{stroke:paint,strokeDasharray:['99 100','9 100']},
        {delay:430,duration:1330,easing:drift});
      scope.animate(card.querySelector('.um-ice'),{fill:paint},{delay:430,duration:1330,easing:drift});
      move(scope,card.querySelector('.um-flake'),[
        [1430,'scale(.4) rotate(-35deg)',0], [2040,'scale(1) rotate(0)']
      ]);
    }
    scope.animate(card.querySelector('.um-late'),{opacity:[0,1]},{delay:1310,duration:410});
    answer(scope,note,lunch ? 'А обед в каком<br>часовом поясе?' : 'Звоним или уже<br>размораживаем?');
  }

  const sales = document.querySelector('#story-sales .sales-art');
  if (sales) motion.add({
    id: 'clip', label: 'Не упустить клиента', tab: 'story-sales', target: sales, duration: [3600,4300,4300],
    variants: ['Не упустить клиента','До обеда','Горячий клиент'],
    setup() {
      const sheet = sales.querySelector('.sales-sheet');
      const note = sales.querySelector('.sales-note');
      const hold = prop(sales, 'sales-note um-margin', 'Я&nbsp;его держу.<br>А&nbsp;вы звоните!');
      const clip = prop(sheet, 'um-clip', `
        <svg viewBox="0 0 56 90" fill="none" stroke-linecap="round">
          <g transform="rotate(18 28 45)">
            <path d="M37 33V17a11 11 0 0 0-22 0v55a14 14 0 0 0 28 0V47" stroke="#003cb4" stroke-width="5"/>
            <path d="M43 47v-9a8 8 0 1 0-16 0v28" stroke="#004ae2" stroke-width="5"/>
            <path d="M16 70V17a10 10 0 0 1 11-10M28 66V39q0-7 7-7" stroke="#80c0ff" stroke-width="1.5"/>
          </g>
          <path class="um-catch" stroke="#F36C11" stroke-width="3.5" d="M14 13 10 6M7 25l-5-3M8 35l-5 2"/>
        </svg>`);
      return scope => {
        if (scope.variant) return callback(scope,sheet,note);
        const base = 'translate(0,0) rotate(1.7deg)';
        move(scope, sheet, [
          [0,base,1,drop],
          [900,'translate(-1%,4%) rotate(-2deg)',1,drop],
          [1260,'translate(-3%,14%) rotate(-6deg)',1,snap],
          [1470,'translate(-2%,10%) rotate(-3deg)'],
          [1620,'translate(-2%,11%) rotate(-4deg)'],
          [2180,'translate(0,-1%) rotate(2deg)'], [2360,base]
        ]);
        move(scope, clip, [
          [930,'translate(15%,-75%) rotate(21deg)',0,drop],
          [1250,'translateY(2%) rotate(-5deg)',1,snap],
          [1480,'translateY(0) rotate(0)'], [3080,'rotate(0)'],
          [3430,'translateY(-20%) rotate(6deg)',0]
        ]);
        scope.animate(clip.querySelector('.um-catch'), {opacity:[0,1,1,0]}, {delay: 1220, duration: 420});
        move(scope, note, [
          [0,'rotate(-5deg)'], [370,'translate(5%,12%) rotate(5deg)',0],
          [3060,'translate(3%,8%) rotate(0deg)',0],
          [3460,'translateY(0) rotate(-5deg)']
        ]);
        move(scope, hold, [
          [1400,'translate(0,9%) rotate(1deg)',0],
          [1740,'translate(0,0) rotate(-5deg)'],
          [2830,'translate(0,0) rotate(-5deg)'],
          [3100,'translate(3%,7%) rotate(-1deg)',0]
        ]);
      };
    }
  });

  function digest(scope,recipe,scene) {
    const cookie = scope.variant === 2;
    recipe.innerHTML = cookie ?
      '<b>Сайт спрашивает</b><span>Принять все cookie?</span><span>Поздно. Уже съел</span>' :
      '<b>Отчёт на 40 страниц</b><span>А в двух словах?</span><span>Заявки есть</span>';
    scene.innerHTML = `<svg viewBox="0 0 160 144">
      ${cookie ? `
        <mask id="um-nibbles" maskUnits="userSpaceOnUse" x="0" y="0" width="160" height="144">
          <rect fill="white" width="160" height="144"/>
          <g fill="black">
            <path d="M75-5Q66 27 89 26Q74 55 109 52Q96 78 151 71V-5Z"/>
            <path d="M153 24Q68 29 82 59Q57 69 84 89Q68 119 144 129Z"/>
            <path d="M135 139Q128 98 62 100Q76 73 49 67Q59 50 42 39Q43 10 1 4L-6 146Z"/>
          </g>
        </mask>
        <g mask="url(#um-nibbles)">
          <circle cx="80" cy="74" r="63" fill="#a35b22"/>
          <circle cx="80" cy="71" r="62" fill="#f3bd71" stroke="#e09b50" stroke-width="5"/>
          ${[[41,50],[81,26],[86,88],[102,61],[60,105],[89,113],[61,64],[118,89],[55,38],[108,40],[35,80]].map(([x,y],i) =>
            '<path transform="translate('+x+' '+y+') rotate('+i*43+')" d="M-6 0Q-7-10 5-6L7 3Q4 9-5 5Z" fill="#532f1a" stroke="#d69448" stroke-width="2"/>').join('')}
        </g>
        <g class="um-crumbs" fill="#c38443">
          <circle cx="108" cy="84" r="6"/><circle cx="94" cy="92" r="4"/>
          <circle cx="118" cy="96" r="3"/><circle cx="77" cy="62" r="5"/>
        </g>` : `
        ${Array.from({length:6}, (_, i) => `<g class="um-sheet">
          <path d="M31 12h98v120H31Z" fill="#fffdf7" stroke="#402e1e" stroke-width="2.6"/>
          <path d="M48 30h32m-32 10h65m-65 74h65" stroke="#1b1917" stroke-width="4"/>
          <path d="M56 100V85m24 15V70m24 30V56" stroke="${i===5?'#0849d6':'#f28832'}" stroke-width="16"/>
        </g>`).join('')}`}
    </svg>`;
    const [question,reply] = recipe.querySelectorAll('span');
    for (const [el,delay] of [[question,660],[reply,2490]]) {
      scope.animate(el,{opacity:[0,1],transform:['translateY(12%)','translateY(0)']},{delay,duration:350,easing:drift});
    }
    if (cookie) {
      scene.querySelectorAll('mask path').forEach((el,i) =>
        scope.animate(el,{opacity:[0,1]},{delay:1260+i*430,duration:130}));
      const crumbs = scene.querySelector('.um-crumbs');
      move(scope,crumbs,[[1280,'translateY(-21px)',0],[2150,'translateY(4px)'],[2610,'translateY(9px)']]);
      move(scope,scene.querySelector('g[mask]'),[[2080,'translateY(0)'],[2440,'translateY(-15px)',0]]);
    } else {
      scene.querySelectorAll('.um-sheet').forEach((el,i) => {
        const start = 80+i*155, angle = (i-2.5)*9;
        move(scope,el,[
          [start,'translateY(-23px) rotate(0)',0,drop],
          [start+330,'rotate('+angle+'deg)'],[1610,'rotate('+angle+'deg)'],[2320,'rotate(0)',i===5?1:0]
        ]);
      });
    }
  }

  const icon = document.querySelector('.su-work-v1__reports-icon');
  if (icon) motion.add({
    id: 'coffee', label: 'Кофе с отчётом', target: icon, duration: [4600,4300,4300],
    variants: ['Кофе с отчётом','В двух словах','Принять cookie'],
    setup() {
      const item = icon.parentElement;
      const title = item.querySelector('.su-work-v1__script--reports');
      const detail = item.querySelector('.su-work-v1__small--reports');
      const baseRecipe = prop(item, 'um-recipe',
        '<b>Состав маркетолога</b><span>75% кофе</span><span>25% ещё кофе</span>');
      const baseScene = prop(icon.parentElement, 'um-coffee', `
        <svg viewBox="0 0 160 144" fill="none">
          <defs>
            <linearGradient id="um-glaze" x2=".7" y2="1">
              <stop stop-color="#f8faf9"/><stop offset=".22" stop-color="#fff"/>
              <stop offset=".63" stop-color="#f8f6ef"/><stop offset=".93" stop-color="#c5c6bf"/>
              <stop offset="1" stop-color="#a8a79e"/>
            </linearGradient>
            <linearGradient id="um-inside" x2=".8" y2="1">
              <stop stop-color="#858278"/><stop offset=".3" stop-color="#d5d4cb"/>
              <stop offset=".8" stop-color="#fffff8"/><stop offset="1" stop-color="#fff"/>
            </linearGradient>
            <radialGradient id="um-espresso" cx=".46" cy=".46" r=".55" fx=".34" fy=".26">
              <stop stop-color="#361808"/><stop offset=".66" stop-color="#552207"/>
              <stop offset=".83" stop-color="#883f10"/><stop offset=".95" stop-color="#c1792e"/>
              <stop offset="1" stop-color="#713107"/>
            </radialGradient>
            <linearGradient id="um-residue" x2="1" y2=".6">
              <stop stop-color="#9c5d22" stop-opacity=".85"/><stop offset=".49" stop-color="#c58942" stop-opacity=".2"/>
              <stop offset=".72" stop-color="#bc7834" stop-opacity=".54"/><stop offset="1" stop-color="#743607" stop-opacity=".76"/>
            </linearGradient>
          </defs>
          <g class="um-stain" stroke="#98531c">
            <path stroke="url(#um-residue)" stroke-width="9"
              d="M92 20c25 4 41 22 42 49 1 11-2 23-10 34-8 13-27 24-45 23-25 0-51-23-52-52-2-26 20-55 50-55l10 1"/>
            <path stroke-width="1.8" opacity=".58" stroke-dasharray="31 7 11 1 3 2 22 4 38 11"
              d="M135 73c0-31-24-54-56-54s-55 25-55 55 25 54 57 54 54-22 54-55Z"/>
            <path opacity=".5" stroke-width="3" stroke-linecap="round"
              d="M36 53q8-20 27-25m24 95q20-2 32-19m-66 16q-11-6-16-14"/>
            <g fill="#9b5819" stroke="none" opacity=".61">
              <circle cx="19" cy="51" r="3"/><circle cx="11" cy="56" r="1.4"/>
              <circle cx="24" cy="39" r="1.8"/><circle cx="125" cy="109" r="2.5"/>
              <circle cx="132" cy="111" r="1.5"/><circle cx="135" cy="117" r="2"/>
              <path d="M34 108q16 17 35 17c-13 6-26-5-35-17Z"/>
            </g>
          </g>
          <g class="um-pie" stroke="#0045ea" stroke-linecap="round" stroke-linejoin="round" stroke-width="5.6">
            <path d="M134 72a54 54 0 1 1-54-54V72Z"/>
            <path class="um-slice" d="M80 18a54 54 0 0 1 54 54H80Z" fill="#0045ea"/>
          </g>
          <g class="um-cup">
            <g transform="rotate(-34 80 72)">
              <path d="M138 60q32-4 32 12t-32 12" stroke="#afaea6" stroke-width="12"/>
              <path d="M138 59q32-4 32 12t-32 12" stroke="url(#um-glaze)" stroke-width="11"/>
              <path d="M144 56q25-4 26 12" stroke="white" stroke-width="2.5"/>
            </g>
            <circle cx="80" cy="72" r="67" fill="url(#um-glaze)" stroke="#d4d0c6"/>
            <circle cx="80" cy="71" r="61" fill="url(#um-inside)"/>
            <circle cx="80" cy="72" r="55" fill="url(#um-espresso)" stroke="#965127"/>
            <g class="um-crema">
              <path fill="#f3c57c" opacity=".48"
                d="M30 57q11-36 49-36c-16 5-23 13-26 20q-8 12-23 16ZM114 110q-29 29-65 3 23 11 40 2t25-5Z"/>
              <path d="M43 40q8-10 25-14M36 51l2-4" stroke="#fff9ec" opacity=".8" stroke-linecap="round" stroke-width="3"/>
              <path d="M126 83q-5 24-28 30" stroke="#fed899" stroke-width="2" opacity=".62"/>
              <g fill="#6c310f" stroke="#dda964">
                <circle cx="53" cy="38" r="3.5"/><circle cx="49" cy="44" r="2"/><circle cx="44" cy="45" r="1.5"/>
                <circle cx="110" cy="112" r="3"/><circle cx="104" cy="115" r="1.5"/>
              </g>
            </g>
          </g>
        </svg>`);
      return scope => {
        const recipe = scope.variant ? sketch(scope,item,'um-recipe') : baseRecipe;
        const scene = scope.variant ? sketch(scope,item,'um-coffee') : baseScene;
        // Follow the unchanged image box, including the small grid cell on phones.
        const align = () => {
          Object.assign(scene.style, {
            left: icon.offsetLeft + 'px', top: icon.offsetTop + 'px',
            width: icon.offsetWidth + 'px'
          });
          const stacked = getComputedStyle(item).display === 'grid';
          Object.assign(recipe.style, {
            left: (stacked ? title.offsetLeft : 0) + 'px',
            top: title.offsetTop + 'px',
            right: stacked ? '8px' : '0',
            height: (detail.offsetTop + detail.offsetHeight - title.offsetTop) + 'px'
          });
        };
        align();
        window.addEventListener('resize', align);
        scope.cleanup(() => window.removeEventListener('resize', align));
        if (scope.variant) {
          digest(scope, recipe, scene);
          dissolve(scope,[title,detail],recipe);
          dissolve(scope,[icon],scene);
          return;
        }
        for (const original of [title, detail]) {
          scope.animate(original, {opacity:[1,0,0,1],offset:[0,.06,.93,1]}, {duration:4520});
        }
        scope.animate(recipe, {opacity:[0,1,1,0],offset:[0,.06,.94,1]}, {delay:230,duration:3990});
        for (const [i, line] of recipe.querySelectorAll('span').entries()) {
          scope.animate(line,{opacity:[0,1],transform:['translateY(12%)','translateY(0)']},
            {delay:i ? 3080 : 2100,duration:290,easing:drift});
        }

        scope.animate(scene, {opacity: [0,1,1,0],offset: [0,.03,.94,1]}, {duration: 4460});
        scope.animate(icon, {opacity: [1,0,0,1],offset: [0,.06,.94,1]}, {duration: 4460});
        move(scope, scene.querySelector('.um-cup'), [
          [0,'translate(-55px,-47px) rotate(-23deg) scale(1.19)',0],
          [350,'translate(-4px,-5px) rotate(-6deg) scale(1.05)',1,drop],
          [490,'rotate(-2deg) scale(.98)',1,snap],
          [610,'rotate(0) scale(1)'], [1280,'rotate(0) scale(1)'],
          [1590,'translate(4px,-6px) rotate(7deg) scale(1.07)'],
          [1940,'translate(32px,-78px) rotate(-11deg) scale(1.2)',0]
        ]);
        move(scope, scene.querySelector('.um-crema'), [
          [250,'rotate(-20deg)'], [720,'rotate(13deg)'],
          [1200,'rotate(3deg)'], [1810,'rotate(24deg)']
        ]);
        scope.animate(scene.querySelector('.um-stain'), {
          opacity:[0,1,1,0], offset:[0,.06,.73,1]
        }, {delay: 590, duration: 2430});
        const pie = scene.querySelector('.um-pie');
        for (const [i,path] of [...pie.children].entries()) {
          const length = path.getTotalLength();
          path.style.strokeDasharray = length;
          scope.animate(path, [
            {strokeDashoffset: String(length), opacity:0},
            {strokeDashoffset: String(length*.97), opacity:1, offset:.07},
            {strokeDashoffset: '0', opacity:1}
          ], {delay:2300+530*i, duration:i ? 430 : 740, easing:drift});
        }
        const wedge = pie.querySelector('.um-slice');
        scope.animate(wedge, {fillOpacity:[0,1]}, {delay:3130,duration:290});
        move(scope, pie, [
          [3160,'rotate(0)'], [3480,'rotate(5deg)'], [3740,'rotate(0)'],
          [4140,'rotate(0)'], [4440,'rotate(-5deg) scale(.85)',0]
        ]);
        scope.animate(wedge, [
          {transform:'translate(0,0)',easing:snap},
          {transform:'translate(14px,-14px)',offset:.64,easing:drift},
          {transform:'translate(9px,-9px)'}
        ], {delay:3220,duration:550});
      };
    }
  });
})();
