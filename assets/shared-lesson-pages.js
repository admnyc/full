(() => {
  'use strict';

  const endpoint = 'https://ygjgqwyucumsaiuogebd.supabase.co/functions/v1/nexus-shared-lesson-pages';
  const lessons = new Map();
  let activeLesson = '';
  let authorizationDialog;

  function stateFor(lesson) {
    if (!lessons.has(lesson)) lessons.set(lesson, {pages:new Map(), version:0, reading:false});
    return lessons.get(lesson);
  }

  function notify(lesson) {
    window.dispatchEvent(new CustomEvent('nexus-shared-pages-changed', {detail:lesson}));
  }

  async function refresh(lesson) {
    if (!lesson || document.hidden) return;
    const state = stateFor(lesson);
    if (state.reading) return;
    state.reading = true;
    const {version} = state;
    try {
      const url = new URL(endpoint);
      url.searchParams.set('lesson', lesson);
      const response = await fetch(url, {signal:AbortSignal.timeout(10000)});
      if (!response.ok) return;
      const {pages} = await response.json();
      if (!Array.isArray(pages) || state.version !== version) return;
      const updated = new Map(pages.map(({field,page}) => [field,page]));
      if (updated.size === state.pages.size && [...updated].every(([field,page]) => state.pages.get(field) === page)) return;
      state.pages = updated;
      notify(lesson);
    } catch {
      // Keep the last received values while the network is unavailable.
    } finally {
      state.reading = false;
    }
  }

  function save(lesson, field, page) {
    if (!lesson || authorizationDialog) return Promise.resolve(false);
    return new Promise(resolve => {
      const dialog = document.createElement('dialog');
      authorizationDialog = dialog;
      let saved = false;
      dialog.setAttribute('aria-labelledby','nexus-page-sharing-title');
      dialog.style.cssText = 'box-sizing:border-box;max-width:min(420px,calc(100% - 24px));padding:20px;border:1px solid #91b7c0;border-radius:10px;background:white;color:#173451;font:16px/1.4 system-ui,sans-serif';
      dialog.innerHTML = `
        <form>
          <h2 id="nexus-page-sharing-title" style="font-size:1.2em;margin:0">Share page with other classrooms</h2>
          <p>Enter your Settings PIN to save this page update on Nexus.</p>
          <label style="display:grid;gap:4px">Settings PIN
            <input type="password" inputmode="numeric" autocomplete="off" required
              pattern="[0-9]{5}" maxlength="5" style="box-sizing:border-box;min-height:44px;font:inherit" autofocus>
          </label>
          <p role="alert" hidden></p>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
            <button type="button" style="min-height:44px;font:inherit">Cancel</button>
            <button type="submit" style="min-height:44px;font:inherit">Save for classrooms</button>
          </div>
        </form>`;
      const form = dialog.querySelector('form');
      const input = form.querySelector('input');
      const cancel = form.querySelector('[type="button"]');
      const submit = form.querySelector('[type="submit"]');
      const error = form.querySelector('[role="alert"]');
      cancel.addEventListener('click', () => dialog.close());
      dialog.addEventListener('cancel', event => { if (submit.disabled) event.preventDefault(); });
      dialog.addEventListener('close', () => {
        authorizationDialog = undefined;
        dialog.remove();
        resolve(saved);
      }, {once:true});
      form.addEventListener('submit', async event => {
        event.preventDefault();
        cancel.disabled = submit.disabled = input.disabled = true;
        error.hidden = true;
        try {
          const response = await fetch(endpoint, {
            method:'POST', headers:{'Content-Type':'application/json'},
            body:JSON.stringify({lesson,field,page,pin:input.value}),
            signal:AbortSignal.timeout(24000)
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.message || 'Nexus could not save the shared page.');
          const state = stateFor(lesson);
          state.version++;
          state.pages.set(result.field,result.page);
          saved = true;
          dialog.close();
          notify(lesson);
        } catch (failure) {
          error.textContent = failure instanceof Error && failure.name === 'Error'
            ? failure.message : 'Nexus could not confirm the save. Refresh before trying again.';
          error.hidden = false;
        } finally {
          input.value = '';
          cancel.disabled = submit.disabled = input.disabled = false;
          if (!saved) input.focus();
        }
      });
      document.body.append(dialog);
      dialog.showModal();
    });
  }

  window.nexusSharedLessonPages = {
    show(lesson) {
      if (lesson === activeLesson) return;
      activeLesson = lesson;
      void refresh(lesson);
    },
    get(lesson,field) { return lessons.get(lesson)?.pages.get(field); },
    save
  };
  window.setInterval(() => { void refresh(activeLesson); }, 10000);
  document.addEventListener('visibilitychange', () => { void refresh(activeLesson); });
})();
