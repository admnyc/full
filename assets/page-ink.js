(() => {
  const toolbar = document.getElementById('presentation-toolbar');
  if (!toolbar || document.body.classList.contains('nexus-assessment-child')) return;

  const namespace = 'http://www.w3.org/2000/svg';
  const surface = document.createElementNS(namespace, 'svg');
  surface.id = 'page-ink-layer';
  surface.setAttribute('aria-hidden', 'true');
  surface.setAttribute('preserveAspectRatio', 'none');
  document.body.append(surface);

  function tool(id, label, icon) {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = id;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.textContent = icon;
    toolbar.append(button);
    return button;
  }

  const pen = tool('page-ink-toggle', 'Page pen · draw across panes', '✎');
  pen.setAttribute('aria-pressed', 'false');
  const undo = tool('page-ink-undo', 'Undo last page pen stroke', '↶');
  const clear = tool('page-ink-clear', 'Erase all page pen marks', '⌫');
  const strokes = [];
  const fingers = new Map();
  let color = '#1756c2';
  let activePointer;
  let live;
  let scrolling = false;
  let scrollTargets = [];

  function resizeControls() {
    undo.disabled = clear.disabled = strokes.length === 0;
  }

  function finish(keep) {
    if (live) {
      if (keep) strokes.push(live);
      else live.remove();
    }
    live = undefined;
    activePointer = undefined;
    resizeControls();
  }

  function selectPen(enabled) {
    if (!enabled) {
      finish(false);
      fingers.clear();
      scrolling = false;
      scrollTargets = [];
    } else if (!surface.hasAttribute('viewBox')) {
      surface.setAttribute('viewBox', '0 0 ' + innerWidth + ' ' + innerHeight);
    }
    document.body.classList.toggle('page-ink-enabled', enabled);
    pen.setAttribute('aria-pressed', String(enabled));
    pen.title = enabled ? 'Page pen on · two fingers or wheel to scroll · Esc to exit' : 'Page pen · draw across panes';
    undo.hidden = clear.hidden = !enabled;
    resizeControls();
  }

  function coordinates(x, y) {
    const bounds = surface.getBoundingClientRect();
    const {width, height} = surface.viewBox.baseVal;
    return [
      (x - bounds.left) * width / bounds.width,
      (y - bounds.top) * height / bounds.height
    ];
  }

  function extend(x, y) {
    const [left, top] = coordinates(x, y);
    live.setAttribute('points', live.getAttribute('points') + ' ' + left + ',' + top);
  }

  function scrollersAt(x, y) {
    surface.style.pointerEvents = 'none';
    const hit = document.elementFromPoint(x, y);
    surface.style.removeProperty('pointer-events');
    const result = [];
    let target = hit;
    if (hit?.tagName === 'IFRAME') {
      const bounds = hit.getBoundingClientRect();
      const child = hit.contentDocument;
      if (child && bounds.width && bounds.height) {
        target = child.elementFromPoint(
          (x - bounds.left) * hit.clientWidth / bounds.width,
          (y - bounds.top) * hit.clientHeight / bounds.height
        ) || hit;
      }
    }
    while (target) {
      const doc = target.ownerDocument;
      const {overflowX, overflowY} = doc.defaultView.getComputedStyle(target);
      const scrolls = /^(auto|scroll|overlay)$/;
      const horizontal = target.scrollWidth > target.clientWidth &&
        (target === doc.scrollingElement || scrolls.test(overflowX));
      const vertical = target.scrollHeight > target.clientHeight &&
        (target === doc.scrollingElement || scrolls.test(overflowY));
      if (horizontal || vertical) result.push({target, horizontal, vertical});
      target = target.parentElement || (doc !== document ? hit : null);
    }
    return result;
  }

  function scroll(targets, x, y) {
    for (const {target, horizontal, vertical} of targets) {
      if (Math.abs(x) < .01 && Math.abs(y) < .01) return;
      const left = target.scrollLeft;
      const top = target.scrollTop;
      target.scrollBy({left: horizontal ? x : 0, top: vertical ? y : 0, behavior: 'instant'});
      x -= target.scrollLeft - left;
      y -= target.scrollTop - top;
    }
  }

  surface.addEventListener('wheel', event => {
    if (event.ctrlKey) return;
    event.preventDefault();
    const targets = scrollersAt(event.clientX, event.clientY);
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? (targets[0]?.target.clientHeight || innerHeight) : 1;
    scroll(targets, event.deltaX * scale, event.deltaY * scale);
  }, {passive: false});

  surface.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    surface.setPointerCapture(event.pointerId);
    if (event.pointerType === 'touch') {
      fingers.set(event.pointerId, {x: event.clientX, y: event.clientY});
      if (fingers.size === 1) scrollTargets = scrollersAt(event.clientX, event.clientY);
      if (fingers.size > 1) {
        if (!scrolling) finish(false);
        scrolling = true;
        return;
      }
    }
    if (activePointer !== undefined || scrolling) return;
    activePointer = event.pointerId;
    const [x, y] = coordinates(event.clientX, event.clientY);
    live = document.createElementNS(namespace, 'polyline');
    live.setAttribute('points', x + ',' + y + ' ' + (x + .01) + ',' + y);
    live.setAttribute('stroke', color);
    surface.append(live);
  });

  surface.addEventListener('pointermove', event => {
    const finger = fingers.get(event.pointerId);
    if (finger) {
      fingers.set(event.pointerId, {x: event.clientX, y: event.clientY});
      if (scrolling) {
        if (fingers.size > 1) scroll(scrollTargets,
          (finger.x - event.clientX) / fingers.size, (finger.y - event.clientY) / fingers.size);
        return;
      }
    }
    if (event.pointerId !== activePointer || !live) return;
    const samples = event.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [event]) extend(sample.clientX, sample.clientY);
  });

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    surface.addEventListener(type, event => {
      if (event.pointerId === activePointer) finish(type === 'pointerup');
      if (!fingers.delete(event.pointerId) || fingers.size) return;
      scrolling = false;
      scrollTargets = [];
    });
  }

  pen.addEventListener('click', () => {
    const enable = pen.getAttribute('aria-pressed') === 'false';
    if (enable) document.getElementById('pane-ink-navigate')?.click();
    selectPen(enable);
  });
  undo.addEventListener('click', () => {
    strokes.pop()?.remove();
    resizeControls();
  });
  clear.addEventListener('click', () => {
    finish(false);
    for (const stroke of strokes.splice(0)) stroke.remove();
    resizeControls();
  });
  document.addEventListener('click', event => {
    const palette = event.target.closest?.('[data-pane-ink]');
    if (palette) color = palette.dataset.paneInk;
    if (event.target.closest?.('#pane-scroll-switch,#annotation-tools-rail-toggle,#annotation-tools')) selectPen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && pen.getAttribute('aria-pressed') === 'true') {
      event.stopImmediatePropagation();
      selectPen(false);
    }
  }, true);
  window.addEventListener('blur', () => {
    finish(false);
    fingers.clear();
    scrolling = false;
    scrollTargets = [];
  });
  selectPen(false);
})();
