(() => {
  'use strict';

  const phases = [
    ['Preview Cool Down', 'cooldown', 2, 'preview'],
    ['Lesson Overview', 'summary', 8],
    ['Activity & Synthesis', 'activity', 15],
    ['Practice & Regents', 'practice', 15],
    ['Cool Down & Closure', 'cooldown', 5, 'solve']
  ];
  const frame = document.getElementById('material-frame');
  const scrollPresentationButton = `<button type="button" data-scroll-lesson
    aria-label="Open Scroll Lesson presentation" title="Open Scroll Lesson presentation">
    <span aria-hidden="true">🖥️</span>
  </button>`;
  const launch = document.createElement('section');
  launch.id = 'nexus-teach-launch';
  launch.setAttribute('aria-label','Teach Today');
  launch.innerHTML = `
    <button type="button" data-launch-toggle aria-expanded="true" aria-controls="nexus-teach-course-picker">
      Teach Today <span aria-hidden="true">⌄</span>
    </button>
    <div id="nexus-teach-course-picker"><div>
      <div data-courses></div>${scrollPresentationButton}<p data-launch-status role="status" hidden></p>
    </div></div>`;
  const launchToggle = launch.querySelector('[data-launch-toggle]');
  const coursePicker = launch.querySelector('#nexus-teach-course-picker');
  const launchStatus = launch.querySelector('[data-launch-status]');
  const collapseKey = 'nexus-teach-course-picker-collapsed';
  function setCollapsed(collapsed) {
    launch.toggleAttribute('data-collapsed',collapsed);
    launchToggle.setAttribute('aria-expanded',String(!collapsed));
    coursePicker.inert = collapsed;
  }
  try {setCollapsed(localStorage.getItem(collapseKey) === 'true');} catch {}
  launchToggle.onclick = () => {
    const collapsed = !launch.hasAttribute('data-collapsed');
    setCollapsed(collapsed);
    try {localStorage.setItem(collapseKey,String(collapsed));} catch {}
  };
  const courses = ['Algebra 1','Algebra 2','Geometry'];
  const courseButtons = courses.map(course => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = course;
    button.title = 'Teach ' + course + ' Today';
    button.setAttribute('aria-label',button.title);
    button.setAttribute('aria-controls','nexus-teach-today');
    launch.querySelector('[data-courses]').append(button);
    return button;
  });
  let lastLaunch;

  const panel = document.createElement('nav');
  panel.id = 'nexus-teach-today';
  panel.setAttribute('aria-label','Teach Today lesson navigation');
  panel.setAttribute('popover','manual');
  panel.innerHTML = `
    <p data-guide-status role="status"></p>
    <div class="nexus-teach-actions">
      <button type="button" data-previous aria-label="Previous lesson phase">Back</button>
      <label>Phase <select aria-label="Jump to lesson phase"></select></label>
      <button type="button" data-next>Next</button>
      <button type="button" data-regents hidden>Regents</button>
      <button type="button" data-check>Quick Check</button>
      ${scrollPresentationButton}
      <button type="button" data-close aria-label="Exit Teach Today">Close</button>
    </div>`;

  const check = document.createElement('dialog');
  check.id = 'nexus-teach-check';
  check.setAttribute('aria-labelledby','nexus-teach-check-title');
  check.innerHTML = `
    <header><h2 id="nexus-teach-check-title">Quick Check</h2>
      <button type="button" data-close>Close</button></header>
    <p data-question></p>
    <div data-revealed aria-live="polite" hidden>
      <p><strong>Answer</strong> <span data-answer></span></p>
      <p><strong>Reasoning</strong> <span data-reason></span></p>
    </div>
    <button type="button" data-reveal aria-expanded="false">Reveal answer</button>
    <details><summary>Edit prompt and answer</summary>
      <label>Prompt<textarea data-edit-question rows="2"></textarea></label>
      <label>Answer<textarea data-edit-answer rows="2"></textarea></label>
      <label>Reasoning<textarea data-edit-reason rows="2"></textarea></label>
      <button type="button" data-apply>Show prompt</button>
    </details>`;

  const style = document.createElement('style');
  style.textContent = `
    #nexus-teach-launch button,#nexus-teach-today button,#nexus-teach-check button,#nexus-teach-today select {
      min-height:44px;padding:.45em .75em;border:1px solid #8aafc1;border-radius:6px;
      background:#edf7fb;color:#153854;font:600 15px/1.2 system-ui;cursor:pointer;
    }
    #nexus-teach-launch {
      position:fixed;inset:auto var(--teach-right,12px) var(--teach-bottom,12px) auto;z-index:2100;
      box-sizing:border-box;max-width:var(--teach-width,calc(100vw - 24px));
      max-height:var(--teach-height,calc(100dvh - 24px));overflow:auto;
      padding:5px 6px;border:1px solid #8aafc1;border-radius:8px;background:#fff;color:#153854;
      box-shadow:0 5px 20px #132e423b;font:14px/1.3 system-ui;
    }
    #nexus-teach-launch [data-launch-toggle] {
      display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;
      min-height:32px;padding:2px 5px;border:0;background:transparent;text-align:left;
    }
    #nexus-teach-launch [data-launch-toggle] span {font-size:20px;line-height:1}
    #nexus-teach-launch[data-collapsed] [data-launch-toggle] span {transform:rotate(180deg)}
    #nexus-teach-course-picker {display:grid;grid-template-rows:1fr;transition:grid-template-rows .2s ease}
    #nexus-teach-course-picker > div {min-height:0;overflow:hidden}
    #nexus-teach-launch[data-collapsed] #nexus-teach-course-picker {grid-template-rows:0fr}
    @media (prefers-reduced-motion:reduce) {
      #nexus-teach-course-picker {transition:none}
    }
    #nexus-teach-launch [data-courses] {display:flex;flex-wrap:wrap;gap:4px}
    :is(#nexus-teach-launch,#nexus-teach-today) [data-scroll-lesson] {
      display:inline-grid;place-items:center;width:44px;padding:4px;font-size:21px
    }
    #nexus-teach-launch [data-scroll-lesson] {margin-top:4px;width:100%}
    [data-scroll-lesson][data-presentation-icon] span {display:none}
    [data-scroll-lesson][data-presentation-icon]::before {
      content:'';width:26px;height:26px;
      background:center / contain no-repeat var(--teach-presentation-icon)
    }
    #nexus-teach-launch p {margin:4px 0 0;max-width:30ch}
    #nexus-teach-launch button:disabled {opacity:.6;cursor:wait}
    #nexus-teach-launch[hidden],#nexus-teach-launch [hidden],#nexus-teach-today [hidden],#nexus-teach-check [hidden] {display:none!important}
    :is(#nexus-teach-launch,#nexus-teach-today)[data-calculator-covers-view] {visibility:hidden}
    #nexus-teach-today:popover-open {
      position:fixed;inset:auto var(--teach-right,12px) var(--teach-bottom,12px) auto;margin:0;box-sizing:border-box;
      width:max-content;max-width:var(--teach-width,calc(100vw - 24px));
      max-height:var(--teach-height,calc(100dvh - 24px));overflow:auto;padding:8px;
      border:1px solid #8aafc1;border-radius:8px;background:#fff;color:#153854;
      box-shadow:0 5px 20px #132e423b;font:14px/1.3 system-ui;
    }
    .nexus-teach-actions {display:flex;flex-wrap:wrap;align-items:center;gap:6px}
    #nexus-teach-today p {margin:0 0 5px}
    #nexus-teach-today :is([data-next],[data-check]),#nexus-teach-check [data-reveal] {background:#174b70;color:white}
    #nexus-teach-today button:disabled {opacity:.5;cursor:default}
    #nexus-teach-check {
      width:min(800px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;
      box-sizing:border-box;padding:clamp(16px,3vw,36px);border:1px solid #8aafc1;
      border-radius:8px;background:white;color:#153854;font:clamp(20px,3vw,34px)/1.35 Georgia,serif;
    }
    #nexus-teach-check::backdrop {background:#132e4270}
    #nexus-teach-check header {display:flex;align-items:center;justify-content:space-between;gap:12px}
    #nexus-teach-check h2 {font-size:1em;margin:0}
    #nexus-teach-check [data-revealed] {padding:1px 16px;margin:0 0 12px;border-radius:6px;background:#edf7fb}
    #nexus-teach-check details {font:16px system-ui;margin-top:16px}
    #nexus-teach-check label {display:grid;gap:4px;margin-top:8px}
    #nexus-teach-check textarea {font:inherit;resize:vertical}
    #nexus-teach-check [data-apply] {margin-top:8px}
  `;
  document.head.append(style);
  document.body.append(launch,panel,check);

  const rail = document.getElementById('presentation-toolbar');
  const calculator = document.getElementById('calculator-dialog');
  const viewport = window.visualViewport;
  let embedBounds;
  function clearCalculator(area) {
    if (!calculator?.open || calculator.hidden || getComputedStyle(calculator).visibility === 'hidden') return area;
    const keypad = calculator.getBoundingClientRect();
    if (!keypad.width || !keypad.height || keypad.right <= area.left || keypad.left >= area.right ||
        keypad.bottom <= area.top || keypad.top >= area.bottom) return area;
    // Prefer a lower corner. If the calculator fills the width, try above it.
    const spaces = [
      {...area,left:keypad.right + 8},
      {...area,right:keypad.left - 8},
      {...area,bottom:keypad.top - 8},
      {...area,top:keypad.bottom + 8}
    ];
    const usable = (space,width,height) => space.right - space.left >= width && space.bottom - space.top >= height;
    return spaces.find(space => usable(space,300,100)) || spaces.find(space => usable(space,140,64));
  }
  function alignTeachControls() {
    const {clientWidth,clientHeight} = document.documentElement;
    const left = Math.max(viewport?.offsetLeft ?? 0,embedBounds?.left ?? 0);
    const top = Math.max(viewport?.offsetTop ?? 0,embedBounds?.top ?? 0);
    const right = Math.min(clientWidth,(viewport?.offsetLeft ?? 0) + (viewport?.width ?? clientWidth),
      embedBounds?.right ?? clientWidth);
    const bottom = Math.min(clientHeight,(viewport?.offsetTop ?? 0) + (viewport?.height ?? clientHeight),
      embedBounds?.bottom ?? clientHeight);
    const tools = rail?.getBoundingClientRect();
    const visibleRail = tools && tools.width > 0 && tools.height > tools.width && tools.left > left &&
      tools.right > clientWidth / 2 && getComputedStyle(rail).visibility !== 'hidden';
    const edge = Math.min(right - 12,visibleRail ? tools.left - 8 : right);
    const space = clearCalculator({left:left + 12,top:top + 12,right:edge,bottom:bottom - 12});
    for (const control of [launch,panel]) {
      control.toggleAttribute('data-calculator-covers-view',!space);
      if (!space) continue;
      control.style.setProperty('--teach-right',Math.ceil(clientWidth - space.right) + 'px');
      control.style.setProperty('--teach-bottom',Math.ceil(clientHeight - space.bottom) + 'px');
      control.style.setProperty('--teach-width',Math.max(1,Math.floor(space.right - space.left)) + 'px');
      control.style.setProperty('--teach-height',Math.max(1,Math.floor(space.bottom - space.top)) + 'px');
    }
  }
  if (rail) {
    new ResizeObserver(alignTeachControls).observe(rail);
    const observer = new MutationObserver(alignTeachControls);
    observer.observe(rail,{attributes:true,attributeFilter:['class','style','hidden']});
    observer.observe(document.body,{attributes:true,attributeFilter:['class']});
  }
  if (calculator) {
    new ResizeObserver(alignTeachControls).observe(calculator);
    new MutationObserver(alignTeachControls).observe(calculator,{
      attributes:true,attributeFilter:['open','hidden','class','style']
    });
    document.addEventListener('scroll',() => {if (calculator.open) alignTeachControls();},{capture:true,passive:true});
  }
  if (window.self !== window.top && 'IntersectionObserver' in window) {
    // An embedding page can scroll past part of the Nexus frame on a Smartboard.
    const marker = document.createElement('div');
    marker.setAttribute('aria-hidden','true');
    marker.style.cssText = 'position:fixed;inset:0;pointer-events:none;visibility:hidden';
    document.body.append(marker);
    const thresholds = Array.from({length:101},(_,index) => index / 100);
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && entry.intersectionRect.height > 0) {
        embedBounds = entry.intersectionRect;
        alignTeachControls();
      }
    },{threshold:thresholds});
    observer.observe(marker);
  }
  window.addEventListener('resize',alignTeachControls);
  viewport?.addEventListener('resize',alignTeachControls);
  viewport?.addEventListener('scroll',alignTeachControls);
  alignTeachControls();

  const select = panel.querySelector('select');
  const back = panel.querySelector('[data-previous]');
  const next = panel.querySelector('[data-next]');
  const regents = panel.querySelector('[data-regents]');
  const status = panel.querySelector('[data-guide-status]');
  const reveal = check.querySelector('[data-reveal]');
  const responses = check.querySelector('[data-revealed]');
  const editor = check.querySelector('details');
  const fields = ['question','answer','reason'];
  const checks = new Map();
  const starter = {
    question:'Which part of the problem tells you what to find, and how would you represent it?',
    answer:'Name the unknown and represent it with a variable, expression, equation, inequality, table, or graph.',
    reason:'Explain how your representation matches the quantities and relationships in the problem.'
  };
  let step = 0;
  let teaching = false;
  let checkKey = '';
  let modePending;

  phases.forEach(([label,,minutes],index) => select.add(new Option(`${label} · ${minutes} min`,String(index))));

  function go(index) {
    const [,section,,checkMode] = phases[index];
    const scrolling = window.nexusScrollLessonPhase?.(checkMode === 'preview' ? 'preview' : section);
    modePending = scrolling ? undefined : checkMode;
    if (!scrolling && !window.nexusOpenTeachingSection?.(section)) {
      modePending = undefined;
      return;
    }
    if (checkMode && !scrolling) window.showNexusLearningCheck?.(checkMode);
    else window.hideNexusLearningCheck?.();
    step = index;
    select.value = String(index);
    back.disabled = !index;
    next.textContent = index === phases.length - 1 ? 'Finish' : 'Next';
    regents.hidden = section !== 'practice';
  }

  function close() {
    teaching = false;
    modePending = undefined;
    if (panel.matches(':popover-open')) panel.hidePopover();
    launch.hidden = false;
    lastLaunch?.focus({preventScroll:true});
  }

  courseButtons.forEach((button,index) => {
    button.onclick = async () => {
      if (!window.nexusOpenTeachingSection || window.nexusModeAPI?.get().mode !== 'regular') {
        launchStatus.hidden = false;
        launchStatus.textContent = 'Switch to Regular Lesson to use Teach Today.';
        return;
      }
      const course = courses[index];
      lastLaunch = button;
      launchStatus.hidden = false;
      launchStatus.textContent = 'Loading ' + course + '…';
      for (const control of courseButtons) control.disabled = true;
      let scheduled;
      try {
        scheduled = await window.NexusDailyGuide?.openToday?.(course);
      } catch {
        scheduled = false;
      } finally {
        for (const control of courseButtons) control.disabled = false;
      }
      if (!scheduled) {
        launchStatus.textContent = 'Could not load a scheduled ' + course + ' lesson for today. Check the Daily Guide.';
        return;
      }
      if (window.nexusModeAPI?.get().mode !== 'regular') return;
      launchStatus.hidden = true;
      status.textContent = course + ' · Today’s Daily Guide lesson';
      teaching = true;
      launch.hidden = true;
      panel.showPopover();
      go(0);
      select.focus({preventScroll:true});
    };
  });
  const presentation = document.getElementById('open-workspace');
  const artwork = presentation && getComputedStyle(presentation,'::before').backgroundImage;
  for (const button of [launch,panel].map(container => container.querySelector('[data-scroll-lesson]'))) {
    if (artwork && artwork !== 'none') {
      button.style.setProperty('--teach-presentation-icon',artwork);
      button.setAttribute('data-presentation-icon','');
    }
    const openPresentation = window.openNexusScrollPresentation || window.openNexusScrollLesson;
    button.hidden = !openPresentation;
    button.onclick = () => {
      const opened = openPresentation(button);
      if (!opened && !teaching) {
        launchStatus.hidden = false;
        launchStatus.textContent = 'Scroll Lesson is available in Regular Lesson mode.';
      }
    };
  }
  back.onclick = () => {if (step > 0) go(step - 1);};
  next.onclick = () => {if (step + 1 < phases.length) go(step + 1); else close();};
  select.onchange = () => go(Number(select.value));
  regents.onclick = () => document.getElementById('apply-extend-regents')?.click();
  panel.querySelector('[data-close]').onclick = close;
  frame.addEventListener('load',() => {
    if (teaching && modePending && frame.dataset.lessonSection === 'cooldown') {
      window.showNexusLearningCheck?.(modePending);
    }
  });
  window.addEventListener('nexus-mode-change',() => {
    if (window.nexusModeAPI?.get().mode === 'regular') return;
    if (teaching) close();
    if (check.open) check.close();
  });

  function setRevealed(visible) {
    responses.hidden = !visible;
    reveal.textContent = visible ? 'Hide answer' : 'Reveal answer';
    reveal.setAttribute('aria-expanded',String(visible));
  }
  function renderCheck(item) {
    for (const field of fields) {
      check.querySelector(`[data-${field}]`).textContent = item[field];
      check.querySelector(`[data-edit-${field}]`).value = item[field];
    }
    editor.open = false;
    setRevealed(false);
  }
  panel.querySelector('[data-check]').onclick = () => {
    checkKey = window.classroomRegentsContext?.().key || '';
    renderCheck(checks.get(checkKey) || starter);
    check.showModal();
  };
  check.querySelector('[data-close]').onclick = () => check.close();
  reveal.onclick = () => setRevealed(responses.hidden);
  check.querySelector('[data-apply]').onclick = () => {
    const item = Object.fromEntries(fields.map(field =>
      [field,check.querySelector(`[data-edit-${field}]`).value.trim() || starter[field]]));
    checks.set(checkKey,item);
    renderCheck(item);
    reveal.focus();
  };
  document.addEventListener('toggle',event => {
    if (teaching && event.newState === 'open' && event.target.hasAttribute?.('data-nexus-focus-window') &&
      panel.matches(':popover-open')) {
      // Keep the teaching controls above the newly opened Focus window.
      panel.hidePopover();
      panel.showPopover();
    }
  },true);
})();
