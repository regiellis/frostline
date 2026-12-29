(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const bar = document.querySelector('.bar'), menu = document.querySelector('#chapters');
  const sections = [...document.querySelectorAll('section[id]')];
  const links = [...bar.querySelectorAll('nav a, summary')];
  function locationChanged() {
    bar.classList.toggle('scrolled', window.scrollY > 40);
    const active = sections.findLast(section => section.getBoundingClientRect().top <= innerHeight * .4);
    for (const link of links) {
      const current = link.tagName === 'SUMMARY'
        ? active && !['shotlist','archive','tribute'].includes(active.id)
        : link.hash === '#' + (active?.id || 'top');
      if (current) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
  }
  locationChanged();
  addEventListener('scroll', locationChanged, {passive:true});
  addEventListener('resize', locationChanged);
  document.addEventListener('click', e => {
    if (!e.target.closest('summary')) menu.open = false;
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  menu.addEventListener('focusout', e => {
    if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false;
  });

  const landscape = document.querySelector('.landscape img');
  const stills = ['media/formation.webp','media/clouds.webp','media/pilot-final.webp','media/blast-final.webp'];
  const current = document.getElementById('current');
  let index = 0;
  function advance(step) {
    index = (index + stills.length + step) % stills.length;
    landscape.src = stills[index];
    landscape.parentElement.style.setProperty('--view','url("' + stills[index] + '")');
    current.textContent = String(index + 1).padStart(2, '0');
    current.parentNode.style.setProperty('--progress', (index + 1) * 100 / stills.length + '%');
    if (!calm.matches) landscape.animate([{opacity:.5},{opacity:1}], {duration:450});
  }
  document.getElementById('next').onclick = () => advance(1);
  document.getElementById('prev').onclick = () => advance(-1);

  const theme = document.getElementById('theme'), listen = document.getElementById('listen');
  const mix = document.getElementById('mix');
  const casting = document.getElementById('casting');
  const voices = [...document.querySelectorAll('[data-voice]')];
  for (const button of voices) button.onclick = () => {
    casting.currentTime = Number(button.dataset.voice);
    casting.play().catch(() => {});
  };
  casting.ontimeupdate = () => {
    const now = voices.findLast(button => casting.currentTime >= Number(button.dataset.voice));
    for (const button of voices) button.setAttribute('aria-pressed', button === now);
  };
  listen.onclick = () => {
    if (!theme.paused) return theme.pause();
    mix.pause();
    casting.pause();
    theme.play().catch(() => {});
  };
  theme.onplay = theme.onpause = () => {
    listen.setAttribute('aria-pressed', !theme.paused);
    listen.setAttribute('aria-label', theme.paused ? 'Play the score' : 'Pause the score');
    listen.querySelector('span').textContent = theme.paused ? 'Sound off' : 'Sound on';
  };
  const captions = [
    'The bridge attack with all tracks playing.',
    'The engine pitch drops as each plane passes the camera.',
    'Gunfire from the banks, passing rounds and rockets hitting the train.',
    'The music for the attack, without the sound effects.',
    'The pilot’s radio call on the flight home.'
  ];
  mix.onplay = () => { theme.pause(); casting.pause(); };
  casting.onplay = () => { theme.pause(); mix.pause(); };
  const tracks = [...document.querySelectorAll('[data-audio]')];
  tracks.forEach((button, i) => button.onclick = () => {
    if (button.getAttribute('aria-pressed') !== 'true') {
      const position = i === 4 || tracks[4].getAttribute('aria-pressed') === 'true' || mix.ended ? 0 : mix.currentTime;
      mix.src = button.dataset.audio;
      mix.currentTime = position;
      tracks.forEach(track => track.setAttribute('aria-pressed', track === button));
      document.querySelector('.track-note').textContent = captions[i];
    }
    mix.play().catch(() => {});
  });
  const theater = document.getElementById('theater');
  const audible = new IntersectionObserver(entries => {
    for (const entry of entries) if (!entry.isIntersecting) entry.target.pause();
  });
  audible.observe(mix);
  audible.observe(casting);
  // Clips play while they are on screen, until someone stops one. With reduced motion they wait to be asked.
  const play = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) target.pause();
      else if (!target.held && !theater.open) target.play().catch(() => {});
    }
  }, {threshold: .35});
  const clips = [...document.querySelectorAll('.film video')];
  for (const clip of clips) {
    const button = clip.parentNode.querySelector('.pause');
    const show = () => {
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (clip.paused ? 'M7 4l13 8-13 8z' : 'M6 4h4v16H6zM14 4h4v16h-4z') + '"/></svg>';
      button.setAttribute('aria-label', (clip.paused ? 'Play' : 'Pause') + ' ' + button.dataset.name);
    };
    clip.held = calm.matches;
    clip.onplay = clip.onpause = show;
    button.hidden = false;
    button.onclick = () => { clip.held = !clip.paused; clip.held ? clip.pause() : clip.play().catch(() => {}); };
    show();
    play.observe(clip);
  }
  calm.addEventListener('change', () => { if (calm.matches) for (const clip of clips) { clip.held = true; clip.pause(); } });

  // Each step under a breakdown lights up as its layer comes in, and stops the clip there when it is picked.
  // The dive and the turning Corsair never stand still, so they play on from the step.
  for (const shot of document.querySelectorAll('.breakdown:has(.steps)')) {
    const clip = shot.querySelector('video'), row = shot.querySelector('.steps');
    const steps = [...row.querySelectorAll('button')], times = steps.map(step => +step.dataset.at), last = steps.length - 1;
    const moving = shot.id === 'dive' || shot.id === 'corsair';
    let lit = -1;
    // On a phone the row slides, and the line that explains the step stays put.
    row.onscroll = () => row.style.setProperty('--slid', row.scrollLeft + 'px');
    const light = () => {
      // Before the first wipe the film itself is playing, so that is the last step. A layer counts from the middle of its wipe.
      let now = last;
      for (let n = 0; n < last; n++) if (clip.currentTime >= times[n] - .2 && clip.currentTime < times[n + 1] - .2) now = n;
      if (now === lit) return;
      lit = now;
      steps.forEach((step, n) => n === now ? step.setAttribute('aria-current', 'step') : step.removeAttribute('aria-current'));
      if (row.scrollWidth > row.clientWidth) row.scrollTo({left: steps[now].offsetLeft - 60, behavior: calm.matches ? 'auto' : 'smooth'});
    };
    // Smoother than timeupdate, which comes only four times a second.
    const watch = () => { light(); if (!clip.paused) requestAnimationFrame(watch); };
    clip.addEventListener('play', watch);
    clip.addEventListener('seeked', light);
    steps.forEach((step, n) => step.onclick = () => {
      if (!moving || calm.matches) { clip.held = true; clip.pause(); }
      // A paused clip with preload="none" can remember a seek without loading the frame.
      if (clip.readyState === 0) clip.preload = 'auto';
      clip.currentTime = times[n] + .1;
      light();
    });
    light();
  }

  // The names on the 3D graphs follow the things in them. graphs.js, which breakdown.py writes, has where each one lies in every second frame, in a picture of 1920 by 900.
  for (const graph of document.querySelectorAll('[data-graph]')) {
    const told = window.GRAPHS?.[graph.dataset.graph], clip = graph.querySelector('video');
    if (!told) continue;
    const layer = document.createElement('div'), lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    layer.className = 'calls' + (told.rows ? ' rows' : '');
    layer.setAttribute('aria-hidden', 'true');
    layer.append(lines);
    clip.after(layer);
    const words = (kind, name, note) => {
      const box = document.createElement('div');
      box.className = kind;
      for (const [tag, text] of [['b', name], ['i', note]]) if (text) box.appendChild(document.createElement(tag)).textContent = text;
      layer.append(box);
      return box;
    };
    const calls = told.labels.map(label => {
      const mark = document.createElementNS(lines.namespaceURI, 'g');
      mark.innerHTML = '<circle r="4.5"/><path/>';
      if (label.red) mark.setAttribute('class', 'red');
      lines.append(mark);
      return {...label, mark, box: words('call', label.name, label.note)};
    });
    const rows = (told.rows || []).map(([key, name]) => ({key, box: words('row', name)}));
    const count = told.count && words(told.count.top ? 'count top' : 'count', ' ', told.count.label);
    let wide, high;
    const draw = () => {
      // Until the clip has loaded, its poster shows, which is a frame further on.
      const frame = clip.readyState > 1 ? Math.min(told.frames - 1, clip.currentTime * 24) : told.poster;
      const second = frame / 24, scale = wide / 1920, n = Math.floor(frame / 2);
      const spot = key => {
        const track = told.places[key], a = 2 * n, b = Math.min(a + 2, track.length - 2), part = frame / 2 - n;
        return [0, 1].map(i => (track[a + i] + (track[b + i] - track[a + i]) * part) * scale);
      };
      const number = key => told.numbers[key][Math.min(n, told.numbers[key].length - 1)];
      for (const call of calls) {
        const [x, y] = spot(call.at), on = second >= call.from && second < (call.to ?? 1e3) && x > 0 && x < wide && y > 0 && y < high;
        call.box.classList.toggle('on', on);
        call.mark.classList.toggle('on', on);
        if (!on) continue;
        if (call.live) {
          const value = number(call.live);
          call.box.firstChild.textContent = call.name.replace('#', value);
          call.box.lastChild.textContent = call.note.replace('#', value).replace(value === 1 ? 'degrees' : '#', 'degree');
        }
        // The words stand on a line that is joined to the thing at its nearer end, and are kept inside the picture.
        const far = Math.max(scale, .34), [dx, dy] = call.seat, long = call.box.offsetWidth, tall = call.box.offsetHeight, rule = call.box.firstChild.offsetHeight;
        const left = Math.max(8, Math.min(wide - long - 8, x + dx * far - (dx < 0 ? long : 0)));
        const line = Math.max(rule + 6, Math.min(high - (tall - rule) - 6, y + dy * far));
        const near = Math.abs(left - x) < Math.abs(left + long - x) ? left : left + long, away = Math.hypot(near - x, line - y) || 1;
        call.box.style.transform = 'translate(' + left + 'px,' + (line - rule) + 'px)';
        call.mark.firstChild.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
        call.mark.lastChild.setAttribute('d', 'M' + (x + (near - x) * 4.5 / away) + ' ' + (y + (line - y) * 4.5 / away) + 'L' + near + ' ' + line + 'H' + (near === left ? left + long : left));
      }
      for (const {key, box} of rows) {
        const lit = told.lit.findLast(([from]) => from <= second)[1];
        box.classList.toggle('on', lit.includes(key));
        box.style.transform = 'translate(' + Math.max(10, wide * .03) + 'px,' + (spot(key)[1] - box.offsetHeight) + 'px)';
      }
      if (count) {
        count.classList.toggle('on', second >= told.count.from);
        count.firstChild.textContent = number(told.count.of).toFixed(told.count.places || 0) + (told.count.unit || '');
      }
    };
    const follow = () => { draw(); if (!clip.paused) requestAnimationFrame(follow); };
    for (const event of ['play', 'seeked', 'loadeddata']) clip.addEventListener(event, event === 'play' ? follow : draw);
    new ResizeObserver(() => { wide = clip.clientWidth; high = clip.clientHeight; draw(); }).observe(clip);
  }

  // The attack in numbers. trace.js, which breakdown.py writes, has them for every second frame, and which shot each frame belongs to. The slider over the rows moves the clip.
  const trace = document.getElementById('trace'), run = window.TRACE;
  if (trace && run) {
    const clip = trace.querySelector('video'), scope = document.createElement('div'), end = run.frames - 1;
    const count = value => Math.round(value).toLocaleString('en-US');
    const log = value => Math.log10(value) / Math.log10(2000);
    const lanes = [
      ['load', 'G-load on the lead plane', value => value / 3, value => value.toFixed(1) + ' g'],
      ['rounds', 'Rounds fired', value => value / 95, value => count(value) + ' a second'],
      ['away', 'Camera to plane, log scale', log, value => (value < 10 ? value.toFixed(1) : count(value)) + ' m'],
      ['engines', 'Engine level in the mix', value => (value + 46) / 36, value => '\u2212' + count(-value) + ' dB']
    ];
    scope.className = 'scope';
    scope.innerHTML = '<p><b></b><span></span></p><div class="lanes"><div class="cuts" aria-hidden="true"></div>' +
      lanes.map(([, name]) => '<div class="lane"><div>' + name + '<b></b></div><svg viewBox="0 0 ' + end + ' 100" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke"/></svg></div>').join('') +
      '<span class="head"></span><input type="range" min="0" max="' + end + '" step="1" aria-label="Move through the attack"></div>';
    trace.querySelector('.film').after(scope);
    const rows = [...scope.querySelectorAll('.lane')], slide = scope.querySelector('input'), shotAt = frame => run.shots.findLast(([from]) => from <= frame);
    scope.querySelector('.cuts').innerHTML = run.shots.slice(1).map(([from]) => '<i style="left:' + from * 100 / end + '%"></i>').join('');
    lanes.forEach(([key, , high], n) => {
      // Each shot is a line of its own, because nothing carries over a cut.
      const lines = run.shots.map(([from], k) => {
        const to = run.shots[k + 1]?.[0] ?? run.frames, points = [];
        for (let i = Math.ceil(from / run.every); i * run.every < to; i++) points.push(i * run.every + ' ' + (100 - 100 * Math.max(0, Math.min(1, high(run[key][i])))).toFixed(1));
        return 'M' + points.join('L');
      });
      rows[n].querySelector('path').setAttribute('d', lines.join(''));
    });
    const mark = () => {
      const frame = clip.readyState > 1 ? Math.min(end, Math.floor(clip.currentTime * 24 + .01)) : run.poster, shot = shotAt(frame);
      scope.querySelector('p b').textContent = 'Shot ' + shot[1];
      scope.querySelector('p span').textContent = shot[2] + ' mm lens';
      scope.querySelector('.head').style.left = frame * 100 / end + '%';
      slide.value = frame;
      slide.setAttribute('aria-valuetext', 'Shot ' + shot[1] + ', ' + (frame / 24).toFixed(1) + ' seconds');
      lanes.forEach(([key, , , words], n) => { rows[n].querySelector('b').textContent = words(run[key][Math.floor(frame / run.every)]); });
    };
    const follow = () => { mark(); if (!clip.paused) requestAnimationFrame(follow); };
    clip.addEventListener('play', follow);
    for (const event of ['seeked', 'loadeddata']) clip.addEventListener(event, mark);
    slide.oninput = () => {
      const frame = Number(slide.value);
      clip.held = true;
      clip.pause();
      if (clip.readyState === 0) clip.preload = 'auto';
      clip.currentTime = (frame + .5) / 24;
    };
    mark();
  }

  // Two pictures of one frame. Drag anywhere on them. The slider underneath is for the keyboard.
  for (const pair of document.querySelectorAll('.ab')) {
    const slide = pair.querySelector('input'), surface = document.createElement('div');
    const cut = value => {
      slide.value = Math.max(0, Math.min(100, value));
      pair.style.setProperty('--cut', slide.value + '%');
      pair.querySelector('.left').hidden = slide.value < 16;
      pair.querySelector('.right').hidden = slide.value > 84;
    };
    const drag = event => {
      if (!surface.hasPointerCapture(event.pointerId)) return;
      const box = pair.getBoundingClientRect();
      cut((event.clientX - box.left) * 100 / box.width);
    };
    surface.className = 'drag';
    slide.step = 'any';
    slide.after(surface);
    slide.oninput = () => cut(slide.value);
    slide.onkeydown = event => {
      const way = {ArrowLeft: -2, ArrowDown: -2, ArrowRight: 2, ArrowUp: 2}[event.key];
      if (way) { event.preventDefault(); cut(+slide.value + way); }
    };
    surface.onpointerdown = event => { if (event.button === 0) { surface.setPointerCapture(event.pointerId); drag(event); } };
    surface.onpointermove = drag;

    const places = document.querySelector('.places[data-for="' + pair.dataset.ab + '"]');
    places.hidden = false;
    // Each shot starts with the edge where there is most to compare.
    cut(places.querySelector('[aria-pressed=true]').dataset.cut || 50);
    places.onclick = event => {
      const button = event.target.closest('button');
      if (!button) return;
      for (const each of places.children) each.setAttribute('aria-pressed', each === button);
      cut(button.dataset.cut || 50);
      if (button.dataset.told) pair.parentElement.querySelector('.told').textContent = button.dataset.told;
      for (const side of ['over', 'back']) {
        const image = pair.querySelector('.' + side);
        image.src = 'media/' + button.dataset[side] + '.webp';
        image.alt = button.dataset[side + 'Alt'];
      }
    };
  }

  const viewer = document.getElementById('viewer');
  let gallery, picture;
  function display(offset) {
    picture = (picture + offset + gallery.length) % gallery.length;
    const image = gallery[picture];
    viewer.querySelector('img').src = image.src;
    viewer.querySelector('img').alt = image.alt;
    viewer.querySelector('span').textContent = (picture + 1) + ' / ' + gallery.length;
  }
  for (const group of document.querySelectorAll('.tried,.sheets,.parts,.passes,.faces,.editor,#models .pair')) {
    const images = [...group.querySelectorAll('img')];
    images.forEach((image, i) => {
      let opener = image.closest('a');
      if (!opener) {
        opener = document.createElement('button');
        opener.type = 'button';
        image.before(opener);
        opener.append(image);
      }
      opener.classList.add('enlarge');
      opener.setAttribute('aria-label', 'Enlarge picture. ' + image.alt);
      opener.onclick = event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        gallery = images;
        picture = i;
        display(0);
        viewer.showModal();
      };
    });
  }
  viewer.onclick = event => {
    if (event.target.tagName === 'BUTTON' && Number(event.target.value)) display(Number(event.target.value));
    else if (event.target === viewer || event.target.value === '0') viewer.close();
  };
  viewer.onkeydown = event => {
    if (event.key === 'ArrowRight') display(1);
    if (event.key === 'ArrowLeft') display(-1);
  };

  // The archive stays usable from disk. Only the current page needs thumbnails.
  const catalog = JSON.parse(document.getElementById('archive-items').textContent);
  const collection = document.getElementById('collection');
  const category = collection.querySelector('select'), search = collection.querySelector('input');
  const formats = [...collection.querySelectorAll('#formats button')];
  const grid = document.getElementById('contact'), clear = document.getElementById('clear-search');
  const pager = collection.querySelector('nav'), page = pager.querySelector('select');
  const screen = document.getElementById('screen'), projection = screen.querySelector('video');
  const still = screen.querySelector('img'), openFile = screen.querySelector('a');
  const perPage = 12;
  let format = 'all', results = [], first = 0, selected = 0;

  for (const group of [...new Set(catalog.map(item => item.group))].sort()) {
    category.add(new Option(group, group));
  }
  function describe(item) {
    return item.group + (item.shot ? ' · Shot ' + item.shot : '');
  }
  function render(start) {
    first = start;
    const end = Math.min(first + perPage, results.length);
    collection.querySelector('[role=status]').textContent = results.length
      ? (first + 1) + ' to ' + end + ' of ' + results.length
      : 'No matches. Try another shot or subject.';
    page.value = first;
    pager.hidden = results.length <= perPage;
    pager.firstElementChild.disabled = first === 0;
    pager.lastElementChild.disabled = end === results.length;
    grid.replaceChildren();
    for (let i = first; i < end; i++) {
      const item = results[i], tile = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      const frame = document.createElement('span'), image = new Image();
      frame.className = 'frame';
      image.alt = '';
      image.loading = 'lazy';
      image.src = 'media/' + item.thumb;
      frame.append(image);
      if (item.seconds) {
        const duration = document.createElement('span');
        duration.textContent = '▶  ' + Math.floor(item.seconds / 60) + ':' + String(item.seconds % 60).padStart(2, '0');
        frame.append(duration);
      }
      const info = document.createElement('small'), title = document.createElement('strong');
      info.textContent = describe(item);
      title.textContent = item.title;
      button.append(frame, info, title);
      button.onclick = () => {
        screen.showModal();
        project(i);
      };
      tile.append(button);
      grid.append(tile);
    }
  }
  function filter() {
    const query = search.value.trim().toLowerCase();
    const shot = query.match(/^(?:shot\s*)?(\d{1,3})$/);
    const terms = query.split(/\s+/);
    const matches = catalog.filter(item => {
      if (category.value && item.group !== category.value) return false;
      if (shot) return item.shot === shot[1].padStart(3, '0');
      const words = (describe(item) + ' ' + item.title).toLowerCase();
      return terms.every(term => words.includes(term));
    });
    const clips = matches.filter(item => item.seconds);
    const stills = matches.filter(item => !item.seconds);
    results = {all:matches, clip:clips, still:stills}[format];
    clear.hidden = !search.value && !category.value && format === 'all';
    if (clear.hidden) results.sort((a,b) => (a.feature || Infinity) - (b.feature || Infinity));
    formats.forEach((button, i) => {
      button.setAttribute('aria-pressed', button.value === format);
      button.textContent = ['All ', 'Stills ', 'Clips '][i] + [matches, stills, clips][i].length;
    });
    page.replaceChildren();
    const total = Math.ceil(results.length / perPage);
    for (let i = 0; i < total; i++) page.add(new Option('Page ' + (i + 1) + ' of ' + total, i * perPage));
    render(0);
  }
  for (const button of formats) button.onclick = () => { format = button.value; filter(); };
  search.oninput = category.onchange = filter;
  function findShot(value, group = '') {
    search.value = value;
    category.value = group;
    format = 'all';
    filter();
  }
  clear.onclick = () => { findShot(''); search.focus(); };
  for (const link of document.querySelectorAll('[data-find],[data-collection]')) {
    link.onclick = () => findShot(link.dataset.find || '', link.dataset.collection);
  }
  function turn(start) {
    render(start);
    grid.querySelector('button').focus({preventScroll:true});
    collection.scrollIntoView({behavior:'instant'});
  }
  page.onchange = () => turn(Number(page.value));
  for (const button of pager.querySelectorAll('button')) button.onclick = () => turn(first + perPage * Number(button.value));
  filter();

  function unload() {
    if (!projection.hasAttribute('src')) return;
    projection.pause();
    projection.removeAttribute('src');
    projection.removeAttribute('poster');
    projection.load();
  }
  function project(i) {
    selected = (i + results.length) % results.length;
    const item = results[selected];
    unload();
    openFile.href = 'media/' + item.file;
    document.getElementById('item-title').textContent = item.title;
    document.getElementById('item-info').textContent = describe(item);
    document.getElementById('item-index').textContent = (selected + 1) + ' / ' + results.length;
    for (const button of screen.querySelectorAll('[value]')) button.disabled = results.length === 1;
    still.hidden = !!item.seconds;
    projection.hidden = !item.seconds;
    if (item.seconds) {
      theme.pause();
      casting.pause();
      mix.pause();
      projection.loop = !calm.matches && item.seconds < 10;
      projection.poster = 'media/' + item.thumb;
      projection.src = openFile.href;
      projection.play().catch(() => {});
    } else {
      still.src = openFile.href;
      still.alt = item.title;
    }
  }
  for (const button of screen.querySelectorAll('[value]')) button.onclick = () => project(selected + Number(button.value));
  screen.onkeydown = event => {
    if (event.target === projection || results.length === 1) return;
    if (event.key === 'ArrowRight') project(selected + 1);
    if (event.key === 'ArrowLeft') project(selected - 1);
  };
  document.getElementById('dismiss').onclick = () => screen.close();
  screen.onclose = () => {
    unload();
    const next = Math.floor(selected / perPage) * perPage;
    if (next !== first) render(next);
    grid.children[selected - first].querySelector('button').focus();
  };

  // The whole film, with its sound.
  const film = theater.querySelector('video'), watchLink = document.getElementById('watch');
  const show = from => {
    theme.pause();
    mix.pause();
    casting.pause();
    if (!film.src) film.src = watchLink.href;
    film.currentTime = from;
    for (const clip of clips) clip.pause();
    theater.showModal();
    film.play().catch(() => {});
  };
  watchLink.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show(0);
  };

  // Any shot starts the film where it begins, and says what it is while it is pointed at.
  const shots = document.getElementById('shots'), told = document.getElementById('told');
  for (const link of document.querySelectorAll('[data-shot]')) {
    link.onclick = event => {
      event.preventDefault();
      const shot = [...shots.querySelectorAll('button')].find(button => button.textContent === link.dataset.shot);
      show(+shot.dataset.from);
    };
  }
  shots.onclick = event => { const shot = event.target.closest('button'); if (shot) show(+shot.dataset.from); };
  shots.onpointerover = shots.onfocusin = event => { const shot = event.target.closest('button'); if (shot) told.textContent = shot.getAttribute('aria-label'); };
  document.getElementById('close').onclick = () => theater.close();
  theater.onclose = () => {
    film.pause();
    for (const clip of clips) { play.unobserve(clip); play.observe(clip); }
  };
})();

