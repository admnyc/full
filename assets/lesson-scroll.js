(() => {
  'use strict';

  const viewport = document.getElementById('material-content-viewport');
  if (!viewport || !window.nexusScrollLessonContent) return;

  const embedded = window.self !== window.top;
  const schoolNexus = embedded && /^\/nexus\/?$/.test(location.pathname);
  const schoolLaunchKey = 'k478-nexus-scroll-launch-v1';
  const icons = window.nexusAnnotationIcons;
  const paragraphPalette = {yellow: '#fff1a8', green: '#d6efd9', blue: '#d8eaff', purple: '#ebddfa'};
  const tools = {scroll: 'Scroll', pen: 'Pen', eraser: 'Eraser', sentence: 'Highlight sentence'};
  const actionIcon = path => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"
    aria-hidden="true"><path d="${path}"/></svg>`;
  const focusIcon = actionIcon('M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6M12 11v2');
  const fitIcon = actionIcon('M4 3h16M4 21h16M12 19V5M8 9l4-4 4 4m-8 6 4 4 4-4');
  const restoreIcon = actionIcon('M8 8h12v12H8zM4 16V4h12');
  const tabsIcon = actionIcon('M3 8h18v12H3zM3 8V5h7l2 3M13 5h8v3');
  const launchIcon = actionIcon('M13 4h7v7m0-7-9 9m6 0v7H4V7h7');

  const phases = [
    ['preview', 'Cool Down Preview'],
    ['summary', 'Lesson Overview'],
    ['activity', 'Activity & Synthesis'],
    ['practice', 'Practice'],
    ['cooldown', 'Cool Down']
  ];

  const panel = document.createElement('section');
  panel.id = 'continuous-lesson';
  panel.setAttribute('aria-label', 'Continuous lesson');
  panel.hidden = true;
  panel.innerHTML = `
    <div class="continuous-lesson-toolbar">
      <button type="button" class="continuous-lesson-focus-tool" data-scroll-move
        aria-label="Move Focus window" title="Drag or use the arrow keys to move the Focus window">✥</button>
      <label>Jump to phase <select aria-label="Jump to phase in scroll view"></select></label>
      <div class="continuous-lesson-tools" role="group" aria-label="Scroll Lesson annotation tools">
        ${Object.entries(tools).map(([tool, label]) => `
          <button type="button" data-scroll-tool="${tool}" aria-label="${label}" title="${label}"
            aria-pressed="${tool === 'scroll'}"><span aria-hidden="true">${icons?.[tool] ?? label}</span></button>
        `).join('')}
        <div role="group" class="continuous-lesson-colors" aria-label="Paragraph highlight colors">
          ${Object.entries(paragraphPalette).map(([color, background]) => `
            <button type="button" data-paragraph-color="${color}" style="--paragraph-swatch:${background}"
              aria-label="${color[0].toUpperCase() + color.slice(1)} paragraph highlight"
              title="${color[0].toUpperCase() + color.slice(1)}" aria-pressed="${color === 'yellow'}"></button>
          `).join('')}
        </div>
      </div>
      <div class="continuous-lesson-actions">
        <button type="button" class="continuous-lesson-focus-tool" data-scroll-fit
          aria-label="Restore floating Focus window" title="Restore floating Focus window"
          aria-pressed="true">${restoreIcon}</button>
        ${embedded ? `<a data-scroll-full-page target="_blank" rel="noopener"
          aria-label="Open full page in a presentation window" title="Open full page in a presentation window">${launchIcon}</a>` : ''}
        <button type="button" data-scroll-focus aria-controls="continuous-lesson-frame"
          aria-label="Focus" title="Focus">${focusIcon}</button>
        <button type="button" data-scroll-tabs aria-label="Return to lesson tabs"
          title="Return to lesson tabs">${tabsIcon}</button>
      </div>
    </div>
    <iframe id="continuous-lesson-frame" title="Continuous lesson" tabindex="0"
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>
    <button type="button" class="continuous-lesson-focus-tool" data-scroll-resize role="slider"
      aria-label="Focus window width" aria-controls="continuous-lesson-frame"
      title="Drag left or right to resize the Focus window">
      <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3 M8 13 13 8 M12 13 13 12"/></svg>
    </button>
  `;
  const frame = panel.querySelector('iframe');
  const toolbar = panel.querySelector('.continuous-lesson-toolbar');
  const picker = panel.querySelector('select');
  const focusButton = panel.querySelector('[data-scroll-focus]');
  const fullPage = panel.querySelector('[data-scroll-full-page]');
  const moveButton = panel.querySelector('[data-scroll-move]');
  const fitButton = panel.querySelector('[data-scroll-fit]');
  const resizeGrip = panel.querySelector('[data-scroll-resize]');
  const annotationButtons = [...panel.querySelectorAll('[data-scroll-tool]')];
  const colorPalette = panel.querySelector('.continuous-lesson-colors');
  const colorButtons = [...colorPalette.querySelectorAll('[data-paragraph-color]')];
  const pageChrome = document.querySelectorAll(
    '#learning-header, #objective-side-slot, #objective-phase-progress, #announcement-bar'
  );
  phases.forEach(([id, label]) => picker.add(new Option(label, id)));
  viewport.append(panel);

  const style = document.createElement('style');
  style.textContent = `
    #material-content-viewport[data-continuous-lesson] { position: relative !important; }
    #material-content-viewport[data-continuous-lesson] > :not(#continuous-lesson) {
      visibility: hidden !important;
      pointer-events: none !important;
    }
    #continuous-lesson:not([hidden]) {
      position: absolute;
      inset: 0;
      z-index: 3;
      display: grid;
      grid-template-rows: auto minmax(0, 1fr);
      background: var(--site-surface, #fff);
      color: var(--site-ink, #153854);
    }
    #continuous-lesson:popover-open {
      position: fixed;
      inset: var(--scroll-focus-top, 0px) auto auto var(--scroll-focus-left, 8px);
      width: var(--scroll-focus-width, calc(100vw - 16px));
      height: var(--scroll-focus-height, calc(100dvh - 16px));
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      overflow: hidden;
      border: 1px solid var(--site-border, #91b7c0);
      border-radius: 8px;
      box-shadow: 0 8px 26px #142e4552;
    }
    #continuous-lesson .continuous-lesson-actions {
      display: flex;
      flex: 0 0 auto;
      gap: 4px;
    }
    #continuous-lesson .continuous-lesson-toolbar {
      display: flex;
      justify-content: flex-start;
      align-items: center;
      overflow-x: auto;
      scrollbar-width: thin;
      gap: 8px;
      padding: 4px 8px;
      background: var(--site-tint, #e2f3fc);
      border-bottom: 1px solid var(--site-border, #91b7c0);
      font: 600 15px/1.25 system-ui, sans-serif;
    }
    #continuous-lesson .continuous-lesson-toolbar > label {
      display: grid;
      flex: 0 0 clamp(155px, 22vw, 265px);
      font-size: 13px;
    }
    #continuous-lesson .continuous-lesson-toolbar select {
      width: 100%;
      font-size: 15px;
    }
    #continuous-lesson:not(:popover-open) .continuous-lesson-focus-tool {
      display: none;
    }
    #continuous-lesson:popover-open :is(.continuous-lesson-toolbar, [data-scroll-move]) {
      cursor: grab;
    }
    #continuous-lesson:popover-open [data-scroll-move] {
      flex: 0 0 44px;
      touch-action: none;
    }
    #continuous-lesson:popover-open .continuous-lesson-toolbar {
      touch-action: pan-x;
      user-select: none;
    }
    #continuous-lesson .continuous-lesson-actions {
      margin-inline-start: auto;
    }
    #continuous-lesson[data-scroll-dragging] :is(.continuous-lesson-toolbar, [data-scroll-move]) {
      cursor: grabbing;
    }
    #continuous-lesson :is(select, button, [data-scroll-full-page]) {
      min-height: 44px;
      max-width: 100%;
      padding: 4px 8px;
      border: 1px solid var(--site-border, #91b7c0);
      border-radius: 6px;
      background: var(--site-surface, #fff);
      color: inherit;
      font: inherit;
    }
    #continuous-lesson [data-scroll-resize] {
      position: absolute;
      right: 0;
      bottom: 0;
      z-index: 2;
      display: grid;
      place-items: end;
      width: 36px;
      height: 36px;
      min-height: 0;
      padding: 3px;
      border: 0;
      border-start-start-radius: 8px;
      background: var(--site-surface, #fff);
      cursor: ew-resize;
      touch-action: none;
      user-select: none;
    }
    #continuous-lesson:not(:popover-open) [data-scroll-resize],
    #continuous-lesson [data-scroll-resize]:disabled {display: none}
    #continuous-lesson [data-scroll-resize] svg {
      width: 17px;
      height: 17px;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.55;
      stroke-linecap: round;
      pointer-events: none;
    }
    #continuous-lesson [data-scroll-resize]:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: -3px;
    }
    #continuous-lesson .continuous-lesson-actions :is(button, a) {
      box-sizing: border-box;
      display: inline-grid;
      place-items: center;
      width: 44px;
      padding: 4px;
      text-decoration: none;
      cursor: pointer;
    }
    #continuous-lesson:not(:popover-open) [data-scroll-fit] {display: none}
    #continuous-lesson [data-scroll-full-page][data-presentation-icon] svg {display: none}
    #continuous-lesson [data-scroll-full-page][data-presentation-icon]::before {
      content: '';
      width: 26px;
      height: 26px;
      background: center / contain no-repeat var(--scroll-presentation-icon);
    }
    #continuous-lesson .continuous-lesson-tools {
      display: flex;
      flex: 0 0 auto;
      gap: 4px;
    }
    #continuous-lesson :is([data-scroll-tool], [data-paragraph-color]) {
      display: inline-grid;
      place-items: center;
      width: 44px;
      padding: 4px;
      font: 600 21px/1 system-ui, sans-serif;
      cursor: pointer;
    }
    #continuous-lesson [data-scroll-tool] svg {display: block}
    #continuous-lesson .continuous-lesson-colors:not([hidden]) {
      display: inline-flex;
      gap: 4px;
      padding-inline-start: 4px;
    }
    #continuous-lesson [data-paragraph-color]::before {
      content: '';
      width: 20px;
      height: 20px;
      border-radius: 50%;
      border: 1px solid #647b86;
      background: var(--paragraph-swatch);
    }
    #continuous-lesson [data-paragraph-color][aria-pressed="true"] {
      outline: 2px solid var(--site-ink, #153854);
      outline-offset: -3px;
    }
    #continuous-lesson [data-scroll-tool][aria-pressed="true"] {
      background: #fff1a8;
      outline: 2px solid var(--site-ink, #153854);
      outline-offset: -3px;
    }
    #continuous-lesson-frame {
      width: 100%;
      height: 100%;
      min-height: 0;
      border: 0;
    }
  `;
  document.head.append(style);

  let opener;
  let renderedKey;
  let desiredPhase = 'preview';
  let generation = 0;
  let visibleEmbed;
  let fitHeight = true;
  let floatingPosition;
  let preferredWidth;
  let drag;
  let resize;
  let annotationMode = 'scroll';
  let paragraphColor = 'yellow';
  let finishAnnotation;
  const lessonNotes = new Map();

  function setAnnotationMode(mode) {
    finishAnnotation?.();
    annotationMode = annotationMode === mode ? 'scroll' : mode;
    for (const button of annotationButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.scrollTool === annotationMode));
    }
    colorPalette.hidden = annotationMode !== 'scroll';
    const root = frame.contentDocument?.documentElement;
    if (root) root.dataset.scrollAnnotationMode = annotationMode;
  }

  for (const button of annotationButtons) {
    button.addEventListener('click', () => setAnnotationMode(button.dataset.scrollTool));
  }

  for (const button of colorButtons) {
    button.addEventListener('click', () => {
      paragraphColor = button.dataset.paragraphColor;
      for (const swatch of colorButtons) swatch.setAttribute('aria-pressed', String(swatch === button));
    });
  }

  function resourceLink(doc, url, label) {
    if (!url) return null;
    let target;
    try {
      target = new URL(url, location.href);
    } catch {
      return null;
    }
    if (!['https:', 'http:'].includes(target.protocol)) return null;
    const link = doc.createElement('a');
    link.href = target.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = label + ' ↗';
    return link;
  }

  function appendMarkup(section, markup, phase) {
    const doc = section.ownerDocument;
    const template = doc.createElement('template');
    template.innerHTML = markup;
    const content = template.content;
    content.querySelectorAll('script,object,embed').forEach(node => node.remove());
    for (const embed of content.querySelectorAll('iframe')) {
      const link = resourceLink(doc, embed.getAttribute('src'), embed.title || 'Open interactive activity');
      if (link) embed.replaceWith(link);
      else embed.remove();
    }
    for (const image of content.querySelectorAll('img')) {
      image.loading = phase === 'preview' ? 'eager' : 'lazy';
      image.decoding = 'async';
    }

    // Preview and closure share material. Prefix IDs inside each phase so
    // SVG math, chart definitions, and local links resolve in that phase.
    const ids = new Map();
    for (const node of content.querySelectorAll('[id]')) {
      const id = node.id;
      if (!ids.has(id)) ids.set(id, phase + '-' + id);
      node.id = ids.get(id);
    }
    for (const node of content.querySelectorAll('*')) {
      for (const attr of node.attributes) {
        let value = attr.value;
        if (['href', 'xlink:href'].includes(attr.name) && value.startsWith('#') && ids.has(value.slice(1))) {
          value = '#' + ids.get(value.slice(1));
        } else if (['for', 'aria-labelledby', 'aria-describedby', 'headers'].includes(attr.name)) {
          value = value.split(/\s+/).map(id => ids.get(id) || id).join(' ');
        } else if (value.includes('url(#')) {
          value = value.replace(/url\(#([^)]*)\)/g, (original, id) => ids.has(id) ? 'url(#' + ids.get(id) + ')' : original);
        }
        if (attr.value !== value) attr.value = value;
      }
    }
    if (phase === 'preview') {
      content.querySelectorAll('.teacher-answers,.teacher-answer-content').forEach(node => node.remove());
    }
    const duplicateHeading = content.querySelector('.native-cooldown > h2');
    duplicateHeading?.remove();
    section.append(content);
  }

  function installLessonAnnotations(doc) {
    const root = doc.documentElement;
    const view = doc.defaultView;
    const key = 'nexus-scroll-notes-v1|' + root.dataset.scrollLessonKey;
    const svgNamespace = 'http://www.w3.org/2000/svg';
    const cardSelector = '.problem-question-card,.section-question-card,.im-c-card,.native-cooldown';
    const textSelector = 'p,li,blockquote,h2,h3,h4,td,th';
    const equationSelector = 'mjx-container,math,svg,[data-latex]';
    const controls = 'a,button,input,select,textarea,summary';
    const registry = view.CSS?.highlights;
    const canHighlightSentence = Boolean(registry && view.Highlight);
    const segmenter = view.Intl.Segmenter && new view.Intl.Segmenter('en', {granularity: 'sentence'});
    const rangeCache = new WeakMap();
    const anchors = new Map();
    const ids = new WeakMap();
    const layers = new WeakMap();
    const strokes = new Map();
    let active;

    if (!lessonNotes.has(key)) {
      let saved;
      try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
      lessonNotes.set(key, saved && typeof saved === 'object' ? saved : {});
    }
    const notes = lessonNotes.get(key);
    notes.ink ??= {};
    notes.paragraphs ??= {};
    notes.sentences ??= {};
    const save = () => {
      try { localStorage.setItem(key, JSON.stringify(notes)); } catch {
        // Keep the notes available in the current page if browser storage is unavailable.
      }
    };

    for (const phase of doc.querySelectorAll('.lesson > [data-phase]')) {
      const register = (kind, elements) => {
        elements.forEach((element, index) => {
          const id = phase.dataset.phase + '|' + kind + '|' + index;
          anchors.set(id, element);
          ids.set(element, id);
        });
      };
      register('ink', [phase, ...phase.querySelectorAll(cardSelector)]);
      register('text', [...phase.querySelectorAll(textSelector)]);
    }

    function layerFor(anchor) {
      if (layers.has(anchor)) return layers.get(anchor);
      if (view.getComputedStyle(anchor).position === 'static') anchor.style.position = 'relative';
      const svg = doc.createElementNS(svgNamespace, 'svg');
      svg.setAttribute('data-scroll-ink-layer', '');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('viewBox', '0 0 1000 1000');
      svg.setAttribute('preserveAspectRatio', 'none');
      anchor.append(svg);
      layers.set(anchor, svg);
      return svg;
    }

    function paintStroke(path, points) {
      const trail = points.map(([x, y], index) => (index === 0 ? 'M' : 'L') + x + ' ' + y).join(' ');
      path.setAttribute('d', trail + (points.length === 1 ? ' l0.01 0' : ''));
    }

    function addStroke(anchor, points) {
      const svg = layerFor(anchor);
      const path = doc.createElementNS(svgNamespace, 'path');
      for (const [name, value] of Object.entries({
        fill: 'none', stroke: '#174ba0', 'stroke-width': '3.5', 'stroke-linecap': 'round',
        'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke'
      })) path.setAttribute(name, value);
      svg.append(path);
      paintStroke(path, points);
      if (!strokes.has(anchor)) strokes.set(anchor, []);
      const stroke = {points, path};
      strokes.get(anchor).push(stroke);
      return stroke;
    }

    for (const [id, lines] of Object.entries(notes.ink)) {
      const anchor = anchors.get(id);
      if (anchor && Array.isArray(lines)) {
        lines.filter(points => Array.isArray(points) && points.length).forEach(points => addStroke(anchor, points));
      }
    }

    function sentenceRanges(block) {
      if (rangeCache.has(block)) return rangeCache.get(block);
      const parts = [];
      let text = '';
      const walker = doc.createTreeWalker(block, view.NodeFilter.SHOW_ELEMENT | view.NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (node.nodeType === 1) {
            if (node.matches(equationSelector)) return view.NodeFilter.FILTER_ACCEPT;
            if (node.matches(textSelector + ',script,style,ol,ul')) return view.NodeFilter.FILTER_REJECT;
            return view.NodeFilter.FILTER_SKIP;
          }
          return node.parentElement.closest(equationSelector) ?
            view.NodeFilter.FILTER_REJECT : view.NodeFilter.FILTER_ACCEPT;
        }
      });
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const math = node.nodeType === 1;
        if (math && node.parentElement.closest(equationSelector)) continue;
        const start = text.length;
        text += math ? '\uFFFC' : node.data;
        if (text.length > start) parts.push({node, math, start, end: text.length});
      }
      const segments = segmenter ? segmenter.segment(text) : [...text.matchAll(/[^.!?]+[.!?]*/g)]
        .map(match => ({index: match.index, segment: match[0]}));
      const result = Array.from(segments).flatMap(({index, segment}) => {
        const start = index + segment.length - segment.trimStart().length;
        const end = index + segment.trimEnd().length;
        if (end <= start) return [];
        const first = parts.find(part => part.end > start);
        const last = parts.find(part => part.end >= end);
        const range = doc.createRange();
        if (first.math) range.setStartBefore(first.node);
        else range.setStart(first.node, start - first.start);
        if (last.math) range.setEndAfter(last.node);
        else range.setEnd(last.node, end - last.start);
        const equations = parts.filter(part => part.math && part.start >= start && part.start < end)
          .map(part => part.node);
        return [{range, equations}];
      });
      rangeCache.set(block, result);
      return result;
    }

    const savedParagraphColor = value => value === true ? 'yellow' :
      Object.hasOwn(paragraphPalette, value) ? value : null;

    function paintHighlights() {
      for (const [id, block] of anchors) {
        if (!id.includes('|text|')) continue;
        const color = savedParagraphColor(notes.paragraphs[id]);
        if (color) block.dataset.scrollParagraphHighlight = color;
        else block.removeAttribute('data-scroll-paragraph-highlight');
      }
      if (!canHighlightSentence) return;
      doc.querySelectorAll('[data-scroll-sentence-math]').forEach(node => node.removeAttribute('data-scroll-sentence-math'));
      const highlight = new view.Highlight();
      for (const [id, indices] of Object.entries(notes.sentences)) {
        const block = anchors.get(id);
        if (!block || !Array.isArray(indices)) continue;
        for (const index of indices) {
          const sentence = sentenceRanges(block)[index];
          if (!sentence) continue;
          highlight.add(sentence.range);
          sentence.equations.forEach(node => node.setAttribute('data-scroll-sentence-math', ''));
        }
      }
      registry.set('nexus-scroll-sentences', highlight);
    }

    function highlightText(event, block) {
      const id = ids.get(block);
      if (!id) return;
      if (annotationMode === 'scroll') {
        if (savedParagraphColor(notes.paragraphs[id]) === paragraphColor) delete notes.paragraphs[id];
        else notes.paragraphs[id] = paragraphColor;
      } else if (canHighlightSentence) {
        const containsPoint = rect => event.clientX >= rect.left && event.clientX <= rect.right &&
          event.clientY >= rect.top && event.clientY <= rect.bottom;
        const equation = event.target.closest(equationSelector);
        const sentences = sentenceRanges(block);
        const index = sentences.findIndex(({range, equations}) =>
          equation ? equations.some(node => node.contains(equation)) : [...range.getClientRects()].some(containsPoint));
        if (index < 0) return;
        const selected = notes.sentences[id] ?? [];
        const updated = selected.includes(index) ? selected.filter(value => value !== index) : [...selected, index];
        if (updated.length) notes.sentences[id] = updated;
        else delete notes.sentences[id];
      }
      paintHighlights();
      save();
    }

    function eraseAt(event, anchor) {
      const lines = strokes.get(anchor);
      if (!lines?.length) return false;
      const rect = layerFor(anchor).getBoundingClientRect();
      const hit = points => points.some(([x, y], index) => {
        const [px, py] = points[Math.max(0, index - 1)];
        const startX = rect.left + px * rect.width / 1000;
        const startY = rect.top + py * rect.height / 1000;
        const dx = (x - px) * rect.width / 1000;
        const dy = (y - py) * rect.height / 1000;
        const length = dx * dx + dy * dy;
        const ratio = length ? Math.max(0, Math.min(1,
          ((event.clientX - startX) * dx + (event.clientY - startY) * dy) / length)) : 0;
        return Math.hypot(event.clientX - startX - dx * ratio, event.clientY - startY - dy * ratio) <= 18;
      });
      const index = lines.findLastIndex(stroke => hit(stroke.points));
      if (index < 0) return false;
      lines.splice(index, 1)[0].path.remove();
      return true;
    }

    function finish() {
      if (!active) return;
      const {anchor, id, changed} = active;
      active = undefined;
      if (anchor.hasPointerCapture(id)) anchor.releasePointerCapture(id);
      if (!changed) return;
      const key = ids.get(anchor);
      const lines = strokes.get(anchor).map(stroke => stroke.points);
      if (lines.length) notes.ink[key] = lines;
      else delete notes.ink[key];
      save();
    }

    function point(event, rect) {
      const scale = (value, start, length) =>
        Math.round(Math.max(0, Math.min(1000, (value - start) * 1000 / Math.max(1, length))) * 10) / 10;
      return [scale(event.clientX, rect.left, rect.width), scale(event.clientY, rect.top, rect.height)];
    }

    doc.addEventListener('pointerdown', event => {
      const erase = annotationMode === 'eraser' || (event.pointerType === 'pen' && event.button === 5);
      if (active || !event.isPrimary || (!erase && annotationMode !== 'pen') ||
          (event.button !== 0 && !(event.pointerType === 'pen' && event.button === 5)) ||
          event.target.closest(controls)) return;
      const phase = event.target.closest('.lesson > [data-phase]');
      if (!phase) return;
      const anchor = event.target.closest(cardSelector) || phase;
      const stroke = erase ? null : addStroke(anchor, [point(event, layerFor(anchor).getBoundingClientRect())]);
      active = {anchor, id: event.pointerId, stroke, changed: erase ? eraseAt(event, anchor) : true};
      try { anchor.setPointerCapture(event.pointerId); } catch {}
      event.preventDefault();
    });
    doc.addEventListener('pointermove', event => {
      if (event.pointerId !== active?.id) return;
      const {anchor, stroke} = active;
      if (!stroke) {
        active.changed = eraseAt(event, anchor) || active.changed;
        return;
      }
      const rect = layerFor(anchor).getBoundingClientRect();
      const samples = event.getCoalescedEvents?.();
      for (const sample of samples?.length ? samples : [event]) stroke.points.push(point(sample, rect));
      paintStroke(stroke.path, stroke.points);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      doc.addEventListener(type, event => {
        if (event.pointerId === active?.id) finish();
      });
    }
    doc.addEventListener('wheel', finish, {passive: true});
    view.addEventListener('blur', finish);
    doc.addEventListener('click', event => {
      if ((annotationMode !== 'scroll' && annotationMode !== 'sentence') ||
          event.defaultPrevented || event.button !== 0 || event.target.closest(controls) ||
          doc.getSelection()?.isCollapsed === false) return;
      const block = event.target.closest(textSelector);
      if (block) highlightText(event, block);
    });
    root.dataset.scrollAnnotationMode = annotationMode;
    panel.querySelector('[data-scroll-tool="sentence"]').disabled = !canHighlightSentence;
    paintHighlights();
    return finish;
  }

  function render(record) {
    const doc = document.implementation.createHTMLDocument('Continuous lesson');
    doc.documentElement.lang = 'en';
    const meta = doc.createElement('meta');
    meta.name = 'viewport';
    meta.content = 'width=device-width, initial-scale=1';
    doc.head.append(meta);
    doc.documentElement.dataset.generation = String(++generation);
    doc.documentElement.dataset.scrollLessonKey = record.key;

    const presentation = doc.createElement('style');
    presentation.textContent = record.css + `
      html { scroll-behavior: auto; overscroll-behavior-y: contain; }
      body { background: #fff; }
      .lesson { padding: 0 clamp(12px, 3vw, 28px) 24px; }
      .lesson > section { padding-block: 8px 20px; min-height: 28vh; }
      .lesson > section + section { border-top: 2px solid var(--site-tint, #c8e2ef); }
      .lesson > section:last-of-type { min-height: 95vh; }
      .lesson .continuous-phase-heading {
        margin: 0 0 12px;
        padding: 9px 12px;
        border-radius: 6px;
        background: var(--site-tint, #e2f3fc);
        color: var(--site-ink, #153854);
        font: 700 clamp(19px, 2.6vw, 28px)/1.25 system-ui, sans-serif;
      }
      [data-scroll-focus] .lesson > section {
        --scroll-focus-text-size: clamp(23px, 2.6vw, 34px);
        font-size: var(--scroll-focus-text-size);
      }
      [data-scroll-focus] .lesson > section :is(p,li,blockquote,dl,dt,dd,figcaption,.teacher-answer-content) {
        font-size: var(--scroll-focus-text-size) !important;
      }
      [data-scroll-focus] .lesson > section :is(h1,h2,h3,h4) {
        font-size: clamp(26px, 3vw, 38px) !important;
      }
      [data-scroll-focus] .lesson > section :is(th,td,caption,td p,th p,td li,th li) {
        font-size: clamp(17px, 2vw, 26px) !important;
      }
      .im-c-page-heading, [data-scroll-focus] [data-scroll-source-link] { display: none !important; }
      [data-scroll-annotation-mode="pen"] [data-phase],
      [data-scroll-annotation-mode="eraser"] [data-phase] {
        touch-action: none;
        user-select: none;
      }
      [data-scroll-annotation-mode="pen"] [data-phase] { cursor: crosshair; }
      [data-scroll-annotation-mode="eraser"] [data-phase] { cursor: cell; }
      .lesson [data-scroll-ink-layer] {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        max-width: none;
        margin: 0;
        pointer-events: none;
        z-index: 2;
      }
      ${Object.entries(paragraphPalette).map(([color, background]) =>
        `[data-scroll-paragraph-highlight="${color}"] { background-color: ${background} !important; }`).join('')}
      [data-scroll-sentence-math] { background-color: #fff0a3 !important; }
      [data-scroll-paragraph-highlight], [data-scroll-sentence-math] {
        color: #172b3a !important;
      }
      ::highlight(nexus-scroll-sentences) { background: #fff0a3; color: #172b3a; }
    `;
    doc.head.append(presentation);
    const main = doc.createElement('main');
    main.className = 'lesson';
    main.innerHTML = record.glyphs;
    for (const [phase, label] of phases) {
      const section = doc.createElement('section');
      section.dataset.phase = phase;
      const heading = doc.createElement('h2');
      heading.className = 'continuous-phase-heading';
      heading.id = 'scroll-heading-' + phase;
      heading.textContent = label;
      section.setAttribute('aria-labelledby', heading.id);
      section.append(heading);
      const {markup, url} = record.sections[phase === 'preview' ? 'cooldown' : phase];
      if (markup) {
        appendMarkup(section, markup, phase);
      } else if (!url && (phase === 'preview' || phase === 'cooldown')) {
        const objective = doc.createElement('p');
        objective.textContent = record.objective;
        const prompt = doc.createElement('p');
        prompt.textContent = phase === 'preview'
          ? 'Preview the task. Think of a problem that demonstrates today’s objective.'
          : 'Create a similar problem with your own numbers, diagram, or example. Solve it and explain how it demonstrates today’s objective.';
        section.append(objective, prompt);
      } else {
        const note = doc.createElement('p');
        note.textContent = url ? 'This material opens separately.' : 'No separate material is available for this phase.';
        section.append(note);
      }
      const link = resourceLink(doc, url || record.teacherUrl, url ? 'Open original material' : 'Open teacher resources');
      if (link) {
        // Keep the source available in Focus when the phase only has a link.
        if (markup && url) link.setAttribute('data-scroll-source-link', '');
        section.append(link);
      }
      main.append(section);
    }
    const credit = doc.createElement('footer');
    credit.className = 'credit';
    credit.textContent = 'Student lesson content © Illustrative Mathematics®. Adapted layout. ';
    credit.append(resourceLink(doc, 'https://creativecommons.org/licenses/by-nc/4.0/', 'CC BY-NC 4.0'));
    main.append(credit);
    doc.body.append(main);
    frame.srcdoc = '<!doctype html>' + doc.documentElement.outerHTML;
  }

  function refresh() {
    if (panel.hidden) return;
    const record = window.nexusScrollLessonContent();
    if (!record) {
      close();
      return;
    }
    const key = record.key + '|' + record.state;
    if (key === renderedKey) return;
    const lessonChanged = renderedKey && !renderedKey.startsWith(record.key + '|');
    finishAnnotation?.();
    finishAnnotation = undefined;
    if (lessonChanged) {
      desiredPhase = 'preview';
      setAnnotationMode('scroll');
    }
    renderedKey = key;
    if (record.state === 'loading') {
      frame.srcdoc = '<!doctype html><html lang="en"><title>Loading lesson</title><p role="status">Loading lesson…</p></html>';
      return;
    }
    render(record);
  }

  function jump(phase) {
    if (panel.hidden || !phases.some(([id]) => id === phase)) return false;
    picker.value = desiredPhase = phase;
    const doc = frame.contentDocument;
    if (doc?.documentElement.dataset.generation === String(generation)) {
      const section = doc.querySelector('[data-phase="' + phase + '"]');
      // Scroll only the lesson. scrollIntoView also scrolls the school site's ancestor frame.
      if (section) doc.defaultView.scrollBy({top: section.getBoundingClientRect().top, behavior: 'instant'});
    }
    return true;
  }

  frame.addEventListener('load', () => {
    const doc = frame.contentDocument;
    if (panel.hidden || doc?.documentElement.dataset.generation !== String(generation)) return;
    window.nexusStyleScrollLesson(doc);
    doc.documentElement.toggleAttribute('data-scroll-focus', panel.matches(':popover-open'));
    finishAnnotation = installLessonAnnotations(doc);
    jump(desiredPhase);
    const sections = Array.from(doc.querySelectorAll('[data-phase]')).reverse();
    let pendingScroll = false;
    doc.addEventListener('scroll', () => {
      if (pendingScroll) return;
      pendingScroll = true;
      requestAnimationFrame(() => {
        pendingScroll = false;
        if (frame.contentDocument !== doc) return;
        const current = sections.find(section => section.getBoundingClientRect().top <= 30);
        if (current) picker.value = desiredPhase = current.dataset.phase;
      });
    }, {passive: true});
    doc.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !event.defaultPrevented) dismiss();
    });
  });

  function focusBounds() {
    const screen = window.visualViewport;
    const screenLeft = screen?.offsetLeft ?? 0;
    const screenTop = screen?.offsetTop ?? 0;
    const left = Math.max(screenLeft, visibleEmbed?.left ?? 0);
    const top = Math.max(screenTop, visibleEmbed?.top ?? 0);
    const right = Math.min(screenLeft + (screen?.width ?? innerWidth), visibleEmbed?.right ?? Infinity);
    const bottom = Math.min(screenTop + (screen?.height ?? innerHeight), visibleEmbed?.bottom ?? Infinity);
    const chromeBottom = Math.max(top, ...Array.from(pageChrome, node => {
      const rect = node.getBoundingClientRect();
      return rect.width && rect.height && rect.top < bottom && rect.width > rect.height &&
        getComputedStyle(node).visibility === 'visible' ? rect.bottom : top;
    }));
    const floatingTop = Math.max(top, Math.min(chromeBottom + 8, bottom - 100));
    return {left: left + 8, top, floatingTop, width: Math.max(1, right - left - 16),
      bottom: Math.max(top + 1, bottom - 8)};
  }

  function focusWidth(bounds, fitted) {
    const defaultWidth = fitted ? Math.max(714, bounds.width / 2) :
      Math.min(1080, Math.max(560, bounds.width * 0.82));
    return Math.min(bounds.width, preferredWidth ?? defaultWidth);
  }

  function floatingHeight(bounds) {
    const available = bounds.bottom - bounds.floatingTop;
    return Math.min(available, Math.max(300, available * 0.76));
  }

  function positionFocus() {
    if (!panel.matches(':popover-open')) return;
    const bounds = focusBounds();
    const width = focusWidth(bounds, fitHeight);
    const height = fitHeight ? bounds.bottom - bounds.top : floatingHeight(bounds);
    const center = bounds.left + (bounds.width - width) / 2;
    const left = fitHeight ? center : Math.max(bounds.left, Math.min(floatingPosition?.left ?? center,
      bounds.left + bounds.width - width));
    const top = fitHeight ? bounds.top : Math.max(bounds.floatingTop, Math.min(
      floatingPosition?.top ?? (bounds.floatingTop + bounds.bottom - height) / 2,
      bounds.bottom - height));
    panel.style.setProperty('--scroll-focus-left', left + 'px');
    panel.style.setProperty('--scroll-focus-top', top + 'px');
    panel.style.setProperty('--scroll-focus-width', width + 'px');
    panel.style.setProperty('--scroll-focus-height', height + 'px');
    const maximumWidth = Math.floor(bounds.width);
    const minimumWidth = Math.min(560, maximumWidth);
    resizeGrip.setAttribute('aria-valuemin', minimumWidth);
    resizeGrip.setAttribute('aria-valuemax', maximumWidth);
    resizeGrip.setAttribute('aria-valuenow', Math.min(maximumWidth, Math.round(width)));
    resizeGrip.disabled = minimumWidth === maximumWidth;
  }

  function preserveReadingPosition(update) {
    const doc = frame.contentDocument;
    const page = doc?.querySelector('main');
    const current = doc?.querySelector('[data-phase="' + desiredPhase + '"]');
    const sampleX = (page?.getBoundingClientRect().left ?? 0) + 32;
    const anchor = doc?.elementFromPoint(sampleX, 20)
      ?.closest('p,li,h2,h3,h4,table,figure,details') || current;
    const offset = anchor?.getBoundingClientRect().top;
    update();
    if (anchor && frame.contentDocument === doc) {
      const delta = anchor.getBoundingClientRect().top - offset;
      doc.defaultView.scrollBy({top: delta, behavior: 'instant'});
    }
  }

  function updateFocusFit() {
    fitButton.innerHTML = fitHeight ? restoreIcon : fitIcon;
    const label = fitHeight ? 'Restore floating Focus window' : 'Fit Focus window height';
    fitButton.title = label;
    fitButton.setAttribute('aria-label', label);
    fitButton.setAttribute('aria-pressed', String(fitHeight));
    positionFocus();
  }

  function setFocus(expanded) {
    preserveReadingPosition(() => {
      if (expanded) {
        panel.setAttribute('popover', 'manual');
        panel.showPopover();
        updateFocusFit();
      } else {
        if (drag && toolbar.hasPointerCapture(drag.id)) toolbar.releasePointerCapture(drag.id);
        drag = undefined;
        if (resize && resizeGrip.hasPointerCapture(resize.id)) resizeGrip.releasePointerCapture(resize.id);
        resize = undefined;
        panel.removeAttribute('data-scroll-dragging');
        panel.hidePopover();
        panel.removeAttribute('popover');
      }
      frame.contentDocument?.documentElement.toggleAttribute('data-scroll-focus', expanded);
    });
    const label = expanded ? 'Exit Focus' : 'Focus';
    focusButton.title = label;
    focusButton.setAttribute('aria-label', label);
    focusButton.setAttribute('aria-expanded', String(expanded));
    focusButton.focus({preventScroll: true});
  }

  function moveFocus(left, top) {
    floatingPosition = {left, top};
    if (fitHeight) {
      preserveReadingPosition(() => {
        fitHeight = false;
        updateFocusFit();
      });
    } else {
      positionFocus();
    }
  }

  toolbar.addEventListener('pointerdown', event => {
    if (!panel.matches(':popover-open') || drag || !event.isPrimary || event.button !== 0) return;
    if (event.target !== moveButton && (event.pointerType === 'touch' || event.target.closest('label, select, button, a'))) return;
    const rect = panel.getBoundingClientRect();
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY,
      dx: event.clientX - rect.left, dy: event.clientY - rect.top, width: rect.width};
    toolbar.setPointerCapture(event.pointerId);
  });
  toolbar.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 4) return;
      drag.moved = true;
      if (fitHeight) drag.dx *= focusWidth(focusBounds(), false) / drag.width;
      panel.setAttribute('data-scroll-dragging', '');
    }
    moveFocus(event.clientX - drag.dx, event.clientY - drag.dy);
  });
  toolbar.addEventListener('lostpointercapture', () => {
    drag = undefined;
    panel.removeAttribute('data-scroll-dragging');
  });
  moveButton.addEventListener('keydown', event => {
    const steps = {ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16]};
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    const bounds = focusBounds();
    const rect = panel.getBoundingClientRect();
    const left = fitHeight && !floatingPosition ? bounds.left + (bounds.width - focusWidth(bounds, false)) / 2 : rect.left;
    const top = fitHeight ?
      floatingPosition?.top ?? (bounds.floatingTop + bounds.bottom - floatingHeight(bounds)) / 2 : rect.top;
    moveFocus(left + step[0], top + step[1]);
  });
  fitButton.addEventListener('click', () => preserveReadingPosition(() => {
    fitHeight = !fitHeight;
    updateFocusFit();
  }));
  function resizeFocus(width, left) {
    const maximum = focusBounds().width;
    const nextWidth = Math.max(Math.min(560, maximum), Math.min(maximum, width));
    if (nextWidth === preferredWidth) return;
    preserveReadingPosition(() => {
      preferredWidth = nextWidth;
      if (!fitHeight) floatingPosition = {...floatingPosition, left};
      positionFocus();
    });
  }

  resizeGrip.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || drag || resize) return;
    const {left, width} = panel.getBoundingClientRect();
    resize = {id: event.pointerId, x: event.clientX, left, width};
    resizeGrip.setPointerCapture(event.pointerId);
  });
  resizeGrip.addEventListener('pointermove', event => {
    if (resize?.id !== event.pointerId) return;
    const change = event.clientX - resize.x;
    // In fitted mode both edges move so the dragged corner stays under the pointer.
    resizeFocus(resize.width + change * (fitHeight ? 2 : 1), resize.left);
  });
  resizeGrip.addEventListener('lostpointercapture', () => { resize = undefined; });
  resizeGrip.addEventListener('keydown', event => {
    const {left, width} = panel.getBoundingClientRect();
    const targets = {ArrowLeft: width - 16, ArrowRight: width + 16, Home: 560, End: focusBounds().width};
    if (!(event.key in targets)) return;
    event.preventDefault();
    resizeFocus(targets[event.key], left);
  });

  function dismiss() {
    if (panel.matches(':popover-open')) setFocus(false);
    else close();
  }

  window.addEventListener('resize', positionFocus);
  window.addEventListener('scroll', positionFocus, {passive: true});
  window.visualViewport?.addEventListener('resize', positionFocus);
  window.visualViewport?.addEventListener('scroll', positionFocus);
  const chromeObserver = new ResizeObserver(positionFocus);
  pageChrome.forEach(node => chromeObserver.observe(node));
  if (embedded && 'IntersectionObserver' in window) {
    // The school page can clip this frame as it scrolls. Observe the exposed
    // rectangle in Nexus coordinates without reading the embedding page.
    const marker = document.createElement('div');
    marker.setAttribute('aria-hidden', 'true');
    marker.style.cssText = 'position:fixed;inset:0;pointer-events:none;visibility:hidden';
    document.body.append(marker);
    const threshold = Array.from({length: 101}, (_, index) => index / 100);
    new IntersectionObserver(([entry]) => {
      if (!entry.intersectionRect.height || !entry.intersectionRect.width) return;
      visibleEmbed = entry.intersectionRect;
      positionFocus();
    }, {threshold}).observe(marker);
  }

  function close() {
    if (panel.hidden) return;
    finishAnnotation?.();
    finishAnnotation = undefined;
    setAnnotationMode('scroll');
    if (panel.matches(':popover-open')) setFocus(false);
    panel.hidden = true;
    viewport.removeAttribute('data-continuous-lesson');
    frame.removeAttribute('srcdoc');
    renderedKey = undefined;
    opener?.focus({preventScroll: true});
    opener = undefined;
  }

  window.openNexusScrollLesson = button => {
    if (window.nexusModeAPI?.get().mode !== 'regular' || !window.nexusScrollLessonContent()) return false;
    if (panel.hidden) {
      const original = document.getElementById('material-frame');
      try {
        original.contentDocument?.querySelector('[data-material-focus-toggle][aria-pressed="true"]')?.click();
      } catch {
        // An external material can be cross-origin.
      }
      document.getElementById('close-material-overlay')?.click();
      window.hideNexusLearningCheck?.();
      opener = button;
      desiredPhase = 'preview';
      panel.hidden = false;
      viewport.setAttribute('data-continuous-lesson', '');
      refresh();
    }
    if (!panel.matches(':popover-open')) {
      fitHeight = true;
      setFocus(true);
    }
    picker.focus({preventScroll: true});
    return true;
  };

  if (fullPage) {
    const presentation = document.getElementById('open-workspace');
    const artwork = presentation && getComputedStyle(presentation, '::before').backgroundImage;
    if (artwork && artwork !== 'none') {
      fullPage.style.setProperty('--scroll-presentation-icon', artwork);
      fullPage.setAttribute('data-presentation-icon', '');
    }
    if (schoolNexus) {
      fullPage.href = 'https://www.k478.org/nexus';
      fullPage.title = 'Open k478.org/nexus in a presentation window';
      const saveLaunch = () => {
        // Google Sites keeps the school address outside the lesson frame. Its
        // new embed reads this one-time handoff from the same browser storage.
        try {
          localStorage.setItem(schoolLaunchKey, JSON.stringify({
            lesson: window.nexusScrollLessonContent()?.key,
            phase: desiredPhase,
            expires: Date.now() + 30000
          }));
        } catch {}
      };
      fullPage.addEventListener('click', saveLaunch);
      fullPage.addEventListener('auxclick', event => {
        if (event.button === 1) saveLaunch();
      });

      let launch;
      try {
        launch = JSON.parse(localStorage.getItem(schoolLaunchKey) || 'null');
        if (launch) localStorage.removeItem(schoolLaunchKey);
      } catch {}
      if (launch?.expires > Date.now() &&
          launch.lesson === window.nexusScrollLessonContent()?.key &&
          phases.some(([id]) => id === launch.phase) &&
          window.openNexusScrollLesson()) {
        jump(launch.phase);
      }
    } else {
      const updateFullPageLink = () => {
        const url = new URL(location.pathname, location.origin);
        url.hash = location.hash;
        url.searchParams.set('scrollLesson', desiredPhase);
        fullPage.href = url.href;
      };
      updateFullPageLink();
      fullPage.addEventListener('pointerdown', updateFullPageLink);
      fullPage.addEventListener('focus', updateFullPageLink);
      fullPage.addEventListener('click', updateFullPageLink);
    }
    fullPage.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 ||
          event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const popup = window.open('about:blank', '_blank',
        'popup=yes,width=1280,height=900,resizable=yes,scrollbars=yes');
      if (!popup) return;
      event.preventDefault();
      popup.opener = null;
      popup.location.replace(fullPage.href);
      popup.focus();
    });
  } else {
    const phase = new URLSearchParams(location.search).get('scrollLesson');
    if (phases.some(([id]) => id === phase) && window.openNexusScrollLesson()) jump(phase);
  }
  window.nexusScrollLessonPhase = jump;
  picker.addEventListener('change', () => jump(picker.value));
  focusButton.setAttribute('aria-expanded', 'false');
  focusButton.addEventListener('click', () => setFocus(!panel.matches(':popover-open')));
  panel.querySelector('[data-scroll-tabs]').addEventListener('click', close);
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented) dismiss();
  });
  window.addEventListener('nexus-illustrated-context', refresh);
  window.addEventListener('nexus-mode-change', refresh);
})();
