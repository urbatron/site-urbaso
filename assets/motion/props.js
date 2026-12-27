(() => {
  'use strict';
  const motion = window.UrbaMotion;
  if (!motion) return;
  const $ = sel => document.querySelector(sel);
  const ease = 'cubic-bezier(.44,.02,.22,1)';
  function path(scope, node, keys) {
    const duration = keys[keys.length-1][0];
    return scope.animate(node, keys.map(([ms, transform, opacity = 1, easing = ease]) =>
      ({offset:ms/duration, transform, opacity, easing})), {duration});
  }

  const photo = $('.su-hero-v2__artboard img.portrait');
  const chart = $('.su-hero-v2__artboard .dash');
  if (photo) motion.add({
    id:'portrait', label:'Живой портрет', target:photo, ready:() => !!photo.naturalWidth, delay:800, duration:3140,
    setup() {
      // The image is one transparent cutout. Articulate only the upper part:
      // lock the feet and hands, pivot at the collar, rest on the exact original.
      const copy = document.createElement('span');
      copy.className = 'portrait um-cutout';
      const head = document.createElement('span'), body = document.createElement('span');
      copy.append(body, head);
      photo.after(copy);
      photo.addEventListener('load', motion.schedule);
      return scope => {
        if (!photo.complete || !photo.naturalWidth) return;
        for (const layer of [head, body]) layer.style.backgroundImage = 'url("' + photo.currentSrc + '")';
        copy.style.height = photo.offsetHeight + 'px';
        copy.classList.add('is-moving');
        photo.style.visibility = 'hidden';
        scope.cleanup(() => { photo.style.removeProperty('visibility'); copy.classList.remove('is-moving'); });
        const rest = 'translate(0,0) rotate(0deg)';
        path(scope,head,[
          [0,rest],[360,'translate(-.28%, .22%) rotate(-1.3deg)'],
          [860,'translate(.35%, -.16%) rotate(5deg)'],
          [1430,'translate(.31%, -.22%) rotate(4.4deg)'],
          [1830,'translate(.16%, .49%) rotate(2deg)'],
          [2120,'translate(0,-.08%) rotate(-.6deg)'],[2790,rest]
        ]);
        if (chart?.offsetWidth) {
          scope.animate(chart,[{translate:'0 0'},{translate:'0 -6%',rotate:'3deg',offset:.19},
            {translate:'0 -5%',rotate:'2deg',offset:.53},{translate:'0 1%',rotate:'-.5deg',offset:.83},
            {translate:'0 0',rotate:'0deg'}],{duration:1860,easing:'ease-in-out',composite:'add'});
        }
      };
    }
  });

  const note = $('.su-hero-v2__sticky');
  const tape = $('.su-hero-v2__sticky-tape');
  let hand;
  if (note && tape) motion.add({
    id:'tape',label:'Сбежавший скотч',target:note,ready:() => !!hand?.naturalWidth,duration:3160,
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
          {translate:'0 0',rotate:'0deg'}, {translate:'0 4px',rotate:'-1deg',offset:.19},
          {translate:'0 13px',rotate:'-6deg',offset:.25},{translate:'0 13px',rotate:'-6deg',offset:.57},
          {translate:'0 -1px',rotate:'.9deg',offset:.73},{translate:'0 0',rotate:'0deg'}
        ],{duration:2220});
        scope.animate(tape,[
          {rotate:'0deg', scale:'1',filter:'drop-shadow(0 0 0 transparent)'},
          {rotate:'16deg',scale:'1 .67',filter:'drop-shadow(4px 7px 3px #64390052)',offset:.22},
          {rotate:'16deg',scale:'1 .67',filter:'drop-shadow(4px 7px 3px #64390052)',offset:.75},
          {rotate:'0deg',scale:'1',filter:'drop-shadow(0 0 0 transparent)'}
        ],{duration:1660});
      };
    }
  });

  const demo = $('.markup-desk'), fee = $('.markup-fee');
  if (demo && fee) motion.add({
    id:'price',label:'Где цена?',target:$('.markup-phone'),duration:3720,
    setup() {
      const lens = document.createElement('span');
      lens.className = 'um-lens';
      lens.setAttribute('aria-hidden','true');
      lens.innerHTML = '<i></i><b></b>';
      demo.append(lens);
      const buttons = $('.markup-switch');
      buttons.addEventListener('click', event => {
        motion.cancel('price');
        if (event.target.closest('[data-layout="after"]')) motion.play('price');
      });
      return scope => {
        const before = demo.dataset.state === 'before';
        const locate = (x,y,r,s=1) => 'translate('+x+'cqw,'+y+'cqw) rotate('+r+'deg) scale('+s+')';
        const rect = demo.getBoundingClientRect(), badge = fee.getBoundingClientRect();
        const cx = (badge.left+badge.width*.53-rect.left)*100/rect.width-10;
        const cy = (badge.top+badge.height*.38-rect.top)*100/rect.width-10;
        const start = locate(7,18,-32,.78);
        const cues = [
          [0,start,0],[420,locate(32,13,-16)],[800,locate(46,19,4)],
          [1130,locate(34,27,17)],[1450,locate(35,42,10)],
          [1830,locate(41,63,-7)],[2080,locate(42,64,-9,1.08)]
        ];
        if (before) {
          path(scope,lens,[...cues,[2450,locate(42,68,6)],[2950,locate(54,73,-25,.8),0]]);
          return;
        }
        path(scope,lens,[...cues,[2690,locate(cx,cy-1,-3,1.08)],
          [2860,locate(cx,cy,-8)],[3030,locate(cx,cy,-8)],
          [3490,locate(60,12,-16,.87),0]]);
        path(scope,fee,[
          [0,'none'],[235,'translateY(12%) scale(.97)',0],
          [1660,'translate(-1cqw,39cqw) scale(.43)',0],
          [1950,'translate(-1cqw,37cqw) scale(.61)'],
          [2100,'translate(-1cqw,37cqw) scale(.61)'],
          [2690,'translateY(-1.5cqw) scale(1.05)'],
          [2960,'translateY(0) scale(1)']
        ]);
        scope.animate(fee,[{backgroundColor:'#fff1ab',offset:0},{backgroundColor:'transparent'}],
          {delay:1820,duration:1540,fill:'none'});
      };
    }
  });
})();
