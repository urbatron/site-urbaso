(() => {
  'use strict';
  const motion = window.UrbaMotion;
  if (!motion) return;
  const $ = sel => document.querySelector(sel);
  const ease = 'cubic-bezier(.39,0,.32,1)';
  function path(scope, node, keys) {
    const duration = keys[keys.length-1][0];
    return scope.animate(node, keys.map(([ms, transform, opacity = 1, easing = ease]) =>
      ({offset:ms/duration, transform, opacity, easing})), {duration});
  }

  // Temporary cutouts never intercept a click or outlive an interrupted scene.
  function cutout(scope, parent, name, html) {
    const piece = document.createElement('span');
    piece.className = name;
    piece.setAttribute('aria-hidden','true');
    piece.innerHTML = html;
    parent.append(piece);
    scope.cleanup(() => piece.remove());
    return piece;
  }

  function balloon(scope, strip) {
    const paper = cutout(scope, strip, 'um-sketch', `
      <svg viewBox="0 0 100 180" fill="none" stroke-linecap="round">
        <path d="M47 54Q31 75 55 95T46 126" stroke="#26202c" stroke-width="2"/>
        <g style="transform-origin:47px 80px">
          <path fill="#fa5b1b" d="M45 86C10 74 1 11 45 8C92 5 88 71 50 86L55 91L41 92Z"/>
          <path stroke="#fff4e0" stroke-width="5" d="M20 42q-1-17 16-23"/>
        </g>
        <g transform="rotate(6 49 136)">
          <rect x="7" y="106" width="79" height="58" rx="4" fill="#fffdf3" stroke="#044ee9" stroke-width="3"/>
          <path d="M9 118H86M14 112h1m6 0h1m6 0h1" stroke="#044ee9" stroke-width="3"/>
          <path d="M17 128h31m-31 6h21m-21 7h30" stroke="#22201f" stroke-width="3"/>
          <path d="M17 152h13M68 131v14" stroke="#044ee9" stroke-width="8"/>
        </g>
      </svg>`);
    path(scope,paper,[
      [0,'translateY(17%) rotate(9deg)',0], [400,'translateY(8%) rotate(12deg)'],
      [1210,'translateY(0) rotate(5deg)'], [2030,'translateY(-21%) rotate(14deg)'],
      [2680,'translateY(-58%) rotate(5deg)',0]
    ]);
    path(scope,paper.querySelector('g'),[
      [0,'scale(.08)'],[460,'scale(.24)'],[1220,'scale(1)'],[1600,'scale(.96)']
    ]);
  }

  function menu(scope, strip) {
    const burger = cutout(scope, strip, 'um-sketch', `
      <svg viewBox="0 0 100 100" fill="#ffb238" stroke-linecap="round">
        <path d="M9 37a41 33 0 0 1 82 0q1 5 -4 5H13q-4 0 -4 -5Z"/>
        <path d="M29 24l4-3m12 6 3-4m9-7 3 2m9 9 3 1" stroke="#fff4be" stroke-width="4"/>
        <path d="M10 72h80q0 17-11 17H22Q8 89 10 72Z"/>
        <path d="M8 52H91L70 70 50 58 31 68Z" fill="#ffdd4c"/>
        <path d="M10 47q7 -7 16 0t16 0t16 0t16 0t16 0" fill="none" stroke="#65a456" stroke-width="8"/>
        <rect x="6" y="56" width="88" height="15" rx="8" fill="#773525" />
      </svg><i></i><i></i><i></i>`);
    path(scope,burger,[
      [0,'rotate(8deg) scale(.8)',0],[400,'rotate(8deg) scale(1)'],
      [1330,'rotate(8deg) scale(1)'],[1670,'rotate(-2deg) scale(1.09)'],
      [2000,'rotate(7deg)'],[2950,'rotate(7deg)'],[3400,'rotate(16deg) scale(.75)',0]
    ]);
    const [food, ...lines] = burger.children;
    for (const [i,line] of lines.entries()) {
      path(scope,line,[
        [0,'translateY(0)'], [800,'translateY(0)'],
        [1290,'translateY('+(i-1)*155+'%)'],
        [1660,'translateY('+(i-1)*100+'%)',0]
      ]);
    }
    path(scope,food,[[0,'scaleY(.04)',0],[1030,'scaleY(.04)',0],[1680,'scaleY(1)']]);
  }

  // Everything happens on the wireframe, behind the original photograph.
  const wire = $('.su-hero-v2__artboard img.wire');
  if (wire) motion.add({
    id:'logo', label:'Логотип покрупнее', target:wire, duration:3710,
    variants:['Логотип покрупнее','Больше воздуха','Меню на вынос'],
    setup() {
      const strip = document.createElement('span');
      strip.className = 'wire um-logo';
      strip.setAttribute('aria-hidden','true');
      strip.innerHTML = `
        <span class="um-brand"><b>ЛО<br>ГО</b></span>
        <span class="um-brief">Логотип<br>покрупнее</span>
        <span class="um-response">А сайт куда?</span>`;
      wire.after(strip);
      const [brand, brief, reply] = strip.children;
      return scope => {
        const [request, answer, draw] = [
          ['Логотип<br>покрупнее','А сайт куда?'],
          ['Больше<br>воздуха','Сайт улетел!',balloon],
          ['Меню<br>бургером','А соус?',menu]
        ][scope.variant];
        brief.innerHTML = request;
        reply.textContent = answer;
        path(scope,brief,[
          [0,'translate(-3px,10px) rotate(2deg)',0],
          [305,'translateY(0) rotate(6deg)'], [1620,'translateY(0) rotate(6deg)'],
          [1950,'translateY(-8px) rotate(4deg)',0]
        ]);
        if (draw) draw(scope, strip);
        else path(scope,brand,[
          [0,'scale(.14)',0],[450,'scale(.14)',0],[720,'scale(.25)'],
          [1160,'scale(.54)'],[1370,'scale(.54)'],[1880,'scale(1)'],
          [2920,'scale(1)'],[3440,'scale(.17)',0]
        ]);
        path(scope,reply,[
          [0,'rotate(2deg) translateY(8px)',0],[1900,'rotate(2deg) translateY(8px)',0],
          [2220,'rotate(5deg) translateY(0)'], [3050,'rotate(5deg) translateY(0)'],
          [3410,'rotate(7deg) translateY(-5px)',0]
        ]);
      };
    }
  });

  const note = $('.su-hero-v2__sticky');
  const tape = $('.su-hero-v2__sticky-tape');
  let hand;
  if (note && tape) motion.add({
    id:'tape',label:'Сбежавший скотч',target:note,ready:() => !!hand?.naturalWidth,duration:3160,
    variants:['Сбежавший скотч','Одна правка'],
    setup() {
      const rail = document.createElement('span');
      rail.className = 'um-arm';
      rail.setAttribute('aria-hidden','true');
      hand = new Image();
      hand.addEventListener('load', motion.schedule);
      hand.alt = '';
      hand.decoding = 'async';
      hand.fetchPriority = 'low';
      hand.src = '/assets/motion/hand.webp';
      rail.append(hand);
      document.body.append(rail);
      return scope => {
        if (scope.variant === 1) {
          const slips = ['Одна<br>правка','И ещё<br>одна','И ещё<br>чуть-чуть','Правка одна.<br>В трёх томах'];
          for (const [i,text] of slips.entries()) {
            const slip = cutout(scope, note, 'um-revisions', text);
            const angle = [-7,6,-3,5][i];
            const still = 'translateY('+(-9+i*5)+'%) rotate('+angle+'deg)';
            const at = i*490;
            path(scope,slip,[
              [0,'translateY(-43%) rotate(-12deg)',0],
              [at+15,'translateY(-43%) rotate(-12deg)',0],
              [at+375,still],[2480-i*45,still],[3040-i*55,'translateY(25%) rotate(12deg)',0]
            ]);
          }
          return;
        }
        if (!hand.naturalWidth) return;
        const box = tape.getBoundingClientRect();
        const x = box.left + box.width*.56, y = box.top + box.height*.56;
        const dir = x < innerWidth/2 ? -1 : 1;
        const reach = dir < 0 ? x : document.documentElement.clientWidth-x;
        const size = dir < 0 ? Math.max(308, reach*1.64) : Math.max(270, Math.min(390, innerWidth*.46), reach*1.35);
        const angleIn = dir < 0 ? Math.max(14, 91 - 82*reach/size) : 0;
        rail.style.top = (scrollY + y - size*.6)+'px';
        rail.style.height = (size*1.8)+'px';
        hand.style.width = size+'px';
        hand.style.left = (x - size*.045)+'px';
        hand.style.top = (size*(.6-.345))+'px';
        rail.style.display = 'block';
        scope.cleanup(() => rail.style.removeProperty('display'));
        const press = (distance, level, angle, scale=1) =>
          'translate('+dir*distance+'px,'+level+'px) scaleX('+dir+') rotate('+(angle + angleIn)+'deg) scale('+scale+')';
        const away = press(reach+size*.24,dir < 0 ? 115 : 52,8);
        path(scope, hand, [
          [0,away,0],[720,away],[1290,press(20,12,-7,1.08)],
          [1470,press(0,7,-4,.98)],[1660,press(-4,0,-6,1.02)],
          [1910,press(5,1,-7,1.05)],[2040,press(-2,0,-5,.98)],
          [2210,press(4,4,-3,1.03)],[2700,away]
        ]);
        scope.animate(note,[
          {translate:'0 0',rotate:'0deg'}, {translate:'0 4px',rotate:'-1deg',offset:.14},
          {translate:'0 13px',rotate:'-6deg',offset:.35},{translate:'0 13px',rotate:'-6deg',offset:.57},
          {translate:'0 -1px',rotate:'.9deg',offset:.73},{translate:'0 0',rotate:'0deg'}
        ],{duration:2220});
        scope.animate(tape,[
          {rotate:'0deg', scale:'1',filter:'drop-shadow(0 0 0 transparent)'},
          {rotate:'16deg',scale:'1 .72',filter:'drop-shadow(4px 7px 3px #64390052)',offset:.22},
          {rotate:'16deg',scale:'1 .72',filter:'drop-shadow(4px 7px 3px #64390052)',offset:.75},
          {rotate:'0deg',scale:'1',filter:'drop-shadow(0 0 0 transparent)'}
        ],{duration:1660});
      };
    }
  });

  // Three connected sweeps, with a pause only when the price is found.
  function sweep(from, control1, control2, to, start, end, samples = 24) {
    return Array.from({length:samples}, (_,i) => {
      const t = (i+1)/samples;
      const u = 1-t;
      return [start + (end-start)*t, ...from.map((v,k) =>
        u*u*u*v + 3*u*u*t*control1[k] + 3*u*t*t*control2[k] + t*t*t*to[k])];
    });
  }

  // Keep the live caption accessible and untouched, even during a tab change.
  function quip(scope, first, last) {
    const sticky = $('.markup-sticky');
    const a = cutout(scope,sticky,'um-quip',first);
    const b = cutout(scope,sticky,'um-quip',last);
    scope.animate(sticky.firstElementChild,[
      {opacity:1},{opacity:0,offset:.06},{opacity:0,offset:.92},{opacity:1}
    ],{duration:3800});
    path(scope,a,[
      [0,'translateY(5%)',0],[230,'translateY(5%)',0],[500,'translateY(0)'],
      [1590,'translateY(0)'],[1880,'translateY(-7%)',0]
    ]);
    path(scope,b,[
      [0,'translateY(6%)',0],[1880,'translateY(6%)',0],[2170,'translateY(0)'],
      [3150,'translateY(0)'],[3460,'translateY(-5%)',0]
    ]);
  }

  function hotCold(scope,before) {
    const glass = cutout(scope,demo,'um-mercury',`
      <svg viewBox="0 0 42 140" fill="none">
        <path d="M10 100V14a11 11 0 0 1 22 0v86a19 19 0 1 1 -22 0Z" fill="#fffdf3" stroke="#1b1a14" stroke-width="2.5"/>
        <path d="M21 15v103" stroke="#ebe4cf" stroke-width="12" stroke-linecap="round"/>
        <path d="M30 25h-6m6 11h-4m4 11h-6m6 11h-4m4 11h-6m6 11h-4m4 11h-6" stroke="#231b17" stroke-width="2"/>
        <path class="um-fluid" d="M21 116V17" stroke="#0049ed" stroke-width="8" stroke-linecap="round"/>
        <circle cx="21" cy="116" r="13" fill="#0049ed"/>
        <path d="M13 118q0 -6 5 -7" stroke="white" stroke-width="3" stroke-linecap="round"/>
      </svg>`);
    const cursor = cutout(scope,demo,'um-seeker',`
      <svg viewBox="0 0 40 48">
        <path d="M3 4v36l10-10 7 15 9-5-7-13h14Z" stroke-linejoin="round" fill="#1e1d18" stroke="white" stroke-width="3"/>
      </svg>`);
    const pose = (x,y,angle) => 'translate('+x+'cqw,'+y+'cqw) rotate('+angle+'deg)';
    const end = before ? pose(50,84,-20) : pose(58,35,10);
    path(scope,cursor,[
      [0,pose(72,20,20),0],[650,pose(56,16,-7)],
      [1330,pose(63,24,16)], [2100,end],[3000,end],[3590,pose(72,42,12),0]
    ]);
    path(scope,glass,[
      [0,'translateY(25%) rotate(-12deg)',0],[430,'rotate(-6deg)'],
      [1600,'rotate(-6deg)'], [2290,'rotate(2deg)'],
      [3120,'rotate(2deg)'],[3650,'translateY(-17%) rotate(9deg)',0]
    ]);
    const ink = before ? '#0049ed' : '#f64d08';
    scope.animate(glass.querySelector('.um-fluid'),[
      {strokeDasharray:'100',strokeDashoffset:96,stroke:'#0049ed'},
      {strokeDasharray:'100',strokeDashoffset:66,stroke:'#0049ed',offset:.47},
      {strokeDasharray:'100',strokeDashoffset:before ? 98 : 0,stroke:ink}
    ],{delay:440,duration:1790,easing:'ease-in-out'});
    scope.animate(glass.querySelector('circle'),{fill:['#0049ed',ink]},{delay:1240,duration:930});
    quip(scope,'Где цена?<br>Холодно…',before ? 'Я уже<br>замёрз!' : 'Горячо!<br>Вот она');
  }

  function treasure(scope,before) {
    const end = before ? [43,87] : [27,38];
    const map = cutout(scope,demo,'um-treasure',`
      <svg viewBox="0 0 100 100" fill="none" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">
        <g transform="translate(21 ${before ? 38 : 66})">
          <circle r="8" fill="#f3dfae" stroke="#5d3c21"/>
          <circle r="6.3" fill="#fff9eb" stroke="#996331" stroke-width=".5"/>
          <g class="um-needle">
            <path d="M-2 0L0 -5.8L2 0" fill="#f8550a"/><path d="M-2 0L0 5.8L2 0" fill="#004adb"/>
            <circle r="1" fill="#342d25"/>
          </g>
        </g>
        <path class="um-trail" stroke="#102c72" d="${before ?
          'M19 49q-6 21 3 14c7 -5 -11 -9 -6 11Q18 89 38 87' :
          'M20 56q-5 -14 5 -9c10 6 -8 13 -9 1Q15 35 22 38'}"/>
        <g transform="translate(${end.join(' ')})">
          <path class="um-mark" d="M-3 -3.2L3 3.5M3 -3L-3.5 3" stroke="#fa540e" stroke-width="2"/>
        </g>
      </svg>`);
    path(scope,map,[
      [0,'translateY(3%)',0],[410,'translateY(0)'],
      [3090,'translateY(0)'],[3610,'translateY(2%)',0]
    ]);
    path(scope,map.querySelector('.um-needle'),[
      [0,'rotate(-140deg)'],[875,'rotate(105deg)'],[1580,'rotate(-26deg)'],
      [2130,before?'rotate(133deg)':'rotate(17deg)']
    ]);
    const trail = map.querySelector('.um-trail');
    const dashes = Math.ceil(trail.getTotalLength()/2.9);
    scope.animate(trail,Array.from({length:dashes+1},(_,i) => ({
      strokeDasharray:'1.2 1.7 '.repeat(i)+'0 160', opacity:i ? 1:0, easing:'steps(1,end)'
    })),{duration:1460,delay:510});
    path(scope,map.querySelector('.um-mark'),[
      [0,'scale(2)',0],[1970,'scale(2)',0],[2290,'scale(1)']
    ]);
    quip(scope,'Где тут<br>зарыт клад?',before?'Копайте<br>глубже!':'Это цена.<br>Её не прячут');
  }

  const demo = $('.markup-desk'), fee = $('.markup-fee');
  if (demo && fee) motion.add({
    id:'price',label:'Где цена?',target:$('.markup-phone'),duration:4030,
    variants:['Где цена?','Горячо или холодно?','Карта сокровищ'],
    setup() {
      const lens = document.createElement('span');
      lens.className = 'um-lens';
      lens.setAttribute('aria-hidden','true');
      lens.innerHTML = '<i></i><b></b>';
      demo.append(lens);
      const phone = $('.markup-phone');
      $('.markup-switch').addEventListener('click', event => {
        motion.cancel('price');
        if (event.target.closest('button')) motion.request('price', phone);
      });
      return scope => {
        const before = demo.dataset.state === 'before';
        if (scope.variant === 1) return hotCold(scope,before);
        if (scope.variant === 2) return treasure(scope,before);
        const rect = demo.getBoundingClientRect(), badge = fee.getBoundingClientRect();
        const cx = (badge.left+badge.width*.46-rect.left)*100/rect.width-10;
        const cy = (badge.top+badge.height*.38-rect.top)*100/rect.width-10;
        const transform = (x,y,r,s=1) =>
          'translate('+x+'cqw,'+y+'cqw) rotate('+r+'deg) scale('+s+')';
        const scan = [
          [0, 7, 16, -24],
          ...sweep([7,16,-24],[7,16,-24],[65,11,8],[42,29,4],0,890),
          ...sweep([42,29,4],[19,47,0],[41,65,-10],[41,65,-10],890,1780)
        ].map(([ms,x,y,a]) => [ms,transform(x,y,a),Math.min(1,ms/360),'linear']);
        if (before) {
          path(scope,lens,[...scan,[2350,transform(41,65,-10)],
            [3040,transform(59,73,-25,.88),0]]);
          return;
        }

        // Give the price tag and glass exactly the same return trajectory.
        // Fee is inside a phone tilted 4 degrees, so undo that rotation locally.
        const pickup = [41,65,-10, .64], finish = [cx,cy,-6,1];
        const rise = [[2220,...pickup], ...sweep(pickup,pickup,finish,finish,2220,3110)];
        path(scope,lens,[...scan,
          ...rise.map(([ms,x,y,a])=>[ms,transform(x,y,a),1,'linear']),
          [3360,transform(cx,cy,-6)], [3930,transform(64,12,-16,.9),0]]);
        const angle = -4 * Math.PI / 180;
        const tag = ([ms,x,y,a,s]) => [ms,transform(
          (x-cx)*Math.cos(angle)-(y-cy)*Math.sin(angle),
          (y-cy)*Math.cos(angle)+(x-cx)*Math.sin(angle),a+6,s
        ),1,'linear'];
        path(scope,fee,[
          [0,transform(0,0,0)],[330,transform(0,2,0,.95),0],
          [1590,tag(rise[0])[1],0],[1940,tag(rise[0])[1]],
          ...rise.map(tag)
        ]);
        scope.animate(fee,[
          {backgroundColor:'transparent'}, {backgroundColor:'#fff1ab',offset:.19},
          {backgroundColor:'#fff1ab',offset:.73}, {backgroundColor:'transparent'}
        ],{delay:1590,duration:1850,fill:'none'});
      };
    }
  });
})();
