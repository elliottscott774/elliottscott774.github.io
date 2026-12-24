// Background music that keeps playing while visitors move between pages.
//
// The first page opened stays loaded and owns the music. Links to the site's other
// pages open in a full-window frame above it, so the sound never stops. The address
// bar, the title and the Back button still follow whichever page is showing.
// It starts muted; the choice to turn it on is remembered. Credits: music-credits.txt.
(() => {
  const SONG = { file: 'warm-breeze.mp3?v=2', loop: 106.6 }; // "Warm Breeze", loop length in seconds
  const PAD = 1; // the file has this many extra seconds of the loop at both ends
  const FRAME = 'portfolio-page';
  const box = document.querySelector('.bgm');
  const mute = document.getElementById('bgm-mute');
  const slider = document.getElementById('bgm-vol');
  if (!box || !mute || !slider) return;

  const inFrame = window.name === FRAME && parent !== window;
  const pageOf = (url) => url.pathname.split('/').pop() || 'index.html';
  const folderOf = (url) => url.origin + url.pathname.replace(/[^/]*$/, '');

  function drawControls({ on, volume }) {
    box.dataset.state = !on ? 'muted' : volume < 0.45 ? 'low' : 'high';
    mute.title = on ? 'Mute music' : 'Play music';
    mute.setAttribute('aria-label', mute.title);
    slider.value = on ? volume : 0;
    slider.setAttribute('aria-valuetext', `${Math.round(slider.value * 100)}%`);
  }

  // `act` carries out a control: directly on the first page, by message from a framed one.
  function bindControls(act) {
    mute.addEventListener('click', () => act('mute'));
    slider.addEventListener('input', () => act('volume', +slider.value));
    // The music steps aside while a video with sound is playing.
    const videos = [...document.querySelectorAll('video[controls]')];
    const duck = () => act('duck', videos.some((v) => !v.paused && !v.muted && !v.ended));
    for (const v of videos) for (const e of ['play', 'pause', 'ended', 'volumechange']) v.addEventListener(e, duck);
    for (const e of ['pointerdown', 'pointerup', 'keydown'])
      addEventListener(e, (ev) => box.contains(ev.target) || act('wake'), { capture: true, passive: true });
    document.addEventListener('click', (e) => {
      const a = e.target.closest?.('a[href]');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if ((a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const url = new URL(a.href), here = new URL(location.href);
      if (folderOf(url) !== folderOf(here) || !/^$|\.html$/.test(url.pathname.split('/').pop())) return;
      if (pageOf(url) === pageOf(here) && url.hash) return; // a jump within this page
      e.preventDefault();
      act('go', url.href);
    });
  }

  if (inFrame) {
    const tell = (type, value) => parent.postMessage({ bgm: type, value }, '*');
    addEventListener('message', (e) => {
      if (e.source === parent && e.data?.bgm === 'state') drawControls(e.data.value);
    });
    bindControls(tell);
    tell('page', document.title);
    return;
  }

  // ---- settings (some browsers and previews block storage, so never rely on it)
  const store = (area, key, value) => {
    try {
      const s = window[area];
      if (value === undefined) return s.getItem(key);
      s.setItem(key, value);
    } catch {}
    return null;
  };
  const savedVolume = parseFloat(store('localStorage', 'portfolio_bgm_vol'));
  let volume = savedVolume > 0.01 && savedVolume <= 1 ? savedVolume : 0.35;
  // A first visit is silent. After that the visitor's own choice is kept.
  let muted = store('localStorage', 'portfolio_bgm_on') !== '1';
  const keepChoice = () => store('localStorage', 'portfolio_bgm_on', muted ? '0' : '1');
  let ducked = false;
  let otherTab = document.hidden; // a tab opened in the background waits to be looked at

  // ---- players: both loop the song with no gap
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = Ctx ? new Ctx() : null;

  async function webPlayer({ file, loop }) {
    const data = await (await fetch(`assets/${file}`)).arrayBuffer();
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = await ctx.decodeAudioData(data);
    src.loop = true;
    src.loopStart = PAD;
    src.loopEnd = PAD + loop;
    gain.gain.value = 0;
    src.connect(gain).connect(ctx.destination);
    src.start(0, PAD);
    return {
      fade: (to, sec) => {
        const g = gain.gain, now = ctx.currentTime;
        g.cancelScheduledValues(now);
        g.setValueAtTime(g.value, now);
        g.linearRampToValueAtTime(to, now + sec);
      },
      play: () => ctx.resume(),
      pause: () => ctx.suspend(),
      sounding: () => ctx.state === 'running',
    };
  }

  // Pages opened straight from disk can't use Web Audio, so two <audio> elements take
  // turns, each fading in over the other where the song repeats.
  function tagPlayer({ file, loop }) {
    const pair = [0, 1].map(() => Object.assign(new Audio(`assets/${file}`), { preload: 'auto', volume: 0 }));
    let now = 0, level = 0, target = 0, step = 0, swap = 1;
    pair[0].currentTime = PAD;
    setInterval(() => {
      level += Math.max(-step, Math.min(step, target - level));
      const a = pair[now], b = pair[1 - now];
      if (!a.paused && a.currentTime >= PAD + loop - 0.05) {
        b.currentTime = a.currentTime - loop;
        b.play().catch(() => {});
        now = 1 - now;
        swap = 0;
      }
      swap = Math.min(1, swap + 0.12);
      pair[now].volume = level * Math.sin((swap * Math.PI) / 2);
      pair[1 - now].volume = level * Math.cos((swap * Math.PI) / 2);
      if (swap === 1) pair[1 - now].pause();
    }, 20);
    return {
      fade: (to, sec) => { target = to; step = 0.02 / Math.max(sec, 0.02); },
      play: () => pair[now].play().then(changed, () => {}),
      pause: () => pair.forEach((p) => p.pause()),
      sounding: () => !pair[now].paused,
    };
  }

  let player = null;
  let loading = false;
  const wanted = () => !muted && !ducked && !otherTab;

  // The song is only downloaded once somebody wants to hear it.
  async function load() {
    loading = true;
    player = await (ctx ? webPlayer(SONG) : Promise.reject()).catch(() => tagPlayer(SONG));
    loading = false;
    apply(1.2);
  }

  let pauseTimer = 0;
  function apply(sec = 0.3) {
    clearTimeout(pauseTimer);
    if (!player && !loading && wanted()) load();
    if (player && wanted()) {
      player.play();
      player.fade(volume, sec);
    } else if (player) {
      const p = player;
      p.fade(0, 0.2);
      pauseTimer = setTimeout(() => wanted() || p.pause(), 260);
    }
    changed();
  }

  // ---- one tab plays at a time: whichever was opened or looked at last
  let channel = null;
  try { channel = new BroadcastChannel('portfolio-music'); } catch {}
  let announced = false;
  function claim() {
    otherTab = false;
    channel?.postMessage('playing');
  }
  channel?.addEventListener('message', () => { otherTab = true; announced = false; apply(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !otherTab) return;
    if (muted) otherTab = false;
    else claim();
    apply();
  });

  function changed() {
    if (wanted() && player?.sounding() && !announced) { announced = true; claim(); }
    const state = { on: !muted, volume };
    drawControls(state);
    frame?.contentWindow?.postMessage({ bgm: 'state', value: state }, '*');
  }
  ctx?.addEventListener('statechange', changed);

  // ---- pages
  const home = new URL(location.href);
  const homeTitle = document.title;
  let shown = pageOf(home);
  let frame = null, coming = null, homeY = 0, homeFocus = null;

  function openPage(url) {
    coming?.remove();
    const f = document.createElement('iframe');
    f.name = FRAME;
    f.className = 'page-frame';
    f.title = 'Page';
    f.allow = 'autoplay; fullscreen';
    f.src = url.href;
    coming = f;
    shown = pageOf(url);
    // Keep the old page up until the new one can be seen. "load" is the backstop.
    f.addEventListener('load', () => reveal(f));
    document.body.append(f);
  }

  function reveal(f) {
    if (coming !== f) return;
    coming = null;
    if (frame) frame.remove();
    else {
      homeY = scrollY;
      homeFocus = document.activeElement;
    }
    frame = f;
    f.classList.add('on');
    document.documentElement.classList.add('paged');
    dispatchEvent(new Event('scroll')); // lets the 3D scene notice it is hidden and rest
    f.focus({ preventScroll: true });
    changed();
  }

  function closePage(hash) {
    coming?.remove();
    coming = null;
    shown = pageOf(home);
    document.title = homeTitle;
    ducked = false;
    if (!frame) return jump(hash);
    document.documentElement.classList.remove('paged');
    scrollTo({ top: homeY, behavior: 'instant' });
    if (hash !== undefined) jump(hash);
    dispatchEvent(new Event('resize'));
    dispatchEvent(new Event('scroll'));
    frame.remove();
    frame = null;
    homeFocus?.focus?.({ preventScroll: true });
    apply();
  }

  const jump = (hash) => {
    const spot = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
    if (spot) spot.scrollIntoView({ behavior: 'instant' });
    else scrollTo({ top: 0, behavior: 'instant' });
  };

  function go(href) {
    const url = new URL(href, home);
    if (folderOf(url) !== folderOf(home)) return;
    const state = { page: url.href };
    // Pages opened from disk may not change the address, but Back still works.
    try { history.pushState(state, '', url.href); } catch { try { history.pushState(state, ''); } catch {} }
    if (pageOf(url) === pageOf(home)) closePage(url.hash);
    else openPage(url);
  }

  addEventListener('popstate', (e) => {
    const url = new URL(e.state?.page ?? location.href);
    if (pageOf(url) === shown) return;
    if (pageOf(url) === pageOf(home)) closePage();
    else openPage(url);
  });

  const actions = {
    mute() {
      // If the browser is still holding the sound back, this click starts it.
      if (!muted && !otherTab && player && !player.sounding()) return apply();
      muted = otherTab ? false : !muted;
      if (!muted) {
        claim();
        ctx?.resume(); // Safari only allows this during the click itself
      }
      keepChoice();
      apply();
    },
    volume(v) {
      if (!(v >= 0 && v <= 1)) return;
      muted = v < 0.01;
      if (!muted) {
        volume = v;
        store('localStorage', 'portfolio_bgm_vol', v.toFixed(2));
      }
      keepChoice();
      apply(0.05);
    },
    duck(on) {
      if (ducked !== !!on) { ducked = !!on; apply(); }
    },
    // Browsers hold sound back until the first click, tap or key press.
    wake() {
      if (wanted()) ctx?.resume();
      if (player && wanted() && !player.sounding()) apply(0.8);
    },
    go,
  };
  bindControls((type, value) => actions[type]?.(value));

  addEventListener('message', (e) => {
    const from = [frame, coming].find((f) => f && f.contentWindow === e.source);
    const { bgm: type, value } = e.data ?? {};
    if (!from || !type) return;
    if (type === 'page') {
      from.title = document.title = String(value);
      ducked = false;
      reveal(from);
      apply();
    } else if (Object.hasOwn(actions, type)) actions[type](value);
  });

  apply();
})();
