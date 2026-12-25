// Runs before everything else, in any browser: what older ones on PCs and Macs are missing, and what to do when the page can't start or gets stuck.
(function () {
  function add(o, k, f) { if (o && !o[k]) Object.defineProperty(o, k, { value: f, configurable: true, writable: true }); }
  add(Array.prototype, 'at', function (i) { i = Math.trunc(i) || 0; return this[i < 0 ? this.length + i : i]; });
  add(Array.prototype, 'findLast', function (f, me) { for (var i = this.length - 1; i >= 0; i--) if (f.call(me, this[i], i, this)) return this[i]; });
  add(Array.prototype, 'findLastIndex', function (f, me) { for (var i = this.length - 1; i >= 0; i--) if (f.call(me, this[i], i, this)) return i; return -1; });
  add(Object, 'hasOwn', function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); });
  if (window.AbortSignal) add(AbortSignal, 'timeout', function (ms) { var c = new AbortController(); setTimeout(function () { c.abort(); }, ms); return c.signal; });
  if (window.CanvasRenderingContext2D) add(CanvasRenderingContext2D.prototype, 'roundRect', function (x, y, w, h, r) { r = Math.min(Array.isArray(r) ? r[0] : r || 0, w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); });

  // On some Macs, Safari's usual 2D drawings can't be read or handed to the graphics chip, which left the trains black. Try a small one; if it fails, keep them all in memory
  (function () {
    var P = HTMLCanvasElement.prototype, get = P.getContext, fine = false;
    try { var c = document.createElement('canvas'); c.width = c.height = 8; var g = c.getContext('2d'); g.fillStyle = '#f00'; g.fillRect(0, 0, 8, 8); fine = g.getImageData(4, 4, 1, 1).data[0] > 128; } catch (e) { /* that is the answer */ }
    if (fine) return;
    P.getContext = function (kind, how) { return get.call(this, kind, kind === '2d' ? Object.assign({ willReadFrequently: true }, how) : how); };
  })();

  var KEY = 'pathwaze-again', up = false;
  // Load the page again by itself, at most twice in ten minutes. false: it has been tried enough, so say so instead
  function again(why) {
    try {
      var t = Date.now(), l = JSON.parse(sessionStorage.getItem(KEY) || '[]').filter(function (x) { return t - x < 600000; }); if (l.length >= 2) return false;
      l.push(t); sessionStorage.setItem(KEY, JSON.stringify(l));
    } catch (e) { return false; } // nowhere to count, so it could go on forever
    console.warn('Starting again: ' + why); setTimeout(function () { location.reload(); }, 1200 + Math.random() * 1500); return true;
  }
  function say(html) { var v = document.getElementById('view'); if (v) v.innerHTML = '<p class="card note">' + html + '</p>'; var s = document.getElementById('state'); if (s) s.textContent = 'Not loaded'; }
  window.steady = { again: again, say: say, up: function () { up = true; } };
  // One of its files is missing, cut off, or from before an update that came out a moment ago
  addEventListener('error', function (e) {
    var file = e.target && e.target.tagName === 'SCRIPT'; if (up || !file && !(e.error instanceof SyntaxError || /import|export|module/i.test(e.message || ''))) return;
    up = true; if (!again('a file did not load')) say('Pathwaze could not load. Check your internet connection and reload the page. If that does not help, update your browser to its newest version.');
  }, true);
})();
