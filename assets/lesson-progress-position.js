(() => {
  const original = document.getElementById('objective-phase-progress');
  let saved = 'left';
  try {if (localStorage.getItem('nexus-progress-position') === 'top') saved = 'top';} catch {}
  // Set the layout before weather or typography initialization can run.
  document.body.dataset.progressPosition = saved;
  const rail = document.createElement('nav');
  rail.id = 'lesson-progress-left';
  rail.setAttribute('aria-label','Lesson phases');
  const style = document.createElement('style');
  style.textContent = `
    #lesson-progress-left {
      --phase-background:color-mix(in srgb,var(--site-objective,#155381) 88%,white);
      position:fixed;inset:0 auto 0 0;width:max-content;display:flex;flex-direction:column;
      gap:0;padding:0;box-sizing:border-box;background:var(--phase-background);z-index:2200;
      font-family:var(--phase-font-family,Georgia,serif);
    }
    #lesson-progress-left > button {
      display:grid;grid-template-columns:max-content;grid-template-rows:auto minmax(0,1fr) 20px;
      align-items:center;justify-content:center;justify-items:center;min-height:0;flex:1;gap:5px;padding:7px 4px;
      box-sizing:border-box;border:0;border-block-end:1px solid #a5c0b1;border-radius:0;
      background:var(--phase-background);color:#fff;font-family:inherit;cursor:pointer;overflow:hidden;
    }
    #lesson-progress-left > button[aria-pressed=true] {background:color-mix(in srgb,var(--phase-background) 76%,black)}
    #lesson-progress-left > button.active:not([aria-pressed=true]) {background:linear-gradient(to bottom,#ffffff30 var(--phase-progress),transparent var(--phase-progress)),var(--phase-background)}
    #lesson-progress-left .vertical-phase-icon {display:block;inline-size:100%;contain:inline-size}
    #lesson-progress-left .vertical-phase-icon svg {
      display:block;width:100%;height:auto;aspect-ratio:1;fill:none;stroke:currentColor;
      stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;
    }
    #lesson-progress-left .vertical-phase-label {
      writing-mode:vertical-rl;text-orientation:mixed;font-size:20px;font-weight:700;
      line-height:1.1;white-space:nowrap;min-height:0;max-height:100%;height:100%;
      display:flex;align-items:center;justify-content:center;overflow:hidden;
    }
    #lesson-progress-left .vertical-phase-time {
      font-size:16px;font-weight:700;line-height:20px;white-space:nowrap;
    }
    @media(max-height:600px) {
      #lesson-progress-left > button {padding-block:4px;gap:3px;grid-template-rows:auto minmax(0,1fr) 18px}
      #lesson-progress-left .vertical-phase-time {font-size:14px;line-height:18px}
    }
    html body .header-objective-copy.header-objective-copy:has(#objective-weather-box) {grid-template-columns:max-content minmax(0,1fr) max-content!important}
    html body :is(#learning-header,#objective-side-slot) .header-objective-copy:has(> #objective-text) > #objective-label#objective-label {
      display:block!important;white-space:nowrap!important;text-transform:none!important;letter-spacing:normal!important;
      height:auto!important;min-height:0!important;align-self:start!important;align-content:start!important;text-align:left!important;
      font-family:var(--objective-label-family,Georgia,serif)!important;
      font-size:var(--objective-label-size,26px)!important;
      font-weight:var(--objective-label-weight,700)!important;
      line-height:var(--objective-label-line-height,1.15)!important;
      padding:0 4px!important;margin:0!important;border-width:1px!important;box-sizing:border-box!important;
    }
    html body #objective-weather-box,html body #objective-weather-box * {color:#173c32!important;-webkit-text-fill-color:#173c32!important}
    html body #objective-weather-box > .objective-size-controls {
      position:relative!important;grid-column:1;grid-row:1;place-self:center end;
      margin:0!important;z-index:5!important;
    }
    html body #objective-weather-box #objective-actions-menu > summary {
      width:var(--weather-gear-size)!important;height:var(--weather-gear-size)!important;
      min-width:0!important;min-height:0!important;
      font:700 min(20px,calc(var(--weather-font) * .55))/1 Arial!important;padding:0!important;
    }
    html body #objective-weather-box #objective-actions-menu > .heading-controls-panel {
      right:0!important;left:auto!important;
    }
    #objective-weather-box {
      --weather-font:var(--objective-label-size,26px);
      --weather-family:var(--objective-label-family,Georgia,serif);
      --weather-line-height:var(--objective-label-line-height,1.15em);
      --weather-gear-size:min(var(--weather-line-height),calc(var(--weather-font) * .8));
      grid-column:3!important;grid-row:2!important;align-self:start;justify-self:start;
      display:grid;grid-template-columns:max-content;grid-template-rows:auto auto;
      border:1px solid #8db7db;border-radius:8px;padding:0 4px;box-sizing:border-box;
      position:relative;isolation:isolate;background:var(--weather-sky,linear-gradient(#c5e5ff,#edf7ff))!important;color:#173c32;
      font:var(--objective-label-weight,700) var(--weather-font)/var(--weather-line-height) var(--weather-family);overflow:visible;
    }
    #objective-weather-box[hidden] {display:none}
    #objective-weather-box::before {
      content:var(--weather-art,'');position:absolute;inset:0;z-index:-1;
      display:flex;align-items:center;justify-content:center;font-size:2.65em;
      opacity:.24;white-space:pre-wrap;line-height:1;pointer-events:none;
    }
    #objective-weather-box > .weather-date-and-time {
      display:grid!important;grid-column:1/-1;grid-row:1/-1;
      grid-template-columns:subgrid;grid-template-rows:subgrid;
      align-items:center;justify-items:start;white-space:nowrap!important;
    }
    #objective-weather-box > button {
      position:static!important;min-width:0!important;min-height:0!important;padding:0!important;
      margin:0!important;border:0!important;background:transparent!important;color:#173c32!important;
      font:inherit!important;
    }
    #objective-weather-box .fixed-headline-date {grid-column:1;grid-row:1}
    #objective-weather-box:has(> .objective-size-controls) .fixed-headline-date {
      padding-inline-end:calc(var(--weather-gear-size) + 4px);
    }
    #objective-weather-box .weather-time-line {
      grid-column:1;grid-row:2;display:flex;align-items:center;justify-self:stretch;
    }
    #objective-weather-box .phase-current-time {margin-inline-end:auto}
    #objective-weather-box .weather-date-and-time span {font:inherit!important}
    html body[data-progress-position=left] #announcement-bar .announcement-label {
      font:700 13px/1.2 Arial!important;white-space:nowrap!important;padding:6px 10px!important;
    }
    html body[data-progress-position=left] main.shell.shell {margin-left:var(--lesson-progress-width,48px)!important;width:calc(100% - var(--lesson-progress-width,48px))!important}
    /* Restore the full row when docked-tool compact rules are active. */
    html body[data-progress-position=top] #objective-phase-progress#objective-phase-progress#objective-phase-progress {
      display:grid!important;visibility:visible!important;
      grid-template-columns:repeat(4,minmax(0,1fr))!important;
    }
    html body[data-progress-position=top] #objective-phase-progress#objective-phase-progress#objective-phase-progress:has(> .lesson-starts-in:not([hidden])) {
      grid-template-columns:88px repeat(4,minmax(0,1fr))!important;
    }
    html body[data-progress-position=top] #objective-phase-progress#objective-phase-progress#objective-phase-progress:has(> .school-passing-time:not([hidden])) {
      grid-template-columns:repeat(4,minmax(0,1fr)) 88px!important;
    }
    html body[data-progress-position=top] #objective-phase-progress#objective-phase-progress#objective-phase-progress:has(> .lesson-starts-in:not([hidden])):has(> .school-passing-time:not([hidden])) {
      grid-template-columns:88px repeat(4,minmax(0,1fr)) 88px!important;
    }
    html body[data-progress-position=top] #objective-phase-progress#objective-phase-progress#objective-phase-progress > .objective-phase-segment {
      display:flex!important;visibility:visible!important;
      grid-column:auto!important;grid-row:1!important;width:auto!important;
    }
    html body[data-progress-position=top] #objective-phase-progress#objective-phase-progress#objective-phase-progress > :is(.phase-switch-select,.phase-switch-chevron) {
      display:none!important;
    }
    html body[data-progress-position=left] #objective-phase-progress#objective-phase-progress {display:none!important}
  `;
  document.head.append(style);
  const phases = [
    ['Overview','10:00'],
    ['Activity','15:00'],
    ['Practice','15:00'],
    ['Closure','5:00'],
  ];
  const originalButtons = [...original.querySelectorAll('.objective-phase-segment')];
  phases.forEach(([label,time],i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label',label);
    const source = originalButtons[i];
    const symbol = source?.querySelector('.objective-phase-icon')?.cloneNode(true) || document.createElement('span');
    symbol.className = 'vertical-phase-icon';
    const text = document.createElement('span');
    text.className = 'vertical-phase-label';
    text.textContent = label;
    const clock = document.createElement('span');
    clock.className = 'vertical-phase-time';
    clock.textContent = time;
    button.append(symbol);
    button.append(text);
    button.append(clock);
    if (source) button.onclick = () => source.click();
    function sync() {
      const timeText = source?.querySelector('.objective-phase-time')?.textContent.trim();
      clock.textContent = timeText || time;
      clock.setAttribute('aria-label',timeText || time);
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
  function fitLabels() {
    for (const label of rail.querySelectorAll('.vertical-phase-label')) {
      if (!label.clientHeight) continue;
      const range = document.createRange();
      range.selectNodeContents(label);
      let size = 20;
      label.style.fontSize = size + 'px';
      while (size > 9 && range.getBoundingClientRect().height > label.clientHeight - 2) {
        label.style.fontSize = --size + 'px';
      }
    }
  }
  new ResizeObserver(() => {
    const {width} = rail.getBoundingClientRect();
    if (width) document.body.style.setProperty('--lesson-progress-width',width + 'px');
    fitLabels();
  }).observe(rail);
  document.fonts?.ready.then(fitLabels);
  const weatherBox = document.createElement('div');
  weatherBox.className = 'phase-weather-box';
  weatherBox.id = 'objective-weather-box';
  weatherBox.hidden = true;
  const objectiveLabel = document.getElementById('objective-label');
  objectiveLabel.closest('.header-objective-copy').append(weatherBox);
  const objectiveCopy = objectiveLabel.closest('.header-objective-copy');
  const objectiveTools = objectiveCopy.querySelector('.objective-size-controls');
  const objectiveText = document.getElementById('objective-text');
  function syncObjectiveTypography() {
    const {fontFamily,fontSize,fontWeight,lineHeight} = getComputedStyle(objectiveText);
    objectiveCopy.style.setProperty('--objective-label-family',fontFamily);
    objectiveCopy.style.setProperty('--objective-label-size',fontSize);
    objectiveCopy.style.setProperty('--objective-label-weight',fontWeight);
    objectiveCopy.style.setProperty('--objective-label-line-height',lineHeight);
    if (rail.style.getPropertyValue('--phase-font-family') !== fontFamily) {
      rail.style.setProperty('--phase-font-family',fontFamily);
      fitLabels();
    }
  }
  new MutationObserver(syncObjectiveTypography).observe(objectiveText,{attributes:true,attributeFilter:['style']});
  new ResizeObserver(() => requestAnimationFrame(syncObjectiveTypography)).observe(objectiveText);
  document.fonts?.ready.then(syncObjectiveTypography);
  const announcements = document.querySelector('#announcement-bar .announcement-label');
  const mountForecast = window.mountClassroomForecast;
  const currentTime = document.createElement('span');
  currentTime.className = 'phase-current-time';
  const timeFormat = new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'});
  function updateTime() {currentTime.textContent = timeFormat.format(new Date());}
  let lastWeather;
  function placeWeather() {
    if (!lastWeather) return;
    const [label,date,weather] = lastWeather;
    mountForecast(label,date,weather);
    if (document.body.dataset.progressPosition !== 'left') {
      weatherBox.hidden = true;
      if (objectiveTools?.parentElement === weatherBox) objectiveCopy.append(objectiveTools);
      return;
    }
    const trigger = label.querySelector('#classroom-forecast-trigger');
    const dateNode = trigger?.querySelector('.fixed-headline-date') || date;
    const dateParts = new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',month:'short',day:'numeric'}).formatToParts(new Date());
    const part = type => dateParts.find(value => value.type === type)?.value || '';
    const weekday = document.createElement('span');
    weekday.textContent = part('weekday') + ', ' + part('month') + ' ' + part('day');
    dateNode.replaceChildren(weekday);
    const conditions = weather?.title || '';
    const kind = /thunder/i.test(conditions) ? 'storm' : /snow|ice|sleet/i.test(conditions) ? 'snow' : /rain|drizzle|shower/i.test(conditions) ? 'rain' : /fog|mist/i.test(conditions) ? 'fog' : /cloud|overcast/i.test(conditions) ? 'cloud' : /clear|sun/i.test(conditions) ? 'sun' : 'unknown';
    const scenes = {
      sun:['linear-gradient(145deg,#ffe792,#9ddcff)','☀️'],
      cloud:['linear-gradient(#b5cfdf,#edf2f5)','☁️ ☁️'],
      rain:['linear-gradient(#a8c2d8,#d7e9f4)','🌧️'],
      snow:['linear-gradient(#ccdfef,#fff)','❄️ ❄️ ❄️'],
      storm:['linear-gradient(#a5b3ce,#dce3f2)','⛈️'],
      fog:['linear-gradient(#cbd4d9,#f0f2f3)','🌫️'],
      unknown:['linear-gradient(#c5e5ff,#edf7ff)','']
    };
    weatherBox.dataset.weather = kind;
    weatherBox.style.setProperty('--weather-sky',scenes[kind][0]);
    weatherBox.style.setProperty('--weather-art',JSON.stringify(scenes[kind][1]));
    const weatherIcon = document.createElement('span');
    weatherIcon.setAttribute('aria-hidden','true');
    weatherIcon.textContent = ({sun:'☀️',cloud:'☁️',rain:'🌧️',snow:'❄️',storm:'⛈️',fog:'🌫️',unknown:'🌤️'}[kind]);
    if (weather) weather.textContent = weather.textContent.match(/-?\d+°F/)?.[0] || '';
    const weatherTimeLine = document.createElement('span');
    weatherTimeLine.className = 'weather-time-line';
    weatherTimeLine.append(currentTime,weatherIcon);
    if (weather) weatherTimeLine.append(weather);
    const weatherDateAndTime = trigger || document.createElement('span');
    weatherDateAndTime.className = 'weather-date-and-time';
    weatherDateAndTime.replaceChildren(dateNode,weatherTimeLine);
    weatherBox.replaceChildren(weatherDateAndTime);
    if (objectiveTools) weatherBox.append(objectiveTools);
    weatherBox.hidden = false;
    updateTime();
    label.textContent = 'Updates';
  }
  window.mountClassroomForecast = (...args) => {
    lastWeather = args;
    placeWeather();
  };
  const date = announcements?.querySelector('.fixed-headline-date')?.cloneNode(true);
  const weather = announcements?.querySelector('.fixed-headline-weather')?.cloneNode(true);
  if (announcements && date) lastWeather = [announcements,date,weather];
  setInterval(updateTime,1000);
  function setPosition(position) {
    document.body.dataset.progressPosition = position;
    rail.hidden = position !== 'left';
    rail.style.display = position === 'left' ? '' : 'none';
    try {localStorage.setItem('nexus-progress-position',position);} catch {}
    placeWeather();
    fitLabels();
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
  setPosition(saved);
})();
