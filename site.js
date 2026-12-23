/* Kaixian Qu's site: the hopping logo and the videos. The small house is in world.js.
   No libraries and no build step. */
(function () {
  'use strict';
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- the logo looks at the pointer ---------- */
  addEventListener('pointermove', function (e) {
    document.querySelectorAll('.mark .face').forEach(function (f) {
      var r = f.ownerSVGElement.getBoundingClientRect(), dx = e.clientX - (r.left + r.width * 0.45), dy = e.clientY - (r.top + r.height * 0.45), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 60) * 2.6;
      f.style.transform = 'translate(' + (dx / d * k).toFixed(2) + 'px,' + (dy / d * k).toFixed(2) + 'px)';
    });
  }, { passive: true });

  /* ---------- the logo jumps when the page opens, when it scrolls into view and when someone points at it ---------- */
  if (!calm) document.querySelectorAll('.mark').forEach(function (m) {
    function jump() { m.classList.add('jump'); }
    m.addEventListener('animationend', function (e) { if (e.animationName === 'hop') m.classList.remove('jump'); });
    var zone = m.closest('a') || m; zone.addEventListener('pointerenter', jump); zone.addEventListener('click', jump);
    if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); setTimeout(jump, 900); } }, { threshold: 1 }); io.observe(m); }
  });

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
