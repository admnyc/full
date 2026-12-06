
(() => {
  const lessonPopouts = new Set([
    'framing-dialog', 'lesson-title-popout', 'classroom-forecast', 'objective-vocabulary-panel', 'vocabulary-dialog',
    'lesson-standard-popout', 'instructional-routines-popout',
    'passage-animation-panel', 'box-construction-animation', 'enlarged-selection-panel',
    'lesson-reference-pane', 'lesson-long-division', 'lesson-written-solution',
    'nysed-regents-resources', 'nysed-reference-popout',
    'face-clock-dialog', 'spectrum-news-column-two', 'browser-tool-pane', 'mathematician-feature', 'desmos-geometry-panel'
  ]);
  const expanded = '[data-equation-maximized],[data-image-expanded],[data-regents-expanded],[data-visual-expanded],[data-lesson-popout-expanded]';
  const geometry = ['position', 'inset', 'left', 'right', 'top', 'bottom', 'width',
    'height', 'max-width', 'max-height', 'min-width', 'min-height', 'margin', 'transform'];
  const titlebars = new WeakMap();
  let order = 0;
  let pendingReveal;
  let columnNavigation;
  let columnEndpoints;
  let columnEnd = 0;
  let scrollRunway;

  function move(panel, host) {
    if (panel.parentElement === host) return;
    if (typeof host.moveBefore === 'function' && panel.isConnected) host.moveBefore(panel, null);
    else host.append(panel);
  }

  function orderCard(panel, reopening = false) {
    if (reopening || !panel.style.order) panel.style.order = String(++order);
  }

  function control(symbol, label, className, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = symbol;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.addEventListener('click', action);
    return button;
  }

  function prepareTitlebar(panel, closeCard) {
    if (titlebars.has(panel)) return;
    const home = panel.parentElement;
    const label = panel.getAttribute('aria-label') || panel.querySelector('h3,strong,h2')?.textContent.trim() || 'Lesson material';
    let header = panel.querySelector(':scope>header,:scope>.standard-handle,:scope>.web-tool-header,:scope>.face-clock-header,:scope>.objective-vocabulary-header,:scope>.vocabulary-dialog-header,:scope>.zoom-surface>.zoom-controls,:scope>.framing-dialog-card>.framing-dialog-top,:scope>form');
    if (!header) {
      header = document.createElement('header');
      const heading = panel.querySelector(':scope>h3,:scope>h2');
      if (heading) header.append(heading);
      panel.prepend(header);
    }
    if (!header.querySelector('h2,h3,strong') && !header.textContent.trim().match(/[\p{L}]{3}/u)) {
      const title = document.createElement('strong');
      title.textContent = label;
      header.prepend(title);
    }
    titlebars.set(panel, header);
    header.classList.add('lesson-popout-titlebar');

    let close = header.querySelector('[data-close],button[aria-label^="Close"]');
    if (!close) {
      close = control('×', 'Close ' + label, 'lesson-popout-close', () => {
        if (closeCard) closeCard();
        else if (panel.tagName === 'DIALOG') panel.close();
        else panel.hidden = true;
      });
      header.append(close);
    }
    if (!header.querySelector('[data-expand],[data-screen],[data-max],button[aria-label^="Maximize"],button[aria-label^="Expand"]') && !panel.classList.contains('nexus-illustrated-visual')) {
      let scaledSizeObserver;
      const expand = control('⛶', 'Expand ' + label, 'lesson-popout-expand', () => {
        const scaleText = panel.matches('[id^="nexus-framing-"],#lesson-title-popout,#learning-check-prompts,#enlarged-selection-panel,.nexus-solution-popout');
        const dockWidth = panel.getBoundingClientRect().width;
        const dockFont = getComputedStyle(panel).fontSize;
        const full = panel.toggleAttribute('data-lesson-popout-expanded');
        expand.textContent = full ? '❐' : '⛶';
        expand.title = full ? 'Restore ' + label + ' to column 2' : 'Expand ' + label;
        expand.setAttribute('aria-label', expand.title);
        if (closeCard) {
          panel.toggleAttribute('data-framing-expanded', full);
          move(panel, full ? document.body : home);
        } else {
          dock(panel);
          if (!full && !panel.hidden && panel.id === 'classroom-forecast') reveal(panel);
        }
        if (full && scaleText && dockWidth) {
          panel.style.setProperty('--lesson-docked-font', dockFont);
          const scale = () => {
            const ratio = panel.getBoundingClientRect().width / dockWidth;
            panel.style.setProperty('--lesson-expanded-scale', Math.max(1, Math.min(3, ratio)));
          };
          scale();
          scaledSizeObserver = new ResizeObserver(scale);
          scaledSizeObserver.observe(panel);
        } else if (!full) {
          scaledSizeObserver?.disconnect();
          panel.style.removeProperty('--lesson-docked-font');
          panel.style.removeProperty('--lesson-expanded-scale');
        }
        queueColumnRunway();
        expand.focus({preventScroll:true});
      });
      header.insertBefore(expand, close.parentElement === header ? close : null);
    }
  }

  function isLessonPopout(panel) {
    return lessonPopouts.has(panel.id) || panel.hasAttribute('data-calculator-column2') || panel.matches('.lesson-graph-review,.nexus-solution-popout,.nexus-illustrated-visual,.classroom-image-zoom');
  }

  function dock(panel) {
    if (panel?.hasAttribute('data-nexus-focus-window') && !panel.matches(expanded)) return true;
    const column = document.getElementById('nexus-overview-framing');
    if (!panel || !isLessonPopout(panel)) return false;
    if (panel.hasAttribute('data-regents-screen')) {
      panel.removeAttribute('data-lesson-dock');
      move(panel, document.body);
      return true;
    }
    if (!column) return false;
    if (panel.matches(expanded)) {
      panel.removeAttribute('data-lesson-dock');
      move(panel, document.body);
      return panel.hasAttribute('data-lesson-popout-expanded') || panel.hasAttribute('data-visual-expanded');
    }
    if (panel.hidden || (panel.tagName === 'DIALOG' && !panel.open)) return true;
    const opening = !panel.style.order;
    orderCard(panel);
    if (!panel.hasAttribute('data-calculator-tool')) prepareTitlebar(panel);
    if (panel.parentElement !== column || !panel.hasAttribute('data-lesson-dock')) {
      for (const name of geometry) panel.style.removeProperty(name);
      delete panel.dataset.userPosition;
      delete panel.dataset.freePosition;
      delete panel.dataset.popoutPlacement;
      panel.setAttribute('data-lesson-dock', '');
      move(panel, column);
    }
    column.hidden = false;
    queueColumnRunway();
    if (opening) reveal(panel);
    return true;
  }

  function orderedCards(column) {
    return [...column.children].filter(card => card !== scrollRunway && !card.hidden && card.getClientRects().length)
      .sort((first, second) => Number(first.style.order) - Number(second.style.order));
  }

  function cardTop(card) {
    return card.getBoundingClientRect().top;
  }

  let runwayFrame;
  function queueColumnRunway() {
    if (runwayFrame) return;
    runwayFrame = requestAnimationFrame(() => {
      runwayFrame = null;
      const column = document.getElementById('nexus-overview-framing');
      if (column) updateColumnRunway(column);
    });
  }

  function updateColumnRunway(column) {
    if (!scrollRunway) {
      scrollRunway = document.createElement('div');
      scrollRunway.className = 'lesson-column-scroll-runway';
      scrollRunway.setAttribute('aria-hidden', 'true');
      column.append(scrollRunway);
    }
    const cards = orderedCards(column);
    const last = cards.at(-1);
    // Keep the last card reachable by native scrolling even after navigating back up.
    const height = cards.length > 1
      ? Math.max(0, Math.ceil(column.clientHeight - (last.getBoundingClientRect().height)))
      : 0;
    scrollRunway.hidden = height === 0;
    scrollRunway.style.height = height + 'px';
    if (columnEndpoints) {
      // The runway helps align the last card but is not part of the lesson content.
      columnEnd = last ? Math.max(0,Math.min(column.scrollHeight - column.clientHeight,
        column.scrollTop + last.getBoundingClientRect().bottom - column.getBoundingClientRect().top -
        column.clientTop - column.clientHeight)) : 0;
      const scrollable = columnEnd > 1 && column.clientHeight > 0;
      columnEndpoints.hidden = !scrollable;
      updateEndpointButtons(column);
    }
  }

  function updateEndpointButtons(column) {
    const [up,down] = columnEndpoints.children;
    up.disabled = column.scrollTop <= 1;
    down.disabled = column.scrollTop >= columnEnd - 1;
    if (columnEndpoints.hidden) return;
    const {top,bottom} = column.getBoundingClientRect();
    const arrowHeight = up.offsetHeight;
    // The arrow overlaps the card edge, so clear any toolbar crossing its starting position.
    let offset = 0;
    for (const card of orderedCards(column)) {
      const bar = card.querySelector(':scope > :is(header,.calculator-header)');
      if (!bar) continue;
      const bounds = bar.getBoundingClientRect();
      if (bounds.bottom > top + offset && bounds.top < top + offset + arrowHeight + 4) {
        offset = Math.max(offset,bounds.bottom - top);
      }
      if (bounds.top > bottom) break;
    }
    const room = Math.max(0,column.clientHeight - arrowHeight * 2 - 8);
    columnEndpoints.style.setProperty('--column-top-arrow-offset',Math.min(offset,room) + 'px');
  }

  function installColumnNavigation(column) {
    const rail = document.getElementById('passage-control-rail');
    if (!rail || columnNavigation) return;
    columnNavigation = document.createElement('div');
    columnNavigation.className = 'lesson-column-navigation';
    columnNavigation.setAttribute('role', 'group');
    columnNavigation.setAttribute('aria-label', 'Column 2 popout navigation');
    for (const [direction, symbol, label] of [[-1, '↑', 'Previous popout in column 2'], [1, '↓', 'Next popout in column 2']]) {
      const button = control(symbol, label, 'nexus-reveal-button', () => {
        const cards = orderedCards(column);
        const top = column.getBoundingClientRect().top + column.clientTop;
        const next = direction > 0
          ? (column.scrollTop < 2 ? cards[1] : cards.find(card => cardTop(card) > top + 2))
          : cards.findLast(card => cardTop(card) < top - 2);
        if (next) reveal(next);
        else column.scrollBy({top: direction * column.clientHeight * .8});
      });
      button.setAttribute('aria-controls', column.id);
      columnNavigation.append(button);
    }
    rail.prepend(columnNavigation);
    columnEndpoints = document.createElement('div');
    columnEndpoints.className = 'lesson-column-endpoints';
    columnEndpoints.setAttribute('role','group');
    columnEndpoints.setAttribute('aria-label','Column 2 scroll shortcuts');
    columnEndpoints.hidden = true;
    for (const [symbol,label,end] of [['↑','Go to top of Column 2',false],['↓','Go to bottom of Column 2',true]]) {
      const button = control(symbol,label,'lesson-column-endpoint',() => {
        const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
        column.scrollTo({top:end ? columnEnd : 0,behavior});
      });
      button.setAttribute('aria-controls',column.id);
      columnEndpoints.append(button);
    }
    column.after(columnEndpoints);
    column.addEventListener('scroll',() => updateEndpointButtons(column),{passive:true});
    if (!column.hasAttribute('tabindex')) column.tabIndex = 0;
    new ResizeObserver(queueColumnRunway).observe(column);
    queueColumnRunway();
  }

  function reveal(panel) {
    if (!panel) return;
    const scheduled = Boolean(pendingReveal);
    pendingReveal = panel;
    if (scheduled) return;
    requestAnimationFrame(() => {
      const latest = pendingReveal;
      pendingReveal = null;
      const column = document.getElementById('nexus-overview-framing');
      if (latest.parentElement !== column || latest.hidden || !latest.getClientRects().length) return;
      installColumnNavigation(column);
      updateColumnRunway(column);
      if (document.documentElement.dataset.nexusEdition === 'mobile' && innerWidth <= 700) {
        latest.scrollIntoView({block:'start', inline:'nearest'});
        return;
      }
      const first = orderedCards(column)[0];
      const top = column.getBoundingClientRect().top + column.clientTop;
      column.scrollTop = latest === first ? 0 : column.scrollTop + cardTop(latest) - top;
    });
  }

  window.revealNexusLessonPopout = reveal;
  window.dockNexusLessonPopout = dock;
  window.isNexusLessonPopout = isLessonPopout;
  window.installNexusColumnNavigation = installColumnNavigation;
  window.refreshNexusColumnNavigation = queueColumnRunway;
  window.orderNexusLessonPopout = orderCard;
  window.prepareNexusFramingCard = prepareTitlebar;

  new MutationObserver(records => {
    for (const {target: panel, attributeName} of records) {
      if (!isLessonPopout(panel)) continue;
      const closed = attributeName === 'hidden' ? panel.hidden : !panel.open;
      if (closed) {
        panel.style.removeProperty('order');
        queueColumnRunway();
        if (panel.hasAttribute('data-lesson-popout-expanded')) {
          panel.querySelector('.lesson-popout-expand')?.click();
        }
      } else {
        dock(panel);
      }
    }
  }).observe(document.body, {subtree:true, attributes:true, attributeFilter:['open','hidden']});
})();


(() => {
  const printSelector = '#nexus-print-center';
  const calculatorControls = '[data-calculator-tool],#restore-minimized-calculator,#pane3-width-grip,' +
    '#open-ti84,#open-desmos,#open-ti84-material,#open-desmos-material,[data-focus-calculator]';
  const focusIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none"/></svg>';
  const columnTwo = '#nexus-overview-framing > :is(section,dialog,[data-lesson-dock]),' +
    '#nexus-overview-framing #learning-check-prompts,[data-popout-placement="column2"]';
  const focusPanels = columnTwo + ',' +
    'section[id^="nexus-framing-"][data-nexus-focus-window]';
  const fullscreen = '[data-regents-screen],[data-equation-maximized],[data-image-expanded],' +
    '[data-visual-expanded],.illustrated-fullscreen,[data-lesson-popout-expanded]';
  const animationPanels = '#passage-animation-panel,#box-construction-animation';
  const classroomTools = '#face-clock-dialog,#spectrum-news-column-two,#browser-tool-pane,#mathematician-feature';
  const toolStyles = `
    #browser-tool-pane {display:flex;flex-direction:column;overflow:hidden}
    #browser-tool-pane .web-tool-header strong {flex:1}
    #browser-tool-pane .web-tool-address a {
      display:grid;place-items:center;padding:0 8px;border:1px solid var(--site-border,#91b7ad);
      border-radius:5px;background:var(--site-surface,#fff);color:var(--site-ink,#173c5b);text-decoration:none;
    }
    #browser-tool-pane .web-tool-help[role="status"] {color:#a21e1e}
    #nexus-overview-framing :is(#browser-tool-pane,#spectrum-news-column-two)[data-lesson-dock]:not([data-nexus-focus-window])
      :is(iframe,.spectrum-video-viewport) {flex:none}
    #nexus-overview-framing #browser-tool-pane[data-lesson-dock]:not([data-nexus-focus-window]) > iframe,
    #nexus-overview-framing #spectrum-news-column-two[data-lesson-dock]:not([data-nexus-focus-window]) > .spectrum-video-viewport {
      height:clamp(200px,42dvh,420px);
    }
    html body #nexus-overview-framing#nexus-overview-framing #spectrum-news-column-two>.lesson-popout-titlebar,
    html body #spectrum-news-column-two:is([data-nexus-focus-window],[data-lesson-popout-expanded])>.lesson-popout-titlebar {
      flex-wrap:wrap!important;
    }
    html body #nexus-overview-framing#nexus-overview-framing {
      scrollbar-width:thin!important;
      scrollbar-color:var(--site-border,#91b7ad) transparent;
    }
    html body #nexus-overview-framing#nexus-overview-framing::-webkit-scrollbar {
      display:block!important;width:8px!important;
    }
    html body #nexus-overview-framing#nexus-overview-framing::-webkit-scrollbar-thumb {
      border-radius:8px;background:var(--site-border,#91b7ad);
    }
    html body #nexus-overview-framing > [data-lesson-dock]:not([data-nexus-focus-window],#face-clock-dialog) {
      --popout-paper:var(--lesson-popout-surface,color-mix(in srgb,var(--site-surface,#fff) 88%,var(--site-tint,#edf6f1)));
      background:var(--popout-paper)!important;
    }
    #nexus-overview-framing #face-clock-dialog[data-lesson-dock]:not([data-nexus-focus-window]) .face-clock-body {
      overscroll-behavior-y:auto;
    }
    html {
      --clock-surface:var(--site-surface,#fff);
      --clock-ink:var(--site-ink,#1a1a2e);
      --clock-accent:var(--site-accent,#248675);
      --clock-border:var(--site-border,#bad2c7);
    }
    html body #face-clock-dialog#face-clock-dialog {
      --popout-paper:#fff;
      --popout-ink:var(--clock-ink);
      border-color:var(--clock-border)!important;
    }
    html body #face-clock-dialog#face-clock-dialog > .face-clock-header.face-clock-header button,
    html body #face-clock-dialog#face-clock-dialog[open] > .floating-resize-grip {
      background:var(--clock-surface)!important;
      color:var(--clock-ink)!important;
      border-color:var(--clock-border)!important;
    }
    html body #face-clock-dialog .nexus-focus-toggle[aria-pressed="true"] {
      outline-color:var(--clock-accent);
    }
    #face-clock-dialog .face-clock-svg > circle:first-child {
      fill:#fff;
      stroke:var(--clock-accent);
    }
    #face-clock-dialog .face-clock-svg > line {stroke:var(--clock-ink)}
    #face-clock-dialog .face-clock-svg > text {fill:var(--clock-ink)}
    #face-clock-dialog .face-clock-svg > #face-second-hand {stroke:var(--clock-accent)}
    #face-clock-dialog .face-clock-svg > circle:last-child {fill:var(--clock-accent)}
    #face-clock-dialog .face-clock-flow {
      background:var(--clock-surface);
      border-color:var(--clock-border);
    }
    #face-clock-dialog :is(.face-clock-zone,#face-clock-flow-period,#face-clock-flow-remaining) {
      color:var(--clock-ink);
    }
    #face-clock-dialog .face-clock-flow-track {background:var(--site-tint,#edf6f1)}
    #face-clock-dialog #face-clock-flow-progress {background:var(--clock-accent)}
    html body #face-clock-dialog#face-clock-dialog > .face-clock-header.face-clock-header {
      --clock-button-size:44px;
      justify-content:flex-end!important;align-items:center!important;flex-wrap:wrap!important;
    }
    #face-clock-dialog #face-clock-title[hidden] {display:none!important}
    html body #face-clock-dialog#face-clock-dialog > .face-clock-header > .pane-ink-tools {
      flex:none;align-self:center!important;margin:0!important;padding:0!important;gap:4px!important;
    }
    html body #face-clock-dialog#face-clock-dialog > .face-clock-header > button,
    html body #face-clock-dialog#face-clock-dialog > .face-clock-header > .pane-ink-tools > button {
      box-sizing:border-box!important;display:inline-grid;place-items:center;flex:none!important;
      align-self:center!important;width:var(--clock-button-size)!important;height:var(--clock-button-size)!important;
      min-width:var(--clock-button-size)!important;min-height:var(--clock-button-size)!important;
      max-width:var(--clock-button-size)!important;max-height:var(--clock-button-size)!important;
      margin:0!important;padding:0!important;line-height:1!important;
    }
    #face-clock-dialog #close-face-clock {font-size:23px}
    html body #face-clock-dialog[data-lesson-dock]:not([data-nexus-focus-window]) .face-clock-svg {
      max-height:min(210px,30dvh);
    }
  `;

  const scalablePanel = '[data-nexus-focus-window]:not(.classroom-image-zoom,.image-only-equation-preview,[data-nexus-material-focus])';
  // Match the dock's equation selectors before applying Focus sizing.
  const equationPreview = ':is(#lesson-graph-review,.lesson-graph-review):is(#lesson-graph-review,.lesson-graph-review)' +
    '.image-only-equation-preview[data-nexus-focus-window][data-equation-card]';

  function contentZoomStyles(root) {
    return `
      html body :is(${root},${root} :has(.nexus-focus-titlebar):not(.nexus-focus-titlebar))
        > :not(.nexus-focus-titlebar,:has(.nexus-focus-titlebar),.nexus-focus-exit,.nexus-focus-stretch,.nexus-focus-resize,canvas,.pane-ink-tools,.spectrum-video-viewport) {
        zoom:var(--nexus-focus-content-zoom,1);
      }
    `;
  }

  const titlebars = ':scope>header,:scope>.web-tool-header,:scope>.calculator-header,' +
    ':scope>.student-tools-bar,:scope>.standard-handle,:scope>.objective-vocabulary-header,' +
    ':scope>.lesson-popout-titlebar,:scope>.vocabulary-dialog-header,:scope>.equation-card-heading,' +
    ':scope>.zoom-surface>.zoom-controls,:scope>.framing-dialog-card>.framing-dialog-top,' +
    ':scope>.chalk-tools,:scope>.face-clock-header,:scope>#notes-handle,:scope>form';
  const style = document.createElement('style');
  style.textContent = `
    html.nexus-popout-page-locked,html.nexus-popout-page-locked body {
      overflow:hidden!important;overscroll-behavior:none;
    }
    html body [data-nexus-focus-window] {
      overscroll-behavior:contain;border-radius:0!important;
    }
    ${toolStyles}
    ${contentZoomStyles(scalablePanel)}
    html body [data-nexus-focus-window] > button.nexus-focus-resize {
      position:fixed!important;right:auto!important;bottom:auto!important;transform:translate(-100%,-100%)!important;
      display:grid!important;place-items:center;box-sizing:border-box!important;
      width:22px!important;height:22px!important;min-width:0!important;min-height:0!important;
      margin:0!important;padding:2px!important;border:0!important;background:#fff!important;color:#173451!important;
      border-radius:0;z-index:2147483647!important;cursor:nwse-resize!important;touch-action:none;
    }
    .nexus-focus-resize svg {width:100%;height:100%;pointer-events:none}
    html body [data-nexus-focus-window] > .floating-resize-grip {display:none!important}
    html body [data-nexus-focus-window]::backdrop {
      background:var(--site-tint,#e1f5ef)!important;touch-action:none;
      inset:var(--focus-backdrop-top,0px) var(--focus-backdrop-right,0px) 0 var(--focus-backdrop-left,0px);
    }
    html body .nexus-focus-calculator-launcher {
      position:fixed!important;top:var(--focus-backdrop-top,0px);left:var(--focus-backdrop-left,0px);
      z-index:2147483647;width:44px;height:44px;display:grid;place-items:center;
      padding:4px;border:1px solid var(--site-border,#91b7c0);border-radius:6px;
      background:var(--site-surface,#fff);color:var(--site-ink,#173451);cursor:pointer;
    }
    .nexus-focus-calculator-launcher svg {width:24px;height:24px}
    html body [data-nexus-focus-window] .nexus-focus-titlebar {
      cursor:grab!important;touch-action:none;user-select:none;flex-wrap:wrap!important;
    }
    html body [data-nexus-focus-window][data-focus-dragging] .nexus-focus-titlebar {cursor:grabbing!important}
    html body [data-nexus-focus-window] .nexus-focus-sticky {
      position:sticky!important;top:0!important;bottom:auto!important;z-index:206;
      flex-shrink:0;align-self:stretch;margin-block-start:0;
    }
    html body [data-nexus-focus-window] .nexus-focus-image-label {display:none!important}
    html body .classroom-image-zoom[data-nexus-focus-window]>.zoom-surface {
      display:flex!important;flex-direction:column!important;align-items:stretch!important;
      justify-content:flex-start!important;min-height:0!important;
    }
    html body .classroom-image-zoom[data-nexus-focus-window] .zoom-surface>.zoom-controls {
      position:sticky!important;inset:0 auto auto!important;order:-1;
      flex:0 0 auto;width:100%!important;min-height:38px;box-sizing:border-box;
      justify-content:flex-end;align-items:flex-start;padding:0!important;
    }
    html body .classroom-image-zoom[data-nexus-focus-window] .zoom-surface>.zoom-content {
      flex:1 1 0;height:auto!important;min-height:0!important;max-height:none;
    }
    html body .classroom-image-zoom[data-nexus-focus-window][data-regents-preview] .zoom-surface>.zoom-content {
      overflow:auto!important;
    }
    html body ${equationPreview} {
      flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;
    }
    html body ${equationPreview}>.equation-card-heading {
      flex:0 0 auto;
    }
    html body ${equationPreview}>img:not([hidden]) {
      flex:1 1 0;height:auto!important;max-height:none!important;
    }
    html body [data-nexus-focus-window] .nexus-focus-titlebar>.pane-ink-tools {
      position:static!important;margin-inline-end:0;align-self:center;
    }
    html body [data-nexus-focus-window] .nexus-focus-titlebar>button.nexus-focus-stretch {
      display:inline-grid!important;place-items:center;align-self:flex-start;flex:none;
      width:36px;min-width:30px;height:36px;min-height:30px;padding:4px;
      border:1px solid var(--site-border,#91b7c0);border-radius:6px;
      background:var(--site-tint,#e1f5ef);color:var(--site-ink,#173451);cursor:pointer;
    }
    html body [data-nexus-focus-window] :is(.nexus-focus-stretch,.nexus-focus-exit) svg {
      display:block;width:20px;height:20px;pointer-events:none;
    }
    html body #nexus-print-center>.nexus-focus-titlebar {
      display:flex;align-items:center;gap:6px;padding:4px 0;
      background:var(--site-surface,#fff);
    }
    html body #nexus-print-center>.nexus-focus-titlebar>.nexus-focus-exit {margin-inline-start:auto}
    html body [data-nexus-focus-window] .nexus-focus-titlebar>button.nexus-focus-exit {
      order:0!important;flex:none;align-self:flex-start;
    }
    html body [data-nexus-focus-window] .nexus-focus-titlebar > button:is(.nexus-focus-exit,.nexus-focus-stretch),
    html body [data-nexus-focus-window] .nexus-focus-titlebar > .heading-controls-menu > summary {
      display:inline-grid!important;place-items:center!important;box-sizing:border-box!important;
      width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;
      max-width:44px!important;max-height:44px!important;padding:6px!important;margin-block:0!important;
      border:1px solid var(--site-border,#91b7c0)!important;border-radius:6px!important;
      font:20px/1 Arial,sans-serif!important;align-self:flex-start!important;
    }
    html body button.nexus-focus-toggle {display:none!important}
    html body :is(${focusPanels}):not(:is(${fullscreen})) button.nexus-focus-toggle {
      display:inline-grid!important;place-items:center;flex:none;width:38px;min-width:28px;height:38px;
      padding:4px;border:1px solid var(--site-border,#91b7c0);border-radius:6px;
      background:var(--site-surface,#fff);color:var(--site-ink,#173451);cursor:pointer;
    }
    html body button.nexus-focus-toggle[aria-pressed="true"] {
      background:var(--site-tint,#dceee9);outline:2px solid var(--site-accent,#258476);outline-offset:-2px;
    }
    html body #calculator-dialog .calculator-header>button.nexus-focus-toggle {
      width:40px!important;min-width:36px!important;height:40px!important;
    }
    html body #calculator-dialog[data-nexus-focus-window]>.calculator-header {justify-content:space-between!important}
    .nexus-focus-calculator-title {margin-right:auto;font:700 16px/1.25 Arial,sans-serif}
    .nexus-focus-toggle svg {display:block;width:21px;height:21px;pointer-events:none}
    html body #material-content-viewport[data-nexus-material-focus]>:not(#material-frame,.nexus-focus-resize) {
      display:none!important;
    }
    html body #materials-dialog #material-content-viewport[data-nexus-material-focus]>#material-frame {
      display:block!important;position:relative!important;inset:auto!important;flex:1 1 0;
      width:100%!important;height:100%!important;min-height:0!important;max-height:none!important;
      margin:0!important;transform:none!important;
    }
  `;
  document.head.append(style);

  const controls = new WeakMap();
  const madeInert = new Set();
  let focused;
  let active;
  let queued = false;

  function nativeModal(panel) {
    return panel.matches(':modal');
  }

  function visible(panel) {
    if (panel.hidden || (panel.tagName === 'DIALOG' && !panel.open)) return false;
    const rect = panel.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && getComputedStyle(panel).visibility === 'visible';
  }

  function canFocus(panel) {
    return panel.isConnected && panel.matches(focusPanels) && !panel.matches(fullscreen) && visible(panel);
  }

  function installControl(panel) {
    if (panel.hasAttribute('data-calculator-tool')) return;
    const header = panel.querySelector(titlebars);
    const existing = controls.get(panel);
    if (!header || (existing && header.contains(existing))) return;
    existing?.remove();
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'nexus-focus-toggle';
    button.title = 'Enter Focus mode';
    button.setAttribute('aria-label','Focus mode');
    button.setAttribute('aria-pressed','false');
    button.innerHTML = focusIcon;
    button.addEventListener('click', () => {
      if (!canFocus(panel)) return;
      if (focused?.panel === panel) {
        leaveFocus();
      } else {
        focused = {panel,button};
        sync();
      }
    });
    const windowControl = header.querySelector('[data-expand],[data-max],[data-screen],.lesson-popout-expand,#expand-calculator');
    if (windowControl) windowControl.before(button);
    else header.append(button);
    controls.set(panel,button);
  }

  function leaveFocus() {
    if (focused?.returnTo && active?.panel === focused.panel) {
      close(active);
      sync();
      return;
    }
    const panel = focused?.panel;
    const button = focused?.material?.trigger || focused?.button;
    focused = undefined;
    sync();
    if (button?.isConnected) button.focus({preventScroll:true});
    if (panel?.hasAttribute('data-lesson-dock')) window.revealNexusLessonPopout(panel);
  }

  window.focusNexusLessonAnimation = (panel,doc) => {
    if (active?.material?.doc !== doc || !panel.matches(animationPanels) || panel.hidden) return;
    const {preferredWidth,preferredHeight,manualTop,manualLeft,pane3Slot} = active;
    const view = doc.defaultView;
    focused.resume = {preferredWidth,preferredHeight,manualTop,manualLeft,docked:Boolean(pane3Slot),
      top:active.panel.getBoundingClientRect().top,scroll:[view.scrollX,view.scrollY]};
    focused = {panel,returnTo:focused};
    sync();
  };

  function apply(state, properties) {
    const {panel, geometry} = state;
    for (const [name, value] of Object.entries(properties)) {
      if (!geometry.has(name)) geometry.set(name, {
        value: panel.style.getPropertyValue(name),
        priority: panel.style.getPropertyPriority(name)
      });
      panel.style.setProperty(name, value, 'important');
      geometry.get(name).applied = panel.style.getPropertyValue(name);
    }
  }

  function objectiveBottom() {
    const cards = document.querySelectorAll('#learning-header .header-objective-copy,#objective-side-slot .header-objective-copy');
    for (const card of cards) {
      if (!visible(card)) continue;
      const bounds = card.getBoundingClientRect();
      if (bounds.bottom <= 0 || bounds.top >= innerHeight / 2) continue;
      const headlines = document.querySelector('html[data-headlines-placement="below"] main.shell > #announcement-bar');
      return headlines && visible(headlines) ? Math.max(bounds.bottom,headlines.getBoundingClientRect().bottom) : bounds.bottom;
    }
    return 0;
  }

  function visiblePhaseRail() {
    const rail = document.getElementById('lesson-progress-left');
    return rail && visible(rail) ? rail : null;
  }

  function regentsFocusTop() {
    const chrome = document.querySelectorAll(
      '#learning-header .header-objective-copy,#objective-side-slot .header-objective-copy,' +
      '#announcement-bar,#objective-phase-progress'
    );
    const bottom = Math.max(0,...[...chrome].filter(visible).map(node=>node.getBoundingClientRect().bottom));
    return Math.min(bottom,Math.max(0,innerHeight - 48));
  }

  function lessonBounds(panel) {
    function verticalRail(id) {
      const rail = document.getElementById(id);
      if (!rail || getComputedStyle(rail).visibility !== 'visible') return;
      const rect = rail.getBoundingClientRect();
      if (rect.width && rect.height > rect.width) return rect;
    }
    const left = verticalRail('lesson-progress-left') || verticalRail('compact-navigation-rail');
    const right = verticalRail('presentation-toolbar');
    const bounds = {
      left:left && left.right < innerWidth / 2 ? Math.max(0,left.right) : 0,
      right:right && right.left > (left?.right ?? 0) ? Math.min(innerWidth,right.left) : innerWidth
    };
    const pane = document.getElementById('materials-dialog');
    if (pane && visible(pane)) {
      const {left:paneLeft,right:paneRight} = pane.getBoundingClientRect();
      bounds.left = Math.max(bounds.left,paneLeft);
      bounds.right = Math.min(bounds.right,paneRight);
    }
    for (const calculator of document.querySelectorAll('[data-calculator-tool][open]:not([hidden])')) {
      if (calculator === panel || !visible(calculator)) continue;
      const {left:calculatorLeft,right:calculatorRight} = calculator.getBoundingClientRect();
      if (calculatorLeft > bounds.left && calculatorLeft < bounds.right) bounds.right = calculatorLeft;
      else if (calculatorRight > bounds.left && calculatorRight < bounds.right) bounds.left = calculatorRight;
    }
    return bounds;
  }

  function setPane3Dock(state,docked) {
    if (docked === Boolean(state.pane3Slot)) return;
    if (docked) {
      const panes = document.getElementById('lesson-panes');
      const slot = document.createElement('div');
      slot.className = 'nexus-focus-pane3-slot';
      slot.setAttribute('aria-hidden','true');
      panes.append(slot);
      state.pane3Slot = slot;
    } else {
      state.pane3Slot.remove();
      state.pane3Slot = null;
    }
    document.body.toggleAttribute('data-focus-pane3-docked',docked);
    state.panel.toggleAttribute('data-focus-pane3',docked);
    if (!state.native) {
      if (docked) state.panel.removeAttribute('aria-modal');
      else state.panel.setAttribute('aria-modal','true');
    }
    lockBackground(state);
  }

  function floatingFocusGeometry(state,bounds) {
    const halfWidth = Math.max(1,(bounds.right-bounds.left)/2);
    const reserveLauncherSpace = state.calculatorLauncher && (!state.regentsFocus || innerWidth >= 440);
    const gutter = Math.min(reserveLauncherSpace ? 48 : 8,halfWidth/2);
    const left = bounds.left + gutter;
    const right = bounds.right - gutter;
    const maxWidth = Math.max(1,right-left);
    const minWidth = state.regentsFocus ? Math.min(340,maxWidth) : Math.min(300,halfWidth);
    const width = Math.min(maxWidth,Math.max(minWidth,state.preferredWidth ?? halfWidth));
    return {left,right,maxWidth,minWidth,width};
  }

  function position(state, top) {
    const slot = state.pane3Slot?.getBoundingClientRect();
    const bounds = slot || (state.regentsFocus
      ? {left:visiblePhaseRail()?.getBoundingClientRect().right ?? 0,right:innerWidth}
      : lessonBounds(state.panel));
    const {left,right,maxWidth,minWidth,width} = slot
      ? {left:slot.left,right:slot.right,maxWidth:slot.width,minWidth:0,width:slot.width}
      : floatingFocusGeometry(state,bounds);
    const center = (left + right - width) / 2;
    const x = slot ? left : Math.max(left,Math.min(state.manualLeft ?? center,right - width));
    const anchorTop = state.regentsFocus ? regentsFocusTop() : objectiveBottom();
    const y = slot ? 0 : state.regentsFocus ? anchorTop :
      Math.max(0,Math.min(top ?? anchorTop,innerHeight - Math.min(180,innerHeight)));
    const availableHeight = innerHeight - y;
    const height = slot ? availableHeight : Math.min(state.preferredHeight ?? availableHeight,availableHeight);
    const backdrop = {
      '--focus-backdrop-top':Math.max(0,anchorTop)+'px',
      '--focus-backdrop-left':bounds.left+'px',
      '--focus-backdrop-right':(innerWidth - bounds.right)+'px'
    };
    for (const [name,value] of Object.entries(backdrop)) document.documentElement.style.setProperty(name,value);
    apply(state,{position:'fixed',left:x+'px',top:y+'px',right:'auto',bottom:'auto',margin:'0',transform:'none',
      width:width+'px',height:height+'px',
      'min-width':minWidth+'px','max-width':maxWidth+'px','max-height':availableHeight+'px',
      ...(state.regentsFocus ? {'min-height':Math.min(180,availableHeight)+'px'} : {}),
      ...backdrop});
    state.resizeHandle.style.left = (x + width) + 'px';
    state.resizeHandle.style.top = (y + height) + 'px';
    const stretched = state.regentsFocus ? height === availableHeight : y === 0;
    state.stretch.setAttribute('aria-pressed',String(stretched));
    state.stretch.title = state.regentsFocus ? 'Fit Focus window below objective' :
      stretched ? 'Align below objective' : 'Stretch to top of screen';
    state.stretch.setAttribute('aria-label',state.stretch.title);
  }

  function installResizeHandle(state) {
    const {panel} = state;
    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'nexus-focus-resize';
    handle.title = 'Resize Focus window';
    handle.setAttribute('aria-label','Resize Focus window');
    handle.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path d="m5 13 8-8m-4 8 4-4m0 4h.01"/></svg>';
    let drag;
    function resize(width,height) {
      state.preferredWidth = width;
      state.preferredHeight = Math.max(Math.min(180,innerHeight),height);
      position(state,state.manualTop ? panel.getBoundingClientRect().top : undefined);
    }
    handle.addEventListener('pointerdown',event => {
      if (!event.isPrimary || event.button !== 0) return;
      const {width,height} = panel.getBoundingClientRect();
      drag = {id:event.pointerId,x:event.clientX,y:event.clientY,width,height};
      handle.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    handle.addEventListener('pointermove',event => {
      if (drag?.id !== event.pointerId) return;
      resize(drag.width + 2*(event.clientX - drag.x),drag.height + event.clientY - drag.y);
    });
    handle.addEventListener('lostpointercapture',() => {drag = undefined;});
    handle.addEventListener('keydown',event => {
      const changes = {ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]};
      const change = changes[event.key];
      if (!change) return;
      event.preventDefault();
      const {width,height} = panel.getBoundingClientRect();
      resize(width + change[0],height + change[1]);
    });
    panel.append(handle);
    state.resizeHandle = handle;
  }

  function observeWindowSize(state) {
    const {panel,bar,material} = state;
    const observer = new ResizeObserver(() => {
      const {width,height} = panel.getBoundingClientRect();
      const contentHeight = Math.max(0,height - (bar === panel ? 0 : bar.getBoundingClientRect().height));
      // The geometric mean gives width and height equal influence on the zoom.
      const zoom = Math.max(1,Math.sqrt((width / 480) * (contentHeight / 320)));
      const value = zoom.toFixed(3);
      if (material) material.card.style.setProperty('--nexus-focus-content-zoom',value);
      else apply(state,{'--nexus-focus-content-zoom':value});
    });
    observer.observe(panel,{box:'border-box'});
    if (bar !== panel) observer.observe(bar,{box:'border-box'});
    const paneObserver = new ResizeObserver(() => {if (active === state) recenter();});
    for (const id of ['materials-dialog','learning-header','announcement-bar','calculator-dialog','desmos-dialog',
      'lesson-progress-left','objective-phase-progress']) {
      const element = document.getElementById(id);
      if (element && element !== panel) paneObserver.observe(element);
    }
    state.stopSizing = () => {
      observer.disconnect();
      paneObserver.disconnect();
      material?.card.style.removeProperty('--nexus-focus-content-zoom');
    };
  }

  function installWindowControls(state) {
    const {bar,panel} = state;
    const doc = bar.ownerDocument;
    const firstControl = bar.querySelector(':scope>button,:scope>details.heading-controls-menu');
    const closeControls = [...bar.querySelectorAll('button')].filter(button =>
      !button.closest('.heading-controls-menu') &&
      (button.matches('[data-close],.lesson-popout-close,button[aria-label^="Close "]') ||
       /^(?:×|✕)$/.test(button.textContent.trim())));
    if (state.native && state.closer && !closeControls.includes(state.closer)) closeControls.push(state.closer);
    state.restoreCloseControls = closeControls.map(button => {
      const display = button.style.getPropertyValue('display');
      const priority = button.style.getPropertyPriority('display');
      button.style.setProperty('display','none','important');
      return () => button.style.setProperty('display',display,priority);
    });
    if (state.material || !state.button) {
      const exit = doc.createElement('button');
      exit.type = 'button';
      exit.className = 'nexus-focus-exit';
      const label = state.native ? 'Close dialog' : 'Exit Focus mode';
      exit.title = label;
      exit.setAttribute('aria-label',label);
      exit.innerHTML = focusIcon;
      exit.addEventListener('click',() => state.native ? close(state) : leaveFocus());
      bar.insertBefore(exit,firstControl);
      state.temporaryExit = exit;
    }

    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'nexus-focus-stretch';
    button.setAttribute('aria-label','Stretch to top of screen');
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16M12 20V8m-5 5 5-5 5 5"/></svg>';
    bar.insertBefore(button,firstControl);
    state.stretch = button;
    button.addEventListener('click',() => {
      state.preferredHeight = undefined;
      if (state.regentsFocus) {
        position(state);
        return;
      }
      const bounds = panel.getBoundingClientRect();
      state.manualTop = bounds.top > 0;
      position(state,state.manualTop ? 0 : undefined);
    });
  }

  function close(state) {
    const {panel, closer} = state;
    if (closer?.isConnected) closer.click();
    else if (panel.tagName === 'DIALOG') panel.close();
    else if (panel.matches(':popover-open') && !state.addedPopover) panel.hidePopover();
    else panel.hidden = true;
  }

  function titlebar(state) {
    const {panel} = state;
    const header = panel.querySelector(titlebars);
    state.closer = [...panel.querySelectorAll('button,[data-close]')].find(button =>
      button.matches('[data-close]') || /^close\b/i.test(button.getAttribute('aria-label') || button.title) ||
      /^(close|×|✕)$/i.test(button.textContent.trim()));
    if (header && !state.native) {
      if (panel.id === 'calculator-dialog') {
        const title = document.createElement('span');
        title.className = 'nexus-focus-calculator-title';
        title.textContent = panel.querySelector('#calculator-title')?.textContent.trim() || 'Calculator';
        header.prepend(title);
        state.temporaryTitle = title;
      }
      return header;
    }
    return state.material?.bar || panel.querySelector(':scope>h2') || panel;
  }

  function lockBackground(state) {
    if (state.pane3Slot && !state.native) {
      unlockBackground();
      return;
    }
    document.documentElement.classList.add('nexus-popout-page-locked');
    if (state.native) return;
    const panels = [state.panel];
    if (state.regentsFocus) {
      const rail = visiblePhaseRail();
      const phaseProgress = document.getElementById('objective-phase-progress');
      if (rail) panels.push(rail);
      if (phaseProgress) panels.push(phaseProgress);
    }
    if (state.panel.id !== 'calculator-dialog') {
      for (const tool of document.querySelectorAll(calculatorControls)) {
        if (!state.panel.contains(tool)) panels.push(tool);
      }
    }
    const branches = new Map();
    for (const panel of panels) {
      for (let node = panel; node && node !== document.body; node = node.parentElement) {
        const parent = node.parentElement;
        if (!branches.has(parent)) branches.set(parent,new Set());
        branches.get(parent).add(node);
      }
    }
    for (const [parent,allowed] of branches) {
      for (const sibling of parent.children) {
        if (allowed.has(sibling)) {
          if (madeInert.delete(sibling)) sibling.inert = false;
        } else if (!sibling.inert && !sibling.matches('script,style,link,template')) {
          sibling.inert = true;
          madeInert.add(sibling);
        }
      }
    }
  }

  function unlockBackground() {
    for (const node of madeInert) node.inert = false;
    madeInert.clear();
    document.documentElement.classList.remove('nexus-popout-page-locked');
  }

  function keepCalculatorLauncher(state) {
    if (state.native || state.panel.id === 'calculator-dialog') return;
    const launcher = document.querySelector('#nexus-unified-icons > button[data-focus-calculator]');
    if (!launcher) return;
    const marker = document.createComment('calculator launcher position');
    launcher.before(marker);
    launcher.classList.add('nexus-focus-calculator-launcher');
    document.body.append(launcher);
    state.calculatorLauncher = () => {
      launcher.classList.remove('nexus-focus-calculator-launcher');
      marker.replaceWith(launcher);
    };
  }

  function liftFramingCard(state) {
    const {panel} = state;
    if (!panel.matches('#nexus-overview-framing > section[id^="nexus-framing-"]') ||
        panel.matches(':popover-open')) return;
    // Without a top-layer popover, the scrolling column can clip the Focus window.
    const parent = panel.parentNode;
    const next = panel.nextSibling;
    const host = panel.closest('dialog:modal') ||
      (document.fullscreenElement?.contains(panel) && document.fullscreenElement) || document.body;
    const style = getComputedStyle(panel);
    const appearance = {
      color:style.color, 'font-size':style.fontSize, 'line-height':style.lineHeight,
      padding:style.padding, border:style.border
    };
    host.append(panel);
    apply(state,appearance);
    state.restoreFramingCard = () => parent.insertBefore(panel,next?.parentNode === parent ? next : null);
  }

  function activate(panel) {
    const request = focused?.panel === panel ? focused : undefined;
    const material = request?.material;
    const resume = request?.resume;
    if (resume) delete request.resume;
    const state = {panel,native:nativeModal(panel),button:controls.get(panel),geometry:new Map(),drag:null,material,
      regentsFocus:panel.id === 'nysed-regents-resources'};
    active = state;
    const {display,overflow} = getComputedStyle(panel);
    if (resume) {
      state.preferredWidth = resume.preferredWidth;
      state.preferredHeight = resume.preferredHeight;
      state.manualTop = resume.manualTop;
      state.manualLeft = resume.manualLeft;
    }
    state.role = panel.getAttribute('role');
    state.modal = panel.getAttribute('aria-modal');
    state.tabindex = panel.getAttribute('tabindex');
    state.label = panel.getAttribute('aria-label');
    panel.setAttribute('data-nexus-focus-window','');
    if (!state.native) {
      // A manual popover enters the browser's top layer without reparenting its controls.
      if (!panel.matches(':popover-open') && typeof panel.showPopover === 'function') {
        state.originalPopover = panel.getAttribute('popover');
        panel.setAttribute('popover','manual');
        try { panel.showPopover(); state.addedPopover = true; }
        catch { restoreAttribute(panel,'popover',state.originalPopover); }
      }
      liftFramingCard(state);
      if (panel.tagName !== 'DIALOG') panel.setAttribute('role','dialog');
      if (!state.regentsFocus) panel.setAttribute('aria-modal','true');
      apply(state,{
        display:display === 'inline' ? 'block' : display,
        overflow:['flex','grid'].includes(display) && panel.querySelector('iframe') ? overflow : 'auto',
        'z-index':'2147483647'
      });
      if (material) focusMaterialPassage(state,resume?.scroll);
      state.button?.setAttribute('aria-pressed','true');
      if (state.button) state.button.title = 'Exit Focus mode';
    }
    state.bar = titlebar(state);
    state.bar.classList.add('nexus-focus-titlebar','nexus-focus-sticky');
    if (panel.classList.contains('classroom-image-zoom')) {
      state.placeholderTitle = [...state.bar.querySelectorAll(':scope>:is(strong,h2,h3)')]
        .find(heading => /^Enlarged image \d+$/i.test(heading.textContent.trim()));
      state.placeholderTitle?.classList.add('nexus-focus-image-label');
    }
    installWindowControls(state);
    state.controlRestores = [];
    const uniformControls = state.regentsFocus || panel.matches('#calculator-dialog:is(.ti84-only,.desmos-only)') ? [] :
      state.bar.querySelectorAll('.nexus-focus-exit,.nexus-focus-stretch,.heading-controls-menu > summary');
    for (const control of uniformControls) {
      for (const [property,value] of Object.entries({width:'44px',height:'44px','min-width':'44px','min-height':'44px','max-width':'44px','max-height':'44px','box-sizing':'border-box',padding:'6px'})) {
        const before = control.style.getPropertyValue(property);
        const priority = control.style.getPropertyPriority(property);
        state.controlRestores.push(() => before ? control.style.setProperty(property,before,priority) : control.style.removeProperty(property));
        control.style.setProperty(property,value,'important');
      }
    }
    installResizeHandle(state);
    keepCalculatorLauncher(state);
    apply(state,{'box-sizing':'border-box',resize:'none',background:'var(--popout-paper)',
      '--popout-paper':'var(--lesson-popout-surface,#fff)','min-height':'min(180px,100vh)'});
    if (resume?.docked) setPane3Dock(state,true);
    position(state,resume?.manualTop ? resume.top : undefined);
    observeWindowSize(state);
    if (panel.matches(printSelector) && !state.label) panel.setAttribute('aria-label','Print Lesson Plan');
    lockBackground(state);
    if (resume && material.trigger?.isConnected) material.trigger.focus({preventScroll:true});
    if (!state.native && !panel.contains(document.activeElement)) {
      if (!panel.hasAttribute('tabindex')) panel.setAttribute('tabindex','-1');
      panel.focus({preventScroll:true});
    }
  }

  function restoreAttribute(panel, attribute, saved) {
    if (saved === null) panel.removeAttribute(attribute);
    else panel.setAttribute(attribute,saved);
  }

  function deactivate() {
    if (!active) return;
    const state = active;
    const {panel,bar} = state;
    active = null;
    setPane3Dock(state,false);
    state.stopSizing();
    state.calculatorLauncher?.();
    state.controlRestores?.forEach(restore => restore());
    bar.classList.remove('nexus-focus-titlebar','nexus-focus-sticky');
    state.placeholderTitle?.classList.remove('nexus-focus-image-label');
    state.stretch?.remove();
    state.resizeHandle.remove();
    state.temporaryExit?.remove();
    state.restoreCloseControls.forEach(restore=>restore());
    state.temporaryTitle?.remove();
    state.restoreMaterial?.();
    state.button?.setAttribute('aria-pressed','false');
    if (state.button) state.button.title = 'Enter Focus mode';
    panel.removeAttribute('data-nexus-focus-window');
    panel.removeAttribute('data-focus-dragging');
    for (const [name,{value,priority,applied}] of state.geometry) {
      if (panel.style.getPropertyValue(name) === applied) panel.style.setProperty(name,value,priority);
    }
    if (state.addedPopover) {
      if (panel.matches(':popover-open')) panel.hidePopover();
      restoreAttribute(panel,'popover',state.originalPopover);
    }
    state.restoreFramingCard?.();
    restoreAttribute(panel,'aria-modal',state.modal);
    restoreAttribute(panel,'aria-label',state.label);
    restoreAttribute(panel,'role',state.role);
    restoreAttribute(panel,'tabindex',state.tabindex);
    unlockBackground();
    for (const edge of ['top','left','right']) document.documentElement.style.removeProperty('--focus-backdrop-'+edge);
  }

  function sync() {
    queued = false;
    for (const panel of document.querySelectorAll(focusPanels)) installControl(panel);
    if (focused?.returnTo && (!focused.panel.isConnected || focused.panel.hidden)) focused = focused.returnTo;
    if (focused && !focused.returnTo &&
        !(focused.material ? materialIsCurrent(focused.material) : canFocus(focused.panel))) focused = undefined;
    const native = [...document.querySelectorAll('dialog:modal')].at(-1);
    const requested = focused?.panel;
    const target = native?.matches(printSelector) ? native
      : !native || (requested && native.contains(requested)) ? requested : null;
    if (active?.panel === target) {
      if (active) lockBackground(active);
      return;
    }
    deactivate();
    if (target) activate(target);
  }

  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(sync);
  }

  function dragPoint(state,event) {
    if (!state.material) return {x:event.clientX,y:event.clientY};
    const {frame} = state.material;
    const rect = frame.getBoundingClientRect();
    return {x:rect.left + event.clientX,y:rect.top + event.clientY};
  }

  function startDrag(event) {
    if (!active || active.regentsFocus || active.drag || !event.isPrimary || event.button !== 0 || !active.bar.contains(event.target) ||
        event.target.closest('button,a,input,select,textarea,summary,[contenteditable]')) return;
    const {panel,bar} = active;
    const bounds = panel.getBoundingClientRect();
    const {x,y} = dragPoint(active,event);
    active.drag = {id:event.pointerId,x,y,dx:x-bounds.left,dy:y-bounds.top,wasDocked:Boolean(active.pane3Slot)};
    bar.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function moveDrag(event) {
    const state = active;
    const drag = state?.drag;
    if (drag?.id !== event.pointerId) return;
    const {x,y} = dragPoint(state,event);
    if (!drag.moved) {
      if (Math.hypot(x-drag.x,y-drag.y) < 4) return;
      drag.moved = true;
      if (drag.wasDocked) {
        const {width} = state.panel.getBoundingClientRect();
        setPane3Dock(state,false);
        const {width:restoredWidth} = floatingFocusGeometry(state,lessonBounds(state.panel));
        drag.dx *= restoredWidth / Math.max(1,width);
      }
      state.panel.setAttribute('data-focus-dragging','');
    }
    state.manualLeft = x-drag.dx;
    state.manualTop = true;
    position(state,y-drag.dy);
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function endDrag(event) {
    const state = active;
    if (state?.drag?.id !== event.pointerId) return;
    if (state.drag.moved) {
      const paneRight = document.getElementById('lesson-panes').getBoundingClientRect().right;
      const docked = event.type === 'pointerup' ? dragPoint(state,event).x >= paneRight - 28 : state.drag.wasDocked;
      if (docked || state.drag.wasDocked) {
        state.manualLeft = undefined;
        state.manualTop = false;
        setPane3Dock(state,docked);
        position(state);
      }
    }
    state.drag = null;
    state.panel.removeAttribute('data-focus-dragging');
  }

  const dragEvents = {pointerdown:startDrag,pointermove:moveDrag,pointerup:endDrag,
    pointercancel:endDrag,lostpointercapture:endDrag};
  for (const [type,listener] of Object.entries(dragEvents)) document.addEventListener(type,listener,true);
  const columnFocus = document.createElement('button');
  columnFocus.type = 'button';
  columnFocus.id = 'focus-column-two';
  columnFocus.innerHTML = focusIcon;
  columnFocus.setAttribute('aria-controls','materials-dialog');
  function setColumnFocus(enabled) {
    document.body.toggleAttribute('data-column-two-focus',enabled);
    const label = enabled ? 'Exit Column 2 Focus mode' : 'Focus all of Column 2';
    columnFocus.title = label;
    columnFocus.setAttribute('aria-label',label);
    columnFocus.setAttribute('aria-pressed',String(enabled));
  }
  setColumnFocus(false);
  columnFocus.addEventListener('click',() => setColumnFocus(!document.body.hasAttribute('data-column-two-focus')));
  document.getElementById('presentation-toolbar')?.prepend(columnFocus);

  function onEscape(event) {
    if (event.key !== 'Escape' || event.defaultPrevented || active?.native ||
        (!active && document.querySelector('dialog:modal')) ||
        active?.panel.querySelector(':popover-open') || document.querySelector('#nexus-unified-menu:popover-open') ||
        event.target.ownerDocument?.querySelector('.heading-controls-panel:popover-open')) return;
    if (!active && !document.body.hasAttribute('data-column-two-focus')) return;
    event.preventDefault();
    event.stopPropagation();
    if (active) leaveFocus();
    else {
      setColumnFocus(false);
      columnFocus.focus({preventScroll:true});
    }
  }
  document.addEventListener('keydown',onEscape);
  function recenter() {
    if (!active?.geometry.has('left')) return;
    const bounds = active.panel.getBoundingClientRect();
    position(active,active.manualTop ? bounds.top : undefined);
  }
  window.addEventListener('resize',recenter);
  document.addEventListener('toggle',schedule,true);
  document.addEventListener('fullscreenchange',schedule);
  const materialSections = {summary:'Lesson Overview',activity:'Activity',practice:'Application',cooldown:'Learning Check'};
  const questionCards = '.problem-question-card,.section-question-card';
  const lessonCards = '.im-c-card--lesson,.native-cooldown,.im-c-card--problem';
  const materialControlCards = new WeakMap();

  function materialIsCurrent({frame,card,doc,section}) {
    return frame.dataset.lessonSection === section && frame.contentDocument === doc && card.isConnected;
  }

  function updateMaterialButtons({card,button,title},pressed) {
    const buttons = new Set([button,...card.querySelectorAll('[data-material-focus-toggle]')]);
    for (const control of buttons) {
      if (materialControlCards.get(control) !== card) continue;
      control.setAttribute('aria-pressed',String(pressed));
      control.title = pressed ? 'Exit Focus mode' : 'Open ' + title + ' in Focus mode';
    }
  }

  function focusMaterialPassage(state,resumeScroll) {
    const {material,panel} = state;
    const {card,doc,title} = material;
    const view = doc.defaultView;
    const scroll = [view.scrollX,view.scrollY];
    const branch = [];
    for (let node = card; node && node !== doc.documentElement; node = node.parentElement) {
      node.setAttribute('data-nexus-focus-branch','');
      branch.push(node);
    }
    card.setAttribute('data-nexus-focus-card','');
    const style = doc.createElement('style');
    style.textContent = `
      [data-nexus-focus-branch]:not([data-nexus-focus-card]) > :not([data-nexus-focus-branch],svg,style,script) {
        display:none!important;
      }
      html body main.lesson [data-nexus-focus-branch][data-nexus-focus-branch]:not([data-nexus-focus-card]) {
        display:block!important;width:100%!important;max-width:none!important;
        margin-inline:auto!important;box-sizing:border-box;
      }
      html body main.lesson [data-nexus-focus-branch][data-nexus-focus-card][data-nexus-focus-card] {
        width:100%!important;max-width:none!important;box-sizing:border-box;
      }
    `;
    style.textContent += `
      ${contentZoomStyles('[data-nexus-focus-card]')}
      html body[data-nexus-focus-branch],
      html body [data-nexus-focus-branch][data-nexus-focus-branch] {
        background:#fff!important;border-radius:0!important;
      }
      html body [data-nexus-focus-card] .nexus-focus-titlebar {
        position:sticky!important;top:0!important;z-index:206;
        cursor:grab!important;touch-action:none;user-select:none;
        background:#fff;flex-wrap:wrap!important;border-radius:0!important;
        align-items:center!important;justify-content:flex-end!important;
      }
      html body [data-nexus-focus-card] .nexus-focus-titlebar>button {
        display:inline-grid!important;place-items:center;flex:none;
        box-sizing:border-box!important;width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;padding:6px!important;border:1px solid var(--site-border,#91b7c0);
        border-radius:6px;background:var(--site-surface,#fff);color:var(--site-ink,#173451);
        font:20px Arial,sans-serif;cursor:pointer;
      }
      html body [data-nexus-focus-card] .nexus-focus-titlebar>.nexus-focus-exit {margin-inline-start:auto!important}
      html body [data-nexus-focus-card] .nexus-focus-titlebar>.heading-controls-menu {margin-inline:0!important}
      html body [data-nexus-focus-card] .nexus-focus-titlebar>.heading-controls-menu>summary {
        box-sizing:border-box!important;width:44px!important;height:44px!important;
        min-width:44px!important;min-height:44px!important;padding:6px!important;
        display:inline-grid!important;place-items:center!important;font:20px/1 Arial!important;
      }
      html body [data-nexus-focus-card] .nexus-focus-stretch svg {width:20px;height:20px;pointer-events:none}
    `;
    doc.head.append(style);
    doc.addEventListener('keydown',onEscape);
    for (const [type,listener] of Object.entries(dragEvents)) doc.addEventListener(type,listener,true);
    panel.setAttribute('data-nexus-material-focus','');
    panel.setAttribute('aria-label',title);
    updateMaterialButtons(material,true);
    apply(state,{display:'flex','flex-direction':'column',padding:'0',overflow:'hidden',
      border:'1px solid var(--site-border,#8bbdb5)'});
    requestAnimationFrame(() => {if (active === state) view.scrollTo(...(resumeScroll ?? [0,0]));});
    state.restoreMaterial = () => {
      doc.removeEventListener('keydown',onEscape);
      for (const [type,listener] of Object.entries(dragEvents)) doc.removeEventListener(type,listener,true);
      style.remove();
      for (const node of branch) node.removeAttribute('data-nexus-focus-branch');
      card.removeAttribute('data-nexus-focus-card');
      panel.removeAttribute('data-nexus-material-focus');
      updateMaterialButtons(material,false);
      if (materialIsCurrent(material)) view.scrollTo(...scroll);
    };
  }

  function materialTitle(card,section) {
    if (section === 'summary') return materialSections.summary;
    const heading = card.querySelector('.compact-material-title,.im-c-problem__heading,h2,h3,h4')?.cloneNode(true);
    heading?.querySelectorAll('details,button,[aria-hidden="true"]').forEach(control => control.remove());
    return heading?.textContent.trim().replace(/\s+/g,' ') || materialSections[section];
  }

  function connectMaterialFocusControls() {
    const frame = document.getElementById('material-frame');
    const panel = document.getElementById('material-content-viewport');
    if (!frame || !panel) return;
    let observedDoc;
    const contentObserver = new MutationObserver(mount);

    function install(actions,card,section,doc) {
      const existing = actions.querySelector('[data-material-focus-toggle]');
      if (existing) {
        materialControlCards.set(existing,card);
        return;
      }
      const trigger = actions.parentElement.querySelector('summary');
      const button = doc.createElement('button');
      button.type = 'button';
      button.setAttribute('data-material-focus-toggle','');
      button.setAttribute('aria-label','Focus mode');
      button.setAttribute('aria-pressed','false');
      button.title = 'Open ' + materialTitle(card,section) + ' in Focus mode';
      button.innerHTML = focusIcon;
      button.firstElementChild.setAttribute('width','21');
      button.firstElementChild.setAttribute('height','21');
      materialControlCards.set(button,card);
      button.addEventListener('click', () => {
        const currentCard = materialControlCards.get(button);
        const materialMenu = currentCard.querySelector('.heading-controls-menu');
        const bar = materialMenu?.parentElement || currentCard.querySelector('.compact-material-title,h2,h3,h4') || currentCard;
        const material = {frame,card:currentCard,doc,section,trigger,button,bar,title:materialTitle(currentCard,section)};
        if (!materialIsCurrent(material)) return;
        if (actions.matches(':popover-open')) actions.hidePopover();
        actions.parentElement.open = false;
        if (focused?.material?.card === currentCard) leaveFocus();
        else {
          focused = {panel,material};
          sync();
        }
      });
      actions.append(button);
    }

    function mount() {
      const doc = frame.contentDocument;
      const section = frame.dataset.lessonSection;
      if (doc !== observedDoc) {
        contentObserver.disconnect();
        observedDoc = doc;
        if (doc?.body) contentObserver.observe(doc.body,{childList:true,subtree:true});
      }
      if (focused?.material && !materialIsCurrent(focused.material)) schedule();
      if (!materialSections[section] || !doc?.body) return;

      if (section === 'summary') {
        const overview = doc.getElementById('student-lesson-summary');
        const card = overview?.querySelector('.section-question-card') || overview;
        const actions = card?.querySelector('.heading-controls-panel');
        if (actions) install(actions,card,section,doc);
        return;
      }

      for (const actions of doc.querySelectorAll('.heading-controls-panel')) {
        if (actions.closest('details.teacher-answers')) continue;
        const owner = actions.closest(questionCards + ',' + lessonCards);
        if (!owner) continue;
        const card = owner.matches(questionCards) ? owner : owner.querySelector(questionCards) || owner;
        install(actions,card,section,doc);
      }
    }

    frame.addEventListener('load',mount);
    new MutationObserver(mount).observe(frame,{attributes:true,attributeFilter:['data-lesson-section']});
    mount();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',connectMaterialFocusControls,{once:true});
  else connectMaterialFocusControls();

  const trackedPanels = focusPanels + ',' + printSelector + ',dialog,[data-nexus-focus-window]';
  new MutationObserver(records => {
    if (records.some(({target,addedNodes,removedNodes,type}) => type === 'attributes'
      ? target.matches(trackedPanels) || target === focused?.panel
      : [...addedNodes,...removedNodes].some(node => node.nodeType === 1 &&
        (node.matches(trackedPanels) || node.querySelector(trackedPanels) ||
          (target.closest?.(focusPanels) && node.matches('header,form,[class*="header"],[class*="titlebar"]')))))) schedule();
  }).observe(document.body,{subtree:true,childList:true,attributes:true,
    attributeFilter:['hidden','open','data-focus-calculator','data-popout-placement','data-lesson-dock','data-pane3-calculator',
      'data-regents-screen','data-equation-maximized','data-image-expanded','data-visual-expanded','data-lesson-popout-expanded']});
  schedule();
})();
