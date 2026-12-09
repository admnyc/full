(() => {
  'use strict';

  const viewport = document.getElementById('material-content-viewport');
  if (!viewport || !window.nexusScrollLessonContent) return;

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
      <label>Jump to phase <select aria-label="Jump to phase in scroll view"></select></label>
      <div class="continuous-lesson-actions">
        <button type="button" data-scroll-focus aria-controls="continuous-lesson-frame">Focus</button>
        <button type="button" data-scroll-tabs aria-label="Return to lesson tabs">Tabs</button>
      </div>
    </div>
    <iframe id="continuous-lesson-frame" title="Continuous lesson" tabindex="0"
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>
  `;
  const frame = panel.querySelector('iframe');
  const picker = panel.querySelector('select');
  const focusButton = panel.querySelector('[data-scroll-focus]');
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
      inset: var(--scroll-focus-top, 8px) auto auto var(--scroll-focus-left, 8px);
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
      flex-wrap: wrap;
      gap: 4px;
    }
    #continuous-lesson .continuous-lesson-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 4px 10px;
      padding: 4px 8px;
      background: var(--site-tint, #e2f3fc);
      border-bottom: 1px solid var(--site-border, #91b7c0);
      font: 600 15px/1.25 system-ui, sans-serif;
    }
    #continuous-lesson :is(select, button) {
      min-height: 44px;
      max-width: 100%;
      padding: 4px 8px;
      border: 1px solid var(--site-border, #91b7c0);
      border-radius: 6px;
      background: var(--site-surface, #fff);
      color: inherit;
      font: inherit;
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

  function render(record) {
    const doc = document.implementation.createHTMLDocument('Continuous lesson');
    doc.documentElement.lang = 'en';
    const meta = doc.createElement('meta');
    meta.name = 'viewport';
    meta.content = 'width=device-width, initial-scale=1';
    doc.head.append(meta);
    doc.documentElement.dataset.generation = String(++generation);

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
      .im-c-page-heading { display: none !important; }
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
      if (link) section.append(link);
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
    if (lessonChanged) desiredPhase = 'preview';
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
      doc.querySelector('[data-phase="' + phase + '"]')?.scrollIntoView({block: 'start'});
    }
    return true;
  }

  frame.addEventListener('load', () => {
    const doc = frame.contentDocument;
    if (panel.hidden || doc?.documentElement.dataset.generation !== String(generation)) return;
    window.nexusStyleScrollLesson(doc);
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

  function positionFocus() {
    if (!panel.matches(':popover-open')) return;
    const screen = window.visualViewport;
    const left = screen?.offsetLeft ?? 0;
    const top = screen?.offsetTop ?? 0;
    const width = screen?.width ?? innerWidth;
    const bottom = top + (screen?.height ?? innerHeight);
    const chromeBottom = Math.max(top, ...Array.from(pageChrome, node => {
      const rect = node.getBoundingClientRect();
      return rect.width && rect.height && rect.top < bottom && rect.width > rect.height &&
        getComputedStyle(node).visibility === 'visible' ? rect.bottom : top;
    }));
    const focusTop = Math.min(chromeBottom + 8, bottom - 100);
    const focusWidth = Math.min(1280, Math.max(1, width - 16));
    panel.style.setProperty('--scroll-focus-left', left + (width - focusWidth) / 2 + 'px');
    panel.style.setProperty('--scroll-focus-top', Math.max(top, focusTop) + 'px');
    panel.style.setProperty('--scroll-focus-width', focusWidth + 'px');
    panel.style.setProperty('--scroll-focus-height', Math.max(1, bottom - Math.max(top, focusTop) - 8) + 'px');
  }

  function setFocus(expanded) {
    const doc = frame.contentDocument;
    const page = doc?.querySelector('main');
    const current = doc?.querySelector('[data-phase="' + desiredPhase + '"]');
    const sampleX = (page?.getBoundingClientRect().left ?? 0) + 32;
    const anchor = doc?.elementFromPoint(sampleX, 20)
      ?.closest('p,li,h2,h3,h4,table,figure,details') || current;
    const offset = anchor?.getBoundingClientRect().top;
    if (expanded) {
      panel.setAttribute('popover', 'manual');
      panel.showPopover();
      positionFocus();
    } else {
      panel.hidePopover();
      panel.removeAttribute('popover');
    }
    focusButton.textContent = expanded ? 'Exit Focus' : 'Focus';
    focusButton.setAttribute('aria-expanded', String(expanded));
    if (anchor && frame.contentDocument === doc) {
      const delta = anchor.getBoundingClientRect().top - offset;
      doc.defaultView.scrollBy({top: delta, behavior: 'instant'});
    }
    focusButton.focus({preventScroll: true});
  }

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

  function close() {
    if (panel.hidden) return;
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
    picker.focus({preventScroll: true});
    return true;
  };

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
