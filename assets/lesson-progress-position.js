(() => {
  const original = document.getElementById('objective-phase-progress');
  const rail = document.createElement('nav');
  rail.id = 'lesson-progress-left';
  rail.setAttribute('aria-label','Lesson phases');
  const style = document.createElement('style');
  style.textContent = `
    #lesson-progress-left {
      position:fixed;inset:0 auto 0 0;width:82px;display:flex;flex-direction:column;
      gap:4px;padding:4px;box-sizing:border-box;background:#fff;z-index:2200;
      font-family:Arial,sans-serif;
    }
    #lesson-progress-left > button {
      display:flex;flex-direction:column;align-items:center;justify-content:center;
      min-height:0;flex:1;gap:8px;width:100%;padding:7px 4px;box-sizing:border-box;
      border:1px solid #a5c0b1;border-radius:8px;background:#e7f3e9;color:#173c32;
      cursor:pointer;overflow:hidden;
    }
    #lesson-progress-left > button:first-child,
    #lesson-progress-left > button:last-child {
      flex:0 0 82px;background:#e5e7eb;border-color:#b2b7bd;color:#343b45;
    }
    #lesson-progress-left > button[aria-pressed=true] {box-shadow:inset -4px 0 #00848a}
    #lesson-progress-left > button.active {background:linear-gradient(to bottom,#bdded3 var(--phase-progress),#e7f3e9 var(--phase-progress))}
    @media(max-height:700px){
      #lesson-progress-left > button:first-child,#lesson-progress-left > button:last-child {flex-basis:54px}
      #lesson-progress-left .vertical-phase-label {font-size:16px!important}
      #lesson-progress-left > button {gap:3px}
    }
    #lesson-progress-left .vertical-phase-icon {font-size:25px;line-height:1}
    #lesson-progress-left .vertical-phase-label {
      writing-mode:vertical-rl;text-orientation:mixed;font-size:20px;font-weight:700;
      line-height:1;white-space:nowrap;flex:1;display:flex;justify-content:center;
    }
    #lesson-progress-left .vertical-phase-time {font-size:17px;font-weight:700;line-height:1}
    html body[data-progress-position=left] main.shell.shell {margin-left:82px!important;width:calc(100% - 82px)!important}
    html body[data-progress-position=left] #objective-phase-progress#objective-phase-progress {display:none!important}
  `;
  document.head.append(style);
  const phases = [
    ['🚶','Preparation','2:00',null],
    ['📖','Overview','10:00','summary'],
    ['👥','Activity','15:00','activity'],
    ['✎','Application','15:00','practice'],
    ['⚑','Closure','5:00','cooldown'],
    ['🚶','Passing time','3:00',null]
  ];
  const originalButtons = [...original.querySelectorAll('.objective-phase-segment')];
  phases.forEach(([icon,label,time,phase],i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label',label);
    button.setAttribute('aria-pressed',String(i === 1));
    const source = phase ? originalButtons[i-1] : null;
    const symbol = document.createElement('span');
    symbol.className = 'vertical-phase-icon';
    symbol.textContent = icon;
    const text = document.createElement('span');
    text.className = 'vertical-phase-label';
    text.textContent = label;
    const clock = document.createElement('span');
    clock.className = 'vertical-phase-time';
    clock.textContent = time;
    button.append(symbol);
    if (phase) button.append(text);
    button.append(clock);
    if (source) button.onclick = () => source.click();
    const timerSource = source || original.querySelector(i === 0 ? '.lesson-starts-in' : '.school-passing-time');
    function sync() {
      const timeText = timerSource?.querySelector('.objective-phase-time,.passing-time-countdown')?.textContent.trim();
      clock.textContent = timeText || time;
      const current = source?.getAttribute('aria-current') === 'step';
      button.setAttribute('aria-pressed',String(current));
      if (current) button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
      button.classList.toggle('active',Boolean(source?.classList.contains('active')));
      const fill = source?.querySelector('.objective-phase-fill')?.style.width || '0%';
      button.style.setProperty('--phase-progress',fill);
    }
    new MutationObserver(sync).observe(original,{attributes:true,childList:true,subtree:true,characterData:true});
    sync();
    rail.append(button);
  });
  document.body.append(rail);
  function setPosition(position) {
    document.body.dataset.progressPosition = position;
    rail.hidden = position !== 'left';
    rail.style.display = position === 'left' ? '' : 'none';
    try {localStorage.setItem('nexus-progress-position',position);} catch {}
    window.dispatchEvent(new Event('resize'));
  }
  const install = window.installNexusDisplaySettings;
  window.installNexusDisplaySettings = dialog => {
    install?.(dialog);
    const field = document.createElement('label');
    field.className = 'classroom-setting-field';
    field.textContent = 'Lesson progress position';
    const select = document.createElement('select');
    select.add(new Option('Across the top','top'));
    select.add(new Option('Down the left side','left'));
    select.value = document.body.dataset.progressPosition;
    select.onchange = () => setPosition(select.value);
    field.append(select);
    dialog.append(field);
  };
  let saved = 'left';
  try {if (localStorage.getItem('nexus-progress-position') === 'top') saved = 'top';} catch {}
  setPosition(saved);
})();
