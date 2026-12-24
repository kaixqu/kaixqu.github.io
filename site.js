/* Kaixian Qu's site: the hopping logo and the videos. The small house is in world.js.
   No libraries and no build step. */
(function () {
  'use strict';
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- the logo looks at the pointer ---------- */
  addEventListener('pointermove', function (e) {
    document.querySelectorAll('.mark .face').forEach(function (f) {
      var r = f.ownerSVGElement.getBoundingClientRect(), dx = e.clientX - (r.left + r.width * 0.45), dy = e.clientY - (r.top + r.height * 0.45), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 60) * 2;
      f.style.transform = 'translate(' + (dx / d * k).toFixed(2) + 'px,' + (dy / d * k).toFixed(2) + 'px)';
    });
  }, { passive: true });

  /* ---------- the logo jumps when the page opens, when it scrolls into view and when someone points at it ---------- */
  if (!calm) document.querySelectorAll('.mark').forEach(function (m) {
    var wink = m.querySelector('.wink');
    function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
    /* meanwhile the arrow of the K opens into an eye like the left one: its point moves back until the line is straight */
    function jump() {
      if (m.classList.contains('jump')) return; m.classList.add('jump'); var t0 = performance.now();
      requestAnimationFrame(function open(now) { var t = Math.max(0, now - t0), k = 1 - smooth(t / 200) + smooth((t - 2150) / 200); wink.setAttribute('d', 'M37.6 21 ' + (37.6 - 6.4 * k).toFixed(2) + ' 28 37.6 35'); if (t < 2350) requestAnimationFrame(open); });
    }
    m.addEventListener('animationend', function (e) { if (e.animationName === 'hop') m.classList.remove('jump'); });
    var zone = m.closest('a') || m; zone.addEventListener('pointerenter', jump); zone.addEventListener('click', jump);
    if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); setTimeout(jump, 900); } }, { threshold: 1 }); io.observe(m); }
  });

  /* ---------- on large screens the page comes to rest on one section at a time, so the text and the house belong together ----------
     It only acts after a wheel, a touch or a scroll key, and always goes on in the direction of travel. A section that is taller
     than the window (the papers) scrolls freely inside. CSS scroll snapping jumps back after a few turns of a mouse wheel, so it is
     only used on phones (style.css). */
  if (!calm) (function () {
    var frames = document.querySelectorAll('.pitch, .story > *'), wide = matchMedia('(min-width: 60rem), (min-width: 40rem) and (orientation: landscape)'), last = scrollY, dir = 0, input = -1e9, mine = false, held = false, timer = 0, glide = null;
    function go(way, on, back) { glide = { way: way, on: on, back: back }; scrollTo({ top: on, behavior: 'smooth' }); }
    function settle() {
      glide = null; if (!mine || held || !wide.matches || window.visualViewport && visualViewport.scale > 1.01) return;
      mine = false;
      for (var i = 1; i < frames.length; i++) {
        var H = innerHeight, t = frames[i].getBoundingClientRect().top; if (t < 2 || t > H - 2) continue;   // t: the edge between two sections, somewhere on the screen
        var on = dir > 0 ? H - t > 24 : t < 24;                                       // a slip of a few pixels goes back instead
        if (on) go(1, scrollY + t, scrollY + t - H); else go(-1, scrollY + t - H, scrollY + t); return;
      }
    }
    function wait() { clearTimeout(timer); timer = setTimeout(settle, 160); }
    function used() { input = performance.now(); }
    addEventListener('scroll', function () { if (scrollY !== last) dir = scrollY > last ? 1 : -1; last = scrollY; if (performance.now() - input < 300) mine = true; wait(); }, { passive: true });
    addEventListener('wheel', function (e) {
      if (e.ctrlKey || !e.deltaY) return; used();
      if (glide && e.deltaY * glide.way < -3) go(-glide.way, glide.back, glide.on);     // changed their mind: browsers ignore the wheel during a glide
    }, { passive: true });
    addEventListener('keydown', function (e) { if (/^(Arrow(Up|Down)|Page(Up|Down)| )$/.test(e.key) && !(e.target.closest && e.target.closest('input, button, video'))) used(); });
    addEventListener('touchstart', function () { held = true; }, { passive: true });
    addEventListener('touchmove', used, { passive: true });
    ['touchend', 'touchcancel'].forEach(function (n) { addEventListener(n, function (e) { if (!e.touches.length) { held = false; used(); wait(); } }, { passive: true }); });
  })();

  /* ---------- videos play only while visible, each with a pause button ---------- */
  if ('IntersectionObserver' in window && !calm) {
    var watch = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { var v = e.target; if (e.isIntersecting && !v.dataset.paused) v.play().catch(function () { v.controls = true; }); else v.pause(); });
    }, { threshold: 0.35 });
    document.querySelectorAll('.clip video').forEach(function (v) {
      v.controls = false;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'pause';
      function label() { b.textContent = v.dataset.paused ? 'Play' : 'Pause'; b.setAttribute('aria-label', b.textContent + ' video'); }
      b.onclick = function () { if (v.dataset.paused) { delete v.dataset.paused; v.play(); } else { v.dataset.paused = '1'; v.pause(); } label(); };
      label(); v.after(b); watch.observe(v);
    });
  }
})();
