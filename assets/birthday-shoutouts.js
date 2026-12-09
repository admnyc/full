(() => {
  'use strict';

  const storageKey = 'nexus-birthday-shoutouts-v1';
  const todayNY = () => new Intl.DateTimeFormat('en-CA',{
    timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'
  }).format(new Date());
  const months = Array.from({length:12},(_,month) =>
    new Intl.DateTimeFormat('en',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2024,month,1))));
  const daysIn = month => new Date(Date.UTC(2024,Number(month),0)).getUTCDate();
  function read() {
    try {
      const records = JSON.parse(localStorage.getItem(storageKey) || '[]');
      return Array.isArray(records) ? records : [];
    } catch {return [];}
  }

  window.mountNexusBirthdayShoutouts = (panel,periodNames) => {
    const body = panel.querySelector('.class-shoutout-body');
    const ryan = body.querySelector('iframe');
    const switcher = document.createElement('nav');
    switcher.className = 'birthday-tabs';
    switcher.setAttribute('aria-label','Shoutout types');
    switcher.innerHTML = '<button type="button" aria-pressed="true">Ryan</button><button type="button" aria-pressed="false">🎂 Birthdays</button>';
    const section = document.createElement('section');
    section.className = 'birthday-shoutouts';
    section.setAttribute('aria-label','Birthday shoutouts');
    section.hidden = true;
    section.innerHTML = `
      <div class="birthday-tools">
        <label>Class period <select data-period></select></label>
        <label>Celebrate date <input type="date" data-date required></label>
        <button type="button" data-show>Show birthday shoutout</button>
      </div>
      <p data-status role="status"></p>
      <div class="birthday-card" data-card tabindex="-1" hidden>
        <span aria-hidden="true">🎂</span>
        <strong>Happy Birthday!</strong>
        <div data-names></div>
        <button type="button" data-back>Back</button>
      </div>
      <details>
        <summary>Manage student birthdays</summary>
        <p>Saved in this browser. Use first names or nicknames.</p>
        <form class="birthday-form">
          <label>Display name <input data-name required maxlength="50" autocomplete="off"></label>
          <label>Month <select data-month required></select></label>
          <label>Day <select data-day required></select></label>
          <button type="submit" data-save>Add birthday</button>
          <button type="button" data-cancel hidden>Cancel edit</button>
        </form>
        <ul data-saved aria-label="Saved birthdays for this period"></ul>
      </details>`;
    body.prepend(switcher,section);

    const style = document.createElement('style');
    style.textContent = `
      #class-shoutout-pane [hidden] {display:none!important}
      .birthday-tabs,.birthday-tools,.birthday-form {display:flex;flex-wrap:wrap;align-items:end;gap:8px}
      .birthday-tabs {padding:8px;background:#eaf5fa}
      .birthday-shoutouts {overflow:auto;flex:1;padding:12px;color:#173c4c;font:15px/1.4 system-ui}
      .birthday-shoutouts label {display:grid;gap:4px}
      .birthday-shoutouts :is(input,select,button),.birthday-tabs button {
        min-height:40px;box-sizing:border-box;font:inherit;color:inherit;background:white;
        border:1px solid #90b2c0;border-radius:6px;padding:5px 8px;max-width:100%;
      }
      .birthday-tabs [aria-pressed="true"],.birthday-shoutouts [data-show] {background:#174b70;color:white}
      .birthday-shoutouts button:disabled {opacity:.6}
      .birthday-shoutouts details {margin-top:12px}
      .birthday-shoutouts li {margin:5px 0}
      .birthday-shoutouts li button {min-height:32px;margin-inline-start:6px}
      .birthday-card {
        margin:10px auto;padding:clamp(16px,4vw,42px);background:#fff1bf;
        border:2px solid #d7a94c;border-radius:12px;text-align:center;
      }
      .birthday-card :is(span,strong) {display:block;font-size:clamp(26px,5vw,60px)}
      .birthday-card [data-names] {font-size:clamp(22px,4vw,48px);font-weight:700;overflow-wrap:anywhere}
      .birthday-card button {margin-top:18px}
    `;
    document.head.append(style);

    const get = key => section.querySelector('[data-' + key + ']');
    const [ryanTab,birthdayTab] = switcher.querySelectorAll('button');
    const period = get('period'), date = get('date'), card = get('card'), status = get('status');
    const form = section.querySelector('form'), manager = section.querySelector('details');
    const name = get('name'), month = get('month'), day = get('day'), saved = get('saved');
    let edit = null;
    period.add(new Option('Choose a period',''));
    periodNames.forEach(label => period.add(new Option(label,label)));
    months.forEach((label,index) => month.add(new Option(label,String(index+1))));
    function setDays(value) {
      day.replaceChildren();
      for(let d=1;d<=daysIn(month.value);d++)day.add(new Option(String(d),String(d)));
      day.value = String(Math.min(Number(value) || 1,day.options.length));
    }
    function resetForm() {
      edit = null;
      form.reset();
      setDays(1);
      get('save').textContent = 'Add birthday';
      get('cancel').hidden = true;
    }
    function matching(records) {
      const [,m,d] = date.value.split('-').map(Number);
      return records.filter(item => item.period===period.value && item.month===m && item.day===d);
    }
    function render() {
      const records = read();
      const matches = matching(records);
      get('show').disabled = !matches.length;
      get('save').disabled = !period.value;
      status.textContent = !period.value ? 'Choose the period you want to show.' :
        matches.length ? `${matches.length} birthday shoutout${matches.length===1?'':'s'} ready.` :
        'No birthdays for this period on the selected date.';
      saved.replaceChildren();
      for(const item of records.filter(record => record.period===period.value)){
        const li = document.createElement('li');
        li.textContent = `${item.name} · ${months[item.month-1]} ${item.day}`;
        for(const action of ['Edit','Remove']){
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = action;
          button.setAttribute('aria-label',action+' '+item.name);
          button.onclick = () => {
            if(action==='Edit'){
              edit = item.id;
              name.value = item.name;
              month.value = String(item.month);
              setDays(item.day);
              get('save').textContent = 'Save changes';
              get('cancel').hidden = false;
              name.focus();
            }else if(window.confirm('Remove this birthday from this browser?')){
              if(write(read().filter(record => record.id!==item.id))){
                resetForm();
                render();
              }
            }
          };
          li.append(button);
        }
        saved.append(li);
      }
    }
    function write(records) {
      try {localStorage.setItem(storageKey,JSON.stringify(records));return true;}
      catch {status.textContent='This browser could not save the birthday.';return false;}
    }
    function closeCard() {
      card.hidden = true;
      get('names').replaceChildren();
      section.querySelector('.birthday-tools').hidden = false;
      status.hidden = false;
      manager.hidden = false;
    }
    function selectTab(birthday) {
      closeCard();
      manager.open = false;
      resetForm();
      birthdayTab.setAttribute('aria-pressed',String(birthday));
      ryanTab.setAttribute('aria-pressed',String(!birthday));
      ryan.hidden = birthday;
      section.hidden = !birthday;
      if(birthday)render();
    }
    ryanTab.onclick = () => selectTab(false);
    birthdayTab.onclick = () => selectTab(true);
    period.onchange = () => {closeCard();resetForm();render();};
    date.onchange = () => {closeCard();render();};
    month.onchange = () => setDays(day.value);
    get('cancel').onclick = resetForm;
    form.onsubmit = event => {
      event.preventDefault();
      const displayName = name.value.trim();
      if(!period.value || !displayName)return;
      const records = read();
      const item = {id:edit || crypto.randomUUID(),period:period.value,name:displayName,month:Number(month.value),day:Number(day.value)};
      const index = records.findIndex(record => record.id===item.id);
      if(index<0)records.push(item);else records[index]=item;
      if(write(records)){resetForm();render();}
    };
    get('show').onclick = () => {
      const matches = matching(read());
      if(!matches.length){render();return;}
      get('names').replaceChildren(...matches.map(item=>{
        const row = document.createElement('div');
        row.textContent = item.name;
        return row;
      }));
      manager.open = false;
      manager.hidden = true;
      section.querySelector('.birthday-tools').hidden = true;
      status.hidden = true;
      card.hidden = false;
      card.focus();
    };
    get('back').onclick = () => {closeCard();render();get('show').focus();};
    return currentPeriod => {
      period.value = periodNames.includes(currentPeriod) ? currentPeriod : '';
      date.value = todayNY();
      selectTab(false);
    };
  };
})();
