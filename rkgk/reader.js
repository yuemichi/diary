(() => {
  function initCarousels() {
    document.querySelectorAll('.comic-carousel:not([data-ready])').forEach(box => {
      box.dataset.ready = 'true';
      const rail = box.querySelector('.comic-rail'), images = [...rail.querySelectorAll('img')];
      const controls = box.querySelector('.comic-controls');
      if (!images.length) return;
      controls.hidden = images.length < 2;
      const buttons = controls.querySelectorAll('button');
      const rtl = rail.dir === 'rtl';
      buttons[0].textContent = rtl ? '→' : '←';
      buttons[1].textContent = rtl ? '←' : '→';
      if (rtl) controls.style.flexDirection = 'row-reverse';
      let index = 0;
      const edge = rect => rtl ? rect.right : rect.left;
      function update() {
        const start = edge(rail.getBoundingClientRect());
        index = images.reduce((a,img,i) => Math.abs(edge(img.getBoundingClientRect())-start) < Math.abs(edge(images[a].getBoundingClientRect())-start) ? i : a,0);
        const extent = Math.max(0,rail.scrollWidth-rail.clientWidth);
        const progress = Math.max(0,Math.min(extent,rtl ? -rail.scrollLeft : rail.scrollLeft));
        if (extent > 2 && progress >= extent-2) index = images.length-1;
        controls.querySelector('span').textContent = (index+1)+' / '+images.length;
        buttons[0].disabled = progress < 2;
        buttons[1].disabled = progress >= extent-2;
      }
      function move(step) {
        const target = images[Math.max(0,Math.min(images.length-1,index+step))];
        rail.scrollTo({left:rail.scrollLeft+edge(target.getBoundingClientRect())-edge(rail.getBoundingClientRect()),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
      }
      buttons.forEach(button => button.onclick = () => move(Number(button.dataset.step)));
      rail.addEventListener('keydown',e => { if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move((e.key==='ArrowRight'?1:-1)*(rtl?-1:1));} });
      rail.addEventListener('scroll',update,{passive:true});
      new ResizeObserver(update).observe(rail);
      images.forEach(img => {
        img.addEventListener('load',update);
        img.tabIndex=0;
        img.setAttribute('role','button');
        function enlarge(e) {
          e.stopPropagation();
          const dialog=document.createElement('dialog');dialog.className='comic-zoom';
          dialog.setAttribute('aria-label','画像の拡大表示');
          let active=images.indexOf(img);
          const bar=document.createElement('div');bar.className='comic-zoom-bar';
          const left=document.createElement('button');left.textContent='←';left.type='button';
          const right=document.createElement('button');right.textContent='→';right.type='button';
          left.setAttribute('aria-label',rtl?'次の画像':'前の画像');
          right.setAttribute('aria-label',rtl?'前の画像':'次の画像');
          const counter=document.createElement('span');counter.className='comic-zoom-count';counter.setAttribute('aria-live','polite');
          const close=document.createElement('button');close.textContent='閉じる ×';close.type='button';close.className='comic-zoom-close';
          const body=document.createElement('div');body.className='comic-zoom-body';
          const full=document.createElement('img');full.decoding='async';body.append(full);
          bar.append(left,counter,right,close);dialog.append(bar,body);document.body.append(dialog);
          function show() {
            full.src=images[active].currentSrc || images[active].src;
            full.alt=images[active].alt;
            counter.textContent=(active+1)+' / '+images.length;
            left.disabled=rtl ? active===images.length-1 : active===0;
            right.disabled=rtl ? active===0 : active===images.length-1;
            body.scrollTop=0;body.scrollLeft=0;
          }
          function turn(step) {
            const next=Math.max(0,Math.min(images.length-1,active+step));
            if(next!==active){active=next;show();}
          }
          left.onclick=()=>turn(rtl?1:-1);right.onclick=()=>turn(rtl?-1:1);
          dialog.addEventListener('keydown',ev=>{
            if(ev.key==='ArrowLeft'||ev.key==='ArrowRight'){
              ev.preventDefault();ev.stopPropagation();turn((ev.key==='ArrowRight'?1:-1)*(rtl?-1:1));
            }
          });
          close.onclick=()=>dialog.close();dialog.onclick=ev=>{if(ev.target===dialog)dialog.close();};
          dialog.onclose=()=>{
            dialog.remove();
            const target=images[active];
            rail.scrollTo({left:rail.scrollLeft+edge(target.getBoundingClientRect())-edge(rail.getBoundingClientRect()),behavior:'auto'});
            target.focus({preventScroll:true});update();
          };
          show();dialog.showModal();close.focus();
        }
        img.addEventListener('click',enlarge);
        img.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();enlarge(e);}});
      });update();
    });
  }
  initCarousels();
  const list = document.getElementById('comic-days');
  if(list) new MutationObserver(initCarousels).observe(list,{childList:true,subtree:true});
  const older = document.getElementById('comic-older');
  if (!list) return;
  function publicLinks(container) {
    if (location.protocol !== 'https:' && location.protocol !== 'http:') return;
    for (const link of container.querySelectorAll('a.comic-permalink')) {
      const href = link.getAttribute('href');
      if (href.endsWith('/index.html')) link.setAttribute('href', href.slice(0, -'index.html'.length));
    }
  }
  publicLinks(list);
  if (!older) return;
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = () => { script.remove(); resolve(); };
      script.onerror = () => { script.remove(); reject(new Error('batch')); };
      document.head.append(script);
    });
  }
  function plainClick(event) {
    return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  }
  if (list.hasAttribute('data-tag-list')) {
    let loading = false;
    older.addEventListener('click', async event => {
      if (!plainClick(event)) return;
      event.preventDefault();
      if (loading || older.hidden) return;
      loading = true;
      const destination = older.href;
      try {
        window.amicaComicBatch = null;
        await loadScript(destination.replace(/\.html$/, '.js'));
        const batch = window.amicaComicBatch;
        if (!batch || typeof batch.html !== 'string') throw new Error('batch');
        const template = document.createElement('template');
        template.innerHTML = batch.html;
        publicLinks(template.content);
        const heading = template.content.querySelector('.comic-day>h2');
        list.append(template.content);
        if (batch.next) older.setAttribute('href', batch.next);
        else older.hidden = true;
        heading?.focus({preventScroll:true});
      } catch (_) { window.location.assign(destination); }
      finally { window.amicaComicBatch = null; loading = false; }
    });
    return;
  }
  const days = list.dataset.remaining.split(' ').filter(Boolean);
  const cache = window.amicaComicMonths = Object.create(null);
  let position = 0, busy = false;
  async function dayContent(date) {
    const local = document.getElementById('batch-' + date);
    if (local) return local.content.cloneNode(true);
    const month = date.slice(0, 7);
    if (!cache[month]) {
      await loadScript(month + '.js');
    }
    if (!cache[month] || typeof cache[month][date] !== 'string') throw new Error('day');
    const template = document.createElement('template');
    template.innerHTML = cache[month][date];
    return template.content;
  }
  async function appendTo(end, focusFirst) {
    if (busy) return;
    busy = true;
    const first = days[position], batch = document.createDocumentFragment();
    const fallback = older.href;
    try {
      const limit = Math.min(end, days.length);
      for (let i = position; i < limit; i++) batch.append(await dayContent(days[i]));
      publicLinks(batch);
      list.append(batch);
      position = limit;
      older.hidden = position === days.length;
      if (!older.hidden) {
        const next = days[position];
        older.href = next.slice(0, 7) + '.html#day-' + next;
      }
      if (focusFirst) document.querySelector('#day-' + first + '>h2').focus({preventScroll:true});
    } catch (_) { window.location.assign(fallback); }
    finally { busy = false; }
  }
  older.addEventListener('click', event => {
    if (!plainClick(event)) return;
    event.preventDefault();
    appendTo(position + 3, true);
  });
  async function revealAnchor() {
    const id = location.hash.slice(1);
    const match = /^(?:day|comic)-(\d{4}-\d{2}-\d{2})(?:$|-[a-f0-9-]+$)/.exec(id);
    if (!match || document.getElementById(id)) return;
    const at = days.indexOf(match[1]);
    if (at < position) return;
    await appendTo(Math.ceil((at + 1)/3) * 3, false);
    document.getElementById(id)?.scrollIntoView();
  }
  window.addEventListener('hashchange', revealAnchor);
  revealAnchor();
})();