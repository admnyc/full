
(() => {
  const lessonPopouts = new Set([
    'student-tools-pane', 'framing-dialog', 'lesson-title-popout', 'classroom-forecast', 'objective-vocabulary-panel', 'vocabulary-dialog',
    'lesson-standard-popout', 'instructional-routines-popout',
    'passage-animation-panel', 'box-construction-animation', 'enlarged-selection-panel',
    'lesson-reference-pane', 'lesson-long-division', 'lesson-written-solution',
    'nysed-regents-resources', 'nysed-reference-popout',
    'face-clock-dialog', 'spectrum-news-column-two', 'browser-tool-pane', 'mathematician-feature', 'desmos-geometry-panel', 'desmos-graphing-panel'
  ]);
  const expanded = '[data-equation-maximized],[data-image-expanded],[data-regents-expanded],[data-visual-expanded],[data-lesson-popout-expanded]';
  const geometry = ['position', 'inset', 'left', 'right', 'top', 'bottom', 'width',
    'height', 'max-width', 'max-height', 'min-width', 'min-height', 'margin', 'transform'];
  const titlebars = new WeakMap();
  let order = 0;
  let pendingReveal;
  let observedColumn;
  let scrollRunway;
  let blankScrollHeight = 0;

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
    let header = panel.querySelector(':scope>.student-tools-bar,:scope>header,:scope>.standard-handle,:scope>.web-tool-header,:scope>.face-clock-header,:scope>.objective-vocabulary-header,:scope>.vocabulary-dialog-header,:scope>.zoom-surface>.zoom-controls,:scope>.framing-dialog-card>.framing-dialog-top,:scope>form');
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
    header.style.setProperty('flex-wrap','nowrap','important');
    header.style.setProperty('overflow-x','auto','important');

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
    if (panel.id === 'lesson-standard-popout' && panel.hasAttribute('data-edia-standards')) return true;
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
    const baseHeight = Math.max(column.clientHeight, cards.length > 1 ? column.clientHeight - last.getBoundingClientRect().height : 0);
    const height = Math.ceil(Math.max(baseHeight, blankScrollHeight));
    scrollRunway.hidden = height === 0;
    if (scrollRunway.style.height !== height + 'px') scrollRunway.style.height = height + 'px';
  }

  function prepareColumnScrolling(column) {
    if (column === observedColumn) return;
    observedColumn = column;
    column.addEventListener('scroll', () => {
      if (!scrollRunway || column.scrollTop + column.clientHeight < column.scrollHeight - column.clientHeight / 2) return;
      blankScrollHeight = Math.max(blankScrollHeight, scrollRunway.offsetHeight) + column.clientHeight;
      queueColumnRunway();
    }, {passive:true});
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
      prepareColumnScrolling(column);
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
  window.installNexusColumnNavigation = prepareColumnScrolling;
  window.refreshNexusColumnNavigation = queueColumnRunway;
  window.orderNexusLessonPopout = orderCard;
  window.prepareNexusFramingCard = prepareTitlebar;

  const graphingLauncher = document.getElementById('open-desmos');
  if (graphingLauncher && new URLSearchParams(location.search).get('desmos') !== 'external') {
    const calculatorUrl = 'https://www.desmos.com/calculator';
    let graphingPanel;
    graphingLauncher.setAttribute('aria-expanded', 'false');

    function closeGraphing() {
      graphingPanel.hidden = true;
      graphingLauncher.setAttribute('aria-expanded', 'false');
      graphingLauncher.focus({preventScroll:true});
    }

    // The toolbar button also has a handler for the original calculator route.
    // Capture only a plain activation of this button for the Column 2 workspace.
    graphingLauncher.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
          !document.getElementById('nexus-overview-framing')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (graphingPanel && !graphingPanel.hidden) {
        closeGraphing();
        return;
      }

      if (!graphingPanel) {
        graphingPanel = document.createElement('section');
        graphingPanel.id = 'desmos-graphing-panel';
        graphingPanel.setAttribute('aria-label', 'Desmos Graphing Calculator');
        graphingPanel.innerHTML = '<header><strong>Desmos Graphing Calculator</strong>' +
          '<a class="desmos-graphing-external" target="_blank" rel="noopener" aria-label="Open Desmos Graphing Calculator in a new tab" title="Open in new tab">↗</a>' +
          '<button type="button" data-close aria-label="Close Desmos Graphing Calculator">×</button></header>' +
          '<iframe title="Desmos Graphing Calculator workspace" allowfullscreen></iframe>';
        graphingPanel.querySelector('a').href = calculatorUrl;
        graphingPanel.querySelector('[data-close]').addEventListener('click', closeGraphing);
        graphingLauncher.setAttribute('aria-controls', graphingPanel.id);
        document.body.append(graphingPanel);
      }
      graphingPanel.hidden = false;
      orderCard(graphingPanel, true);
      dock(graphingPanel);
      const frame = graphingPanel.querySelector('iframe');
      if (!frame.hasAttribute('src')) frame.src = calculatorUrl;
      graphingLauncher.setAttribute('aria-expanded', 'true');
      reveal(graphingPanel);
    }, {capture:true});
  }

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
        > :not(.nexus-focus-titlebar,:has(.nexus-focus-titlebar),.nexus-focus-exit,.nexus-focus-stretch,.nexus-focus-resize,canvas,.pane-ink-tools,.nexus-focus-writing-space,.spectrum-video-viewport) {
        zoom:var(--nexus-focus-content-zoom,1);
      }
    `;
  }

  const windowSizeStyles = `
    .nexus-focus-titlebar > .nexus-focus-window-size {
      display:inline-grid!important;place-items:center;flex:none!important;box-sizing:border-box!important;
      width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;
      margin:0!important;padding:5px!important;border:1px solid var(--site-border,#91b7c0);
      border-radius:6px;background:var(--site-surface,#fff);color:var(--site-ink,#173451);cursor:pointer;
    }
    .nexus-focus-window-size svg {display:block;width:20px;height:20px;pointer-events:none}
    [data-nexus-focus-minimized] .nexus-focus-titlebar > :not(:is(strong,h1,h2,h3,h4,span,.nexus-focus-window-size)),
    [data-nexus-focus-minimized] > .nexus-focus-resize,
    [data-nexus-focus-maximized] > .nexus-focus-resize {display:none!important}
    [data-nexus-focus-minimized] .nexus-focus-titlebar {
      display:flex!important;align-items:center!important;gap:6px!important;
      margin:0!important;overflow-x:auto!important;min-width:0!important;min-height:50px!important;
    }
    [data-nexus-focus-minimized] .nexus-focus-titlebar > .nexus-focus-window-size {order:-1!important}
  `;
  const bookStyles = `
    .nexus-focus-titlebar > :is(button.nexus-focus-book,button.nexus-focus-more-button) {
      flex:none!important;white-space:nowrap!important;font:600 14px system-ui!important;
    }
    .nexus-focus-titlebar > button.nexus-focus-book[aria-pressed="true"] {
      background:#d7eaf4!important;color:#153854!important;box-shadow:inset 0 0 0 1px #347091;
    }
    html body .nexus-focus-titlebar > .nexus-workspace-calculator-launch {
      display:inline-grid!important;place-items:center;flex:none!important;
    }
    html body .nexus-focus-titlebar > .nexus-workspace-calculator-launch[hidden] {display:none!important}
    .nexus-workspace-calculator-launch svg {
      width:22px;height:22px;pointer-events:none;
    }
    html body .nexus-workspace-calculator:popover-open {
      position:fixed;inset:auto;margin:0;display:flex;flex-direction:column;gap:0;
      width:min(460px,calc(100vw - 16px));height:min(500px,calc(100dvh - 16px));
      box-sizing:border-box;padding:0;border:1px solid #6b9aad;border-radius:8px;
      background:#fff;color:#173451;box-shadow:0 6px 24px #132e4245;overflow:hidden;
    }
    .nexus-workspace-calculator > .nexus-workspace-calculator-header {
      display:flex;align-items:center;gap:4px;padding:4px;background:#eaf5fa;
    }
    .nexus-workspace-calculator-header > button {
      min-height:40px;padding:5px 10px;border:1px solid #8eb1c0;border-radius:4px;
      background:#fff;color:#173451;font:600 14px/1.2 system-ui;
    }
    .nexus-workspace-calculator-header > [data-move] {
      flex:1;text-align:left;cursor:move;touch-action:none;
    }
    html body .nexus-workspace-calculator > iframe {
      display:block;flex:1 1 auto;min-height:0!important;width:100%!important;max-height:none!important;border:0;
    }
    html body .nexus-focus-titlebar > :is(.nexus-focus-answer-toggle,.nexus-focus-clock-toggle) {
      display:inline-grid!important;place-items:center;flex:none!important;
    }
    :is(.nexus-focus-answer-toggle,.nexus-focus-clock-toggle) svg {width:22px;height:22px;pointer-events:none}
    html body .nexus-focus-answer:popover-open {
      position:fixed;inset:58px 8px auto auto;margin:0;box-sizing:border-box;
      width:min(600px,calc(100vw - 16px));max-height:calc(100dvh - 66px);overflow:auto;
      padding:0;border:1px solid #6b9aad;border-radius:8px;background:#fff;color:#173451;
      box-shadow:0 6px 24px #132e4245;font-size:clamp(18px,3vw,30px);
    }
    .nexus-focus-answer-header {
      position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;
      padding:6px 10px;background:#eaf5fa;font:600 16px system-ui;
    }
    .nexus-focus-answer-header button {
      min-width:42px;min-height:42px;background:white;color:#173451;border:1px solid #8eb1c0;border-radius:5px;
    }
    .nexus-focus-answer-body {padding:12px;overflow-wrap:anywhere}
    .nexus-focus-answer-body :is(img,svg) {max-inline-size:100%}
    html body .nexus-focus-answer.nexus-focus-clock:popover-open {width:min(290px,calc(100vw - 16px))}
    .nexus-focus-clock-body {display:grid;gap:4px;padding:12px;font:600 18px system-ui;text-align:center;font-variant-numeric:tabular-nums}
    .nexus-focus-clock-body time {font-size:clamp(22px,4vw,34px)}
    .nexus-focus-book-pages,
    #nysed-regents-resources[data-focus-book] .regents-question-images {
      box-sizing:border-box;
      padding:clamp(16px,3vw,40px);
      border:1px solid #d8d0c0;
      background:#fffdf8;
    }
    [data-focus-book-spread] .nexus-focus-book-pages,
    #nysed-regents-resources[data-focus-book-spread] .regents-question-images {
      min-block-size:55vh;
      column-count:2;
      column-gap:clamp(34px,5.5vw,80px);
      column-rule:1px solid #cdc2ae;
      background:linear-gradient(90deg,#fffdf8 47%,#e9e1d4 49.9%,#f3ede1 50.1%,#fffdf8 53%);
    }
    html body .nexus-focus-more-panel:popover-open {
      position:fixed;inset:auto;margin:0;z-index:2;display:grid;
      grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;
      width:min(224px,calc(100vw - 8px));max-height:calc(100vh - 8px);overflow:auto;
      padding:8px;box-sizing:border-box;border:1px solid var(--site-border,#91b7c0);
      border-radius:8px;background:#fff;color:#173451;box-shadow:0 5px 20px #132e423b;
    }
    html body .nexus-focus-more-panel .nexus-focus-color-swatches {display:contents}
    html body .nexus-focus-more-panel :is(button,button.nexus-focus-more-action) {
      display:grid!important;place-items:center;box-sizing:border-box;
      width:100%!important;min-width:0!important;height:44px!important;margin:0!important;
      padding:4px!important;font:600 22px/1 system-ui!important;
      color:#173451;background:#eff7fb;border:1px solid #a0bdcd;border-radius:5px;cursor:pointer;
    }
    html body .nexus-focus-more-panel button:focus-visible {outline:2px solid #347091;outline-offset:-3px}
    html body .nexus-focus-more-panel button[aria-pressed="true"] {box-shadow:inset 0 0 0 2px #347091}
    html body .nexus-focus-more-panel button svg {display:block;width:22px;height:22px;pointer-events:none}
    html body .nexus-focus-more-panel button:is([data-clear],.pane-ink-focus-clear) {font-size:0!important}
    html body .nexus-focus-more-panel button:is([data-clear],.pane-ink-focus-clear)::before {
      content:"🗑";font:20px/1 system-ui;
    }
    .nexus-focus-ink-swatch {
      width:20px;height:20px;border-radius:50%;border:1px solid #415d70;
      background:var(--ink-swatch);pointer-events:none;
    }
    .nexus-focus-titlebar [data-focus-merged-menu],
    html body .nexus-focus-more-panel:not([data-customizing]) button[data-focus-pinned],
    html body .nexus-focus-more-panel button[hidden] {display:none!important}
    html body .nexus-focus-titlebar > .nexus-focus-shortcuts {
      display:inline-flex;gap:4px;align-items:center;flex:none!important;
    }
    html body .nexus-focus-shortcuts > button {
      display:inline-grid;place-items:center;box-sizing:border-box;flex:none;
      width:44px;height:44px;padding:4px;border:1px solid #a0bdcd;border-radius:5px;
      color:#173451;background:#eff7fb;font:600 22px/1 system-ui!important;
    }
    html body .nexus-focus-shortcuts > button svg {width:22px;height:22px;pointer-events:none}
    html body .nexus-focus-shortcuts > button[aria-pressed="true"] {box-shadow:inset 0 0 0 2px #347091}
    .nexus-focus-more-panel [data-focus-tool],.nexus-focus-shortcuts > button {touch-action:none}
    html body .nexus-focus-more-panel[data-customizing] button[data-focus-pinned] {outline:2px solid #347091;outline-offset:-3px}
    .nexus-focus-titlebar[data-focus-shortcut-drag] {box-shadow:inset 0 0 0 3px #347091}
    .nexus-focus-more-panel .nexus-focus-shortcut-help {
      grid-column:1/-1;margin:0;padding:4px;font:13px/1.35 system-ui;
    }
    .nexus-focus-more-panel .regents-menu-content {grid-column:1/-1;min-width:0}
    html body .nexus-focus-more-panel .regents-menu-content button {
      display:inline-flex!important;width:auto!important;font:600 13px system-ui!important;
    }
    [data-focus-workspace] .nexus-focus-book-pages {
      display:grid;grid-template-columns:minmax(0,1fr);gap:20px;column-count:auto;align-items:stretch;
    }
    [data-focus-workspace][data-focus-book-spread] .nexus-focus-book-pages {
      grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(34px,5.5vw,80px);
    }
    .nexus-focus-lesson-page {min-width:0}
    .nexus-focus-workspace-page {
      min-height:65vh;border:1px solid #dad1bf;background:#fffdf8;
      padding:.65em;box-sizing:border-box;
    }
    .nexus-focus-workspace-page > span {font:600 14px system-ui;color:#516a7a}
    .nexus-focus-book-pages :is(h2,h3,h4),
    #nysed-regents-resources[data-focus-book] .regents-question-images :is(h2,h3,h4) {
      break-after:avoid-column;
    }
    .nexus-focus-book-pages :is(figure,img,table),
    #nysed-regents-resources[data-focus-book] .regents-question-images :is(figure,img,table) {
      break-inside:avoid;
      max-inline-size:100%;
    }
  `;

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
    ${windowSizeStyles}
    ${bookStyles}
    html body [data-nexus-focus-window][data-nexus-focus-minimized] {overflow:hidden!important}
    [data-nexus-focus-minimized]:not([data-nexus-material-focus]) > :not(.nexus-focus-titlebar,:has(.nexus-focus-titlebar)),
    [data-nexus-focus-minimized]:not([data-nexus-material-focus]) :has(>.nexus-focus-titlebar) > :not(.nexus-focus-titlebar) {
      visibility:hidden!important;
    }
    [data-nexus-focus-minimized]:not([data-nexus-material-focus]) .nexus-focus-titlebar {
      position:absolute!important;inset:0 0 auto!important;width:100%!important;box-sizing:border-box!important;
    }
    html body #nysed-regents-resources[data-nexus-focus-window] .nexus-focus-titlebar .pane-ink-tools {
      flex:0 0 max-content!important;min-width:max-content!important;justify-content:flex-start!important;
    }
    html body #nysed-regents-resources[data-nexus-focus-window] > #regents-resource-body {
      min-height:0;overscroll-behavior:contain;
    }
    html body #nysed-regents-resources[data-nexus-focus-window] .regents-question-row {
      zoom:var(--nexus-regents-fit-zoom,1);
    }
    html body #nysed-regents-resources[data-nexus-focus-window] .regents-question-row:has(> .regents-question-images) {
      width:var(--nexus-regents-fit-width,auto);margin-inline:auto;
    }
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
    html body [data-nexus-focus-window]:not(:modal)::backdrop,
    html body #student-tools-pane[data-focus-companion]::backdrop {
      pointer-events:none;
    }
    html body #student-tools-pane#student-tools-pane[data-focus-companion]:popover-open {
      position:fixed!important;inset:auto!important;
      top:min(var(--focus-backdrop-top,0px),25dvh)!important;
      right:calc(var(--focus-backdrop-right,0px) + 8px)!important;
      width:min(440px,calc(100vw - var(--focus-backdrop-right,0px) - 16px))!important;
      max-height:70dvh!important;margin:0!important;overflow:auto!important;
      box-shadow:0 4px 18px #0004;
    }
    html body .lesson-popout-titlebar.lesson-popout-titlebar,
    html body [data-nexus-focus-window][data-nexus-focus-window] .nexus-focus-titlebar {
      flex-wrap:nowrap!important;justify-content:flex-start!important;
      overflow-x:auto;scrollbar-width:thin;
    }
    html body [data-nexus-focus-window] .nexus-focus-titlebar {
      cursor:grab!important;touch-action:pan-x;user-select:none;
      background-color:var(--popout-paper,#fff);
    }
    html body [data-nexus-focus-window][data-nexus-focus-window] .nexus-focus-titlebar > :is(strong,h2,h3,.nexus-focus-calculator-title) {
      flex:0 0 auto!important;white-space:nowrap!important;margin-inline-end:auto;
    }
    html body :is(.lesson-popout-titlebar.lesson-popout-titlebar,.nexus-focus-titlebar.nexus-focus-titlebar)
      > :is(.pane-ink-tools,.animation-controls,.illustrated-ink-toolbar,.equation-preview-controls,.regents-title-controls) {
      flex-wrap:nowrap!important;flex:0 0 auto!important;max-inline-size:none!important;
    }
    html body :is(.lesson-graph-review,.classroom-image-zoom) :is(.equation-card-heading,.zoom-controls) > strong {
      min-width:max-content!important;white-space:nowrap!important;
    }
    html body :is(.lesson-graph-review,.classroom-image-zoom) :is(.equation-card-heading,.zoom-controls) .pane-ink-focus-clear:not([hidden]) {
      width:auto!important;max-width:none!important;white-space:nowrap!important;padding-inline:8px!important;
    }
    html[data-workbook-page-in-title] body #floating-workbook-pages {
      display:none!important;
    }
    html body [data-nexus-focus-window][data-focus-dragging] .nexus-focus-titlebar {cursor:grabbing!important}
    html body [data-nexus-focus-window] p + p {
      margin-block-start:.8em!important;
    }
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
  let focusSwitchBar;
  let studentCompanion;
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
    return panel.isConnected && (panel.matches(focusPanels) || active?.panel === panel) &&
      !panel.matches(fullscreen) && visible(panel);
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
    const {preferredWidth,preferredHeight,manualTop,manualLeft,alignBelowObjective,pane3Slot} = active;
    const view = doc.defaultView;
    focused.resume = {preferredWidth,preferredHeight,manualTop,manualLeft,alignBelowObjective,docked:Boolean(pane3Slot),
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
    return Math.max(0,...[...chrome].filter(visible).map(node=>node.getBoundingClientRect().bottom));
  }

  function focusPageBounds() {
    function verticalRail(id) {
      const rail = document.getElementById(id);
      if (!rail || !visible(rail)) return;
      const rect = rail.getBoundingClientRect();
      if (rect.height > rect.width) return rect;
    }
    const left = verticalRail('lesson-progress-left') || verticalRail('compact-navigation-rail');
    const right = verticalRail('presentation-toolbar');
    return {
      left:left && left.right < innerWidth / 2 ? Math.max(0,left.right) : 0,
      right:right && right.left > innerWidth / 2 ? Math.min(innerWidth,right.left) : innerWidth
    };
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
    lockBackground(state);
  }

  function floatingFocusGeometry(state,bounds) {
    const halfWidth = Math.max(1,(bounds.right-bounds.left)/2);
    const gutter = Math.min(8,halfWidth/2);
    // Balance the space reserved for the rails so the viewport remains the center.
    const inset = Math.min(Math.max(bounds.left,innerWidth - bounds.right) + gutter,(innerWidth - 1)/2);
    const left = inset;
    const right = innerWidth - inset;
    const maxWidth = Math.max(1,right-left);
    const minWidth = state.regentsFocus ? Math.min(340,maxWidth) : Math.min(300,halfWidth);
    const defaultWidth = state.bookView ? Math.max(halfWidth,1120) : halfWidth;
    const width = Math.min(maxWidth,Math.max(minWidth,state.preferredWidth ?? defaultWidth,state.toolbarFitWidth || 0));
    return {left,right,maxWidth,minWidth,width};
  }

  function focusViewportBounds() {
    const viewport = window.visualViewport;
    const layoutHeight = document.documentElement.clientHeight || innerHeight;
    const offset = viewport?.offsetTop ?? 0;
    const top = Math.max(0,Math.min(Math.ceil(offset),layoutHeight - 1));
    const visibleBottom = Math.min(layoutHeight,Math.floor(offset + (viewport?.height ?? layoutHeight)));
    // Leave room below the frame for its border and resize grip.
    const bottom = Math.max(top + 1,visibleBottom - 8);
    return {top,bottom};
  }

  function position(state, top) {
    const viewport = focusViewportBounds();
    const slot = !state.maximized && !state.minimized ? state.pane3Slot?.getBoundingClientRect() : null;
    const bounds = slot || focusPageBounds();
    const {left,right,maxWidth,minWidth,width:normalWidth} = slot
      ? {left:slot.left,right:slot.right,maxWidth:slot.width,minWidth:0,width:slot.width}
      : floatingFocusGeometry(state,bounds);
    state.maxWindowWidth = maxWidth;
    const width = state.minimized ? Math.min(560,maxWidth) : state.maximized ? maxWidth : normalWidth;
    const bookRoot = state.material?.card || state.panel;
    bookRoot.toggleAttribute('data-focus-book-spread',Boolean(state.bookView && width >= 680));
    const center = (left + right - width) / 2;
    const x = state.maximized || state.minimized ? center :
      slot ? left : Math.max(left,Math.min(state.manualLeft ?? center,right - width));
    const anchorTop = state.regentsFocus ? regentsFocusTop() : objectiveBottom();
    const minimumHeight = Math.min(state.minimized ? 54 : 180,viewport.bottom - viewport.top);
    const barHeight = state.bar === state.panel ? 0 : state.bar.getBoundingClientRect().height;
    const compactHeight = Math.min(viewport.bottom - viewport.top,Math.max(54,Math.ceil(barHeight)+4));
    const requestedTop = state.minimized ? viewport.bottom - compactHeight :
      slot || state.maximized ? viewport.top : state.regentsFocus ? anchorTop :
      top ?? (state.alignBelowObjective ? anchorTop : viewport.top);
    const y = Math.max(viewport.top,Math.min(requestedTop,viewport.bottom - minimumHeight));
    const availableHeight = viewport.bottom - y;
    const height = slot || state.maximized || state.minimized ? availableHeight :
      Math.min(state.preferredHeight ?? availableHeight,availableHeight);
    const backdrop = {
      '--focus-backdrop-top':Math.max(0,anchorTop)+'px',
      '--focus-backdrop-left':bounds.left+'px',
      '--focus-backdrop-right':(innerWidth - bounds.right)+'px'
    };
    for (const [name,value] of Object.entries(backdrop)) document.documentElement.style.setProperty(name,value);
    apply(state,{position:'fixed',left:x+'px',top:y+'px',right:'auto',bottom:'auto',margin:'0',transform:'none',
      width:width+'px',height:height+'px',
      'min-width':Math.min(minWidth,width)+'px','max-width':maxWidth+'px',
      'min-height':minimumHeight+'px','max-height':availableHeight+'px',
      ...backdrop});
    state.resizeHandle.style.left = (x + width) + 'px';
    state.resizeHandle.style.top = (y + height) + 'px';
    const stretched = height === availableHeight && (state.regentsFocus || y === viewport.top);
    state.stretch.setAttribute('aria-pressed',String(state.regentsFocus ? Boolean(state.fitRegentsQuestion) : stretched));
    state.stretch.title = state.regentsFocus ?
      (state.fitRegentsQuestion ? 'Restore Regents question size' : 'Fit Regents question to Focus window') :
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
      state.preferredHeight = Math.max(180,height);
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

  function fitRegentsQuestion(state,body) {
    apply(state,{'--nexus-regents-fit-zoom':'1','--nexus-regents-fit-width':'auto'});
    const row = body?.querySelector('.regents-question-row');
    if (!state.fitRegentsQuestion || !row) return;
    const bounds = row.getBoundingClientRect();
    const paddingBottom = parseFloat(getComputedStyle(body).paddingBottom) || 0;
    const top = bounds.top - body.getBoundingClientRect().top + body.scrollTop;
    const available = body.clientHeight - top - paddingBottom - 2;
    if (available <= 0 || bounds.height <= available) return;
    // Keep the original wrapping and scale the question, diagrams and ink together.
    apply(state,{
      '--nexus-regents-fit-width':bounds.width+'px',
      '--nexus-regents-fit-zoom':String(Math.floor(1000 * available / bounds.height) / 1000)
    });
  }

  function observeWindowSize(state) {
    const {panel,bar,material} = state;
    let fitFrame = 0;
    const queueToolbarFit = () => {
      if (bar === panel || fitFrame) return;
      fitFrame = requestAnimationFrame(() => {
        fitFrame = 0;
        if (active !== state || state.pane3Slot || state.minimized || state.maximized) return;
        const overflow = bar.scrollWidth - bar.clientWidth;
        const width = panel.getBoundingClientRect().width;
        if (overflow > 1 && width + 1 < state.maxWindowWidth) {
          state.toolbarFitWidth = Math.ceil(width + overflow + 2);
          recenter();
        }
      });
    };
    const toolbarObserver = new MutationObserver(queueToolbarFit);
    toolbarObserver.observe(bar,{childList:true,subtree:true});
    const regentsBody = state.regentsFocus ? panel.querySelector('#regents-resource-body') : null;
    function updateContentSize() {
      if (state.minimized) return;
      queueToolbarFit();
      const {width,height} = panel.getBoundingClientRect();
      const contentHeight = Math.max(0,height - (bar === panel ? 0 : bar.getBoundingClientRect().height));
      // The geometric mean gives width and height equal influence on the zoom.
      const zoom = Math.max(1,Math.sqrt((width / 480) * (contentHeight / 320)));
      const bookZoom = state.bookView ? Math.min(zoom,1.45) : zoom;
      const value = state.fitRegentsQuestion ? '1' : bookZoom.toFixed(3);
      if (material) material.card.style.setProperty('--nexus-focus-content-zoom',value);
      else apply(state,{'--nexus-focus-content-zoom':value});
      if (regentsBody) fitRegentsQuestion(state,regentsBody);
    }
    state.updateContentSize = updateContentSize;
    const observer = new ResizeObserver(updateContentSize);
    observer.observe(panel,{box:'border-box'});
    let questionObserver;
    let questionFrame = 0;
    function queueQuestionFit() {
      if (!state.fitRegentsQuestion || questionFrame) return;
      questionFrame = requestAnimationFrame(() => {
        questionFrame = 0;
        if (active === state) updateContentSize();
      });
    }
    if (regentsBody) {
      state.updateRegentsSize = () => {
        panel.scrollTop = regentsBody.scrollTop = 0;
        updateContentSize();
      };
      questionObserver = new MutationObserver(queueQuestionFit);
      questionObserver.observe(regentsBody,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class']});
      regentsBody.addEventListener('load',queueQuestionFit,true);
    }
    if (bar !== panel) observer.observe(bar,{box:'border-box'});
    const paneObserver = new ResizeObserver(() => {if (active === state) recenter();});
    for (const id of ['materials-dialog','learning-header','announcement-bar','calculator-dialog','desmos-dialog',
      'lesson-progress-left','objective-phase-progress','presentation-toolbar','compact-navigation-rail']) {
      const element = document.getElementById(id);
      if (element && element !== panel) paneObserver.observe(element);
    }
    state.stopSizing = () => {
      observer.disconnect();
      toolbarObserver.disconnect();
      questionObserver?.disconnect();
      regentsBody?.removeEventListener('load',queueQuestionFit,true);
      cancelAnimationFrame(questionFrame);
      cancelAnimationFrame(fitFrame);
      paneObserver.disconnect();
      material?.card.style.removeProperty('--nexus-focus-content-zoom');
    };
  }

  function setFocusWindowSize(state,minimized,maximized) {
    const {panel,material} = state;
    const view = material?.doc.defaultView;
    if (!state.minimized && !state.maximized) state.normalTop = panel.getBoundingClientRect().top;
    if (!state.minimized) {
      const body = material?.card || panel;
      state.restoreScroll = [view,panel,...body.querySelectorAll('*')]
        .filter(node => node && (node.scrollLeft || node.scrollTop || node.scrollX || node.scrollY))
        .map(node => [node,node.scrollLeft ?? node.scrollX,node.scrollTop ?? node.scrollY]);
    }
    if (minimized) {
      state.closeWorkspaceCalculator?.();
      state.closeMaterialAnswer?.();
      state.closeCoolDownClock?.();
    }
    state.minimized = minimized;
    state.maximized = maximized;
    panel.toggleAttribute('data-nexus-focus-minimized',minimized);
    panel.toggleAttribute('data-nexus-focus-maximized',maximized && !minimized);
    material?.card.toggleAttribute('data-nexus-focus-minimized',minimized);
    state.minimize.title = minimized ? 'Restore minimized Focus window' : 'Minimize Focus window';
    state.maximize.title = maximized && !minimized ? 'Restore Focus window size' : 'Maximize Focus window';
    for (const control of [state.minimize,state.maximize]) control.setAttribute('aria-label',control.title);
    state.minimize.setAttribute('aria-pressed',String(minimized));
    state.maximize.setAttribute('aria-pressed',String(maximized && !minimized));
    state.minimize.firstElementChild.innerHTML = minimized
      ? '<path d="m6 14 6-6 6 6"/>' : '<path d="M5 12h14"/>';
    state.maximize.firstElementChild.innerHTML = maximized && !minimized
      ? '<path d="M9 5h10v10M5 9h10v10H5z"/>' : '<rect x="5" y="5" width="14" height="14" rx="1"/>';
    position(state,state.manualTop ? state.normalTop : undefined);
    lockBackground(state);
    syncStudentCompanion(state);
    if (minimized) return;
    requestAnimationFrame(() => {
      if (active !== state || state.minimized) return;
      for (const [node,x,y] of state.restoreScroll || []) node.scrollTo({left:x,top:y,behavior:'instant'});
    });
  }

  function installMaterialAnswer(state) {
    const {bar,material} = state;
    if (!material) return;
    const doc = bar.ownerDocument;
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'nexus-focus-answer-toggle';
    button.title = 'Show answer';
    button.setAttribute('aria-label',button.title);
    button.setAttribute('aria-expanded','false');
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';
    bar.insertBefore(button,bar.querySelector(':scope > .nexus-focus-more-button'));

    const answer = doc.createElement('section');
    answer.className = 'nexus-focus-answer';
    answer.setAttribute('role','dialog');
    answer.setAttribute('aria-label','Lesson answer');
    answer.setAttribute('popover','manual');
    answer.innerHTML = '<div class="nexus-focus-answer-header"><strong>Answer</strong><button type="button" aria-label="Close answer">×</button></div><div class="nexus-focus-answer-body"></div>';
    bar.append(answer);
    const body = answer.querySelector('.nexus-focus-answer-body');
    function close() {
      if (!answer.matches(':popover-open')) return false;
      answer.hidePopover();
      button.setAttribute('aria-expanded','false');
      return true;
    }
    const closeButton = answer.querySelector('button');
    closeButton.onclick = () => {close();button.focus({preventScroll:true});};
    button.onclick = () => {
      if (!close()) window.nexusOpenMaterialAnswerInFocus?.(material.card,button);
    };
    state.showMaterialAnswer = (content,answers) => {
      state.closeCoolDownClock?.();
      body.replaceChildren();
      if (content) {
        const copy = content.cloneNode(true);
        copy.hidden = false;
        copy.removeAttribute('id');
        copy.querySelectorAll('button,.box-read-aloud').forEach(control => control.remove());
        window.preserveLessonDiagramMath?.(copy,content.ownerDocument);
        body.append(copy);
      } else {
        for (const html of answers) {
          const item = doc.createElement('section');
          item.innerHTML = html;
          body.append(item);
        }
        if (!answers.length) body.textContent = 'No saved answer is available for this lesson item.';
      }
      if (!answer.matches(':popover-open')) answer.showPopover();
      answer.scrollTop = 0;
      button.setAttribute('aria-expanded','true');
      closeButton.focus({preventScroll:true});
    };
    state.closeMaterialAnswer = close;
    state.removeMaterialAnswer = () => {close();button.remove();answer.remove();};
  }

  // Preview and Closure share the same workbook card.
  let previewSelected = false;
  document.addEventListener('click', event => {
    const phase = event.target.closest?.('[data-closure-preview],[data-phase-index]');
    if (phase) previewSelected = phase.hasAttribute('data-closure-preview');
  }, true);

  function installPhaseClock(state) {
    const {bar,material} = state;
    const section = material?.section || (state.regentsFocus ? 'practice' : null);
    if (!section || bar === state.panel) return;
    const doc = bar.ownerDocument;
    const clock = doc.createElement('span');
    clock.className = 'nexus-phase-clock';
    clock.style.cssText = 'display:inline-grid!important;order:1000!important;position:sticky!important;right:0;z-index:4;flex:0 0 auto!important;align-self:center;margin-inline-start:auto!important;padding:2px 5px!important;background:#173451;color:white!important;border-radius:6px;white-space:nowrap;text-align:center;font:700 12px/16px system-ui!important;font-variant-numeric:tabular-nums!important';
    const time = doc.createElement('time');
    time.setAttribute('aria-label','New York time');
    const remaining = doc.createElement('span');
    remaining.setAttribute('role','timer');
    remaining.style.cssText = 'font:700 19px/22px system-ui!important;font-variant-numeric:tabular-nums!important;color:#fff!important';
    clock.append(time,remaining);
    bar.append(clock);
    function update() {
      const phases = window.nexusLessonPhaseProgress || {};
      const preview = section === 'cooldown' && phases.preview && !phases.cooldown?.active &&
        (phases.preview.active || (previewSelected && !phases.preview.done));
      const phase = preview ? phases.preview : phases[section];
      const label = preview ? 'Closure Preview' : materialSections[section] || 'Lesson';
      const now = document.getElementById('clock')?.textContent.trim().replace(/:(\d{2}):\d{2}/,':$1') || '';
      const value = phase?.done ? '0:00' : phase?.time || '';
      if (time.textContent !== now) time.textContent = now;
      if (remaining.textContent !== value) remaining.textContent = value;
      const description = label + (phase?.done ? ' completed' : phase?.active ? ' remaining' : ' planned time');
      if (clock.title !== description) {
        clock.title = description;
        remaining.setAttribute('aria-label',description);
      }
    }
    update();
    window.addEventListener('nexus-lesson-phase-progress',update);
    state.removePhaseClock = () => {
      window.removeEventListener('nexus-lesson-phase-progress',update);
      clock.remove();
    };
  }

  window.nexusShowMaterialAnswerInFocus = ({card,content,answers}) => {
    const focusedCard = active?.material?.card;
    if (!focusedCard || (card && !card.contains(focusedCard) && !focusedCard.contains(card))) return false;
    active.showMaterialAnswer(content,answers);
    return true;
  };

  function installWorkspaceCalculator(state,anchor) {
    const {bar} = state;
    const doc = bar.ownerDocument;
    const view = doc.defaultView;
    const launcher = doc.createElement('button');
    launcher.type = 'button';
    launcher.className = 'nexus-workspace-calculator-launch';
    launcher.title = 'Scientific calculator';
    launcher.setAttribute('aria-label',launcher.title);
    launcher.setAttribute('aria-expanded','false');
    launcher.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M8 6h8v3H8zM8 13h2m4 0h2m-8 4h2m4 0h2"/></svg>';
    launcher.hidden = true;
    anchor.after(launcher);

    const calculator = doc.createElement('section');
    calculator.className = 'nexus-workspace-calculator';
    calculator.setAttribute('role','dialog');
    calculator.setAttribute('aria-label','Scientific calculator');
    calculator.setAttribute('popover','manual');
    calculator.innerHTML = '<div class="nexus-workspace-calculator-header"><button type="button" data-move aria-label="Move scientific calculator" title="Drag or use the arrow keys to move">⠿ Scientific calculator</button><button type="button" data-close aria-label="Close scientific calculator">×</button></div><iframe title="Desmos Scientific Calculator"></iframe>';
    bar.append(calculator);

    const handle = calculator.querySelector('[data-move]');
    const frame = calculator.querySelector('iframe');
    let position;
    let dragging;
    function move(x,y) {
      const {width,height} = calculator.getBoundingClientRect();
      const maxX = Math.max(8,doc.documentElement.clientWidth-width-8);
      const maxY = Math.max(8,view.innerHeight-height-8);
      position = {x:Math.min(maxX,Math.max(8,x)),y:Math.min(maxY,Math.max(8,y))};
      calculator.style.left = position.x + 'px';
      calculator.style.top = position.y + 'px';
    }
    function close() {
      if (!calculator.matches(':popover-open')) return false;
      calculator.hidePopover();
      launcher.setAttribute('aria-expanded','false');
      return true;
    }
    launcher.onclick = () => {
      if (close()) return;
      if (!frame.hasAttribute('src')) frame.src = 'https://www.desmos.com/scientific?embed';
      calculator.showPopover();
      const bounds = launcher.getBoundingClientRect();
      move(position?.x ?? bounds.right-calculator.offsetWidth,position?.y ?? bounds.bottom+6);
      launcher.setAttribute('aria-expanded','true');
    };
    calculator.querySelector('[data-close]').onclick = () => {close();launcher.focus();};
    handle.addEventListener('pointerdown',event => {
      if (!event.isPrimary || event.button !== 0) return;
      dragging = {id:event.pointerId,x:event.clientX-position.x,y:event.clientY-position.y};
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove',event => {
      if (dragging?.id === event.pointerId) move(event.clientX-dragging.x,event.clientY-dragging.y);
    });
    handle.addEventListener('lostpointercapture',() => {dragging = undefined;});
    handle.addEventListener('keydown',event => {
      const delta = {ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[event.key];
      if (!delta) return;
      event.preventDefault();
      move(position.x+delta[0],position.y+delta[1]);
    });
    const fit = () => {if (calculator.matches(':popover-open')) move(position.x,position.y);};
    view.addEventListener('resize',fit);
    state.closeWorkspaceCalculator = close;
    return {
      setAvailable(available) {
        launcher.hidden = !available;
        if (!available) close();
      },
      destroy() {
        close();
        view.removeEventListener('resize',fit);
        launcher.remove();
        calculator.remove();
      }
    };
  }

  function installBookView(state) {
    const {bar,material,panel} = state;
    if (!material && !state.regentsFocus) return;
    const root = material?.card || panel;
    const doc = bar.ownerDocument;
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'nexus-focus-book';
    button.textContent = 'Book';
    button.title = 'Book View';
    button.setAttribute('aria-label','Book View');
    button.setAttribute('aria-pressed','false');
    bar.insertBefore(button,bar.querySelector(':scope > .nexus-focus-more-button') || state.stretch);

    const workspaceOption = doc.createElement('button');
    workspaceOption.type = 'button';
    workspaceOption.dataset.focusTool = 'workspace';
    workspaceOption.textContent = '◫';
    workspaceOption.title = 'Lesson + Workspace';
    workspaceOption.setAttribute('aria-label',workspaceOption.title);
    workspaceOption.setAttribute('aria-pressed','false');
    if (material) state.more.append(workspaceOption);
    const calculator = material && installWorkspaceCalculator(state,button);

    let pages;
    let lessonPage;
    const unwrap = () => {
      if (!pages) return;
      pages.before(...lessonPage.childNodes);
      pages.remove();
      pages = lessonPage = undefined;
    };
    function show(layout) {
      unwrap();
      state.bookView = Boolean(layout);
      button.setAttribute('aria-pressed',String(state.bookView));
      workspaceOption.setAttribute('aria-pressed',String(layout === 'workspace'));
      root.toggleAttribute('data-focus-book',state.bookView);
      root.toggleAttribute('data-focus-workspace',layout === 'workspace');
      calculator?.setAvailable?.(layout === 'workspace');
      if (material && layout) {
        const heading = bar.closest('.nexus-focus-title-row') || bar;
        const content = [...heading.parentNode.childNodes].filter(node =>
          (heading.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 &&
          (node.nodeType === Node.TEXT_NODE ? node.textContent.trim() :
            node.nodeType === Node.ELEMENT_NODE && !node.matches('canvas,script,style,.nexus-focus-writing-space,.pane-ink-tools')));
        if (content.length) {
          pages = doc.createElement('div');
          pages.className = 'nexus-focus-book-pages';
          lessonPage = pages;
          if (layout === 'workspace') {
            lessonPage = doc.createElement('div');
            lessonPage.className = 'nexus-focus-lesson-page';
            const writingPage = doc.createElement('section');
            writingPage.className = 'nexus-focus-workspace-page';
            writingPage.setAttribute('aria-label','Writing workspace');
            const label = doc.createElement('span');
            label.textContent = 'Workspace';
            writingPage.append(label);
            pages.append(lessonPage,writingPage);
          }
          heading.after(pages);
          lessonPage.append(...content);
        }
      }
      recenter();
      state.updateContentSize?.();
      doc.dispatchEvent(new Event('nexus-focus-ink-layout'));
    }
    button.addEventListener('click',() => show(state.bookView ? '' : 'book'));
    workspaceOption.addEventListener('click',() => {
      const workspaceOpen = root.hasAttribute('data-focus-workspace');
      state.more.hidePopover();
      show(workspaceOpen ? '' : 'workspace');
    });
    state.removeBookView = () => {
      calculator?.destroy?.();
      unwrap();
      button.remove();
      root.removeAttribute('data-focus-book');
      root.removeAttribute('data-focus-book-spread');
      root.removeAttribute('data-focus-workspace');
    };
  }

  function installMoreTools(state) {
    if (!state.material && !state.regentsFocus) return;
    const {bar,maximize,stretch} = state;
    const doc = bar.ownerDocument;
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'nexus-focus-more-button';
    button.textContent = '⋯';
    button.title = 'More Focus tools';
    button.setAttribute('aria-label','More');
    const menu = doc.createElement('div');
    menu.className = 'nexus-focus-more-panel';
    menu.setAttribute('aria-label','More Focus tools');
    menu.setAttribute('popover','auto');
    button.popoverTargetElement = menu;
    bar.insertBefore(button,stretch);
    bar.append(menu);
    state.removeShortcuts = installFocusShortcuts(state,menu,button);
    maximize.dataset.focusTool = 'maximize';
    stretch.dataset.focusTool = 'fit';
    for (const control of [maximize,stretch]) {
      control.classList.add('nexus-focus-more-action');
      menu.append(control);
      control.addEventListener('click',() => {if (menu.matches(':popover-open')) menu.hidePopover();});
    }
    button.addEventListener('click',() => {
      const box = button.getBoundingClientRect();
      const view = doc.defaultView;
      menu.style.left = Math.max(4,Math.min(box.right - 224,view.innerWidth - 228)) + 'px';
      menu.style.top = Math.min(box.bottom + 4,Math.max(4,view.innerHeight - 250)) + 'px';
    });
    state.more = menu;
    state.removeMore = () => {state.removeShortcuts();button.remove();menu.remove();};
  }

  function installFocusShortcuts(state,menu,trigger) {
    const {bar,material} = state;
    const doc = bar.ownerDocument;
    const toolbar = doc.createElement('span');
    toolbar.className = 'nexus-focus-shortcuts';
    toolbar.setAttribute('role','group');
    toolbar.setAttribute('aria-label','Pinned Focus shortcuts');
    trigger.before(toolbar);

    const customize = doc.createElement('button');
    customize.type = 'button';
    customize.textContent = '⚙';
    customize.title = 'Customize shortcuts';
    customize.setAttribute('aria-label',customize.title);
    customize.setAttribute('aria-pressed','false');
    const help = doc.createElement('p');
    help.className = 'nexus-focus-shortcut-help';
    help.textContent = 'Choose an icon to pin or unpin it. You can also drag icons to the title bar or back to this menu.';
    help.hidden = true;
    menu.append(customize,help);

    const originalMenu = bar.querySelector('.heading-controls-menu,.regents-title-menu') ||
      material?.trigger.nextElementSibling?.closest('.heading-controls-menu');
    const regentsTools = originalMenu?.querySelector('.regents-menu-content');
    const materialTools = originalMenu?.querySelector('.heading-controls-panel');
    if (originalMenu) {
      originalMenu.open = false;
      originalMenu.setAttribute('data-focus-merged-menu','');
    }
    if (regentsTools) menu.append(regentsTools);
    const aliases = new Map();
    function syncMaterialTools() {
      if (!materialTools) return;
      const controls = [...materialTools.querySelectorAll('button')];
      for (const [original,proxy] of aliases) {
        if (controls.includes(original)) continue;
        proxy.remove();
        aliases.delete(original);
      }
      for (const original of controls) {
        const label = original.getAttribute('aria-label') || original.title || original.textContent.trim();
        let proxy = aliases.get(original);
        if (!proxy) {
          proxy = doc.createElement('button');
          proxy.type = 'button';
          proxy.dataset.focusTool = 'material-' + (original.dataset.controlIcon || '') + '-' + label;
          proxy.onclick = () => {
            if (menu.matches(':popover-open')) menu.hidePopover();
            original.click();
          };
          aliases.set(original,proxy);
          menu.append(proxy);
        }
        proxy.title = label;
        proxy.setAttribute('aria-label',label);
        proxy.hidden = original.hidden;
        proxy.disabled = original.disabled;
        const icon = original.dataset.controlIcon || '↗';
        if (proxy.textContent !== icon) proxy.textContent = icon;
      }
    }

    const storageKey = 'nexus-full-focus-shortcuts-v1';
    let pinned = [];
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) pinned = saved.filter(id => typeof id === 'string');
    } catch {}
    const quick = new Map();
    const tool = id => [...menu.querySelectorAll('button[data-focus-tool]')].find(control => control.dataset.focusTool === id);
    function refresh() {
      for (const control of menu.querySelectorAll('button[data-focus-tool]')) {
        control.toggleAttribute('data-focus-pinned',pinned.includes(control.dataset.focusTool));
      }
      for (const [id,proxy] of quick) {
        if (pinned.includes(id) && tool(id) && !tool(id).hidden) continue;
        proxy.remove();
        quick.delete(id);
      }
      for (const id of pinned) {
        const original = tool(id);
        if (!original || original.hidden) continue;
        let proxy = quick.get(id);
        if (!proxy) {
          proxy = doc.createElement('button');
          proxy.type = 'button';
          proxy.dataset.focusTool = id;
          proxy.addEventListener('click',() => tool(id)?.click());
          toolbar.append(proxy);
          quick.set(id,proxy);
        }
        const label = original.getAttribute('aria-label') || original.title || original.textContent;
        const mark = original.dataset.focusShortcutIcon;
        const markup = mark || original.innerHTML;
        if (proxy.innerHTML !== markup) proxy.innerHTML = markup;
        proxy.title = label + ' · Drag back to More to unpin';
        proxy.setAttribute('aria-label',label);
        proxy.disabled = original.disabled;
        for (const attr of ['aria-pressed','aria-expanded']) {
          const value = original.getAttribute(attr);
          if (value === null) proxy.removeAttribute(attr);
          else proxy.setAttribute(attr,value);
        }
      }
    }
    function pin(id,value) {
      if (pinned.includes(id) === value) return;
      pinned = value ? [...pinned,id] : pinned.filter(item => item !== id);
      try {localStorage.setItem(storageKey,JSON.stringify(pinned));} catch {}
      refresh();
    }

    customize.onclick = () => {
      const customizing = menu.toggleAttribute('data-customizing');
      customize.setAttribute('aria-pressed',String(customizing));
      help.hidden = !customizing;
    };
    menu.addEventListener('toggle',event => {
      if (event.newState === 'open') {
        syncMaterialTools();
        const edge = trigger.getBoundingClientRect().bottom + 4;
        menu.style.top = Math.max(4,Math.min(edge,doc.defaultView.innerHeight - menu.offsetHeight - 4)) + 'px';
      } else {
        menu.removeAttribute('data-customizing');
        customize.setAttribute('aria-pressed','false');
        help.hidden = true;
      }
    });
    const menuObserver = new MutationObserver(refresh);
    menuObserver.observe(menu,{childList:true,subtree:true,attributes:true,
      attributeFilter:['aria-pressed','aria-label','aria-expanded','disabled','hidden']});
    const materialObserver = new MutationObserver(syncMaterialTools);
    if (materialTools) materialObserver.observe(materialTools,{childList:true,subtree:true,
      attributes:true,attributeFilter:['aria-label','title','hidden','disabled']});
    syncMaterialTools();
    refresh();

    let drag;
    let suppressClick = false;
    let clickReset;
    const listeners = new AbortController();
    const options = {capture:true,signal:listeners.signal};
    doc.addEventListener('pointerdown',event => {
      const source = event.target.closest?.('button[data-focus-tool]');
      if (!source || (!menu.contains(source) && !toolbar.contains(source)) || !event.isPrimary || event.button !== 0) return;
      drag = {source,id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
      source.setPointerCapture(event.pointerId);
    },options);
    doc.addEventListener('pointermove',event => {
      if (drag?.id !== event.pointerId || Math.hypot(event.clientX-drag.x,event.clientY-drag.y) < 6) return;
      drag.moved = true;
      bar.setAttribute('data-focus-shortcut-drag','');
    },options);
    function endDrag(event) {
      if (drag?.id !== event.pointerId) return;
      const {source,moved} = drag;
      drag = undefined;
      bar.removeAttribute('data-focus-shortcut-drag');
      if (!moved || event.type !== 'pointerup') return;
      suppressClick = true;
      clickReset = setTimeout(() => {suppressClick = false;},0);
      const over = element => {
        const r = element.getBoundingClientRect();
        return event.clientX >= r.left && event.clientX <= r.right &&
          event.clientY >= r.top && event.clientY <= r.bottom;
      };
      if (toolbar.contains(source) && (over(menu) || over(trigger))) pin(source.dataset.focusTool,false);
      else if (menu.contains(source) && over(bar) && !over(menu)) pin(source.dataset.focusTool,true);
    }
    doc.addEventListener('pointerup',endDrag,options);
    doc.addEventListener('pointercancel',endDrag,options);
    doc.addEventListener('click',event => {
      const source = event.target.closest?.('button[data-focus-tool]');
      if (suppressClick) {
        suppressClick = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      } else if (source && menu.contains(source) && menu.hasAttribute('data-customizing')) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const id = source.dataset.focusTool;
        // Keyboard users can pin or unpin without dragging.
        if (event.isTrusted) pin(id,!pinned.includes(id));
      }
    },options);
    return () => {
      clearTimeout(clickReset);
      listeners.abort();
      menuObserver.disconnect();
      materialObserver.disconnect();
      if (regentsTools) originalMenu.append(regentsTools);
      originalMenu?.removeAttribute('data-focus-merged-menu');
      bar.removeAttribute('data-focus-shortcut-drag');
      toolbar.remove();
    };
  }

  function installWindowControls(state) {
    const {bar,panel} = state;
    const doc = bar.ownerDocument;
    const firstControl = bar.querySelector(':scope>button,:scope>details.heading-controls-menu');
    for (const [property,label,shape] of [
      ['minimize','Minimize Focus window','<path d="M5 12h14"/>'],
      ['maximize','Maximize Focus window','<rect x="5" y="5" width="14" height="14" rx="1"/>']
    ]) {
      const control = doc.createElement('button');
      control.type = 'button';
      control.className = 'nexus-focus-window-size';
      control.title = label;
      control.setAttribute('aria-label',label);
      control.setAttribute('aria-pressed','false');
      control.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">'+shape+'</svg>';
      control.addEventListener('click',() => {
        if (property === 'maximize') setFocusWindowSize(state,false,state.minimized || !state.maximized);
        else if (state.minimized || !state.material?.park(state)) {
          setFocusWindowSize(state,!state.minimized,Boolean(state.maximized));
        }
      });
      state[property] = control;
      bar.insertBefore(control,firstControl);
    }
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
    if (!state.button && !state.bar.contains(state.material?.button ?? null)) {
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
    bar.insertBefore(button,state.material?.button || firstControl);
    state.stretch = button;
    button.addEventListener('click',() => {
      if (state.regentsFocus) state.fitRegentsQuestion = !state.fitRegentsQuestion;
      else state.alignBelowObjective = button.getAttribute('aria-pressed') === 'true';
      state.preferredHeight = undefined;
      state.manualTop = false;
      position(state);
      state.updateRegentsSize?.();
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

  function syncStudentCompanion(state) {
    const pane = document.getElementById('student-tools-pane');
    const show = state && !state.minimized && !state.native && pane && pane !== state.panel && !pane.hidden;
    if (studentCompanion && (!show || studentCompanion !== pane)) {
      studentCompanion.hidePopover();
      studentCompanion.removeAttribute('popover');
      studentCompanion.removeAttribute('data-focus-companion');
      studentCompanion = undefined;
    }
    if (show && !studentCompanion && typeof pane.showPopover === 'function' && !pane.hasAttribute('popover')) {
      pane.setAttribute('popover','manual');
      pane.setAttribute('data-focus-companion','');
      pane.showPopover();
      studentCompanion = pane;
    }
  }

  function lockBackground(state) {
    if ((state.pane3Slot || state.minimized) && !state.native) {
      unlockBackground();
      return;
    }
    document.documentElement.classList.add('nexus-popout-page-locked');
    if (state.native) return;
    const panels = [state.panel,...document.querySelectorAll('#presentation-toolbar,#nexus-unified-menu,#nexus-teach-today,#nexus-teach-launch,#nexus-teach-check,#nexus-focus-switch-bar')];
    const studentPane = document.getElementById('student-tools-pane');
    if (studentPane && !studentPane.hidden && !panels.includes(studentPane)) panels.push(studentPane);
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
      if (panels.some(other => other !== panel && other.contains(panel))) continue;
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

  function liftFocusPanel(state) {
    const {panel} = state;
    if (!panel.matches('#nexus-overview-framing > :is(section[id^="nexus-framing-"],.lesson-graph-review,.classroom-image-zoom)') ||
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
    state.restorePlacement = () => {
      if (panel.parentNode === host && parent.isConnected) {
        parent.insertBefore(panel,next?.parentNode === parent ? next : null);
      }
    };
  }

  function activate(panel) {
    const request = focused?.panel === panel ? focused : undefined;
    const material = request?.material;
    const resume = request?.resume;
    if (resume) delete request.resume;
    const state = {panel,native:nativeModal(panel),button:controls.get(panel),geometry:new Map(),drag:null,material,
      regentsFocus:panel.id === 'nysed-regents-resources'};
    state.alignBelowObjective = resume?.alignBelowObjective ?? state.native;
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
        try { panel.showPopover(); }
        catch { /* Use the unclipped placement below if the browser refuses the popover. */ }
        state.addedPopover = panel.matches(':popover-open');
        if (!state.addedPopover) restoreAttribute(panel,'popover',state.originalPopover);
      }
      liftFocusPanel(state);
      if (panel.tagName !== 'DIALOG') panel.setAttribute('role','dialog');
      panel.removeAttribute('aria-modal');
      apply(state,{
        display:display === 'inline' ? 'block' : display,
        overflow:['flex','grid'].includes(display) && panel.querySelector('iframe') ? overflow : 'auto',
        'z-index':'2147483647'
      });
      if (material) focusMaterialPassage(state,resume);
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
    installMoreTools(state);
    installBookView(state);
    installMaterialAnswer(state);
    installPhaseClock(state);
    if (!material) state.stopHighlighting = installFocusHighlighting(panel,state.bar);
    state.controlRestores = [];
    if (state.bar !== panel) {
      for (const [property,value] of [['flex-wrap','nowrap'],['overflow-x','auto']]) {
        const before = state.bar.style.getPropertyValue(property);
        const priority = state.bar.style.getPropertyPriority(property);
        state.controlRestores.push(() => before
          ? state.bar.style.setProperty(property,before,priority)
          : state.bar.style.removeProperty(property));
        state.bar.style.setProperty(property,value,'important');
      }
    }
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
    apply(state,{'box-sizing':'border-box',resize:'none',background:'var(--popout-paper)',
      '--popout-paper':'var(--lesson-popout-surface,#fff)'});
    if (resume?.docked) setPane3Dock(state,true);
    position(state,resume?.manualTop ? resume.top : undefined);
    observeWindowSize(state);
    if (panel.matches(printSelector) && !state.label) panel.setAttribute('aria-label','Print Lesson Plan');
    if (!state.native && focusSwitchBar?.matches(':popover-open')) {
      focusSwitchBar.hidePopover();
      focusSwitchBar.showPopover();
    }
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
    state.stopHighlighting?.();
    state.controlRestores?.forEach(restore => restore());
    bar.classList.remove('nexus-focus-titlebar','nexus-focus-sticky');
    state.placeholderTitle?.classList.remove('nexus-focus-image-label');
    state.stretch?.remove();
    state.minimize?.remove();
    state.maximize?.remove();
    state.resizeHandle.remove();
    state.temporaryExit?.remove();
    state.restoreCloseControls.forEach(restore=>restore());
    state.temporaryTitle?.remove();
    state.removeMaterialAnswer?.();
    state.removePhaseClock?.();
    state.removeBookView?.();
    state.removeMore?.();
    state.restoreMaterial?.();
    state.button?.setAttribute('aria-pressed','false');
    if (state.button) state.button.title = 'Enter Focus mode';
    panel.removeAttribute('data-nexus-focus-window');
    panel.removeAttribute('data-nexus-focus-minimized');
    panel.removeAttribute('data-nexus-focus-maximized');
    state.material?.card.removeAttribute('data-nexus-focus-minimized');
    panel.removeAttribute('data-focus-dragging');
    for (const [name,{value,priority,applied}] of state.geometry) {
      if (panel.style.getPropertyValue(name) === applied) panel.style.setProperty(name,value,priority);
    }
    if (state.addedPopover) {
      if (panel.matches(':popover-open')) panel.hidePopover();
      restoreAttribute(panel,'popover',state.originalPopover);
    }
    state.restorePlacement?.();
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
    if (active?.panel === target && (!focused?.material || active.material?.card === focused.material.card)) {
      if (active) lockBackground(active);
      syncStudentCompanion(active);
      return;
    }
    syncStudentCompanion();
    deactivate();
    if (target) activate(target);
    syncStudentCompanion(active);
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
    if (!active || active.minimized || active.maximized || active.regentsFocus || active.drag || !event.isPrimary || event.button !== 0 || !active.bar.contains(event.target) ||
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
        const {width:restoredWidth} = floatingFocusGeometry(state,focusPageBounds());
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
    if (event.key !== 'Escape' || event.defaultPrevented || active?.more?.matches(':popover-open') || active?.native ||
        (!active && document.querySelector('dialog:modal')) ||
        active?.panel.querySelector(':popover-open') || document.querySelector('#nexus-unified-menu:popover-open') ||
        event.target.ownerDocument?.querySelector('.heading-controls-panel:popover-open, .nexus-workbook-page-editor:modal')) return;
    if (active?.closeMaterialAnswer?.() || active?.closeWorkspaceCalculator?.()) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (!active && !document.body.hasAttribute('data-column-two-focus')) return;
    event.preventDefault();
    event.stopPropagation();
    if (studentCompanion) {
      studentCompanion.querySelector('.student-tools-close')?.click();
      document.getElementById('presentation-student-tools')?.focus({preventScroll:true});
    } else if (active) leaveFocus();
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
  window.visualViewport?.addEventListener('resize',recenter);
  window.visualViewport?.addEventListener('scroll',recenter);
  document.addEventListener('toggle',schedule,true);
  document.addEventListener('fullscreenchange',schedule);
  document.addEventListener('fullscreenchange',recenter);
  const materialSections = {summary:'Lesson Overview',activity:'Activity',practice:'Application',cooldown:'Learning Check'};
  const questionCards = '.problem-question-card,.section-question-card';
  const lessonCards = '.im-c-card--lesson,.native-cooldown,.im-c-card--problem';
  const materialControlCards = new WeakMap();

  function materialIsCurrent({frame,card,doc,section}) {
    return frame.dataset.lessonSection === section && frame.contentDocument === doc && card.isConnected;
  }

  function updateMaterialButtons({card,button,title,trigger},pressed) {
    const buttons = new Set([button,trigger,...card.querySelectorAll('[data-material-focus-toggle]')]);
    for (const control of buttons) {
      if (materialControlCards.get(control) !== card) continue;
      control.setAttribute('aria-pressed',String(pressed));
      control.setAttribute('aria-label',pressed ? 'Exit Focus mode' : 'Focus mode');
      control.title = pressed ? 'Exit Focus mode' : 'Open ' + title + ' in Focus mode';
    }
  }

  function focusMaterialPassage(state,resume) {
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
      ${windowSizeStyles}
      ${bookStyles}
      html body [data-nexus-focus-card] .nexus-focus-titlebar > .practice-problem-minimize {
        display:none!important;
      }
      html:has([data-nexus-focus-card][data-nexus-focus-minimized]) {overflow:hidden!important}
      html body [data-nexus-focus-card][data-nexus-focus-minimized][data-nexus-focus-minimized] .nexus-focus-titlebar {
        position:fixed!important;inset:0 0 auto!important;width:100%!important;
      }
      [data-nexus-focus-card][data-nexus-focus-minimized] > :not(.nexus-focus-titlebar,:has(.nexus-focus-titlebar)),
      [data-nexus-focus-card][data-nexus-focus-minimized] :has(>.nexus-focus-titlebar) > :not(.nexus-focus-titlebar) {
        visibility:hidden!important;
      }
      html body [data-nexus-focus-card] .imgrid > .g--row:has(> .g--half + .g--half) {
        display:flex!important;flex-wrap:wrap!important;align-items:flex-start!important;
        gap:clamp(12px,1em,28px)!important;
      }
      html body [data-nexus-focus-card] .imgrid > .g--row:has(> .g--half + .g--half) > .g--half {
        flex:1 1 max-content!important;width:auto!important;
        min-width:0!important;max-width:100%!important;box-sizing:border-box!important;
        overflow-x:auto;
      }
      html body [data-nexus-focus-card][data-nexus-focus-card] :is(p,li) {
        line-height:1.23!important;
      }
      html body [data-nexus-focus-card][data-nexus-focus-card] p {
        margin-block:.4em!important;
      }
      html body [data-nexus-focus-card][data-nexus-focus-card] p + p {
        margin-block-start:.8em!important;
      }
      html body[data-nexus-focus-branch],
      html body [data-nexus-focus-branch][data-nexus-focus-branch] {
        background:#fff!important;border-radius:0!important;
      }
      html body [data-nexus-focus-branch],
      html body [data-nexus-focus-card] :has(>.nexus-focus-titlebar) {overflow:visible!important}
      html:has([data-nexus-focus-card]) {overscroll-behavior-y:contain;overflow-anchor:none}
      html body [data-nexus-focus-card] :is(.nexus-focus-titlebar,.nexus-focus-title-row) {
        position:sticky!important;top:0!important;z-index:206;
      }
      html body [data-nexus-focus-card] .nexus-focus-title-row > .nexus-focus-titlebar {
        position:relative!important;
      }
      html body [data-nexus-focus-card][data-nexus-focus-card] .nexus-focus-titlebar {
        cursor:grab!important;touch-action:pan-x;user-select:none;
        background:#fff;flex-wrap:nowrap!important;border-radius:0!important;
        align-items:center!important;justify-content:flex-start!important;
        overflow-x:auto;scrollbar-width:thin;
      }
      html body [data-nexus-focus-card] .nexus-focus-titlebar > :is(strong,h1,h2,h3,.im-c-problem__heading-title,.im-c-card__heading-title) {
        flex:0 0 auto!important;white-space:nowrap!important;margin-inline-end:auto!important;
      }
      html body [data-nexus-focus-card] .nexus-focus-titlebar>button {
        display:inline-grid!important;place-items:center;flex:none;
        box-sizing:border-box!important;width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;padding:6px!important;border:1px solid var(--site-border,#91b7c0);
        border-radius:6px;background:var(--site-surface,#fff);color:var(--site-ink,#173451);
        font:20px Arial,sans-serif;cursor:pointer;
      }
      html body [data-nexus-focus-card] .nexus-focus-titlebar>.nexus-focus-exit {margin-inline-start:auto!important}
      html body [data-nexus-focus-card] .nexus-focus-titlebar>.nexus-focus-stretch {
        order:3;margin-inline-start:auto!important;
      }
      html body [data-nexus-focus-card] .nexus-focus-titlebar>.nexus-focus-stretch + [data-material-focus-toggle],
      html body [data-nexus-focus-card] .nexus-focus-titlebar>.heading-controls-menu {margin-inline:0!important}
      html body [data-nexus-focus-card] .nexus-focus-titlebar>.heading-controls-menu>summary {
        box-sizing:border-box!important;width:44px!important;height:44px!important;
        min-width:44px!important;min-height:44px!important;padding:6px!important;
        display:inline-grid!important;place-items:center!important;font:20px/1 Arial!important;
      }
      html body [data-nexus-focus-card] .nexus-focus-stretch svg {width:20px;height:20px;pointer-events:none}
    `;
    doc.head.append(style);
    const titleRow = material.bar.parentElement.closest('.lesson-worked-controls-row,.closure-title-controls-row');
    if (card.contains(titleRow)) titleRow.classList.add('nexus-focus-title-row');
    const stopHighlighting = installFocusHighlighting(card,material.bar);
    const writingSpace = doc.createElement('div');
    writingSpace.className = 'nexus-focus-writing-space';
    writingSpace.setAttribute('aria-hidden','true');
    writingSpace.style.height = Math.max(view.innerHeight,resume?.writingHeight || 0) + 'px';
    card.append(writingSpace);
    const extendWritingSpace = () => {
      const viewport = view.innerHeight;
      if (writingSpace.getBoundingClientRect().bottom < viewport * 1.5) {
        writingSpace.style.height = (writingSpace.offsetHeight + viewport) + 'px';
      }
    };
    view.addEventListener('scroll',extendWritingSpace,{passive:true});
    doc.addEventListener('keydown',onEscape);
    for (const [type,listener] of Object.entries(dragEvents)) doc.addEventListener(type,listener,true);
    panel.setAttribute('data-nexus-material-focus','');
    panel.setAttribute('aria-label',title);
    updateMaterialButtons(material,true);
    apply(state,{display:'flex','flex-direction':'column',padding:'0',overflow:'hidden',
      border:'1px solid var(--site-border,#8bbdb5)'});
    const [left,top] = resume?.scroll ?? [0,0];
    // Let the focused layout settle before scrolling. Lesson CSS uses smooth
    // scrolling, which can be interrupted by title-bar and ink layout changes.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (active === state) view.scrollTo({left,top,behavior:'instant'});
    }));
    state.restoreMaterial = () => {
      stopHighlighting?.();
      view.removeEventListener('scroll',extendWritingSpace);
      writingSpace.remove();
      titleRow?.classList.remove('nexus-focus-title-row');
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

  function installFocusHighlighting(card,bar) {
    const doc = card.ownerDocument;
    const view = doc.defaultView;
    const controls = 'a,button,input,select,textarea,summary,[role="button"],[contenteditable="true"]';
    const nonContent = controls + ',[data-reader-skip],canvas,svg,style,script,[hidden],[aria-hidden="true"]';
    const equations = 'mjx-container,math,[data-equation-preview]';
    const textBlocks = 'p,li,dd,dt,td,th,figcaption,blockquote,h1,h2,h3,h4,h5,h6';
    const highlightTargets = new Set();
    const keyboardTargets = new Set();
    const style = doc.createElement('style');
    style.textContent = `
      [data-focus-highlighted] {
        background-color:var(--focus-reading-mark)!important;
        box-shadow:0 0 0 3px var(--focus-reading-mark);
        border-radius:3px;
      }
      [data-focus-highlighted="current"] {--focus-reading-mark:#fff1a8}
      [data-focus-highlighted="read"] {--focus-reading-mark:#d6efd9}
      .nexus-focus-titlebar > .nexus-focus-sentence {
        width:44px;height:44px;flex:none;border:1px solid var(--site-border,#91b7c0);
        border-radius:6px;background:var(--site-surface,#fff);color:var(--site-ink,#173451);
        font:20px Arial,sans-serif;cursor:pointer;
      }
    `;
    doc.head.append(style);
    let currentItem;
    let sentenceMode = false, currentSentence;
    const sentenceCache = new WeakMap();
    const sentenceEquations = new WeakMap();
    const sentenceOwners = new WeakMap();
    const highlightedEquations = new Set();
    const readSentences = new Map();
    const readPalette = {green:'#d6efd9',blue:'#d8eaff',purple:'#ebddfa'};
    const readColors = Object.keys(readPalette);
    const readHighlightName = color => 'nexus-focus-sentence-read-' + color;
    let nextReadColor = 0;
    const highlights = view.CSS?.highlights;
    const sentenceButton = doc.createElement('button');
    sentenceButton.type = 'button';
    sentenceButton.className = 'nexus-focus-sentence';
    sentenceButton.textContent = 'S';
    sentenceButton.title = 'Highlight by sentence · click again for paragraphs';
    sentenceButton.setAttribute('aria-label','Highlight by sentence');
    sentenceButton.setAttribute('aria-pressed','false');
    const canHighlightSentences = Boolean(highlights && view.Highlight);
    const segmenter = view.Intl.Segmenter
      ? new view.Intl.Segmenter(doc.documentElement.lang || 'en',{granularity:'sentence'}) : null;
    function segments(text) {
      if (segmenter) return segmenter.segment(text);
      return [...text.matchAll(/.*?(?:[.!?]+(?=\s|$)|$)/gs)]
        .map(match => ({segment:match[0],index:match.index}));
    }
    function excluded(node) {
      return (card !== bar && bar.contains(node)) || node.closest(nonContent);
    }
    function refreshTargets() {
      const next = new Set();
      for (const item of card.querySelectorAll(textBlocks + ',div,span,' + equations)) {
        if (item.matches(equations)) {
          if (!excluded(item) && !item.parentElement.closest(equations)) next.add(item);
          continue;
        }
        if (excluded(item) || item.closest(equations) || !item.textContent.trim()) continue;
        if (item.matches(textBlocks)) {
          next.add(item);
          continue;
        }
        if (item.closest(textBlocks) || item.querySelector(textBlocks + ',div,iframe,' + controls)) continue;
        if (item.matches('span') && next.has(item.parentElement.closest('div,span'))) continue;
        next.add(item);
      }
      let repaint = false;
      for (const item of highlightTargets) {
        if (next.has(item)) continue;
        item.removeAttribute('data-focus-highlighted');
        if (keyboardTargets.delete(item) && !item.hasAttribute('data-equation-preview')) item.removeAttribute('tabindex');
        if (currentItem === item) currentItem = undefined;
        if (sentenceOwners.get(currentSentence) === item) {
          currentSentence = undefined;
          repaint = true;
        }
        for (const sentence of readSentences.keys()) {
          if (sentenceOwners.get(sentence) !== item) continue;
          readSentences.delete(sentence);
          repaint = true;
        }
      }
      highlightTargets.clear();
      for (const item of next) {
        highlightTargets.add(item);
        if (item.hasAttribute('tabindex')) continue;
        item.tabIndex = 0;
        keyboardTargets.add(item);
      }
      sentenceButton.hidden = ![...next].some(item => !item.matches(equations));
      if (repaint) paintSentences();
    }
    function clearSentenceEquations() {
      for (const equation of highlightedEquations) equation.removeAttribute('data-focus-sentence-math');
      highlightedEquations.clear();
    }
    function paintSentenceEquations(sentence, color) {
      for (const equation of sentenceEquations.get(sentence) || []) {
        equation.dataset.focusSentenceMath = color;
        highlightedEquations.add(equation);
      }
    }
    function paintSentences() {
      clearSentenceEquations();
      highlights.delete('nexus-focus-sentence');
      const readGroups = readColors.map(() => []);
      for (const [sentence,color] of readSentences) {
        readGroups[color].push(sentence);
        paintSentenceEquations(sentence,readColors[color]);
      }
      for (const [color,ranges] of readGroups.entries()) {
        const name = readHighlightName(readColors[color]);
        if (ranges.length) highlights.set(name,new view.Highlight(...ranges));
        else highlights.delete(name);
      }
      if (currentSentence) {
        highlights.set('nexus-focus-sentence',new view.Highlight(currentSentence));
        paintSentenceEquations(currentSentence,'current');
      }
    }
    function sentenceRanges(item) {
      if (sentenceCache.has(item)) return sentenceCache.get(item);
      const {SHOW_ELEMENT,SHOW_TEXT,FILTER_ACCEPT,FILTER_SKIP,FILTER_REJECT} = view.NodeFilter;
      const listItem = item.closest('li');
      const walker = doc.createTreeWalker(item,SHOW_ELEMENT | SHOW_TEXT,{
        acceptNode(node) {
          if (node.nodeType === 1) {
            if (node.matches(equations)) return FILTER_ACCEPT;
            if (node.matches(nonContent) || (node.matches('li') && node !== listItem)) return FILTER_REJECT;
            return FILTER_SKIP;
          }
          return node.data && !node.parentElement.closest(equations) ? FILTER_ACCEPT : FILTER_REJECT;
        }
      });
      const parts = [];
      let text = '';
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.nodeType === 1 && node.parentElement.closest(equations)) continue;
        const math = node.nodeType === 1;
        const value = math ? '\uFFFC' : node.data;
        parts.push({node,math,start:text.length,end:text.length+value.length});
        text += value;
      }
      const sentences = [...segments(text)].flatMap(({index,segment}) => {
        const start = index + segment.length - segment.trimStart().length;
        const end = index + segment.trimEnd().length;
        if (end <= start) return [];
        const first = parts.find(part => start < part.end);
        const last = parts.find(part => end <= part.end);
        const range = doc.createRange();
        if (first.math) range.setStartBefore(first.node);
        else range.setStart(first.node,start-first.start);
        if (last.math) range.setEndAfter(last.node);
        else range.setEnd(last.node,end-last.start);
        sentenceOwners.set(range,item);
        sentenceEquations.set(range,parts.filter(part => part.math && start <= part.start && part.start < end)
          .map(part => part.node));
        return [range];
      });
      sentenceCache.set(item,sentences);
      return sentences;
    }
    function markSentence(item,event,keyboard,equation) {
      const sentences = sentenceRanges(item);
      if (!sentences.length) return;
      let selected;
      if (keyboard) {
        selected = sentences[(sentences.indexOf(currentSentence)+1)%sentences.length];
      } else if (equation) {
        selected = sentences.find(range => sentenceEquations.get(range)?.includes(equation));
      } else {
        const caret = doc.caretPositionFromPoint?.(event.clientX,event.clientY);
        const fallback = caret ? null : doc.caretRangeFromPoint?.(event.clientX,event.clientY);
        const node = caret?.offsetNode || fallback?.startContainer;
        const offset = caret?.offset ?? fallback?.startOffset;
        if (node && item.contains(node)) selected = sentences.find(range => range.isPointInRange(node,offset));
        selected ||= sentences.find(range => [...range.getClientRects()].some(rect =>
          event.clientX >= rect.left && event.clientX <= rect.right &&
          event.clientY >= rect.top && event.clientY <= rect.bottom));
      }
      if (!selected) return;
      if (currentSentence && currentSentence !== selected) {
        readSentences.set(currentSentence,nextReadColor);
        nextReadColor = (nextReadColor + 1) % readColors.length;
      }
      readSentences.delete(selected);
      currentSentence = currentSentence === selected && !keyboard ? undefined : selected;
      paintSentences();
    }
    if (canHighlightSentences) {
      style.textContent += 'html body .nexus-focus-titlebar .nexus-focus-sentence[hidden]{display:none!important}' +
        '::highlight(nexus-focus-sentence){background:#fff1a8;color:#132e42}' +
        '[data-focus-sentence-math="current"]{background-color:#fff1a8!important}';
      for (const [color,background] of Object.entries(readPalette)) {
        style.textContent += `::highlight(${readHighlightName(color)}){background:${background};color:#132e42}` +
          `[data-focus-sentence-math="${color}"]{background-color:${background}!important}`;
      }
      bar.insertBefore(sentenceButton,bar.querySelector(':scope>.pane-ink-tools,:scope>.nexus-focus-stretch'));
      sentenceButton.addEventListener('click',() => {
        sentenceMode = !sentenceMode;
        sentenceButton.setAttribute('aria-pressed',String(sentenceMode));
        sentenceButton.style.background = sentenceMode ? '#fff1a8' : '';
        if (sentenceMode) bar.querySelector('.pane-ink-tools > button[data-tool][aria-pressed="true"]')?.click();
        for (const item of highlightTargets) item.removeAttribute('data-focus-highlighted');
        currentItem = undefined;
        currentSentence = undefined;
        readSentences.clear();
        nextReadColor = 0;
        paintSentences();
      });
    }
    const toggleHighlight = event => {
      if (event.defaultPrevented || !card.contains(event.target)) return;
      let equation = event.target.closest(equations);
      for (let outer = equation?.parentElement.closest(equations); outer; outer = outer.parentElement.closest(equations)) {
        equation = outer;
      }
      if (excluded(equation || event.target)) return;
      const keyboard = event.type === 'keydown';
      let item = equation && !sentenceMode ? equation : equation?.parentElement || event.target;
      while (item && item !== card && !highlightTargets.has(item)) item = item.parentElement;
      if (!highlightTargets.has(item)) item = equation;
      if (!highlightTargets.has(item)) return;
      if (keyboard) {
        if ((event.target !== item && event.target !== equation) || event.repeat || !['Enter',' '].includes(event.key)) return;
      } else if (event.button !== 0 || doc.getSelection()?.isCollapsed === false) return;
      if (sentenceMode && item !== equation) {
        if (keyboard || equation?.hasAttribute('data-equation-preview')) event.preventDefault();
        if (equation?.hasAttribute('data-equation-preview')) event.stopPropagation();
        markSentence(item,event,keyboard,equation);
        return;
      }
      const preview = item.hasAttribute('data-equation-preview');
      if (preview && currentItem === item) return;
      if (keyboard || preview) event.preventDefault();
      if (preview) event.stopPropagation();
      if (currentItem === item) {
        currentItem.removeAttribute('data-focus-highlighted');
        currentItem = undefined;
        return;
      }
      currentItem?.setAttribute('data-focus-highlighted','read');
      item.setAttribute('data-focus-highlighted','current');
      currentItem = item;
    };
    refreshTargets();
    let refreshFrame = 0;
    const edited = new Set();
    const contentObserver = new view.MutationObserver(records => {
      for (const {target} of records) {
        const element = target.nodeType === 1 ? target : target.parentElement;
        if (!element || excluded(element) || element.closest(equations)) continue;
        for (let item = element; item && item !== card; item = item.parentElement) {
          if (highlightTargets.has(item)) edited.add(item);
        }
      }
      if (!refreshFrame) refreshFrame = view.requestAnimationFrame(() => {
        refreshFrame = 0;
        for (const item of edited) {
          for (const sentence of sentenceCache.get(item) || []) {
            if (currentSentence === sentence) currentSentence = undefined;
            readSentences.delete(sentence);
          }
          sentenceCache.delete(item);
        }
        if (edited.size && sentenceMode) paintSentences();
        edited.clear();
        refreshTargets();
      });
    });
    contentObserver.observe(card,{childList:true,characterData:true,subtree:true});
    view.addEventListener('click',toggleHighlight,true);
    view.addEventListener('keydown',toggleHighlight,true);
    return () => {
      contentObserver.disconnect();
      view.cancelAnimationFrame(refreshFrame);
      view.removeEventListener('click',toggleHighlight,true);
      sentenceButton.remove();
      highlights?.delete('nexus-focus-sentence');
      for (const color of readColors) highlights?.delete(readHighlightName(color));
      clearSentenceEquations();
      view.removeEventListener('keydown',toggleHighlight,true);
      for (const item of highlightTargets) item.removeAttribute('data-focus-highlighted');
      for (const item of keyboardTargets) {
        if (!item.hasAttribute('data-equation-preview')) item.removeAttribute('tabindex');
      }
      style.remove();
    };
  }

  function materialTitle(card,section) {
    if (section === 'summary') return materialSections.summary;
    const heading = card.querySelector('.compact-material-title,.im-c-problem__heading,h2,h3,h4')?.cloneNode(true);
    heading?.querySelectorAll('details,button,[aria-hidden="true"],[data-reader-skip]').forEach(control => control.remove());
    return heading?.textContent.trim().replace(/\s+/g,' ') || materialSections[section];
  }

  function connectMaterialFocusControls() {
    const frame = document.getElementById('material-frame');
    const panel = document.getElementById('material-content-viewport');
    if (!frame || !panel) return;
    let observedDoc;
    const contentObserver = new MutationObserver(mount);
    const menuButtons = new Map();
    const parked = new Map();
    let pending;
    let pendingTimeout;
    focusSwitchBar = document.createElement('div');
    focusSwitchBar.id = 'nexus-focus-switch-bar';
    focusSwitchBar.setAttribute('popover','manual');
    focusSwitchBar.setAttribute('role','group');
    focusSwitchBar.setAttribute('aria-label','Minimized Focus windows');
    document.body.append(focusSwitchBar);
    const barStyle = document.createElement('style');
    barStyle.textContent = `
      #nexus-focus-switch-bar:popover-open {
        position:fixed;inset:auto auto 12px clamp(10px,5vw,70px);margin:0;box-sizing:border-box;
        display:flex;gap:6px;max-width:min(58vw,620px);overflow:auto;padding:5px;
        border:1px solid #91b7c0;border-radius:8px;background:#e4f3fc;color:#173451;box-shadow:0 4px 14px #132e423b;
      }
      #nexus-focus-switch-bar > div {display:flex;flex:none}
      #nexus-focus-switch-bar button {
        min-height:44px;padding:5px 10px;border:1px solid #91b7c0;background:#fff;color:#173451;
        font:600 15px system-ui;cursor:pointer;white-space:nowrap;
      }
      #nexus-focus-switch-bar button:first-child {border-radius:5px 0 0 5px}
      #nexus-focus-switch-bar button:last-child {border-left:0;border-radius:0 5px 5px 0;min-width:38px}
    `;
    document.head.append(barStyle);

    function lessonIdentity(context) {
      return context?.key ? JSON.stringify([context.source,context.key]) : '';
    }
    function focusCards() {
      return [...new Set([...menuButtons.values()].map(button => materialControlCards.get(button))
        .filter(card => card?.isConnected))];
    }
    function parkedCard(entry) {
      const cards = focusCards();
      if (entry.problem) return cards.find(card => practiceProblemNumber(card) === entry.problem);
      return cards[entry.index];
    }
    function showParkedWindows() {
      if (parked.size && !focusSwitchBar.matches(':popover-open')) focusSwitchBar.showPopover();
      if (!parked.size && focusSwitchBar.matches(':popover-open')) focusSwitchBar.hidePopover();
    }
    function removeParked(entry) {
      entry.tab.remove();
      parked.delete(entry.id);
      showParkedWindows();
    }
    function clearPending() {
      if (!pending) return;
      clearTimeout(pendingTimeout);
      pending.open.disabled = false;
      pending = undefined;
    }
    function parkMaterial(state) {
      const context = window.nexusIllustratedContext?.();
      const lesson = lessonIdentity(context);
      const {material,preferredWidth,preferredHeight,manualTop,manualLeft,alignBelowObjective,pane3Slot} = state;
      // Alternative material and external tools keep the existing minimize behavior.
      if (!lesson || context.view !== 'original' || window.nexusModeAPI?.get().mode !== 'regular' ||
          !materialIsCurrent(material)) return false;
      const {card,section,doc} = material;
      const index = focusCards().indexOf(card);
      if (index < 0) return false;
      const problem = section === 'practice' && practiceProblemNumber(card);
      const id = JSON.stringify([lesson,section,problem ? 'problem-' + problem : index]);
      const label = problem ? 'Practice · Problem ' + problem : material.title;
      const view = doc.defaultView;
      const resume = {preferredWidth,preferredHeight,manualTop,manualLeft,alignBelowObjective,docked:Boolean(pane3Slot),
        writingHeight:card.querySelector(':scope > .nexus-focus-writing-space')?.offsetHeight,
        top:panel.getBoundingClientRect().top,scroll:[view.scrollX,view.scrollY]};
      let entry = parked.get(id);
      if (!entry) {
        const tab = document.createElement('div');
        const open = document.createElement('button');
        const dismiss = document.createElement('button');
        open.type = dismiss.type = 'button';
        open.textContent = label;
        open.setAttribute('aria-label','Restore ' + label);
        dismiss.textContent = '×';
        dismiss.setAttribute('aria-label','Close minimized ' + label);
        tab.append(open,dismiss);
        focusSwitchBar.append(tab);
        entry = {id,index,lesson,section,problem,tab,open};
        parked.set(id,entry);
        open.onclick = () => restoreParked(entry);
        dismiss.onclick = () => {
          if (pending === entry) clearPending();
          removeParked(entry);
          parked.values().next().value?.open.focus({preventScroll:true});
        };
      }
      entry.resume = resume;
      leaveFocus();
      showParkedWindows();
      entry.open.focus({preventScroll:true});
      return true;
    }
    function restoreParked(entry) {
      const context = window.nexusIllustratedContext?.();
      if (lessonIdentity(context) !== entry.lesson) return;
      if (active?.material && !parkMaterial(active)) leaveFocus();
      clearPending();
      pending = entry;
      entry.open.disabled = true;
      pendingTimeout = setTimeout(clearPending,8000);
      if (context.section === entry.section && context.view === 'original' && !frame.dataset.pendingMaterial) {
        restoreInFrame();
      } else if (!window.nexusOpenTeachingSection?.(entry.section)) clearPending();
    }
    function restoreInFrame() {
      if (!pending || frame.hidden || frame.dataset.pendingMaterial ||
          frame.dataset.lessonSection !== pending.section) return;
      const card = parkedCard(pending);
      const trigger = [...menuButtons.values()].find(button => materialControlCards.get(button) === card && card);
      if (trigger) trigger.click();
    }
    window.addEventListener('nexus-illustrated-context',() => {
      const lesson = lessonIdentity(window.nexusIllustratedContext?.());
      if (pending && (pending.lesson !== lesson || pending.section !== frame.dataset.lessonSection)) clearPending();
      for (const entry of parked.values()) if (entry.lesson !== lesson) removeParked(entry);
    });
    new MutationObserver(restoreInFrame).observe(frame,{attributes:true,attributeFilter:['data-pending-material']});

    const workbookPages = document.getElementById('floating-workbook-pages');

    const bookletDefaults = {'Algebra 1|4|3':13,'Algebra 1|4|4':14,'Algebra 1|4|5':15,'Algebra 2|4|5':20,'Algebra 2|4|6':24,'Algebra 2|4|7':28};
    const classPageLabels = {
      'Algebra 2|4|6': {summary:'Page 23', activity:'Pages 21–22', practice:'Pages 23–24'},
      'Algebra 2|4|7': {
        summary:'Page 27', practice:'Page 28',
        activityStarts:{'warm-up':25,carefulwhenyoutakethesquareroot:25,whathappenswhenyousquareeachside:26}
      }
    };
    const bookletStoragePrefix = 'nexus-cool-down-booklet-page-v1|';
    const teacherWorkbookPrefix = 'nexus-teacher-workbook-page-v1|';
    const sharedPages = window.nexusSharedLessonPages;
    function bookletPageNumber(lesson) {
      const shared = sharedPages.get(lesson,'cooldown');
      if (shared !== undefined) return shared ? Number(shared) : bookletDefaults[lesson];
      try {
        const saved = localStorage.getItem(bookletStoragePrefix + lesson);
        if (saved && /^[1-9]\d{0,3}$/.test(saved)) return Number(saved);
      } catch {}
      return bookletDefaults[lesson];
    }
    function installBookletPageEdit(actions,lesson) {
      if (!lesson) return;
      let edit = actions.querySelector(':scope > [data-booklet-page-edit]');
      if (!edit) {
        edit = actions.ownerDocument.createElement('button');
        edit.type = 'button';
        edit.dataset.bookletPageEdit = '';
        edit.dataset.controlIcon = 'P✎';
        edit.title = 'Edit Cool Down booklet page';
        edit.setAttribute('aria-label',edit.title);
        actions.append(edit);
      }
      edit.onclick = async () => {
        const initial = String(bookletPageNumber(lesson) ?? '');
        const raw = window.prompt('Cool Down booklet page number (leave blank to restore the default)',initial);
        if (raw === null) return;
        const value = raw.trim();
        if (value && !/^[1-9]\d{0,3}$/.test(value)) {
          window.alert('Enter a whole page number from 1 to 9999.');
          return;
        }
        if (await sharedPages.save(lesson,'cooldown',value)) mount();
      };
    }


    function syncFloatingPage(doc) {
      document.documentElement.toggleAttribute('data-workbook-page-in-title',
        !frame.hidden && frame.hasAttribute('srcdoc') && Boolean(doc?.querySelector('.nexus-focus-workbook-page')));
    }

    function activityPageLabel(card,starts,fallback,classStarts) {
      if (card.closest('[data-lesson-warm-up]')) {
        const classStart = classStarts?.['warm-up'];
        if (classStart) return 'Page ' + classStart;
        const pages = workbookPages?.dataset.warmupPages;
        return pages ? (/^\d+$/.test(pages) ? 'Page ' : 'Pages ') + pages : '';
      }
      const task = card.querySelector('.lesson-task-title') || card.querySelector('.im-c-card__heading');
      const title = task?.textContent.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'');
      const start = title && (classStarts?.[title] ?? starts?.[title]);
      return start ? 'Page ' + start : (/^Page \d+$/.test(fallback) ? fallback : '');
    }

    function practiceProblemNumber(card) {
      const heading = (card.querySelector('.im-c-problem__heading-title') || card.querySelector('.lesson-task-title'))?.cloneNode(true);
      heading?.querySelectorAll('[data-reader-skip],button,details').forEach(node => node.remove());
      return /^Problem\s+(\d+)(?=\s|For|$)/i.exec(heading?.textContent.trim() || '')?.[1];
    }

    function practicePageLabel(card,starts,fallback) {
      const problem = practiceProblemNumber(card);
      const page = problem && starts?.[Number(problem) - 1];
      return page ? 'Page ' + page : (/^Page \d+$/.test(fallback) ? fallback : '');
    }

    function teacherWorkbookKey(lesson,section,card,doc) {
      if (!/^(Algebra 2|Geometry)\|/.test(lesson || '')) return '';
      let part = '';
      if (section === 'activity' || section === 'practice') {
        if (card.closest('[data-lesson-warm-up]')) part = 'warm-up';
        else if (section === 'practice') part = practiceProblemNumber(card) || '';
        else {
          const title = card.querySelector('.lesson-task-title') || card.querySelector('.im-c-card__heading');
          part = title?.textContent.trim().replace(/\s+/g,' ') || '';
        }
        if (!part) part = 'card-' + [...doc.querySelectorAll(questionCards + ',' + lessonCards)].indexOf(card);
      }
      return teacherWorkbookPrefix + JSON.stringify([lesson,section,part]);
    }

    const pageBadgeStyle = 'display:inline-block!important;margin-inline-start:.5em!important;' +
      'padding:.15em .4em!important;border:1px solid var(--site-border,#91b7c0)!important;' +
      'border-radius:3px!important;background:var(--site-surface,#fff)!important;' +
      'font:inherit!important;vertical-align:middle!important;white-space:nowrap!important';

    function updateTeacherWorkbookBadge(heading,printedBadge,storageKey) {
      let button = heading.querySelector(':scope > [data-teacher-workbook-edit]');
      if (!storageKey) {
        button?.remove();
        return;
      }
      if (!button) {
        button = heading.ownerDocument.createElement('button');
        button.type = 'button';
        button.dataset.teacherWorkbookEdit = '';
        button.setAttribute('data-reader-skip','');
        button.style.cssText = pageBadgeStyle + ';color:inherit;cursor:pointer;width:auto!important;max-width:none!important';
        heading.append(button);
      }
      if (printedBadge && button.previousElementSibling !== printedBadge) printedBadge.after(button);
      const [lesson,section,part] = JSON.parse(storageKey.slice(teacherWorkbookPrefix.length));
      const field = 'workbook:' + section + ':' + part;
      let value = sharedPages.get(lesson,field);
      if (value === undefined) {
        try { value = localStorage.getItem(storageKey) || ''; } catch { value = ''; }
      }
      const label = value ? 'WB# ' + value : 'WB#';
      if (button.textContent !== label) button.textContent = label;
      button.title = 'Edit teacher-made workbook page';
      button.setAttribute('aria-label',label + ' — ' + button.title);
      button.onclick = () => openTeacherWorkbookEditor(button,lesson,field,value);
    }

    function openTeacherWorkbookEditor(button,lesson,field,value) {
      const dialog = document.createElement('dialog');
      dialog.className = 'nexus-workbook-page-editor';
      dialog.setAttribute('aria-labelledby','nexus-workbook-page-title');
      dialog.innerHTML = `
        <style>
          .nexus-workbook-page-editor {
            box-sizing:border-box;width:min(420px,calc(100% - 32px));max-height:calc(100% - 32px);
            margin:auto;padding:20px;border:1px solid #91b7c0;border-radius:10px;
            background:#fff;color:#173451;box-shadow:0 10px 35px #17345155;font:16px/1.4 system-ui,sans-serif;
          }
          .nexus-workbook-page-editor::backdrop {background:#102b4566}
          .nexus-workbook-page-editor h2 {margin:0 0 12px;font-size:1.2rem;color:inherit}
          .nexus-workbook-page-editor label {display:block;margin-bottom:5px}
          .nexus-workbook-page-field {display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}
          .nexus-workbook-page-editor [data-insert-dash] {min-width:44px}
          .nexus-workbook-page-editor input {
            box-sizing:border-box;width:100%;min-height:44px;padding:8px;
            border:1px solid #739da8;border-radius:5px;color:inherit;background:#fff;font:inherit;
          }
          .nexus-workbook-page-editor p {margin:8px 0 0}
          .nexus-workbook-page-editor [role="alert"] {color:#a32727}
          .nexus-workbook-page-editor footer {display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
          .nexus-workbook-page-editor button {
            min-height:44px;padding:6px 14px;border:1px solid #739da8;border-radius:5px;
            background:#eaf6fa;color:#173451;font:inherit;cursor:pointer;
          }
          .nexus-workbook-page-editor button[type="submit"] {background:#173451;color:white}
        </style>
        <form novalidate>
          <h2 id="nexus-workbook-page-title">Teacher-made workbook</h2>
          <label for="nexus-workbook-page-input">Page number or range</label>
          <div class="nexus-workbook-page-field">
            <input id="nexus-workbook-page-input" inputmode="numeric" autocomplete="off"
              aria-describedby="nexus-workbook-page-hint nexus-workbook-page-error" autofocus>
            <button type="button" data-insert-dash aria-label="Insert a dash for a page range">-</button>
          </div>
          <p id="nexus-workbook-page-hint">Enter a page like 70 or a range like 70-71. Leave blank to clear.</p>
          <p id="nexus-workbook-page-error" role="alert" hidden></p>
          <footer><button type="button" data-cancel>Cancel</button><button type="submit">Save</button></footer>
        </form>`;
      const form = dialog.querySelector('form');
      const input = form.querySelector('input');
      const error = form.querySelector('[role="alert"]');
      input.value = value;
      form.querySelector('[data-insert-dash]').onclick = () => {
        const {selectionStart,selectionEnd} = input;
        input.setRangeText('-',selectionStart,selectionEnd,'end');
        input.focus({preventScroll:true});
      };
      form.querySelector('[data-cancel]').onclick = () => dialog.close();
      dialog.addEventListener('close',() => {
        dialog.remove();
        if (button.isConnected) button.focus({preventScroll:true});
      });
      form.addEventListener('submit',async event => {
        event.preventDefault();
        const next = input.value.trim().replace(/\s*[-–—]\s*/g,'-');
        const pages = /^([1-9]\d{0,3})(?:-([1-9]\d{0,3}))?$/.exec(next);
        if (next && (!pages || (pages[2] && Number(pages[2]) < Number(pages[1])))) {
          input.setAttribute('aria-invalid','true');
          error.hidden = false;
          error.textContent = 'Enter a page from 1 to 9999 or a range in page order, like 70-71.';
          input.focus();
          return;
        }
        input.removeAttribute('aria-invalid');
        if (await sharedPages.save(lesson,field,next)) {
          dialog.close();
          mount();
        }
      });
      document.body.append(dialog);
      dialog.showModal();
      input.select();
    }

    function updatePageBadge(bar,label,teacherWorkbook) {
      const heading = bar.querySelector(':scope > :is(strong,h1,h2,h3,h4,.im-c-problem__heading-title,.im-c-card__heading-title)') || bar;
      let badge = heading.querySelector(':scope > .nexus-focus-workbook-page');
      if (!label) {
        badge?.remove();
        updateTeacherWorkbookBadge(heading,null,teacherWorkbook);
        return;
      }
      if (!badge) {
        badge = heading.ownerDocument.createElement('span');
        badge.className = 'nexus-focus-workbook-page';
        badge.setAttribute('data-reader-skip','');
        // Some lesson views copy the title without the original stylesheet.
        badge.style.cssText = pageBadgeStyle;
        heading.append(badge);
      }
      if (badge.textContent !== label) badge.textContent = label;
      updateTeacherWorkbookBadge(heading,badge,teacherWorkbook);
    }

    function install(actions,card,section,doc,pageLabel,lesson) {
      const menu = actions.parentElement;
      const bar = menu.parentElement;
      const titleBar = card.querySelector('.compact-material-title');
      const teacherWorkbook = teacherWorkbookKey(lesson,section,card,doc);
      if (titleBar) updatePageBadge(titleBar,pageLabel,teacherWorkbook);
      else if (bar.matches('header,.im-c-card-heading,.im-c-problem__heading,.im-c-problem__heading-title')) {
        updatePageBadge(bar,pageLabel,teacherWorkbook);
      }
      const existing = menuButtons.get(menu);
      if (existing) {
        materialControlCards.set(existing,card);
        if (menu.previousElementSibling !== existing) menu.before(existing);
        return;
      }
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
        const cardButton = currentCard.contains(button) ? button :
          [...currentCard.querySelectorAll('[data-material-focus-toggle]')]
            .find(control => materialControlCards.get(control) === currentCard) || button;
        // Practice can expose two Focus controls, but only the inner title stays visible.
        const bar = cardButton.parentElement;
        const material = {frame,card:currentCard,doc,section,trigger:button,button:cardButton,bar,
          title:materialTitle(currentCard,section),park:parkMaterial};
        if (!materialIsCurrent(material)) return;
        if (actions.matches(':popover-open')) actions.hidePopover();
        menu.open = false;
        if (focused?.material?.card === currentCard) leaveFocus();
        else {
          const entry = pending?.section === section && parkedCard(pending) === currentCard ? pending : null;
          clearPending();
          if (entry) removeParked(entry);
          focused = {panel,material,resume:entry?.resume};
          sync();
        }
      });
      menuButtons.set(menu,button);
      menu.before(button);
    }

    function mount() {
      const doc = frame.contentDocument;
      const section = frame.dataset.lessonSection;
      if (doc !== observedDoc) {
        contentObserver.disconnect();
        menuButtons.clear();
        observedDoc = doc;
        if (doc?.body) {
          const style = doc.createElement('style');
          style.textContent = `
            html body button[data-material-focus-toggle] {
              display:inline-grid;place-items:center;order:3;flex:none;
              width:44px;height:44px;min-width:44px;box-sizing:border-box;
              margin-inline-start:auto;padding:6px;border:1px solid var(--site-accent,#377fa9);
              border-radius:6px;background:var(--site-tint,#e2f2fc);color:var(--site-ink,#173451);
              cursor:pointer;
            }
            html body button[data-material-focus-toggle] + .heading-controls-menu {
              margin-inline-start:0!important;
            }
            button[data-material-focus-toggle][aria-pressed="true"] {
              outline:2px solid var(--site-accent,#377fa9);
            }
            html body .lesson .compact-material-title.compact-material-title {
              flex-wrap:nowrap!important;overflow-x:auto!important;scrollbar-width:thin;
            }
            html body .lesson .compact-material-title.compact-material-title > strong {
              flex:none!important;white-space:nowrap!important;
            }
            html body .lesson .compact-material-title.compact-material-title > .pane-ink-tools {
              flex:none!important;flex-wrap:nowrap!important;max-inline-size:none!important;
            }
            html body .lesson .nexus-worked-example-heading {
              margin:.6em 0 .25em;
              font-size:clamp(18px,3.5vw,25px);font-weight:700;line-height:1.3;
            }
            .nexus-worked-example-heading > mark {
              display:inline-block;padding:.15em .45em;border-radius:4px;
              background:#fff1a8;color:#173451;
            }
          `;
          doc.head.append(style);
          contentObserver.observe(doc.body,{childList:true,subtree:true});
        }
      }
      for (const [menu,button] of menuButtons) {
        if (menu.isConnected) continue;
        button.remove();
        menuButtons.delete(menu);
      }
      if (focused?.material && !materialIsCurrent(focused.material)) schedule();
      if (!materialSections[section] || !doc?.body) {
        syncFloatingPage(null);
        return;
      }

      const pageIndex = Object.keys(materialSections).indexOf(section);
      const pageText = workbookPages?.querySelector(
        '[data-objective-page="' + pageIndex + '"] .objective-phase-page-text'
      )?.textContent.trim();
      const workbookLesson = workbookPages?.dataset.workbookLesson;
      const classPages = classPageLabels[workbookLesson];
      const classPage = classPages?.[section];
      const bookletNumber = section === 'cooldown' ? bookletPageNumber(workbookLesson) : undefined;
      const bookletPage = bookletNumber ? 'Page ' + bookletNumber + ' (Booklet)' : '(Booklet)';
      const pageLabel = section === 'cooldown' ? bookletPage : classPage || (/\d/.test(pageText || '') ? pageText : '');
      const starts = window.nexusWorkbookStarts?.[workbookLesson];

      if (section === 'summary') {
        const overview = doc.getElementById('student-lesson-summary');
        const card = overview?.querySelector('.section-question-card') || overview;
        const actions = card?.querySelector('.heading-controls-panel');
        if (actions) install(actions,card,section,doc,pageLabel,workbookLesson);
        // Book View moves the heading into its pages, which still belong to this card.
        if (card && !card.querySelector('.nexus-worked-example-heading')) {
          const title = actions?.parentElement.parentElement ||
            card.querySelector('.compact-material-title,.im-c-card-heading,header');
          if (title && title !== card && card.contains(title)) {
            let row = title;
            while (row.parentElement !== card) row = row.parentElement;
            const heading = doc.createElement('h3');
            heading.className = 'nexus-worked-example-heading';
            heading.setAttribute('data-reader-skip','');
            const label = doc.createElement('mark');
            label.textContent = 'Worked Example';
            heading.append(label);
            row.after(heading);
          }
        }
        syncFloatingPage(doc);
        restoreInFrame();
        return;
      }

      for (const actions of doc.querySelectorAll('.heading-controls-panel')) {
        if (actions.closest('details.teacher-answers')) continue;
        const owner = actions.closest(questionCards + ',' + lessonCards);
        if (!owner) continue;
        const card = owner.matches(questionCards) ? owner : owner.querySelector(questionCards) || owner;
        let label = pageLabel;
        if (section === 'activity' && (!classPage || card.closest('[data-lesson-warm-up]'))) {
          label = activityPageLabel(card,starts?.activity,pageLabel,classPages?.activityStarts);
        } else if (section === 'practice' && !classPage) {
          label = practicePageLabel(card,starts?.practice,pageLabel);
        }
        if (section === 'cooldown') installBookletPageEdit(actions,workbookLesson);
        install(actions,card,section,doc,label,workbookLesson);
      }
      syncFloatingPage(doc);
      restoreInFrame();
    }

    window.addEventListener('storage',event => {
      if (event.key?.startsWith(bookletStoragePrefix) || event.key?.startsWith(teacherWorkbookPrefix)) mount();
    });
    window.addEventListener('nexus-shared-pages-changed',event => {
      if (event.detail === workbookPages?.dataset.workbookLesson) mount();
    });
    frame.addEventListener('load',mount);
    new MutationObserver(mount).observe(frame,{attributes:true,attributeFilter:['data-lesson-section','hidden','srcdoc']});
    if (workbookPages) new MutationObserver(mount).observe(workbookPages,{
      childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-workbook-lesson','data-warmup-pages']
    });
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
