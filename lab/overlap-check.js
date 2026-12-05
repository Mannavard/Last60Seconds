/**
 * Layout check for lab pages (dev only): paste into the console, or call checkOverlaps(doc).
 * Reports (1) wrapped lines of one text that run into each other and
 * (2) visible text of two different elements that intersects.
 * (3) a stamp or a picture (canvas, img) that covers some text;
 * (4) a ruled line (a border) running through text.
 * Rotated and tilted elements are measured flat (their transform is lifted for the check).
 * Elements marked data-overlap-ok are skipped.
 */
window.checkOverlaps = function checkOverlaps(doc = document) {
  const out = [];
  const flat = [...doc.querySelectorAll('*')].filter((e) => doc.defaultView.getComputedStyle(e).transform !== 'none');
  // Transitions off too, or the lifted transform would still be animating while we measure.
  const saved = flat.map((e) => [e.style.transform, e.style.transition]);
  flat.forEach((e) => { e.style.transition = 'none'; e.style.transform = 'none'; });
  const visible = (el) => {
    for (let e = el; e && e !== doc.body; e = e.parentElement) {
      const cs = doc.defaultView.getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false;
      if (e.hasAttribute('data-overlap-ok')) return false;
    }
    return true;
  };
  const glyphBox = (r, cs, text) => {
    // The rendered glyphs: the line rect shrunk to roughly cap height + descender of the font as drawn.
    // Head (Handjet at 200%) draws Й/Ё accents well above the caps: count them in.
    const head = cs.fontFamily.startsWith('Head');
    const fs = parseFloat(cs.fontSize) * (head ? 2 : 1);
    const ink = fs * (head ? (/[ЙЁйё]/.test(text) ? 0.98 : 0.8) : 0.78);
    const mid = (r.top + r.bottom) / 2;
    return { left: r.left, right: r.right, top: mid - ink / 2, bottom: mid + ink / 2 };
  };
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const texts = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim() || !visible(n.parentElement)) continue;
    const range = doc.createRange();
    range.selectNodeContents(n);
    const cs = doc.defaultView.getComputedStyle(n.parentElement);
    const rects = [...range.getClientRects()].filter((r) => r.width > 1);
    // Group rects into lines by top.
    const lines = [];
    for (const r of rects) {
      const l = lines.find((x) => Math.abs(x.top - r.top) < 2);
      if (l) { l.left = Math.min(l.left, r.left); l.right = Math.max(l.right, r.right); l.bottom = Math.max(l.bottom, r.bottom); }
      else lines.push({ top: r.top, bottom: r.bottom, left: r.left, right: r.right });
    }
    lines.sort((a, b) => a.top - b.top);
    const boxes = lines.map((l) => glyphBox(l, cs, n.textContent));
    // Two lines clash only if they also share horizontal space: pieces of one rotated line sit side by side.
    for (let i = 1; i < boxes.length; i++) {
      const across = Math.min(boxes[i - 1].right, boxes[i].right) - Math.max(boxes[i - 1].left, boxes[i].left);
      if (across > 2 && boxes[i - 1].bottom > boxes[i].top + 1) {
        out.push({ kind: 'lines', text: n.textContent.trim().slice(0, 40), by: Math.round(boxes[i - 1].bottom - boxes[i].top) });
        break;
      }
    }
    texts.push({ el: n.parentElement, text: n.textContent.trim().slice(0, 30), boxes });
  }
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i], b = texts[j];
      if (a.el === b.el) continue;
      let hit = 0;
      for (const p of a.boxes) for (const q of b.boxes) {
        const w = Math.min(p.right, q.right) - Math.max(p.left, q.left);
        const h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
        if (w > 2 && h > 2) hit = Math.max(hit, Math.round(Math.min(w, h)));
      }
      if (hit) out.push({ kind: 'cross', a: a.text, b: b.text, by: hit });
    }
  }
  // Stamps and pictures over text. Text inside the stamp itself, or a caption inside the picture's own frame, is fine.
  const covers = [...doc.querySelectorAll('.f-stamp, canvas, img')].filter((e) => visible(e));
  for (const c of covers) {
    // Visible part only: clip by every ancestor that hides its overflow (zoomed crops of the case art).
    const b = c.getBoundingClientRect();
    const r = { left: b.left, right: b.right, top: b.top, bottom: b.bottom };
    for (let e = c.parentElement; e && e !== doc.body; e = e.parentElement) {
      if (doc.defaultView.getComputedStyle(e).overflow === 'visible') continue;
      const a = e.getBoundingClientRect();
      r.left = Math.max(r.left, a.left); r.right = Math.min(r.right, a.right); r.top = Math.max(r.top, a.top); r.bottom = Math.min(r.bottom, a.bottom);
    }
    r.width = r.right - r.left; r.height = r.bottom - r.top;
    if (r.width < 4 || r.height < 4) continue;
    const isStamp = c.classList.contains('f-stamp');
    // A stamp is rotated: test against its inner, unrotated box shrunk a little.
    const box = isStamp ? { left: r.left + r.width * .12, right: r.right - r.width * .12, top: r.top + r.height * .3, bottom: r.bottom - r.height * .3 } : r;
    for (const t of texts) {
      if (c.contains(t.el) || t.el.contains(c)) continue;
      if (!isStamp && t.el.closest('.f-mug, .case-photo, .k-perk__mem') && t.el.closest('.f-mug, .case-photo, .k-perk__mem') === c.closest('.f-mug, .case-photo, .k-perk__mem') && !t.el.closest('.f-mug__mark')) continue;
      let hit = 0;
      for (const q of t.boxes) {
        const w = Math.min(box.right, q.right) - Math.max(box.left, q.left);
        const h = Math.min(box.bottom, q.bottom) - Math.max(box.top, q.top);
        if (w > 2 && h > 2) hit = Math.max(hit, Math.round(Math.min(w, h)));
      }
      if (hit) out.push({ kind: isStamp ? 'stamp' : 'picture', over: t.text, cover: isStamp ? c.textContent.trim().slice(0, 20) : c.tagName, by: hit });
    }
  }
  // Ruled lines: every visible top/bottom border is a thin strip; text glyphs must not cross it.
  for (const e of doc.querySelectorAll('body *')) {
    if (!visible(e)) continue;
    const cs = doc.defaultView.getComputedStyle(e);
    const r = e.getBoundingClientRect();
    if (r.width < 8) continue;
    const strips = [];
    if (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none') strips.push({ top: r.top, bottom: r.top + parseFloat(cs.borderTopWidth) });
    if (parseFloat(cs.borderBottomWidth) > 0 && cs.borderBottomStyle !== 'none') strips.push({ top: r.bottom - parseFloat(cs.borderBottomWidth), bottom: r.bottom });
    for (const st of strips) for (const t of texts) {
      if (e.classList.contains('f-stamp') && e.contains(t.el)) continue; // a stamp's frame around its own word
      for (const q of t.boxes) {
        const w = Math.min(r.right, q.right) - Math.max(r.left, q.left);
        const h = Math.min(st.bottom, q.bottom) - Math.max(st.top, q.top);
        if (w > 2 && h > 0) { out.push({ kind: 'rule', text: t.text, line: (e.className || e.tagName).toString().slice(0, 30) }); break; }
      }
    }
  }
  flat.forEach((e, i) => { [e.style.transform, e.style.transition] = saved[i]; });
  return out;
};

/** Check several lab pages at once (each in an off-screen 1280×720 frame); returns only the pages with findings. */
window.runUrls = async function runUrls(urls) {
  const res = {};
  for (const u of urls) {
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;left:-3000px;width:1280px;height:720px';
    f.src = `/lab/${u}${u.includes('?') ? '&' : '?'}x=${Date.now()}`;
    document.body.appendChild(f);
    await new Promise((r) => { f.onload = r; });
    await f.contentWindow.document.fonts.ready;
    await new Promise((r) => setTimeout(r, 500));
    const r = window.checkOverlaps(f.contentWindow.document);
    if (r.length) res[u] = [...new Set(r.map((x) => JSON.stringify(x)))];
    f.remove();
  }
  return Object.keys(res).length ? res : 'all ok';
};
