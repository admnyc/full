
(() => {
  'use strict';

  const catalog = window.NexusIllustratedLessons;
  const framingByLesson = window.NexusOverviewFraming;
  const frame = document.getElementById('material-frame');
  const materials = document.getElementById('materials-dialog');
  if (!catalog || !frame || !materials) return;

  const labels = ['Graph & Model', 'Infographic'];
  const icons = [
    '<path d="M3 20v-5m5 5v-8m5 8v-5m5 5V9M3 10l6-5 5 4 7-7m-5 0h5v5"/>',
    '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m3 17 5-5 4 4 4-5 5 6"/>'
  ];
  const visualRoot = new URL('../', document.currentScript.src);
  const investmentLesson = 'Algebra 2|3|11';
  const clareSavingsLesson = 'Algebra 1|4|3';
  const clareSavingsScaffold = `
    <details class="nexus-inequality-structure">
      <summary>Three Parts of the Inequality</summary>
      <dl>
        <div><dt>Fixed Amount</dt><dd><strong>$48</strong>What Clare already has.</dd></div>
        <div><dt>Variable Amount</dt><dd><strong>$5 × w</strong>What Clare saves over <em>w</em> weeks.</dd></div>
        <div><dt>Target Amount</dt><dd><strong>$130</strong>What Clare needs for the system.</dd></div>
      </dl>
      <p>What symbol shows that Clare’s total savings must be at least $130?</p>
    </details>`;
  const applyQuestions = {
    [investmentLesson]: 'Both banks get the same $200 each year. Before you calculate, which bank will reach $10,000 first? Which deposits will contribute most to the difference, and why?',
    'Algebra 2|3|10': 'Views rise by 15% each day. How could you find the week’s total without adding each day separately? What would your first term represent?'
  };
  const defaultApplyQuestion = 'What can you reuse from today’s lesson, and what do you need to change? Point to a detail in the problem that supports your choice.';
  const passageVisuals = {
    'Algebra 2|3|11|activity': {
      match: /Some Interesting Sums/i,
      title: 'Some Interesting Sums',
      path: 'visuals/algebra-2/unit-03/lesson-11-interesting-sums',
      kind: 'Graph of finite partial sums',
      topic: 'Compare the 50-term sums',
      formula: 'Sₙ = a(1 − rⁿ)/(1 − r), with r = ½',
      insight: 'Starting at ½ gives 1 − 2⁻⁵⁰ ≈ 1. Starting at 1 gives 2 − 2⁻⁴⁹ ≈ 2.',
      legend: [], rows: []
    },
    'Algebra 2|3|10|practice': {
      match: /online video got 500 views/i,
      title: 'Problem 1 · First-week video views',
      path: 'visuals/algebra-2/unit-03/lesson-10-video-views',
      kind: 'Bar chart of modeled daily views',
      topic: 'Add the views from seven days',
      formula: 'S₇ = 500(1.15⁷ − 1)/(1.15 − 1) ≈ 5,533.40',
      insight: 'Day 1 is the starting term. Six increases give seven terms and about 5,533 total views.',
      legend: [], rows: []
    }
  };
  const geometricSum = `
    <p>When each term is multiplied by the same factor, use the geometric sum formula to add the first <em>n</em> terms in one step.</p>
    <div class="nexus-geometric-formula"><math aria-label="S sub n equals a times the fraction r to the n minus one over r minus one, for r not equal to one">
      <msub><mi>S</mi><mi>n</mi></msub><mo>=</mo><mi>a</mi>
      <mfrac><mrow><msup><mi>r</mi><mi>n</mi></msup><mo>−</mo><mn>1</mn></mrow><mrow><mi>r</mi><mo>−</mo><mn>1</mn></mrow></mfrac>
      <mspace width="1em"/><mo>(</mo><mi>r</mi><mo>≠</mo><mn>1</mn><mo>)</mo>
    </math></div>
    <p><em>a</em> is the first term, <em>r</em> is the common ratio, and <em>n</em> is the number of terms. If <em>r</em> = 1, the sum is <em>na</em>.</p>`;
  const phaseCards = {
    summary: ['prompt', 'question', 'goal'],
    activity: ['question', 'understanding'],
    practice: ['apply', 'understanding'],
    cooldown: ['goal', 'check']
  };
  const cardControls = {
    prompt: ['Learning Goal Prompt', '<path d="M4 4h16v12H9l-5 4zM8 8h8m-8 4h5"/>'],
    goal: ['Learning Goal', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'],
    question: ['Essential Question', '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a2.9 2.9 0 0 1 5.8 0c0 2-2.9 2.1-2.9 4m0 3.4h.01"/>'],
    apply: ['Apply & Extend Question', '<path d="M4 4h16v12H9l-5 4zm5 4a3 3 0 0 1 6 0c0 1.5-3 1.7-3 3m0 2h.01"/>'],
    understanding: ['Enduring Understanding', '<path d="M9 18h6m-5 3h4m-5-6c0-2-3-2.8-3-6a6 6 0 0 1 12 0c0 3.2-3 4-3 6Z"/>'],
    check: ['Learning Check', '<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2m-6 8 2 2 4-4"/>']
  };
  const revealed = new Set();
  const revealButtons = new Map();
  let framing, displayedFraming, revealControls;
  let context;
  const openVisuals = new Map();
  let visualSequence = 0;
  const drawing = new Map();
  const revealKey = () => [context.source, context.key, context.section].join('|');
  const revealLayouts = {summary: '|goal-below-question', practice: '|apply-question-first', cooldown: '|check-first'};
  const currentRevealKey = () => revealKey() + (revealLayouts[context.section] || '');

  const control = (text, name, doc = document) => {
    const button = doc.createElement('button');
    button.type = 'button';
    button.title = name;
    button.setAttribute('aria-label', name);
    button.textContent = text;
    return button;
  };
  function iconButton(index, doc = document) {
    const button = control('', labels[index], doc);
    button.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[index] + '</svg>';
    return button;
  }
  const actionsByMenu = new Map();

  function visualForMenu(menu) {
    if (context?.section === 'summary') return catalog[context.id];
    const record = passageVisuals[context?.id + '|' + context?.section];
    if (!record) return;
    const passage = menu.closest('.im-c-card--problem,.im-c-card--lesson');
    if (passage && record.match.test(passage.textContent)) return record;
  }

  function syncActions(menu, buttons) {
    const record = visualForMenu(menu);
    for (const [index, button] of buttons.entries()) {
      button.hidden = !record;
      const expanded = String(Boolean(record && openVisuals.has(visualKey(record, index))));
      if (button.getAttribute('aria-expanded') !== expanded) button.setAttribute('aria-expanded', expanded);
    }
  }

  function mountActions(menu) {
    if (!menu || !visualForMenu(menu)) return;
    let buttons = actionsByMenu.get(menu);
    if (!buttons) {
      buttons = labels.map((_, index) => {
        const button = iconButton(index, menu.ownerDocument);
        button.className = 'illustrated-material-action';
        button.dataset.controlIcon = index === 0 ? '▥' : '▧';
        button.onclick = () => {
          const record = visualForMenu(menu);
          if (!record) return;
          const detailsMenu = menu.closest('details');
          if (detailsMenu) detailsMenu.open = false;
          const existing = openVisuals.get(visualKey(record, index));
          if (existing) { existing.close(); return; }
          const panel = openVisual(record, index, button);
          if (menu.ownerDocument === document) button.setAttribute('aria-controls', panel.id);
        };
        return button;
      });
      actionsByMenu.set(menu, buttons);
    }
    syncActions(menu, buttons);
    for (const button of buttons) {
      if (button.parentElement !== menu) menu.append(button);
    }
  }

  function syncMenus() {
    for (const [menu, buttons] of actionsByMenu) {
      const oldFrame = menu.ownerDocument !== document && menu.ownerDocument !== frame.contentDocument;
      if (!menu.isConnected || oldFrame) actionsByMenu.delete(menu);
      else syncActions(menu, buttons);
    }
  }

  function selectContext() {
    const next = window.nexusIllustratedContext?.();
    if (!next) return;
    const id = next.lessonKey;
    const lessonChanged = id !== context?.id || next.key !== context?.key || next.source !== context?.source;
    const phaseChanged = next.section !== context?.section;
    if (lessonChanged || phaseChanged) {
      for (const review of document.querySelectorAll('.lesson-graph-review[open]')) review.close();
      for (const visual of openVisuals.values()) visual.close(false);
      revealed.clear();
      if (next.section === 'summary') revealed.add('prompt');
      if (phaseCards[next.section]?.includes('question')) revealed.add('question');
      if (next.section === 'practice') revealed.add('apply');
      if (next.section === 'cooldown') revealed.add('check');
      window.hideNexusLearningCheck?.();
      window.restoreNexusColumnPopouts?.();
      if (framing) framing.scrollTop = 0;
    }
    context = {id, key: next.key, source: next.source, section: next.section};
    if (lessonChanged || phaseChanged) {
      // Reset prompt visibility and close the scaffold when the lesson or phase changes.
      revealed.clear();
      const overviewScaffold = context.id === clareSavingsLesson && context.section === 'summary';
      for (const id of availableCards()) {
        if (id !== 'goal' && !(overviewScaffold && id === 'understanding')) revealed.add(id);
      }
      framing?.querySelectorAll('.nexus-inequality-structure[open]').forEach(tab => tab.open = false);
    }
    mountActions(document.querySelector('#overview-heading-controls .heading-controls-panel'));
    syncMenus();
    syncFraming();
    if ((lessonChanged || phaseChanged) && revealed.has('check')) {
      window.showNexusLearningCheck?.();
      window.revealNexusLessonPopout?.(document.getElementById('nexus-framing-check'));
    }
  }

  function availableCards() {
    if (!framingByLesson?.[context?.id]) return [];
    if (context.id === clareSavingsLesson && context.section === 'summary') {
      return [...phaseCards.summary, 'understanding'];
    }
    return phaseCards[context.section] || [];
  }

  function mountRevealControls(rail, materialsMenu) {
    if (!rail) return;
    if (!revealControls) {
      revealControls = document.createElement('div');
      revealControls.className = 'nexus-reveal-controls';
      revealControls.setAttribute('role', 'group');
      revealControls.setAttribute('aria-label', 'Reveal lesson cards');
      for (const [id, [name, path]] of Object.entries(cardControls)) {
        const button = control('', 'Show ' + name);
        button.className = 'nexus-reveal-button';
        button.dataset.revealCard = id;
        button.setAttribute('aria-controls', 'nexus-framing-' + id);
        button.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
        button.onclick = () => toggleCard(id);
        revealControls.append(button);
        revealButtons.set(id, button);
      }
    }
    if (materialsMenu && materialsMenu.nextElementSibling !== revealControls) {
      materialsMenu.after(revealControls);
    } else if (revealControls.parentElement !== rail) {
      rail.append(revealControls);
    }
    syncRevealControls();
    if (framing) window.installNexusColumnNavigation?.(framing);
  }

  function syncRevealControls() {
    const available = availableCards();
    for (const [id, button] of revealButtons) {
      button.hidden = !available.includes(id);
      const expanded = revealed.has(id);
      button.setAttribute('aria-expanded', String(expanded));
      button.title = (expanded ? 'Hide ' : 'Show ') + cardControls[id][0];
      button.setAttribute('aria-label', button.title);
    }
    if (revealControls) revealControls.hidden = !available.length;
    for (const id of ['open-learning-goal', 'open-essential-question', 'open-enduring-understanding']) {
      const duplicate = document.getElementById(id);
      if (duplicate && duplicate.hidden !== Boolean(available.length)) duplicate.hidden = Boolean(available.length);
    }
  }

  function toggleCard(id) {
    if (!availableCards().includes(id)) return;
    const opening = !revealed.has(id);
    if (opening) {
      revealed.add(id);
    } else {
      revealed.delete(id);
    }
    window.nexusWriteDay('reveals', currentRevealKey(), [...revealed]);
    syncFraming();
    if (opening) {
      window.bringNexusCardsForward?.();
      window.revealNexusLessonPopout?.(document.getElementById('nexus-framing-' + id));
    }
    else if (!revealed.size) window.restoreNexusColumnPopouts?.();
    if (id === 'check') {
      if (opening) window.showNexusLearningCheck?.();
      else window.hideNexusLearningCheck?.();
    }
  }

  function syncFraming() {
    const available = availableCards();
    const active = available.length > 0;
    if (!framing) {
      framing = document.createElement('aside');
      framing.id = 'nexus-overview-framing';
      framing.setAttribute('aria-label', 'Lesson cards');
      framing.innerHTML = `
        <section id="nexus-framing-prompt" class="nexus-framing-prompt" hidden><h3>What is today's learning goal?</h3><p>Identify key words, and ideas.</p></section>
        <section id="nexus-framing-question" class="nexus-framing-question" hidden><h3>Essential Question</h3><p></p></section>
        <section id="nexus-framing-apply" class="nexus-framing-apply" hidden><h3>Apply &amp; Extend Question</h3><p></p></section>
        <section id="nexus-framing-goal" class="nexus-framing-goal" hidden><h3>Learning Goal</h3><p></p></section>
        <section id="nexus-framing-understanding" class="nexus-framing-understanding" hidden><h3>Enduring Understanding</h3><div></div></section>
        <div id="nexus-framing-check" hidden></div>`;
      document.getElementById('material-content-viewport').append(framing);
    }
    const cards = framingByLesson?.[context.id];
    if (active && displayedFraming !== cards) {
      document.querySelector('.nexus-framing-goal p').textContent = 'I can ' + cards.goal[0].toLowerCase() + cards.goal.slice(1);
      document.querySelector('.nexus-framing-question p').textContent = cards.question;
      document.querySelector('.nexus-framing-apply p').textContent = applyQuestions[context.id] || defaultApplyQuestion;
      const takeaway = document.querySelector('.nexus-framing-understanding div');
      if (context.id === investmentLesson) {
        takeaway.innerHTML = geometricSum;
      } else {
        const explanation = document.createElement('p');
        explanation.textContent = cards.understanding;
        if (context.id === clareSavingsLesson) {
          const rule = document.createElement('details');
          rule.className = 'nexus-inequality-structure';
          const label = document.createElement('summary');
          label.textContent = 'Multiplying by a Negative';
          rule.append(label, explanation);
          takeaway.replaceChildren(rule);
          takeaway.insertAdjacentHTML('beforeend', clareSavingsScaffold);
        } else {
          takeaway.replaceChildren(explanation);
        }
      }
      displayedFraming = cards;
    }
    const hasPopouts = Boolean(framing.querySelector('[data-lesson-dock]:not([hidden]):not(dialog:not([open]))'));
    materials.classList.toggle('nexus-overview-columns', active || hasPopouts);
    if (framing) {
      framing.hidden = !active && !hasPopouts;
      framing.tabIndex = framing.hidden ? -1 : 0;
      for (const id of Object.keys(cardControls)) {
        const card = document.getElementById('nexus-framing-' + id);
        const show = available.includes(id) && revealed.has(id);
        const opening = show && (card.hidden || !card.style.order);
        if (!show && card.hasAttribute('data-framing-expanded')) card.querySelector('.lesson-popout-expand')?.click();
        card.hidden = !show;
        if (show && context.section === 'summary' && ['prompt','question','goal'].includes(id)) {
          card.style.order = String(phaseCards.summary.indexOf(id) - phaseCards.summary.length);
        } else if (show && (id === 'prompt' || id === 'apply')) card.style.order = '-1';
        else if (show) window.orderNexusLessonPopout?.(card, opening);
        if (show && id !== 'check') window.prepareNexusFramingCard?.(card, () => toggleCard(id));
      }
    }
    window.refreshNexusColumnNavigation?.();
    syncRevealControls();
    syncLessonColumn();
  }

  function syncLessonColumn() {
    const doc = frame.contentDocument;
    if (!doc?.head) return;
    let style = doc.getElementById('nexus-single-lesson-column');
    if (!materials.classList.contains('nexus-overview-columns')) {
      style?.remove();
      return;
    }
    if (style) return;
    style = doc.createElement('style');
    style.id = 'nexus-single-lesson-column';
    style.textContent = `
      html body main.lesson.lesson :is(.lesson-resizable-split,.section-question-grid,.practice-answer-layout):is(.lesson-resizable-split,.section-question-grid,.practice-answer-layout) {
        grid-template-columns:minmax(0,1fr)!important;
        gap:12px!important;
      }
      html body main.lesson .lesson-split-divider { display:none!important; }
      html body main.lesson :is(.section-question-grid,.practice-answer-layout)>.section-question-card {
        grid-column:1/-1!important;
        width:100%!important;
        max-width:none!important;
        box-sizing:border-box!important;
      }
      html body main.lesson :is(.lesson-resizable-split,.practice-answer-layout)>details.teacher-answers {
        grid-column:1!important;
        grid-row:2!important;
      }
      html body main.lesson :is(p,li,.section-question-card) { overflow-wrap:anywhere; }
    `;
    doc.head.append(style);
  }

  const visualKey = (lesson, mode) => lesson.path + '|' + mode;

  function openVisual(lesson, mode, trigger) {
    const key = visualKey(lesson, mode);
    let visual = openVisuals.get(key);
    if (visual) {
      window.revealNexusLessonPopout?.(visual.panel);
      return visual.panel;
    }
    visual = createVisual(lesson, mode, trigger);
    openVisuals.set(key, visual);
    visual.open();
    return visual.panel;
  }

  function createVisual(lesson, mode, lastTrigger) {
    let panel, stage, surface, image, canvas, status, details;
    let inset = 1, layout = 'column', tool = 'move', activeStroke;
    let resizeQueued = false, restore, fillPane, fullscreen;
    let requestedImage = 0, surfaceObserver, boundsObserver;

    function setZoom(scale) {
      inset = Math.max(.75, Math.min(4, scale));
      surface.style.setProperty('--illustrated-zoom', inset * 100 + '%');
      surface.classList.toggle('illustrated-zoomed', inset > 1);
      panel.querySelector('[data-illustrated-zoom-level]').textContent = Math.round(inset * 100) + '%';
      if (inset === 1) stage.scrollTo(0, 0);
      requestAnimationFrame(resizeInk);
    }

    function updateControls() {
      syncMenus();
      if (!panel) return;
      for (const button of panel.querySelectorAll('[data-visual-mode]')) {
        button.setAttribute('aria-pressed', String(Number(button.dataset.visualMode) === mode));
      }
    }

    function showDetails() {
      details.replaceChildren();
      if (mode !== 0) return;
      for (const [tag, value] of [['h3', lesson.topic], ['p', lesson.formula], ['p', lesson.insight]]) {
        const element = document.createElement(tag);
        const investmentFormula = value === lesson.formula && lesson.path === 'visuals/algebra-2/unit-03/lesson-11';
        if (investmentFormula) {
          for (const match of value.matchAll(/(Sₙ = | = )(\$\d+ × )\(([^)]+)\)\/([\d.]+)/g)) {
            const [, lead, factor, numerator, denominator] = match;
            const row = document.createElement('span');
            row.className = 'illustrated-formula-row';
            const math = document.createElementNS('http://www.w3.org/1998/Math/MathML', 'math');
            math.setAttribute('aria-label', lead + factor + '(' + numerator + ') divided by ' + denominator);
            const fraction = document.createElementNS(math.namespaceURI, 'mfrac');
            for (const text of [numerator, denominator]) {
              const part = document.createElementNS(math.namespaceURI, 'mtext');
              part.textContent = text;
              fraction.append(part);
            }
            math.append(fraction);
            row.append(lead.trimStart() + factor, math);
            element.append(row);
          }
        }
        if (!element.childNodes.length) element.textContent = value;
        details.append(element);
      }
      if (lesson.legend.length) {
        const key = document.createElement('ul');
        key.className = 'illustrated-key';
        for (const [i, label] of lesson.legend.entries()) {
          const item = document.createElement('li');
          const sample = document.createElement('span');
          sample.style.background = ['#1266ba','#0e825c','#a13f9a','#ca5a11','#4f46ae','#047a90'][i % 6];
          item.append(sample, label);
          key.append(item);
        }
        details.append(key);
      }
      if (lesson.rows.length) {
        const table = document.createElement('table');
        const heading = table.createTHead().insertRow();
        for (const name of lesson.cols) {
          const cell = document.createElement('th');
          cell.scope = 'col';
          cell.textContent = name;
          heading.append(cell);
        }
        const body = table.createTBody();
        for (const row of lesson.rows) {
          const record = body.insertRow();
          for (const value of row) record.insertCell().textContent = value;
        }
        details.append(table);
      }
    }

    async function showVisual(index, resetZoom = true) {
      const request = ++requestedImage;
      activeStroke = null;
      image?.remove();
      image = null;
      surface.hidden = true;
      surface.dataset.mode = mode;
      status.textContent = 'Loading ' + labels[mode] + '…';
      updateControls();
      showDetails();
      if (resetZoom) setZoom(1);
      const card = new Image();
      card.alt = lesson.title + '. ' + lesson.kind + '. ' + lesson.formula + '. ' + lesson.insight;
      card.src = new URL(lesson.path + (mode === 0 ? '/model.svg' : '/infographic.svg'), visualRoot).href;
      try {
        await card.decode();
        if (request !== requestedImage || panel.hidden) return;
        image = card;
        surface.prepend(card);
        surface.hidden = false;
        status.textContent = '';
        resizeInk();
      } catch {
        if (request !== requestedImage || panel.hidden) return;
        status.textContent = 'This visual could not load. Use ↻ to retry.';
      }
    }

    function open() {
      build();
      panel.hidden = false;
      setLayout('column', false);
      window.raiseClassroomPopout?.(panel);
      showVisual(mode);
    }

    function close(restoreFocus = true) {
      if (!panel || panel.hidden) return;
      requestedImage++;
      activeStroke = null;
      panel.hidden = true;
      const options=panel.querySelector('.illustrated-ink-options');
      if(options&&!options.hidden)panel.querySelector('[aria-label="More visual tools"]').click();
      setLayout('column', false);
      image?.remove();
      image = null;
      details.replaceChildren();
      surface.hidden = true;
      openVisuals.delete(visualKey(lesson, mode));
      boundsObserver.disconnect();
      surfaceObserver.disconnect();
      panel.remove();
      syncMenus();
      if (restoreFocus && lastTrigger?.isConnected) {
        const target = lastTrigger.closest('details')?.querySelector('summary') || lastTrigger;
        target.focus({preventScroll:true});
      }
    }

    function positionPanel() {
      if (!panel || panel.hidden || layout === 'screen' || panel.dataset.userPosition) return;
      if (layout === 'column' && window.dockNexusLessonPopout?.(panel)) return;
      const {left,top,width,height} = window.nexusRightColumnBounds();
      panel.style.setProperty('--visual-left', left + 'px');
      panel.style.setProperty('--visual-top', top + 'px');
      panel.style.setProperty('--visual-width', width + 'px');
      panel.style.setProperty('--visual-height', height + 'px');
    }

    function queuePosition() {
      if (resizeQueued) return;
      resizeQueued = true;
      requestAnimationFrame(() => {
        resizeQueued = false;
        positionPanel();
      });
    }

    function setLayout(next, promote = true) {
      const scroll = [stage.scrollLeft, stage.scrollTop];
      layout = next;
      if(panel.dataset.userPosition){
        delete panel.dataset.userPosition;
        for(const key of ['position','left','top','right','bottom','width','height','max-width','max-height','min-width','min-height','margin','transform','overflow','box-sizing'])panel.style.removeProperty(key);
      }
      panel.classList.toggle('illustrated-fullscreen', next === 'screen');
      panel.toggleAttribute('data-visual-expanded', next !== 'column');
      if (next !== 'column') window.dockNexusLessonPopout?.(panel);
      restore.hidden = next === 'column';
      fillPane.setAttribute('aria-pressed', String(next === 'pane'));
      fillPane.hidden = next === 'pane';
      fullscreen.hidden = next === 'screen';
      if (next !== 'screen') {
        if (document.fullscreenElement === panel) document.exitFullscreen?.().catch(() => {});
        if (panel.matches(':popover-open')) panel.hidePopover();
        panel.removeAttribute('popover');
        positionPanel();
      }
      if (promote) {
        window.raiseClassroomPopout?.(panel);
        (next === 'column' ? fullscreen : restore).focus({preventScroll:true});
      }
      requestAnimationFrame(() => { stage.scrollTo(...scroll); resizeInk(); });
    }

    function enterFullscreen() {
      setLayout('screen');
      // Expand to the physical display when the browser allows the fullscreen API.
      function showViewportFallback() {
        if (panel.hidden || layout !== 'screen') return;
        if (!panel.showPopover) return;
        panel.setAttribute('popover','manual');
        try { panel.showPopover(); }
        catch { panel.removeAttribute('popover'); }
      }
      if (!panel.requestFullscreen) return showViewportFallback();
      panel.requestFullscreen().then(() => {
        if ((panel.hidden || layout !== 'screen') && document.fullscreenElement === panel) {
          document.exitFullscreen().catch(() => {});
        }
      }).catch(showViewportFallback);
    }

    function inkKey() { return lesson.path + '|' + mode; }
    function inkStrokes() {
      const key = inkKey();
      if (!drawing.has(key)) drawing.set(key, window.nexusReadDay('visual-ink', key) || []);
      return drawing.get(key);
    }
    function saveInk() {
      const strokes = inkStrokes();
      window.nexusWriteDay('visual-ink', inkKey(), strokes.length ? strokes : undefined);
    }
    function resizeInk() {
      if (!canvas || surface.hidden) return;
      const rect = surface.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      const w = Math.round(rect.width * ratio);
      const h = Math.round(rect.height * ratio);
      if (!w || !h) return;
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      paintInk();
    }
    function paintInk() {
      if (!canvas || !context) return;
      const ctx = canvas.getContext('2d');
      const {width, height} = canvas;
      ctx.clearRect(0, 0, width, height);
      for (const stroke of inkStrokes()) {
        const p = stroke.points;
        ctx.globalCompositeOperation = stroke.tool === 'erase' ? 'destination-out' : 'source-over';
        ctx.globalAlpha = stroke.tool === 'highlight' ? .34 : 1;
        ctx.strokeStyle = stroke.color;
        ctx.fillStyle = stroke.color;
        ctx.lineWidth = height * (stroke.tool === 'pen' ? .006 : .027);
        ctx.lineJoin = ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p[0][0] * width, p[0][1] * height);
        for (let i = 1; i < p.length - 1; i++) {
          const current = p[i], next = p[i + 1];
          ctx.quadraticCurveTo(current[0] * width, current[1] * height,
            (current[0] + next[0]) * width / 2, (current[1] + next[1]) * height / 2);
        }
        ctx.lineTo(p.at(-1)[0] * width + .01, p.at(-1)[1] * height);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    function addInkInput(color) {
      function point(event, rect) {
        return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height];
      }
      let paintRequest = 0;
      function schedulePaint() {
        if (paintRequest) return;
        paintRequest = requestAnimationFrame(() => {paintRequest = 0; paintInk();});
      }
      canvas.addEventListener('pointerdown', event => {
        if (tool === 'move' || activeStroke || (event.pointerType === 'mouse' && event.button !== 0)) return;
        event.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const stroke = {tool, color:color.value, points:[point(event,rect)]};
        inkStrokes().push(stroke);
        activeStroke = {id:event.pointerId, stroke};
        canvas.setPointerCapture(event.pointerId);
        schedulePaint();
      });
      canvas.addEventListener('pointermove', event => {
        if (activeStroke?.id !== event.pointerId) return;
        const rect = canvas.getBoundingClientRect();
        const events = event.getCoalescedEvents?.() || [];
        for (const sample of events.length ? events : [event]) activeStroke.stroke.points.push(point(sample, rect));
        schedulePaint();
      });
      function stop(event) {
        if (activeStroke?.id !== event.pointerId) return;
        activeStroke = null;
        saveInk();
      }
      for (const event of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(event,stop);
    }

    function build() {
      panel = document.createElement('section');
      panel.id = 'overview-visual-' + (++visualSequence);
      panel.classList.add('prominent-popout','nexus-illustrated-visual');
      panel.hidden = true;
      panel.setAttribute('aria-label',labels[mode] + ' · ' + lesson.title);
      panel.innerHTML = '<header><div class="visual-tabs" role="group" aria-label="Visual mode"></div></header>'
        + '<div class="illustrated-ink-toolbar" role="group" aria-label="Visual annotation and zoom"></div>'
        + '<div class="illustrated-stage"><p class="illustrated-status" role="status"></p><div class="illustrated-surface" hidden><canvas aria-label="Lesson visual ink"></canvas></div><div class="illustrated-details"></div></div>';
      const header = panel.querySelector('header');
      const controls = panel.querySelector('.visual-tabs');
      const toolbar = panel.querySelector('.illustrated-ink-toolbar');
      stage = panel.querySelector('.illustrated-stage');
      surface = panel.querySelector('.illustrated-surface');
      canvas = panel.querySelector('canvas');
      status = panel.querySelector('.illustrated-status');
      details = panel.querySelector('.illustrated-details');
      for (const [index] of labels.entries()) {
        const button = iconButton(index);
        button.dataset.visualMode = index;
        button.onclick = () => openVisual(lesson, index);
        controls.append(button);
      }
      const refresh = control('↻','Reload lesson visual');
      refresh.onclick = () => showVisual(mode, false);
      fillPane = control('▣','Fill Pane 2');
      fillPane.onclick = () => setLayout('pane');
      fullscreen = control('⛶','Expand lesson visual to full screen');
      fullscreen.onclick = enterFullscreen;
      restore = control('↙','Restore lesson visual to column 2');
      restore.onclick = () => setLayout('column');
      const exit = control('×','Close lesson visual');
      exit.onclick = () => close();
      header.append(refresh,fillPane,fullscreen,restore,exit);

      const toolButtons = new Map();
      for (const [name,glyph,title] of [['move','↔','Scroll or pan'],['pen','✎','Pen'],['highlight','▰','Highlighter'],['erase','◩','Eraser']]) {
        const button = control(glyph,title);
        toolButtons.set(name,button);
        button.onclick = () => {
          tool = name;
          activeStroke = null;
          surface.dataset.tool = name;
          for (const [candidate,element] of toolButtons) element.setAttribute('aria-pressed',String(candidate===name));
        };
        toolbar.append(button);
      }
      const color = document.createElement('select');
      color.setAttribute('aria-label','Ink color');
      for (const [label,value] of [['Blue','#0954be'],['Red','#c11930'],['Yellow','#f4c718'],['Green','#087c58'],['Purple','#6a34bb'],['Pink','#d82882'],['Orange','#e77716'],['Black','#152237']]) {
        color.add(new Option(label,value));
      }

      const undo = control('↶','Undo last visual stroke');
      undo.onclick = () => { activeStroke = null; inkStrokes().pop(); saveInk(); paintInk(); };
      const clear = control('Clear','Clear all ink on this visual');
      clear.onclick = () => { activeStroke = null; drawing.set(inkKey(), []); saveInk(); paintInk(); };
      const zoomOut = control('−','Zoom visual out');
      zoomOut.onclick = () => setZoom(inset - .25);
      const fit = control('100%','Reset zoom to fit');
      fit.dataset.illustratedZoomLevel = '';
      fit.onclick = () => setZoom(1);
      const zoomIn = control('+','Zoom visual in');
      zoomIn.onclick = () => setZoom(inset + .25);
      toolbar.append(zoomOut,fit,zoomIn);
      const more=control('⋯','More visual tools');
      more.setAttribute('aria-expanded','false');
      const options=document.createElement('div');
      options.className='illustrated-ink-options';
      options.hidden=true;
      const colorLabel=document.createElement('label');
      colorLabel.append('Ink color',color);
      options.append(colorLabel,undo,clear);
      toolbar.append(more,options);
      function showOptions(show){
        more.setAttribute('aria-expanded',String(show));
        options.hidden=!show;
      }
      more.onclick=()=>showOptions(options.hidden);
      header.append(toolbar);
      color.addEventListener('change',()=>{showOptions(false);more.focus();});
      options.addEventListener('click',event=>{
        if(event.target.closest('button')){showOptions(false);more.focus();}
      });
      panel.addEventListener('keydown',event=>{
        if(event.key==='Escape'&&!options.hidden){showOptions(false);more.focus();}
      });
      panel.addEventListener('pointerdown',event=>{
        if(!options.hidden&&!options.contains(event.target)&&!more.contains(event.target))showOptions(false);
      });
      toolButtons.get('move').click();
      addInkInput(color);
      document.body.append(panel);
      surfaceObserver = new ResizeObserver(resizeInk);
      surfaceObserver.observe(surface);
      boundsObserver = new ResizeObserver(queuePosition);
      boundsObserver.observe(materials);
      boundsObserver.observe(frame);
    }

    return {
      get panel() { return panel; },
      open, close, queuePosition,
      restoreColumn() { if (layout !== 'column') setLayout('column'); },
      fullscreenEnded() {
        if (layout === 'screen' && !document.fullscreenElement && !panel.matches(':popover-open')) setLayout('column');
      }
    };
  }

  window.mountIllustratedMaterialActions = mountActions;
  window.mountNexusRevealControls = mountRevealControls;
  window.toggleNexusPhaseCard = id => {
    if (!availableCards().length) return false;
    if (availableCards().includes(id)) toggleCard(id);
    return true;
  };
  window.toggleNexusCurrentPhasePrompts = () => {
    const ids = availableCards();
    if (!ids.length) return false;
    const missing = ids.filter(id => !revealed.has(id) || document.getElementById('nexus-framing-'+id)?.hidden || (id === 'check' && document.getElementById('learning-check-prompts')?.hidden));
    if (missing.length) {
      for (const id of missing) { revealed.delete(id); toggleCard(id); }
    } else { for (const id of ids) toggleCard(id); }
    return true;
  };
  window.reopenNexusLearningCheck = () => {
    if (!availableCards().includes('check')) return false;
    revealed.add('check');
    window.nexusWriteDay('reveals', currentRevealKey(), [...revealed]);
    syncFraming();
    window.showNexusLearningCheck?.();
    window.revealNexusLessonPopout?.(document.getElementById('nexus-framing-check'));
    return true;
  };
  window.addEventListener('nexus-learning-check-closed', () => {
    if (!revealed.delete('check')) return;
    window.nexusWriteDay('reveals', currentRevealKey(), [...revealed]);
    syncFraming();
    revealButtons.get('check')?.focus({preventScroll:true});
  });
  const queuePositions = () => {
    for (const visual of openVisuals.values()) visual.queuePosition();
  };
  window.addEventListener('nexus-illustrated-context',selectContext);
  document.addEventListener('DOMContentLoaded', () => {
    if (revealed.has('check')) window.showNexusLearningCheck?.();
  }, {once:true});
  window.addEventListener('nexus-illustrated-layout',queuePositions);
  window.addEventListener('resize',queuePositions);
  frame.addEventListener('load', () => { syncMenus(); syncLessonColumn(); queuePositions(); });
  document.addEventListener('fullscreenchange', () => {
    for (const visual of openVisuals.values()) visual.fullscreenEnded();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      for (const visual of openVisuals.values()) visual.restoreColumn();
    }
  });
  selectContext();
  mountRevealControls(document.getElementById('passage-control-rail'), document.getElementById('overview-heading-controls'));
})();



/* Unit fraction factor grouping: visible passage-rail tab. */
(() => {
 const frame=document.getElementById('material-frame');
 if(!frame)return;
 const id='nexus-unit-fraction-tab';
 function openFactorFocus(panel,title){
  if(!panel.dataset.factorFocusReady){
   panel.dataset.factorFocusReady='true';
   panel.classList.add('nexus-solution-popout');
   panel.setAttribute('aria-label',title);
   const header=document.createElement('header');
   header.className='lesson-popout-titlebar';
   const heading=panel.querySelector(':scope>h2');
   const close=panel.querySelector(':scope>button');
   if(heading)header.append(heading);
   if(close){close.removeAttribute('style');close.setAttribute('data-close','');header.append(close);}
   const body=document.createElement('div');body.className='factor-focus-content';
   while(panel.firstChild)body.append(panel.firstChild);
   panel.replaceChildren(header,body);
   panel.style.cssText='background:white;color:#17304d;border:1px solid #91b7ad;border-radius:8px;padding:0;overflow:auto;max-width:100%;font:clamp(18px,2.1vw,30px)/1.4 Georgia,serif';
   body.style.cssText='padding:12px;min-width:0;overflow:auto';
   const style=document.createElement('style');
   style.textContent='#'+panel.id+' .factor-focus-content img{max-width:100%;height:auto}#'+panel.id+' > header{position:sticky;top:0;z-index:60;background:white;padding:6px;box-sizing:border-box}#'+panel.id+' > header > h2{font:700 24px/1.2 Georgia,serif;margin:0;min-width:0;flex:1}';
   panel.append(style);
  }
  if(!panel.open)panel.show();
  window.orderNexusLessonPopout?.(panel,true);
  window.dockNexusLessonPopout?.(panel);
  window.revealNexusLessonPopout?.(panel);
  let attempts=0;
  function focus(){
   if(!panel.open||panel.hasAttribute('data-nexus-focus-window'))return;
   const button=panel.querySelector('button.nexus-focus-toggle');
   if(button)button.click();else if(++attempts<12)requestAnimationFrame(focus);
  }
  requestAnimationFrame(focus);
 }

 let dialog;
 function active(){
  const c=window.nexusIllustratedContext?.();
  const course=document.getElementById('course-select')?.value;
  const unit=document.getElementById('unit-select')?.value;
  const lesson=document.getElementById('lesson-select')?.value;
  return (c?.section||frame.dataset.lessonSection)==='summary' && ( [c?.key,c?.lessonKey].some(k=>/^(?:ILC\|)?Algebra 2\|4\|3$/.test(k||'')) || (course==='Algebra 2'&&Number(unit)===4&&Number(lesson)===3));
 }
 function show(){
  if(!active())return;
  if(!dialog){
   dialog=document.createElement('dialog');dialog.id='nexus-unit-fraction-dialog';
   dialog.style.cssText='width:min(1100px,94vw);max-height:90vh;overflow:auto;border:2px solid #3978cf;border-radius:12px;padding:20px;background:white;color:#17304d;font:clamp(18px,2.1vw,30px)/1.4 Georgia,serif;z-index:2147483647';
   dialog.innerHTML='<button type="button" aria-label="Close" style="float:right;font-size:26px">×</button><h2 style="margin-top:0">Unit Fraction Exponents</h2><p>Developing Intuition Through Factor Grouping</p><p>64 = 2 × 2 × 2 × 2 × 2 × 2</p><p>The denominator tells us how many identical factor groups to form. Take the product of one group.</p>'+[2,3,6].map(n=>'<section style="border:1px solid #aac5e5;border-radius:10px;padding:12px;margin:12px 0"><strong>64<sup>1/'+n+'</sup> = '+2**(6/n)+'</strong><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0">'+Array.from({length:n},(_,i)=>'<span style="border:2px solid '+(i===0?'#16865b':'#3978cf')+';border-radius:8px;padding:8px;background:'+(i===0?'#e5f6ec':'#eef5ff')+';white-space:nowrap">'+Array(6/n).fill('2').join(' × ')+'</span>').join('<span>×</span>')+'</div><span>'+n+' identical groups; product of one group = '+2**(6/n)+'</span></section>').join('')+'<p><strong>Guiding question:</strong> How can grouping factors help us make sense of unit fraction exponents?</p>';
   dialog.querySelector('button').onclick=()=>dialog.close();
   document.body.append(dialog);
  }
  openFactorFocus(dialog,'Unit Fraction Exponents — Factoring');
 }
 let groupingDialog;
 function showGrouping(){
  if(!active())return;
  if(!groupingDialog){
   groupingDialog=document.createElement('dialog');groupingDialog.id='nexus-grouping-image-dialog';
   groupingDialog.style.cssText='width:min(1400px,95vw);max-height:92vh;overflow:auto;padding:12px;background:white;color:#17304d;border:2px solid #3978cf;border-radius:10px;z-index:2147483647';
   const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Close Grouping');close.style.cssText='float:right;font-size:26px;min-width:44px;min-height:44px';close.onclick=()=>groupingDialog.close();
   const heading=document.createElement('h2');heading.textContent='Factor Grouping and Unit Fraction Exponents';
   const img=document.createElement('img');img.src=new URL('assets/factor-grouping-unit-fractions.webp',location.href).href;img.alt='Factor grouping: 64 to the one-half power is 8; 64 to the one-third power is 4; 64 to the one-sixth power is 2.';img.style.cssText='display:block;width:100%;height:auto';
   groupingDialog.append(close,heading,img);document.body.append(groupingDialog);
  }
  openFactorFocus(groupingDialog,'Factor Grouping and Unit Fraction Exponents');
 }
 function sync(){
  // Remove the old passage-rail tab; both supplemental views belong to the title bar.
  document.getElementById(id)?.remove();
  let doc;try{doc=frame.contentDocument;}catch{return;}
  if(!doc)return;
  if(!active()){doc.getElementById('nexus-overview-factor-tabs')?.remove();if(dialog?.open)dialog.close();if(groupingDialog?.open)groupingDialog.close();return;}
  const title=Array.from(doc.querySelectorAll('.compact-material-title')).find(el=>el.getBoundingClientRect().height>0);if(!title)return;
  const existing=doc.getElementById('nexus-overview-factor-tabs');
  if(existing){if(existing.parentElement!==title)title.append(existing);return;}
  const tabs=doc.createElement('span');tabs.id='nexus-overview-factor-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Lesson Overview supplemental views');tabs.style.cssText='display:inline-flex;align-items:center;gap:6px;margin-inline-start:auto;flex:none';
  for(const [label,action] of [['Grouping',showGrouping],['Factoring',show]]){
   const button=doc.createElement('button');button.type='button';button.textContent=label;button.title=label==='Grouping'?'Factor Grouping and Unit Fraction Exponents':'Unit Fraction Exponents — Factoring';button.style.cssText='font:700 16px/1.2 Arial;padding:6px 10px;min-height:36px;border:1px solid #3978cf;border-radius:5px;background:#eef5ff;color:#17304d;cursor:pointer';button.onclick=e=>{e.stopPropagation();action();};tabs.append(button);
  }
  title.append(tabs);
 }
 frame.addEventListener('load',sync);
 window.addEventListener('nexus-illustrated-context',()=>setTimeout(sync,0));
 setInterval(sync,500);sync();
})();
