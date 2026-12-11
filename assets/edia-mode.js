(() => {
  const mode = window.nexusModeAPI;
  const viewport = document.getElementById('material-content-viewport');
  if (!mode || !viewport) return;

  const topicLimit = 100;
  const storagePrefix = 'nexus-edia-topic-v1|';
  const topics = new Map();
  const course = document.getElementById('course-select');
  const logo = new URL('edia-logo.png', document.currentScript.src).href;
  const page = document.createElement('section');
  page.id = 'nexus-edia-page';
  page.hidden = true;
  page.setAttribute('aria-labelledby', 'nexus-edia-title');
  page.innerHTML = `
    <div class="nexus-edia-brand">
      <img alt="" width="58" height="58">
      <h1 id="nexus-edia-title">Edia Assignment</h1>
    </div>
    <p data-edia-objective></p>
    <div class="nexus-edia-actions">
      <a href="https://edia.app/login" target="_blank" rel="noopener noreferrer">
        <img alt="" width="24" height="24"> Sign in to Edia ↗
      </a>
      <button type="button" data-edit-edia-topic>Edit topic</button>
      <button type="button" data-open-edia-standards>Standards</button>
    </div>`;
  for (const image of page.querySelectorAll('img')) image.src = logo;
  const workspace = document.createElement('div');
  workspace.id = 'nexus-edia-workspace';
  workspace.hidden = true;
  const standards = document.createElement('aside');
  standards.id = 'nexus-edia-standards';
  standards.setAttribute('aria-label', 'Edia standards column');
  workspace.append(page, standards);
  viewport.append(workspace);

  const field = document.createElement('label');
  field.className = 'classroom-setting-field';
  field.textContent = 'Edia assignment topic';
  field.htmlFor = 'nexus-edia-topic';
  const input = document.createElement('input');
  input.id = field.htmlFor;
  input.type = 'text';
  input.maxLength = topicLimit;
  input.placeholder = 'Example: Solving systems of equations';
  field.append(input);

  function topic() {
    const key = storagePrefix + course.value;
    if (!topics.has(key)) {
      let saved = '';
      try { saved = localStorage.getItem(key) || ''; } catch {}
      topics.set(key, saved.slice(0, topicLimit));
    }
    return topics.get(key).trim();
  }

  window.nexusEdiaObjective = () => {
    const title = topic().replace(/[.!?]+$/, '');
    return 'By the end of class, students will complete the assigned Edia task' +
      (title ? ' on ' + title + '.' : '.');
  };

  let wasActive = false;
  function render() {
    const currentMode = mode.get().mode;
    const active = currentMode === 'edia';
    workspace.hidden = page.hidden = field.hidden = !active;
    if (active || (wasActive && currentMode !== 'assessment')) {
      window.nexusRefreshLessonObjective();
    }
    wasActive = active;
    if (!active) return;
    page.querySelector('[data-edia-objective]').textContent = window.nexusEdiaObjective();
    if (document.activeElement !== input) input.value = topic();
  }

  window.installNexusEdiaTopic = settings => {
    settings.append(field);
    render();
  };
  input.addEventListener('input', () => {
    const key = storagePrefix + course.value;
    topics.set(key, input.value);
    try { localStorage.setItem(key, input.value.trim()); } catch {}
    render();
  });
  page.querySelector('[data-edit-edia-topic]').addEventListener('click', () => {
    document.getElementById('classroom-settings-toggle').click();
    input.focus();
  });

  page.querySelector('[data-open-edia-standards]').addEventListener('click', event => {
    window.openAllLessonStandards?.(event.currentTarget);
  });

  window.addEventListener('nexus-mode-change', render);
  course.addEventListener('change', render);
  render();
})();
