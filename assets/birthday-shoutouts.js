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
    const availablePeriods = periodNames.filter(label => ['Period 3','Period 4','Period 5','Period 8'].includes(label));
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
        <label>Birthday view <select data-view><option value="month">Month</option><option value="day">Day</option></select></label>
        <label>Birthday month <select data-view-month></select></label>
        <label data-day-control>Birthday day <select data-view-day></select></label>
        <button type="button" data-show>Show birthday shoutout</button>
      </div>
      <p data-status role="status"></p>
      <ul data-preview aria-label="Birthdays for the selected period" hidden></ul>
      <div class="birthday-card" data-card tabindex="-1" hidden>
        <span aria-hidden="true">🎂</span>
        <strong data-card-title>Happy Birthday!</strong>
        <div data-names></div>
        <button type="button" data-back>Back</button>
      </div>
      <details>
        <summary>Manage student birthdays</summary>
        <p>Saved in this browser. Use first names or nicknames.</p>
        <label>Import birthday CSV
          <input type="file" data-import accept=".csv,text/csv">
        </label>
        <p data-import-status role="status"></p>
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
    const period = get('period'), card = get('card'), status = get('status');
    const view = get('view'), viewMonth = get('view-month'), viewDay = get('view-day');
    const preview = get('preview');
    const form = section.querySelector('form'), manager = section.querySelector('details');
    const name = get('name'), month = get('month'), day = get('day'), saved = get('saved');
    let edit = null;
    period.add(new Option('Choose a period',''));
    availablePeriods.forEach(label => period.add(new Option(label,label)));
    for (const select of [month,viewMonth]) {
      months.forEach((label,index) => select.add(new Option(label,String(index+1))));
    }
    function setDays(select,monthNumber,value) {
      select.replaceChildren();
      for(let d=1;d<=daysIn(monthNumber);d++)select.add(new Option(String(d),String(d)));
      select.value = String(Math.min(Number(value) || 1,select.options.length));
    }
    function resetForm() {
      edit = null;
      form.reset();
      setDays(day,month.value,1);
      get('save').textContent = 'Add birthday';
      get('cancel').hidden = true;
    }
    function matching(records) {
      return records.filter(item => item.period === period.value && item.month === Number(viewMonth.value) &&
        (view.value === 'month' || item.day === Number(viewDay.value)))
        .sort((a,b) => a.day - b.day || a.name.localeCompare(b.name));
    }
    function render() {
      const records = read();
      const matches = matching(records);
      get('save').disabled = !period.value;
      status.textContent = !records.length ? 'No birthday roster is saved in this browser. Use Import birthday CSV to get started.' :
        !period.value ? 'Choose the period you want to show.' :
        matches.length ? `${matches.length} birthday shoutout${matches.length===1?'':'s'} ready.` :
        (view.value === 'month' ? 'No birthdays for this period in the selected month.' :
          'No birthdays for this period on the selected day.');
      preview.hidden = !matches.length;
      preview.replaceChildren(...matches.map(item => {
        const row = document.createElement('li');
        row.textContent = item.name + ' — ' + months[item.month-1] + ' ' + item.day;
        return row;
      }));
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
              setDays(day,month.value,item.day);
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
    const importFile = get('import');
    const importStatus = get('import-status');
    const headerKey = value => value.trim().toLowerCase().replace(/[^a-z]/g,'');
    const headings = ['firstname','classperiod','birthday'];
    const recordKey = item => JSON.stringify([item.period,item.name.toLowerCase(),item.month,item.day]);
    function parseBirthday(value) {
      const named = /^([a-z]+)\s+(\d{1,2})$/i.exec(value);
      const numeric = /^(\d{1,2})[/-](\d{1,2})$/.exec(value);
      const month = named ? months.findIndex(label => label.toLowerCase() === named[1].toLowerCase() ||
        label.slice(0,3).toLowerCase() === named[1].toLowerCase()) + 1 : Number(numeric?.[1]);
      const day = Number(named?.[2] || numeric?.[2]);
      return month >= 1 && month <= 12 && day >= 1 && day <= daysIn(month) ? {month,day} : null;
    }
    importFile.onchange = async () => {
      const file = importFile.files[0];
      if (!file) return;
      importFile.disabled = true;
      try {
        const csv = await file.text();
        const rows = window.NexusDailyGuide.parseCSV(csv.replace(/^\uFEFF/,''));
        const headerRow = rows.findIndex(row => headings.every(key => row.some(cell => headerKey(cell) === key)));
        if (headerRow < 0) throw Error('Use a CSV with First name, Class period, and Birthday columns.');
        const columns = headings.map(key => rows[headerRow].findIndex(cell => headerKey(cell) === key));
        const incoming = [];
        const invalid = [];
        for (const [index,row] of rows.entries()) {
          if (index <= headerRow || !row.some(cell => cell.trim())) continue;
          const [name,section,birthday] = columns.map(column => row[column]?.trim() || '');
          const period = availablePeriods.find(label => label.toLowerCase() === section.toLowerCase() ||
            label.replace(/^Period /i,'') === section);
          const date = parseBirthday(birthday);
          if (!name || name.length > 50 || !period || !date) invalid.push(index+1);
          else incoming.push({name,period,...date});
        }
        if (invalid.length) throw Error('Check the name, period, and birthday on CSV row ' + invalid.slice(0,8).join(', ') + '.');
        if (!incoming.length) throw Error('The CSV has headers but no birthday entries.');
        const records = read();
        const existing = new Map();
        for (const item of records) {
          const key = recordKey(item);
          existing.set(key,(existing.get(key) || 0)+1);
        }
        let added = 0;
        for (const item of incoming) {
          const key = recordKey(item);
          const count = existing.get(key) || 0;
          if (count) existing.set(key,count-1);
          else {records.push({id:crypto.randomUUID(),...item});added++;}
        }
        if (added && !write(records)) throw Error('This browser could not save the imported birthdays.');
        render();
        const kept = incoming.length - added;
        importStatus.textContent = added + ' added. ' + kept + ' already saved in this browser.';
      } catch (error) {
        importStatus.textContent = error.message || 'Could not read the birthday CSV.';
      } finally {
        importFile.value = '';
        importFile.disabled = false;
      }
    };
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
    view.onchange = () => {
      get('day-control').hidden = view.value === 'month';
      closeCard();
      render();
    };
    viewMonth.onchange = () => {setDays(viewDay,viewMonth.value,viewDay.value);closeCard();render();};
    viewDay.onchange = () => {closeCard();render();};
    month.onchange = () => setDays(day,month.value,day.value);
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
      const records = read();
      const matches = matching(records);
      if(!matches.length){
        render();
        if(!records.length){
          manager.open = true;
          importFile.focus();
        }else if(!period.value){
          period.focus();
        }else{
          status.tabIndex = -1;
          status.focus();
        }
        return;
      }
      get('card-title').textContent = view.value === 'month' ?
        months[Number(viewMonth.value)-1] + ' Birthdays' : 'Happy Birthday!';
      get('names').replaceChildren(...matches.map(item=>{
        const row = document.createElement('div');
        row.textContent = item.name;
        return row;
      }));
      manager.open = false;
      manager.hidden = true;
      section.querySelector('.birthday-tools').hidden = true;
      status.hidden = true;
      preview.hidden = true;
      card.hidden = false;
      card.focus();
    };
    get('back').onclick = () => {closeCard();render();get('show').focus();};
    return currentPeriod => {
      period.value = availablePeriods.includes(currentPeriod) ? currentPeriod : '';
      const [,currentMonth,currentDay] = todayNY().split('-').map(Number);
      view.value = 'month';
      viewMonth.value = String(currentMonth);
      setDays(viewDay,viewMonth.value,currentDay);
      get('day-control').hidden = true;
      selectTab(true);
    };
  };
})();
