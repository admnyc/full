(() => {
  const dialog = document.getElementById('calculator-dialog');
  const frame = document.getElementById('calculator-ti84-frame');
  if (!dialog || !frame) return;
  const wrap = frame.parentElement;
  let contentHeight = 604;
  let pending;

  function fit() {
    pending = undefined;
    if (!dialog.open || dialog.hidden || dialog.matches('.ti84-layout-normal,.ti84-layout-flipped')) return;

    const bounds = wrap.getBoundingClientRect();
    let width = Math.min(wrap.clientWidth, bounds.width);
    let height = Math.min(wrap.clientHeight, bounds.height);
    if (innerWidth > 700 && dialog.parentElement.id === 'pane3-tool-layer') {
      const viewport = document.documentElement;
      width = Math.min(width, viewport.clientWidth - bounds.left);
      const visibleBottom = Math.min(viewport.clientHeight, window.visualViewport ? visualViewport.offsetTop + visualViewport.height : viewport.clientHeight);
      height = Math.min(height, visibleBottom - bounds.top);
    }
    if (width <= 0 || height <= 0) return;

    // The simulator centers a 258 × 604 SVG with a one-unit margin around the rounded case.
    const unit = contentHeight / 604;
    const caseWidth = 256 * unit;
    const caseHeight = 602 * unit;
    const frameWidth = Math.max(300, 258 * unit + 32);
    const frameHeight = Math.max(604, contentHeight) + 150;
    const insetTop = 78 + unit;
    const insetSide = (frameWidth - caseWidth) / 2;
    const insetBottom = frameHeight - insetTop - caseHeight;
    // Reserve a small inset so rounding cannot clip the lowest keys.
    const gutter = Math.min(2, width / 4, height / 4);
    const scale = Math.min((width - 2 * gutter) / caseWidth, (height - 2 * gutter) / caseHeight);
    const faceplateTop = height - gutter - caseHeight * scale;
    const paint = {
      '--ti84-portrait-frame-width': frameWidth + 'px',
      '--ti84-portrait-frame-height': frameHeight + 'px',
      '--ti84-portrait-left': (width - frameWidth * scale) / 2 + 'px',
      '--ti84-portrait-top': faceplateTop - insetTop * scale + 'px',
      '--ti84-portrait-scale': String(scale),
      '--ti84-portrait-clip': 'inset(' + insetTop + 'px ' + insetSide + 'px ' +
        insetBottom + 'px round ' + 8 * unit + 'px)',
      '--ti84-controls-right': bounds.left - dialog.getBoundingClientRect().left + width / 2 + 120 * unit * scale + 'px',
      '--ti84-control-size': Math.min(24, 20 * unit * scale) + 'px'
    };
    for (const [name, value] of Object.entries(paint)) {
      dialog.style.setProperty(name, value);
    }
    dialog.setAttribute('data-ti84-faceplate-fit', '');
  }

  function schedule() {
    if (pending === undefined) pending = requestAnimationFrame(fit);
  }

  window.addEventListener('message', event => {
    if (event.origin !== 'https://ti84calculator.io' || event.source !== frame.contentWindow ||
        event.data?.type !== 'updateHeight') return;
    const height = event.data.height;
    if (!Number.isFinite(height) || height < 250 || height > 4000) return;
    contentHeight = height - 150;
    schedule();
  });
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', schedule);
  document.addEventListener('fullscreenchange', schedule);
  window.visualViewport?.addEventListener('resize', schedule);
  window.visualViewport?.addEventListener('scroll', schedule);
  frame.addEventListener('load', schedule);
  new ResizeObserver(schedule).observe(wrap);
  new MutationObserver(schedule).observe(dialog, {
    attributes: true,
    attributeFilter: ['class', 'open', 'hidden', 'data-popout-placement', 'data-ti84-pane3-full-height']
  });
  schedule();
})();
