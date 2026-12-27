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

  // Everything happens on the wireframe, behind the original photograph.
  const wire = $('.su-hero-v2__artboard img.wire');
  if (wire) motion.add({
    id:'logo', label:'Логотип покрупнее', target:wire, duration:3710,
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
        path(scope,brief,[
          [0,'translate(-3px,10px) rotate(2deg)',0],
          [305,'translateY(0) rotate(6deg)'], [1620,'translateY(0) rotate(6deg)'],
          [1950,'translateY(-8px) rotate(4deg)',0]
        ]);
        path(scope,brand,[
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

  const demo = $('.markup-desk'), fee = $('.markup-fee');
  if (demo && fee) motion.add({
    id:'price',label:'Где цена?',target:$('.markup-phone'),duration:4030,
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
