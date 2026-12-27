/* 30-media.js — lazy media for the merged component pages (BOOT-AND-RESUME-HARDENING §6 rule 4).
 *
 * The platform pass marks every raster <img> outside the landing screen loading="lazy" and sets
 * preload="none" on the clips there, keeping the producer's value in data-preload. A lazy image in a
 * hidden screen is not fetched at all, so the page opens with the landing screen's media only.
 * This file gives the media back when it is needed:
 *   - the screen that becomes active: images eager, clips back to their own preload;
 *   - the screen after it: images only, so they are already there when the learner moves on.
 *
 * It reads one thing from the generated engine: #app[data-active] (the id of the active screen).
 * No reporting, no state. Shared by all seven pages; loaded after js/main.js.
 */
(function () {
  'use strict';
  var app = document.getElementById('app');
  if (!app) return;

  function roots(id) {
    var out = [];
    var sec = document.getElementById(id);
    if (sec) out.push(sec);
    var extra = document.querySelectorAll('.leaf-extra[data-leaf="' + id + '"]');
    for (var i = 0; i < extra.length; i++) out.push(extra[i]);
    return out;
  }

  function eagerImages(id) {
    roots(id).forEach(function (root) {
      var imgs = root.querySelectorAll('img[loading="lazy"]');
      for (var i = 0; i < imgs.length; i++) imgs[i].loading = 'eager';
    });
  }

  function restoreClips(id) {
    roots(id).forEach(function (root) {
      var vids = root.querySelectorAll('video[data-preload]');
      for (var i = 0; i < vids.length; i++) {
        vids[i].preload = vids[i].getAttribute('data-preload');
        vids[i].removeAttribute('data-preload');
      }
    });
  }

  function nextId(id) {
    var secs = document.querySelectorAll('section.screen');
    for (var i = 0; i < secs.length - 1; i++) if (secs[i].id === id) return secs[i + 1].id;
    return null;
  }

  function onActive() {
    var id = app.getAttribute('data-active');
    if (!id) return;
    try {
      eagerImages(id);
      restoreClips(id);
      var n = nextId(id);
      if (n) eagerImages(n);
    } catch (e) { /* media hints only: never in the learner's way */ }
  }

  new MutationObserver(onActive).observe(app, { attributes: true, attributeFilter: ['data-active'] });
  onActive();
})();

/* YouTube players (guide 6.9.1, QA D-1). The launch address carries the reporting token, and the IFrame API puts
   the whole address into the frame's `src` (forigin=) whenever IT builds the frame. So the frame is built here,
   from the video id alone, and the screens hand the finished element to YT.Player (platform pass, t_youtube).
   Nothing derived from location.href may ever enter the src; location.origin has no path and no query. */
window.__ytFrame = function (id, videoId) {
  var el = document.getElementById(id);
  if (!el) return id;
  if (el.tagName === 'IFRAME') return el;
  var q = ['hl=ar', 'rel=0', 'playsinline=1', 'modestbranding=1', 'cc_lang_pref=ar', 'cc_load_policy=1', 'enablejsapi=1'];
  if (/^https?:$/.test(window.location.protocol)) q.push('origin=' + encodeURIComponent(window.location.origin));
  var f = document.createElement('iframe');
  f.id = id;
  f.className = el.className;
  f.title = el.getAttribute('aria-label') || 'YouTube video player';
  f.width = 640; f.height = 360;
  f.setAttribute('frameborder', '0');
  f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  f.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
  f.allowFullscreen = true;
  f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(videoId) + '?' + q.join('&');
  el.parentNode.replaceChild(f, el);
  return f;
};
