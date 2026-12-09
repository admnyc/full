(()=>{
'use strict';
const SHEET='1Uskgy0_I3GAUL7F19PHQop_RygNncTtrvZZUeA6-nYs',GID='47554170';
const sourceURL=`https://docs.google.com/spreadsheets/d/${SHEET}/edit#gid=${GID}`;
const csvURL=`https://docs.google.com/spreadsheets/d/${SHEET}/gviz/tq?tqx=out:csv&gid=${GID}&range=A1:D293`;
const confirmed={
 '2026-12-09':{
  'Algebra 1':{label:'Unit 4: Linear Inequalities and Systems - Lesson 4: Graphing Linear Inequalities in Two Variables (Part 1)',lessons:[{unit:'4',lesson:'4',title:'Graphing Linear Inequalities in Two Variables (Part 1)'}]},
  'Algebra 2':{label:'Unit 4: Complex Numbers and Rational Exponents - Lesson 5: Negative Rational Exponents',lessons:[{unit:'4',lesson:'5',title:'Negative Rational Exponents'}]},
  'Geometry':{label:'Unit 3: Similarity - Lesson 2: Scale of the Solar System',lessons:[{unit:'3',lesson:'2',title:'Scale of the Solar System'}]}
 },
 '2026-12-08':{
  'Geometry':{label:'Unit 3: Similarity - Lesson 1: Scale Drawings',lessons:[{unit:'3',lesson:'1',title:'Scale Drawings'}]}
 },
 '2026-12-07':{
  'Algebra 1':{label:'Unit 4: Linear Inequalities and Systems - Lesson 2: Solutions to Inequalities in One Variable',lessons:[{unit:'4',lesson:'2',title:'Solutions to Inequalities in One Variable'}]},
  'Algebra 2':{label:'Unit 4: Complex Numbers and Rational Exponents - Lesson 3: Exponents That Are Unit Fractions',lessons:[{unit:'4',lesson:'3',title:'Exponents That Are Unit Fractions'}]}
 }
};
let entries=confirmed,applying=false,manual=false,userDate=false,mounted=false,requested=true;
let mode='guide';try{mode=localStorage.getItem('nexus-lesson-selection-mode')||'guide';}catch{}
const handoffPreference='nexus-andrew-period-handoffs-v1';
const handoffSession='nexus-last-period-handoff-v1';
const andrewHandoffs={
 'Period 2':['Period 3','Algebra 2'],
 'Period 3':['Period 4','Algebra 1'],
 'Period 4':['Period 5','Algebra 2'],
 'Period 5':['Period 8','Algebra 1']
};
let handoffsEnabled=false,lastHandoff='';
try{handoffsEnabled=localStorage.getItem(handoffPreference)==='true';}catch{}
try{lastHandoff=sessionStorage.getItem(handoffSession)||'';}catch{}
const query=new URL(location.href).searchParams;
const newYorkDate=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function parseCSV(text){
 const rows=[];let row=[],field='',quoted=false;
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(ch==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
  else if(ch===','&&!quoted){row.push(field);field='';}
  else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(field);rows.push(row);row=[];field='';}
  else field+=ch;
 }
 if(field||row.length){row.push(field);rows.push(row);}return rows;
}
function dateKey(text){
 const iso=String(text).match(/^(\d{4})-(\d{2})-(\d{2})$/);if(iso)return iso[0];
 const m=String(text).match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2}),?\s+(\d{4})/i);if(!m)return null;
 const month=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(m[1].toLowerCase())+1;
 return `${m[3]}-${String(month).padStart(2,'0')}-${m[2].padStart(2,'0')}`;
}
function parseGuide(rows){
 const result={};
 for(const [date,a1,a2,geometry] of rows){const key=dateKey(date);if(!key)continue;result[key]={};
  for(const [course,label] of [['Algebra 1',a1],['Algebra 2',a2],['Geometry',geometry]]){
   const lessons=[];for(const line of String(label||'').split('\n')){
    const m=line.match(/^Unit\s+(\d+)\s*:.*?\s-\sLesson\s+(\d+)\s*:\s*(.+)$/i);
    if(m)lessons.push({unit:m[1],lesson:m[2],title:m[3]});
   }
   result[key][course]={label:label||'',lessons};
  }
 }return result;
}
window.NexusDailyGuide={parseCSV,parseGuide,dateKey,get entries(){return entries;}};
function mount(){
 const course=document.getElementById('course-select'),unit=document.getElementById('unit-select'),lesson=document.getElementById('lesson-select');
 if(mounted||!course?.options.length||!unit?.options.length||!lesson?.options.length)return false;
 if(!document.documentElement.hasAttribute('data-accessim-ready'))return false;
 mounted=true;
 const panel=document.createElement('section');panel.id='daily-guide-controls';panel.setAttribute('aria-label','Daily Guide lesson date');
 const label=document.createElement('label');label.htmlFor='daily-guide-date';label.textContent='Lesson date';
 const date=document.createElement('input');date.type='date';date.id='daily-guide-date';date.value=dateKey(query.get('date'))||newYorkDate();
 const link=document.createElement('a');link.href=sourceURL;link.target='_blank';link.rel='noopener';link.textContent='Daily Guide ↗';
 const choices=document.createElement('select');choices.id='daily-guide-lessons';choices.setAttribute('aria-label','Scheduled lessons for this date');choices.hidden=true;
 const status=document.createElement('small');status.id='daily-guide-status';status.setAttribute('role','status');
 const retry=document.createElement('button');retry.type='button';retry.textContent='Refresh guide';retry.title='Read the latest Daily Guide and select its scheduled lesson';
 panel.append(label,date,link,choices,status,retry);course.parentElement.before(panel);
 const style=document.createElement('style');style.textContent='#daily-guide-controls{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 8px;grid-column:1/-1;padding:8px 0;border-bottom:1px solid var(--site-border,#91b7ad);font:14px/1.35 Arial,sans-serif}#daily-guide-controls label{grid-column:1/-1}#daily-guide-controls input{min-width:0;width:100%;box-sizing:border-box;font:inherit;padding:6px}#daily-guide-controls a{align-self:center;color:var(--site-accent,#135e68)}#daily-guide-status,#daily-guide-lessons{grid-column:1/-1;min-width:0;white-space:normal}#daily-guide-controls button{font:inherit;padding:5px 8px;justify-self:start}#daily-guide-lessons[hidden]{display:none}';document.head.append(style);
 function trackURL(scheduled){
  if(!query.has('date')&&!userDate)return;
  const url=new URL(location.href);
  for(const [key,value] of Object.entries({date:date.value,course:course.value,unit:unit.value,lesson:lesson.value}))url.searchParams.set(key,value);
  if(scheduled)url.searchParams.set('guide','1');else url.searchParams.delete('guide');
  history.replaceState(history.state,'',url.href);
 }
 function selected(){return entries[date.value]?.[course.value];}
 function render(){
  const item=selected(),prior=choices.value;choices.replaceChildren();
  (item?.lessons||[]).forEach((l,i)=>choices.add(new Option(`Unit ${l.unit} · Lesson ${l.lesson}: ${l.title}`,String(i))));
  choices.hidden=(item?.lessons.length||0)<2;if(prior&&Number(prior)<choices.options.length)choices.value=prior;
  status.textContent=item?.label?`Daily Guide: ${item.label}`:'No scheduled lesson in the guide for this date and course. Choose a lesson manually.';
 }
 function apply(force=false,index=0,explicit=false){
  render();if(mode==='manual'&&!explicit)return;const item=selected();if(!item?.lessons.length)return;
  const signature=item.lessons.map(l=>`${l.unit}|${l.lesson}`).join(','),key=`nexus-guide-applied-v1|${date.value}|${course.value}`;
  if(!force){try{if(localStorage.getItem(key)===signature)return;}catch{}}
  if(manual&&!force)return;
  let target=item.lessons[index]||item.lessons[0];
  if(requested&&query.get('course')===course.value){target=item.lessons.find(l=>l.unit===query.get('unit')&&l.lesson===query.get('lesson'))||target;}
  applying=true;
  try{
   const source=document.getElementById('source-select');if(source&&source.value!=='public'){source.value='public';source.dispatchEvent(new Event('change',{bubbles:true}));}
   if(![...unit.options].some(o=>o.value===target.unit))return;
   if(unit.value!==target.unit){unit.value=target.unit;unit.dispatchEvent(new Event('change',{bubbles:true}));}
   if(![...lesson.options].some(o=>o.value===target.lesson))return;
   if(lesson.value!==target.lesson){lesson.value=target.lesson;lesson.dispatchEvent(new Event('change',{bubbles:true}));}
   choices.value=String(item.lessons.indexOf(target));trackURL(true);
   try{localStorage.setItem(key,signature);}catch{}
   return true;
  }finally{applying=false;requested=false;}
 }
 let pendingGuide;
 window.NexusDailyGuide.openToday=async(courseName)=>{
  const today=newYorkDate();
  if(!entries[today]?.[courseName]?.lessons.length){
   pendingGuide ||= refresh().finally(()=>{pendingGuide=undefined;});
   await pendingGuide;
  }
  const target=entries[today]?.[courseName]?.lessons[0];
  const unitRecord=NEXUS_LESSON_CATALOG.PUBLIC_CATALOG[courseName]?.find(item=>String(item.number)===target?.unit);
  if(!unitRecord?.lessons.some(item=>String(item.number)===target.lesson))return false;
  date.value=today;
  requested=false;
  applying=true;
  try{
   const source=document.getElementById('source-select');
   if(source&&source.value!=='public'){
    source.value='public';
    source.dispatchEvent(new Event('change',{bubbles:true}));
   }
   if(course.value!==courseName){
    course.value=courseName;
    course.dispatchEvent(new Event('change',{bubbles:true}));
   }
  }finally{applying=false;}
  return Boolean(apply(true,0,true));
 };
 function switchAtBell(){
  const clock=window.nexusMorningClock;
  if(!handoffsEnabled||mode!=='guide'||applying||clock?.lessonMode!=='regular'||
     date.value!==clock.date||!clock.passing)return;
  const from=clock.passing.previous;
  const handoff=andrewHandoffs[from];
  if(!handoff)return;
  const [nextPeriod,nextCourse]=handoff;
  const bellKey=clock.date+'|'+from;
  const nextLesson=entries[clock.date]?.[nextCourse]?.lessons[0];
  if(lastHandoff===bellKey||!nextLesson)return;
  const nextUnit=NEXUS_LESSON_CATALOG.PUBLIC_CATALOG[nextCourse]?.find(item=>String(item.number)===nextLesson.unit);
  if(!nextUnit?.lessons.some(item=>String(item.number)===nextLesson.lesson))return;
  applying=true;
  try{
   if(course.value!==nextCourse){
    course.value=nextCourse;
    course.dispatchEvent(new Event('change',{bubbles:true}));
   }
  }finally{applying=false;}
  manual=false;requested=false;choices.value='0';
  if(!apply(true))return;
  window.nexusShowLessonOverview?.();
  lastHandoff=bellKey;
  try{sessionStorage.setItem(handoffSession,bellKey);}catch{}
  status.textContent=nextPeriod+' · '+nextCourse+' loaded. '+status.textContent;
 }
 async function refresh(force=false){
  retry.disabled=true;
  try{
   const response=await fetch(csvURL+'&_='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(12000)});
   if(!response.ok)throw Error('Guide unavailable');
   const text=await response.text();if(/^\s*</.test(text))throw Error('Guide unavailable');
   const latest=parseGuide(parseCSV(text));if(!Object.keys(latest).length)throw Error('Guide empty');
   entries={...confirmed,...latest};apply(force);
  }catch{
   render();status.textContent+=' · Live refresh unavailable; only confirmed dates are available. Choose a lesson manually if needed.';
  }finally{retry.disabled=false;}
 }
 date.addEventListener('change',()=>{setMode('guide');userDate=true;manual=false;requested=false;choices.value='0';apply(true);if(!selected()?.lessons.length)trackURL(false);});
 course.addEventListener('change',()=>{if(applying)return;manual=false;requested=false;choices.value='0';apply(true);if(!selected()?.lessons.length)trackURL(false);});
 for(const select of [unit,lesson])select.addEventListener('change',()=>{if(!applying){manual=true;setMode('manual');trackURL(false);}});
 choices.addEventListener('change',()=>{manual=false;apply(true,Number(choices.value));});
 retry.addEventListener('click',()=>{setMode('guide');manual=false;refresh(true);});

 function setMode(value){mode=value;try{localStorage.setItem('nexus-lesson-selection-mode',mode);}catch{}syncSettings();}
 function syncSettings(){const root=document.getElementById('teacher-guide-calendar-settings');if(!root)return;root.querySelector('[data-guide-mode]').value=mode;root.querySelector('[data-guide-date]').value=date.value;root.querySelector('[data-guide-course]').value=course.value;root.querySelector('[data-andrew-handoffs]').checked=handoffsEnabled;root.querySelector('[data-guide-status]').textContent=mode==='manual'?'Manual selection is active. Use Course, Unit, and Lesson to choose any lesson.':status.textContent;root.querySelector('[data-guide-date]').disabled=mode==='manual';}
 function installSettings(){
  const dialog=document.getElementById('classroom-settings-panel');if(!dialog||!dialog.open||dialog.querySelector('#teacher-guide-calendar-settings'))return;
  const field=document.createElement('fieldset');field.id='teacher-guide-calendar-settings';
  field.innerHTML='<legend>Teacher Guide calendar</legend><label>Lesson selection<select data-guide-mode><option value="guide">Teacher Guide date</option><option value="manual">Manual lesson</option></select></label><label>Course<select data-guide-course></select></label><label>Lesson date<input data-guide-date type="date"></label><small role="status" data-guide-status></small><button type="button" data-guide-refresh>Refresh Teacher Guide</button><p><a target="_blank" rel="noopener" href="'+sourceURL+'">Open Teacher Guide ↗</a></p><small>You can also choose any lesson using the Course, Unit, and Lesson selectors.</small>';
  const handoffLabel=document.createElement('label');
  const handoffToggle=document.createElement('input');
  handoffToggle.type='checkbox';handoffToggle.setAttribute('data-andrew-handoffs','');
  handoffToggle.onchange=()=>{
   handoffsEnabled=handoffToggle.checked;
   try{localStorage.setItem(handoffPreference,String(handoffsEnabled));}catch{}
  };
  handoffLabel.append(handoffToggle,' Switch at the bell for Andrew’s schedule');
  const handoffHelp=document.createElement('small');
  handoffHelp.textContent='Saved in this browser profile. Uses today’s Teacher Guide lesson.';
  field.append(handoffLabel,handoffHelp);
  for(const o of course.options)field.querySelector('[data-guide-course]').add(new Option(o.text,o.value));
  dialog.querySelector('header')?.after(field);if(!field.isConnected)dialog.append(field);
  field.querySelector('[data-guide-mode]').onchange=e=>{setMode(e.target.value);manual=mode==='manual';if(!manual){requested=false;apply(true);}syncSettings();};
  field.querySelector('[data-guide-course]').onchange=e=>{course.value=e.target.value;course.dispatchEvent(new Event('change',{bubbles:true}));syncSettings();};
  field.querySelector('[data-guide-date]').onchange=e=>{date.value=e.target.value;date.dispatchEvent(new Event('change',{bubbles:true}));syncSettings();};
  field.querySelector('[data-guide-refresh]').onclick=()=>{setMode('guide');manual=false;refresh(true).then(syncSettings);};
  syncSettings();
 }
 const calendarCSS=document.createElement('style');calendarCSS.textContent='#teacher-guide-calendar-settings{min-width:0;margin:12px 0;padding:10px;border:1px solid #91b7ad;border-radius:7px;font:14px/1.4 Arial}#teacher-guide-calendar-settings legend{font-weight:bold}#teacher-guide-calendar-settings label{display:block;margin:8px 0}#teacher-guide-calendar-settings :is(select,input[type="date"]){display:block;box-sizing:border-box;width:100%;min-width:0;padding:8px;font:inherit}#teacher-guide-calendar-settings small{display:block;white-space:normal}#teacher-guide-calendar-settings button{margin-top:8px;padding:8px;font:inherit}';document.head.append(calendarCSS);
 const settingsDialog=document.getElementById('classroom-settings-panel');if(settingsDialog)new MutationObserver(()=>{installSettings();}).observe(settingsDialog,{attributes:true,attributeFilter:['open'],childList:true});
 window.addEventListener('storage',event=>{
  if(event.key!==handoffPreference)return;
  handoffsEnabled=event.newValue==='true';
  syncSettings();
 });
 new MutationObserver(syncSettings).observe(status,{childList:true});
 for(const el of [date,course])el.addEventListener('change',syncSettings);
 installSettings();
 const wanted=query.get('course');if(['Algebra 1','Algebra 2','Geometry'].includes(wanted)&&course.value!==wanted){applying=true;course.value=wanted;course.dispatchEvent(new Event('change',{bubbles:true}));applying=false;}
 apply(query.get('guide')==='1');
 const initialRefresh=()=>{pendingGuide ||= refresh().finally(()=>{pendingGuide=undefined;});};
 if(window.requestIdleCallback)requestIdleCallback(initialRefresh,{timeout:3000});else setTimeout(initialRefresh,750);
 setInterval(switchAtBell,1000);
 setInterval(()=>{if(!userDate&&!query.has('date')&&date.value!==newYorkDate()){date.value=newYorkDate();manual=false;apply(true);refresh(false);}},60000);
 return true;
}
if(!mount()){
 // Wait cheaply for the app; do not scan every startup DOM mutation.
 const startup=setInterval(()=>{if(mount()||mounted)clearInterval(startup);},150);
}
})();
