(() => {
  const storageKey = 'nexus-prompt-divider-share-v1';
  const viewport = document.getElementById('material-content-viewport');
  if (!viewport) return;

  const divider = document.createElement('div');
  const clamp = value => Math.max(.25, Math.min(.75, value));
  const defaultShare = () => parseFloat(getComputedStyle(viewport).getPropertyValue('--classroom-passage-default')) || 1.2 / 2.2;
  let share = null;
  let drag = null;
  let lastTap = 0;
  let scheduled = false;
  let prompts = null;
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored !== null && Number.isFinite(Number(stored))) share = clamp(Number(stored));
  } catch {}

  divider.id = 'nexus-prompt-divider';
  divider.hidden = true;
  divider.tabIndex = 0;
  divider.setAttribute('role', 'separator');
  divider.setAttribute('aria-label', 'Resize lesson content and learning prompts');
  divider.setAttribute('aria-controls', 'material-frame nexus-overview-framing');
  divider.setAttribute('aria-orientation', 'vertical');
  divider.setAttribute('aria-valuemin', '25');
  divider.setAttribute('aria-valuemax', '75');
  divider.title = 'Drag or use arrow keys to resize. Double-click or press Home to reset.';
  if (getComputedStyle(viewport).position === 'static') viewport.style.position = 'relative';
  viewport.append(divider);

  function apply() {
    const settings = {
      '--lesson-passage-track': share === null ? null : share + 'fr',
      '--lesson-card-track': share === null ? null : (1 - share) + 'fr',
      '--lesson-passage-share': share,
    };
    for (const [property, value] of Object.entries(settings)) {
      if (value === null) viewport.style.removeProperty(property);
      else viewport.style.setProperty(property, value);
    }
    divider.setAttribute('aria-valuenow', String(Math.round((share ?? defaultShare()) * 100)));
  }

  function save() {
    try {
      if (share === null) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, String(share));
    } catch {}
  }

  function reset() {
    share = null;
    apply();
    save();
    schedule();
  }

  function sync() {
    const occupied = prompts && !prompts.hidden && [...prompts.children].some(card => {
      if (card.hidden || card.getAttribute('aria-hidden') === 'true' || (card.tagName === 'DIALOG' && !card.open)) return false;
      const style = getComputedStyle(card);
      return style.display !== 'none' && style.position !== 'fixed';
    });
    viewport.classList.toggle('nexus-empty-prompt-column', !occupied);
    const area = viewport.getBoundingClientRect();
    const column = prompts?.getBoundingClientRect();
    const sideBySide = !!occupied && !!column && column.left > area.left + 10 &&
      column.left < area.right - 10 && getComputedStyle(viewport).display === 'grid';
    if (divider.hidden === sideBySide) divider.hidden = !sideBySide;
    if (sideBySide) divider.setAttribute('aria-valuenow', String(Math.round((share ?? defaultShare()) * 100)));
    if (sideBySide) {
      const left = column.left - area.left + viewport.scrollLeft + 'px';
      if (divider.style.left !== left) divider.style.left = left;
    }
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; sync(); });
  }

  divider.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    event.preventDefault();
    divider.focus({preventScroll:true});
    drag = {id:event.pointerId, x:event.clientX, moved:false};
    try { divider.setPointerCapture(event.pointerId); } catch {}
  });
  window.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    if (Math.abs(event.clientX - drag.x) > 4) drag.moved = true;
    if (!drag.moved) return;
    const area = viewport.getBoundingClientRect();
    const rail = document.getElementById('passage-control-rail');
    const railWidth = viewport.classList.contains('has-passage-control-rail') ? rail?.offsetWidth || 0 : 0;
    share = clamp((event.clientX - area.left - railWidth) / Math.max(1, area.width - railWidth));
    apply();
    schedule();
  });
  function finish(event) {
    if (drag?.id !== event.pointerId) return;
    if (drag.moved) save();
    else if (event.type === 'pointerup' && event.pointerType === 'touch') {
      const now = Date.now();
      if (now - lastTap < 350) { reset(); lastTap = 0; }
      else lastTap = now;
    }
    drag = null;
  }
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, finish);
  divider.addEventListener('lostpointercapture', finish);
  divider.addEventListener('dblclick', reset);
  divider.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home') { reset(); return; }
    share = clamp((share ?? defaultShare()) + (event.key === 'ArrowLeft' ? -.025 : .025));
    apply();
    save();
    schedule();
  });

  const sizeObserver = new ResizeObserver(schedule);
  sizeObserver.observe(viewport);
  function watchPrompts() {
    const current = viewport.querySelector(':scope > #nexus-overview-framing');
    if (current === prompts) return;
    if (prompts) sizeObserver.unobserve(prompts);
    prompts = current;
    if (prompts) sizeObserver.observe(prompts);
  }
  const contentObserver = new MutationObserver(records => {
    if (records.every(record => record.target === divider)) return;
    watchPrompts();
    schedule();
  });
  contentObserver.observe(viewport, {
    childList:true, subtree:true, attributes:true,
    attributeFilter:['hidden', 'class', 'open', 'aria-hidden'],
  });
  watchPrompts();
  apply();
  schedule();
})();
