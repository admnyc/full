

(function(){
'use strict';
const presentationUrl=new URL(location.href);
const externalDesmos=presentationUrl.searchParams.get('desmos')!=='embedded';
const presentationToken=presentationUrl.searchParams.get('nexusPresentation');
let presentationWindow=Boolean(presentationToken||history.state?.accessimPresentation);
let receivedPresentation=false;
if(presentationWindow){
 try{
  const snapshot=presentationToken&&window.opener?.nexusTakePresentation?.(presentationToken);
  if(snapshot){window.K478_POPUP_BOOT=snapshot;receivedPresentation=true;}
 }catch{}
 window.K478_POPUP_BOOT ||= {};
 if(presentationToken){
  presentationUrl.searchParams.delete('nexusPresentation');
  presentationUrl.hash='';
  try{history.replaceState({...history.state,accessimPresentation:true},'',presentationUrl);}catch{}
 }
}

// School period start/end times in minutes after midnight.
const periods=[['Period 1',495,540],['Period 2',542,587],['Period 3',590,635],['Period 4',638,683],['Period 5',686,731],['Period 6',734,779],['Period 7',782,827],['Period 8',830,875]];
// Weekday-specific staff work blocks, after Period 8 (minutes after midnight).
function periodsForDay(day){
 if(day==='Sat'||day==='Sun')return [];
 const staff=day==='Mon'?['Period 9 · Professional Development (PD)',875,935,true]:day==='Tue'?['Other Professional Work (OPW)',875,915,true]:null;
 return staff?[...periods,staff]:periods;
}

// Workbook pages can be edited directly in each lesson-flow section.
// Label, start offset, end offset, student prompt. Each period is 45 minutes.
const phases=[['Lesson Overview',0,10,"What’s today’s learning goal?"],['Activity',10,25,'Practice and synthesize today’s ideas.'],['Application',25,40,'Reinforce today’s skills and extend your thinking.'],['Lesson Closure',40,45,'What is your takeaway from today’s lesson?']];
const $=id=>document.getElementById(id);const headerLessonTitle=document.querySelector('.lesson-objective-row>.admin-objective>.header-lesson-title');if(headerLessonTitle)$('header-clock').appendChild(headerLessonTitle);
const workbookStorageKey='k478-workbook-pages-v1';
let workbookPageSettings={};
try{const saved=JSON.parse(localStorage.getItem(workbookStorageKey)||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))workbookPageSettings=saved;}catch(e){}
if(window.K478_POPUP_BOOT?.workbookPages)workbookPageSettings=window.K478_POPUP_BOOT.workbookPages;
const sharedLessonPages=window.nexusSharedLessonPages;
function workbookPhasePage(lesson,index){
 return sharedLessonPages.get(lesson,'phase:'+index) ?? workbookPageSettings[lesson]?.[index] ?? '';
}
function refreshWorkbookPages(){
 const lesson=key();
 $('rows').querySelectorAll('.workbook-page-input').forEach((input,i)=>{
  if(input!==document.activeElement)input.value=workbookPhasePage(lesson,i);
 });
 updateObjectivePhasePages();
}
async function saveWorkbookPage(index,input){
 const lesson=key();
 await sharedLessonPages.save(lesson,'phase:'+index,input.value.trim().slice(0,60));
 if(key()===lesson)input.value=workbookPhasePage(lesson,index);
}
window.addEventListener('nexus-shared-pages-changed',event=>{
 if(event.detail===key())refreshWorkbookPages();
});
window.addEventListener('storage',event=>{if(event.key!==workbookStorageKey)return;try{const data=JSON.parse(event.newValue||'{}');if(data&&typeof data==='object'&&!Array.isArray(data)){workbookPageSettings=data;refreshWorkbookPages();}}catch(e){}});

const partFmt=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const clockFmt=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit',second:'2-digit',hour12:true});
function timeLabel(minute){minute=Math.round(minute);const h=Math.floor(minute/60);return (h%12||12)+':'+String(minute%60).padStart(2,'0')+' '+(h>=12?'PM':'AM');}
function countdown(seconds){seconds=Math.max(0,Math.round(seconds));return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');}
const assessmentWorkspace=new URLSearchParams(location.search).get('nexusWorkspace')==='assessment';
const modeKey=assessmentWorkspace?'nexus-class-mode-assessment-workspace-v1':'nexus-class-mode-v1';
let classMode={mode:assessmentWorkspace?'assessment':'regular',minutes:assessmentWorkspace?45:30,elapsed:0,started:0};
try{const saved=JSON.parse(localStorage.getItem(modeKey)||'{}');if(Number.isFinite(saved.minutes)&&saved.minutes>=1&&saved.minutes<=180&&!assessmentWorkspace)classMode.minutes=saved.minutes;localStorage.setItem(modeKey,JSON.stringify(classMode));}catch(e){}
const originalPhaseTimes=phases.map(p=>p.slice()); const assessmentPhases=[['Assessment Overview',0,10,'Read the directions and begin working.'],['Independent Assessment',10,25,'Work independently.'],['Continue Assessment & Review',25,40,'Continue working and check your reasoning.'],['Final Review & Submission',40,45,'Finish and submit your work.']];
function modeElapsed(){return Math.min(classMode.minutes*60+180,Math.max(0,Math.floor(classMode.elapsed+(classMode.started?(Date.now()-classMode.started)/1000:0))));}
function scaleModePhases(){if(classMode.mode==='assessment')classMode.minutes=45;phases.forEach((p,i)=>{const base=classMode.mode==='assessment'?assessmentPhases[i]:originalPhaseTimes[i];p[0]=base[0];p[3]=base[3];p[1]=classMode.mode==='demo'?Math.round(base[1]*classMode.minutes*60/45)/60:base[1];p[2]=classMode.mode==='demo'?Math.round(base[2]*classMode.minutes*60/45)/60:base[2];});}
scaleModePhases();
function state(day,seconds){
 if(classMode.mode==='demo'){const start=(seconds-Math.min(classMode.minutes*60,modeElapsed()))/60;const current=[classMode.mode==='assessment'?'Assessment':'Demo Lesson',start,start+classMode.minutes];return {current,display:current,status:''};}

 const weekend=day==='Sat'||day==='Sun';
 const schedule=periods;
 const current=weekend?undefined:schedule.find(p=>seconds>=p[1]*60&&seconds<p[2]*60);
 const next=weekend?undefined:schedule.find(p=>seconds<p[1]*60);
 return {current,display:current||next,status:weekend?'Weekend — no regular classes':current?'':next?timeLabel(next[1]):'School day has ended'};
}
let phaseCardScheduleKey=null;
function phaseCardExpanded(active,manual){return active||manual;}
function renderPhaseCard(row){
 const active=row.classList.contains('active');
 const expanded=row.dataset.manualCollapsed!=='true'&&phaseCardExpanded(active,row.dataset.manualOpen==='true');
 row.classList.toggle('phase-tab',!expanded);
 const toggle=row.querySelector('.phase-card-toggle');
 toggle.setAttribute('aria-expanded',String(expanded));
 const title=phases[Array.from($('rows').children).indexOf(row)]?.[0]||'Lesson phase';
 toggle.setAttribute('aria-label',(active?'Current phase: ':expanded?'Collapse ':'Expand ')+title);
}
function togglePhaseCard(row){
 const index=Array.from($('rows').children).indexOf(row);
 const section=['summary','activity','practice','cooldown'][index];
 if(section)openSection(section,false);
 if(row.classList.contains('active')){row.dataset.manualCollapsed=String(row.dataset.manualCollapsed!=='true');renderPhaseCard(row);return;}
 row.dataset.manualOpen=String(row.dataset.manualOpen!=='true');renderPhaseCard(row);
}
function refreshPhaseCards(scheduleKey){
 if(phaseCardScheduleKey!==scheduleKey){phaseCardScheduleKey=scheduleKey;Array.from($('rows').children).forEach(row=>{delete row.dataset.manualOpen;delete row.dataset.manualCollapsed;});}
 Array.from($('rows').children).forEach(renderPhaseCard);
}
const phaseSectionIcons=[
 '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 5c-3-2-7-2-10-1v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1Zm0 0v15"/></svg>',
 '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="8" cy="7" r="3"/><circle cx="18" cy="8" r="2.5"/><path d="M2 21v-3a6 6 0 0 1 12 0v3m2-8a5 5 0 0 1 6 5v3"/></svg>',
 '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="m4 16 12-13 5 5L8 20l-5 1Zm9-10 5 5M4 16l4 4"/></svg>',
 '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M5 22V3m0 0c5-4 9 4 15 0v11c-6 4-10-4-15 0"/></svg>'
];
phases.forEach(p=>{const row=document.createElement('div');row.className='row';const left=document.createElement('div');const name=document.createElement('button');name.type='button';name.className='name phase-card-toggle';name.textContent=p[0];const phaseIcon=document.createElement('span');phaseIcon.className='phase-section-icon';phaseIcon.setAttribute('aria-hidden','true');phaseIcon.innerHTML=phaseSectionIcons[phases.indexOf(p)];name.prepend(phaseIcon);name.setAttribute('aria-expanded','false');name.setAttribute('aria-label','Expand '+p[0]);name.addEventListener('click',()=>togglePhaseCard(row));const badge=document.createElement('span');badge.className='badge';badge.textContent='NOW';badge.hidden=true;name.appendChild(badge);left.appendChild(name);const resourceKeys=['summary','activity','practice','cooldown'];const resourceLabels=['Lesson Summary','Activities','Practice','Cool - Down'];const resource=document.createElement('button');resource.type='button';resource.className='phase-link';resource.textContent=resourceLabels[phases.indexOf(p)]+' ↗';resource.addEventListener('click',()=>openSection(resourceKeys[phases.indexOf(p)],true));left.appendChild(resource);const pageLabel=document.createElement('label');pageLabel.className='workbook-page-label';pageLabel.textContent='Pages #';const pageInput=document.createElement('input');pageInput.className='workbook-page-input';pageInput.type='text';pageInput.maxLength=60;pageInput.placeholder='e.g. 12–14';pageInput.setAttribute('aria-label',p[0]+' workbook page or range');pageInput.addEventListener('change',()=>saveWorkbookPage(phases.indexOf(p),pageInput));pageLabel.appendChild(pageInput);left.appendChild(pageLabel);if(p[3]){const prompt=document.createElement('div');prompt.className='prompt';prompt.textContent=p[3];if(phases.indexOf(p)===0)left.insertBefore(prompt,name.nextSibling);else if(phases.indexOf(p)===3)left.insertBefore(prompt,resource);else left.appendChild(prompt);}const times=document.createElement('div');times.className='times';left.appendChild(times);const right=document.createElement('div');right.className='right';const remaining=document.createElement('div');remaining.className='remaining';const label=document.createElement('div');label.className='label';right.append(remaining,label);const track=document.createElement('div');track.className='track';const fill=document.createElement('div');fill.className='fill';track.appendChild(fill);row.append(left,right,track);row.addEventListener('click',event=>{if(event.target.closest('button,a,input,select,textarea,summary,label'))return;togglePhaseCard(row);});$('rows').appendChild(row);});
// Passing time follows the actual gap between consecutive school periods.
function schoolPassingTime(day,seconds){
 if(day==='Sat'||day==='Sun')return null;
 for(let i=0;i<periods.length-1;i++){
  const previous=periods[i],next=periods[i+1],start=previous[2]*60,end=next[1]*60;
  if(end>start&&seconds>=start&&seconds<end)return {previous:previous[0],next:next[0],start,end,duration:end-start,remaining:end-seconds,progress:(seconds-start)/(end-start)};
 }
 return null;
}
function ensurePassingTimeTab(id,anchor){
 let tab=$(id);if(!anchor)return tab;
 if(!tab){
  tab=document.createElement('div');tab.id=id;tab.className='school-passing-time';
  tab.setAttribute('role','timer');tab.setAttribute('aria-live','off');
  tab.innerHTML='<span class="passing-time-label objective-phase-label" title="Passing Time" aria-label="Passing Time">🚶</span><strong class="passing-time-countdown objective-phase-time"></strong><span class="passing-time-next" hidden></span><div class="passing-time-track"><span></span></div>';
 }
 if(tab.parentElement!==anchor)anchor.appendChild(tab);
 return tab;
}
function updateLessonStartsIn(day,seconds){
 const teaching=periods.some(p=>seconds>=p[1]*60&&seconds<p[2]*60);const next=periods.find(p=>seconds<p[1]*60);const passing=schoolPassingTime(day,seconds);const entryHalf=!!passing&&passing.progress>=.5;const counting=day!=='Sat'&&day!=='Sun'&&!teaching&&!!next;const show=passing?entryHalf:true;
 for(const id of ['objective-phase-progress','material-phase-progress']){const bar=$(id);if(!bar)continue;let tab=bar.querySelector('.lesson-starts-in');if(!tab){tab=document.createElement('div');tab.className='lesson-starts-in';tab.innerHTML='<span class="starts-in-icon" title="Starts in" aria-label="Entry time">🚶</span><strong></strong>';tab.title='Lesson starts in';tab.setAttribute('role','timer');bar.prepend(tab);}tab.hidden=!show;bar.classList.toggle('has-starts-in',show);if(show){tab.querySelector('strong').textContent=entryHalf?countdown(passing.remaining):counting?countdown(Math.min(120,next[1]*60-seconds)):'2:00';tab.title=entryHalf?'Entry time':'Starts in';tab.setAttribute('aria-label',entryHalf?'Entry time: '+countdown(passing.remaining)+' until '+passing.next:counting?next[0]+' starts in '+countdown(next[1]*60-seconds):'Starts in: two-minute preparation');}const visibleExit=bar.querySelector('.school-passing-time:not([hidden])');const widths=[];if(show)widths.push('88px');widths.push(lessonProgressColumns());if(visibleExit)widths.push('88px');bar.style.setProperty('grid-template-columns',widths.join(' '),'important');}
}
function updateSchoolPassingTime(day,seconds){
 if(classMode.mode==='demo'){
 const elapsed=modeElapsed(), remaining=Math.max(0,180-Math.max(0,elapsed-classMode.minutes*60));
 for(const [id,tabId] of [['objective-phase-progress','objective-passing-time'],['material-phase-progress','material-passing-time']]){
 const bar=$(id);if(!bar)continue;const start=bar.querySelector('.lesson-starts-in');if(start)start.hidden=true;
 const tab=ensurePassingTimeTab(tabId,bar);tab.hidden=false;tab.classList.toggle('active',elapsed>=classMode.minutes*60&&remaining>0);tab.querySelector('.passing-time-countdown').textContent=countdown(remaining);tab.querySelector('.passing-time-track>span').style.width=(100*(180-remaining)/180)+'%';tab.setAttribute('aria-label','Passing time: '+countdown(remaining));bar.append(tab);bar.style.setProperty('grid-template-columns','repeat(4,minmax(0,1fr)) 88px','important');}
 return;}

 updateLessonStartsIn(day,seconds);
 const active=schoolPassingTime(day,seconds);
 let upcoming=null;
 if(day!=='Sat'&&day!=='Sun'){
  for(let i=0;i<periods.length-1;i++){
   const start=periods[i][2]*60,end=periods[i+1][1]*60;
   if(end>start&&start>seconds){upcoming={next:periods[i+1][0],duration:end-start};break;}
  }
 }
 const value=active||upcoming;
 const tabs=[ensurePassingTimeTab('objective-passing-time',$('objective-phase-progress')),ensurePassingTimeTab('material-passing-time',$('material-phase-progress'))];
 for(const tab of tabs){
  if(!tab)continue;
  tab.hidden=false;tab.classList.toggle('active',!!active);
  if(!value){tab.querySelector('.passing-time-countdown').textContent='3:00';tab.setAttribute('aria-label','Passing time: three minutes');continue;}
  tab.querySelector('.passing-time-countdown').textContent=countdown(active?Math.max(0,active.remaining-active.duration/2):value.duration);
  tab.querySelector('.passing-time-track>span').style.width=(active?active.progress*100:0)+'%';
  tab.setAttribute('aria-label',active?'Exit time: '+countdown(Math.max(0,active.remaining-active.duration/2))+' until entry time':'Upcoming passing time: '+countdown(value.duration)+' before '+value.next);
 }
 for(const id of ['objective-phase-progress','material-phase-progress']){const bar=$(id);if(!bar)continue;const start=bar.querySelector('.lesson-starts-in');bar.style.setProperty('grid-template-columns',(start&&!start.hidden?'88px ':'')+lessonProgressColumns()+' 88px','important');const passing=bar.querySelector('.school-passing-time');if(passing&&bar.lastElementChild!==passing)bar.append(passing);}

}
function periodCountdownText(day,seconds){
 if(classMode.mode==='demo')return {remaining:'Left: '+countdown(Math.max(0,classMode.minutes*60-modeElapsed())),next:modeElapsed()>=classMode.minutes*60?'Passing: '+countdown(Math.max(0,classMode.minutes*60+180-modeElapsed())):''};
 if(day==='Sat'||day==='Sun')return {remaining:'',next:''};
 const schedule=periods;
 const current=schedule.find(p=>seconds>=p[1]*60&&seconds<p[2]*60);
 const next=schedule.find(p=>seconds<p[1]*60);
 const duration=value=>{const total=Math.max(0,Math.floor(value));return Math.floor(total/60)+' min '+String(total%60).padStart(2,'0')+' sec';};
 const selected=current||next;return {remaining:current?'Left: '+countdown(current[2]*60-seconds):next?'Starts in '+countdown(next[1]*60-seconds):'',next:selected?timeLabel(selected[1])+' – '+timeLabel(selected[2]):''};
}
function updatePeriodCountdown(day,seconds){
 const text=periodCountdownText(day,seconds);
 for(const [id,value]of [['period-countdown',text.remaining],['next-period-countdown',text.next]]){const el=$(id);el.textContent=value;el.hidden=!value;}
}
const materialPhaseLabels=['Lesson Overview','Activity','Application','Lesson Closure'];
const closurePreviewSeconds=120;
const closurePreviewLabel='Closure Preview';
const closurePreviewIcon='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';

function lessonProgressColumns(){
 return 'repeat('+(classMode.mode==='regular'?5:4)+',minmax(0,1fr))';
}

function openClosurePreview(){
 if(classMode.mode!=='regular')return;
 if(window.nexusScrollLessonPhase?.('preview'))return;
 if(window.nexusOpenTeachingSection?.('cooldown'))window.showNexusLearningCheck?.('preview');
}

function phaseProgressState(elapsed,start,end,active){
 const duration=end-start;
 const remaining=Math.max(0,duration-Math.max(0,elapsed-start));
 return {duration,remaining,progress:1-remaining/duration,active:active&&elapsed>=start&&elapsed<end};
}

function ensureObjectivePhaseProgress(){
 const bar=$('objective-phase-progress');if(!bar||bar.childElementCount)return;
 phases.forEach((phase,index)=>{const segment=document.createElement('div');segment.className='objective-phase-segment';segment.dataset.phaseIndex=String(index);segment.setAttribute('role','button');segment.setAttribute('tabindex','0');segment.setAttribute('aria-label','Open '+phase[0]);segment.addEventListener('click',()=>openSection(['summary','activity','practice','cooldown'][index],true));segment.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();segment.click();}});segment.innerHTML='<span class="objective-phase-icon" aria-hidden="true">'+phaseSectionIcons[index]+'</span><span class="objective-phase-label">'+(['Overview','Activity','Application','Closure'][index]||phase[0])+'</span><span class="objective-phase-now" hidden>NOW</span><span class="objective-phase-time">0:00</span><div class="objective-phase-fill"></div>';bar.appendChild(segment);});
 const preview=document.createElement('button');
 preview.type='button';
 preview.className='objective-phase-segment';
 preview.dataset.closurePreview='';
 preview.setAttribute('aria-label','Open '+closurePreviewLabel);
 preview.title=closurePreviewLabel;
 preview.innerHTML='<span class="objective-phase-icon" aria-hidden="true">'+closurePreviewIcon+'</span><span class="objective-phase-label">Preview</span><span class="objective-phase-now" hidden>NOW</span><span class="objective-phase-time">2:00</span><div class="objective-phase-fill"></div>';
 preview.onclick=openClosurePreview;
 bar.prepend(preview);
}
function ensureMaterialPhaseProgress(){
 const bar=$('material-phase-progress');if(!bar||bar.childElementCount)return;
 const sections=['summary','activity','practice','cooldown'];
 Array.from($('rows').children).forEach((sourceRow,index)=>{
  const card=sourceRow.cloneNode(true);card.className='row material-phase-card';card.dataset.phaseIndex=String(index);
  card.querySelectorAll('.phase-link,.workbook-page-label,.workbook-page-input,.workbook-reference,.workbook-page-nav,.prompt,.times').forEach(el=>el.remove());let track=card.querySelector('.track');if(!track){track=document.createElement('div');track.className='track';track.innerHTML='<div class=\"fill\"></div>';card.appendChild(track);}track.classList.add('material-phase-track');
  const toggle=card.querySelector('.phase-card-toggle');
  if(toggle){const right=card.querySelector('.right');const remaining=right?.querySelector('.remaining');const label=right?.querySelector('.label');if(remaining){toggle.appendChild(remaining);if(label)toggle.appendChild(label);if(right)right.remove();}toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Open '+phases[index][0]);toggle.addEventListener('click',()=>openSection(sections[index],true));}
  card.addEventListener('click',event=>{if(event.target.closest('button,a,input,select,textarea,summary,label'))return;openSection(sections[index],true);});
  bar.appendChild(card);
 });
 const preview=bar.firstElementChild.cloneNode(true);
 preview.removeAttribute('data-phase-index');
 preview.dataset.closurePreview='';
 const toggle=preview.querySelector('.phase-card-toggle');
 const icon=toggle.querySelector('.phase-section-icon');
 icon.innerHTML=closurePreviewIcon;
 const badge=toggle.querySelector('.badge');
 const remaining=toggle.querySelector('.remaining');
 const status=toggle.querySelector('.label');
 toggle.replaceChildren(icon,'Preview',badge,remaining,status);
 toggle.setAttribute('aria-label','Open '+closurePreviewLabel);
 toggle.title=closurePreviewLabel;
 toggle.onclick=openClosurePreview;
 preview.addEventListener('click',event=>{if(!event.target.closest('button'))openClosurePreview();});
 bar.prepend(preview);
}
function materialPeriodProgress(day,seconds){
 const current=state(day,seconds).current;
 const total=classMode.mode==='demo'?classMode.minutes*60:current?Math.max(0,(current[2]-current[1])*60):phases[phases.length-1][2]*60;
 const elapsed=classMode.mode==='demo'?modeElapsed():current?Math.max(0,Math.min(total,seconds-current[1]*60)):0;
 const regular=classMode.mode==='regular';
 const previewPhase=regular?{...phaseProgressState(elapsed,0,closurePreviewSeconds,!!current&&!current[3]),
  index:5,label:closurePreviewLabel,description:'Preview the Cool Down.',start:0}:null;
 const phaseStates=phases.map((phase,index)=>{
  const start=regular&&index===0?closurePreviewSeconds:Math.round(phase[1]*60);
  const end=Math.round(phase[2]*60);
  return {...phaseProgressState(elapsed,start,end,classMode.mode==='demo'||!!current),
   label:classMode.mode==='assessment'?phase[0]:materialPhaseLabels[index],description:phase[3],start,index};
 });
 const activePhase=previewPhase?.active?previewPhase:phaseStates.find(item=>item.active);
 const selectedPhase=activePhase||previewPhase||phaseStates[0];
 return {label:current?current[0]:'Lesson phases',active:!!current,elapsed,remaining:Math.max(0,total-elapsed),percent:total?elapsed/total*100:0,previewPhase,phaseStates,activePhase,selectedPhase};
}
function updateMaterialPeriodProgress(day,seconds){
 const value=materialPeriodProgress(day,seconds);ensureMaterialPhaseProgress();ensureObjectivePhaseProgress();
 const demo=classMode.mode==='demo', assessment=classMode.mode==='assessment';
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(new Date());
 const passing=demo?(value.elapsed>=classMode.minutes*60&&value.elapsed<classMode.minutes*60+180?{previous:'Demo Lesson',next:'',progress:(value.elapsed-classMode.minutes*60)/180}:null):schoolPassingTime(day,seconds);
 window.nexusMorningClock={date,day,seconds,first:periods[0][1]*60,demo,lessonMode:classMode.mode,passing};
 const phaseNow=passing?{index:4,label:'Passing Time'}:(!demo&&state(day,seconds).current?.[3]?null:value.activePhase);
 const announcementIndex=phaseNow?.index;
 const phaseSession=date+'|'+classMode.mode+'|'+(passing?passing.previous:value.label)+(demo?'|'+(classMode.announcementRun||'initial'):'');
 const names=assessment?['Assessment Overview. Read the directions and begin working.','Independent Assessment. Work independently.','Continue Assessment and Review. Check your reasoning.','Final Review and Submission. Five minutes remaining.']:['Lesson Overview','Activity','Application','Lesson Closure'];
 window.k478CurrentAnnouncementPhase=phaseNow&&(!demo||classMode.started)?phaseSession+'|'+announcementIndex:null;
 if(window.k478CurrentAnnouncementPhase&&phaseNow){
  const phaseAge=passing
   ? (demo?value.elapsed-classMode.minutes*60:seconds-passing.start)
   : value.elapsed-phaseNow.start;
  const chimeUntil=Date.now()+5000-phaseAge*1000;
  const emit=(kind,label)=>{const key='k478-phase-v3|'+phaseSession+'|'+announcementIndex+'|'+kind;window.k478PhaseEmitted ||= new Set();if(window.k478PhaseEmitted.has(key))return;if(!window.k478PhaseListenerReady)return;if(kind!=='start'&&window.getNexusAutomaticAnnouncements?.()===false)return;window.k478PhaseEmitted.add(key);window.dispatchEvent(new CustomEvent('k478-next-lesson-phase',{detail:{label,key,phaseSession,index:announcementIndex,kind,chimeUntil}}));};
  emit('start',phaseNow.index===4?'Passing time.':names[phaseNow.index]||phaseNow.label);
  if(!assessment&&[1,2].includes(phaseNow.index)&&phaseNow.remaining<=300&&phaseNow.remaining>0)emit('reminder','Synthesis.');
  if(classMode.mode==='regular'&&phaseNow.index===3&&value.remaining>0&&value.remaining<=120){
   emit('reminder','Class concludes in two minutes.');
  }
 }


 const closureActive=!assessment&&value.activePhase?.index===3;
 if(closureActive&&!window.nexusClosureActive){window.nexusClosureActive=true;queueMicrotask(()=>{if(window.nexusIllustratedContext?.().section==='cooldown')window.showNexusLearningCheck?.();});}else if(!closureActive)window.nexusClosureActive=false;
 const navigationSession=date+'|'+classMode.mode+'|'+(demo?(classMode.announcementRun||'initial'):value.label);
 if(classMode.mode!=='assessment'&&value.activePhase?.index===0&&window.nexusNavigationSession!==navigationSession){
  window.nexusNavigationSession=navigationSession;
  if(typeof activeSection!=='undefined')queueMicrotask(()=>{
   if(document.getElementById('material-content-viewport').hasAttribute('data-continuous-lesson')){
    window.nexusScrollLessonPhase?.('summary','preview');
   }else if(activeSection==='cooldown')openSection('summary');
  });
 }
 const phase=value.selectedPhase||value.phaseStates[0];$('material-progress-tab').textContent=(phase?.description||'Lesson phase')+' ▾';$('material-progress-tab').setAttribute('aria-label','Open '+(phase?.label||'lesson phase'));$('material-progress-tab').onclick=phase===value.previewPhase?openClosurePreview:()=>openSection(['summary','activity','practice','cooldown'][phase?.index||0],true);
 $('material-progress-state').textContent=value.active&&value.activePhase?countdown(value.activePhase.remaining)+' remaining':'Waiting for the lesson period';
 $('material-time-elapsed').textContent=countdown(value.elapsed);
 $('material-time-remaining').textContent=countdown(value.remaining);
 const materialBar=$('material-phase-progress');
 const objectiveBar=$('objective-phase-progress');
 const progressByPhase={};
 for(const bar of [materialBar,objectiveBar]){
  bar.querySelector('[data-closure-preview]').hidden=!value.previewPhase;
 }
 for(const [selector,state] of [
  ...value.phaseStates.map(item=>['[data-phase-index="'+item.index+'"]',item]),
  ...(value.previewPhase?[['[data-closure-preview]',value.previewPhase]]:[])
 ]){
  const done=state.progress>=1;
  const time=done?(state.duration/60)+' min':countdown(state.remaining);
  const phaseKey=state===value.previewPhase?'preview':['summary','activity','practice','cooldown'][state.index];
  progressByPhase[phaseKey]={time,progress:state.progress,active:state.active,done};
  const card=materialBar.querySelector(selector);
  const segment=objectiveBar.querySelector(selector);
  for(const tile of [card,segment]){
   tile.classList.toggle('active',state.active);
   tile.classList.toggle('done',value.active&&done);
  }
  card.querySelector('.badge').hidden=segment.querySelector('.objective-phase-now').hidden=!state.active;
  card.querySelector('.remaining').textContent=segment.querySelector('.objective-phase-time').textContent=time;
  const label=card.querySelector('.label');
  if(label)label.textContent=state.active?'remaining':done?'completed':'remaining';
  card.querySelector('.fill').style.width=segment.querySelector('.objective-phase-fill').style.width=(state.progress*100)+'%';
 }
 window.nexusLessonPhaseProgress=progressByPhase;
 window.dispatchEvent(new Event('nexus-lesson-phase-progress'));
 syncFloatingWorkbookPage(value.activePhase===value.previewPhase&&value.previewPhase?3:value.activePhase?.index??0);
 if(materialsExpanded)positionExpandedMaterial();
}
function update(){const now=new Date();const parts=Object.fromEntries(partFmt.formatToParts(now).map(p=>[p.type,p.value]));const seconds=+parts.hour*3600 + +parts.minute*60 + +parts.second;const s=state(parts.weekday,seconds);const teaching=!!s.current&&!s.current[3];const lessonDisplay=s.display&&!s.display[3]?s.display:null;$('clock').textContent=clockFmt.format(now);updatePeriodCountdown(parts.weekday,seconds);updateMaterialPeriodProgress(parts.weekday,seconds);updateSchoolPassingTime(parts.weekday,seconds);$('period').textContent=s.current?s.current[0]:s.display?'Next '+s.display[0]:'';let activeName='';Array.from($('rows').children).forEach((row,i)=>{const p=phases[i],duration=Math.round((p[2]-p[1])*60);const start=lessonDisplay?Math.round((lessonDisplay[1]+p[1])*60):0;const end=lessonDisplay?Math.round((lessonDisplay[1]+p[2])*60):0;const active=teaching&&seconds>=start&&seconds<end;const done=teaching&&seconds>=end;const left=done?0:active?end-seconds:duration;row.classList.toggle('active',active);row.classList.toggle('done',done);row.querySelector('.badge').hidden=!active;row.querySelector('.remaining').textContent=done?(p[2]-p[1])+' min':countdown(left);row.querySelector('.label').textContent=done?'completed':active?'remaining':'remaining · not started';row.querySelector('.times').textContent=lessonDisplay?timeLabel(lessonDisplay[1]+p[1])+' – '+timeLabel(lessonDisplay[1]+p[2]):(p[2]-p[1])+' minutes';row.querySelector('.fill').style.width=(done?100:active?(seconds-start)/duration*100:0)+'%';if(active)activeName=p[0];});refreshPhaseCards((s.current?.[0]||'outside-period')+'|'+activeName);$('status').textContent=s.current?'':s.status;}

const PUBLIC_CATALOG = NEXUS_LESSON_CATALOG.PUBLIC_CATALOG;
// Replace this declaration with the settings generated by Teacher setup.
const PUBLIC_AUTO_SETTINGS = NEXUS_LESSON_CATALOG.PUBLIC_AUTO_SETTINGS;
// NYC Solves places Geometry's conditional-probability materials in Algebra 2 Unit 9.
const probabilityUnit=PUBLIC_CATALOG.Geometry?.find(unit=>Number(unit.number)===8);
if(probabilityUnit&&!PUBLIC_CATALOG['Algebra 2'].some(unit=>Number(unit.number)===9)){
 PUBLIC_CATALOG['Algebra 2'].push({...probabilityUnit,number:9,title:'Conditional Probability',lessons:probabilityUnit.lessons.map(lesson=>({...lesson}))});
 for(const lesson of probabilityUnit.lessons){
  const original='Geometry|8|'+lesson.number,target='Algebra 2|9|'+lesson.number;
  if(PUBLIC_AUTO_SETTINGS[original])PUBLIC_AUTO_SETTINGS[target]={...PUBLIC_AUTO_SETTINGS[original]};
  for(const name of ['LESSON_VOCABULARY','WORKBOOK_MAP','LESSON_STANDARD_CATEGORIES']){
   const map=NEXUS_LESSON_CATALOG[name];if(map?.[original]&&!map[target])map[target]=map[original];
  }
 }
}

const ILC_CATALOG = NEXUS_LESSON_CATALOG.ILC_CATALOG;
const ILC_AUTO_SETTINGS = NEXUS_LESSON_CATALOG.ILC_AUTO_SETTINGS;
const ILC_PUBLIC_MAP = NEXUS_LESSON_CATALOG.ILC_PUBLIC_MAP;
let source='public',CATALOG=PUBLIC_CATALOG,AUTO_SETTINGS=PUBLIC_AUTO_SETTINGS;
const TEACHER_GUIDE_PDF_MAP={'Algebra 1|1|1':'https://cms-assets.illustrativemathematics.org/9609tts60uh71b10mcr97tc50xw5','Algebra 1|1|2':'https://cms-assets.illustrativemathematics.org/0w41ze8qxmxpbjb9m11r6b6p92cq'};
const CONTENT_CSS = "*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:transparent;font-family:Arial,sans-serif;color:#1a1a2e;font-size:14px;line-height:1.65}.lesson{max-width:1050px;margin:auto;padding:14px}.im-c-page-heading{background:#1a1a2e;color:white;padding:23px;border-radius:12px;margin-bottom:18px}.im-c-page-heading__ordinal-title{font-size:13px;color:#64d4c3;font-weight:bold}.im-c-page-heading__course-title{font-size:13px;color:#dcece8}h1{font-size:28px;line-height:1.25;margin:8px 0}h2{font-size:21px;line-height:1.35;margin:5px 0 12px}h3{font-size:18px;line-height:1.4;margin:12px 0}p{margin:10px 0}ul,ol{padding-left:26px}li{margin:7px 0}.im-c-card--lesson{padding:22px;background:#fff;border:1px solid #cfe3dd;border-radius:12px;margin-bottom:16px;scroll-margin-top:12px}.im-c-card--lesson:target{border:2px solid #248675}.im-c-card--glossary{border-left:4px solid #64d4c3;padding:5px 16px;background:#f0faf7;margin:12px 0}.im-c-icon-component{width:22px;height:22px;vertical-align:middle}.im-c-icon-heading{display:flex;align-items:center;gap:9px}.im-c-icon-heading h2,.im-c-icon-heading h3{margin:0}table{width:100%;border-collapse:collapse;font-size:13px;line-height:1.4;margin:14px 0;table-layout:fixed}th,td{border:1px solid #a9c8be;padding:10px 6px;overflow-wrap:anywhere}th{background:#e8faf8}td{height:45px}img{max-width:100%;height:auto}a{color:#176454}a:focus-visible{outline:3px solid #248675;outline-offset:3px}.credit{font-size:11px;color:#52635e;border-top:1px solid #dce6e4;padding-top:12px;margin-top:22px;line-height:1.6}@media(max-width:500px){body{font-size:14px}.lesson{padding:5px}.im-c-card--lesson{padding:15px}h1{font-size:24px}h2{font-size:19px}table{font-size:10px}th,td{padding:7px 3px}}\n.im-c-practice-problem{border:1px solid #cfe3dd;border-radius:10px;padding:18px;margin:14px 0;background:#fff}.im-c-card{margin-bottom:14px}.im-c-card--lesson{overflow-x:auto}svg{max-width:100%}mjx-container[jax=SVG]{display:inline-block;direction:ltr}mjx-container[jax=SVG][display=true]{display:block;text-align:center;margin:1em 0}mjx-container svg{max-width:none}math{font-family:serif}.im-c-math-content{overflow-wrap:break-word}.im-c-accordion__button{background:#eef8f4;border:0;padding:10px;text-align:left;width:100%}.im-c-accordion__button-icon{display:none}iframe{max-width:100%}mjx-container{max-width:100%;overflow-x:auto;overflow-y:hidden}\n/* Responsive materials. */\nhtml,body{max-width:100%;overflow-wrap:anywhere}.lesson{width:100%;max-width:100%;min-width:0}.layout__main,.im-u-grid,.im-c-card,.im-c-math-content,.g--column{min-width:0;max-width:100%;box-sizing:border-box}figure{max-width:100%;margin:12px 0}img,video,canvas{max-width:100%!important;height:auto!important}img{object-fit:contain}table{width:100%!important;max-width:100%!important;table-layout:fixed!important;box-sizing:border-box}th,td{white-space:normal!important;overflow-wrap:anywhere;word-break:normal;box-sizing:border-box}mjx-container{overflow:visible!important;transform-origin:top left}mjx-container svg{max-width:none!important}.im-c-card--lesson{overflow:visible}.lesson>svg[aria-hidden=true]{width:0!important;height:0!important}@media(max-width:600px){th,td{padding:6px 3px;font-size:12px}.lesson{padding:8px}.im-c-card--lesson{padding:12px}}\n\n.teacher-answers{margin:18px 0 8px;border:1px solid #b9cec8;border-radius:9px;background:#f3f8f6}.teacher-answers>summary{padding:12px 14px;cursor:pointer;font-weight:700;color:#244b43}.teacher-answers[open]>summary{border-bottom:1px solid #cfddd8}.teacher-answer-content{padding:6px 16px 16px}.teacher-answers:not([open])>.teacher-answer-content{display:none!important}.teacher-answer-content>h3:first-child{font-size:16px}.native-cooldown h2{color:#176454}.imgrid .g--row{display:flex;gap:18px;align-items:flex-start;flex-wrap:wrap}.imgrid .g--column{flex:1 1 220px}.imgrid .g--half{flex-basis:calc(50% - 9px)}.c-unstructured{list-style:none;padding-left:0;display:flex;gap:22px;flex-wrap:wrap}.im-c-problem__multiple-select-response-solution>ol{display:flex;gap:7px;list-style:none;padding-left:0}@media(max-width:650px){.imgrid .g--column{flex-basis:100%}.teacher-answer-content{padding:4px 10px 12px}}\n/* Keep lesson media inside the right-hand material pane. */\nimg,figure,video,canvas{display:block;max-width:100%!important;min-width:0!important;height:auto!important;max-height:calc(100vh - 140px)!important;object-fit:contain;box-sizing:border-box}figure{overflow:hidden;width:100%!important;max-height:calc(100vh - 140px)!important}img{width:auto!important}\n";
const CONTENT_FIX_CSS = ".im-c-card--lesson img,.im-c-card--lesson figure,.im-c-card--lesson video,.im-c-card--lesson canvas{position:static!important;float:none!important;display:block!important;max-width:100%!important;height:auto!important;max-height:none!important;object-fit:contain!important;overflow:visible!important}.im-c-card--lesson figure{width:100%!important;overflow:visible!important;max-height:none!important}.im-c-card--lesson p,.im-c-card--lesson li,.im-c-card--lesson h1,.im-c-card--lesson h2,.im-c-card--lesson h3,.im-c-card--lesson table{position:relative;z-index:1;overflow-wrap:anywhere}";
const CONTENT_ARCHIVE = NEXUS_LESSON_CONTENT.CONTENT_ARCHIVE;
const CONTENT_GLYPHS = NEXUS_LESSON_CONTENT.CONTENT_GLYPHS;
let CONTENT_ONLY = {},contentState='loading';
const COOLDOWN_KEYS = new Set(["Algebra 1|1|1", "Algebra 1|1|2", "Algebra 1|1|3", "Algebra 1|1|4", "Algebra 1|1|5", "Algebra 1|1|6", "Algebra 1|1|7", "Algebra 1|1|8", "Algebra 1|1|9", "Algebra 1|1|10", "Algebra 1|1|11", "Algebra 1|1|12", "Algebra 1|1|13", "Algebra 1|1|14", "Algebra 1|1|15", "Algebra 1|2|1", "Algebra 1|2|2", "Algebra 1|2|3", "Algebra 1|2|4", "Algebra 1|2|5", "Algebra 1|2|6", "Algebra 1|2|7", "Algebra 1|2|8", "Algebra 1|2|9", "Algebra 1|2|10", "Algebra 1|2|11", "Algebra 1|2|12", "Algebra 1|2|13", "Algebra 1|2|14", "Algebra 1|2|15", "Algebra 1|2|16", "Algebra 1|2|17", "Algebra 1|2|18", "Algebra 1|3|1", "Algebra 1|3|2", "Algebra 1|3|3", "Algebra 1|3|4", "Algebra 1|3|5", "Algebra 1|3|6", "Algebra 1|3|7", "Algebra 1|3|8", "Algebra 1|3|9", "Algebra 1|4|1", "Algebra 1|4|2", "Algebra 1|4|3", "Algebra 1|4|4", "Algebra 1|4|5", "Algebra 1|4|6", "Algebra 1|4|7", "Algebra 1|4|8", "Algebra 1|5|1", "Algebra 1|5|2", "Algebra 1|5|3", "Algebra 1|5|4", "Algebra 1|5|5", "Algebra 1|5|6", "Algebra 1|5|7", "Algebra 1|5|8", "Algebra 1|5|9", "Algebra 1|5|10", "Algebra 1|5|11", "Algebra 1|5|12", "Algebra 1|5|13", "Algebra 1|5|14", "Algebra 1|5|15", "Algebra 1|5|16", "Algebra 1|5|17", "Algebra 1|6|1", "Algebra 1|6|2", "Algebra 1|6|3", "Algebra 1|6|4", "Algebra 1|6|5", "Algebra 1|6|6", "Algebra 1|6|7", "Algebra 1|6|8", "Algebra 1|6|9", "Algebra 1|6|10", "Algebra 1|6|11", "Algebra 1|6|12", "Algebra 1|6|13", "Algebra 1|6|14", "Algebra 1|6|15", "Algebra 1|6|16", "Algebra 1|6|17", "Algebra 1|6|18", "Algebra 1|6|19", "Algebra 1|6|20", "Algebra 1|7|1", "Algebra 1|7|2", "Algebra 1|7|3", "Algebra 1|7|4", "Algebra 1|7|5", "Algebra 1|7|6", "Algebra 1|7|7", "Algebra 1|7|8", "Algebra 1|7|9", "Algebra 1|7|10", "Algebra 1|7|11", "Algebra 1|7|12", "Algebra 1|7|13", "Algebra 1|7|14", "Algebra 1|7|15", "Algebra 1|7|16", "Algebra 1|7|17", "Algebra 1|8|1", "Algebra 1|8|2", "Algebra 1|8|3", "Algebra 1|8|4", "Algebra 1|8|5", "Algebra 1|8|6", "Algebra 1|8|7", "Algebra 1|8|8", "Algebra 1|8|9", "Algebra 1|8|10", "Algebra 1|8|11", "Algebra 1|8|12", "Algebra 1|8|13", "Algebra 1|8|14", "Algebra 1|8|15", "Algebra 1|8|16", "Algebra 1|8|17", "Algebra 1|8|18", "Algebra 1|8|19", "Algebra 1|8|20", "Algebra 1|8|21", "Algebra 1|8|22", "Algebra 1|8|23", "Algebra 1|8|24", "Algebra 2|1|1", "Algebra 2|1|2", "Algebra 2|1|3", "Algebra 2|1|4", "Algebra 2|1|5", "Algebra 2|1|6", "Algebra 2|1|7", "Algebra 2|1|8", "Algebra 2|1|9", "Algebra 2|1|10", "Algebra 2|1|11", "Algebra 2|2|1", "Algebra 2|2|2", "Algebra 2|2|3", "Algebra 2|2|4", "Algebra 2|2|5", "Algebra 2|2|6", "Algebra 2|2|7", "Algebra 2|2|8", "Algebra 2|2|9", "Algebra 2|2|10", "Algebra 2|2|11", "Algebra 2|2|12", "Algebra 2|2|13", "Algebra 2|2|14", "Algebra 2|2|15", "Algebra 2|3|1", "Algebra 2|3|2", "Algebra 2|3|3", "Algebra 2|3|4", "Algebra 2|3|5", "Algebra 2|3|6", "Algebra 2|3|7", "Algebra 2|3|8", "Algebra 2|3|9", "Algebra 2|3|10", "Algebra 2|3|11", "Algebra 2|4|1", "Algebra 2|4|2", "Algebra 2|4|3", "Algebra 2|4|4", "Algebra 2|4|5", "Algebra 2|4|6", "Algebra 2|4|7", "Algebra 2|4|8", "Algebra 2|4|9", "Algebra 2|4|10", "Algebra 2|4|11", "Algebra 2|4|12", "Algebra 2|4|13", "Algebra 2|4|14", "Algebra 2|4|15", "Algebra 2|4|16", "Algebra 2|4|17", "Algebra 2|4|18", "Algebra 2|4|19", "Algebra 2|5|1", "Algebra 2|5|2", "Algebra 2|5|3", "Algebra 2|5|4", "Algebra 2|5|5", "Algebra 2|5|6", "Algebra 2|5|7", "Algebra 2|5|8", "Algebra 2|5|9", "Algebra 2|5|10", "Algebra 2|5|11", "Algebra 2|5|12", "Algebra 2|5|13", "Algebra 2|5|14", "Algebra 2|5|15", "Algebra 2|5|16", "Algebra 2|5|17", "Algebra 2|5|18", "Algebra 2|6|1", "Algebra 2|6|2", "Algebra 2|6|3", "Algebra 2|6|4", "Algebra 2|6|5", "Algebra 2|6|6", "Algebra 2|6|7", "Algebra 2|6|8", "Algebra 2|6|9", "Algebra 2|6|10", "Algebra 2|6|11", "Algebra 2|6|12", "Algebra 2|6|13", "Algebra 2|6|14", "Algebra 2|7|1", "Algebra 2|7|2", "Algebra 2|7|3", "Algebra 2|7|4", "Algebra 2|7|5", "Algebra 2|7|6", "Algebra 2|7|7", "Algebra 2|7|8", "Algebra 2|7|9", "Algebra 2|7|10", "Algebra 2|7|11", "Algebra 2|7|12", "Algebra 2|7|13", "Algebra 2|7|14", "Algebra 2|7|15", "Algebra 2|7|16", "Algebra 2|7|17", "Algebra 2|7|18", "Algebra 2|7|19", "Algebra 2|7|20", "Algebra 2|8|1", "Algebra 2|8|2", "Algebra 2|8|3", "Algebra 2|8|4", "Algebra 2|8|5", "Algebra 2|8|6", "Algebra 2|8|7", "Algebra 2|8|8", "Algebra 2|8|9", "Algebra 2|8|10", "Algebra 2|8|11", "Algebra 2|8|12", "Algebra 2|8|13", "Algebra 2|8|14", "Algebra 2|8|15", "Geometry|1|1", "Geometry|1|2", "Geometry|1|3", "Geometry|1|4", "Geometry|1|5", "Geometry|1|6", "Geometry|1|7", "Geometry|1|8", "Geometry|1|9", "Geometry|1|10", "Geometry|1|11", "Geometry|1|12", "Geometry|1|13", "Geometry|1|14", "Geometry|1|15", "Geometry|1|16", "Geometry|1|17", "Geometry|1|18", "Geometry|1|19", "Geometry|1|20", "Geometry|1|21", "Geometry|2|1", "Geometry|2|2", "Geometry|2|3", "Geometry|2|4", "Geometry|2|5", "Geometry|2|6", "Geometry|2|7", "Geometry|2|8", "Geometry|2|9", "Geometry|2|10", "Geometry|2|11", "Geometry|2|12", "Geometry|2|13", "Geometry|2|14", "Geometry|2|15", "Geometry|3|1", "Geometry|3|2", "Geometry|3|3", "Geometry|3|4", "Geometry|3|5", "Geometry|3|6", "Geometry|3|7", "Geometry|3|8", "Geometry|3|9", "Geometry|3|10", "Geometry|3|11", "Geometry|3|12", "Geometry|3|13", "Geometry|3|14", "Geometry|3|15", "Geometry|3|16", "Geometry|4|1", "Geometry|4|2", "Geometry|4|3", "Geometry|4|4", "Geometry|4|5", "Geometry|4|6", "Geometry|4|7", "Geometry|4|8", "Geometry|4|9", "Geometry|4|10", "Geometry|4|11", "Geometry|5|1", "Geometry|5|2", "Geometry|5|3", "Geometry|5|4", "Geometry|5|5", "Geometry|5|6", "Geometry|5|7", "Geometry|5|8", "Geometry|5|9", "Geometry|5|10", "Geometry|5|11", "Geometry|5|12", "Geometry|5|13", "Geometry|5|14", "Geometry|5|15", "Geometry|5|16", "Geometry|5|17", "Geometry|5|18", "Geometry|6|1", "Geometry|6|2", "Geometry|6|3", "Geometry|6|4", "Geometry|6|5", "Geometry|6|6", "Geometry|6|7", "Geometry|6|8", "Geometry|6|9", "Geometry|6|10", "Geometry|6|11", "Geometry|6|12", "Geometry|6|13", "Geometry|6|14", "Geometry|6|15", "Geometry|6|16", "Geometry|6|17", "Geometry|7|1", "Geometry|7|2", "Geometry|7|3", "Geometry|7|4", "Geometry|7|5", "Geometry|7|6", "Geometry|7|7", "Geometry|7|8", "Geometry|7|9", "Geometry|7|10", "Geometry|7|11", "Geometry|7|12", "Geometry|7|13", "Geometry|8|1", "Geometry|8|2", "Geometry|8|3", "Geometry|8|4", "Geometry|8|5", "Geometry|8|6", "Geometry|8|7", "Geometry|8|8", "Geometry|8|9", "Geometry|8|10"]);
const TEACHER_GLYPHS = NEXUS_LESSON_CONTENT.TEACHER_GLYPHS;
const POPOUT_FONT_OPTIONS=[["Book Antiqua", "\"Book Antiqua\",\"Palatino Linotype\",Palatino,serif"], ["Arial Nova", "\"Arial Nova\",Arial,sans-serif"], ["Cambria", "Cambria,\"Times New Roman\",serif"], ["Georgia", "Georgia,serif"], ["Times New Roman", "\"Times New Roman\",Times,serif"], ["Verdana", "Verdana,Geneva,sans-serif"], ["Latin Modern Math", "\"Latin Modern Math\",\"Cambria Math\",serif"]];
const popoutFontPreferenceKey='k478-popout-font-v1';
let popoutFontChoice='Book Antiqua';
try{const saved=localStorage.getItem(popoutFontPreferenceKey);if(POPOUT_FONT_OPTIONS.some(([name])=>name===saved))popoutFontChoice=saved;}catch(e){}
const lessonSpacingKey='k478-lesson-spacing-v1';
let lessonLineSpacing='1.5',lessonParagraphSpacing='0.5em';
try{const saved=JSON.parse(localStorage.getItem(lessonSpacingKey)||'null');if(['1.2','1.5','1.75','2'].includes(saved?.line))lessonLineSpacing=saved.line;if(['0.25em','0.5em','1em','1.5em'].includes(saved?.paragraph))lessonParagraphSpacing=saved.paragraph;}catch(e){}
try{if(localStorage.getItem('k478-single-line-default-v1')==='true'){const saved=JSON.parse(localStorage.getItem(lessonSpacingKey)||'{}');if(saved.line==='1'){lessonLineSpacing='1.5';saved.line='1.5';localStorage.setItem(lessonSpacingKey,JSON.stringify(saved));}localStorage.removeItem('k478-single-line-default-v1');}}catch(e){}
function lessonSpacingCSS(){return ':root{--lesson-line-spacing:'+lessonLineSpacing+';--lesson-paragraph-spacing:'+lessonParagraphSpacing+';}body,.lesson,p,li,blockquote,table,th,td,caption,figcaption,dl,dt,dd,.teacher-answer-content{line-height:var(--lesson-line-spacing)!important}.lesson p,.lesson blockquote{margin-block-start:var(--lesson-paragraph-spacing)!important;margin-block-end:var(--lesson-paragraph-spacing)!important}';}
function saveLessonSpacing(){try{localStorage.setItem(lessonSpacingKey,JSON.stringify({line:lessonLineSpacing,paragraph:lessonParagraphSpacing,size:materialTextScale}));}catch(e){}applyPopoutFontChoice();}
function openLessonTextOptions(){const menu=$('rail-font-menu');if(!menu)return;menu.open=true;$('lesson-font-picker')?.focus();}
function installLessonSpacingControls(panel){
 function picker(title,id,options,value,change){const label=document.createElement('label');label.className='lesson-spacing-control';label.append(title);const select=document.createElement('select');select.id=id;select.setAttribute('aria-label',title);for(const [key,name]of options){const option=document.createElement('option');option.value=key;option.textContent=name;select.appendChild(option);}select.value=value;select.addEventListener('change',()=>change(select.value));label.appendChild(select);panel.appendChild(label);}
 picker('Text size','lesson-size-picker',[['1','20 px'],['1.15','23 px'],['1.3','26 px']],String(materialTextScale),value=>{materialTextScale=Number(value);saveLessonSpacing();fitMaterialFrame();});
 picker('Line spacing','lesson-line-spacing',[['1.2','Compact · 1.2'],['1.5','Normal · 1.5'],['1.75','Roomy · 1.75'],['2','Double · 2']],lessonLineSpacing,value=>{lessonLineSpacing=value;saveLessonSpacing();});
 picker('Paragraph spacing','lesson-paragraph-spacing',[['0.25em','Compact'],['0.5em','Normal'],['1em','Roomy'],['1.5em','Extra']],lessonParagraphSpacing,value=>{lessonParagraphSpacing=value;saveLessonSpacing();});
}
function selectedPopoutFont(){return (POPOUT_FONT_OPTIONS.find(([name])=>name===popoutFontChoice)||POPOUT_FONT_OPTIONS[0])[1];}
function popoutLessonCSS(){return POPOUT_TEXT_CSS+':root{--popout-text-font:'+selectedPopoutFont()+';}'+lessonSpacingCSS();}
function applyWorkspaceTextProperties(){
 const root=document.documentElement;
 root.style.setProperty('--workspace-text-size',(20*materialTextScale)+'px');root.style.setProperty('--workspace-line-spacing',lessonLineSpacing);root.style.setProperty('--workspace-paragraph-spacing',lessonParagraphSpacing);
 let style=$('workspace-content-text-properties');if(!style){style=document.createElement('style');style.id='workspace-content-text-properties';document.head.appendChild(style);}
 const targets='.solution-output,.ld-output,.ld-status,#objective-slideout #objective-text,#framing-dialog-content,.material-popup-objective,#framing-popup-objective-text,#calculator-objective-text,#vocabulary-dialog-definition,#notes-sheet,#student-tools-result,#student-tools-groups,#staff-work-date,#staff-work-time,#staff-work-state,.face-clock-flow-phase,.face-clock-flow-name';
 const content='html body :is('+targets+')',descendants=content+' :where(p,li,div,span,strong,em,b,i,td,th,blockquote,dt,dd)';
 const fontFace=POPOUT_TEXT_CSS.match(/@font-face\s*\{[^}]*\}/)?.[0]||'';
 style.textContent=fontFace+content+','+descendants+'{font-family:var(--popout-text-font)!important;font-size:var(--workspace-text-size)!important;line-height:var(--workspace-line-spacing)!important}'+content+' :where(p,blockquote){margin-block-start:var(--workspace-paragraph-spacing)!important;margin-block-end:var(--workspace-paragraph-spacing)!important}';
}
function applyPopoutFontChoice(){
 document.documentElement.style.setProperty('--popout-text-font',selectedPopoutFont());
 applyWorkspaceTextProperties();
 document.querySelectorAll('[data-popout-font-picker]').forEach(select=>select.value=popoutFontChoice);
 document.querySelectorAll('#lesson-size-picker').forEach(select=>select.value=String(materialTextScale));
 applyLessonTextScale();
 $('increase-material-text')?.setAttribute('aria-pressed',String(materialTextScale>1));
 for(const frame of document.querySelectorAll('iframe')){
  if(!frame.dataset.workspaceTextBound){frame.dataset.workspaceTextBound='true';frame.addEventListener('load',applyPopoutFontChoice);}
  try{const doc=frame.contentDocument;if(doc?.body&&doc.querySelector('.lesson')){finishAnnotationInput();syncPopoutLessonFont(doc);const ink=anchoredInkDocs.get(doc);if(ink){ink.geometryDirty=true;requestAnimationFrame(()=>renderAnchoredInk(doc));}}}catch(e){/* External websites retain their own typography. */}
 }
}
function keepControlMenuAbovePopouts(menu,panel){
 if(typeof panel.showPopover!=='function')return;
 panel.setAttribute('popover','manual');
 menu.addEventListener('toggle',()=>{
  try{if(menu.open&&!panel.matches(':popover-open'))panel.showPopover();else if(!menu.open&&panel.matches(':popover-open'))panel.hidePopover();}catch(e){}
 });
 panel.addEventListener('beforetoggle',event=>{if(event.newState==='closed'&&menu.open)menu.open=false;});
}
const websiteThemes={
 nycps:{name:'NYC Public Schools',objective:'#232F64',accent:'#232F64',tint:'#EDF2FA',surface:'#FFFFFF',border:'#789DD2',ink:'#232F64'},
 nexusLogo:{name:'Brooklyn Nexus · Logo',objective:'#052F4F',accent:'#135E68',tint:'#E1F5EF',surface:'#F9FAFA',border:'#6ECFBD',ink:'#052F4F',pink:'#ED69A8'},
 classic:{name:'Purple & Blue'},
 brooklynNexus:{name:'Brooklyn Nexus · Burgundy & Teal',objective:'#721A31',accent:'#258476',tint:'#E2F3EF',surface:'#FDF7DF',border:'#8DB9B0',ink:'#131838'},

 ocean:{name:'Ocean Blue',objective:'#155381',accent:'#195881',tint:'#e2f2fc',surface:'#f5faff',border:'#91b7d1',ink:'#163b59'},
 adventSnow:{name:'Advent Snow',objective:'#16486c',accent:'#1b587e',tint:'#e4f5fc',surface:'#f5fbff',border:'#91bdd3',ink:'#143952'},
 schoolTeal:{name:'Brooklyn Nexus · Teal & Sage',objective:'#074B61',accent:'#075569',tint:'#DCE6D9',surface:'#F6F3E8',border:'#9CB3A5',ink:'#163D43'},
 forest:{name:'Forest Green',objective:'#25583f',accent:'#2b6045',tint:'#e3f2e8',surface:'#f5faf6',border:'#9abfa8',ink:'#1d4231'},
 plum:{name:'Lavender & Plum',objective:'#663a78',accent:'#68477f',tint:'#f1e7fa',surface:'#fbf7fd',border:'#bca4ce',ink:'#442956'},
 amber:{name:'Warm Amber',objective:'#764405',accent:'#754809',tint:'#fff0ca',surface:'#fffbef',border:'#cdb57d',ink:'#513408'},
 slate:{name:'Slate & Ice',objective:'#36465b',accent:'#405570',tint:'#e5edf5',surface:'#f6f8fb',border:'#a3b4c8',ink:'#283b51'},
 purple:{name:'Purple Only',objective:'#993398',accent:'#772674',tint:'#f5e5f5',surface:'#fdf8fd',border:'#c59cc5',ink:'#4f234f'},
 cambridge:{name:'Cambridge College',objective:'#142944',accent:'#12636b',tint:'#e1f2f1',surface:'#ffffff',border:'#9abfc0',ink:'#142944'},
 imHighSchool:{name:'AccessIM High School',objective:'#1a1a2e',accent:'#14675e',tint:'#e8faf8',surface:'#ffffff',border:'#8fcac1',ink:'#173e39'},
 imAlgebra1:{name:'IM Algebra 1',objective:'#134c4b',accent:'#13635e',tint:'#e3f4f0',surface:'#f7fcfa',border:'#98c3bc',ink:'#173d39'},
 imGeometry:{name:'IM Geometry',objective:'#442a66',accent:'#644187',tint:'#f0e8f9',surface:'#fbf8fe',border:'#bfaad4',ink:'#382650'},
 imAlgebra2:{name:'IM Algebra 2',objective:'#783507',accent:'#923e0b',tint:'#ffeddd',surface:'#fffaf5',border:'#d8b08f',ink:'#572d14'}
};
Object.assign(websiteThemes,{"holidayNewYearsDay":{"name":"Holiday · New Year’s Day · Jan 1","objective":"#102844","accent":"#B68A2B","tint":"#F9F1D6","surface":"#FDFCF7","border":"#D1B66B","ink":"#253D52"},"holidayMartinLutherKingDay":{"name":"Holiday · Martin Luther King Jr. Day · 3rd Mon in Jan","objective":"#3A2458","accent":"#70438C","tint":"#F1E9F8","surface":"#FDFBFE","border":"#BCA5CC","ink":"#352142"},"holidayPresidentsDay":{"name":"Holiday · Washington’s Birthday / Presidents Day · 3rd Mon in Feb","objective":"#193A65","accent":"#365B88","tint":"#EBF0F8","surface":"#FCFDFE","border":"#9AABC4","ink":"#213C5B"},"holidayMemorialDay":{"name":"Holiday · Memorial Day · Last Mon in May","objective":"#26384B","accent":"#79533F","tint":"#F3EEE7","surface":"#FDFCF9","border":"#B4A48C","ink":"#293D4A"},"holidayJuneteenth":{"name":"Holiday · Juneteenth · Jun 19","objective":"#153F32","accent":"#9D2934","tint":"#E6F3E8","surface":"#FCFEFC","border":"#89AE91","ink":"#1B4032"},"holidayIndependenceDay":{"name":"Holiday · Independence Day · Jul 4","objective":"#133868","accent":"#A92F3C","tint":"#EAF0F9","surface":"#FDFDFE","border":"#A6B7D4","ink":"#163558"},"holidayLaborDay":{"name":"Holiday · Labor Day · 1st Mon in Sep","objective":"#17475B","accent":"#287487","tint":"#E5F3F5","surface":"#FAFDFE","border":"#8FBBC1","ink":"#183E4A"},"holidayColumbusDay":{"name":"Holiday · Columbus Day · 2nd Mon in Oct","objective":"#24504B","accent":"#6B5D28","tint":"#EEF2E3","surface":"#FCFDF8","border":"#B0B996","ink":"#32473E"},"holidayVeteransDay":{"name":"Holiday · Veterans Day · Nov 11","objective":"#253C39","accent":"#746437","tint":"#EDF1E8","surface":"#FCFDF9","border":"#A7B49C","ink":"#293F37"},"holidayThanksgiving":{"name":"Holiday · Thanksgiving · 4th Thu in Nov","objective":"#66351E","accent":"#985020","tint":"#F8EDD8","surface":"#FFFDF7","border":"#D1AD78","ink":"#583A25"},"holidayChristmasDay":{"name":"Holiday · Christmas Day · Dec 25","objective":"#15452E","accent":"#A22D3E","tint":"#E8F3E9","surface":"#FCFEFC","border":"#9BBDA3","ink":"#1F4432"},"holidayInaugurationDay":{"name":"Holiday · Inauguration Day · Jan 20 (every 4 years)","objective":"#172F52","accent":"#775A24","tint":"#F2EEDF","surface":"#FDFCF8","border":"#BAAD8A","ink":"#233A52"}});
Object.assign(websiteThemes,{"gildanWhite":{"name":"Gildan \u00b7 White","objective":"#727272","accent":"#727272","tint":"#FFFFFF","surface":"#FFFFFF","border":"#D8DBDB","ink":"#3A3E41"},"gildanBlack":{"name":"Gildan \u00b7 Black","objective":"#14181D","accent":"#14181D","tint":"#D9DADB","surface":"#F8F8F8","border":"#282E31","ink":"#10161B"},"gildanIceGrey":{"name":"Gildan \u00b7 Ice Grey","objective":"#717171","accent":"#717171","tint":"#F8F8F8","surface":"#FEFEFE","border":"#B6B9B9","ink":"#393E41"},"gildanAsh":{"name":"Gildan \u00b7 Ash","objective":"#727272","accent":"#727272","tint":"#FAFAFA","surface":"#FEFEFE","border":"#C2C4C4","ink":"#3A3E41"},"gildanSportGrey":{"name":"Gildan \u00b7 Sport Grey","objective":"#737373","accent":"#737373","tint":"#F6F6F6","surface":"#FDFDFD","border":"#AFB2B2","ink":"#3A3F42"},"gildanGravel":{"name":"Gildan \u00b7 Gravel","objective":"#757575","accent":"#757575","tint":"#F1F1F1","surface":"#FCFCFC","border":"#979A9A","ink":"#3B4042"},"gildanGraphiteHeather":{"name":"Gildan \u00b7 Graphite Heather","objective":"#757575","accent":"#757575","tint":"#EBEBEB","surface":"#FBFBFB","border":"#7C7E7E","ink":"#3B4042"},"gildanCharcoal":{"name":"Gildan \u00b7 Charcoal","objective":"#646464","accent":"#646464","tint":"#E6E6E6","surface":"#FAFAFA","border":"#646666","ink":"#34383B"},"gildanDarkHeather":{"name":"Gildan \u00b7 Dark Heather","objective":"#505D60","accent":"#505D60","tint":"#E3E5E6","surface":"#FAFAFA","border":"#556164","ink":"#2B3539"},"gildanTweed":{"name":"Gildan \u00b7 Tweed","objective":"#555459","accent":"#555459","tint":"#E4E4E4","surface":"#FAFAFA","border":"#595A5E","ink":"#2D3136"},"gildanDarkChocolate":{"name":"Gildan \u00b7 Dark Chocolate","objective":"#3C2E25","accent":"#3C2E25","tint":"#E0DEDC","surface":"#F9F9F8","border":"#463E37","ink":"#22201E"},"gildanRusset":{"name":"Gildan \u00b7 Russet","objective":"#4B3437","accent":"#4B3437","tint":"#E2DFDF","surface":"#FAF9F9","border":"#514245","ink":"#282226"},"gildanBrownSavana":{"name":"Gildan \u00b7 Brown Savana","objective":"#846F66","accent":"#846F66","tint":"#F1EDEB","surface":"#FCFCFB","border":"#98857D","ink":"#423D3C"},"gildanSand":{"name":"Gildan \u00b7 Sand","objective":"#797067","accent":"#797067","tint":"#FAF8F5","surface":"#FEFEFD","border":"#C2B8AA","ink":"#3D3D3C"},"gildanNatural":{"name":"Gildan \u00b7 Natural","objective":"#77746F","accent":"#77746F","tint":"#FCFBF9","surface":"#FEFEFE","border":"#CAC6C0","ink":"#3C3F40"},"gildanCornsilk":{"name":"Gildan \u00b7 Cornsilk","objective":"#797547","accent":"#797547","tint":"#FFFEEE","surface":"#FFFFFC","border":"#D8D48B","ink":"#3D402E"},"gildanDaisy":{"name":"Gildan \u00b7 Daisy","objective":"#806E24","accent":"#806E24","tint":"#FCF7E1","surface":"#FEFDF9","border":"#CBB34D","ink":"#403C1E"},"gildanYellowHaze":{"name":"Gildan \u00b7 Yellow Haze","objective":"#846F42","accent":"#846F42","tint":"#FEF7EA","surface":"#FFFEFB","border":"#D2B576","ink":"#423D2B"},"gildanGold":{"name":"Gildan \u00b7 Gold","objective":"#926821","accent":"#926821","tint":"#FFF3DF","surface":"#FFFDF9","border":"#D8A546","ink":"#483A1D"},"gildanOldGold":{"name":"Gildan \u00b7 Old Gold","objective":"#896847","accent":"#896847","tint":"#FAF1E9","surface":"#FEFCFB","border":"#C29B74","ink":"#443A2E"},"gildanAntiqueOrange":{"name":"Gildan \u00b7 Antique Orange","objective":"#B65734","accent":"#B65734","tint":"#F9E7E0","surface":"#FEFAF9","border":"#BD6A4B","ink":"#583225"},"gildanTexasOrange":{"name":"Gildan \u00b7 Texas Orange","objective":"#B74F27","accent":"#B74F27","tint":"#F7E4DD","surface":"#FEFAF9","border":"#B45E3C","ink":"#592F1F"},"gildanSunset":{"name":"Gildan \u00b7 Sunset","objective":"#B15A3D","accent":"#B15A3D","tint":"#FDEAE3","surface":"#FFFBFA","border":"#CE785A","ink":"#563329"},"gildanOrange":{"name":"Gildan \u00b7 Orange","objective":"#C74519","accent":"#C74519","tint":"#FFE4DB","surface":"#FFFAF8","border":"#D85E34","ink":"#602A19"},"gildanSafetyOrange":{"name":"Gildan \u00b7 Safety Orange","objective":"#BA5601","accent":"#BA5601","tint":"#FFE9D6","surface":"#FFFBF7","border":"#D7731C","ink":"#5A320E"},"gildanTennesseeOrange":{"name":"Gildan \u00b7 Tennessee Orange","objective":"#9D6611","accent":"#9D6611","tint":"#FDEFDA","surface":"#FFFCF8","border":"#CF912E","ink":"#4D3915"},"gildanCornSilk":{"name":"Gildan \u00b7 Corn Silk","objective":"#BB5358","accent":"#BB5358","tint":"#FFE8E9","surface":"#FFFBFB","border":"#D87076","ink":"#5B3035"},"gildanLightPink":{"name":"Gildan \u00b7 Light Pink","objective":"#876971","accent":"#876971","tint":"#FEF6F8","surface":"#FFFDFE","border":"#D5AEB9","ink":"#433A41"},"gildanAzalea":{"name":"Gildan \u00b7 Azalea","objective":"#A55776","accent":"#A55776","tint":"#FFECF3","surface":"#FFFBFD","border":"#D881A4","ink":"#513243"},"gildanSafetyPink":{"name":"Gildan \u00b7 Safety Pink","objective":"#AF556E","accent":"#AF556E","tint":"#FFEAF0","surface":"#FFFBFC","border":"#D77793","ink":"#55313F"},"gildanHeliconia":{"name":"Gildan \u00b7 Heliconia","objective":"#D1286B","accent":"#D1286B","tint":"#FEDEEB","surface":"#FFF9FB","border":"#D5407C","ink":"#651D3E"},"gildanHeatherRed":{"name":"Gildan \u00b7 Heather Red","objective":"#CE3E53","accent":"#CE3E53","tint":"#F9E1E4","surface":"#FEF9FA","border":"#BD4D5E","ink":"#632733"},"gildanRed":{"name":"Gildan \u00b7 Red","objective":"#CB2B3D","accent":"#CB2B3D","tint":"#F7DDE0","surface":"#FDF9F9","border":"#B13C49","ink":"#621E29"},"gildanAntiqueCherryRed":{"name":"Gildan \u00b7 Antique Cherry Red","objective":"#AF324D","accent":"#AF324D","tint":"#F2DEE3","surface":"#FDF9FA","border":"#9C4155","ink":"#552230"},"gildanCardinalRed":{"name":"Gildan \u00b7 Cardinal Red","objective":"#A73535","accent":"#A73535","tint":"#F1DFDF","surface":"#FCF9F9","border":"#964343","ink":"#522326"},"gildanGarnet":{"name":"Gildan \u00b7 Garnet","objective":"#8E182E","accent":"#8E182E","tint":"#EDDADE","surface":"#FCF8F9","border":"#842E3E","ink":"#461622"},"gildanMaroon":{"name":"Gildan \u00b7 Maroon","objective":"#721E3A","accent":"#721E3A","tint":"#E8DBDF","surface":"#FBF8F9","border":"#6E3247","ink":"#3A1828"},"gildanBerry":{"name":"Gildan \u00b7 Berry","objective":"#B61A68","accent":"#B61A68","tint":"#F3DAE7","surface":"#FDF8FA","border":"#A22F6A","ink":"#58173D"},"gildanHeatherRadiantOrchid":{"name":"Gildan \u00b7 Heather Radiant Orchid","objective":"#9B628C","accent":"#9B628C","tint":"#FAEDF7","surface":"#FEFCFD","border":"#C286B3","ink":"#4C374D"},"gildanViolet":{"name":"Gildan \u00b7 Violet","objective":"#6A6C94","accent":"#6A6C94","tint":"#EDEEF6","surface":"#FCFCFD","border":"#868AB2","ink":"#363C50"},"gildanLilac":{"name":"Gildan \u00b7 Lilac","objective":"#614D91","accent":"#614D91","tint":"#E6E3ED","surface":"#FAFAFC","border":"#625588","ink":"#322E4F"},"gildanCobalt":{"name":"Gildan \u00b7 Cobalt","objective":"#343C8B","accent":"#343C8B","tint":"#DFE0EC","surface":"#F9F9FC","border":"#404884","ink":"#1E264C"},"gildanPurple":{"name":"Gildan \u00b7 Purple","objective":"#443074","accent":"#443074","tint":"#E1DEE9","surface":"#F9F9FB","border":"#4C4072","ink":"#252142"},"gildanBlackberry":{"name":"Gildan \u00b7 Blackberry","objective":"#403753","accent":"#403753","tint":"#E0DFE3","surface":"#F9F9FA","border":"#49455A","ink":"#232433"},"gildanCarolinaBlue":{"name":"Gildan \u00b7 Carolina Blue","objective":"#5C718E","accent":"#5C718E","tint":"#EFF4FB","surface":"#FCFDFE","border":"#8BA6CA","ink":"#303E4E"},"gildanLightBlue":{"name":"Gildan \u00b7 Light Blue","objective":"#677078","accent":"#677078","tint":"#F7FAFC","surface":"#FDFEFE","border":"#B1C1CE","ink":"#353D44"},"gildanSky":{"name":"Gildan \u00b7 Sky","objective":"#487585","accent":"#487585","tint":"#EBF7FB","surface":"#FBFDFE","border":"#78B4CA","ink":"#27404A"},"gildanHeatherSapphire":{"name":"Gildan \u00b7 Heather Sapphire","objective":"#317A96","accent":"#317A96","tint":"#E1F1F7","surface":"#F9FCFE","border":"#4B98B5","ink":"#1D4251"},"gildanSapphire":{"name":"Gildan \u00b7 Sapphire","objective":"#007CA4","accent":"#007CA4","tint":"#D6EDF4","surface":"#F7FCFD","border":"#1984A7","ink":"#074358"},"gildanAntiqueSapphire":{"name":"Gildan \u00b7 Antique Sapphire","objective":"#037799","accent":"#037799","tint":"#D7EBF0","surface":"#F7FBFC","border":"#1B7B96","ink":"#084153"},"gildanRoyal":{"name":"Gildan \u00b7 Royal","objective":"#1D60AE","accent":"#1D60AE","tint":"#DBE6F2","surface":"#F8FAFD","border":"#2F649E","ink":"#14365C"},"gildanNeonBlue":{"name":"Gildan \u00b7 Neon Blue","objective":"#005EA0","accent":"#005EA0","tint":"#D6E5F0","surface":"#F7FAFC","border":"#196294","ink":"#073556"},"gildanNavy":{"name":"Gildan \u00b7 Navy","objective":"#2C334F","accent":"#2C334F","tint":"#DDDEE3","surface":"#F9F9FA","border":"#3A4257","ink":"#1A2231"},"gildanHeatherNavy":{"name":"Gildan \u00b7 Heather Navy","objective":"#606782","accent":"#606782","tint":"#E6E7EB","surface":"#FAFAFB","border":"#61697D","ink":"#323948"},"gildanIndigoBlue":{"name":"Gildan \u00b7 Indigo Blue","objective":"#5D7287","accent":"#5D7287","tint":"#E7EBEF","surface":"#FAFBFC","border":"#687C8E","ink":"#303E4A"},"gildanMidnight":{"name":"Gildan \u00b7 Midnight","objective":"#204657","accent":"#204657","tint":"#DBE1E4","surface":"#F8F9FA","border":"#31505D","ink":"#152A35"},"gildanTropicalBlue":{"name":"Gildan \u00b7 Tropical Blue","objective":"#007C87","accent":"#007C87","tint":"#D6F1F4","surface":"#F7FCFD","border":"#199AA6","ink":"#07434A"},"gildanAntiqueJadeDome":{"name":"Gildan \u00b7 Antique Jade Dome","objective":"#018185","accent":"#018185","tint":"#D6ECED","surface":"#F7FBFC","border":"#1A8285","ink":"#07454A"},"gildanMintGreen":{"name":"Gildan \u00b7 Mint Green","objective":"#627466","accent":"#627466","tint":"#F3F8F4","surface":"#FDFEFD","border":"#A2BCA9","ink":"#333F3C"},"gildanNeonGreen":{"name":"Gildan \u00b7 Neon Green","objective":"#5A7D43","accent":"#5A7D43","tint":"#F3FEEB","surface":"#FDFFFB","border":"#9ED57E","ink":"#2F432C"},"gildanSafetyGreen":{"name":"Gildan \u00b7 Safety Green","objective":"#6B7528","accent":"#6B7528","tint":"#FAFDE4","surface":"#FEFFFA","border":"#C2D35A","ink":"#374020"},"gildanLime":{"name":"Gildan \u00b7 Lime","objective":"#63784C","accent":"#63784C","tint":"#F6FCEE","surface":"#FDFEFC","border":"#ACCE8B","ink":"#334130"},"gildanKiwi":{"name":"Gildan \u00b7 Kiwi","objective":"#6A784B","accent":"#6A784B","tint":"#F2F6EA","surface":"#FDFDFB","border":"#9CAF78","ink":"#364130"},"gildanElectricGreen":{"name":"Gildan \u00b7 Electric Green","objective":"#478240","accent":"#478240","tint":"#E8F6E6","surface":"#FBFDFA","border":"#6CB266","ink":"#27462B"},"gildanTurfGreen":{"name":"Gildan \u00b7 Turf Green","objective":"#0E8248","accent":"#0E8248","tint":"#D9EEE3","surface":"#F8FCFA","border":"#258A59","ink":"#0D462E"},"gildanIrishGreen":{"name":"Gildan \u00b7 Irish Green","objective":"#008447","accent":"#008447","tint":"#D6F3E6","surface":"#F7FDFA","border":"#19A265","ink":"#07462E"},"gildanAntiqueIrishGreen":{"name":"Gildan \u00b7 Antique Irish Green","objective":"#118550","accent":"#118550","tint":"#D9F0E6","surface":"#F8FCFA","border":"#289464","ink":"#0E4732"},"gildanForestGreen":{"name":"Gildan \u00b7 Forest Green","objective":"#303B31","accent":"#303B31","tint":"#DEE0DE","surface":"#F9F9F9","border":"#3D4840","ink":"#1C2624"},"gildanHeatherMilitaryGreen":{"name":"Gildan \u00b7 Heather Military Green","objective":"#6D6F63","accent":"#6D6F63","tint":"#E8E8E6","surface":"#FBFBFA","border":"#6B6F66","ink":"#383D3A"},"gildanMilitaryGreen":{"name":"Gildan \u00b7 Military Green","objective":"#636950","accent":"#636950","tint":"#E6E7E3","surface":"#FAFAFA","border":"#636A58","ink":"#333A32"}});

const websiteThemeAliases={"gildanWhite":"gildanIceGrey","gildanAsh":"gildanIceGrey","gildanSportGrey":"gildanIceGrey","gildanGravel":"gildanIceGrey","gildanGraphiteHeather":"gildanIceGrey","gildanNatural":"gildanSand","gildanTurfGreen":"gildanIrishGreen","gildanAntiqueIrishGreen":"gildanIrishGreen","gildanAntiqueSapphire":"gildanSapphire","gildanLime":"gildanKiwi","gildanAntiqueOrange":"gildanSunset","gildanDarkHeather":"gildanTweed","gildanAntiqueJadeDome":"gildanTropicalBlue"};
for(const duplicate of Object.keys(websiteThemeAliases))delete websiteThemes[duplicate];
const websiteThemeKey='accessim-website-theme';
const websiteThemeVariables=['objective','accent','tint','surface','border','ink'];
const defaultWebsiteTheme='adventSnow';
function validWebsiteTheme(value){const resolved=websiteThemeAliases[value]||value;return Object.hasOwn(websiteThemes,resolved)?resolved:defaultWebsiteTheme;}
let websiteTheme=defaultWebsiteTheme;
try{
 const defaultRevision='accessim-snow-default-v1';
 if(localStorage.getItem(defaultRevision)!=='applied'){
  localStorage.setItem(websiteThemeKey,defaultWebsiteTheme);
  localStorage.setItem(defaultRevision,'applied');
 }
 websiteTheme=validWebsiteTheme(localStorage.getItem(websiteThemeKey));
}catch(e){}
function applyWebsiteTheme(){
 const root=document.documentElement;
 const adventChanged=(root.dataset.websiteTheme==='adventSnow')!==(websiteTheme==='adventSnow');
 root.dataset.websiteTheme=websiteTheme;
 if(adventChanged)updateObjectiveLabel();
 for(const name of websiteThemeVariables){
  const value=websiteThemes[websiteTheme][name];
  if(value)root.style.setProperty('--site-'+name,value);
  else root.style.removeProperty('--site-'+name);
 }
 if($('website-theme-picker'))$('website-theme-picker').value=websiteTheme;
 for(const frame of document.querySelectorAll('#material-frame[srcdoc],#continuous-lesson-frame[srcdoc]')){
  syncMaterialWebsiteTheme(frame.contentDocument);
 }
}
function syncMaterialWebsiteTheme(doc){
 if(!doc?.head)return;
 const previous=doc.getElementById('accessim-material-theme');
 const {surface,tint,ink,border,accent}=websiteThemes[websiteTheme];
 const root=doc.documentElement;
 for(const [name,value] of Object.entries({tint,ink,accent})){
  if(value)root.style.setProperty('--site-'+name,value);
  else root.style.removeProperty('--site-'+name);
 }
 if(websiteTheme==='classic'){previous?.remove();return;}
 const style=previous||doc.createElement('style');
 style.id='accessim-material-theme';
 style.textContent=`body{background:${surface}!important}.lesson a{color:${accent}}th{background:${accent}!important;color:white!important}tbody tr:nth-child(even){background:${tint}!important}.answer-card,.table-scroll{border-color:${border}!important}`;
 if(!previous)doc.head.appendChild(style);
}
applyWebsiteTheme();
function installWebsiteThemePicker(container){
 const label=document.createElement('label');
 label.className='lesson-spacing-control';
 label.append('Website theme');
 const select=document.createElement('select');
 select.id='website-theme-picker';
 for(const [value,theme] of Object.entries(websiteThemes).sort((a,b)=>a[1].name.localeCompare(b[1].name,'en',{sensitivity:'base',numeric:true})))select.add(new Option(theme.name,value));
 select.value=websiteTheme;
 select.addEventListener('change',()=>{
  websiteTheme=validWebsiteTheme(select.value);
  try{localStorage.setItem(websiteThemeKey,websiteTheme);}catch(e){}
  applyWebsiteTheme();
 });
 label.append(select);
 container.append(label);
 applyWebsiteTheme();
}
window.addEventListener('storage',event=>{
 if(event.key===websiteThemeKey){websiteTheme=validWebsiteTheme(event.newValue);applyWebsiteTheme();}
});
function installPopoutFontPicker(){
 for(const [containerId,id]of [['presentation-toolbar','lesson-font-picker'],['board-tools','board-font-picker']]){
  const container=containerId==='material-actions'?$('materials-dialog').querySelector('.material-actions'):$(containerId);if(!container||$(id))continue;
  const label=document.createElement('label');label.className='popout-font-control';label.append('Text font ');
  const select=document.createElement('select');select.id=id;select.dataset.popoutFontPicker='true';select.setAttribute('aria-label','Lesson text font');
  for(const [name]of POPOUT_FONT_OPTIONS){const option=document.createElement('option');option.value=name;option.textContent=name;select.appendChild(option);}select.value=popoutFontChoice;
  select.addEventListener('change',()=>{popoutFontChoice=select.value;try{localStorage.setItem(popoutFontPreferenceKey,popoutFontChoice);}catch(e){}applyPopoutFontChoice();});
  label.appendChild(select);
  if(containerId==='presentation-toolbar'){
   const menu=document.createElement('details');menu.id='rail-font-menu';
   const trigger=document.createElement('summary');trigger.textContent='Aa';trigger.title='Font, spacing and website theme';trigger.setAttribute('aria-label','Font, text size, spacing and website theme options');
   const options=document.createElement('div');options.className='rail-text-options';options.appendChild(label);installLessonSpacingControls(options);installWebsiteThemePicker(options);menu.append(trigger,options);container.prepend(menu);keepControlMenuAbovePopouts(menu,options);
   menu.addEventListener('keydown',event=>{if(event.key==='Escape'){menu.open=false;trigger.focus();}});
   document.addEventListener('pointerdown',event=>{if(menu.open&&!menu.contains(event.target))menu.open=false;});
  }else container.appendChild(label);
 }
 applyPopoutFontChoice();
}
window.addEventListener('storage',event=>{if(event.key!==popoutFontPreferenceKey)return;popoutFontChoice=POPOUT_FONT_OPTIONS.some(([name])=>name===event.newValue)?event.newValue:'Book Antiqua';applyPopoutFontChoice();});
const POPOUT_TEXT_CSS = NEXUS_LESSON_CONTENT.POPOUT_TEXT_CSS;
function bundledLessonMarkup(section){
 if(source==='ilc')return null;const contentKey=key();let markup=CONTENT_ONLY[contentKey]?.[section];if(!markup)return null;
 if(contentKey==='Algebra 1|4|3'&&section==='activity'){
  const activity=inequalitiesActivityTemplate();
  const dinner=activity.content.querySelector('#activity-1');
  const gasoline=activity.content.querySelector('#activity-2');
  const phaseLabel=gasoline?.querySelector('.im-c-card-heading__title .inline-math');
  if(dinner&&gasoline&&phaseLabel){
   gasoline.dataset.lessonWarmUp='';
   phaseLabel.textContent='Warm-up';
   dinner.remove();
   gasoline.insertAdjacentHTML('afterend',intervalNotationActivity());
   markup=activity.innerHTML;
  }
 }
 return markup;
}
function contentDocument(section,url){
 const markup=bundledLessonMarkup(section);if(!markup)return null;
 const safe=url.replace(/&/g,'&amp;').replace(/"/g,'&quot;');
 const sourceLabel=section==='cooldown'?'Original teacher cool-down ↗':'Original AccessIM material ↗';
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+CONTENT_CSS+CONTENT_FIX_CSS+popoutLessonCSS()+'.im-c-page-heading{display:none!important}.lesson h1,.lesson h2{font-size:22px!important;line-height:1.35!important;background:var(--site-tint,#dceeff)!important;color:var(--site-ink,#173c5b)!important;border-left:5px solid var(--site-accent,#377fa9)!important;border-radius:6px;padding:10px 14px!important;margin:16px 0 12px!important}.teacher-answer-content h1,.teacher-answer-content h2{font-size:18px!important}</style></head><body><main class="lesson">'+CONTENT_GLYPHS+TEACHER_GLYPHS+markup+'<footer class="credit">Student lesson content © Illustrative Mathematics®. <a target="_blank" rel="noopener noreferrer" href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a>. <a target="_blank" rel="noopener noreferrer" href="'+safe+'">'+sourceLabel+'</a>. Adapted layout: site navigation removed. Saved content copy; interactive tools may require the original page.</footer></main><\/body></html>';
}
async function loadContent(){
 try{
  let bytes;
  if(typeof Uint8Array.fromBase64==='function'){
   bytes=Uint8Array.fromBase64(CONTENT_ARCHIVE);
  }else{
   const binary=atob(CONTENT_ARCHIVE);
   bytes=new Uint8Array(binary.length);
   for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i);
  }
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  CONTENT_ONLY=JSON.parse(await new Response(stream).text());
  for(const record of Object.values(CONTENT_ONLY)){for(const section of ['summary','activity']){if(Array.isArray(record[section]))record[section]=record[section].map(part=>Array.isArray(part)?record.lesson.slice(part[0],part[0]+part[1]):part).join('');}}
  for(const lesson of probabilityUnit?.lessons||[]){const original=CONTENT_ONLY['Geometry|8|'+lesson.number];if(original)CONTENT_ONLY['Algebra 2|9|'+lesson.number]=original;}
  contentState='ready';
  if(selectedLesson)openSection(activeSection);
 }catch(e){contentState='failed';if(selectedLesson)openSection(activeSection);}
}
const LESSON_OVERRIDES = {};
const ILC_LESSON_OVERRIDES = {};
const currentOverrides=()=>source==='ilc'?ILC_LESSON_OVERRIDES:LESSON_OVERRIDES;
let STORE_KEY='k478-all-course-lesson-settings-v1';
let personalSettings={};try{personalSettings=removePDFCooldowns(JSON.parse(localStorage.getItem(STORE_KEY)||'{}'));localStorage.setItem(STORE_KEY,JSON.stringify(personalSettings));}catch(e){}
let selectedLesson=null,activeSection='summary',floatingPagePhase=0,floatingPageIndex=0,floatingPagePosition=null;
const fields=[['lesson','Full Lesson'],['summary','Lesson Overview'],['activity','Activities / Synthesis'],['practice','Practice'],['cooldown','Cool Down']];
const key=()=>[$('course-select').value,$('unit-select').value,$('lesson-select').value].join('|');
function isPDFCooldownURL(value){
 if(typeof value!=='string')return false;
 try{const u=new URL(value);return /\.pdf(?:$|[?#])/i.test(value)||((u.hostname==='drive.google.com'||u.hostname==='docs.google.com')&&/^\/file\/d\//.test(u.pathname));}catch(e){return false;}
}
function removePDFCooldowns(records){if(records&&typeof records==='object'){for(const row of Object.values(records)){if(row&&typeof row==='object'&&isPDFCooldownURL(row.cooldown))delete row.cooldown;}}return records;}
function isAccessIMURL(value){try{return ['accessim.org','www.accessim.org'].includes(new URL(value).hostname);}catch(e){return false;}}
function settings(id=key()){const base={...(AUTO_SETTINGS[id]||{})};for(const layer of [currentOverrides()[id]||{},personalSettings[id]||{}]){for(const [field,value]of Object.entries(layer)){if(source==='ilc'&&((field==='summary'&&isAccessIMURL(value))||field==='summarySource'))continue;if(typeof value==='string'&&value.trim()&&!(field==='cooldown'&&isPDFCooldownURL(value)))base[field]=value;}}if(isPDFCooldownURL(base.cooldown))delete base.cooldown;return base;}
function validURL(value){try{const u=new URL(value);return u.protocol==='https:'||u.protocol==='http:';}catch(e){return false;}}
function option(value,text){const o=document.createElement('option');o.value=value;o.textContent=text;return o;}
function courses(){$('course-select').textContent='';Object.keys(CATALOG).forEach(c=>$('course-select').appendChild(option(c,c)));units();}
const defaultUnitByCourse={'Algebra 1':4,'Algebra 2':4};
function units(){
 const course=$('course-select').value,select=$('unit-select'),available=CATALOG[course];
 select.textContent='';
 for(const unit of available)select.appendChild(option(unit.number,'Unit '+unit.number+' · '+unit.title));
 const preferred=defaultUnitByCourse[course];
 if(available.some(unit=>unit.number===preferred))select.value=String(preferred);
 lessons();
}
function lessons(){const u=CATALOG[$('course-select').value].find(u=>String(u.number)===$('unit-select').value);$('lesson-select').textContent='';u.lessons.forEach(l=>$('lesson-select').appendChild(option(l.number,l.number+'. '+l.title)));selectLesson();}
function illustratedLessonKey(id=key()){
 return source==='ilc' ? ILC_PUBLIC_MAP[id] || 'ILC|' + id : id;
}

function lessonFraming(id=key()){
 return window.NexusOverviewFraming?.[illustratedLessonKey(id)];
}

function studentGoal(framing){
 return 'I can ' + framing.goal[0].toLowerCase() + framing.goal.slice(1);
}

const classroomDayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'});
const classroomDayMemory=new Map();
function classroomDayRecord(group){
 const storageKey='k478-classroom-day-v1:'+group;
 const date=classroomDayFormat.format(new Date());
 const memory=classroomDayMemory.get(group);
 if(memory?.date===date)return {storageKey,date,values:memory.values};
 try{
  const record=JSON.parse(localStorage.getItem(storageKey)||'null');
  if(record?.date===date&&record.values&&typeof record.values==='object')return {storageKey,date,values:record.values};
 }catch(e){}
 return {storageKey,date,values:{}};
}
window.nexusReadDay=(group,id)=>classroomDayRecord(group).values[id];
window.nexusWriteDay=(group,id,value)=>{
 const {storageKey,date,values}=classroomDayRecord(group);
 if(value===undefined)delete values[id];else values[id]=value;
 const record={date,values};
 try{localStorage.setItem(storageKey,JSON.stringify(record));classroomDayMemory.delete(group);return true;}
 catch(e){classroomDayMemory.set(group,record);return false;}
};
const objectiveDayKey=(id=key())=>source+'|'+id;
function savedObjective(id=key()){
 return personalSettings[id]?.objective?.trim() || currentOverrides()[id]?.objective?.trim() || '';
}
function customObjective(id=key()){
 const today=window.nexusReadDay('objectives',objectiveDayKey(id));
 return typeof today==='string' ? today.trim() : savedObjective(id);
}

function lessonPerformance(id=key()){
 const framing=lessonFraming(id);
 return framing?.performance || (framing && studentGoal(framing).slice('I can '.length));
}

function lessonObjective(){
 if(classMode.mode==='edia'&&window.nexusEdiaObjective)return window.nexusEdiaObjective();
 if(classMode.mode==='map-growth'&&window.nexusMapGrowthObjective)return window.nexusMapGrowthObjective();
 return lessonObjectiveFor(key());
}

const objectiveSourceKey='nexus-objective-source-v1';
let objectiveSource='student-target';
try {
 if(localStorage.getItem(objectiveSourceKey)==='classroom') objectiveSource='classroom';
} catch {}

function studentTargetObjective(id){
 const targets=window.NexusStudentFacingTargets?.[illustratedLessonKey(id)];
 if(!targets?.length)return '';
 const actions=targets.map(target=>target.trim().replace(/[.!?]+$/,'')
  .replace(/(^|,\s+)(?:I|We)\s+(?:can\s+)?/,'$1')
  .replace(/^[A-Z](?=[a-z])/,initial=>initial.toLowerCase()));
 if(actions.length===1)return 'By the end of class, '+actions[0]+'.';
 return 'By the end of class, '+actions.slice(0,-1).join(', ')+
  (actions.length>2?', and ':' and ')+actions.at(-1)+'.';
}

function lessonObjectiveFor(id){
 const custom=customObjective(id);
 if(custom)return objectiveFromLearningGoal(custom);
 if(objectiveSource==='student-target'){
  const target=studentTargetObjective(id);
  if(target)return target;
 }
 const performance=lessonPerformance(id);
 return performance ? 'By the end of class, '+performance
  : objectiveFromLearningGoal(AUTO_SETTINGS[id]?.objective);
}

window.installNexusObjectiveSourceSettings=dialog=>{
 const field=document.createElement('label');
 field.className='classroom-setting-field';
 field.textContent='Objective source';
 const select=document.createElement('select');
 select.add(new Option('Student-Facing Target','student-target'));
 select.add(new Option('Classroom Objective','classroom'));
 select.value=objectiveSource;
 select.onchange=()=>{
  objectiveSource=select.value;
  try { localStorage.setItem(objectiveSourceKey,objectiveSource); } catch {}
  if(classMode.mode!=='assessment')window.nexusRefreshLessonObjective();
 };
 field.append(select);
 dialog.append(field);
};

window.nexusRefreshLessonObjective=()=>{
 const text=lessonObjective();
 if($('objective-text').textContent!==text)$('objective-text').textContent=text;
 syncPopupObjectives();
};

// Keep the closure prompt tied to the lesson’s specific performance check.
window.nexusLearningCheckTarget=()=>customObjective() ? '' : lessonPerformance();

function objectiveFromLearningGoal(goal){
 const text=String(goal||'').trim();if(!text)return 'Select a lesson to display its objective.';
 const lets=text.match(/^let[’']s\s+([\s\S]+)/i);
 if(lets)return 'Students will '+lets[1].replace(/[.!?]+$/,'')+'.';
 const can=text.match(/^(?:I|We) can\s+([\s\S]+)/i);
 if(can)return 'Students will '+can[1].replace(/[.!?]+$/,'')+'.';
 return text;
}
// Suggested instructional routines adapted from the user's Instructional Routine Cards.
// Curriculum excerpts CC BY Open Up Resources; adaptations CC BY Illustrative Mathematics.
// Recommendations use lesson goals and available main-activity content, not an official routine assignment.
const INSTRUCTIONAL_ROUTINES = {"notice":{"name":"Notice and Wonder","steps":"Look quietly at the representation. Share what you notice and wonder with a partner.","synthesis":"Connect a class observation or question to today’s objective."},"wodb":{"name":"Which One Doesn’t Belong?","steps":"Choose an item and justify why it differs. Look for a reason each item could be the odd one out.","synthesis":"Compare valid reasons and make the mathematical language precise."},"talk":{"name":"Math Talk","steps":"Think through each problem mentally. Explain your strategy and listen for a different approach.","synthesis":"Connect two strategies and explain why each works."},"tps":{"name":"Think Pair Share","steps":"Think quietly first. Compare your reasoning with a partner, then prepare to explain it to the class.","synthesis":"Share selected approaches and connect them to today’s objective."},"mlr1":{"name":"MLR1 · Stronger and Clearer Each Time","steps":"Draft an explanation. Explain it to partners and use their questions to revise your writing.","synthesis":"Share how your reasoning became clearer and more precise."},"mlr2":{"name":"MLR2 · Collect and Display","steps":"Explain your ideas while the teacher collects useful words, phrases, and sketches for a class display.","synthesis":"Use the display to clarify vocabulary and summarize the key idea."},"mlr3":{"name":"MLR3 · Clarify, Critique, Correct","steps":"Read the flawed or incomplete statement. Discuss its reasoning with a partner and write an improved version.","synthesis":"Explain what changed and why the revised reasoning is sound."},"mlr4":{"name":"MLR4 · Info Gap","steps":"Keep problem and data cards separate. Ask for needed information and explain why you need it; then switch roles.","synthesis":"Explain which information was necessary and how it helped solve the problem."},"mlr5":{"name":"MLR5 · Co-Craft Questions","steps":"Before the task question is revealed, study the context. Write and compare mathematical questions with a partner.","synthesis":"Connect your questions to the revealed task and its important quantities."},"mlr6":{"name":"MLR6 · Three Reads","steps":"Read for the situation, then the quantities, then the question and possible strategies.","synthesis":"Explain how the relevant quantities and relationships support your solution."},"mlr7":{"name":"MLR7 · Compare and Connect","steps":"Display your work. Compare two approaches or representations: what is the same and what is different?","synthesis":"Show where the same mathematical relationship appears in each approach."},"mlr8":{"name":"MLR8 · Discussion Supports","steps":"Explain your reasoning, restate a partner’s idea, and ask for a detail or example.","synthesis":"Build a shared explanation using precise language and evidence."}};
// Routine names from the activity-level Instructional Routines sections in AccessIM teacher view.
// An empty array means the teacher lesson was checked and lists no routines.
const ACCESSIM_LESSON_ROUTINES = {
 "Algebra 1|1|1": ["MLR2: Collect and Display"],
 "Algebra 1|1|2": ["Notice and Wonder","MLR1: Stronger and Clearer Each Time"],
 "Algebra 1|1|3": ["Notice and Wonder","MLR7: Compare and Connect"],
 "Algebra 1|1|4": ["Which Three Go Together?","Card Sort","MLR7: Compare and Connect","Take Turns","MLR2: Collect and Display"],
 "Algebra 1|1|5": ["MLR8: Discussion Supports"],
 "Algebra 1|1|6": ["MLR8: Discussion Supports"],
 "Algebra 1|1|7": ["Analyze It","MLR7: Compare and Connect"],
 "Algebra 1|1|8": [],
 "Algebra 1|1|9": ["Analyze It","MLR2: Collect and Display"],
 "Algebra 1|1|10": ["Aspects of Mathematical Modeling","Analyze It","MLR5: Co-Craft Questions","MLR8: Discussion Supports"],
 "Algebra 1|1|11": ["Math Talk","MLR8: Discussion Supports","Card Sort","MLR2: Collect and Display","Take Turns"],
 "Algebra 1|1|12": ["Notice and Wonder","5 Practices","MLR1: Stronger and Clearer Each Time"],
 "Algebra 1|1|13": ["MLR4: Information Gap Cards","MLR8: Discussion Supports"],
 "Algebra 1|1|14": ["Notice and Wonder","Analyze It","MLR2: Collect and Display"],
 "Algebra 1|1|15": ["5 Practices","MLR5: Co-Craft Questions","Take Turns"],
 "Algebra 1|1|16": ["Analyze It","MLR1: Stronger and Clearer Each Time","Aspects of Mathematical Modeling"],
 "Algebra 1|2|1": ["Aspects of Mathematical Modeling","MLR7: Compare and Connect"],
 "Algebra 1|2|2": ["Math Talk","MLR8: Discussion Supports","MLR2: Collect and Display","MLR1: Stronger and Clearer Each Time"],
 "Algebra 1|2|3": ["MLR3: Critique, Correct, Clarify","Take Turns","5 Practices"],
 "Algebra 1|2|4": ["MLR5: Co-Craft Questions"],
 "Algebra 1|2|5": ["Which Three Go Together?","MLR6: Three Reads","Graph It","MLR7: Compare and Connect"],
 "Algebra 1|2|6": ["MLR8: Discussion Supports"],
 "Algebra 1|2|7": ["Math Talk","MLR8: Discussion Supports","Take Turns"],
 "Algebra 1|2|8": ["5 Practices","MLR7: Compare and Connect"],
 "Algebra 1|2|9": ["Aspects of Mathematical Modeling","MLR6: Three Reads"],
 "Algebra 1|2|10": ["MLR2: Collect and Display","Aspects of Mathematical Modeling","MLR5: Co-Craft Questions"],
 "Algebra 1|2|11": ["MLR8: Discussion Supports","Notice and Wonder","5 Practices","Graph It"],
 "Algebra 1|2|12": ["Math Talk","MLR8: Discussion Supports","5 Practices","MLR7: Compare and Connect"],
 "Algebra 1|2|13": ["MLR7: Compare and Connect"],
 "Algebra 1|2|14": ["Notice and Wonder","MLR1: Stronger and Clearer Each Time","Graph It"],
 "Algebra 1|2|15": ["Graph It","MLR6: Three Reads"],
 "Algebra 1|2|16": ["Graph It","MLR8: Discussion Supports","Take Turns"],
 "Algebra 1|2|17": ["Graph It","MLR6: Three Reads","Card Sort","MLR8: Discussion Supports"],
 "Algebra 1|2|18": ["Math Talk","MLR8: Discussion Supports","MLR4: Information Gap Cards"],
 "Algebra 1|2|19": [],
 "Algebra 1|3|1": ["MLR8: Discussion Supports","MLR4: Information Gap Cards"],
 "Algebra 1|3|2": ["Notice and Wonder","MLR8: Discussion Supports"],
 "Algebra 1|3|3": ["MLR2: Collect and Display","MLR8: Discussion Supports"],
 "Algebra 1|3|4": ["Notice and Wonder","Analyze It","Aspects of Mathematical Modeling","5 Practices","MLR8: Discussion Supports"],
 "Algebra 1|3|5": ["Card Sort","MLR8: Discussion Supports","Take Turns","Fit It","MLR7: Compare and Connect"],
 "Algebra 1|3|6": ["Math Talk","MLR8: Discussion Supports","Fit It","MLR2: Collect and Display","Card Sort","Take Turns"],
 "Algebra 1|3|7": ["Which Three Go Together?","Card Sort","MLR8: Discussion Supports","Take Turns"],
 "Algebra 1|3|8": ["Aspects of Mathematical Modeling","Fit It","MLR8: Discussion Supports"],
 "Algebra 1|3|9": ["Aspects of Mathematical Modeling","MLR1: Stronger and Clearer Each Time"],
 "Algebra 1|3|10": ["Aspects of Mathematical Modeling","Fit It","MLR5: Co-Craft Questions"],
 "Algebra 1|4|1": ["Aspects of Mathematical Modeling","MLR6: Three Reads","MLR2: Collect and Display"],
 "Algebra 1|4|2": ["5 Practices","MLR5: Co-Craft Questions","MLR8: Discussion Supports","Graph It"],
 "Algebra 1|4|3": ["Aspects of Mathematical Modeling","5 Practices","MLR5: Co-Craft Questions","MLR7: Compare and Connect"],
 "Algebra 1|4|4": ["Math Talk","MLR8: Discussion Supports","Poll the Class"],
 "Algebra 1|4|5": ["Aspects of Mathematical Modeling","MLR6: Three Reads"],
 "Algebra 1|4|6": ["Graph It","Aspects of Mathematical Modeling","Card Sort","MLR7: Compare and Connect","Take Turns"],
 "Algebra 1|4|7": ["Graph It","5 Practices","MLR8: Discussion Supports"],
 "Algebra 1|4|8": ["Which Three Go Together?","MLR8: Discussion Supports","MLR4: Information Gap Cards"],
 "Algebra 1|4|9": ["Aspects of Mathematical Modeling","MLR6: Three Reads","MLR7: Compare and Connect"],
 "Algebra 1|5|1": ["MLR6: Three Reads","MLR8: Discussion Supports","Take Turns"],
 "Algebra 1|5|2": ["MLR3: Critique, Correct, Clarify","MLR2: Collect and Display"],
 "Algebra 1|5|3": ["MLR8: Discussion Supports","Take Turns"],
 "Algebra 1|5|4": ["Notice and Wonder","MLR8: Discussion Supports"],
 "Algebra 1|5|5": ["5 Practices","Graph It","MLR8: Discussion Supports"],
 "Algebra 1|5|6": ["MLR5: Co-Craft Questions"],
 "Algebra 1|5|7": ["Poll the Class","5 Practices","Notice and Wonder","MLR1: Stronger and Clearer Each Time"],
 "Algebra 1|5|8": ["Which Three Go Together?","Take Turns","MLR7: Compare and Connect","Aspects of Mathematical Modeling","MLR8: Discussion Supports","MLR1: Stronger and Clearer Each Time"],
 "Algebra 1|5|9": ["MLR5: Co-Craft Questions","MLR8: Discussion Supports","MLR2: Collect and Display"],
 "Algebra 1|5|10": ["Card Sort","MLR8: Discussion Supports","Graph It"],
 "Algebra 1|5|11": ["Which Three Go Together?","MLR8: Discussion Supports"],
 "Algebra 1|5|12": ["MLR2: Collect and Display","Notice and Wonder","MLR1: Stronger and Clearer Each Time","MLR8: Discussion Supports"],
 "Algebra 1|5|13": ["Notice and Wonder","MLR2: Collect and Display"],
 "Algebra 1|5|14": ["MLR1: Stronger and Clearer Each Time","5 Practices","Graph It","MLR8: Discussion Supports"],
 "Algebra 1|5|15": ["MLR2: Collect and Display","MLR6: Three Reads","Notice and Wonder"],
 "Algebra 1|5|16": ["MLR4: Information Gap Cards","MLR8: Discussion Supports"],
 "Algebra 1|5|17": ["MLR5: Co-Craft Questions","Fit It","MLR8: Discussion Supports"],
 "Algebra 1|5|18": ["Aspects of Mathematical Modeling","MLR7: Compare and Connect","MLR8: Discussion Supports","Poll the Class"],
 "Algebra 1|6|1": ["Extend It","MLR6: Three Reads","Poll the Class","MLR1: Stronger and Clearer Each Time"],
 "Algebra 1|6|2": ["Which Three Go Together?","Notice and Wonder","MLR8: Discussion Supports"],
 "Algebra 1|6|3": ["Math Talk","MLR8: Discussion Supports","MLR2: Collect and Display","Graph It"],
 "Algebra 1|6|4": ["Graph It","Aspects of Mathematical Modeling","Notice and Wonder"],
 "Algebra 1|6|5": ["Notice and Wonder","MLR8: Discussion Supports","MLR5: Co-Craft Questions"],
 "Algebra 1|6|6": ["MLR2: Collect and Display","Card Sort","MLR8: Discussion Supports"],
 "Algebra 1|6|7": ["5 Practices","Extend It","Graph It"],
 "Algebra 1|6|8": ["Graph It","MLR2: Collect and Display","MLR8: Discussion Supports","Aspects of Mathematical Modeling"],
 "Algebra 1|6|9": ["Aspects of Mathematical Modeling","Graph It","MLR4: Information Gap Cards"],
 "Algebra 1|6|10": ["MLR7: Compare and Connect"],
 "Algebra 1|6|11": ["5 Practices","Aspects of Mathematical Modeling","Graph It","MLR1: Stronger and Clearer Each Time","MLR8: Discussion Supports"],
 "Algebra 1|6|12": ["Graph It","MLR2: Collect and Display","MLR8: Discussion Supports"],
 "Algebra 1|6|13": ["Which Three Go Together?","MLR5: Co-Craft Questions"],
 "Algebra 1|6|14": ["5 Practices","MLR8: Discussion Supports"],
 "Algebra 1|6|15": ["MLR6: Three Reads","Graph It"],
 "Algebra 1|6|16": ["5 Practices"],
 "Algebra 1|6|17": ["MLR5: Co-Craft Questions","Poll the Class","Aspects of Mathematical Modeling","MLR1: Stronger and Clearer Each Time"],
 "Algebra 1|6|18": ["Math Talk","MLR8: Discussion Supports","MLR2: Collect and Display","Take Turns"],
 "Algebra 1|6|19": ["Graph It","MLR6: Three Reads","MLR7: Compare and Connect"],
 "Algebra 1|6|20": ["MLR3: Critique, Correct, Clarify"],
 "Algebra 1|6|21": ["Notice and Wonder","5 Practices","Aspects of Mathematical Modeling","Graph It"],
 "Algebra 1|7|1": ["Notice and Wonder","MLR8: Discussion Supports"],
 "Algebra 1|7|2": ["MLR8: Discussion Supports","Notice and Wonder"],
 "Algebra 1|7|3": ["MLR2: Collect and Display","Notice and Wonder"],
 "Algebra 1|7|4": ["Poll the Class","5 Practices"],
 "Algebra 1|7|5": ["Notice and Wonder","MLR5: Co-Craft Questions","MLR2: Collect and Display"],
 "Algebra 1|7|6": ["MLR8: Discussion Supports","Graph It"],
 "Algebra 1|7|7": ["Which Three Go Together?","Aspects of Mathematical Modeling","MLR7: Compare and Connect"],
 "Algebra 1|7|8": ["MLR7: Compare and Connect"],
 "Algebra 1|7|9": ["Math Talk","MLR8: Discussion Supports","5 Practices","MLR1: Stronger and Clearer Each Time"],
 "Algebra 1|7|10": [],
 "Algebra 1|7|11": ["Poll the Class","Graph It","MLR2: Collect and Display"],
 "Algebra 1|7|12": ["Graph It","MLR2: Collect and Display","Take Turns","Card Sort"],
 "Algebra 1|7|13": ["Graph It","MLR8: Discussion Supports"],
 "Algebra 1|7|14": ["Graph It","MLR5: Co-Craft Questions","MLR2: Collect and Display","MLR4: Information Gap Cards"],
 "Algebra 1|7|15": ["Notice and Wonder","Graph It","MLR8: Discussion Supports","Take Turns"],
 "Algebra 1|7|16": ["MLR1: Stronger and Clearer Each Time","Card Sort","MLR8: Discussion Supports","Take Turns"],
 "Algebra 1|7|17": ["Graph It","MLR6: Three Reads"],
 "Algebra 1|8|1": ["Aspects of Mathematical Modeling","MLR7: Compare and Connect"],
 "Algebra 1|8|2": ["MLR8: Discussion Supports","Poll the Class","MLR5: Co-Craft Questions"],
 "Algebra 1|8|3": ["5 Practices"],
 "Algebra 1|8|4": ["Math Talk","MLR8: Discussion Supports"],
 "Algebra 1|8|5": ["Math Talk","MLR8: Discussion Supports","Graph It","MLR1: Stronger and Clearer Each Time"],
 "Algebra 1|8|6": ["MLR8: Discussion Supports"],
 "Algebra 1|8|7": ["MLR8: Discussion Supports"],
 "Algebra 1|8|8": ["Math Talk","MLR8: Discussion Supports"],
 "Algebra 1|8|9": ["MLR8: Discussion Supports","Graph It"],
 "Algebra 1|8|10": ["Which Three Go Together?","Graph It","MLR6: Three Reads"],
 "Algebra 1|8|11": ["MLR8: Discussion Supports"],
 "Algebra 1|8|12": ["MLR2: Collect and Display","MLR8: Discussion Supports"],
 "Algebra 1|8|13": ["Math Talk","MLR8: Discussion Supports","MLR2: Collect and Display"],
 "Algebra 1|8|14": ["5 Practices","MLR8: Discussion Supports","Take Turns"],
 "Algebra 1|8|15": ["MLR3: Critique, Correct, Clarify","Graph It"],
 "Algebra 1|8|16": ["MLR8: Discussion Supports"],
 "Algebra 1|8|17": ["MLR8: Discussion Supports"],
 "Algebra 1|8|18": ["MLR8: Discussion Supports","5 Practices"],
 "Algebra 1|8|19": ["MLR1: Stronger and Clearer Each Time"],
 "Algebra 1|8|20": ["Graph It","MLR8: Discussion Supports"],
 "Algebra 1|8|21": ["MLR8: Discussion Supports","5 Practices"],
 "Algebra 1|8|22": ["Graph It","Notice and Wonder","MLR4: Information Gap Cards"],
 "Algebra 1|8|23": ["MLR8: Discussion Supports","MLR6: Three Reads"],
 "Algebra 1|8|24": ["MLR5: Co-Craft Questions","MLR8: Discussion Supports"],
 "Algebra 2|1|1": ["Which Three Go Together?","MLR1: Stronger and Clearer Each Time"],
 "Algebra 2|1|2": ["Notice and Wonder","MLR5: Co-Craft Questions"],
 "Algebra 2|1|3": ["MLR2: Collect and Display"],
 "Algebra 2|1|4": ["Extend It","MLR2: Collect and Display","Fit It"],
 "Algebra 2|1|5": ["Notice and Wonder","MLR7: Compare and Connect"],
 "Algebra 2|1|6": ["Extend It","MLR8: Discussion Supports","Take Turns","Fit It","Notice and Wonder"],
 "Algebra 2|1|7": ["MLR4: Information Gap Cards"],
 "Algebra 2|1|8": ["Aspects of Mathematical Modeling","Extend It","MLR6: Three Reads"],
 "Algebra 2|1|9": ["Math Talk","MLR8: Discussion Supports","Aspects of Mathematical Modeling"],
 "Algebra 2|1|10": ["Extend It","MLR5: Co-Craft Questions","5 Practices","Fit It"],
 "Algebra 2|1|11": ["Math Talk","MLR8: Discussion Supports"],
 "Algebra 2|2|1": ["Which Three Go Together?","Graph It","MLR2: Collect and Display"],
 "Algebra 2|2|2": ["Notice and Wonder","Graph It","MLR6: Three Reads"],
 "Algebra 2|2|3": ["Which Three Go Together?","Card Sort","Graph It","MLR7: Compare and Connect"],
 "Algebra 2|2|4": ["Notice and Wonder","MLR8: Discussion Supports"],
 "Algebra 2|2|5": ["Notice and Wonder","MLR2: Collect and Display","Card Sort","Take Turns"],
 "Algebra 2|2|6": ["Which Three Go Together?","MLR7: Compare and Connect","MLR2: Collect and Display"],
 "Algebra 2|2|7": ["Graph It","MLR5: Co-Craft Questions"],
 "Algebra 2|2|8": ["Notice and Wonder","Graph It","MLR2: Collect and Display"],
 "Algebra 2|2|9": ["MLR7: Compare and Connect","MLR2: Collect and Display"],
 "Algebra 2|2|10": ["Notice and Wonder","Graph It","MLR1: Stronger and Clearer Each Time","MLR2: Collect and Display"],
 "Algebra 2|2|11": ["Math Talk","MLR8: Discussion Supports","Graph It","MLR5: Co-Craft Questions"],
 "Algebra 2|2|12": ["Notice and Wonder","MLR8: Discussion Supports"],
 "Algebra 2|2|13": ["Notice and Wonder","MLR3: Critique, Correct, Clarify","MLR2: Collect and Display"],
 "Algebra 2|2|14": ["MLR4: Information Gap Cards"],
 "Algebra 2|2|15": ["Notice and Wonder","5 Practices","MLR2: Collect and Display"],
 "Algebra 2|3|1": ["Graph It","MLR8: Discussion Supports"],
 "Algebra 2|3|2": ["MLR2: Collect and Display","Card Sort","MLR8: Discussion Supports","Notice and Wonder","Take Turns"],
 "Algebra 2|3|3": ["MLR2: Collect and Display","MLR1: Stronger and Clearer Each Time"],
 "Algebra 2|3|4": ["MLR5: Co-Craft Questions","MLR8: Discussion Supports"],
 "Algebra 2|3|5": ["Notice and Wonder","5 Practices","MLR5: Co-Craft Questions"],
 "Algebra 2|3|6": ["MLR5: Co-Craft Questions","Graph It","MLR8: Discussion Supports","MLR1: Stronger and Clearer Each Time"],
 "Algebra 2|3|7": ["Notice and Wonder","MLR1: Stronger and Clearer Each Time","MLR8: Discussion Supports","Poll the Class"],
 "Algebra 2|3|8": ["Math Talk","MLR8: Discussion Supports"],
 "Algebra 2|3|9": ["MLR7: Compare and Connect","MLR8: Discussion Supports"],
 "Algebra 2|3|10": ["Notice and Wonder","MLR6: Three Reads"],
 "Algebra 2|3|11": ["MLR7: Compare and Connect","MLR8: Discussion Supports","Graph It","Poll the Class"],
 "Algebra 2|4|1": ["Which Three Go Together?","MLR8: Discussion Supports"],
 "Algebra 2|4|2": ["MLR8: Discussion Supports"],
 "Algebra 2|4|3": ["Graph It","MLR8: Discussion Supports"],
 "Algebra 2|4|4": ["Math Talk","MLR8: Discussion Supports","MLR1: Stronger and Clearer Each Time"],
 "Algebra 2|4|5": ["Math Talk","MLR8: Discussion Supports"],
 "Algebra 2|4|6": ["Math Talk","MLR8: Discussion Supports","MLR1: Stronger and Clearer Each Time"],
 "Algebra 2|4|7": ["Notice and Wonder","MLR1: Stronger and Clearer Each Time","5 Practices"],
 "Algebra 2|4|8": ["MLR2: Collect and Display","Take Turns"],
 "Algebra 2|4|9": ["Math Talk","MLR8: Discussion Supports"],
 "Algebra 2|4|10": ["MLR2: Collect and Display"],
 "Algebra 2|4|11": ["Math Talk","MLR8: Discussion Supports"],
 "Algebra 2|4|12": ["MLR5: Co-Craft Questions","MLR8: Discussion Supports"],
 "Algebra 2|4|13": ["MLR8: Discussion Supports","Take Turns"],
 "Algebra 2|4|14": ["Which Three Go Together?","5 Practices","MLR8: Discussion Supports"],
 "Algebra 2|4|15": ["MLR4: Information Gap Cards"],
 "Algebra 2|4|16": ["MLR8: Discussion Supports"],
 "Algebra 2|4|17": ["MLR2: Collect and Display","MLR8: Discussion Supports"],
 "Algebra 2|4|18": ["Math Talk","MLR8: Discussion Supports","MLR7: Compare and Connect"],
 "Algebra 2|4|19": ["Notice and Wonder","5 Practices","MLR8: Discussion Supports","MLR3: Critique, Correct, Clarify"],
 "Algebra 2|4|20": ["Poll the Class","Aspects of Mathematical Modeling"],
 "Algebra 2|5|1": ["5 Practices","Notice and Wonder","MLR1: Stronger and Clearer Each Time"],
 "Algebra 2|5|2": ["MLR6: Three Reads","MLR7: Compare and Connect"],
 "Algebra 2|5|3": ["Graph It","MLR5: Co-Craft Questions"],
 "Algebra 2|5|4": ["MLR6: Three Reads","Poll the Class"],
 "Algebra 2|5|5": ["5 Practices","Extend It","MLR1: Stronger and Clearer Each Time"],
 "Algebra 2|5|6": ["MLR4: Information Gap Cards","MLR1: Stronger and Clearer Each Time"],
 "Algebra 2|5|7": ["MLR6: Three Reads","MLR8: Discussion Supports"],
 "Algebra 2|5|8": ["MLR7: Compare and Connect","MLR8: Discussion Supports"],
 "Algebra 2|5|9": ["Math Talk","MLR8: Discussion Supports","MLR2: Collect and Display"],
 "Algebra 2|5|10": ["Take Turns","MLR5: Co-Craft Questions","MLR8: Discussion Supports"],
 "Algebra 2|5|11": ["Math Talk","MLR8: Discussion Supports"],
 "Algebra 2|5|12": ["Notice and Wonder","MLR2: Collect and Display"],
 "Algebra 2|5|13": ["Graph It","Notice and Wonder","MLR8: Discussion Supports","MLR1: Stronger and Clearer Each Time"],
 "Algebra 2|5|14": ["MLR2: Collect and Display","Notice and Wonder","5 Practices","MLR8: Discussion Supports"],
 "Algebra 2|5|15": ["Aspects of Mathematical Modeling","MLR1: Stronger and Clearer Each Time","Graph It","MLR6: Three Reads"],
 "Algebra 2|5|16": ["MLR5: Co-Craft Questions","MLR7: Compare and Connect"],
 "Algebra 2|5|17": ["Which Three Go Together?","Graph It","MLR3: Critique, Correct, Clarify","MLR8: Discussion Supports"],
 "Algebra 2|5|18": ["MLR6: Three Reads","MLR8: Discussion Supports","Notice and Wonder"],
 "Algebra 2|6|1": ["Which Three Go Together?","MLR8: Discussion Supports","MLR2: Collect and Display","Take Turns"],
 "Algebra 2|6|2": ["Graph It","MLR7: Compare and Connect","MLR6: Three Reads"],
 "Algebra 2|6|3": ["MLR1: Stronger and Clearer Each Time","Aspects of Mathematical Modeling","Graph It","MLR8: Discussion Supports"],
 "Algebra 2|6|4": ["Notice and Wonder"],
 "Algebra 2|6|5": ["Card Sort","MLR2: Collect and Display","MLR8: Discussion Supports"],
 "Algebra 2|6|6": ["5 Practices","Graph It","MLR8: Discussion Supports","Take Turns"],
 "Algebra 2|6|7": ["MLR4: Information Gap Cards"],
 "Algebra 2|6|8": ["Notice and Wonder","Aspects of Mathematical Modeling","MLR8: Discussion Supports","Fit It","MLR5: Co-Craft Questions"],
 "Algebra 2|6|9": ["MLR3: Critique, Correct, Clarify","MLR8: Discussion Supports"],
 "Algebra 2|6|10": ["MLR5: Co-Craft Questions","Aspects of Mathematical Modeling","Fit It","5 Practices"],
 "Algebra 2|6|11": ["Which Three Go Together?","MLR1: Stronger and Clearer Each Time"],
 "Algebra 2|6|12": ["Card Sort"],
 "Algebra 2|6|13": ["MLR5: Co-Craft Questions"],
 "Algebra 2|6|14": ["Math Talk","MLR8: Discussion Supports"],
 "Algebra 2|6|15": ["Notice and Wonder","Aspects of Mathematical Modeling","MLR8: Discussion Supports"],
 "Algebra 2|7|1": ["Which Three Go Together?","MLR2: Collect and Display","MLR8: Discussion Supports"],
 "Algebra 2|7|2": ["MLR5: Co-Craft Questions","MLR8: Discussion Supports"],
 "Algebra 2|7|3": ["MLR7: Compare and Connect","MLR8: Discussion Supports","MLR1: Stronger and Clearer Each Time"],
 "Algebra 2|7|4": ["Notice and Wonder","MLR8: Discussion Supports","MLR2: Collect and Display"],
 "Algebra 2|7|5": ["MLR1: Stronger and Clearer Each Time","MLR7: Compare and Connect"],
 "Algebra 2|7|6": ["Math Talk","MLR8: Discussion Supports","Card Sort","Take Turns"],
 "Algebra 2|7|7": ["MLR6: Three Reads"],
 "Algebra 2|7|8": ["Notice and Wonder","Card Sort","MLR8: Discussion Supports"],
 "Algebra 2|7|9": ["Extend It","MLR8: Discussion Supports","Graph It","MLR2: Collect and Display"],
 "Algebra 2|7|10": ["MLR6: Three Reads","MLR7: Compare and Connect"],
 "Algebra 2|7|11": ["MLR7: Compare and Connect"],
 "Algebra 2|7|12": ["Notice and Wonder","MLR2: Collect and Display"],
 "Algebra 2|7|13": ["Notice and Wonder","Card Sort","MLR8: Discussion Supports","Take Turns"],
 "Algebra 2|7|14": ["Aspects of Mathematical Modeling","Graph It","MLR8: Discussion Supports"],
 "Algebra 2|7|15": ["MLR8: Discussion Supports"],
 "Algebra 2|7|16": ["MLR5: Co-Craft Questions","Card Sort","MLR8: Discussion Supports","Take Turns","Graph It","MLR1: Stronger and Clearer Each Time"],
 "Algebra 2|7|17": ["Which Three Go Together?","MLR3: Critique, Correct, Clarify","MLR5: Co-Craft Questions"],
 "Algebra 2|7|18": ["MLR4: Information Gap Cards"],
 "Algebra 2|7|19": ["MLR6: Three Reads","Graph It","MLR8: Discussion Supports"],
 "Algebra 2|7|20": ["Aspects of Mathematical Modeling","MLR1: Stronger and Clearer Each Time"],
 "Algebra 2|8|1": ["Notice and Wonder","MLR2: Collect and Display","Take Turns"],
 "Algebra 2|8|2": ["MLR8: Discussion Supports","Take Turns","MLR6: Three Reads"],
 "Algebra 2|8|3": ["MLR1: Stronger and Clearer Each Time","MLR8: Discussion Supports"],
 "Algebra 2|8|4": ["Which Three Go Together?","MLR2: Collect and Display","Take Turns"],
 "Algebra 2|8|5": ["MLR5: Co-Craft Questions"],
 "Algebra 2|8|6": ["5 Practices","Analyze It"],
 "Algebra 2|8|7": ["MLR5: Co-Craft Questions"],
 "Algebra 2|8|8": ["Poll the Class","MLR6: Three Reads"],
 "Algebra 2|8|9": ["Poll the Class"],
 "Algebra 2|8|10": ["Notice and Wonder","MLR6: Three Reads"],
 "Algebra 2|8|11": ["MLR8: Discussion Supports","Poll the Class"],
 "Algebra 2|8|12": ["MLR8: Discussion Supports","MLR2: Collect and Display"],
 "Algebra 2|8|13": ["Notice and Wonder","Aspects of Mathematical Modeling","MLR6: Three Reads"],
 "Algebra 2|8|14": ["Aspects of Mathematical Modeling","MLR4: Information Gap Cards","MLR8: Discussion Supports"],
 "Algebra 2|8|15": ["Poll the Class","MLR8: Discussion Supports"],
 "Geometry|1|1": ["Construct It","MLR1: Stronger and Clearer Each Time"],
 "Geometry|1|2": ["Math Talk","MLR8: Discussion Supports","Construct It"],
 "Geometry|1|3": ["5 Practices","Construct It","MLR8: Discussion Supports"],
 "Geometry|1|4": ["Notice and Wonder","Construct It","MLR1: Stronger and Clearer Each Time"],
 "Geometry|1|5": ["Construct It","MLR3: Critique, Correct, Clarify","Take Turns"],
 "Geometry|1|6": ["Construct It","MLR1: Stronger and Clearer Each Time"],
 "Geometry|1|7": ["Which Three Go Together?","Construct It","MLR8: Discussion Supports"],
 "Geometry|1|8": ["Draw It","Construct It","MLR8: Discussion Supports"],
 "Geometry|1|9": ["Aspects of Mathematical Modeling","Draw It","MLR6: Three Reads","MLR8: Discussion Supports"],
 "Geometry|1|10": ["MLR8: Discussion Supports","Draw It"],
 "Geometry|1|11": ["MLR4: Information Gap Cards","Draw It","MLR8: Discussion Supports"],
 "Geometry|1|12": ["Notice and Wonder","Draw It","MLR8: Discussion Supports"],
 "Geometry|1|13": ["Draw It","MLR8: Discussion Supports"],
 "Geometry|1|14": ["MLR4: Information Gap Cards","Draw It"],
 "Geometry|1|15": ["MLR1: Stronger and Clearer Each Time"],
 "Geometry|1|16": ["Which Three Go Together?","MLR7: Compare and Connect","MLR1: Stronger and Clearer Each Time"],
 "Geometry|1|17": ["Math Talk","MLR8: Discussion Supports","Card Sort","MLR7: Compare and Connect","Draw It"],
 "Geometry|1|18": ["Draw It","MLR8: Discussion Supports","5 Practices"],
 "Geometry|1|19": ["Math Talk","MLR8: Discussion Supports","Notice and Wonder","Take Turns"],
 "Geometry|1|20": ["Draw It","MLR1: Stronger and Clearer Each Time","Take Turns"],
 "Geometry|1|21": ["Draw It","MLR7: Compare and Connect"],
 "Geometry|1|22": ["Notice and Wonder","MLR1: Stronger and Clearer Each Time"],
 "Geometry|2|1": ["Notice and Wonder","MLR1: Stronger and Clearer Each Time","Draw It","MLR7: Compare and Connect","MLR8: Discussion Supports"],
 "Geometry|2|2": ["Math Talk","MLR8: Discussion Supports","Draw It","MLR3: Critique, Correct, Clarify","MLR5: Co-Craft Questions"],
 "Geometry|2|3": ["MLR2: Collect and Display"],
 "Geometry|2|4": ["Draw It","5 Practices","MLR4: Information Gap Cards","MLR8: Discussion Supports"],
 "Geometry|2|5": ["MLR1: Stronger and Clearer Each Time","Take Turns"],
 "Geometry|2|6": ["Draw It","MLR7: Compare and Connect"],
 "Geometry|2|7": ["Notice and Wonder","Draw It","MLR2: Collect and Display","MLR8: Discussion Supports"],
 "Geometry|2|8": ["Which Three Go Together?","Draw It","MLR1: Stronger and Clearer Each Time"],
 "Geometry|2|9": ["Draw It","MLR8: Discussion Supports"],
 "Geometry|2|10": ["Card Sort","MLR2: Collect and Display","Take Turns"],
 "Geometry|2|11": ["Notice and Wonder","5 Practices","Draw It","MLR2: Collect and Display"],
 "Geometry|2|12": ["Draw It","MLR7: Compare and Connect"],
 "Geometry|2|13": ["Notice and Wonder","Draw It","MLR1: Stronger and Clearer Each Time","MLR2: Collect and Display","Take Turns"],
 "Geometry|2|14": ["Take Turns","MLR1: Stronger and Clearer Each Time"],
 "Geometry|2|15": ["Draw It","MLR8: Discussion Supports","5 Practices"],
 "Geometry|3|1": ["MLR8: Discussion Supports","5 Practices","Notice and Wonder"],
 "Geometry|3|2": ["Aspects of Mathematical Modeling","Extend It","MLR7: Compare and Connect"],
 "Geometry|3|3": ["MLR8: Discussion Supports","MLR1: Stronger and Clearer Each Time"],
 "Geometry|3|4": ["MLR1: Stronger and Clearer Each Time"],
 "Geometry|3|5": ["Notice and Wonder","MLR2: Collect and Display","5 Practices"],
 "Geometry|3|6": ["Card Sort","MLR2: Collect and Display","MLR1: Stronger and Clearer Each Time"],
 "Geometry|3|7": ["Draw It","MLR8: Discussion Supports","5 Practices","MLR2: Collect and Display"],
 "Geometry|3|8": ["MLR7: Compare and Connect","Draw It"],
 "Geometry|3|9": ["Math Talk","MLR8: Discussion Supports","Draw It","MLR5: Co-Craft Questions"],
 "Geometry|3|10": ["MLR8: Discussion Supports","Draw It","MLR1: Stronger and Clearer Each Time"],
 "Geometry|3|11": ["Notice and Wonder","Draw It","MLR1: Stronger and Clearer Each Time","5 Practices"],
 "Geometry|3|12": ["Card Sort","MLR8: Discussion Supports","MLR6: Three Reads"],
 "Geometry|3|13": ["MLR5: Co-Craft Questions","5 Practices"],
 "Geometry|3|14": ["Notice and Wonder","MLR1: Stronger and Clearer Each Time"],
 "Geometry|3|15": [],
 "Geometry|3|16": ["Which Three Go Together?","MLR4: Information Gap Cards","MLR5: Co-Craft Questions"],
 "Geometry|3|17": ["MLR6: Three Reads","Aspects of Mathematical Modeling","Poll the Class"],
 "Geometry|4|1": ["MLR3: Critique, Correct, Clarify","Aspects of Mathematical Modeling","Draw It","MLR7: Compare and Connect"],
 "Geometry|4|2": ["Math Talk","MLR8: Discussion Supports","Draw It","MLR2: Collect and Display"],
 "Geometry|4|3": ["Notice and Wonder","Draw It","MLR7: Compare and Connect"],
 "Geometry|4|4": ["MLR8: Discussion Supports","Notice and Wonder"],
 "Geometry|4|5": ["MLR7: Compare and Connect","Notice and Wonder"],
 "Geometry|4|6": ["MLR8: Discussion Supports"],
 "Geometry|4|7": ["MLR4: Information Gap Cards","MLR6: Three Reads"],
 "Geometry|4|8": ["Which Three Go Together?","MLR2: Collect and Display","Take Turns","MLR8: Discussion Supports"],
 "Geometry|4|9": ["MLR1: Stronger and Clearer Each Time"],
 "Geometry|4|10": ["MLR8: Discussion Supports","MLR5: Co-Craft Questions"],
 "Geometry|4|11": ["Card Sort","MLR1: Stronger and Clearer Each Time","Aspects of Mathematical Modeling"],
 "Geometry|4|12": ["5 Practices","MLR8: Discussion Supports"],
 "Geometry|5|1": ["Which Three Go Together?","Notice and Wonder","MLR8: Discussion Supports"],
 "Geometry|5|2": ["MLR8: Discussion Supports"],
 "Geometry|5|3": ["Notice and Wonder","Extend It","MLR8: Discussion Supports"],
 "Geometry|5|4": ["Extend It","MLR3: Critique, Correct, Clarify"],
 "Geometry|5|5": ["5 Practices","MLR1: Stronger and Clearer Each Time","MLR8: Discussion Supports"],
 "Geometry|5|6": ["Math Talk","MLR8: Discussion Supports","MLR2: Collect and Display"],
 "Geometry|5|7": ["MLR8: Discussion Supports"],
 "Geometry|5|8": ["MLR4: Information Gap Cards","Aspects of Mathematical Modeling"],
 "Geometry|5|9": ["5 Practices","MLR7: Compare and Connect"],
 "Geometry|5|10": ["MLR5: Co-Craft Questions"],
 "Geometry|5|11": ["MLR5: Co-Craft Questions"],
 "Geometry|5|12": ["Card Sort","MLR2: Collect and Display"],
 "Geometry|5|13": ["MLR8: Discussion Supports"],
 "Geometry|5|14": ["MLR7: Compare and Connect","Aspects of Mathematical Modeling","MLR6: Three Reads"],
 "Geometry|5|15": ["Math Talk","MLR8: Discussion Supports","Draw It"],
 "Geometry|5|16": ["Extend It","MLR6: Three Reads"],
 "Geometry|5|17": ["MLR6: Three Reads"],
 "Geometry|5|18": ["Aspects of Mathematical Modeling","Graph It","MLR6: Three Reads"],
 "Geometry|6|1": ["Draw It","MLR5: Co-Craft Questions"],
 "Geometry|6|2": ["Math Talk","MLR8: Discussion Supports","Draw It","MLR2: Collect and Display"],
 "Geometry|6|3": ["MLR8: Discussion Supports","MLR1: Stronger and Clearer Each Time"],
 "Geometry|6|4": ["MLR1: Stronger and Clearer Each Time"],
 "Geometry|6|5": ["Math Talk","MLR8: Discussion Supports","MLR3: Critique, Correct, Clarify"],
 "Geometry|6|6": ["Graph It","MLR1: Stronger and Clearer Each Time"],
 "Geometry|6|7": ["Notice and Wonder","MLR2: Collect and Display","MLR8: Discussion Supports"],
 "Geometry|6|8": ["Card Sort","MLR2: Collect and Display","Take Turns"],
 "Geometry|6|9": ["MLR8: Discussion Supports","MLR7: Compare and Connect"],
 "Geometry|6|10": ["5 Practices","Draw It","MLR8: Discussion Supports"],
 "Geometry|6|11": ["5 Practices","Extend It","MLR8: Discussion Supports"],
 "Geometry|6|12": ["MLR4: Information Gap Cards","MLR1: Stronger and Clearer Each Time"],
 "Geometry|6|13": ["MLR5: Co-Craft Questions","Graph It","MLR8: Discussion Supports","MLR7: Compare and Connect"],
 "Geometry|6|14": ["Which Three Go Together?","Draw It","MLR8: Discussion Supports","MLR2: Collect and Display"],
 "Geometry|6|15": ["MLR8: Discussion Supports","MLR1: Stronger and Clearer Each Time"],
 "Geometry|6|16": ["Draw It","Notice and Wonder","MLR1: Stronger and Clearer Each Time"],
 "Geometry|6|17": ["Draw It","MLR8: Discussion Supports"],
 "Geometry|6|18": ["MLR5: Co-Craft Questions","Aspects of Mathematical Modeling"],
 "Geometry|7|1": ["Notice and Wonder","MLR8: Discussion Supports"],
 "Geometry|7|2": ["Notice and Wonder","MLR2: Collect and Display","MLR1: Stronger and Clearer Each Time"],
 "Geometry|7|3": ["MLR8: Discussion Supports"],
 "Geometry|7|4": ["MLR8: Discussion Supports","Notice and Wonder","Draw It"],
 "Geometry|7|5": ["MLR8: Discussion Supports"],
 "Geometry|7|6": ["Notice and Wonder","MLR8: Discussion Supports"],
 "Geometry|7|7": ["MLR3: Critique, Correct, Clarify","MLR1: Stronger and Clearer Each Time"],
 "Geometry|7|8": ["Math Talk","MLR8: Discussion Supports","5 Practices"],
 "Geometry|7|9": ["MLR4: Information Gap Cards"],
 "Geometry|7|10": ["Card Sort","MLR2: Collect and Display","MLR6: Three Reads"],
 "Geometry|7|11": ["MLR8: Discussion Supports"],
 "Geometry|7|12": ["Which Three Go Together?","MLR8: Discussion Supports","Take Turns"],
 "Geometry|7|13": ["MLR1: Stronger and Clearer Each Time","MLR6: Three Reads"],
 "Geometry|7|14": ["5 Practices","Aspects of Mathematical Modeling","MLR8: Discussion Supports","MLR6: Three Reads"],
 "Geometry|8|1": ["Which Three Go Together?","MLR2: Collect and Display","MLR1: Stronger and Clearer Each Time"],
 "Geometry|8|2": ["MLR8: Discussion Supports","Take Turns"],
 "Geometry|8|3": ["MLR5: Co-Craft Questions","MLR7: Compare and Connect","MLR8: Discussion Supports"],
 "Geometry|8|4": ["Notice and Wonder","MLR8: Discussion Supports"],
 "Geometry|8|5": ["Notice and Wonder","MLR8: Discussion Supports","MLR4: Information Gap Cards"],
 "Geometry|8|6": ["MLR6: Three Reads","5 Practices","MLR8: Discussion Supports"],
 "Geometry|8|7": ["MLR3: Critique, Correct, Clarify","Poll the Class"],
 "Geometry|8|8": ["MLR1: Stronger and Clearer Each Time"],
 "Geometry|8|9": ["Math Talk","MLR8: Discussion Supports","Extend It"],
 "Geometry|8|10": ["Which Three Go Together?","Extend It","MLR5: Co-Craft Questions","MLR8: Discussion Supports"],
 "Geometry|8|11": ["MLR8: Discussion Supports","Poll the Class"]
};

function currentRoutineContext(){
 const lessonKey=illustratedLessonKey();
 const [course,unit,lesson]=lessonKey.split('|');
 const accessIMLesson=source==='public'?selectedLesson:
  PUBLIC_CATALOG[course]?.find(item=>String(item.number)===unit)
   ?.lessons.find(item=>String(item.number)===lesson);
 const teacherPage=accessIMLesson?.url?new URL(accessIMLesson.url):null;
 teacherPage?.searchParams.set('a','teacher');
 return {
  lessonKey,
  routines:ACCESSIM_LESSON_ROUTINES[lessonKey],
  teacherPage
 };
}

function routineStatus(routines){
 if(routines===undefined)return 'AccessIM routines have not been verified for this lesson.';
 if(!routines.length)return 'AccessIM lists no instructional routines for this lesson.';
 return routines.join(', ');
}

function appendRoutineList(container,routines){
 const doc=container.ownerDocument;
 if(!routines?.length){
  const message=doc.createElement('p');
  message.textContent=routineStatus(routines);
  container.append(message);
  return;
 }
 const list=doc.createElement('ul');
 for(const routine of routines){
  const item=doc.createElement('li');
  item.textContent=routine;
  list.append(item);
 }
 container.append(list);
}

function routineSourceLink(url,label){
 const link=document.createElement('a');
 link.href=url;
 link.target='_blank';
 link.rel='noopener noreferrer';
 link.textContent=label;
 return link;
}

function openInstructionalRoutines(trigger){
 let panel=$('instructional-routines-popout');
 if(!panel){
  panel=document.createElement('section');
  panel.id='instructional-routines-popout';
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-labelledby','instructional-routines-title');
  panel.innerHTML='<header><strong id="instructional-routines-title">Instructional Routines</strong><button type="button" data-close aria-label="Close instructional routines">×</button></header><div class="routine-popout-body"></div>';
  panel.hidden=true;
  document.body.append(panel);
  panel.querySelector('[data-close]').onclick=()=>{
   panel.hidden=true;
   panel.trigger?.setAttribute('aria-expanded','false');
   panel.trigger?.focus();
  };
  panel.addEventListener('keydown',event=>{
   if(event.key!=='Escape')return;
   event.preventDefault();
   panel.querySelector('[data-close]').click();
  });
 }
 if(!panel.hidden){panel.querySelector('[data-close]').click();return;}
 const {routines,teacherPage}=currentRoutineContext();
 const body=panel.querySelector('.routine-popout-body');
 const section=document.createElement('section');
 const title=document.createElement('h3');
 title.textContent=selectedLesson.title;
 section.append(title);
 const mlrRoutines=(routines||[]).filter(routine=>/^MLR[1-8]\b/i.test(routine));
 if(!mlrRoutines.length){const message=document.createElement('p');message.textContent='No Mathematical Language Routine is listed for this lesson.';section.append(message);}
 for(const routine of mlrRoutines){
  const card=document.createElement('section');
  const heading=document.createElement('h3');
  heading.textContent=routine;
  card.append(heading);
  const code=routine.match(/^MLR\d+/)?.[0].toLowerCase();
  const details=INSTRUCTIONAL_ROUTINES[code]||Object.values(INSTRUCTIONAL_ROUTINES).find(item=>item.name===routine);
  if(details){
   for(const text of [details.steps,details.synthesis]){
    const paragraph=document.createElement('p');
    paragraph.textContent=text;
    card.append(paragraph);
   }
  }
  section.append(card);
 }
 if(teacherPage)section.append(routineSourceLink(teacherPage,'Open the AccessIM teacher lesson'));
 body.replaceChildren(section);
 panel.dataset.lessonContext=source+'|'+key();
 panel.trigger=trigger;
 trigger.setAttribute('aria-expanded','true');
 panel.hidden=false;
 placePopout(panel);
 body.scrollTop=0;
 panel.querySelector('[data-close]').focus({preventScroll:true});
}

function updateInstructionalRoutine(){
 const prompt=$('rows').children[1]?.querySelector('.prompt');
 if(!prompt)return;
 const {routines,teacherPage}=currentRoutineContext();
 const panel=document.createElement('details');
 panel.className='instructional-routine';
 const heading=document.createElement('summary');
 heading.className='routine-summary';
 heading.textContent='Instructional Routines';
 const body=document.createElement('div');
 body.className='routine-content';
 appendRoutineList(body,routines);
 if(teacherPage)body.append(routineSourceLink(teacherPage,'Open the AccessIM teacher lesson'));
 panel.append(heading,body);
 prompt.replaceChildren(panel);
}

// Terms come from AccessIM lesson glossaries; review terms are matched to the current goal/task text.
const LESSON_VOCABULARY = NEXUS_LESSON_CATALOG.LESSON_VOCABULARY;
const VOCAB_DEFINITIONS = {
 'absolute value':'The distance of a number from zero on the number line.',
 'addition rule':'A probability rule for finding the chance that at least one of two events occurs.',
 'amplitude':'Half the distance from the maximum to the minimum value of a periodic graph.',
 'arithmetic sequence':'A sequence in which consecutive terms differ by the same constant amount.',
 'association':'A relationship between two variables in which changes in one are connected with changes in the other.',
 'categorical data':'Data recorded as names or categories rather than numerical measurements.',
 'categorical variable':'A variable whose possible values are categories or labels.',
 'causal relationship':'A relationship in which changing one quantity produces a change in another.',
 'central angle':'An angle whose vertex is at the center of a circle.',
 'chance experiment':'A process with uncertain results that can be repeated under similar conditions.',
 'chord':'A line segment with both endpoints on a circle.',
 'conditional probability':'The probability of an event when information about another event is already known.',
 'congruent':'Having the same size and shape; corresponding lengths and angles are equal.',
 'constraint':'A condition or limitation that a solution must satisfy.',
 'correlation coefficient':'A number that describes the direction and strength of a linear association.',
 'cross-section':'The shape formed when a solid is sliced by a plane.',
 'cube root':'A number that produces a given number when cubed.',
 'density':'Mass per unit of volume.',
 'dependent events':'Events for which the outcome of one changes the probability of the other.',
 'dependent variable':'The output or quantity whose value depends on another variable.',
 'dilation':'A transformation that enlarges or reduces a figure by a scale factor.',
 'domain':'The set of allowed input values for a function.',
 'elimination':'A method for solving a system by combining equations to cancel a variable.',
 'equivalent equations':'Equations with the same solution set.',
 'event':'A set of outcomes in a probability experiment.',
 'exponential function':'A function in which the variable appears in an exponent.',
 'five-number summary':'The minimum, first quartile, median, third quartile, and maximum of a data set.',
 'function':'A rule that assigns exactly one output to each input.',
 'function notation':'A way to name a function and show its output, such as f(x).',
 'geometric sequence':'A sequence in which consecutive terms have the same ratio.',
 'growth factor':'The multiplicative factor used to increase a quantity over one time interval.',
 'half-life':'The time required for a quantity to decrease to half its original amount.',
 'image':'The figure produced by applying a transformation to an original figure.',
 'independent events':'Events for which the outcome of one does not change the probability of the other.',
 'independent variable':'The input or quantity that is chosen or changed to study its effect.',
 'inverse (function)':'A function that reverses the input-output relationship of another function.',
 'linear function':'A function whose graph is a line and whose rate of change is constant.',
 'logarithm':'The exponent to which a base must be raised to produce a given number.',
 'margin of error':'An amount that describes how far a sample estimate may be from the population value.',
 'model':'A mathematical representation used to describe, predict, or explain a situation.',
 'outcome':'One possible result of a chance experiment.',
 'outlier':'A data value that is unusually far from the other values.',
 'parabola':'The graph of a quadratic function; it has a curved U-shape or upside-down U-shape.',
 'period':'The length of one complete cycle of a periodic function.',
 'periodic function':'A function whose values repeat at regular intervals.',
 'polynomial':'An expression made from terms with nonnegative integer powers of a variable.',
 'probability':'A number from 0 to 1 that measures how likely an event is.',
 'quadratic equation':'An equation that can be written with a second-degree polynomial equal to zero.',
 'quadratic formula':'A formula used to solve ax²+bx+c=0: x=(-b±√(b²−4ac))/(2a).',
 'radian':'An angle measure equal to the ratio of arc length to radius; a full turn is 2π radians.',
 'range (of a function)':'The set of possible output values of a function.',
 'rational function':'A function written as a ratio of polynomial expressions.',
 'reciprocal':'The multiplicative inverse of a nonzero number; the reciprocal of a is 1/a.',
 'reflection':'A transformation that flips a figure across a line.',
 'relative frequency table':'A table showing proportions or percentages rather than just counts.',
 'residual':'The difference between an observed value and a predicted value.',
 'rigid transformation':'A transformation that preserves lengths and angle measures.',
 'rotation':'A transformation that turns a figure around a fixed center by a given angle.',
 'sample space':'The set of all possible outcomes of a chance experiment.',
 'sector':'A region of a circle bounded by two radii and an arc.',
 'sequence':'An ordered list of numbers or objects that follows a rule or pattern.',
 'similar':'Having the same shape, with corresponding angles equal and side lengths proportional.',
 'standard deviation':'A measure of how spread out data values are from their mean.',
 'statistic':'A numerical summary calculated from a sample.',
 'statistical question':'A question that expects variability in the answers and can be answered with data.',
 'substitution':'Replacing a variable or expression with an equal value.',
 'symmetry':'A balance or correspondence in which parts match after a transformation.',
 'system of equations':'Two or more equations considered together; a solution satisfies them all.',
 'tangent (line)':'A line that touches a circle at exactly one point.',
 'theorem':'A mathematical statement that has been proved.',
 'translation':'A transformation that slides every point the same distance in the same direction.',
 'trigonometric ratio':'A ratio of side lengths in a right triangle associated with an angle.',
 'unit circle':'A circle centered at the origin with radius 1.',
 'variable (statistics)':'A characteristic or quantity that can take different values.',
 'vertex (of a graph)':'The highest or lowest point of a parabola.',
 'zero (of a function)':'An input value that makes the function output equal to zero.'
};
function definitionForVocabulary(term){
 const key=String(term||'').trim().toLowerCase();if(VOCAB_DEFINITIONS[key])return VOCAB_DEFINITIONS[key];
 if(key==='vertical asymptote')return 'A vertical line x = a that a graph approaches as its outputs grow without bound in the positive or negative direction when x approaches a from at least one side.';
 if(/distribution/.test(key))return 'The way data values are spread across their possible values.';
 if(/relationship/.test(key))return 'A connection between quantities or variables that can be described with data, a graph, or an equation.';
 if(/angle/.test(key))return 'A figure formed by two rays or segments that share an endpoint.';
 if(/equation/.test(key))return 'A statement that two expressions are equal; solving finds the values that make it true.';
 if(/inequalit/.test(key))return 'A statement comparing quantities with symbols such as <, >, ≤, or ≥.';
 if(/number/.test(key))return 'A mathematical value used to represent quantity, position, or a relationship.';
 return 'A mathematical term used in this lesson. Use the examples and representations on the page to connect this term to the lesson idea.';
}
const vocabularyDialog=document.createElement('dialog');vocabularyDialog.id='vocabulary-dialog';vocabularyDialog.className='vocabulary-dialog';vocabularyDialog.setAttribute('aria-labelledby','vocabulary-dialog-title');vocabularyDialog.innerHTML='<div class="vocabulary-dialog-card"><header class="vocabulary-dialog-header"><h2 id="vocabulary-dialog-title"></h2><button type="button" class="vocabulary-dialog-close" aria-label="Close vocabulary definition">×</button></header><p class="vocabulary-dialog-definition" id="vocabulary-dialog-definition"></p><p class="vocabulary-dialog-hint">Tap another highlighted term to compare definitions.</p></div>';
document.body.appendChild(vocabularyDialog);
vocabularyDialog.querySelector('.vocabulary-dialog-close').addEventListener('click',()=>vocabularyDialog.close());
vocabularyDialog.addEventListener('click',event=>{if(event.target===vocabularyDialog)vocabularyDialog.close();});
function positionVocabularyDialog(){
 const base=$('materials-dialog')?.getBoundingClientRect();if(!base)return;
 const calc=$('calculator-dialog'),calcBox=calc?.open&&document.body.classList.contains('calculator-docked')?calc.getBoundingClientRect():null;
 const right=Math.min(base.right,calcBox?.left??base.right),pane={left:base.left,right,top:base.top,bottom:base.bottom,width:Math.max(0,right-base.left)};
 const width=Math.max(160,Math.min(620,pane.width-24));
 const left=Math.max(8,Math.round(pane.left+(pane.width-width)/2));
 const top=Math.max(8,Math.round(pane.top+12));
 vocabularyDialog.style.width=width+'px';vocabularyDialog.style.maxWidth=width+'px';vocabularyDialog.style.left=left+'px';vocabularyDialog.style.top=top+'px';vocabularyDialog.style.maxHeight=Math.max(160,Math.round(pane.bottom-top-12))+'px';
}
function showVocabularyDefinition(term){$('vocabulary-dialog-title').textContent=term;$('vocabulary-dialog-definition').textContent=definitionForVocabulary(term);positionVocabularyDialog();if(!vocabularyDialog.open)vocabularyDialog.show();}
window.addEventListener('resize',()=>{if(vocabularyDialog.open)positionVocabularyDialog();});
if(typeof ResizeObserver!=='undefined'){const vocabularyPaneObserver=new ResizeObserver(()=>{if(vocabularyDialog.open)positionVocabularyDialog();});vocabularyPaneObserver.observe($('materials-dialog'));vocabularyPaneObserver.observe($('calculator-dialog'));}
const overviewVocabulary=document.createElement('details');overviewVocabulary.className='overview-vocabulary';
$('rows').children[0]?.querySelector('.prompt')?.appendChild(overviewVocabulary);
function updateOverviewVocabulary(){
 const data=LESSON_VOCABULARY[source]?.[key()]||{terms:[],review:false};overviewVocabulary.textContent='';overviewVocabulary.open=false;
 const label=document.createElement('summary');label.className='vocabulary-label';label.textContent=data.review&&data.terms.length?'Vocabulary review':'Vocabulary';overviewVocabulary.appendChild(label);
 if(!data.terms.length){const empty=document.createElement('span');empty.className='vocabulary-empty';empty.textContent='No glossary terms listed for this lesson.';overviewVocabulary.appendChild(empty);return;}
 const list=document.createElement('div');list.className='vocabulary-terms';list.setAttribute('role','list');
 data.terms.forEach(term=>{const chip=document.createElement('button');chip.type='button';chip.className='vocabulary-term';chip.setAttribute('role','listitem');chip.setAttribute('aria-label','Define '+term);chip.textContent=term;chip.addEventListener('click',()=>showVocabularyDefinition(term));list.appendChild(chip);});overviewVocabulary.appendChild(list);
}
const objectiveVocabularyPanel=document.createElement('div');objectiveVocabularyPanel.id='objective-vocabulary-panel';objectiveVocabularyPanel.className='objective-vocabulary-panel';objectiveVocabularyPanel.hidden=true;objectiveVocabularyPanel.innerHTML='<header class="objective-vocabulary-header"><strong>Vocabulary</strong><button type="button" class="objective-vocabulary-close" aria-label="Close vocabulary list">×</button></header><div class="objective-vocabulary-terms"></div>';
const flowPane=document.querySelector('#lesson-flow-pane');if(flowPane)flowPane.appendChild(objectiveVocabularyPanel);
objectiveVocabularyPanel.querySelector('.objective-vocabulary-close').addEventListener('click',()=>{$('objective-vocabulary-panel').hidden=true;$('open-vocabulary').setAttribute('aria-expanded','false');syncToolPane3();});
$('open-vocabulary').addEventListener('click',()=>{const panel=$('objective-vocabulary-panel');if(!panel)return;const opening=panel.hidden;if(opening)closeFramingDialog();panel.hidden=!opening;$('open-vocabulary').setAttribute('aria-expanded',String(opening));if(opening)placePopout(panel);else syncToolPane3();});
function updateObjectiveVocabulary(){const panel=$('objective-vocabulary-panel'),termsBox=panel?.querySelector('.objective-vocabulary-terms');if(!panel||!termsBox)return;termsBox.textContent='';const data=LESSON_VOCABULARY[source]?.[key()]||{terms:[]};if(!data.terms.length){const empty=document.createElement('span');empty.textContent='No vocabulary listed for this lesson.';empty.style.cssText='font:13px Arial,sans-serif;color:#526b65';termsBox.appendChild(empty);return;}data.terms.forEach(term=>{const chip=document.createElement('button');chip.type='button';chip.className='objective-vocabulary-term';chip.textContent=term;chip.setAttribute('aria-label','Define '+term);chip.addEventListener('click',()=>showVocabularyDefinition(term));termsBox.appendChild(chip);});}
updateObjectiveVocabulary();

// Suggested instructional framing; enduring understandings express the unit's transferable ideas.
const UNIT_UNDERSTANDINGS = {"Algebra 1|1":"Data displays and measures of center and variability describe distributions; context helps us interpret what the data show.","Algebra 1|2":"Linear equations represent constraints, and a solution to a system satisfies all of its equations simultaneously.","Algebra 1|3":"Tables, graphs, and models reveal associations between two variables; an association alone does not establish causation.","Algebra 1|4":"Inequalities describe sets of possible values, and a system’s solution region satisfies all constraints at once.","Algebra 1|5":"A function assigns exactly one output to each input; its representations reveal relationships and features within a given domain.","Algebra 1|6":"Exponential relationships have a constant multiplicative change over equal input intervals, unlike constant additive change in linear relationships.","Algebra 1|7":"Equivalent quadratic forms represent the same function while revealing different features of its graph and the situation it models.","Algebra 1|8":"Equivalent equations and expressions can reveal quadratic solutions; solutions must be interpreted and checked in the original context.","Algebra 2|1":"Sequences are functions with ordered inputs; recursive and explicit rules describe patterns in different ways.","Algebra 2|2":"A polynomial’s factors, zeros, degree, and leading coefficient connect its algebraic structure to features of its graph.","Algebra 2|3":"Rational expressions and equations require attention to excluded inputs; algebraic transformations must preserve the original domain and be checked.","Algebra 2|4":"Extending number systems and exponent rules allows new problems to be solved while preserving consistent algebraic relationships.","Algebra 2|5":"Exponential and logarithmic functions describe inverse relationships that help represent, interpret, and solve growth and decay problems.","Algebra 2|6":"Changes to a function’s inputs and outputs transform its graph in predictable ways.","Algebra 2|7":"The unit circle connects angles and coordinates to periodic functions that model repeating behavior.","Algebra 2|8":"Random sampling and randomization help us evaluate variability and draw appropriately qualified conclusions about populations and treatments.","Geometry|1":"Constructions and rigid transformations reveal geometric relationships; rigid motions preserve distances and angle measures.","Geometry|2":"Congruence can be established through rigid motions, and logical arguments justify relationships between corresponding parts.","Geometry|3":"Similarity preserves angle measures and proportional lengths, connecting scale factors to geometric relationships.","Geometry|4":"Similar right triangles have equal ratios of corresponding sides, which makes trigonometric ratios useful for finding unknown measurements.","Geometry|5":"Volume and surface area quantify different features of solids; decomposition, dimensions, and scale determine how these measures change.","Geometry|6":"Coordinates and algebra can represent and justify geometric relationships involving distances, slopes, and equations.","Geometry|7":"A circle’s radius, chords, arcs, and angles are connected by relationships that can be represented and justified geometrically and algebraically.","Geometry|8":"Conditional probability uses a restricted sample space; comparing conditional and unconditional probabilities helps determine independence."};
function suggestedEssentialQuestion(goal,title){
 const t=String(title||'').toLowerCase();
 if(/substitution/.test(t))return 'How can replacing equal quantities help us solve a system and verify its solution?';
 if(/quadratic formula/.test(t))return 'How does the quadratic formula help us find and interpret solutions of a quadratic equation?';
 if(/end behavior/.test(t))return 'How does the leading term determine a polynomial’s end behavior?';
 if(/data representations|gallery of data/.test(t))return 'How can different displays of the same data reveal different features of a distribution?';
 if(/getting to know you|statistical questions/.test(t))return 'What makes a question statistical, and how does it determine the data we collect?';
 if(/introducing the number/.test(t))return 'How do imaginary numbers extend the number system and the equations we can solve?';
 let text=String(goal||'').trim().replace(/[.!?]+$/,'');
 const start=text.match(/^(?:let[’']s|(?:I|we) can|students will)\s+([\s\S]+)/i);
 if(!start)return 'What mathematical ideas in this lesson help us explain relationships and solve problems?';
 text=start[1].replace(/^(?:see|learn) how\b/i,'explain how').replace(/^see what\b/i,'explain what');
 if(/^explore\s+/i.test(text))return 'What patterns and relationships help us understand '+text.replace(/^explore\s+/i,'')+'?';
 if(/^learn about\s+/i.test(text))return 'How can we make sense of '+text.replace(/^learn about\s+/i,'')+'?';
 return 'How can we '+text+'?';
}
function lessonConceptualFocus(id,lessonTitle){
 const framing=lessonFraming(id);
 const published=AUTO_SETTINGS[id]?.objective;
 return {
  goal:framing ? studentGoal(framing) : published || 'No published learning goal is available for this lesson.',
  question:framing?.question || suggestedEssentialQuestion(published,lessonTitle),
  understanding:framing?.understanding
   || UNIT_UNDERSTANDINGS[id.split('|').slice(0,2).join('|')]
   || 'Mathematical representations and justified reasoning help us understand relationships and solve problems.'
 };
}
function updateConceptualFocus(){
 const {goal,question,understanding}=lessonConceptualFocus(key(),selectedLesson?.title);
 $('published-learning-goal-text').textContent=goal;
 $('essential-question-text').textContent=question;
 $('enduring-understanding-text').textContent=understanding;
}

const lessonHeaderIconsKey='nexus-lesson-header-icons';
const lessonHeaderIcons={
 standards:'<path d="M6 3h12v18l-6-4-6 4z"/><path d="m9 9 2 2 4-4"/>',
 discussion:'<path d="M3 4h18v12H10l-5 4v-4H3zM7 8h10M7 12h7"/>',
 title:'<path d="M4 4h7l2 2h7v14h-7l-2-2H4zM11 4v14"/>'
};
let lessonHeaderIconsOnly=false;
try{lessonHeaderIconsOnly=localStorage.getItem(lessonHeaderIconsKey)==='true';}catch{}

window.installLessonHeaderSettings=dialog=>{
 const field=document.createElement('label');
 const checkbox=document.createElement('input');
 field.className='classroom-setting-field lesson-header-icon-setting';
 checkbox.type='checkbox';
 checkbox.checked=lessonHeaderIconsOnly;
 checkbox.onchange=()=>{
  lessonHeaderIconsOnly=checkbox.checked;
  try{localStorage.setItem(lessonHeaderIconsKey,String(lessonHeaderIconsOnly));}catch{}
  syncObjectiveLessonLine();
 };
 field.append(checkbox,document.createTextNode(' Use icons for standards, discussion supports, and lesson title'));
 dialog.append(field);
};

function setLessonHeaderIcon(button,name){
 button.classList.add('objective-header-icon');
 button.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+lessonHeaderIcons[name]+'</svg>';
}

function openLessonTitle(trigger,lessonCode){
 let panel=$('lesson-title-popout');
 if(!panel){
  panel=document.createElement('section');
  panel.id='lesson-title-popout';
  panel.hidden=true;
  panel.setAttribute('role','region');
  panel.setAttribute('aria-labelledby','lesson-title-popout-heading');
  panel.innerHTML='<header><h2 id="lesson-title-popout-heading"></h2><button type="button" data-close aria-label="Close lesson title">×</button></header><p class="lesson-title-popout-code"></p><div class="lesson-title-popout-content"></div>';
  document.body.append(panel);
  const close=panel.querySelector('[data-close]');
  close.onclick=()=>{
   panel.hidden=true;
   panel.trigger?.setAttribute('aria-expanded','false');
   panel.trigger?.focus({preventScroll:true});
  };
  panel.addEventListener('keydown',event=>{
   if(event.key==='Escape'){event.preventDefault();close.click();}
  });
 }
 if(!panel.hidden){panel.querySelector('[data-close]').click();return;}
 panel.dataset.lessonContext=source+'|'+lessonCode;
 panel.trigger=trigger;
 panel.querySelector('h2').textContent=selectedLesson.title;
 panel.querySelector('.lesson-title-popout-code').textContent=lessonCode;
 const content=panel.querySelector('.lesson-title-popout-content');
 content.replaceChildren();
 const framing=lessonFraming();
 const goals=framing?.learningGoals||(framing?[studentGoal(framing)]:[AUTO_SETTINGS[key()]?.objective].filter(Boolean));
 const terms=LESSON_VOCABULARY[source]?.[key()]?.terms||[];
 if(goals.length){
  const heading=document.createElement('h3');
  heading.textContent='Learning Goals';
  const list=document.createElement('ul');
  for(const goal of goals){
   const item=document.createElement('li');
   item.textContent=goal;
   list.append(item);
  }
  content.append(heading,list);
  if(framing?.learningGoals){
   const target=document.createElement('p');
   target.textContent=studentGoal(framing);
   content.append(target);
  }
 }
 if(terms.length){
  const heading=document.createElement('h3');
  heading.textContent='Glossary';
  const glossary=document.createElement('dl');
  for(const term of terms){
   const name=document.createElement('dt'),definition=document.createElement('dd');
   name.textContent=term;
   definition.textContent=definitionForVocabulary(term);
   glossary.append(name,definition);
  }
  content.append(heading,glossary);
 }
 if(illustratedLessonKey()==='Algebra 2|3|2'){
  const heading=document.createElement('h3');
  heading.textContent='Teacher Preparation';
  const note=document.createElement('p');
  note.textContent='Have graphing technology available and prepare the card sort for matching equations and graphs.';
  const prep=document.createElement('a');
  prep.href='https://accessim.org/9-12-aga/algebra-2/unit-3/section-a/lesson-2/preparation?a=teacher';
  prep.target='_blank';
  prep.rel='noopener noreferrer';
  prep.textContent='AccessIM Teacher Preparation';
  content.append(heading,note,prep);
 }
 trigger.setAttribute('aria-expanded','true');
 panel.hidden=false;
 placePopout(panel);
 window.revealNexusLessonPopout?.(panel);
 panel.querySelector('[data-close]').focus({preventScroll:true});
}

function placeObjectiveLessonLine(){
 const line=$('objective-lesson-line');
 const objective=$('objective-text');
 const bar=$('announcement-bar');
 if(!line||!objective)return;
 const label=bar?.querySelector(':scope > .announcement-label');
 // The shared headlines bar can remain visible when the lesson is expanded.
 // Use the rendered bar so badges follow it in both embedded and full-page views.
 if(label&&bar.getClientRects().length&&getComputedStyle(bar).visibility==='visible'){
  if(label.previousElementSibling!==line)label.before(line);
 }else if(line.parentElement!==objective.parentElement){
  objective.after(line);
 }
}
new MutationObserver(placeObjectiveLessonLine).observe(document.documentElement,{attributeFilter:['data-headlines-hidden']});
new MutationObserver(placeObjectiveLessonLine).observe(document.body,{attributeFilter:['class','data-lesson-display']});
const announcementBar=$('announcement-bar');
if(announcementBar)new ResizeObserver(placeObjectiveLessonLine).observe(announcementBar);
window.addEventListener('load',placeObjectiveLessonLine,{once:true});

function syncObjectiveLessonLine(){
 if(!selectedLesson)return;
 let line=$('objective-lesson-line');
 if(!line){
  line=document.createElement('div');
  line.id='objective-lesson-line';
  $('objective-text').after(line);
 }
 placeObjectiveLessonLine();
 const course=$('course-select').value;
 const prefix={'Algebra 1':'A1','Algebra 2':'A2','Geometry':'GE'}[course]||course;
 const lessonCode='IM.'+prefix+'.U'+$('unit-select').value+'.L'+selectedLesson.number;
 const categories=window.getCurrentLessonStandards().categories;
 const codes=categories.Addressing?.length?categories.Addressing:[
  ...new Set([...(categories['Building On']||[]),...(categories['Building Toward']||[])])
 ];
 const signature=[source,classMode.mode,lessonCode,selectedLesson.title,lessonHeaderIconsOnly,...codes].join('|');
 if(line.dataset.lessonSignature===signature)return;
 line.dataset.lessonSignature=signature;
 line.replaceChildren();
 for(const code of (classMode.mode==='assessment'||lessonHeaderIconsOnly)?[null]:codes){
  const chip=document.createElement('button');
  chip.type='button';
  chip.className='objective-standard-code';
  if(code)chip.textContent=code;
  else if(classMode.mode==='assessment')chip.textContent='Unit '+$('unit-select').value+' Standards';else setLessonHeaderIcon(chip,'standards');
  chip.title=code?'Lesson standards, '+code:'Lesson standards';
  chip.setAttribute('aria-label',chip.title);
  chip.setAttribute('aria-controls','lesson-standard-popout');
  chip.onclick=()=>window.openAllLessonStandards?.(chip);
  line.append(chip);
 }
 const routines=document.createElement('button');
 routines.type='button';
 routines.className='objective-standard-code objective-routines-button';
 const assessment=classMode.mode==='assessment';
 const {routines:lessonRoutines}=currentRoutineContext();
 const mlrCodes=lessonRoutines?.map(name=>name.match(/^MLR\d+/)?.[0]).filter(Boolean)||[];
 const otherCount=(lessonRoutines?.length||0)-mlrCodes.length;
 const routineLabel=mlrCodes.length
  ? mlrCodes.join(' · ')+(otherCount?' +'+otherCount:'')
  : otherCount?'Routines ('+otherCount+')':'Routines';
 routines.textContent=assessment?'Independent Work':(Array.from(new Set((lessonRoutines||[]).map(name=>name.match(/^MLR\d+/)?.[0]).filter(Boolean))).join(' · ')||'Routines');
 if(lessonHeaderIconsOnly&&!assessment)setLessonHeaderIcon(routines,'discussion');
 routines.title=assessment?'Independent Work':routineStatus(lessonRoutines);
 routines.setAttribute('aria-label','Instructional routines. '+routines.title);
 routines.setAttribute('aria-controls','instructional-routines-popout');
 routines.setAttribute('aria-haspopup','dialog');
 const routinePanel=$('instructional-routines-popout');
 if(routinePanel&&!routinePanel.hidden){
  if(!assessment&&routinePanel.dataset.lessonContext===source+'|'+key())routinePanel.trigger=routines;
  else routinePanel.hidden=true;
 }
 routines.setAttribute('aria-expanded',String(Boolean(routinePanel&&!routinePanel.hidden)));
 routines.onclick=()=>classMode.mode==='assessment'?window.openAssessmentCard?.('routine',routines):openInstructionalRoutines(routines);
 const badge=document.createElement('button');
 badge.type='button';
 badge.className='objective-standard-code objective-lesson-code';
 badge.textContent=classMode.mode==='assessment'?lessonCode.replace(/\.L.*$/,''):lessonCode;
 if(lessonHeaderIconsOnly&&classMode.mode!=='assessment')setLessonHeaderIcon(badge,'title');
 badge.title='Lesson title: '+selectedLesson.title+' ('+lessonCode+')';
 badge.setAttribute('aria-label',badge.title);
 badge.setAttribute('aria-controls','lesson-title-popout');
 const titlePanel=$('lesson-title-popout');
 if(titlePanel&&!titlePanel.hidden){
  if(titlePanel.dataset.lessonContext===source+'|'+lessonCode)titlePanel.trigger=badge;
  else titlePanel.hidden=true;
 }
 badge.setAttribute('aria-expanded',String(Boolean(titlePanel&&!titlePanel.hidden)));
 badge.onclick=()=>classMode.mode==='assessment'?window.openAssessmentCard?.('titles',badge):openLessonTitle(badge,lessonCode);
 line.append(routines,badge);
}

function syncPopupObjectives(){
 updateObjectiveLabel();
 const objective=$('objective-text').textContent;
 if(selectedLesson){const meta=$('header-lesson-meta');meta.textContent='';const detailsSpan=document.createElement('span');detailsSpan.className='objective-meta-details';detailsSpan.textContent='Unit '+$('unit-select').value+'·Lesson '+selectedLesson.number;meta.append(detailsSpan);const metaText='Unit '+$('unit-select').value+'·Lesson '+selectedLesson.number;$('header-lesson-name').textContent=selectedLesson.title;$('lesson-flow-meta').textContent=metaText;$('lesson-flow-name').textContent=selectedLesson.title;}
 syncObjectiveLessonLine();
 $('framing-popup-objective-text').textContent=objective;
 $('material-popup-objective-text').textContent=objective;
 $('calculator-objective-text').textContent=objective;
}
const EXTRACTED_WORKBOOK_FILES={"Algebra 1":{1:"1Kp_mglIeyNQNpo9VaxMoYJM4UyMUDWbE",2:"1D4LvmR3TgpqPDVHXG6jvM-sXJFilJzek",3:"1lcvmAL4BCHx5YdOFPHbSyQfoFxQSZazr",4:"1LYIv5Ork7hJE5ZFSUVt3MrhwQ0RnF1Oh",5:"1QLx60cWMGCfgEM92BFN66kSxDwOOB1TQ",6:"1WBcDVnTxWlKNg0ENc5C0y1u5hBza2bBw",7:"1s4GfIApfl0wrPH2uYZCvy8lnTUt9L25P",8:"1-JTP36NNCh72WlppeCZCL_jlpaRWoFvE",9:"1cwV2AN6x6VsJfX7haZ16DaiCEc7azfbN",10:"1cJUQM3zwAYPnQJJhwwhsXtfXXrTraUEz",11:"1i-ZUusHAJeNfwcfYPZaVs4wIXgZbCKg2",12:"1ZdA1OGBgK8XLzUa_B_CW5mJ0VjEOmvKS",13:"1F49pIqe62mIR0XInEqAN-F3LPEieGRVG",14:"1rlQersWc_RBKrFZjZHsQ3JLLa-mEKLU3",15:"1GT56-r4-sSDIMZTSfuCJhM7UIkdGtkpP",16:"1rrYD4jppZAQIyfz2NUpkrZUvyXNlkfvg",17:"1ju8HE6wQVbR5qc9UBtzRsBrIKQ24wliX",18:"1CL8IHiND0PH2hiXB6mwJdw8HUy-LeVu9",19:"1zI5Xn2tfUfa7nrO1H9mutaLZuV3RWU1h",20:"1zEAue7V5f2vk4Eg3pEJaV3xKj-7OrCqv",21:"1eoacQ8mGxztZGnBy-sDTSOuU2GOSWKeI",22:"10oa2-MEZJM0kBE2CH_xqlyXuz4QkhAQB",23:"16kE1R-7GoizQc2Fwu_yWUZeRvB5YDgDD",24:"1C9tha_kUUWx0v1FbfpZWVPELQX5JQHVF",25:"1cncbb5ZC8FAQR_QMehcEkyW6XOy4fPAP",26:"1h2OfMDquSyS5x8z4wVRydqo3ilPgev6q",27:"1CMKxqFSs-SdWyWVrgcMrS53wYAGMAe3u",28:"11fuS2exxQHT2Wf-oNhJ5h_hfaoFbU9tF",29:"1rRD1KlxzfO0uzuyeQf7gcoYXR4ly_MxP",30:"1dYwJavdsPvfjkMZzfs2eezWufl3PQIib",31:"1xPq_qJwuO8iq_-0MVPIWRcnSfIjY3Dwk",32:"1IvZ4HVnmuKu243Yytnc8VRkJND4_pF-G",33:"1KZFD5mEVft2hiunY_U_ptKmQJ1Fe2gYH",34:"1_HEoIh5TrpMoAdJVKmzD_OV2eTrywrWp",35:"1qI6NPEwSiV1YkflCeaxg3kNNONoysyRm",36:"1jmpf-1v00oRmDLLBGIOsH-sSFLX_7shi",37:"13Rh3mdm6DZ0Cig77kYroU8U4MTkFoEGF",38:"1CStwBhfHVXsuAxMq9ar5o78ijLUzGfuc",39:"1K_7zGQt36gpx11HXTFg0P2ZQYIz5ULPq",40:"1mcwqVXFmEC36IwmY8ng2E9KosbmRB2-H",41:"1SztYLGSjoFc7_b7gRBX_g6lumov87_Er",42:"1c_qpGffdJV5iTXFg8rXx_AL_upyWpRyO",43:"1WJkEVvrzoqOTnqngjzqDxFjn6QzfQV9d",44:"1dIWqwH0q2Cus7x2dnCNbqLJC5BhJIwio",45:"12OTlApScylwq6GPWZA-bq7YbMhtdO4GA"},"Algebra 2":{1:"1VANz0zrSAeQpH5GBZHkZPR3c7SVLgRGi",2:"1o3MbdPyXlPAjIWPp77o5Z0T1wNFLMwwi",3:"1wdUH5YWWzpCh3EjwcpxkutEfu3cj_mzV",4:"1zipSI4xzb4uLmngqSc7PeX8ioYnPCKYJ",5:"1Ufi5GLE2ue7ugTZOUoFVyTTM_pbGkybg",6:"1wkLY4nAGDKt6XsBcrdlIOpcaFk2oYPMe",7:"1RfwlMVY21eO5-bXUvPFJeT0FuY4-8j7m",8:"1aohsHeEnMjZmo9ZiFl8VRhx6NJgq5gKf",9:"1Sf0j08EYcNfEwqukYgQsHslWOufd4tZ1",10:"1w9uZrqUCIi9w5D_dGq047MrHPK3EL6eL",11:"1ihSWS-BpfP1Y8mU1P-CrSL7gi3_ErdwH",12:"17yyfqrJQtnSBLxAdZTzGxPh5sjfWWlCd",13:"1-pplN7T9gTtUXFoHpUSHWGOTk9T6_mpR",14:"1Lumv5dyv765TkiF_dsPrjAbrypZg9cq3",15:"1cJkUGqsuQtHSMWhp0uYSyUO1M3uGMAV6",16:"1TkkTOeUpOBLfvzbfvR-48HgzXvmBbnYR",17:"1rIXETnCDGn9H2fKcfVqStTVspoU3dkjI",18:"1VgyqHZWmluX_3DhHwq8zuf2cHzA1KdcZ",19:"12cG-Ar0ac4ekYV9pRoV3yKn8tCZr4ndK",20:"1newXoDmVvjIebKs6DGdc2lgkOTI0lzhg",21:"1sD1h9HhRrNiDzwfzvp0YxDgAWhU2cB__",22:"1ENdBaxbEu8dBnP30VRDtoli-TT4lkZKn",23:"1yMCTmGjGirYLti8nPDhXu_ef5vtS1HmS",24:"1Lt9jJmCzmPb3HeJHEcMpZKhRsZFQXGCU",25:"1QaGe0lgim7A1hOO7CgPw2wZ2NwAPVUPR",26:"1z__LW5zbCUmRpM8g9rE6k9sqmF7pExBO",27:"1CpQbyW7tmvnj95tMlrJxn4ofVRdTJuHg",28:"11YhmgYGphaLDatZr4gvx93tWCF-ntCgO",29:"1mSjFpoaag6oV-rtvb7zFhF5VID4aNMmg",30:"17hJa4We9u5xWpEjasz27700sFrjveDAr",31:"14dL8fF09JntjywjB7WbmjI9_6eApZS6H",32:"1vsXUjaLM9oqAFdtkA3LaUxHqK-SViv8D",33:"15KaS7W056kIc4NPNiOVRFDMKSOayXobh",34:"1FzPhqb875fvU2gwWM8pJ3jZqu29-AUkt",35:"1Twk2un3EcBuEMsJXW71pEnXRFZL2OR9W",36:"1EJ6-s_hCRERD1YkMqSO74-VRd9e0IuKV",37:"1YJ1IdhzxwnfZHTnipdZkikzUVd39kgoR",38:"1Kwv0ZNcujNRCghq3vgeK-zPQnmPhovHU",39:"1we-P8ZrLSaVP3iLEHvJEuzbSxOser6sH",40:"1RiX-7fbeNzBP1LMnhlUIY8vzrmcP4w9m",41:"1S5K8zMy2kN1yjU1Chc1xv4yQc3za7b-D",42:"1pmSxyyGJDuzeuj-XLC3ZqCFBdZO9ZUQ-",43:"1wMvLDhHm070FUitWrKyN9J6jqL_mKpnX",44:"1Aa3yFOTXNNyTtPAEcaIgf7Dydq5AMJ3M",45:"1NvxqM5NcG4rc6j_kFTV2pJXCJXOcTmPR"}};
const WORKBOOK_MAP = NEXUS_LESSON_CATALOG.WORKBOOK_MAP;
let workbookPreview=false;
function workbookRecord(){
 const map=source==='ilc'?WORKBOOK_MAP.ilcMap:WORKBOOK_MAP.publicMap;
 return WORKBOOK_MAP.lessons[map[key()]]||null;
}
const EXTRACTED_GEOMETRY_FILES={1:"1-c9M3Xnp2V4Xc6aJe6GCts-ZjtGTtfqB",2:"1-F2TfdYIRbkinMvFy9AkbPvSrUwV0kQU",3:"11QnMslPW70ZDppk2WNDl1ooGA5t30Bgd",4:"1XCnkZRc-wXfmWd-tpuYD-lti-Izi6CF2",10:"1Jo9wwvdxa10UUXHupS_0erZdLeukeqtf",11:"1gHrhtBAVS1VQ8P_68fp_B1FK8xe9I68x",12:"1hhIs2loWeVtuX3-MBmeLM-0wDD_ENoS7",13:"1IoFQjuwBb1uViZHAR6-lI4GQ8J0KCMGE",14:"1e9vQ1mf5f0ZLtvMi1Ut01Wp42vAGwNXA",15:"1WONXY7Jl1jq56eU70flPpCVhOxA8TeWO",16:"1LXOLHxqQHZhcgu3nBDvf1lDQmOWBsFjN",17:"1zK0UxQXYpTGKqztxEdZO-REUKgSp_dV5",18:"1dDSsszN_yl5qmiRJHczj0raFkQjInHkF",19:"115sxJ4tCNJoidqFnBsKq9EWxfOIVA7e-",20:"1LZG1I2dezAY6BMeXNwYKmwRFibQzUQ0S",21:"1HiFU0M64H0gAJh54qUocTQrX1yujDRsF",22:"1-rczo-tjPtV0T3ByzBEFpGjR0lHfyM3_",23:"1SzkoZ9Xzq083NaQnViPfX4QmdTtq3A54",24:"1G0JbtXqfmYR0TJPbiLltR9SjALhqAM-7",25:"1m4GxnB_4ygsO5oLIjnmwEfc3CkekAWOw",26:"1-J46U7du09CBfgdWlRXqS9jHE99F9mMU",27:"1Rcvoh9oKTobhChJYzi3NYwt91tMo4tLD",28:"1bDPBHRKfheVM8kiJdxTtGhHARrgI637t",29:"1AmlH0qnVk0_im4LSM2WJjklPHEur5Huj",30:"168GcIduZNv7smQNwS15q6AInWFX9ArkT",31:"1C33Spq7JAceFSbi4g1pLNzCTfO-e3OdD",32:"1fdi1oEx74HwVEWfNa46-BrUpb3Rkz-FN",33:"1-HK4Sp5tBxxDID1PHj5aLQU2CcOIH0MH",34:"1lNZsKIDGNLz9X3i-cfoVsBnvxhRfPlsb",35:"1YcQoQGPggpL3lhBv3mQ1OL63h3xXZQlD",36:"1IUgt_wWpOBC8gML3T8yJAIAlJGfnmREV",37:"1jWZFDg_uvJ_PepwYLguVDEAO0ecNdL2L",38:"15xq2IVfP4u3b0Pgpo4HS8KRG_Vk_Inkw",39:"1_ApSdH2kFxoPFBqR3EtzAJFn1ai2QPwQ",40:"1v_p8GtKU5NADm_7LfUdrtxoYKHrqTIUz",41:"1Gbs3R1BajAGAzO7NfQqgga9sfuko24yV",100:"1nOJCZGaI89t0tt0BRuhWSlgSwnUBJ88e",101:"1Zd7HkkYS4tlBU0ro_oi177_XU8j7GuNu",102:"1Hzmsi1mvRgWBHC234eFZib_dSNdx2KuF",103:"1SaD_u0iiTWGL7S9h77gwx_WGFYLemEf6",104:"1qeaZbSiW4UI2ebsU8liBmeuzpaxzFAxV",105:"1PN2C286B9snDrNhakELVZJvSWHmeF78R",106:"1vH89h9EkXrnafeEvYJN93ehi2vE2MzsB",107:"1t_owqsMylyobc_ihuwTu1gZOoHuDJr0B",108:"1JEBVZ_oIxT4IY8uzCjLeHg9fpcomEvVX"};
function extractedWorkbookURL(record,reference,preview=false){
 const page=Number(reference?.pdfPage);
 const fileId=EXTRACTED_WORKBOOK_FILES[$('course-select').value]?.[page]||EXTRACTED_GEOMETRY_FILES[page];
 return fileId?'https://drive.google.com/file/d/'+fileId+(preview?'/preview':'/view'):workbookURL(record,reference,preview);
}
function workbookURL(record,reference,preview=false){
 const fileId=WORKBOOK_MAP.files[$('course-select').value];
 if(!fileId)return '';
 return 'https://drive.google.com/file/d/'+fileId+(preview?'/preview':'/view')+(reference?'#page='+reference.pdfPage:'');
}
function workbookSectionReference(record,section){
 if(!record)return null;
 return section==='summary'?record.overview:section==='activity'?record.activity:section==='practice'?record.practice:section==='cooldown'?null:record.lessonPages;
}
function workbookReferenceText(reference){return reference?(reference.pages.includes('–')||reference.pages.includes(',')?'Pages ':'Page ')+reference.pages:'';}
function syncFloatingWorkbookPage(phaseIndex=null){
 if(phaseIndex!==null)floatingPagePhase=phaseIndex;
 const displayedPhase=['summary','activity','practice','cooldown'].indexOf(activeSection);
 const current=displayedPhase>=0?displayedPhase:floatingPagePhase;
 if(floatingPageIndex!==current)floatingPagePosition=null;
 floatingPageIndex=current;
 $('floating-workbook-pages')?.querySelectorAll('[data-objective-page]').forEach(label=>{label.hidden=Number(label.dataset.objectivePage)!==current;});
 requestAnimationFrame(positionFloatingWorkbookPage);
}
function overviewPageBadgeAnchor(frame,passage,badgeWidth){
 const doc=frame.contentDocument;
 if(!doc||getComputedStyle(frame).visibility!=='visible')return null;
 const titles=doc.querySelectorAll('.compact-material-title > strong,[data-section-heading="Lesson Overview"]');
 for(const heading of titles){
  const text=Array.from(heading.childNodes).find(node=>node.nodeType===3&&node.textContent.trim()==='Lesson Overview');
  if(!text||!heading.getClientRects().length)continue;
  const range=doc.createRange();
  range.selectNodeContents(text);
  const rect=range.getBoundingClientRect();
  if(!rect.width||rect.bottom<=0||rect.top>=frame.clientHeight)continue;
  const scale=passage.width/frame.offsetWidth;
  const left=passage.left+rect.right*scale+12;
  const title=heading.closest('.compact-material-title')||heading;
  const tools=title.querySelector('.box-read-aloud,[data-material-focus-toggle],.heading-controls-menu');
  const toolsRect=tools?.getBoundingClientRect();
  const right=toolsRect?.width?passage.left+toolsRect.left*scale:passage.right;
  if(left+badgeWidth+8>right)return null;
  return {x:left+badgeWidth/2,y:passage.top+(rect.top+rect.height/2)*scale};
 }
 return null;
}

function positionFloatingWorkbookPage(){
 const box=$('floating-workbook-pages');if(!box)return;
 const {left,top,width,height}=pane2FloatingBounds();
 if(width<=1||height<=1)return;
 const text=box.querySelector('.objective-phase-page:not([hidden])>.objective-phase-page-text');
 if(text)text.tabIndex=text.scrollWidth>text.clientWidth?0:-1;
 const halfW=box.offsetWidth/2,halfH=box.offsetHeight/2;
 const frame=$('material-frame');
 const passage=frame.getBoundingClientRect();
 const passageLeft=Math.max(left,passage.left);
 const passageRight=Math.min(left+width,passage.right);
 const bottomCenter=passageRight>passageLeft?(passageLeft+passageRight)/2:left+width/2;
 // Keep the page badge below the lesson, clear of the title bar and its tabs.
 const heading=null;
 const x=floatingPagePosition?floatingPagePosition.x*width:(heading?.x??bottomCenter)-left;
 const y=floatingPagePosition?floatingPagePosition.y*height:heading?heading.y-top:height-halfH-8;
 box.style.left=(left+Math.max(halfW+8,Math.min(width-halfW-8,x)))+'px';
 box.style.top=(top+Math.max(halfH+8,Math.min(height-halfH-8,y)))+'px';
}
const floatingPageBox=$('floating-workbook-pages');
let floatingPageDrag=null;
floatingPageBox.tabIndex=0;
floatingPageBox.title='Drag to move page box; use arrow keys to adjust its position';
floatingPageBox.addEventListener('pointerdown',event=>{
 if(event.button!==0&&event.pointerType!=='touch'&&event.pointerType!=='pen')return;
 if(floatingPageDrag)return;
 const rect=floatingPageBox.getBoundingClientRect();
 floatingPageDrag={id:event.pointerId,x:event.clientX,y:event.clientY,cx:rect.left+rect.width/2,cy:rect.top+rect.height/2};
 captureInkPointer(floatingPageBox,event.pointerId);event.preventDefault();event.stopPropagation();
});
floatingPageBox.addEventListener('pointermove',event=>{
 if(floatingPageDrag?.id!==event.pointerId)return;
 const r=pane2FloatingBounds();
 floatingPagePosition={x:(floatingPageDrag.cx+event.clientX-floatingPageDrag.x-r.left)/r.width,y:(floatingPageDrag.cy+event.clientY-floatingPageDrag.y-r.top)/r.height};
 positionFloatingWorkbookPage();event.preventDefault();
});
function finishFloatingPageDrag(event){
 if(event&&event.pointerId!==floatingPageDrag?.id)return;
 const id=floatingPageDrag?.id;floatingPageDrag=null;releaseInkPointer(floatingPageBox,id);
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])floatingPageBox.addEventListener(type,finishFloatingPageDrag);
window.addEventListener('blur',()=>finishFloatingPageDrag());
floatingPageBox.addEventListener('keydown',event=>{
 if(event.target!==floatingPageBox)return;
 const steps={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]},step=steps[event.key];if(!step)return;
 const {left,top,width,height}=pane2FloatingBounds();
 floatingPagePosition={x:(parseFloat(floatingPageBox.style.left)-left+step[0])/width,y:(parseFloat(floatingPageBox.style.top)-top+step[1])/height};
 positionFloatingWorkbookPage();event.preventDefault();
});
window.addEventListener('resize',()=>requestAnimationFrame(positionFloatingWorkbookPage));
if(typeof ResizeObserver!=='undefined'){
 const pageAlignmentObserver=new ResizeObserver(()=>requestAnimationFrame(positionFloatingWorkbookPage));
 for(const element of [$('material-content-viewport'),$('objective-phase-progress'),$('floating-workbook-pages').parentElement])if(element)pageAlignmentObserver.observe(element);
}
window.addEventListener('scroll',()=>requestAnimationFrame(positionFloatingWorkbookPage),{passive:true});
$('material-frame').addEventListener('load',()=>{
 const reposition=()=>requestAnimationFrame(positionFloatingWorkbookPage);
 $('material-frame').contentDocument?.addEventListener('scroll',reposition,{capture:true,passive:true});
 requestAnimationFrame(reposition);
});

function updateObjectivePhasePages(){
 ensureObjectivePhaseProgress();
 const bar=$('floating-workbook-pages');if(!bar)return;
 const workbook=workbookRecord();
 const record=source==='public'?workbook:null;
 const workbookLesson=workbook ? [$('course-select').value,workbook.unit,workbook.lesson].join('|') : '';
 if(bar.dataset.workbookLesson!==workbookLesson)bar.dataset.workbookLesson=workbookLesson;
 const warmup=workbook?.warmup?.pages||'';
 if(bar.dataset.warmupPages!==warmup)bar.dataset.warmupPages=warmup;
 const refs=record?[record.overview,record.activity,record.practice,null]:[];
 const lesson=key();
 sharedLessonPages.show(workbookLesson || lesson);
 phases.forEach((phase,index)=>{
  let label=bar.querySelector('[data-objective-page="'+index+'"]');
  if(!label){
   label=document.createElement('div');label.className='objective-phase-page';label.dataset.objectivePage=String(index);label.style.gridColumn=String(index+1);
   const text=document.createElement('span');text.className='objective-phase-page-text';label.append(text);bar.append(label);
  }
  const saved=workbookPhasePage(lesson,index).trim();
  label.firstElementChild.textContent=saved?(/^(?:pages?|p{1,2}\.)\s/i.test(saved)?saved:'Page '+saved):refs[index]?workbookReferenceText(refs[index]):index===3?'Booklet':'Page —';
  label.classList.toggle('green-book',index===3);
  label.setAttribute('aria-label',phase[0]+' · '+label.textContent);
 });
 syncFloatingWorkbookPage();
}
function updateWorkbookReferences(){
 updateObjectivePhasePages();
 const record=workbookRecord();
 const refs=record?[record.overview,record.activity,record.practice,null]:[];
 Array.from($('rows').children).forEach((row,index)=>{
  let badge=row.querySelector('.workbook-reference');
  if(!badge){badge=document.createElement('div');badge.className='workbook-reference';const resource=row.querySelector('.phase-link');resource.insertAdjacentElement('afterend',badge);}
  badge.replaceChildren();
  const ref=refs[index];
  if(ref){
   const a=document.createElement('a');a.href=extractedWorkbookURL(record,ref);a.target='_blank';a.rel='noopener noreferrer';
   a.addEventListener('click',event=>{if(source==='public'){event.preventDefault();openWorkbookPreview(ref,phases[index]?.[0]||'Selected lesson pages');}});
   a.textContent=workbookReferenceText(ref)+' ↗';
   if(index===0&&record.overviewKind==='lesson-start')a.textContent='Lesson start · '+a.textContent;
   a.title='Workbook Unit '+record.unit+', Lesson '+record.lesson+' · Printed '+workbookReferenceText(ref).toLowerCase()+'.';
   badge.appendChild(a);
  }else{
   badge.textContent=index===3?'Digital Cool Down':!record&&index===0?'No matching workbook lesson':record&&index===2?'No workbook practice section':'';
  }
  badge.hidden=source==='ilc'||!badge.textContent;
 });
 setWorkbookPageNote('');
}
function addWorkbookHeadingReferences(doc){
 // The persistent page box replaces inline page references in lesson headings.
 doc.querySelectorAll('.workbook-heading-reference').forEach(badge=>{
  const separator=badge.previousSibling;
  if(separator?.nodeType===3&&/^\s*[·]\s*$/.test(separator.textContent))separator.remove();
  badge.remove();
 });
}
function workbookPagesFromReference(ref){
 if(!ref?.pages)return [];
 const pages=[];
 for(const token of String(ref.pages).split(/[,;]/)){
  const match=token.trim().match(/^(\d+)\s*[-–—]\s*(\d+)$/);
  if(match){const first=+match[1],last=+match[2];if(last>=first&&last-first<=150)for(let p=first;p<=last;p++)pages.push(p);}
  else{const single=token.trim().match(/^\d+$/);if(single)pages.push(+single[0]);}
 }
 return [...new Set(pages)];
}
function workbookExtractedId(page){
 const course=$('course-select').value;
 return course==='Geometry'?EXTRACTED_GEOMETRY_FILES[page]:EXTRACTED_WORKBOOK_FILES[course]?.[page];
}
function workbookPageURL(page,preview=false){
 const id=workbookExtractedId(page);
 if(id)return 'https://drive.google.com/file/d/'+id+(preview?'/preview':'/view');
 // A missing extracted-file ID must never be replaced with a different extracted page.
 const binder=WORKBOOK_MAP.files[$('course-select').value];
 return binder?'https://drive.google.com/file/d/'+binder+(preview?'/preview':'/view')+'#page='+page:'';
}
let workbookNavPages=[],workbookNavIndex=0;
let workbookPageNoteVisible=true;
function setWorkbookPageNote(text,show=true){const note=$('workbook-page-note'),toggle=$('toggle-workbook-page-note');if(text){note.textContent=text;note.hidden=!show;toggle.hidden=false;workbookPageNoteVisible=show;toggle.textContent='P±';toggle.setAttribute('aria-expanded',String(show));}else{note.hidden=true;toggle.hidden=true;workbookPageNoteVisible=true;}
 const switchPdf=$('switch-workbook-pdf');if(switchPdf)switchPdf.hidden=!text;}
$('toggle-workbook-page-note').addEventListener('click',()=>{workbookPageNoteVisible=!workbookPageNoteVisible;const note=$('workbook-page-note'),toggle=$('toggle-workbook-page-note');note.hidden=!workbookPageNoteVisible;toggle.textContent='P±';toggle.setAttribute('aria-expanded',String(workbookPageNoteVisible));});
function syncPdfWebSwitch(){const button=$('switch-workbook-pdf');if(!button)return;const pdf=!!workbookPreview;button.classList.toggle('show-web',pdf);button.setAttribute('aria-label',pdf?'Return to web material':'Open PDF');button.title=pdf?'Return to web material':'Open PDF';}
$('switch-workbook-pdf').addEventListener('click',()=>{if(workbookPreview){openSection(activeSection,false);return;}const ref=source==='public'?workbookSectionReference(workbookRecord(),activeSection):null;if(ref)openWorkbookPreview(ref,fields.find(f=>f[0]===activeSection)?.[1]||'Selected lesson pages');});
function hideWorkbookNavigation(){const nav=$('workbook-page-nav');nav.hidden=true;nav.replaceChildren();}
function showWorkbookPage(index){
 if(index<0||index>=workbookNavPages.length)return;
 workbookNavIndex=index;const page=workbookNavPages[index],url=workbookPageURL(page,true);
 const frame=$('material-frame');navigateMaterial(frame,'src',url);frame.hidden=false;frame.title='Workbook page '+page;
 $('open-material').href=workbookPageURL(page,false);$('open-material').hidden=true; // Keep page viewing inside pane 2; hide the external Drive link.
 setWorkbookPageNote(workbookExtractedId(page)?'Showing individual extracted page '+page+'.':'Page '+page+' is not individually verified; showing its location in the original binder instead.',workbookPageNoteVisible);
 renderWorkbookNavigation();
}
function openWorkbookPagePopout(url){
 // Align the separate browser window with pane 2 and use the screen's available height.
 const pane=$('materials-dialog').getBoundingClientRect();
 const screenLeft=Number(window.screen.availLeft)||0;
 const screenTop=Number(window.screen.availTop)||0;
 const screenRight=screenLeft+(Number(window.screen.availWidth)||window.innerWidth);
 const screenBottom=screenTop+(Number(window.screen.availHeight)||window.innerHeight);
 const chromeLeft=Math.max(0,((window.outerWidth||window.innerWidth)-window.innerWidth)/2);
 const viewportLeft=(window.screenX||0)+chromeLeft;
 const left=Math.max(screenLeft,Math.min(screenRight-200,Math.round(viewportLeft+pane.left)));
 const right=Math.max(left+200,Math.min(screenRight,Math.round(viewportLeft+pane.right)));
 const top=screenTop;
 const width=Math.max(200,right-left);
 const height=Math.max(240,screenBottom-screenTop);
 const features=`popup=yes,resizable=yes,scrollbars=yes,left=${left},top=${top},width=${width},height=${height}`;
 const popup=window.open(url,'_blank',features);
 if(popup){try{popup.moveTo(left,top);popup.resizeTo(width,height);}catch(e){}}
 // Browser settings may override popup size and location.
}
function renderWorkbookNavigation(){
 const nav=$('workbook-page-nav');nav.replaceChildren();nav.hidden=false;
 const title=document.createElement('span');title.className='page-nav-title';title.textContent='Pages';nav.append(title);
 const previous=document.createElement('button');previous.type='button';previous.className='page-nav-action';previous.textContent='‹ Previous';previous.disabled=workbookNavIndex===0;previous.addEventListener('click',()=>showWorkbookPage(workbookNavIndex-1));nav.append(previous);
 workbookNavPages.forEach((page,index)=>{
  const button=document.createElement('button');button.type='button';button.className='page-chip';button.textContent=page;button.title=workbookExtractedId(page)?'Open extracted page '+page:'Page '+page+' (original binder fallback)';button.dataset.fallback=String(!workbookExtractedId(page));
  if(index===workbookNavIndex)button.setAttribute('aria-current','page');
  button.addEventListener('click',()=>showWorkbookPage(index));nav.append(button);
 });
 const next=document.createElement('button');next.type='button';next.className='page-nav-action';next.textContent='Next ›';next.disabled=workbookNavIndex===workbookNavPages.length-1;next.addEventListener('click',()=>showWorkbookPage(workbookNavIndex+1));nav.append(next);
 const expand=document.createElement('button');expand.type='button';expand.className='page-nav-action';expand.textContent=materialsExpanded?'Restore ↙':'Expand ↗';expand.addEventListener('click',()=>{if(materialsExpanded)closeMaterialOverlay();else expandMaterial({currentTarget:$('expand-material')});renderWorkbookNavigation();});nav.append(expand);
 const pop=document.createElement('button');pop.type='button';pop.className='page-nav-action';pop.textContent='Pop Out ↗';pop.addEventListener('click',()=>openWorkbookPagePopout(workbookPageURL(workbookNavPages[workbookNavIndex],false)));nav.append(pop);
 if(workbookNavPages.some(p=>!workbookExtractedId(p))){const status=document.createElement('span');status.className='page-nav-status';status.textContent='Dashed page numbers use the original binder until their extracted file IDs are verified.';nav.append(status);}
}
function openWorkbookPreview(referenceOverride=null,sectionLabel=''){
 $('ilc-pane-actions').hidden=true;$('ilc-version-controls').hidden=true;$('ilc-version-note').hidden=true;document.body.classList.remove('ilc-pane-mode');
 const record=workbookRecord();const ref=referenceOverride||workbookSectionReference(record,activeSection)||record?.lessonPages;
 if(materialsExpanded)closeMaterialOverlay();workbookPreview=true;
 workbookNavPages=workbookPagesFromReference(ref);
 if(!workbookNavPages.length&&ref?.pdfPage)workbookNavPages=[Number(ref.pdfPage)];
 $('empty-view').hidden=!!workbookNavPages.length;$('expand-material').hidden=!workbookNavPages.length;$('presentation-materials').disabled=!workbookNavPages.length;
 document.body.classList.remove('material-inline-controls','material-expand-in-heading');
 $('material-title').textContent=ref&&sectionLabel?'Extracted workbook pages · '+sectionLabel:'Extracted workbook pages';
 $('switch-workbook-pdf').hidden=true;syncPdfWebSwitch();if(workbookNavPages.length)showWorkbookPage(0);else{hideWorkbookNavigation();$('material-frame').hidden=true;$('open-material').hidden=true;}
}

const LESSON_STANDARD_CODES={"Algebra 1|1|1":[],"Algebra 1|1|2":["HSS-ID.A.1"],"Algebra 1|1|3":["HSS-ID.A.1"],"Algebra 1|1|4":["HSS-ID.A.1"],"Algebra 1|1|5":[],"Algebra 1|1|6":[],"Algebra 1|1|7":[],"Algebra 1|1|8":[],"Algebra 1|1|9":["HSS-ID.A.1","HSS-ID.A.2"],"Algebra 1|1|10":["HSS-ID.A.1","HSS-ID.A.2","HSS-ID.A.3"],"Algebra 1|1|11":["HSS-ID.A.2"],"Algebra 1|1|12":["HSS-ID.A.2","HSS-ID.A.3"],"Algebra 1|1|13":["HSS-ID.A.2"],"Algebra 1|1|14":["HSS-ID.A.1","HSS-ID.A.2","HSS-ID.A.3"],"Algebra 1|1|15":["HSS-ID.A.1","HSS-ID.A.2"],"Algebra 1|1|16":["HSS-ID.A","HSS-ID.A.1","HSS-ID.A.2","HSS-ID.A.3"],"Algebra 1|2|1":["HSA-CED.A.2","HSA-CED.A.3","HSN-Q.A.2"],"Algebra 1|2|2":["HSA-CED.A.2","HSA-CED.A.3","HSF-BF.A.1.b"],"Algebra 1|2|3":["HSA-CED.A.2","HSA-CED.A.3"],"Algebra 1|2|4":["HSA-REI.A","HSA-REI.B.3"],"Algebra 1|2|5":["HSA-CED.A.2","HSA-CED.A.3","HSA-REI.D.10"],"Algebra 1|2|6":["HSA-CED.A.2","HSA-REI.A.1","HSA-SSE.A.1"],"Algebra 1|2|7":["HSA-REI.A","HSA-REI.A.1"],"Algebra 1|2|8":["HSA-CED.A.4","HSA-REI.B.3"],"Algebra 1|2|9":["HSA-CED.A.3","HSA-CED.A.4","HSA-REI.B.3"],"Algebra 1|2|10":["HSA-CED.A.3","HSA-CED.A.4","HSA-REI.D.10","HSF-IF.C.7.a"],"Algebra 1|2|11":["HSA-CED.A.4","HSA-REI.D.10"],"Algebra 1|2|12":["HSA-CED.A.3","HSA-REI.A","HSA-REI.C.6"],"Algebra 1|2|13":["HSA-REI.C.6"],"Algebra 1|2|14":["HSA-REI.C.6","HSF-BF.A.1.b"],"Algebra 1|2|15":["HSA-REI.C.6","HSF-BF.A.1.b"],"Algebra 1|2|16":["HSA-REI.C.5","HSA-REI.C.6","HSF-BF.A.1.b"],"Algebra 1|2|17":["HSA-CED.A.3","HSA-REI.C.6"],"Algebra 1|2|18":["HSA-CED.A.4","HSA-REI.C","HSA-REI.C.6"],"Algebra 1|2|19":["HSA-CED.A.2","HSA-REI.C"],"Algebra 1|3|1":["HSS-ID.B.5"],"Algebra 1|3|2":["HSS-ID.B.5"],"Algebra 1|3|3":["HSS-ID.B.5"],"Algebra 1|3|4":["HSS-ID.B.6","HSS-ID.B.6.a","HSS-ID.C.7"],"Algebra 1|3|5":["HSS-ID.B.6.c","HSS-ID.C.7"],"Algebra 1|3|6":["HSN-Q.A.3","HSS-ID.B.6.a","HSS-ID.B.6.b","HSS-ID.B.6.c"],"Algebra 1|3|7":["HSS-ID.B.6","HSS-ID.C.8"],"Algebra 1|3|8":["HSS-ID.B.6","HSS-ID.B.6.a","HSS-ID.C.7","HSS-ID.C.8"],"Algebra 1|3|9":["HSS-ID.B.6","HSS-ID.C.9"],"Algebra 1|3|10":["HSS-ID.B.6","HSS-ID.C.7","HSS-ID.C.8","HSS-ID.C.9"],"Algebra 1|4|1":["HSA-CED.A.3"],"Algebra 1|4|2":["HSA-REI.B.3"],"Algebra 1|4|3":["HSA-CED.A.1","HSA-CED.A.3","HSA-REI.B.3"],"Algebra 1|4|4":["HSA-REI.D.12"],"Algebra 1|4|5":["HSA-CED.A.3","HSA-REI.D.10","HSA-REI.D.12"],"Algebra 1|4|6":["HSA-CED.A.3","HSA-REI.D.12"],"Algebra 1|4|7":["HSA-CED.A.3","HSA-REI.D.12"],"Algebra 1|4|8":["HSA-REI.D.12"],"Algebra 1|4|9":["HSA-CED.A.3","HSA-REI.D.12","HSN-Q.A.2"],"Algebra 1|5|1":["HSF-IF.A.1","HSF-IF.B.4"],"Algebra 1|5|2":["HSF-IF.A.1","HSF-IF.A.2","HSF-IF.B.4"],"Algebra 1|5|3":["HSF-IF.A.2","HSF-IF.B.4"],"Algebra 1|5|4":["HSF-BF.A.1.a","HSF-IF.A.1","HSF-IF.A.2","HSF-IF.B.4","HSF-IF.C"],"Algebra 1|5|5":["HSA-REI.A.1","HSF-IF.A.2","HSF-IF.B.4"],"Algebra 1|5|6":["HSF-IF.B.4"],"Algebra 1|5|7":["HSF-IF.B.6"],"Algebra 1|5|8":["HSF-IF.B.4","HSF-IF.B.6"],"Algebra 1|5|9":["HSA-REI.D.11","HSF-IF.B.4","HSF-IF.B.6"],"Algebra 1|5|10":["HSF-IF.B","HSF-IF.B.5"],"Algebra 1|5|11":["HSF-IF.B.4","HSF-IF.B.5"],"Algebra 1|5|12":["HSF-IF.A.2","HSF-IF.B.5","HSF-IF.C","HSF-IF.C.7","HSF-IF.C.7.b"],"Algebra 1|5|13":["HSA-CED.A.1","HSF-IF.C","HSF-IF.C.7.b"],"Algebra 1|5|14":["HSF-BF.A.1","HSF-BF.A.1.a","HSF-BF.B.3","HSF-IF.C","HSF-IF.C.7.b"],"Algebra 1|5|15":["HSF-BF.B.4"],"Algebra 1|5|16":["HSA-CED.A.4","HSF-BF.B.4"],"Algebra 1|5|17":["HSF-BF.A.1","HSF-BF.B.4","HSF-BF.B.4.a","HSF-IF.A.2","HSF-IF.B.4","HSS-ID.B.6.a","HSS-ID.B.6.c"],"Algebra 1|5|18":["HSF-BF.A.1","HSF-IF.B.6","HSS-ID.B.6.a","HSS-ID.B.6.c"],"Algebra 1|6|1":["HSF-IF.B.4","HSF-LE.A.3"],"Algebra 1|6|2":["HSF-BF.A.1.a","HSF-IF.B.4","HSF-IF.C.9"],"Algebra 1|6|3":["HSA-CED.A.2","HSF-BF.A.1.a","HSF-LE.B.5"],"Algebra 1|6|4":["HSA-CED.A.2","HSF-IF.B.4","HSF-LE.B.5"],"Algebra 1|6|5":["HSA-CED.A.2","HSA-SSE.A.1","HSF-BF.A.1.a","HSF-LE.B.5"],"Algebra 1|6|6":["HSA-CED.A.2","HSF-IF.B.4","HSF-IF.C.9"],"Algebra 1|6|7":["HSA-CED.A.2","HSA-SSE.A.1","HSN-Q.A.1"],"Algebra 1|6|8":["HSF-IF.A.2","HSF-IF.B","HSF-IF.B.5","HSF-IF.C.7","HSF-LE.A.2","HSN-Q.A.1"],"Algebra 1|6|9":["HSA-SSE.A","HSF-IF.A.2","HSF-IF.B.5","HSF-IF.C.7.e","HSF-LE.A.2"],"Algebra 1|6|10":["HSF-IF.B.6"],"Algebra 1|6|11":["HSF-BF.A.1","HSF-IF.A.2","HSF-IF.B.4","HSF-IF.B.5","HSF-LE.A.1","HSF-LE.A.1.c","HSF-LE.A.2","HSF-LE.B.5","HSN-Q.A.1","HSN-Q.A.3","HSS-ID.B.6.a"],"Algebra 1|6|12":["HSF-IF.B.4","HSF-IF.C.9","HSF-LE.B.5"],"Algebra 1|6|13":["HSF-IF.B.4","HSF-LE.A.2","HSF-LE.B.5"],"Algebra 1|6|14":[],"Algebra 1|6|15":["HSF-BF.A.1","HSF-BF.A.1.a","HSF-IF.B.6","HSF-IF.C.7.e","HSF-LE.A.2"],"Algebra 1|6|16":["HSF-BF.A.1.a"],"Algebra 1|6|17":["HSA-SSE.A","HSA-SSE.A.1","HSF-BF.A.1.a","HSF-IF.A.2","HSN-Q.A.2"],"Algebra 1|6|18":["HSA-SSE.A.1.b","HSA-SSE.B.3.c","HSF-IF.A.2","HSF-IF.C.8","HSF-IF.C.8.b"],"Algebra 1|6|19":["HSF-IF.A.2","HSF-IF.B.4","HSF-IF.B.5","HSF-LE.A.1","HSF-LE.A.2","HSF-LE.A.3"],"Algebra 1|6|20":["HSF-LE.A.1.a","HSF-LE.A.1.b","HSF-LE.A.2"],"Algebra 1|6|21":["HSF-LE.A.1","HSF-LE.A.1.b","HSF-LE.A.1.c","HSF-LE.A.2","HSN-Q.A.3","HSS-ID.B.6.a"],"Algebra 1|7|1":["HSF-BF.A.1.a"],"Algebra 1|7|2":["HSA-SSE.A.1","HSA-SSE.B.3","HSF-BF.A.1.a","HSF-IF.A.3"],"Algebra 1|7|3":["HSA-SSE.A.1","HSF-BF.A.1.a","HSF-IF.A.2"],"Algebra 1|7|4":["HSF-BF.A.1.a","HSF-IF.C","HSF-LE.A.3"],"Algebra 1|7|5":["HSF-BF.A.1.a","HSF-IF.A.2"],"Algebra 1|7|6":["HSF-BF.A.1","HSF-BF.A.1.a","HSF-IF.B.5","HSF-IF.C","HSF-IF.C.7.a"],"Algebra 1|7|7":["HSF-BF.A.1.a","HSF-IF.B.5","HSF-IF.C.7.a"],"Algebra 1|7|8":["HSA-APR.A","HSA-SSE.A","HSA-SSE.A.2","HSA-SSE.B.3"],"Algebra 1|7|9":["HSA-APR.A","HSA-SSE.A.2","HSA-SSE.B.3"],"Algebra 1|7|10":["HSA-SSE.B.3"],"Algebra 1|7|11":["HSA-SSE.A","HSF-IF.C.7.a"],"Algebra 1|7|12":["HSF-BF.B.3","HSF-IF.C","HSF-IF.C.7","HSF-LE.A.2"],"Algebra 1|7|13":["HSA-SSE.B.3","HSF-BF.B.3","HSF-IF.C.7","HSF-IF.C.7.a"],"Algebra 1|7|14":["HSF-IF.A.2","HSF-IF.B.4","HSF-IF.C.7.a","HSF-IF.C.8","HSF-IF.C.9"],"Algebra 1|7|15":["HSF-BF.B.3","HSF-IF.C","HSF-IF.C.7.a"],"Algebra 1|7|16":["HSF-IF.C","HSF-IF.C.7.a"],"Algebra 1|7|17":["HSF-BF.B.3","HSF-IF.C","HSF-IF.C.7.a"],"Algebra 1|8|1":["HSA-CED.A.1"],"Algebra 1|8|2":["HSA-REI.B.4","HSA-REI.B.4.b"],"Algebra 1|8|3":["HSA-REI.A.1","HSA-REI.B.4.b"],"Algebra 1|8|4":["HSA-REI.B.4"],"Algebra 1|8|5":["HSA-REI.A.1","HSA-REI.B.4","HSA-REI.B.4.b","HSA-REI.D","HSA-REI.D.10"],"Algebra 1|8|6":["HSA-SSE.A.2"],"Algebra 1|8|7":["HSA-SSE.A.2"],"Algebra 1|8|8":["HSA-SSE.A.2"],"Algebra 1|8|9":["HSA-REI.B.4.b","HSA-SSE.B.3.a","HSF-IF.C.8.a"],"Algebra 1|8|10":["HSA-REI.B.4.b","HSA-REI.D","HSA-SSE.A","HSA-SSE.A.2","HSF-IF.B.4","HSF-IF.C.8.a"],"Algebra 1|8|11":["HSA-REI.B.4.b","HSA-SSE.A.2"],"Algebra 1|8|12":["HSA-REI.B.4.a","HSA-REI.B.4.b","HSA-SSE.A","HSA-SSE.A.2"],"Algebra 1|8|13":["HSA-REI.A","HSA-REI.B.4.b"],"Algebra 1|8|14":["HSA-REI.B.4.a","HSA-REI.B.4.b","HSA-SSE.A.2"],"Algebra 1|8|15":["HSA-REI.B.4.a","HSA-REI.B.4.b","HSA-REI.D"],"Algebra 1|8|16":["HSA-REI.B.4.b","HSA-SSE.A"],"Algebra 1|8|17":["HSA-CED.A.1","HSA-REI.A","HSA-REI.B.4.b","HSF-IF.B.5"],"Algebra 1|8|18":["HSA-CED.A.1","HSA-REI.B.4.b","HSF-IF.A.2"],"Algebra 1|8|19":["HSA-REI.B.4.a","HSA-SSE.A.2"],"Algebra 1|8|20":["HSA-REI.B.4.b","HSF-IF.C.7.a","HSN-RN.B.3"],"Algebra 1|8|21":["HSA-REI.B.4.b","HSN-RN.B","HSN-RN.B.3"],"Algebra 1|8|22":["HSA-SSE.A.2","HSA-SSE.B.3","HSA-SSE.B.3.b","HSF-IF.C"],"Algebra 1|8|23":["HSA-SSE.B.3.b","HSF-IF.C","HSF-IF.C.9"],"Algebra 1|8|24":["HSA-REI.B.4.b","HSA-REI.C.7","HSF-IF.C.8.a"],"Algebra 2|1|1":[],"Algebra 2|1|2":["HSF-BF.A.1.a"],"Algebra 2|1|3":["HSF-IF.C"],"Algebra 2|1|4":["HSF-IF.C"],"Algebra 2|1|5":["HSF-BF.A.1.a","HSF-BF.A.2","HSF-IF.A.3","HSF-LE.A.2"],"Algebra 2|1|6":["HSF-BF.A.2","HSF-IF.C","HSF-LE.A.2"],"Algebra 2|1|7":["HSF-BF.A.2","HSF-IF.A.3","HSF-LE.A.2"],"Algebra 2|1|8":["HSF-BF.A.2","HSF-LE.A.2"],"Algebra 2|1|9":["HSF-BF.A.2","HSF-IF.A.3","HSF-IF.B.5","HSF-LE.A.2"],"Algebra 2|1|10":["HSF-BF.A.2","HSF-LE.A.2"],"Algebra 2|1|11":["HSF-BF.A.1.a","HSF-BF.A.2"],"Algebra 2|2|1":["HSA-CED.A.2","HSA-SSE.A.1.a","HSF-IF.A.2","HSF-IF.B.4","HSF-IF.B.5"],"Algebra 2|2|2":["HSA-APR.A.1","HSA-CED.A.2","HSA-REI.D.11","HSA-SSE.A.1","HSF-IF.A.2"],"Algebra 2|2|3":["HSA-SSE.A","HSF-IF.C.7","HSF-IF.C.9"],"Algebra 2|2|4":["HSA-APR.A.1"],"Algebra 2|2|5":["HSA-APR.B","HSA-APR.B.3","HSF-IF.C.9"],"Algebra 2|2|6":["HSA-APR.A","HSA-APR.A.1","HSA-APR.B","HSA-SSE.B.3","HSF-IF.A.2"],"Algebra 2|2|7":["HSA-APR.B","HSA-SSE.A.1.a"],"Algebra 2|2|8":["HSA-SSE.A"],"Algebra 2|2|9":["HSA-SSE.A","HSF-IF.C"],"Algebra 2|2|10":["HSA-APR.B.3","HSF-IF.C.7.c"],"Algebra 2|2|11":["HSA-REI.C.7","HSA-REI.D.11"],"Algebra 2|2|12":["HSA-APR.A","HSA-APR.B.3","HSF-IF.C.7.c"],"Algebra 2|2|13":["HSA-APR.A"],"Algebra 2|2|14":["HSA-APR.A","HSA-APR.B","HSA-APR.B.3","HSF-IF.C.7.c"],"Algebra 2|2|15":["HSA-APR.B.2"],"Algebra 2|3|1":["HSA-CED.A.2","HSA-CED.A.4"],"Algebra 2|3|2":["HSA-CED.A.2","HSF-IF.A.2","HSF-IF.B.4","HSF-IF.C","HSF-IF.C.7"],"Algebra 2|3|3":["HSA-APR.D.6","HSA-SSE.A.1","HSF-IF.C"],"Algebra 2|3|4":["HSA-APR.D.6","HSA-SSE.A.1"],"Algebra 2|3|5":["HSA-CED.A.1","HSA-CED.A.2","HSA-REI.A.1"],"Algebra 2|3|6":["HSA-CED.A.1","HSA-REI.A.1","HSA-REI.D.11"],"Algebra 2|3|7":["HSA-REI.A.2"],"Algebra 2|3|8":["HSA-APR.C.4","HSA-SSE.A.2"],"Algebra 2|3|9":["HSA-APR.C.4","HSA-APR.D"],"Algebra 2|3|10":["HSA-APR.C","HSA-SSE.A.2","HSA-SSE.B.4"],"Algebra 2|3|11":["HSA-SSE.A.1","HSA-SSE.B.4"],"Algebra 2|4|1":[],"Algebra 2|4|2":[],"Algebra 2|4|3":["HSF-IF.C.7.e","HSN-RN.A.1","HSN-RN.A.2"],"Algebra 2|4|4":["HSF-IF.C.7.e","HSN-RN.A.1","HSN-RN.A.2"],"Algebra 2|4|5":["HSN-RN.A.1","HSN-RN.A.2"],"Algebra 2|4|6":["HSA-REI.A.2","HSF-IF.C.7.b"],"Algebra 2|4|7":["HSA-REI.A.1","HSA-REI.A.2","HSA-REI.B.4.b"],"Algebra 2|4|8":["HSA-REI.A.2","HSA-REI.D.11"],"Algebra 2|4|9":["HSA-REI.A.2","HSG-GMD.A.3"],"Algebra 2|4|10":["HSN-CN.A.1"],"Algebra 2|4|11":["HSN-CN.A.1"],"Algebra 2|4|12":["HSN-CN.A.1","HSN-CN.A.2"],"Algebra 2|4|13":["HSN-CN.A.1","HSN-CN.A.2"],"Algebra 2|4|14":["HSN-CN.A.1","HSN-CN.A.2"],"Algebra 2|4|15":["HSN-CN.A.2"],"Algebra 2|4|16":["HSA-REI.B.4.a","HSA-REI.B.4.b"],"Algebra 2|4|17":["HSA-REI.B.4.b","HSA-REI.D.11","HSN-CN.C.7"],"Algebra 2|4|18":["HSA-REI.B.4","HSN-CN.C.7"],"Algebra 2|4|19":["HSA-REI.B.4.b","HSN-CN.C.7"],"Algebra 2|4|20":["HSA-CED.A.4","HSA-REI.B.4","HSF-BF.A"],"Algebra 2|5|1":["HSF-LE.A.1.c","HSF-LE.A.2"],"Algebra 2|5|2":["HSA-SSE.A.1","HSF-LE.A.2","HSF-LE.B.5"],"Algebra 2|5|3":["HSF-LE.A.2","HSN-RN.A.1"],"Algebra 2|5|4":["HSA-SSE.A.1","HSA-SSE.B.3.c","HSF-LE.A.2"],"Algebra 2|5|5":["HSA-SSE.A","HSF-LE.A.1.a","HSF-LE.A.1.c"],"Algebra 2|5|6":["HSA-SSE.A.1","HSF-IF.C.8.b","HSF-LE.A.2","HSN-RN.A.1"],"Algebra 2|5|7":["HSA-SSE.A.1","HSA-SSE.B.3","HSF-LE.B.5","HSN-RN.A.1"],"Algebra 2|5|8":["HSF-BF.A.1.a"],"Algebra 2|5|9":["HSF-LE.A.4"],"Algebra 2|5|10":["HSA-SSE.B.3","HSF-BF.B.4.a","HSF-LE.A.4"],"Algebra 2|5|11":["HSF-BF.B.4.a","HSF-LE.A.4"],"Algebra 2|5|12":["HSF-IF.A.2","HSF-LE.B.5"],"Algebra 2|5|13":["HSA-SSE.A.1.b","HSF-IF.C.7","HSF-LE.A","HSF-LE.B.5"],"Algebra 2|5|14":["HSF-LE.A.4"],"Algebra 2|5|15":["HSA-REI.D.11","HSF-IF.C.7.e","HSF-LE.A.4","HSF-LE.B.5"],"Algebra 2|5|16":["HSA-REI.D.11","HSF-LE.A.4"],"Algebra 2|5|17":["HSF-IF.C","HSF-IF.C.7.e","HSF-LE.A.4"],"Algebra 2|5|18":["HSF-IF.B.4","HSF-LE.A.4"],"Algebra 2|6|1":["HSF-BF.B.3"],"Algebra 2|6|2":["HSF-BF.B.3","HSF-IF.A.2","HSF-IF.C.7.c"],"Algebra 2|6|3":["HSF-BF.B.3","HSF-IF.A.2","HSF-IF.C.9"],"Algebra 2|6|4":["HSF-BF.B.3"],"Algebra 2|6|5":["HSF-BF.B.3","HSF-IF.C"],"Algebra 2|6|6":["HSF-BF.B.3","HSF-IF.C.8"],"Algebra 2|6|7":["HSF-BF.A.1","HSF-BF.B.3","HSF-IF.C.8.a","HSS-ID.B.6.a"],"Algebra 2|6|8":["HSF-BF.B.3","HSF-IF.C.7.c","HSS-ID.B.6.a"],"Algebra 2|6|9":["HSF-BF.B.3"],"Algebra 2|6|10":["HSF-BF.A.1.b","HSF-IF.C"],"Algebra 2|6|11":["HSF-BF.B.3","HSF-IF.C.7.b"],"Algebra 2|6|12":["HSF-BF.B.3"],"Algebra 2|6|13":["HSF-BF.B.3","HSF-IF.C.7.a","HSG-GPE.A"],"Algebra 2|6|14":["HSF-BF.B.3","HSG-GPE.A","HSG-GPE.A.1"],"Algebra 2|6|15":["HSF-BF.A.1.b","HSF-BF.B.3","HSF-IF.B.4","HSF-LE.B","HSS-ID.B.6.a"],"Algebra 2|7|1":[],"Algebra 2|7|2":[],"Algebra 2|7|3":["HSF-TF.A","HSF-TF.A.1"],"Algebra 2|7|4":["HSF-TF.A","HSF-TF.A.1"],"Algebra 2|7|5":["HSF-TF.A","HSF-TF.A.2","HSF-TF.C.8"],"Algebra 2|7|6":["HSF-TF.A.2","HSF-TF.C.8"],"Algebra 2|7|7":["HSF-TF.B"],"Algebra 2|7|8":["HSF-IF.B.4","HSF-IF.C"],"Algebra 2|7|9":["HSF-IF.C.7","HSF-TF.A"],"Algebra 2|7|10":["HSF-TF.A.2"],"Algebra 2|7|11":["HSF-TF.A.2"],"Algebra 2|7|12":["HSF-IF.C.7","HSF-TF.A.2"],"Algebra 2|7|13":["HSF-TF.A.2"],"Algebra 2|7|14":["HSF-IF.C.7.e","HSF-TF.B.5"],"Algebra 2|7|15":["HSF-IF.C.7.e","HSF-TF.B"],"Algebra 2|7|16":["HSF-BF.B.3","HSF-IF.B.4","HSF-IF.C.7.e"],"Algebra 2|7|17":["HSF-IF.C.7.e","HSF-TF.B"],"Algebra 2|7|18":["HSF-BF.B.3","HSF-IF.C.7.e"],"Algebra 2|7|19":["HSF-IF.B.4","HSF-IF.C.7.e","HSF-TF.A.1","HSF-TF.B.5","HSN-Q.A.1"],"Algebra 2|7|20":["HSF-IF.C.7.e","HSF-TF.B","HSF-TF.B.5"],"Algebra 2|8|1":["HSS-IC.B.3","HSS-IC.B.6"],"Algebra 2|8|2":["HSS-IC.B.3","HSS-IC.B.6"],"Algebra 2|8|3":["HSS-IC.A.1","HSS-IC.B.3"],"Algebra 2|8|4":["HSS-ID.A.1","HSS-ID.A.2"],"Algebra 2|8|5":["HSS-ID.A.1","HSS-ID.A.2"],"Algebra 2|8|6":["HSG-GPE.B.7","HSS-ID.A.1","HSS-ID.A.4"],"Algebra 2|8|7":["HSS-ID.A.4"],"Algebra 2|8|8":["HSS-IC.A.2"],"Algebra 2|8|9":["HSS-IC.B.4"],"Algebra 2|8|10":["HSS-IC.B.4"],"Algebra 2|8|11":["HSS-IC.B.4"],"Algebra 2|8|12":["HSS-IC.B.3","HSS-IC.B.5","HSS-IC.B.6"],"Algebra 2|8|13":["HSS-IC.B.5","HSS-ID.A","HSS-ID.A.4"],"Algebra 2|8|14":["HSS-IC.B.5","HSS-ID.A.4"],"Algebra 2|8|15":["HSS-IC.B.5"],"Geometry|1|1":["HSG-CO.A.1","HSG-CO.D.12"],"Geometry|1|2":["HSG-CO.A.1","HSG-CO.D.12","HSG-CO.D.13"],"Geometry|1|3":["HSG-CO.A.1","HSG-CO.D.12"],"Geometry|1|4":["HSG-CO.D.12","HSG-CO.D.13"],"Geometry|1|5":["HSG-CO.D.12"],"Geometry|1|6":["HSG-CO.D.12","HSG-CO.D.13"],"Geometry|1|7":["HSG-CO.D.13"],"Geometry|1|8":["HSG-CO.A.1","HSG-CO.D.12","HSG-CO.D.13"],"Geometry|1|9":["HSG-CO.D.12","HSG-MG.A.3","HSN-Q.A.2","HSN-Q.A.3"],"Geometry|1|10":["HSG-CO.A.2","HSG-CO.A.4","HSG-CO.A.5"],"Geometry|1|11":["HSG-CO.A.2","HSG-CO.A.4","HSG-CO.A.5"],"Geometry|1|12":["HSG-CO.A.4"],"Geometry|1|13":["HSG-CO.A.1","HSG-CO.A.2","HSG-CO.A.5","HSN-Q.A.3"],"Geometry|1|14":["HSG-CO.A.4","HSN-Q.A.3"],"Geometry|1|15":["HSG-CO.A.2","HSG-CO.A.3"],"Geometry|1|16":["HSG-CO.A.3"],"Geometry|1|17":["HSG-CO.A.2","HSG-CO.A.5"],"Geometry|1|18":["HSG-CO.A.2","HSG-CO.A.5"],"Geometry|1|19":["HSG-CO.C.9"],"Geometry|1|20":["HSG-CO.A.1","HSG-CO.A.2","HSG-CO.C.9"],"Geometry|1|21":["HSG-CO.A.2","HSG-CO.C.10","HSG-CO.C.9"],"Geometry|1|22":["HSG-CO.D.12","HSG-CO.D.13"],"Geometry|2|1":["HSG-CO.A.5","HSG-CO.B.6"],"Geometry|2|2":["HSG-CO.B.6"],"Geometry|2|3":["HSG-CO.B.7"],"Geometry|2|4":["HSG-CO.A.1","HSG-CO.B.8","HSN-Q.A.3"],"Geometry|2|5":["HSG-CO.B.6"],"Geometry|2|6":["HSG-CO.B.8","HSG-CO.C.10"],"Geometry|2|7":["HSG-CO.B.8","HSG-CO.C.10","HSG-CO.C.11"],"Geometry|2|8":["HSG-CO.C.9"],"Geometry|2|9":["HSG-CO.B.8","HSG-CO.C.11"],"Geometry|2|10":["HSG-CO.C.11","HSG-MG.A.1","HSG-MG.A.3"],"Geometry|2|11":[],"Geometry|2|12":["HSG-CO.C.11"],"Geometry|2|13":["HSG-CO.C.11"],"Geometry|2|14":["HSG-CO.C.9"],"Geometry|2|15":["HSG-CO.C.11"],"Geometry|3|1":["HSG-CO.A.2","HSG-SRT.A.1","HSG-SRT.A.1.b"],"Geometry|3|2":["HSG-MG.A.3","HSN-Q.A.1"],"Geometry|3|3":["HSG-CO.A.2","HSG-SRT.A.1","HSG-SRT.A.1.b"],"Geometry|3|4":["HSG-SRT.A.1","HSG-SRT.A.1.a"],"Geometry|3|5":["HSG-CO.C.10","HSG-SRT.B.4"],"Geometry|3|6":["HSG-SRT.A.1.b","HSG-SRT.A.2","HSG-SRT.B.5"],"Geometry|3|7":["HSG-SRT.A.2"],"Geometry|3|8":["HSG-C.A.1","HSG-SRT.A.2"],"Geometry|3|9":["HSG-SRT.A.3"],"Geometry|3|10":[],"Geometry|3|11":["HSG-SRT.B.4","HSG-SRT.B.5"],"Geometry|3|12":["HSG-SRT.B.5","HSN-Q.A.1"],"Geometry|3|13":["HSG-SRT.B.5"],"Geometry|3|14":["HSA-CED.A.4","HSG-SRT.B.4"],"Geometry|3|15":["HSG-SRT.B.4"],"Geometry|3|16":["HSG-SRT.B.5"],"Geometry|3|17":["HSG-SRT.B.5","HSN-Q.A.3"],"Geometry|4|1":["HSG-MG.A.1","HSG-MG.A.3","HSG-SRT.B.5","HSN-Q.A.2"],"Geometry|4|2":["HSG-SRT.B.5","HSN-Q.A.3"],"Geometry|4|3":["HSG-SRT.B.5"],"Geometry|4|4":["HSG-SRT.C.6","HSN-Q.A.3"],"Geometry|4|5":["HSG-SRT.C.6"],"Geometry|4|6":["HSG-SRT.C.6"],"Geometry|4|7":["HSG-SRT.C","HSG-SRT.C.8","HSN-Q.A.2"],"Geometry|4|8":["HSG-SRT.C.7"],"Geometry|4|9":["HSA-CED.A.4","HSF-TF.C.8"],"Geometry|4|10":["HSG-SRT.C.6","HSG-SRT.C.8"],"Geometry|4|11":["HSG-SRT.C","HSG-SRT.C.8","HSN-Q.A.2"],"Geometry|4|12":["HSG-GMD.A.1","HSG-SRT.C","HSN-Q.A.2"],"Geometry|5|1":["HSG-GMD.B.4","HSG-MG.A.1"],"Geometry|5|2":["HSG-GMD.B.4"],"Geometry|5|3":["HSG-GMD.B.4"],"Geometry|5|4":["HSA-SSE.A.1.a"],"Geometry|5|5":["HSA-CED.A.2","HSF-IF.C.7.b","HSF-IF.C.9","HSG-MG.A.1"],"Geometry|5|6":["HSA-SSE.A.1.a","HSN-Q.A.1"],"Geometry|5|7":["HSA-CED.A.2","HSF-IF.C.7","HSF-IF.C.7.b","HSG-MG.A.1","HSG-MG.A.3","HSN-Q.A.1"],"Geometry|5|8":["HSG-GMD.B.4","HSG-MG.A.1","HSG-MG.A.3","HSN-Q.A.1"],"Geometry|5|9":["HSA-SSE.A.1.b","HSG-GMD.A.1","HSG-GMD.A.3","HSG-GMD.B.4"],"Geometry|5|10":["HSG-GMD.A.1","HSG-GMD.B.4","HSG-MG.A.1"],"Geometry|5|11":["HSG-GMD.A.3","HSG-GMD.B.4","HSG-SRT.C.8"],"Geometry|5|12":[],"Geometry|5|13":["HSG-GMD.A.1"],"Geometry|5|14":["HSG-GMD.A.3","HSG-MG.A.3"],"Geometry|5|15":["HSG-GMD.A.3","HSG-GMD.B.4"],"Geometry|5|16":["HSG-GMD.A.3","HSG-MG.A.1","HSG-MG.A.3"],"Geometry|5|17":["HSG-MG.A.2","HSN-Q.A.1"],"Geometry|5|18":["HSF-IF.C.7.b","HSG-MG.A.1","HSG-MG.A.3"],"Geometry|6|1":["HSG-CO.A.2","HSG-CO.A.5","HSG-CO.B"],"Geometry|6|2":["HSG-CO.A.2","HSG-CO.A.5"],"Geometry|6|3":["HSG-CO.A.2","HSG-CO.A.5","HSG-SRT.B.5"],"Geometry|6|4":["HSG-CO.A.1","HSG-GPE.A.1","HSG-GPE.B.4"],"Geometry|6|5":["HSA-SSE.A.2","HSA-SSE.B.3"],"Geometry|6|6":["HSA-SSE.B.3","HSG-GPE.A.1"],"Geometry|6|7":["HSG-GPE.B.4"],"Geometry|6|8":["HSA-SSE.A","HSA-SSE.B.3","HSG-GPE.A.2"],"Geometry|6|9":["HSA-SSE.A","HSA-SSE.A.1.a"],"Geometry|6|10":["HSG-GPE.B.4","HSG-GPE.B.5","HSN-Q.A.1"],"Geometry|6|11":["HSG-CO.A.2","HSG-GPE.B.5","HSN-Q.A.1"],"Geometry|6|12":["HSA-CED.A.2","HSA-CED.A.4","HSG-GPE.B.5"],"Geometry|6|13":["HSA-REI.C.7","HSG-GPE.B.5"],"Geometry|6|14":["HSG-C.A.2","HSG-GPE.B.4","HSG-GPE.B.5","HSG-GPE.B.7"],"Geometry|6|15":["HSA-SSE.A.1.a","HSG-CO.A.2","HSG-GPE.B.6"],"Geometry|6|16":["HSG-CO.C.10","HSG-GPE.B.4","HSG-GPE.B.6","HSN-Q.A.1"],"Geometry|6|17":["HSG-CO.C.10","HSG-GPE.B.4","HSG-GPE.B.5"],"Geometry|6|18":["HSG-GPE.A.1","HSG-GPE.B.4","HSG-GPE.B.5","HSG-GPE.B.7","HSG-MG.A.1"],"Geometry|7|1":["HSG-C.A.2","HSG-SRT.B.5"],"Geometry|7|2":["HSG-C.A.2","HSG-SRT.B.5"],"Geometry|7|3":["HSG-C.A.2"],"Geometry|7|4":["HSG-C.A.3"],"Geometry|7|5":["HSG-C.A.3","HSG-CO.C.10"],"Geometry|7|6":["HSG-CO.C.10","HSG-CO.C.9","HSG-SRT.B.5"],"Geometry|7|7":["HSG-C.A.3","HSG-CO.C.10"],"Geometry|7|8":["HSA-SSE.A.1.b","HSG-C.B","HSG-C.B.5","HSG-GMD.A.1"],"Geometry|7|9":["HSG-C.B"],"Geometry|7|10":["HSA-SSE.A.1.b","HSG-C.B.5"],"Geometry|7|11":["HSG-C.B.5"],"Geometry|7|12":["HSG-C.B.5"],"Geometry|7|13":["HSA-CED.A.2","HSA-SSE.A.1","HSG-C.B.5"],"Geometry|7|14":["HSG-C.A.2","HSG-C.A.3","HSG-C.B","HSG-MG.A.1","HSG-MG.A.3","HSG-SRT.C.8"],"Geometry|8|1":[],"Geometry|8|2":["HSS-CP.A.1"],"Geometry|8|3":["HSS-CP.A.1"],"Geometry|8|4":["HSS-CP.A.4","HSS-ID.B.5"],"Geometry|8|5":["HSS-CP.A.1"],"Geometry|8|6":["HSS-CP.B.7"],"Geometry|8|7":["HSS-CP.A.2","HSS-CP.A.4","HSS-CP.A.5"],"Geometry|8|8":["HSS-CP.A.3","HSS-CP.B.6"],"Geometry|8|9":["HSS-CP.A.4"],"Geometry|8|10":["HSS-CP.A.2","HSS-CP.A.3","HSS-CP.A.4","HSS-CP.A.5"],"Geometry|8|11":["HSS-CP.A.2","HSS-CP.A.3","HSS-CP.A.5","HSS-CP.B.6"]};
const LESSON_STANDARD_CATEGORIES = NEXUS_LESSON_CATALOG.LESSON_STANDARD_CATEGORIES;
function assessmentBell(){const parts=Object.fromEntries(partFmt.formatToParts(new Date()).map(p=>[p.type,p.value]));const seconds=+parts.hour*3600+ +parts.minute*60+ +parts.second;const day=parts.weekday;const current=state(day,seconds).current;const passing=schoolPassingTime(day,seconds);if(current)return {remaining:Math.max(0,current[2]*60-seconds),elapsed:seconds-current[1]*60,total:(current[2]-current[1])*60,status:'Assessment time remaining',phase:phases.findIndex(p=>seconds-current[1]*60<p[2]*60)};if(passing)return {remaining:passing.remaining,elapsed:2700,total:2700,status:'Passing time remaining',phase:3};const next=state(day,seconds).display;return {remaining:next?Math.max(0,next[1]*60-seconds):0,elapsed:0,total:2700,status:next?'Next period starts in':'No regular period',phase:0};}
window.nexusModeAPI={dualCatalog:()=>CATALOG,dualStandards:(course,number,lesson)=>{const u=CATALOG[course]?.find(u=>String(u.number)===String(number));const codes=new Set();for(const l of u?.lessons||[]){if(lesson!==null&&String(l.number)!==String(lesson))continue;const k=[course,number,l.number].join('|');for(const c of LESSON_STANDARD_CATEGORIES[k]?.Addressing||LESSON_STANDARD_CODES[k]||[])codes.add(c);}return [...codes].sort();},bell:assessmentBell,get:()=>({...classMode}),elapsed:modeElapsed,change:(next)=>{if(next.mode==='demo'||(classMode.mode==='demo'&&next.elapsed===0&&next.started===0))next.announcementRun=String(Date.now());Object.assign(classMode,next);scaleModePhases();try{localStorage.setItem(modeKey,JSON.stringify(classMode));}catch(e){}update();window.dispatchEvent(new Event('nexus-mode-change'));},unit:()=>{const course=$('course-select').value,number=$('unit-select').value;const unit=CATALOG[course]?.find(u=>String(u.number)===number);const codes=new Set();for(const l of unit?.lessons||[]){const k=[course,number,l.number].join('|');const mapped=source==='ilc'?(ILC_PUBLIC_MAP[k]||k):k;for(const c of LESSON_STANDARD_CATEGORIES[mapped]?.Addressing||LESSON_STANDARD_CODES[mapped]||[])codes.add(c);}return {course,number,title:unit?.title||'',lessons:(unit?.lessons||[]).map(l=>({number:l.number,title:l.title})),codes:[...codes].sort()};}};
window.addEventListener('storage',e=>{if(e.key===modeKey&&e.newValue){try{classMode=JSON.parse(e.newValue);scaleModePhases();update();window.dispatchEvent(new Event('nexus-mode-change'));}catch(err){}}});
function lessonContentKey(id){
 return source==='ilc' ? ILC_PUBLIC_MAP[id] || id : id;
}
function lessonStandardsCategories(id){
 const lessonKey=lessonContentKey(id);
 return LESSON_STANDARD_CATEGORIES[lessonKey]||{Addressing:LESSON_STANDARD_CODES[lessonKey]||[]};
}
window.getCurrentLessonStandards=()=>{
 if(classMode.mode==='assessment'){const u=window.nexusModeAPI.unit();return {course:u.course+' · Unit '+u.number,categories:{Addressing:u.codes}};} 
 return {course:$('course-select')?.value||'Lesson',categories:lessonStandardsCategories(key())};
};
function updateObjectiveLabel(){
 const label=$('objective-label'),course=$('course-select')?.value;if(!label)return;
 label.replaceChildren();
 if(course){
  label.append(document.createTextNode(course));
  label.append(document.createElement('br'));
 }
 if(websiteTheme==='adventSnow'){
  const initial=document.createElement('span');
  initial.className='objective-snow-initial';
  initial.textContent='O';
  label.append(initial,'bjective ');
 }else label.append('Objective ');
 label.title='What students will demonstrate by the end of the lesson.';
}

function updateLessonPickerPreview(){
 const picker=$('lesson-select')?.closest('.lesson-picker');if(!picker||!selectedLesson)return;let preview=$('lesson-picker-preview');if(!preview){preview=document.createElement('section');preview.id='lesson-picker-preview';preview.setAttribute('aria-label','Selected lesson preview');preview.setAttribute('aria-live','polite');picker.insertAdjacentElement('afterend',preview);}
 preview.replaceChildren();const title=document.createElement('strong');title.textContent=$('course-select').value+' · Unit '+$('unit-select').value+' · Lesson '+selectedLesson.number+': '+selectedLesson.title;preview.append(title);const goal=document.createElement('p');goal.textContent=lessonObjective();preview.append(goal);
 const lessonKey=source==='ilc'?ILC_PUBLIC_MAP[key()]:key();const content=typeof CONTENT_ONLY!=='undefined'?CONTENT_ONLY[lessonKey]:null;const links=document.createElement('div');links.className='lesson-preview-sections';
 for(const [section,label] of [['summary','Lesson Overview'],['activity','Activity & Synthesis'],['practice','Apply & Extend'],['cooldown','Lesson Closure']]){const b=document.createElement('button');b.type='button';b.textContent=label;const available=!!content?.[section];b.title=available?'Preview '+label:'No separate embedded section; open to view available source options';b.dataset.available=String(available);if(!available)b.textContent+=' · Source options';b.onclick=()=>{openSection(section);preview.querySelectorAll('button').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));};b.setAttribute('aria-pressed',String(activeSection===section));links.append(b);}preview.append(links);
 const note=document.createElement('small');note.textContent='Choose a section to preview it on the page. Done closes this menu.';preview.append(note);
}
function selectLesson(){if($('framing-dialog').open)closeFramingDialog();const unit=CATALOG[$('course-select').value].find(u=>String(u.number)===$('unit-select').value);selectedLesson=unit.lessons.find(l=>String(l.number)===$('lesson-select').value);updateObjectiveLabel();refreshWorkbookPages();updateWorkbookReferences();$('ilc-sign-in').hidden=source!=='ilc';const saved=settings();$('objective-text').textContent=lessonObjective();applyLessonTextScale();$('objective-input').value=savedObjective();$('objective-input').placeholder=lessonObjective();fields.forEach(([id])=>$('url-'+id).value=saved[id]||'');$('setup-message').textContent='';syncPopupObjectives();positionPresentationMenu();updateInstructionalRoutine();updateOverviewVocabulary();updateObjectiveVocabulary();updateConceptualFocus();openSection('summary');floatingPagePosition=null;syncFloatingWorkbookPage();updateLessonPickerPreview();}

let contentFitObserver=null,contentFitCleanup=null;
let materialTextScale=1;
try{const saved=JSON.parse(localStorage.getItem(lessonSpacingKey)||'null');if([1,1.15,1.3].includes(saved?.size))materialTextScale=saved.size;}catch(e){}
const materialFontSizes=new WeakMap();
function applyMaterialTextScale(doc){
 if(!doc?.body)return;
 doc.documentElement.style.zoom='1';doc.body.style.zoom='1';
 let fonts=materialFontSizes.get(doc);
 if(!fonts){fonts=new Map();materialFontSizes.set(doc,fonts);}
 // Snapshot all original sizes before changing any ancestor's inherited font.
 const view=doc.defaultView;
 const candidates=Array.from(doc.body.querySelectorAll('p,li,td,th,h1,h2,h3,h4,h5,h6,span,strong,em,b,i,label,div')).filter(el=>!el.closest('svg,math,mjx-container,button,mark,script,style,footer,.credit')&&Array.from(el.childNodes).some(n=>n.nodeType===3&&n.textContent.trim()));
 const additions=candidates.filter(el=>!fonts.has(el)).map(el=>[el,parseFloat(view.getComputedStyle(el).fontSize)||16]);
 for(const [el,size]of additions)fonts.set(el,size);
 const popupText=!!doc.body;
 for(const [el,size]of fonts){if(!el.isConnected)continue;
  const heading=el.closest('h1,h2,h3,h4,h5,h6');
  el.style.setProperty('font-size',((popupText&&!heading?20:size)*materialTextScale)+'px','important');
  if(popupText&&!heading)el.style.setProperty('font-family',selectedPopoutFont(),'important');
  else if(el.dataset.popoutTextFont==='true')el.style.removeProperty('font-family');
  if(popupText&&!heading)el.dataset.popoutTextFont='true';else delete el.dataset.popoutTextFont;
 }
 // The credit stays a caption instead of inheriting the lesson's font size.
 if(popupText)doc.querySelectorAll('footer.credit,footer.credit *').forEach(el=>{el.style.setProperty('font-size','12px','important');});
}
function applyLessonTextScale(){
 requestAnimationFrame(()=>renderAnchoredInk(document));
 const selectors='#materials-dialog .material-popup-objective,#materials-dialog .workbook-page-nav,#materials-dialog .empty-view,#materials-dialog .ilc-version-note,#materials-dialog .ilc-material-options';
 document.querySelectorAll(selectors).forEach(el=>{
  if(!el.dataset.baseFontSize)el.dataset.baseFontSize=getComputedStyle(el).fontSize;
  const base=parseFloat(el.dataset.baseFontSize)||16;el.style.fontSize=(base*materialTextScale)+'px';
 });
}
function syncHiddenScrollbarStyle(doc){
 if(!doc?.head||doc.getElementById('hidden-scrollbar-style'))return;
 const style=doc.createElement('style');
 style.id='hidden-scrollbar-style';
 style.textContent='html,*{scrollbar-width:none!important;-ms-overflow-style:none!important}\n*::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}\nhtml{scroll-behavior:smooth}\n@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}\n\n:where(html,body,.lesson,#lesson-flow-pane,#compact-navigation-rail,#presentation-toolbar,\n.rail-text-options,.heading-controls-panel,.table-scroll,.practice-answer-layout>details,\n#framing-dialog-content,.objective-vocabulary-terms,#vocabulary-dialog-definition,\n.student-tools-body,.solution-body,.ld-body,#notes-sheet,.empty-view){\n -webkit-overflow-scrolling:touch;\n overscroll-behavior:auto;\n}\nhtml{scroll-behavior:smooth}\n@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}\n';
 doc.head.appendChild(style);
}
function syncPopoutLessonFont(doc){
 if(!doc?.head)return;
 syncHiddenScrollbarStyle(doc);
 let style=doc.getElementById('popout-lesson-font');
 if(!style){style=doc.createElement('style');style.id='popout-lesson-font';doc.head.appendChild(style);}
 style.textContent=popoutLessonCSS();
 applyMaterialTextScale(doc);
}
function placeLessonHeadingNumbers(doc){
 for(const group of doc.querySelectorAll('.im-c-card-heading__main')){
  const ordinal=group.querySelector('.im-c-card-heading__ordinal-title');
  const heading=group.querySelector('.im-c-card-heading__title');
  if(!heading||!ordinal||heading.contains(ordinal)||!/^\d+\.\d+\.?$/.test(ordinal.textContent.trim()))continue;
  const prefix=doc.createElement('span');
  prefix.className='lesson-heading-number';
  prefix.textContent=ordinal.textContent.trim()+' ';
  prefix.style.setProperty('font-size','inherit','important');
  prefix.style.whiteSpace='nowrap';
  heading.prepend(prefix);
  ordinal.remove();
 }
 for(const heading of doc.querySelectorAll('.im-c-problem__heading-title')){
  heading.querySelectorAll('.lesson-heading-number').forEach(prefix=>prefix.remove());
  const item=heading.closest('li');
  if(item?.parentElement?.tagName==='OL')item.style.setProperty('list-style','none','important');
 }

}
function groupProblemQuestionsInThemeCards(doc){
 if(!doc.getElementById('combined-problem-question-card-style')){
  const style=doc.createElement('style');style.id='combined-problem-question-card-style';style.textContent=`
   .problem-question-card{box-sizing:border-box;min-width:0;background:var(--site-tint,#e3f2e8);color:var(--site-ink,#173c4b);border-left:5px solid var(--site-accent,#2b6045);border-radius:7px;padding:10px 14px;margin:0 0 12px}
   .problem-question-card>.im-c-problem__heading{margin:0 0 8px!important;padding:0!important}
   .problem-question-card .im-c-problem__heading-title{background:transparent!important;border:0!important;border-radius:0!important;padding:0!important;margin:0!important;min-height:0!important}
   .problem-question-card>[data-context="problem-statement"]{margin:0!important;padding:0!important}
   .problem-question-card>[data-context="problem-statement"] p:first-child{margin-top:0!important}
   .problem-question-card>[data-context="problem-statement"] p:last-child{margin-bottom:0!important}
   .problem-question-card img,.problem-question-card svg{max-width:100%}
   .practice-answer-layout>.problem-question-card{margin:0}
   .im-c-card--problem>.practice-answer-layout{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;align-items:start!important;gap:clamp(8px,2vw,20px)!important}
   .im-c-card--problem>.practice-answer-layout>.problem-question-card{grid-column:1!important;grid-row:1!important}
   .im-c-card--problem>.practice-answer-layout>details.teacher-answers{grid-column:2!important;grid-row:1!important}
   .im-c-card--problem>.problem-question-card{width:calc(50% - 10px)}
   @media(max-width:650px){.im-c-card--problem>.practice-answer-layout{grid-template-columns:minmax(0,1fr)!important}.im-c-card--problem>.practice-answer-layout>details.teacher-answers{grid-column:1!important;grid-row:2!important}.im-c-card--problem>.problem-question-card{width:100%}}

  `;doc.head.append(style);
 }
 for(const card of doc.querySelectorAll('.im-c-card--problem')){
  if(card.querySelector('.problem-question-card'))continue;
  const heading=card.querySelector('.im-c-problem__heading'),statement=card.querySelector('[data-context="problem-statement"]');
  if(!heading||!statement)continue;
  const panel=doc.createElement('div');panel.className='problem-question-card';
  statement.before(panel);panel.append(heading,statement);
 }
}
function halfWidthLessonSections(doc){
 if(!doc.getElementById('half-width-lesson-sections')){
  const style=doc.createElement('style');style.id='half-width-lesson-sections';style.textContent=`
   .lesson .practice-answer-layout,.lesson .section-question-grid{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;align-items:start;gap:clamp(8px,2vw,20px)}
   .lesson .practice-answer-layout>:first-child,.lesson .section-question-grid>.section-question-card{grid-column:1;grid-row:1;min-width:0}
   .lesson .practice-answer-layout>details.teacher-answers{grid-column:2;grid-row:1}
   .lesson .section-question-card{background:var(--site-tint,#e3f2e8);border-left:5px solid var(--site-accent,#2b6045);border-radius:7px;padding:10px 14px;box-sizing:border-box;overflow-wrap:anywhere}
   .lesson .section-question-card>.py-8{padding:0!important}
   .lesson .section-question-card p:first-child{margin-top:0!important}
   @media(max-width:650px){.lesson .practice-answer-layout,.lesson .section-question-grid{grid-template-columns:minmax(0,1fr)!important}.lesson .practice-answer-layout>details.teacher-answers{grid-column:1;grid-row:2}}
  `;doc.head.append(style);
 }
 for(const card of doc.querySelectorAll('.im-c-card--lesson')){
  const layout=card.querySelector(':scope>.practice-answer-layout');
  if(layout){layout.firstElementChild?.classList.add('section-question-card');continue;}
  if(card.querySelector(':scope>.section-question-grid'))continue;
  const question=Array.from(card.children).filter(el=>!el.matches('.im-c-card-heading,h1,h2,details.teacher-answers,.heading-controls-menu,style,script'));
  if(!question.length)continue;
  const grid=doc.createElement('div');grid.className='section-question-grid';const panel=doc.createElement('div');panel.className='section-question-card';question[0].before(grid);grid.append(panel);panel.append(...question);
 }
}
function installResizableLessonSplits(doc){
 if(!doc.getElementById('resizable-lesson-split-style')){
  const style=doc.createElement('style');style.id='resizable-lesson-split-style';style.textContent=`
   html body main.lesson .lesson-resizable-split.practice-answer-layout,
   html body main.lesson .lesson-resizable-split.section-question-grid{display:grid!important;grid-template-columns:minmax(0,var(--lesson-left-share,calc(50% - 10px))) 20px minmax(0,1fr)!important;gap:0!important;align-items:start!important}
   html body main.lesson .lesson-resizable-split>:first-child{grid-column:1!important;grid-row:1!important;min-width:0!important;width:auto!important}
   html body main.lesson .lesson-resizable-split>details.teacher-answers{grid-column:3!important;grid-row:1!important;min-width:0!important}
   .lesson-split-divider{grid-column:2!important;grid-row:1!important;align-self:stretch!important;position:relative;min-height:100px;cursor:col-resize;touch-action:none;outline:none;background:transparent}
   .lesson-split-divider::after{content:'';position:absolute;left:8px;top:12px;bottom:12px;width:4px;min-height:40px;border-radius:4px;background:var(--site-border,#91b7d1);opacity:.65}
   .lesson-split-divider:hover::after,.lesson-split-divider:focus-visible::after,.lesson-split-divider.is-dragging::after{background:var(--site-accent,#135e68);opacity:1}
   .lesson-resizable-split.is-resizing{user-select:none!important}
   /* Reserve a second track only when the lesson actually has an answer panel. */
   html body main.lesson :is(.lesson-resizable-split,.section-question-grid,.practice-answer-layout):not(:has(>details.teacher-answers)){
    grid-template-columns:minmax(0,1fr)!important;gap:0!important;
   }
   html body main.lesson :is(.lesson-resizable-split,.section-question-grid,.practice-answer-layout):not(:has(>details.teacher-answers))>.lesson-split-divider{display:none!important}
   html body main.lesson :is(.lesson-resizable-split,.section-question-grid,.practice-answer-layout):not(:has(>details.teacher-answers))>.section-question-card{
    grid-column:1/-1!important;width:100%!important;max-width:none!important;
   }
   @media(max-width:650px){html body main.lesson .lesson-resizable-split.practice-answer-layout,html body main.lesson .lesson-resizable-split.section-question-grid{grid-template-columns:minmax(0,1fr)!important;gap:12px!important}.lesson-split-divider{display:none!important}html body main.lesson .lesson-resizable-split>details.teacher-answers{grid-column:1!important;grid-row:2!important}}
  `;doc.head.append(style);
 }
 for(const layout of doc.querySelectorAll('.practice-answer-layout,.section-question-grid')){
  if(layout.querySelector(':scope>.lesson-split-divider'))continue;
  layout.classList.add('lesson-resizable-split');
  const divider=doc.createElement('div');divider.className='lesson-split-divider';divider.tabIndex=0;divider.setAttribute('role','separator');divider.setAttribute('aria-orientation','vertical');divider.setAttribute('aria-label','Resize question and answer columns');divider.setAttribute('aria-valuemin','20');divider.setAttribute('aria-valuemax','80');divider.setAttribute('aria-valuenow','50');divider.title='Drag to resize columns. Double-click to reset to equal widths.';
  layout.firstElementChild.after(divider);let dragging=null,share=50;
  const resize=value=>{share=Math.max(20,Math.min(80,value));layout.style.setProperty('--lesson-left-share','calc('+share+'% - '+(20*share/100)+'px)');divider.setAttribute('aria-valuenow',String(Math.round(share)));window.dispatchEvent(new Event('nexus-illustrated-layout'));};
  divider.addEventListener('pointerdown',event=>{if(event.pointerType==='mouse'&&event.button!==0)return;dragging=event.pointerId;divider.setPointerCapture(event.pointerId);divider.classList.add('is-dragging');layout.classList.add('is-resizing');event.preventDefault();event.stopPropagation();},true);
  divider.addEventListener('pointermove',event=>{if(dragging!==event.pointerId)return;const rect=layout.getBoundingClientRect();resize((event.clientX-rect.left-10)/Math.max(1,rect.width-20)*100);event.preventDefault();event.stopPropagation();},true);
  const finish=()=>{dragging=null;divider.classList.remove('is-dragging');layout.classList.remove('is-resizing');};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])divider.addEventListener(type,finish);
  divider.addEventListener('dblclick',event=>{resize(50);event.preventDefault();});
  divider.addEventListener('keydown',event=>{const step=event.shiftKey?10:2;if(event.key==='ArrowLeft')resize(share-step);else if(event.key==='ArrowRight')resize(share+step);else if(event.key==='Home')resize(20);else if(event.key==='End')resize(80);else if(event.key==='Enter')resize(50);else return;event.preventDefault();});
 }
}
function installLessonAnswerControls(doc){
 const cards=doc.querySelectorAll('.im-c-card--problem,.native-cooldown,.im-c-card--lesson');
 if(!cards.length)return;
 if(!doc.getElementById('practice-answer-layout')){
  const style=doc.createElement('style');
  style.id='practice-answer-layout';
  style.textContent=`
   .lesson :is(.im-c-problem__heading-title,.native-cooldown>h2,.im-c-card-heading__title):has(>.practice-answer-toggle){display:flex;align-items:center;gap:.4em;text-wrap:wrap!important}
   .practice-answer-toggle{box-sizing:border-box;height:44px;max-height:44px;order:2;margin-inline-start:auto;flex:none;padding:5px 10px;min-height:44px;min-width:44px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--site-accent,#377fa9);border-radius:6px;background:var(--site-tint,#edf5ff);color:var(--site-ink,#173c5b);font:700 14px Arial,sans-serif;cursor:pointer}
   .practice-answer-toggle[aria-expanded="true"]{background:var(--site-accent,#377fa9);color:white}
   .practice-answer-layout.is-open{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start;gap:clamp(8px,2vw,20px)}
   .practice-answer-layout>*{min-width:0;overflow-wrap:anywhere}
   .practice-answer-layout>details{margin:0;overflow:auto}
   .practice-answer-layout>details[hidden],.practice-answer-layout>details>summary{display:none!important}
  `;
  doc.head.appendChild(style);
 }
 cards.forEach((card,index)=>{
  const cooldown=card.matches('.native-cooldown');
  const practice=card.matches('.im-c-card--problem');
  const heading=card.querySelector(cooldown?':scope > h2':practice?'.im-c-problem__heading-title':':scope > .im-c-card-heading .im-c-card-heading__title');
  const answer=card.querySelector(':scope > details.teacher-answers');
  if(!heading||!answer?.querySelector('.teacher-answer-content')||heading.querySelector('.practice-answer-toggle'))return;
  let statement=card.querySelector(practice?':scope > [data-context="problem-statement"]':':scope > .im-c-card__inside-spacing');
  if(cooldown){
   const question=[];
   for(let node=heading.nextElementSibling;node&&node!==answer;node=node.nextElementSibling)question.push(node);
   if(!question.length)return;
   statement=doc.createElement('div');
   question[0].before(statement);
   statement.append(...question);
  }
  if(!statement)return;
  const layout=doc.createElement('div');
  layout.className='practice-answer-layout';
  statement.before(layout);
  layout.append(statement,answer);
  const button=doc.createElement('button');
  button.type='button';
  button.className='practice-answer-toggle';
  answer.id ||= 'lesson-answer-'+(index+1);
  button.setAttribute('aria-controls',answer.id);
  function setExpanded(expanded){
   button.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'+(expanded?'<path d="m3 3 18 18"/>':'')+'</svg>';
   button.setAttribute('aria-label',expanded?'Hide secondary view':'Show secondary view');
   button.title='Toggle view';
   button.setAttribute('aria-expanded',String(expanded));
  }
  setExpanded(false);
  answer.hidden=true;
  answer.open=false;
  button.addEventListener('click',()=>showOrganizedPassageWork({card,worked:false,trigger:button}));
  heading.append(button);
 });
}
const SUMMING_UP_PROBLEM_STEPS={"1":"<h3>Step-by-step solution</h3><ol><li>Identify the first term: <strong>a = 500</strong> views.</li><li>Convert the increase to a factor: <strong>r = 1 + 0.15 = 1.15</strong>.</li><li>Count all days: the first day plus 6 more days gives <strong>n = 7</strong>.</li><li>Use S<sub>n</sub> = a(r<sup>n</sup> \u2212 1)/(r \u2212 1).</li><li>Substitute: S<sub>7</sub> = 500(1.15<sup>7</sup> \u2212 1)/0.15 = 5,533.3996015625.</li><li>Round and interpret: <strong>approximately 5,533 views</strong> in the first week.</li></ol>","2":"<h3>Step-by-step solution</h3><ol><li>Identify <strong>a = 10</strong> and <strong>r = 0.25</strong>.</li><li>Multiply by 0.25 to obtain the first four terms: <strong>10, 2.5, 0.625, 0.15625</strong>.</li><li>For the sum of the first 17 terms, use <strong>n = 17</strong>.</li><li>Use S<sub>n</sub> = a(1 \u2212 r<sup>n</sup>)/(1 \u2212 r).</li><li>Substitute: S<sub>17</sub> = 10(1 \u2212 0.25<sup>17</sup>)/0.75.</li><li>Evaluate: <strong>S<sub>17</sub> \u2248 13.3333333326</strong>, or about <strong>13.33</strong>. The finite sum is slightly less than 13\u2153.</li></ol>","3":"<h3>Step-by-step solution</h3><ol><li>First day: <strong>a = 8,000 yards</strong>.</li><li>A decrease of 5% means 95% remains: <strong>r = 1 \u2212 0.05 = 0.95</strong>.</li><li>Day 2: 8,000(0.95) = <strong>7,600 yards</strong>. Day 3: 7,600(0.95) = <strong>7,220 yards</strong>.</li><li>Two weeks means <strong>n = 14 days</strong>, including the first day.</li><li>Add all daily distances with S<sub>14</sub> = 8,000(1 \u2212 0.95<sup>14</sup>)/(1 \u2212 0.95).</li><li>Evaluate and round: <strong>approximately 81,972 total yards</strong>.</li></ol>","4":"<h3>Step-by-step solution</h3><ol><li>Use the Factor Theorem: <strong>(x + 1) is a factor exactly when P(\u22121) = 0</strong>.</li><li>Choice A: f(\u22121) = \u22121 + 2 + 5 \u2212 6 = <strong>0</strong>. Include A.</li><li>Choice B: g(\u22121) = \u22121 + 7 + 6 = <strong>12</strong>. Exclude B.</li><li>Choice C: h(\u22121) = \u22121 \u2212 2 + 5 + 6 = <strong>8</strong>. Exclude C.</li><li>Choice D: j(\u22121) = \u22121 + 7 \u2212 6 = <strong>0</strong>. Include D.</li><li>Choice E: k(\u22121) = 1 \u2212 1 = <strong>0</strong>. Include E.</li><li>The correct choices are <strong>A, D, and E</strong>.</li></ol>","5":"<h3>Step-by-step solution</h3><ol><li>Start with c(x) = (0.65 + 0.15x)/x, where x &gt; 0 is the trip distance.</li><li>Divide both numerator terms by x: <strong>c(x) = 0.65/x + 0.15</strong>.</li><li>As x grows, the fixed quantity 0.65 is divided among more miles, so <strong>0.65/x approaches 0</strong>.</li><li>Therefore c(x) approaches <strong>0.15</strong>; the horizontal asymptote is <strong>y = 0.15</strong>.</li><li>Interpret the result: the average gas cost approaches <strong>$0.15 per mile (15 cents per mile)</strong> from above. It does not approach zero.</li></ol>","6":"<h3>Step-by-step solution</h3><ol><li>To prevent x = 2 from being a solution, choose a denominator that becomes zero at x = 2.</li><li>Use <strong>x \u2212 2</strong> as that denominator.</li><li>One possible rational equation is <strong>1/(x \u2212 2) = 1</strong>.</li><li>State the domain restriction: <strong>x \u2260 2</strong>, because division by zero is undefined.</li><li>Solve where defined: 1 = x \u2212 2, so <strong>x = 3</strong>. Check: 1/(3 \u2212 2) = 1.</li><li>This is a valid example: it has solution 3 and <strong>cannot have solution 2</strong>. Other examples are possible.</li></ol>","7":"<h3>Step-by-step solution</h3><ol><li>An identity must hold for <strong>every value in its domain</strong>. Matching at two inputs is not enough.</li><li>The proposed equality is <strong>(x + 1)<sup>3</sup> = x<sup>3</sup> + 1</strong>.</li><li>Check the given inputs: at x = 0, both sides equal 1; at x = \u22121, both sides equal 0.</li><li>Test another input, x = 1: left side = (1 + 1)<sup>3</sup> = <strong>8</strong>; right side = 1<sup>3</sup> + 1 = <strong>2</strong>.</li><li>Since 8 \u2260 2, <strong>the equation is not an identity</strong>. A single counterexample disproves it.</li><li>Expansion confirms why: (x + 1)<sup>3</sup> = x<sup>3</sup> + 3x<sup>2</sup> + 3x + 1. The missing terms 3x<sup>2</sup> + 3x equal zero only when x = 0 or x = \u22121.</li></ol>"};
window.getPracticeGameSection=()=>activeSection;
window.nexusShowLessonOverview=()=>{if(activeSection!=='summary')openSection('summary');};
window.getSelectedPhaseName=()=>({summary:"Lesson Overview",activity:"Activity and Synthesis",practice:"Apply and Extend",cooldown:"Lesson Closure"}[activeSection]||"Lesson Overview");
function installProblemStepByStepControls(doc){
 for(const card of doc.querySelectorAll('.im-c-card--problem')){
  const statement=card.querySelector('[data-context="problem-statement"]'),text=statement?.textContent||'';
  const lessonKey=source==='ilc'?(ILC_PUBLIC_MAP[key()]||key()):key();
  if(lessonKey!=='Algebra 2|3|10')continue;
  const number=card.querySelector('.im-c-problem__heading-title')?.textContent.match(/Problem\s+(\d+)/i)?.[1];
  const stepMarkup=SUMMING_UP_PROBLEM_STEPS[number];if(!stepMarkup)continue;
  const heading=card.querySelector('.im-c-problem__heading-title'),eye=heading?.querySelector('.practice-answer-toggle'),answer=card.querySelector('details.teacher-answers'),original=answer?.querySelector('.teacher-answer-content');
  if(!heading||!eye||!answer||!original||heading.querySelector('.problem-steps-toggle'))continue;
  const button=doc.createElement('button');button.type='button';button.className='problem-steps-toggle';button.title='Step-by-step solution';button.setAttribute('aria-label','Show step-by-step solution');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls',answer.id);
  button.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 5h13M8 12h13M8 19h13"/><text x="1" y="7" font-size="7" fill="currentColor" stroke="none">1</text><text x="1" y="14" font-size="7" fill="currentColor" stroke="none">2</text><text x="1" y="21" font-size="7" fill="currentColor" stroke="none">3</text></svg>';
  heading.insertBefore(button,eye);eye.style.marginInlineStart='0';
  const steps=doc.createElement('section');steps.className='problem-step-by-step';steps.hidden=true;
  steps.innerHTML=stepMarkup;
  answer.append(steps);
  button.addEventListener('click',()=>showOrganizedPassageWork({card,worked:true,trigger:button}));
 }
 if(!doc.getElementById('problem-steps-control-style')){const style=doc.createElement('style');style.id='problem-steps-control-style';style.textContent='.problem-steps-toggle{order:2;display:inline-flex;align-items:center;justify-content:center;flex:none;width:44px;height:44px;padding:5px;margin-inline-start:auto;border:1px solid var(--site-accent,#135e68);border-radius:6px;background:var(--site-tint,#e1f5ef);color:var(--site-ink,#043353);cursor:pointer}.problem-steps-toggle[aria-expanded="true"]{border-width:2px}.problem-step-by-step[hidden]{display:none!important}.problem-step-by-step h3{font:700 22px Arial,sans-serif}.problem-step-by-step li{margin:0 0 12px}.problem-step-by-step p{margin:8px 0}.problem-step-by-step{overflow-wrap:anywhere}';doc.head.append(style);}
}
const COOLDOWN_DETAILED_STEPS={"Algebra 2|3|10":["Identify the initial daily views: <strong>a = 25,000</strong>.","A 23% daily increase means the common ratio is <strong>r = 1.23</strong>.","Two weeks contains <strong>14 days</strong>, including the first day, so n = 14.","Use S<sub>n</sub> = a(r<sup>n</sup> \u2212 1)/(r \u2212 1).","Substitute: S<sub>14</sub> = 25,000(1.23<sup>14</sup> \u2212 1)/0.23.","Evaluate: S<sub>14</sub> \u2248 1,863,199.1073.","Round to whole views: <strong>approximately 1,863,199 views</strong> over the two weeks."],"Algebra 2|3|11":["Convert the percent correctly: <strong>3% = 0.03</strong>. Lin used 1.3, which represents <strong>30%</strong> growth, not 3%.","The correct annual growth factor is <strong>r = 1.03</strong>.","Correct Lin\u2019s displayed 30-term sum: <strong>S = 100(1.03<sup>30</sup> \u2212 1)/(1.03 \u2212 1)</strong>.","Calculate: <strong>S \u2248 $4,757.54</strong>. This is the answer supplied in the archived teacher solution.","<strong>Check the timing:</strong> that sum includes terms 100, 100(1.03), \u2026, 100(1.03)<sup>29</sup>. It represents the balance immediately after the 30th start-of-year deposit, before that year\u2019s interest.","If \u201cover 30 years\u201d means <strong>after the interest at the end of year 30</strong>, every start-of-year deposit has earned at least one year of interest. Multiply the previous sum by 1.03: <strong>$4,900.27</strong>. State which time point you are using."]};
function installCooldownStepByStepControls(doc){
 for(const card of doc.querySelectorAll('.native-cooldown')){
  const heading=card.querySelector(':scope>h2'),eye=heading?.querySelector('.practice-answer-toggle'),answer=card.querySelector('details.teacher-answers'),original=answer?.querySelector('.teacher-answer-content');
  const toolbar=card.querySelector('.closure-card-controls');if(!eye||!answer||!original||!toolbar||toolbar.querySelector('.cooldown-steps-toggle'))continue;
  const button=doc.createElement('button');button.type='button';button.className='problem-steps-toggle cooldown-steps-toggle';button.title='Step-by-step / worked explanation';button.setAttribute('aria-label','Show step-by-step worked explanation');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls',answer.id);
  button.style.marginInlineStart='0';button.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 5h13M8 12h13M8 19h13"/><text x="1" y="7" font-size="7" fill="currentColor" stroke="none">1</text><text x="1" y="14" font-size="7" fill="currentColor" stroke="none">2</text><text x="1" y="21" font-size="7" fill="currentColor" stroke="none">3</text></svg>';toolbar.prepend(button);
  const steps=doc.createElement('section');steps.className='problem-step-by-step cooldown-step-by-step';steps.hidden=true;
  const title=doc.createElement('h3');title.textContent='Solution';steps.append(title);
  const lessonKey=source==='ilc'?(ILC_PUBLIC_MAP[key()]||key()):key();const detailed=COOLDOWN_DETAILED_STEPS[lessonKey];
  if(detailed){const list=doc.createElement('ol');for(const value of detailed){const item=doc.createElement('li');item.innerHTML=value;list.append(item);}steps.append(list);}
  else{
   const copy=original.cloneNode(true);copy.removeAttribute('id');copy.hidden=false;copy.classList.remove('teacher-answer-content');steps.append(copy);
   if(original.textContent.trim().length<180){const note=doc.createElement('p');note.style.cssText='font:14px/1.4 Arial,sans-serif;margin-top:12px';note.textContent='The saved teacher answer is brief; additional intermediate steps are not included in the source.';steps.append(note);}
  }
  answer.append(steps);
  button.addEventListener('click',()=>showOrganizedPassageWork({card,worked:true,trigger:button}));

 }
}
function detailedWorkedStepsForCard(card){
 if(/Breakthrough Artist\?/i.test(card.textContent))return ["<strong>Find the daily multiplier.</strong> A 12% decrease leaves 100% \u2212 12% = 88% of the previous day\u2019s views, so r = 0.88.", "<strong>Identify day 1 of the new-view sequence.</strong> The first week already contributed 400,000 views. The following day contributes a = 13,000 new views.", "<strong>Calculate day 2.</strong> Multiply by 0.88: 13,000 \u00d7 0.88 = <strong>11,440 views</strong>.", "<strong>Calculate day 3.</strong> Multiply again: 11,440 \u00d7 0.88 = 10,067.2 \u2248 <strong>10,067 views</strong>.", "<strong>Calculate day 4.</strong> Keep the unrounded value: 10,067.2 \u00d7 0.88 = 8,859.136 \u2248 <strong>8,859 views</strong>. Round only the reported answers.", "<strong>Count the days to add.</strong> There are 28 \u2212 7 = <strong>21 days</strong> after the first week. Add 21 terms, starting with 13,000: 13,000 + 13,000(0.88) + \u22ef + 13,000(0.88)<sup>20</sup>. The last exponent is 20 because the first term has exponent 0.", "<strong>Use the geometric-series formula.</strong> S<sub>n</sub> = a(1 \u2212 r<sup>n</sup>)/(1 \u2212 r). Substitute a = 13,000, r = 0.88, and n = 21: S<sub>21</sub> = 13,000(1 \u2212 0.88<sup>21</sup>)/(1 \u2212 0.88).", "<strong>Evaluate the additional views.</strong> S<sub>21</sub> = 13,000(1 \u2212 0.88<sup>21</sup>)/0.12 \u2248 <strong>100,939.014 views</strong>.", "<strong>Add the first week\u2019s views.</strong> 400,000 + 100,939.014 \u2248 <strong>500,939 total views after 28 days</strong>."];
 return null;
}
function installAllCourseWorkedControls(doc){
 if(!['activity','practice','cooldown'].includes(activeSection))return;
 const stepsIcon='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 5h13M8 12h13M8 19h13"/><text x="1" y="7" font-size="7" fill="currentColor" stroke="none">1</text><text x="1" y="14" font-size="7" fill="currentColor" stroke="none">2</text><text x="1" y="21" font-size="7" fill="currentColor" stroke="none">3</text></svg>';
 for(const card of doc.querySelectorAll('.im-c-card--problem,.im-c-card--lesson,.native-cooldown')){
  if(card.querySelector('.problem-steps-toggle'))continue;
  const practice=card.matches('.im-c-card--problem');
  const heading=card.querySelector(practice?'.im-c-problem__heading-title':card.matches('.native-cooldown')?':scope>h2':'.im-c-card-heading__title');
  const eye=heading?.querySelector('.practice-answer-toggle');const answer=card.querySelector('details.teacher-answers'),original=answer?.querySelector('.teacher-answer-content');
  if(!heading||!eye||!answer||!original)continue;
  let host=heading;
  if(!practice){
   const question=card.querySelector('.section-question-card');if(!question)continue;
   let row=question.querySelector(':scope>.lesson-worked-controls-row');
   if(!row){row=doc.createElement('div');row.className='lesson-worked-controls-row';row.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 8px;';const title=question.querySelector('h3');if(title){title.before(row);row.append(title);title.style.setProperty('margin','0','important');}else question.prepend(row);}
   host=row.querySelector('.lesson-worked-controls');if(!host){host=doc.createElement('div');host.className='lesson-worked-controls';host.style.cssText='display:flex;align-items:center;gap:8px;flex:none;margin-left:auto;';row.append(host);}
   if(!host.querySelector('.lesson-local-answer')){const local=doc.createElement('button');local.type='button';local.className='practice-answer-toggle lesson-local-answer';local.style.marginInlineStart='0';const refresh=()=>{local.innerHTML=eye.innerHTML;local.title='Toggle view';local.setAttribute('aria-label',eye.getAttribute('aria-label')||'Toggle answer');local.setAttribute('aria-expanded',eye.getAttribute('aria-expanded'));};refresh();local.addEventListener('click',()=>{eye.click();refresh();});eye.addEventListener('click',refresh);host.append(local);}
   const originalPanel=heading.querySelector('.heading-controls-panel');if(originalPanel&&!host.querySelector('.heading-controls-menu')){const panel=installHeadingControlsMenu(doc,host);panel.parentElement.style.marginInlineStart='0';for(const action of originalPanel.querySelectorAll('button')){const proxy=doc.createElement('button');proxy.type='button';proxy.textContent=action.textContent;proxy.dataset.controlIcon=action.dataset.controlIcon;proxy.title=action.title;proxy.setAttribute('aria-label',action.getAttribute('aria-label')||action.title);proxy.hidden=action.hidden;proxy.addEventListener('click',()=>action.click());panel.append(proxy);}}
  }
  const button=doc.createElement('button');button.type='button';button.className='problem-steps-toggle all-course-worked-toggle';button.innerHTML=stepsIcon;button.title='Solution / available steps';button.setAttribute('aria-label','Show worked explanation and available solution steps');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls',answer.id);
  if(practice){heading.insertBefore(button,eye);eye.style.marginInlineStart='0';}else{button.style.marginInlineStart='0';host.prepend(button);}
  const explanation=doc.createElement('section');explanation.className='problem-step-by-step all-course-worked-explanation';explanation.hidden=true;const title=doc.createElement('h3');title.textContent='Solution';explanation.append(title);
  const detailed=detailedWorkedStepsForCard(card);
  if(detailed){
   title.textContent='Step-by-step solution';button.title='Step-by-step solution';button.setAttribute('aria-label','Show step-by-step solution');
   const list=doc.createElement('ol');for(const value of detailed){const item=doc.createElement('li');item.innerHTML=value;list.append(item);}explanation.append(list);
  }else{
   const copy=original.cloneNode(true);copy.removeAttribute('id');copy.classList.remove('teacher-answer-content');copy.hidden=false;explanation.append(copy);
   const text=original.textContent.replace(/\s+/g,' ').trim();
   if(text.length<180&&!original.querySelector('ol')){const note=doc.createElement('p');note.style.cssText='font:14px/1.4 Arial,sans-serif;margin:12px 0 0;';note.textContent='This source provides a short teacher answer. Additional intermediate steps are not supplied.';explanation.append(note);}
  }
  answer.append(explanation);
  button.addEventListener('click',()=>showOrganizedPassageWork({card,worked:true,trigger:button}));
 }
}
window.ensureClassroomMaterialMenu=installHeadingControlsMenu;
function installHeadingControlsMenu(doc,heading){
 const ownerSelector='.problem-question-card,.section-question-card,.im-c-card--lesson,.native-cooldown,.im-c-card--problem';const owner=heading.closest(ownerSelector);
 let menu=heading.querySelector('.heading-controls-menu')||(owner?Array.from(owner.querySelectorAll('.heading-controls-menu')).find(item=>item.closest(ownerSelector)===owner):null);
 if(menu)return menu.querySelector('.heading-controls-panel');
 menu=doc.createElement('details');
 menu.className='heading-controls-menu';
 const trigger=doc.createElement('summary');
 trigger.textContent='⚙ ▾';
 trigger.title='Material controls';
 trigger.setAttribute('aria-label','Material controls');
 const panel=doc.createElement('div');
 panel.className='heading-controls-panel';
 menu.append(trigger,panel);
 if(typeof panel.showPopover==='function'){
  panel.setAttribute('popover','manual');
  menu.addEventListener('toggle',()=>{
   if(!menu.open){
    if(panel.matches(':popover-open'))panel.hidePopover();
    return;
   }
   const anchor=trigger.getBoundingClientRect();
   const {innerWidth,innerHeight}=doc.defaultView;
   panel.style.maxHeight=Math.max(80,innerHeight-16)+'px';
   if(!panel.matches(':popover-open'))panel.showPopover();
   const fitsBelow=anchor.bottom+4+panel.offsetHeight<=innerHeight-8;
   const top=fitsBelow?anchor.bottom+4:anchor.top-panel.offsetHeight-4;
   panel.style.top=Math.max(8,Math.min(top,innerHeight-panel.offsetHeight-8))+'px';
   panel.style.left=Math.max(8,Math.min(anchor.right-panel.offsetWidth,innerWidth-panel.offsetWidth-8))+'px';
  });
 }
 heading.append(menu);
 if(!doc.getElementById('heading-controls-style')){
  const style=doc.createElement('style');
  style.id='heading-controls-style';
  style.textContent=`
   .lesson :is(h1,h2):has(>.heading-controls-menu){display:flex;align-items:center;gap:.4em;overflow:visible;text-wrap:wrap!important}
   .heading-controls-menu{position:relative;order:3;flex:none;margin-inline-start:auto;font:700 14px Arial,sans-serif}
   .practice-answer-toggle+.heading-controls-menu{margin-inline-start:0}
   .heading-controls-menu>summary{box-sizing:border-box;height:44px;min-height:44px;max-height:44px;display:flex;align-items:center;justify-content:center;list-style:none;cursor:pointer;padding:8px 9px;border:1px solid var(--site-accent,#377fa9);border-radius:6px;background:var(--site-tint,#edf5ff);color:var(--site-ink,#173c5b)}
   .heading-controls-menu>summary::-webkit-details-marker{display:none}
   .heading-controls-panel{position:absolute;inset-inline-end:0;top:calc(100% + 4px);z-index:30;width:min(182px,calc(100vw - 16px));box-sizing:border-box;padding:6px;overflow:auto;background:white;border:1px solid var(--site-accent,#377fa9);border-radius:6px;box-shadow:0 4px 12px #0003}
   .heading-controls-panel:popover-open{position:fixed;inset:auto;margin:0}
   .lesson :is(h1,h2):has(>.heading-controls-menu[open]){position:relative;z-index:40}
   .heading-controls-panel{display:flex;flex-wrap:wrap;gap:5px}
   .heading-controls-panel>button:not([hidden]){display:flex!important;align-items:center;justify-content:center}
   .heading-controls-panel>button[hidden]{display:none!important}
   .heading-controls-panel>button{float:none!important;margin:0!important;width:48px;height:44px!important;text-align:center;font-size:0!important;line-height:0!important;white-space:normal!important;min-height:36px}
   .heading-controls-panel>button span{display:none!important}
   .heading-controls-panel>button::after{content:attr(data-control-icon);display:block;font:700 22px/1 Arial,sans-serif}
  `;
  doc.head.append(style);
  const closeMenus=()=>doc.querySelectorAll('.heading-controls-menu[open]').forEach(item=>{item.open=false;});
  doc.defaultView.addEventListener('resize',closeMenus);
  doc.addEventListener('scroll',event=>{if(!event.target.closest?.('.heading-controls-panel'))closeMenus();},true);
  doc.addEventListener('pointerdown',event=>{
   doc.querySelectorAll('.heading-controls-menu[open]').forEach(item=>{if(!item.contains(event.target))item.open=false;});
  });
  doc.addEventListener('keydown',event=>{
   if(event.key!=='Escape')return;
   const item=event.target.closest?.('.heading-controls-menu[open]');
   if(item){item.open=false;item.querySelector('summary').focus();}
  });
 }
 panel.addEventListener('click',event=>{if(event.target.closest('button'))menu.open=false;});
 return panel;
}
function syncPassageControlRail(){
 const viewport=$('material-content-viewport'),bar=$('overview-views');if(!viewport||!bar)return;
 let rail=$('passage-control-rail');
 if(!rail){
  rail=document.createElement('nav');
  rail.id='passage-control-rail';
  rail.setAttribute('aria-label','Lesson passage controls');
  viewport.prepend(rail);

  const updateRailSpace=()=>{
   const hasControls=Array.from(rail.children).some(control=>control.getBoundingClientRect().height>0);
   rail.toggleAttribute('data-empty',!hasControls);
  };
  const resizeObserver=new ResizeObserver(updateRailSpace);
  const observeControls=()=>{
   resizeObserver.disconnect();
   for(const control of rail.children)resizeObserver.observe(control);
   updateRailSpace();
  };
  new MutationObserver(observeControls).observe(rail,{childList:true});
  observeControls();
 }
 rail.hidden=bar.hidden;viewport.classList.toggle('has-passage-control-rail',!rail.hidden);
 const section=$('overview-original');if(section&&section.parentElement!==rail)rail.append(section);
 let worked=$('passage-worked-solution');
 if(!worked){worked=document.createElement('button');worked.id='passage-worked-solution';worked.type='button';worked.title='Solution';worked.setAttribute('aria-label','Solution');worked.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 3h10l4 4v14H5zM14 3v5h5M8 12l2 2 5-5M8 18h8"/></svg>';worked.addEventListener('click',showOrganizedPassageWork);rail.append(worked);}
 worked.setAttribute('aria-pressed',String(hasOpenLessonSolutions()));
 const extraIcons=[['geometric-formula-tab','∑','Geometric Series Formula'],['geometric-decay-formula-tab','↘','Formula · r < 1'],['overview-wheat-story','♟','Wheat & Chessboard'],['antibiotics-activity-tab','💊','The Sum of Antibiotics'],['summing-practice-tab','✎','Summing Up · Practice'],['alternative-cooldown-tab','⚑','Alternative Cool Down']];
 for(const [id,icon,label]of extraIcons){const button=$(id);if(!button)continue;button.title=label;button.setAttribute('aria-label',label);if(button.dataset.railIcon!==icon){button.dataset.railIcon=icon;button.textContent=icon;}rail.append(button);}
 const eye=$('merged-section-answer');if(eye)rail.append(eye);
 const controls=$('overview-heading-controls');if(controls)rail.append(controls);
 window.mountNexusRevealControls?.(rail,controls);
 const hasTabs=Array.from(bar.children).some(child=>child.tagName==='BUTTON'&&!child.hidden&&!['overview-rice','overview-visual'].includes(child.id));bar.classList.toggle('passage-no-extra-tabs',!hasTabs);
}
function setSectionTabIcon(label){
 const button=$('overview-original');if(!button)return;
 const index={summary:0,activity:1,practice:2,cooldown:3}[activeSection]??0;
 button.innerHTML='<span class="section-tab-icon" aria-hidden="true">'+phaseSectionIcons[index]+'</span>';
 button.title=label;button.setAttribute('aria-label',label);
}
function hasOpenLessonSolutions(){
 return Boolean(document.querySelector('.nexus-solution-popout'));
}

window.nexusOpenMaterialAnswerInFocus=(card,trigger)=>showOrganizedPassageWork({
 card:card.closest('.im-c-card--problem,.im-c-card--lesson,.native-cooldown')||card,
 worked:false,trigger
});
function showOrganizedPassageWork({card,worked=true,trigger,currentTarget}={}){
 if(supplementalView==='houses'||supplementalView==='overviewAlt'){const id='nexus-alternative-answer';let p=$(id);if(p){p.remove();return;}p=document.createElement('section');p.id=id;p.className='nexus-solution-popout';p.innerHTML='<header><strong>Student Response — Alternative</strong><button type="button" data-close aria-label="Close solution">×</button></header><div class="organized-work-body"></div>';p.querySelector('[data-close]').onclick=()=>p.remove();p.querySelector('.organized-work-body').innerHTML=supplementalView==='houses'?housesAlternativeAnswers:'<ol><li>Approximately 1.</li><li>Approximately 2.</li></ol>';document.body.append(p);placePopout(p);window.revealNexusLessonPopout?.(p);return;}
 const doc=$('material-frame').contentDocument;
 trigger ||= currentTarget;
 const candidates=Array.from(doc?.querySelectorAll('.im-c-card--problem,.im-c-card--lesson,.native-cooldown')||[]);
 card ||= candidates.find(item=>{
  const bounds=item.getBoundingClientRect();
  return !item.hasAttribute('data-problem-minimized')&&item.querySelector('details.teacher-answers')&&bounds.height>0&&bounds.bottom>40&&bounds.top<doc.documentElement.clientHeight;
 });
 if(card)window.nexusExpandChoiceAnswer?.(card);
 const answer=card?.querySelector('details.teacher-answers');
 const expandedAnswer=answer?.querySelector('.teacher-answer-content[data-full-choice-answer]');
 const content=expandedAnswer||(worked&&answer?.querySelector('.problem-step-by-step'))||answer?.querySelector('.teacher-answer-content');
 const lessonKey=source==='ilc'?(ILC_PUBLIC_MAP[key()]||key()):key();
 const answers=content ? [] : supplementalMaterial(lessonKey,activeSection)?.answers || [];
 if(window.nexusShowMaterialAnswerInFocus?.({card,content,answers}))return;
 const number=card?.querySelector('.im-c-problem__heading-title')?.textContent.match(/Problem\s+(\d+)/i)?.[1] || Math.max(1,candidates.indexOf(card)+1);
 const panelID='lesson-solution-'+activeSection+'-'+number;
 let panel=$(panelID);
 if(!panel){
  panel=document.createElement('section');
  panel.id=panelID;
  panel.className='nexus-solution-popout';
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-label','Solution '+number);
  panel.innerHTML='<header><strong></strong><button type="button" data-read-solution aria-label="Read solution aloud" title="Read solution aloud">🔊</button><button type="button" data-close aria-label="Close solution">×</button></header><div class="organized-work-body"></div>';
  panel.querySelector('strong').textContent='Solution '+number;
  panel.querySelector('[data-close]').setAttribute('aria-label','Close solution '+number);
  panel.querySelector('[data-close]').onclick=()=>{
   panel.solutionTrigger?.setAttribute('aria-expanded','false');
   panel.remove();
   $('passage-worked-solution')?.setAttribute('aria-pressed',String(hasOpenLessonSolutions()));
  };
  panel.querySelector('[data-read-solution]').onclick=()=>{
   const body=panel.querySelector('.organized-work-body');
   window.readClassroomText?.(window.classroomReadableText?.(body)||body.innerText,body);
  };
  document.body.append(panel);
 }else if(panel.solutionContent===content){
  window.revealNexusLessonPopout?.(panel);
  return;
 }
 panel.solutionTrigger?.setAttribute('aria-expanded','false');
 panel.solutionTrigger=trigger;
 trigger?.setAttribute('aria-expanded','true');
 $('passage-worked-solution')?.setAttribute('aria-pressed','true');
 panel.solutionContent=content;
 const body=panel.querySelector('.organized-work-body');
 body.replaceChildren();
 if(content){
  const copy=content.cloneNode(true);
  copy.hidden=false;
  copy.removeAttribute('id');
  copy.querySelectorAll('button, .box-read-aloud').forEach(button=>button.remove());
  for(const title of copy.querySelectorAll('h3:first-child')){
   if(title.textContent.trim()==='Solution')title.remove();
  }
  window.preserveLessonDiagramMath?.(copy,content.ownerDocument);
  body.append(copy);
 }else{
  if(answers.length){
   for(const html of answers){
    const response=document.createElement('section');
    response.className='answer-card';
    response.innerHTML=html;
    body.append(response);
   }
  }else body.textContent='No saved solution is available for this passage.';
 }
 body.scrollTop=0;
 panel.hidden=false;
 placePopout(panel);
 window.revealNexusLessonPopout?.(panel);
}

function ensureWorkedSolutionControl(){
 const bar=$('overview-views');if(!bar||bar.hidden)return;
 let panel=$('overview-heading-controls')?.querySelector('.heading-controls-panel');
 if(!panel){panel=installHeadingControlsMenu(document,bar);panel.parentElement.id='overview-heading-controls';}
 let button=panel.querySelector('[data-worked-solution]');
 if(!button){button=document.createElement('button');button.type='button';button.dataset.workedSolution='true';button.addEventListener('click',showOrganizedPassageWork);panel.append(button);}
 const active=hasOpenLessonSolutions();button.dataset.controlIcon='✓';button.textContent='Solution';button.title=button.textContent;button.setAttribute('aria-label',button.textContent);button.setAttribute('aria-pressed',String(active));
 let visual=panel.querySelector('[data-visual-view]');
 if(!visual){visual=document.createElement('button');visual.type='button';visual.dataset.visualView='true';visual.addEventListener('click',()=>{supplementalView=supplementalView==='visual'?'original':'visual';openSection(activeSection);});panel.append(visual);}
 const visualActive=supplementalView==='visual';visual.dataset.controlIcon=visualActive?'↩':'▧';visual.textContent=visualActive?'Return to lesson':'Visual';visual.title=visual.textContent;visual.setAttribute('aria-label',visual.textContent);visual.setAttribute('aria-pressed',String(visualActive));visual.hidden=$('overview-visual').hidden;
 const actions=[['pdf','▤','Open PDF','switch-workbook-pdf'],['expand',materialsExpanded?'×':'⤢',materialsExpanded?'Close expanded material':'Expand material',materialsExpanded?'close-material-overlay':'expand-material']];
 for(const [kind,icon,label,id]of actions){
  let control=panel.querySelector('[data-top-control="'+kind+'"]');
  const existing=Array.from(panel.querySelectorAll('button')).find(item=>!item.dataset.topControl&&item.dataset.controlIcon===icon);
  if(existing){control?.remove();continue;}
  if(!control){control=document.createElement('button');control.type='button';control.dataset.topControl=kind;control.addEventListener('click',()=>{const target=control.dataset.target;$(target)?.click();});panel.append(control);}
  control.dataset.target=id;control.dataset.controlIcon=icon;control.textContent=label;control.title=label;control.setAttribute('aria-label',label);control.hidden=!$(id)||$(id).hidden;
 }
 window.mountIllustratedMaterialActions?.(panel);
 syncPassageControlRail();
}
function mergeOverviewHeadingIntoTabs(doc){
 if(!['summary','activity','practice','cooldown'].includes(activeSection)||supplementalView!=='original')return;
 const bar=$('overview-views');if(!bar||bar.hidden)return;
 const headings=Array.from(doc.querySelectorAll('h1,h2')).filter(heading=>{
  const title=heading.dataset.sectionHeading||heading.childNodes[0]?.textContent?.trim()||'';
  return /Lesson Overview|Warm[ -]?up|^Practice(?: Problems)?$|Cool[ -]?down|\bActivity\b/i.test(title)&&!!heading.querySelector('.heading-controls-panel');
 });
 if(!headings.length)return;
 function update(){
  if($('material-frame').contentDocument!==doc||supplementalView!=='original')return;
  let heading=headings[0];
  for(const candidate of headings){const anchor=candidate.closest('.im-c-card,.native-cooldown')||candidate.parentElement;if(anchor.getBoundingClientRect().top<=90)heading=candidate;}
  const title=heading.dataset.sectionHeading||heading.childNodes[0]?.textContent?.trim()||'Lesson';
  setSectionTabIcon(title);
  let controls=$('overview-heading-controls')?.querySelector('.heading-controls-panel');
  if(!controls){controls=installHeadingControlsMenu(document,bar);controls.parentElement.id='overview-heading-controls';}
  const source=heading.querySelector('.heading-controls-panel');
  if(controls.dataset.sourceTitle!==title){
   controls.parentElement.open=false;controls.replaceChildren();controls.dataset.sourceTitle=title;
   for(const original of source.querySelectorAll('button:not(.illustrated-material-action)')){
    const proxy=document.createElement('button');proxy.type='button';proxy.dataset.controlIcon=original.dataset.controlIcon||original.textContent;proxy.textContent=original.textContent;proxy.title=original.title;proxy.setAttribute('aria-label',original.getAttribute('aria-label')||original.title||'Lesson control');proxy.hidden=original.hidden;proxy.addEventListener('click',()=>original.click());controls.append(proxy);
   }
  }
  let eye=$('merged-section-answer');const originalEye=heading.querySelector('.practice-answer-toggle');
  if(originalEye){
   if(!eye){eye=document.createElement('button');eye.id='merged-section-answer';eye.type='button';eye.title='Toggle view';controls.parentElement.before(eye);}
   eye.hidden=false;eye.innerHTML=originalEye.innerHTML;eye.setAttribute('aria-expanded',originalEye.getAttribute('aria-expanded'));eye.setAttribute('aria-label',originalEye.getAttribute('aria-label')||'Toggle secondary view');eye.onclick=()=>{originalEye.click();update();};
  }else if(eye)eye.hidden=true;
  ensureWorkedSolutionControl();
 }
 for(const heading of headings)heading.style.setProperty('display','none','important');
 if(!doc.getElementById('compact-merged-overview-space')){const style=doc.createElement('style');style.id='compact-merged-overview-space';style.textContent='main.lesson{padding:3px!important;margin-top:0!important}.lesson .im-c-card--lesson{padding:6px 8px!important;margin-top:0!important;margin-bottom:6px!important}.lesson .im-c-card__inside-spacing{padding-top:0!important}.lesson .im-c-math-content>p:first-child{margin-top:0!important}.lesson .im-c-card--lesson>p:first-of-type{margin-top:0!important}';doc.head.append(style);}
 if(doc.__mergedHeadingScroll)doc.removeEventListener('scroll',doc.__mergedHeadingScroll,true);
 let queued=false;doc.__mergedHeadingScroll=()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;update();});}};doc.addEventListener('scroll',doc.__mergedHeadingScroll,true);update();
}
function addClosureCardControls(doc){
 if(activeSection!=='cooldown')return;
 for(const card of doc.querySelectorAll('.native-cooldown')){
  const question=card.querySelector('.section-question-card');if(!question)continue;
  const heading=card.querySelector(':scope>h2');if(!heading)continue;
  let toolbar=question.querySelector('.closure-card-controls');
  if(!toolbar){toolbar=doc.createElement('div');toolbar.className='closure-card-controls';toolbar.style.cssText='display:flex;align-items:center;justify-content:flex-end;gap:8px;margin:0 0 8px;';question.prepend(toolbar);}
  const title=question.querySelector('h3');
  if(title){
   let row=question.querySelector(':scope>.closure-title-controls-row');
   if(!row){row=doc.createElement('div');row.className='closure-title-controls-row';row.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 8px;';title.before(row);}
   row.append(title,toolbar);title.style.setProperty('margin','0','important');title.style.setProperty('min-width','0');toolbar.style.cssText='display:flex;align-items:center;justify-content:flex-end;gap:8px;margin:0;flex:none;';
  }
  const originalEye=heading.querySelector('.practice-answer-toggle');
  if(originalEye){let eye=toolbar.querySelector('.closure-answer-control');if(!eye){eye=doc.createElement('button');eye.type='button';eye.className='practice-answer-toggle closure-answer-control';toolbar.prepend(eye);}
   const refresh=()=>{eye.innerHTML=originalEye.innerHTML;eye.setAttribute('aria-expanded',originalEye.getAttribute('aria-expanded'));eye.setAttribute('aria-label',originalEye.getAttribute('aria-label')||'Toggle secondary view');eye.title='Toggle view';};refresh();eye.onclick=()=>{originalEye.click();refresh();};
  }
  const originalPanel=heading.querySelector('.heading-controls-panel');
  if(originalPanel){const panel=installHeadingControlsMenu(doc,toolbar);panel.parentElement.style.marginInlineStart='0';panel.replaceChildren();for(const original of originalPanel.querySelectorAll('button')){const proxy=doc.createElement('button');proxy.type='button';proxy.dataset.controlIcon=original.dataset.controlIcon;proxy.textContent=original.textContent;proxy.title=original.title;proxy.setAttribute('aria-label',original.getAttribute('aria-label')||original.title);proxy.hidden=original.hidden;proxy.addEventListener('click',()=>original.click());panel.append(proxy);}}
 }
}
function installLessonMinimizeControls(doc){
 const activity=activeSection==='activity';
 if(!activity&&activeSection!=='practice')return;
 if(!doc.getElementById('practice-minimize-style')){
  const style=doc.createElement('style');
  style.id='practice-minimize-style';
  style.textContent=`
   html body main.lesson [data-problem-minimized][data-problem-minimized] {min-height:0!important;height:auto!important;}
   .lesson [data-problem-minimized]>*:not([data-keep-problem-heading]),
   .lesson [data-problem-minimized] [data-keep-problem-heading]:not(.im-c-problem__heading-title,[data-activity-minimize-heading])>*:not([data-keep-problem-heading]) {display:none!important;}
   html body main.lesson [data-problem-minimized] [data-keep-problem-heading] {
    grid-template-columns:minmax(0,1fr)!important;min-height:0!important;
   }
   .lesson [data-problem-minimized] [data-activity-minimize-heading]>button:not(.practice-problem-minimize),
   .lesson [data-problem-minimized] [data-activity-minimize-heading]>.heading-controls-menu {display:none!important;}
   [data-activity-minimize-heading] .practice-problem-minimize {vertical-align:middle;}
   .practice-problem-minimize {display:inline-grid;place-items:center;order:4;flex:none;margin-inline-start:6px;
    width:44px;height:44px;border:1px solid var(--site-accent,#135e68);border-radius:6px;
    background:var(--site-tint,#e1f5ef);color:var(--site-ink,#043353);font:700 25px Arial;cursor:pointer;}
  `;
  doc.head.append(style);
 }
 const cards=doc.querySelectorAll(activity?'main.lesson>.im-c-card--lesson,main.lesson>.im-c-card--problem':'.im-c-card--problem');
 let activityNumber=0;
 for(const [index,card] of [...cards].entries()){
  const activityId=card.id==='interval-notation-activity'?card.id:++activityNumber;
  if(card.querySelector('.practice-problem-minimize'))continue;
  const standardHeading=card.querySelector('.im-c-problem__heading-title,.im-c-card-heading__title');
  let heading=standardHeading;
  if(activity && !card.matches('.im-c-card--problem')){
   const question=card.querySelector('.section-question-card');
   heading=question?.querySelector('h3,h4') || standardHeading;
   if(question && heading===standardHeading){
    heading=doc.createElement('h3');
    heading.textContent=standardHeading?.querySelector('.im-translate')?.textContent || standardHeading?.firstChild?.textContent.trim() || 'Activity '+(index+1);
    question.prepend(heading);
   }
  }
  if(!heading)continue;
  const problemNumber=heading.firstChild?.textContent.match(/Problem\s+(\d+)/i)?.[1]||index+1;
  const label=activity?[...heading.childNodes].filter(node=>!node.matches?.('button,.heading-controls-menu')).map(node=>node.textContent).join(' ').replace(/\s+/g,' ').trim()||'Activity card '+(index+1):'Problem '+problemNumber;
  const bucket=activity?'minimized-activities':'minimized-problems';
  const id=[source,key(),activity?activityId:problemNumber].join('|');
  if(activity)heading.dataset.activityMinimizeHeading='';
  for(let header=heading;header!==card;header=header.parentElement)header.dataset.keepProblemHeading='';
  const button=doc.createElement('button');
  button.type='button';
  button.className='practice-problem-minimize';
  function render(){
   const collapsed=window.nexusReadDay(bucket,id)===true;
   card.toggleAttribute('data-problem-minimized',collapsed);
   button.textContent=collapsed?'+':'−';
   button.title=(collapsed?'Restore ':'Minimize ')+label;
   button.setAttribute('aria-label',button.title);
   button.setAttribute('aria-expanded',String(!collapsed));
  }
  button.onclick=()=>{
   if(window.nexusReadDay(bucket,id)){
    window.nexusWriteDay(bucket,id,undefined);render();return;
   }
   window.nexusWriteDay(bucket,id,true);
   render();
  };
  heading.append(button);
  render();
 }
}

function placeMaterialExpand(){
 const frame=$('material-frame');
 document.body.classList.remove('material-inline-controls');
 if(!frame.hasAttribute('srcdoc'))return;
 try{
  const doc=frame.contentDocument;if(!doc?.body)return;
  syncMaterialWebsiteTheme(doc);
  syncPopoutLessonFont(doc);
  placeLessonHeadingNumbers(doc);
  installLessonAnswerControls(doc);
  installProblemStepByStepControls(doc);
  groupProblemQuestionsInThemeCards(doc);
  halfWidthLessonSections(doc);
  installResizableLessonSplits(doc);
  doc.querySelectorAll('.im-c-page-heading').forEach(el=>el.style.display='none');
  const headings=Array.from(doc.querySelectorAll('h1,h2')).filter(el=>!el.closest('.teacher-answers'));
  const targets=[];
  headings.forEach(heading=>{
   let title=heading.dataset.sectionHeading||heading.textContent.trim();
   if(!heading.previousElementSibling||heading.previousElementSibling.classList.contains('im-c-page-heading'))heading.style.marginTop='0';
   if(/^(Student )?Lesson Summary$/i.test(title)){title='Lesson Overview';heading.textContent=title;}
   if(heading.querySelector('.practice-answer-toggle')||/Lesson Overview|Warm[ -]?up|^Practice(?: Problems)?$|Cool[ -]?down/i.test(title)){
    heading.dataset.sectionHeading=title;targets.push(heading);
   }
  });
  targets.forEach((heading,i)=>{
   const controls=installHeadingControlsMenu(doc,heading);
   let button=heading.querySelector('.inline-material-control');
   if(!button){
    button=doc.createElement('button');button.type='button';button.className='inline-material-control';
    button.id=i===0?'inline-material-expand':'inline-material-expand-'+i;
    button.style.cssText='float:right;margin:0 0 2px 10px;padding:5px 9px;border:1px solid #36ad9e;border-radius:6px;background:white;color:#173e39;font:700 12px/1.4 Arial,sans-serif;cursor:pointer;';
    button.addEventListener('click',()=>{if(materialsExpanded)closeMaterialOverlay();else expandMaterial({currentTarget:$('expand-material')});placeMaterialExpand();});
    controls.append(button);
   }
   button.textContent=materialsExpanded?'×':'⤢';button.setAttribute('aria-label',materialsExpanded?'Close expanded material':'Expand material');button.title=materialsExpanded?'Close expanded material':'Expand material';
   button.setAttribute('aria-expanded',String(materialsExpanded));
   let switchButton=heading.querySelector('.inline-material-switch');
   if(!switchButton){
    switchButton=doc.createElement('button');switchButton.type='button';switchButton.className='inline-material-switch';switchButton.innerHTML='<span class="inline-pdf-badge" aria-hidden="true"></span><span class="inline-web-globe" aria-hidden="true">◉</span>';switchButton.setAttribute('aria-label','Open PDF');switchButton.title='Open PDF';
    switchButton.style.cssText='float:right;margin:0 0 2px 6px;padding:5px 9px;border:1px solid #93badc;border-radius:6px;background:#eaf4ff;color:#173c5b;font:700 12px/1.4 Arial,sans-serif;cursor:pointer;';
    switchButton.addEventListener('click',()=>{const host=doc.defaultView?.parent;if(host?.document?.getElementById('switch-workbook-pdf'))host.document.getElementById('switch-workbook-pdf').click();setTimeout(()=>{const pdf=!!host?.workbookPreview;switchButton.classList.toggle('show-web',pdf);switchButton.setAttribute('aria-label',pdf?'Return to web material':'Open PDF');switchButton.title=pdf?'Return to web material':'Open PDF';},50);});
    controls.append(switchButton);
   }
   button.dataset.controlIcon=materialsExpanded?'×':'⤢';
   switchButton.dataset.controlIcon='▤';
   switchButton.hidden=materialsExpanded;
   const inlineActions=[['inline-material-tab','↗','open-material','tab'],['inline-material-page','P±','toggle-workbook-page-note','page'],['inline-material-text','T±','increase-material-text','text']];
   for(const [className,label,parentId,kind] of inlineActions){
    let action=heading.querySelector('.'+className);
    if(!action){
     action=doc.createElement('button');action.type='button';action.className=className;action.textContent=label;action.setAttribute('aria-label',kind==='tab'?'Open material in new tab':kind==='page'?'Show or hide page number':'Increase or reset text size');action.title=kind==='tab'?'Tab ↗':kind==='page'?'Page +/-':'Text +/-';
     action.style.cssText='float:right;margin:0 0 2px 6px;padding:5px 9px;border:1px solid #93badc;border-radius:6px;background:#eaf4ff;color:#173c5b;font:700 12px/1.4 Arial,sans-serif;cursor:pointer;';
     action.addEventListener('click',()=>{const parent=doc.defaultView?.parent?.document?.getElementById(parentId);if(parent&&!parent.hidden)parent.click();});
     controls.append(action);
    }
    action.dataset.controlIcon=kind==='tab'?'↗':kind==='page'?'#':'±';
    const parent=doc.defaultView?.parent?.document?.getElementById(parentId);
    action.hidden=materialsExpanded||!parent||parent.hidden;
   }

  });
  addWorkbookHeadingReferences(doc);
  addClosureCardControls(doc);
  installCooldownStepByStepControls(doc);
  installAllCourseWorkedControls(doc);
  installLessonMinimizeControls(doc);
  mergeOverviewHeadingIntoTabs(doc);
  for(const menu of doc.querySelectorAll('.heading-controls-panel'))window.mountIllustratedMaterialActions?.(menu);
  if(targets.length)document.body.classList.add('material-inline-controls');
 }catch(e){/* External materials keep their regular toolbar controls. */}
}
function applyMaterialFrameScale(){
 const frame=$('material-frame'),scale=frame.hasAttribute('srcdoc')?1:materialTextScale;
 frame.style.transformOrigin='top left';
 if(scale===1){frame.style.transform='';frame.style.setProperty('width','100%','important');frame.style.setProperty('height','100%','important');}
 else{frame.style.transform='scale('+scale+')';frame.style.setProperty('width','calc(100% / '+scale+')','important');frame.style.setProperty('height','calc(100% / '+scale+')','important');}
}
// Trial integration. Replace the documented Desmos example key with a site key before production.
const LESSON_DESMOS_KEY='dcb31709b452b1cf9dc26972add0fda6';
let lessonDesmos=null,lessonDesmosHost=null,lessonDesmosSequence=0,lessonOCRWorker=null;
const lessonScriptLoads=new Map();
function loadLessonScript(url,ready){
 if(ready())return Promise.resolve();
 if(lessonScriptLoads.has(url))return lessonScriptLoads.get(url);
 const promise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');let timer;
  const fail=()=>{clearTimeout(timer);script.remove();lessonScriptLoads.delete(url);reject(new Error('The online tool could not load. Check your connection and try again.'));};
  script.src=url;script.onload=()=>{clearTimeout(timer);if(ready())resolve();else fail();};script.onerror=fail;
  timer=setTimeout(fail,30000);document.head.append(script);
 });lessonScriptLoads.set(url,promise);return promise;
}
function cleanLessonEquation(text){
 return String(text||'').replace(/[−–—]/g,'-').replace(/[×·]/g,'*').replace(/÷/g,'/').replace(/≤/g,'<=').replace(/≥/g,'>=').replace(/π/g,'\\pi ').replace(/√\s*\(([^)]+)\)/g,'\\sqrt{$1}').replace(/²/g,'^2').replace(/³/g,'^3').replace(/\u00a0/g,' ').trim();
}
function lessonGraphicSource(target){
 const doc=target.ownerDocument,svg=target.matches('svg')?target:target.querySelector('svg');
 if(svg){
  const copy=svg.cloneNode(true),defs=doc.createElementNS('http://www.w3.org/2000/svg','defs'),seen=new Set();
  // Saved MathJax graphics share glyph paths with the lesson's hidden SVG definitions.
  for(const use of copy.querySelectorAll('use')){
   const href=use.getAttribute('href')||use.getAttribute('xlink:href');
   if(href?.startsWith('#')&&!seen.has(href)){const original=doc.getElementById(href.slice(1));if(original){defs.append(original.cloneNode(true));seen.add(href);}}
  }
  copy.prepend(defs);copy.setAttribute('xmlns','http://www.w3.org/2000/svg');copy.style.color='#111';copy.style.background='white';
  const box=svg.getBoundingClientRect(),view=svg.viewBox?.baseVal;
  const ratio=view?.width&&view?.height?view.width/view.height:Math.max(1,box.width)/Math.max(1,box.height);
  const width=Math.min(2200,Math.max(600,box.width*3));copy.setAttribute('width',width);copy.setAttribute('height',Math.max(60,width/ratio));
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(copy));
 }
 if(target.matches('img'))return target.currentSrc||target.src;
 if(target.matches('canvas'))return target.toDataURL('image/png');
 return '';
}
async function lessonGraphicCanvas(source){
 const img=new Image();if(!source.startsWith('data:')&&!source.startsWith('blob:'))img.crossOrigin='anonymous';
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Image loading timed out.')),20000);img.onload=()=>{clearTimeout(timer);resolve();};img.onerror=()=>{clearTimeout(timer);reject(new Error('This picture does not allow automatic reading.'));};img.src=source;});
 const canvas=document.createElement('canvas');const scale=Math.min(3,2200/Math.max(1,img.naturalWidth),2200/Math.max(1,img.naturalHeight));
 canvas.width=Math.max(1,Math.ceil(img.naturalWidth*scale));canvas.height=Math.max(1,Math.ceil(img.naturalHeight*scale));
 const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
 ctx.getImageData(0,0,1,1);return canvas;
}
function syncLessonDesmos(){
 if(!lessonDesmosHost)return;
 const active=calculatorIsOpen('desmos');
 lessonDesmosHost.hidden=!active;
 if(active){
  $('calculator-desmos-frame').hidden=true;
  requestAnimationFrame(()=>{lessonDesmos.resize();sizeLessonExpressionList();});
 }
}
window.calculateClassroomExpression=async(expression,kind='desmos')=>{
 const text=cleanLessonEquation(expression);
 if(kind==='desmos'){
  if(externalDesmos){await openExternalDesmos(text);return;}
  try{await graphLessonEquations(text);lessonGraphMessage('Calculate: '+text);}
  catch(e){lessonGraphMessage('Calculator could not load. Try again.');}
  return;
 }
 openCalculator('ti84',$('open-ti84'));
 let copy=$('copy-ti84-expression');
 if(!copy){
  copy=document.createElement('button');
  copy.id='copy-ti84-expression';
  copy.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g data-copy-icon="copy"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/></g><path data-copy-icon="copied" d="m4 12 5 5L20 6"/><path data-copy-icon="unavailable" d="M12 4v10m0 5h.01"/></svg>';
  copy.type='button';
  copy.title='Copy TI-84 expression';
  copy.setAttribute('aria-label',copy.title);
  copy.addEventListener('click',async()=>{
   try{
    await navigator.clipboard.writeText(copy.dataset.expression);
    copy.dataset.copyState='copied';
    copy.setAttribute('aria-label','Expression copied');
   }catch(e){
    copy.dataset.copyState='unavailable';
    copy.setAttribute('aria-label','Could not copy expression. Try again.');
   }
   copy.title=copy.getAttribute('aria-label');
  });
  $('calculator-dialog').querySelector('.calculator-header').insertBefore(copy,$('minimize-calculator'));
 }
 copy.dataset.expression=text;
 delete copy.dataset.copyState;
 copy.title='Copy TI-84 expression';
 copy.setAttribute('aria-label',copy.title);
};

function normalizeLessonRelation(source){
 return String(source).replace(/\\(?:dfrac|tfrac|frac)\s*\{([+-]?(?:\d+(?:\.\d+)?)?[A-Za-z])\}\s*\{(\d+(?:\.\d+)?)\}/g,' $1/$2').normalize('NFKC').replace(/[−–—]/g,'-').replace(/\\(?:left|right)(?![A-Za-z])/g,'').replace(/\\(?:leqslant|leq|le)(?![A-Za-z])/g,'<=').replace(/\\(?:geqslant|geq|ge)(?![A-Za-z])/g,'>=').replace(/[≤⩽]/g,'<=').replace(/[≥⩾]/g,'>=').replace(/\\(?:,|;|!|:|quad\b|qquad\b| )/g,'').replace(/[\s\u200b-\u200f\u2060\ufeff]/g,'').replace(/\{([A-Za-z0-9]+|<=|>=|<|>)\}/g,'$1');
}
function lessonLinearInequality(source){
 const text=normalizeLessonRelation(source).replace(/\\(?:cdot|times)(?![A-Za-z])/g,'*');
 const parts=text.split(/(<=|>=|<|>)/);if(parts.length!==3)return null;
 const num='(?:\\d+(?:\\.\\d*)?|\\.\\d+)';
 const term=new RegExp('^([+-]?(?:'+num+')?)\\*?([A-Za-z])(?:([+-]'+num+'))?$');
 const constant=new RegExp('^[+-]?'+num+'$');
 let m=parts[0].match(term), other=parts[2],op=parts[1];
 if(!m){m=parts[2].match(term);other=parts[0];op=({'<':'>','>':'<','<=':'>=','>=':'<='})[op];}
 if(!m||!constant.test(other))return null;
 const a=m[1]===''||m[1]==='+'?1:m[1]==='-'?-1:Number(m[1]);if(!a)return null;
 const bound=(Number(other)-Number(m[3]||0))/a;if(!Number.isFinite(bound))return null;
 if(a<0)op=({'<':'>','>':'<','<=':'>=','>=':'<='})[op];
 const latexOp=op==='<='?'\\le ':op==='>='?'\\ge ':op;
 return {latex:'x'+latexOp+String(Number(bound.toPrecision(14))),xLabel:m[2],yLabel:'',boundary:bound};
}
function lessonTwoVariableRelation(source){
 const text=normalizeLessonRelation(String(source).replace(/\\(?:dfrac|tfrac|frac)\s*\{([+-]?(?:\d+(?:\.\d+)?)?[A-Za-z])\}\s*\{(\d+(?:\.\d+)?)\}/g,' $1/$2')).replace(/\\(?:cdot|times)(?![A-Za-z])/g,'*').replace(/\\(?:dfrac|tfrac|frac)\{?([+-]?(?:\d+(?:\.\d+)?)?[A-Za-z])\}?\{?(\d+(?:\.\d+)?)\}?/g,'$1/$2');
 const parts=text.split(/(<=|>=|<|>|=)/);if(parts.length!==3)return null;
 const vars=[...new Set(text.match(/[A-Za-z]/g)||[])];if(vars.length!==2)return null;
 if(/^[A-Za-z]$/.test(parts[0])&&parts[2].includes('/'))vars.reverse();if(vars.includes('x'))vars.sort((a,b)=>a==='x'?-1:b==='x'?1:0);else if(vars.includes('y'))vars.sort((a,b)=>a==='y'?1:b==='y'?-1:0);
 function parse(s){const terms=s.match(/[+-]?[^+-]+/g)||[];if(terms.join('')!==s)return null;const out=[0,0,0];for(const t of terms){const m=t.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)?)(?:\*?([A-Za-z]))?(?:\/(\d+(?:\.\d+)?))?$/);if(!m||(!m[2]&&!/\d/.test(m[1])))return null;const v=m[1]===''||m[1]==='+'?1:m[1]==='-'?-1:Number(m[1]);const divisor=m[3]?Number(m[3]):1;if(!divisor)return null;out[m[2]?vars.indexOf(m[2]):2]+=v/divisor;}return out;}
 const l=parse(parts[0]),r=parse(parts[2]);if(!l||!r)return null;const a=l[0]-r[0],b=l[1]-r[1],c=r[2]-l[2];if(!a||!b||![a,b,c,c/a,c/b].every(Number.isFinite))return null;
 const op=parts[1]==='<='?'\\le ':parts[1]==='>='?'\\ge ':parts[1];const latex=parts[0].replace(/[A-Za-z]/g,v=>v===vars[0]?'x':'y')+op+parts[2].replace(/[A-Za-z]/g,v=>v===vars[0]?'x':'y');
 return {latex:latex.replace(/([xy])\/(\d+(?:\.\d+)?)/g,'\\frac{$1}{$2}'),xLabel:vars[0],yLabel:vars[1],intercepts:[c/a,c/b],linearCoefficients:[a,b,c]};
}
function lessonCompoundRelation(source){
 const t=normalizeLessonRelation(source), p=t.split(/(<=|>=|<|>)/);if(p.length!==5)return null;
 const a=lessonLinearInequality(p[0]+p[1]+p[2]),b=lessonLinearInequality(p[2]+p[3]+p[4]);
 if(!a||!b||a.xLabel!==b.xLabel)return null;
 const lower=[a,b].find(s=>/^x(?:>|\\ge)/.test(s.latex)),upper=[a,b].find(s=>/^x(?:<|\\le)/.test(s.latex));if(!lower||!upper)return null;
 const lo=lower.boundary,hi=upper.boundary,lop=lower.latex.includes('\\ge')?'\\le ':'<',hop=upper.latex.includes('\\le')?'\\le ':'<';
 return {latex:String(lo)+lop+'x'+hop+String(hi),xLabel:a.xLabel,yLabel:'',boundaries:[lo,hi]};
}
function lessonOneVariableEquality(source){
 const s=source.replace(/\s+/g,'');if(!/^[^=<>]+=[^=<>]+$/.test(s))return null;
 const parts=s.split('=');if(/^[A-Za-z]\(/.test(parts[0])||parts[0]==='y')return null;
 const letters=[...new Set(s.replace(/\\[A-Za-z]+/g,'').replace(/\b(?:sin|cos|tan|log|ln|sqrt|abs|pi|exp)\b/g,'').match(/[A-Za-z]/g)||[])];
 if(letters.length!==1)return null;const v=letters[0];
 const sides=parts.map(p=>'y='+p.replace(/\\[A-Za-z]+|[A-Za-z]/g,t=>t===v?'x':t));
 const exp=parts[0].match(/^(\d+(?:\.\d+)?)\^\{?([A-Za-z])\}?$/);const k=Number(parts[1]);let bounds,exponentialIntersection;
 if(exp&&Number(exp[1])>0&&Number(exp[1])!==1&&k>0){const root=Math.log(k)/Math.log(Number(exp[1]));exponentialIntersection=[root,k];const pad=2;bounds=[root-pad,root+pad,Math.min(-1,-k*.2),Math.max(2,k*10)];}
 return {latex:sides[0],extraLatex:sides[1],xLabel:v,yLabel:'y',equationBounds:bounds,exponentialIntersection};
}
function lessonGraphSpec(source){const equality=lessonOneVariableEquality(source);if(equality)return equality;const compound=lessonCompoundRelation(source);if(compound)return compound;const two=lessonTwoVariableRelation(source);if(two)return two;const linearInequality=lessonLinearInequality(source);if(linearInequality)return linearInequality;const single=source.match(/^\s*([A-Za-z])\s*(<=|>=|<|>|\\leq?|\\geq?)\s*(-?\d+(?:\.\d+)?)\s*$/);const reverse=source.match(/^\s*(-?\d+(?:\.\d+)?)\s*(<=|>=|<|>|\\leq?|\\geq?)\s*([A-Za-z])\s*$/);if(single||reverse){const variable=single?single[1]:reverse[3],bound=Number(single?single[3]:reverse[1]);let op=(single?single[2]:reverse[2]).replace(/\\leq?/,'<=').replace(/\\geq?/,'>=');if(reverse)op=({'<':'>','>':'<','<=':'>=','>=':'<='})[op];return {latex:'x'+op+bound,xLabel:variable,yLabel:'',boundary:bound};}const explicit=source.match(/^[a-z](?:_\{[^}]+\})?\(x\)=(.+)$/i);if(explicit)return {latex:'y='+explicit[1]};const model=source.match(/^([A-Za-z])=(.+)$/);if(model&&!/[xy]/.test(model[2])){const letters=Array.from(new Set((model[2].replace(/\\[A-Za-z]+/g,'').replace(/\bpi\b/g,'').match(/[A-Za-z]/g)||[]).filter(c=>c!=='e')));if(letters.length===1&&letters[0]!==model[1]){const variable=letters[0];const pattern=new RegExp('(^|[^A-Za-z\\\\])'+variable+'(?![A-Za-z])','g');return {latex:'y='+model[2].replace(pattern,'$1x'),xLabel:variable,yLabel:model[1],positive:variable==='r'};}}return {latex:source};}
let lessonDesmosResize;
const observedExpressionRows=new Set();
function sizeLessonExpressionList(){
 if(!lessonDesmosHost?.clientHeight||!lessonDesmosResize)return;
 // Desmos 1.12 uses its narrow layout for the bottom expression list.
 const controller=lessonDesmos.controller||lessonDesmos._calc?.controller;
 if(!controller?.dispatch||!controller.isNarrow?.())return;
 const rows=[...lessonDesmosHost.querySelectorAll('.dcg-expressionitem')].filter(row=>row.offsetHeight).slice(0,2);
 const listTop=lessonDesmosHost.querySelector('.dcg-expression-top-bar');
 const measured=new Set([...rows,listTop].filter(Boolean));
 for(const row of observedExpressionRows){
  if(!measured.has(row)){lessonDesmosResize.unobserve(row);observedExpressionRows.delete(row);}
 }
 for(const row of measured){
  if(!observedExpressionRows.has(row)){lessonDesmosResize.observe(row);observedExpressionRows.add(row);}
 }
 const rowHeight=rows.reduce((height,row)=>height+row.offsetHeight,0);
 const target=Math.min(Math.round(lessonDesmosHost.clientHeight*.42), (listTop?.offsetHeight||46)+rowHeight+(rows.length<2?54:0)+4);
 if(target===sizeLessonExpressionList.lastHeight)return;
 sizeLessonExpressionList.lastHeight=target;
 controller.dispatch({type:'resize-exp-list',expListHeight:target});
}
async function ensureLessonDesmos(){
 await loadLessonScript('https://www.desmos.com/api/v1.12/calculator.js?apiKey='+encodeURIComponent(LESSON_DESMOS_KEY),()=>!!window.Desmos?.GraphingCalculator);
 if(!lessonDesmosHost){
  lessonDesmosHost=document.createElement('div');
  lessonDesmosHost.id='lesson-desmos-live';
  const wrap=$('calculator-desmos-frame').parentElement;
  const original=document.createElement('a');
  original.id='lesson-desmos-original';
  const graphPage = URL.createObjectURL(new Blob(["\u003c!doctype html>\n\u003chtml lang=\"en\">\n\u003chead>\n  \u003cmeta charset=\"utf-8\">\n  \u003cmeta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n  \u003ctitle>Desmos Graph · Nexus Lesson Flow\u003c/title>\n  \u003cstyle>\n    html, body, #graph { width:100%;height:100%;margin:0; }\n    body { font:16px system-ui,sans-serif;color:#122f4b; }\n    #graph-status { position:absolute;z-index:5;top:12px;left:12px;margin:0;padding:8px 14px;background:#e0effa;border-radius:6px; }\n  \u003c/style>\n  \u003cscript defer src=\"https://www.desmos.com/api/v1.12/calculator.js?apiKey=dcb31709b452b1cf9dc26972add0fda6\">\u003c/script>\n  \n\u003c/head>\n\u003cbody>\n  \u003cmain id=\"graph\" aria-label=\"Desmos graph\">\u003c/main>\n  \u003cp id=\"graph-status\" role=\"status\">Loading graph…\u003c/p>\n\u003cscript>window.addEventListener(\"DOMContentLoaded\", () => {\n(() => {\n  const status = document.getElementById('graph-status');\n  try {\n    if (!window.Desmos?.GraphingCalculator) {\n      status.textContent = 'Desmos could not load. Refresh to try again.';\n      return;\n    }\n    const reference = location.hash.slice(1);\n    let snapshot = null;\n    if (reference.startsWith('state=')) {\n      snapshot = decodeURIComponent(reference.slice(6));\n    } else if (reference) {\n      const key = 'nexus-desmos-graph:' + reference;\n      snapshot = sessionStorage.getItem(key) || localStorage.getItem(key);\n      if (snapshot) sessionStorage.setItem(key, snapshot);\n    }\n    const calculator = Desmos.GraphingCalculator(document.getElementById('graph'), {autosize:true});\n    if (snapshot) calculator.setState(JSON.parse(snapshot));\n    if (reference && !snapshot) {\n      status.textContent = 'This graph snapshot is unavailable. Open it again from Nexus Lesson Flow.';\n    } else {\n      status.hidden = true;\n    }\n  } catch (error) {\n    status.textContent = 'This graph could not be restored. Open it again from Nexus Lesson Flow.';\n  }\n})();\n\n});\u003c/script>\n\u003c/body>\n\u003c/html>\n"], {type:'text/html'}));
  original.href=graphPage;
  original.target='_blank';
  original.rel='noopener';
  original.setAttribute('aria-label','Open graph in new tab');
  original.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 5h6v6m0-6-9 9m-1-7H5v12h12v-4"/></svg>';
  original.title='Open this Desmos graph and its current expressions in a new tab';
  original.addEventListener('click',event=>{
   const snapshot=JSON.stringify(lessonDesmos.getState());
   original.href=graphPage+'#state='+encodeURIComponent(snapshot);
  });
  wrap.append(lessonDesmosHost);
  $('desmos-dialog').querySelector('.calculator-header').append(original);
  lessonDesmos=Desmos.GraphingCalculator(lessonDesmosHost,{expressions:true,keypad:true,autosize:true});
  lessonDesmosHost.querySelector('.dcg-api-trial-notice button.dcg-api-trial-notice-close')?.click();
  const state=lessonDesmos.getState();
  if(state.expressions.list.length<2){
   state.expressions.list.push({id:'lesson-second-line',type:'expression',latex:''});
   lessonDesmos.setState(state);
  }
  const controller=lessonDesmos.controller||lessonDesmos._calc?.controller;
  if(controller?.isNarrow){
   controller.isNarrow=()=>true;
   lessonDesmos.resize();
  }
  lessonDesmosResize=new ResizeObserver(()=>requestAnimationFrame(sizeLessonExpressionList));
  lessonDesmosResize.observe(lessonDesmosHost);
  lessonDesmos.observeEvent('change',()=>{
   requestAnimationFrame(sizeLessonExpressionList);
   if(!lessonIntersectionInputs)return;
   const state=new Map(lessonDesmos.getExpressions().map(expression=>[expression.id,expression.latex]));
   if(lessonIntersectionInputs.some(([id,latex])=>state.get(id)!==latex))clearLessonIntersection();
  });
 }
 syncLessonDesmos();
 return lessonDesmos;
}
function uniqueLessonIntersection(specs){
 const [first,second]=specs;
 if(specs.length===1&&first.exponentialIntersection)return first.exponentialIntersection;
 const relations=specs.flatMap(spec=>spec.extraLatex?[spec,{latex:spec.extraLatex}]:[spec]);
 if(relations.length!==2||relations.some(spec=>/[<>]|\\(?:le|ge)\b/.test(spec.latex)))return null;
 if(second?.xLabel&&first.xLabel&&(first.xLabel!==second.xLabel||first.yLabel!==second.yLabel))return null;
 try{
  const polynomials=relations.map(spec=>{
   if(spec.linearCoefficients||!/^y=/.test(spec.latex))return null;
   const {n,d}=ldParse(spec.latex);
   return d.length===1?n.map(value=>ldDiv(value,d[0])):null;
  });
  const number=value=>Number(value.n)/Number(value.d);
  const lines=relations.map((spec,i)=>{
   const p=polynomials[i];
   return spec.linearCoefficients||(p&&p.length<=2?[number(p[1]||ldZero()),-1,-number(p[0])]:null);
  });
  if(lines.every(Boolean)){
   const [[a,b,c],[d,e,f]]=lines;
   const det=a*e-b*d;
   if(!Number.isFinite(det)||Math.abs(det)<=1e-12*Math.max(Math.abs(a*e),Math.abs(b*d)))return null;
   return [(c*e-b*f)/det,(a*f-c*d)/det];
  }
  if(polynomials.every(Boolean)){
   const difference=ldPolyAdd(polynomials[0],polynomials[1],true);
   if(difference.length!==3)return null;
   const [c,b,a]=difference;
   const discriminant=ldAdd(ldMul(b,b),ldNeg(ldMul(ldFraction(4n),ldMul(a,c))));
   if(discriminant.n)return null;
   const root=ldDiv(ldNeg(b),ldMul(ldFraction(2n),a));
   const y=polynomials[0].reduceRight((value,coefficient)=>ldAdd(ldMul(value,root),coefficient),ldZero());
   return [number(root),number(y)];
  }
 }catch{}
 return null;
}
const lessonIntersectionID='lesson-graph-intersection';
let lessonIntersectionInputs=null;
function clearLessonIntersection(){
 if(!lessonIntersectionInputs)return;
 lessonIntersectionInputs=null;
 lessonDesmos.removeExpression({id:lessonIntersectionID});
 const notice=$('lesson-graph-notice');
 if(notice?.dataset.intersection){delete notice.dataset.intersection;notice.hidden=true;}
}
function showLessonIntersection(point,inputs,variable){
 const display=point.map(value=>String(Number(value.toPrecision(10))));
 const latex=point.map(value=>String(value).replace(/e([+-]?\d+)$/,'\\cdot 10^{$1}'));
 const coordinates='('+display.join(', ')+')';
 lessonIntersectionInputs=inputs;
 lessonDesmos.setExpression({id:lessonIntersectionID,latex:'('+latex.join(',')+')',color:'#b51630',pointSize:'13',showLabel:true,label:coordinates});
 lessonGraphMessage('Intersection '+coordinates+(variable?' · Solution: '+variable+' = '+display[0]:''));
 $('lesson-graph-notice').dataset.intersection='true';
}

let graphEquationReview=null;
function setGraphEquationReview(review){
 if(graphEquationReview!==review&&graphEquationReview?.hasAttribute('data-equation-graph-paired')){
  graphEquationReview.removeAttribute('data-equation-graph-paired');
  graphEquationReview.style.setProperty('--equation-preview-width',maximizedPreviewWidth()+'px');
 }
 graphEquationReview=review;
 $('desmos-dialog').toggleAttribute('data-question-graph',Boolean(review?.hasAttribute('data-equation-card')));
}
function equationGraphPlacement(){
 const review=graphEquationReview,calculator=$('desmos-dialog');
 if(!review?.open||!review.hasAttribute('data-equation-maximized')||!calculator.open||calculator.hidden||calculatorIsOpen('ti84')||desmosInColumn2){
  review?.removeAttribute('data-equation-graph-paired');
  return null;
 }
 const stacked=innerWidth<660;
 const width=stacked?innerWidth:Math.round(innerWidth*.44);
 const height=stacked?Math.round(innerHeight*.4):innerHeight;
 review.style.setProperty('--equation-preview-width',width+'px');
 review.style.setProperty('--equation-preview-height',height+'px');
 review.setAttribute('data-equation-graph-paired','');
 return {left:stacked?0:width,top:stacked?height:0,width:stacked?innerWidth:innerWidth-width,height:stacked?innerHeight-height:innerHeight};
}

let lessonFitToken=0;
function fitLessonGraph(specs,point){if(!lessonDesmos)return;const token=++lessonFitToken;const host=lessonDesmosHost;const aspect=Math.max(.5,Math.min(3,(host?.clientWidth||600)/Math.max(1,(host?.clientHeight||600)*.65)));const frame=(left,right,bottom,top)=>{if(token!==lessonFitToken)return;lessonDesmos.setMathBounds({left,right,bottom,top});};if(point){const [x,y]=point;const h=Math.max(3,Math.abs(y)*.18,Math.abs(x)*.12/aspect),w=h*aspect;frame(x-w,x+w,y-h,y+h);return;}if(specs.length===1&&specs[0].equationBounds){frame(...specs[0].equationBounds);return;}const two=specs.filter(s=>s.intercepts);if(two.length){const xs=[0,...two.map(s=>s.intercepts[0]),...specs.flatMap(s=>s.boundaries||[s.boundary]).filter(Number.isFinite)],ys=[0,...two.map(s=>s.intercepts[1])];for(let i=0;i<two.length;i++)for(let j=i+1;j<two.length;j++){const [a,b,c]=two[i].linearCoefficients,[d,e,f]=two[j].linearCoefficients,det=a*e-b*d;if(Math.abs(det)>1e-10){const x=(c*e-b*f)/det,y=(a*f-c*d)/det;if(Number.isFinite(x)&&Number.isFinite(y)){xs.push(x);ys.push(y);}}}const lo=Math.min(...xs),hi=Math.max(...xs),bot=Math.min(...ys),top=Math.max(...ys),xp=Math.max(2,(hi-lo)*.25),yp=Math.max(2,(top-bot)*.25);const cx=(lo+hi)/2,cy=(bot+top)/2,hw=Math.max((hi-lo)/2+xp,((top-bot)/2+yp)*aspect),hh=hw/aspect;frame(cx-hw,cx+hw,cy-hh,cy+hh);return;}const boundaries=specs.flatMap(s=>s.boundaries||[s.boundary]).filter(Number.isFinite);if(boundaries.length){const low=Math.min(...boundaries),high=Math.max(...boundaries),pad=Math.max(2,Math.min(25,Math.max(Math.abs(low),Math.abs(high))*.08),(high-low)*.25);const half=(high-low+2*pad)/(2*aspect);frame(low-pad,high+pad,-half,half);return;}const linear=specs.length===1&&specs[0].latex.replace(/\s/g,'').match(/^y=([+-]?(?:\d+(?:\.\d+)?)?)x([+-]\d+(?:\.\d+)?)?$/);if(linear){const m=linear[1]===''||linear[1]==='+'?1:linear[1]==='-'?-1:Number(linear[1]),c=Number(linear[2]||0);if(m&&Number.isFinite(c/m)){const root=-c/m,lo=Math.min(0,root),hi=Math.max(0,root),pad=Math.max(3,(hi-lo)*.25),l=lo-pad,r=hi+pad,ys=[m*l+c,m*r+c,0],bottom=Math.min(...ys),top=Math.max(...ys),yp=Math.max(1,(top-bottom)*.1);frame(l,r,bottom-yp,top+yp);return;}}const positive=specs.length>0&&specs.every(s=>s.positive);const left=positive?0.2:-10,right=10,xs=Array.from({length:81},(_,i)=>left+(right-left)*i/80).filter(x=>Math.abs(x)>0.0001);const samples=[],features=[];let pending=0,done=false,collecting=true;const helpers=[];
function finish(){if(done||pending||collecting||token!==lessonFitToken)return;done=true;const values=samples.filter(Number.isFinite).filter(y=>Math.abs(y)<1e10).sort((a,b)=>a-b);let bottom=-10,top=10;if(values.length>=5){bottom=values[Math.floor((values.length-1)*.05)];top=values[Math.floor((values.length-1)*.95)];const pad=Math.max(1,(top-bottom)*.14);bottom-=pad;top+=pad;}let l=positive?0:left-1,r=right+1;if(features.length){if(bottom>0&&top>0)bottom=0;if(top<0&&bottom<0)top=0;}frame(l,r,bottom,top);for(const h of helpers)h.unobserve?.('listValue.classroomFit');}
for(const spec of specs.flatMap(s=>s.extraLatex?[s,{latex:s.extraLatex}]:[s])){const match=spec.latex.match(/^y=(.+)$/);if(!match||!/(^|[^A-Za-z\\])x(?![A-Za-z])/.test(match[1]))continue;const list='\\left['+xs.map(x=>Number(x.toFixed(5))).join(',')+'\\right]';const latex=match[1].replace(/(^|[^A-Za-z\\])x(?![A-Za-z])/g,(_,before)=>before+'\\left('+list+'\\right)');try{const h=lessonDesmos.HelperExpression({latex});helpers.push(h);pending++;let received=false;const read=()=>{if(received||!Array.isArray(h.listValue))return;received=true;samples.push(...h.listValue);for(let i=1;i<h.listValue.length;i++){const a=h.listValue[i-1],b=h.listValue[i];if(Number.isFinite(a)&&Number.isFinite(b)&&(a===0||b===0||a*b<0))features.push(xs[i]);}pending--;finish();};h.observe('listValue.classroomFit',read);read();}catch(e){}}
collecting=false;setTimeout(()=>{pending=0;finish();},1000);if(!pending)finish();}
async function graphLessonEquations(text,review=null){
 const equations=String(text).split(/\n+/).map(cleanLessonEquation).filter(Boolean).map(e=>{const n=normalizeLessonRelation(e);return /[<>]/.test(n)?n:e;});
 if(!equations.length)throw new Error('Enter or correct an equation first.');
 if(equations.length>15||equations.some(e=>e.length>1000))throw new Error('Graph up to 15 equations at a time, one per line.');
 const graphPanel=$('desmos-dialog');
 const graphUnderQuestion=review?.hasAttribute('data-equation-card');
 if(graphUnderQuestion){
  setDesmosColumn(true);
  if(review.parentElement.id==='nexus-overview-framing')window.orderNexusLessonPopout?.(review,true);
  window.orderNexusLessonPopout?.(graphPanel,true);
 }
 openCalculator('desmos',review?.querySelector('.graph-submit-equation')||$('open-desmos'),review);
 await ensureLessonDesmos();
 if(!calculatorIsOpen('desmos'))return;
 clearLessonIntersection();
 for(const sourceEquation of equations){
  let id=lessonEquationGraphIDs.get(sourceEquation);
  if(!id){
   const blank=lessonDesmos.getExpressions().find(item=>item.type==='expression'&&!item.latex);
   id=blank?.id||'lesson-equation-'+(++lessonDesmosSequence);
   for(const [source,existingID] of lessonEquationGraphIDs){
    if(existingID===id)lessonEquationGraphIDs.delete(source);
   }
   lessonEquationGraphIDs.set(sourceEquation,id);
  }
  // Plot explicit functions as relations so two questions using f(x) can coexist.
  const spec=lessonGraphSpec(sourceEquation);
  let latex=spec.latex;
  if(/[<>]/.test(latex))latex=latex.replace(/<\s*=/g,'\\le ').replace(/>\s*=/g,'\\ge ');
  lessonDesmos.setExpression({id,latex});
  if(spec.extraLatex)lessonDesmos.setExpression({id:id+"-rhs",latex:spec.extraLatex});
 }
 const existing=new Map(lessonDesmos.getExpressions().map(expression=>[expression.id,expression.latex]));
 const plotted=Array.from(lessonEquationGraphIDs,([source,id])=>({source,id,spec:lessonGraphSpec(source)})).filter(({id})=>existing.has(id));
 const specs=plotted.map(({spec})=>spec);
 const current=plotted.find(({source})=>source===equations.at(-1));
 const group=equations.length===1&&current?.spec.extraLatex?[current]:plotted;
 const reads=group.flatMap(({id,spec})=>spec.extraLatex?[[id,spec.latex],[id+'-rhs',spec.extraLatex]]:[[id,spec.latex]]);
 const candidate=reads.every(([id,latex])=>existing.get(id)===latex)?uniqueLessonIntersection(group.map(({spec})=>spec)):null;
 const point=candidate?.every(Number.isFinite)?candidate:null;
 const axisSpecs=point?group.map(({spec})=>spec):specs;
 const named=axisSpecs.length>0&&axisSpecs[0].xLabel&&axisSpecs.every(s=>s.xLabel===axisSpecs[0].xLabel&&s.yLabel===axisSpecs[0].yLabel);
 lessonDesmos.updateSettings({xAxisLabel:named?axisSpecs[0].xLabel:'',yAxisLabel:named?axisSpecs[0].yLabel:''});
 if(point)showLessonIntersection(point,reads,group.length===1?group[0].spec.xLabel:'');
 requestAnimationFrame(()=>{
  lessonDesmos.resize();
  sizeLessonExpressionList();
  fitLessonGraph(specs,point);
  if(!graphUnderQuestion||graphEquationReview!==review||!calculatorIsOpen('desmos'))return;
  const column=graphPanel.parentElement;
  const questionFits=review.parentElement===column&&
   graphPanel.getBoundingClientRect().bottom-review.getBoundingClientRect().top<=column.clientHeight;
  window.revealNexusLessonPopout?.(questionFits?review:graphPanel);
  lessonDesmosHost.tabIndex=-1;
  lessonDesmosHost.focus({preventScroll:true});
 });
 return point;
}
window.previewClassroomEquation=target=>{const panel=openLessonGraphReview(target,true);panel.classList.add('image-only-equation-preview');if(!panel.hasAttribute('data-equation-card'))window.bringLatestClassroomImage?.(panel);const exact=readLessonEquation(target);const graph=panel.querySelector('.graph-submit-equation');const valid=canGraphLessonEquation(exact)&&/[=<>]|[a-z]\s*\(/i.test(exact);graph.hidden=!valid;graph.setAttribute('aria-label','Graph in Desmos below the equation');graph.title='Graph in Desmos below the equation';graph.innerHTML='<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 3v18h18M4 18c4 0 4-12 8-12s4 12 8 12"/></svg>';panel.querySelector('.graph-read-picture').hidden=true;};


function equationPreviewGraphSpec(source){
 const compact=source.replace(/\s+/g,'');
 const definition=compact.match(/^([A-Za-z])\(([A-Za-z])\)=(.+)$/);
 const model=compact.match(/^([A-Za-z])=(.+)$/);
 if(definition){
  const [,name,variable,rhs]=definition;
  return {latex:'y='+rhs.replace(/\\[A-Za-z]+|[A-Za-z]+/g,token=>token===variable?'x':token),xLabel:variable,yLabel:name+'('+variable+')'};
 }
 if(model&&model[1]!=='x'){
  const [,dependent,rhs]=model;
  const variables=[...new Set(rhs.match(/\\[A-Za-z]+|[A-Za-z]+/g)||[])].filter(token=>/^[A-Za-z]$/.test(token)&&token!=='e');
  const [variable]=variables;
  if(variables.length===1&&variable!==dependent){
   return {latex:'y='+rhs.replace(/\\[A-Za-z]+|[A-Za-z]+/g,token=>token===variable?'x':token),xLabel:variable,yLabel:dependent};
  }
 }
 return lessonGraphSpec(source);
}
function showGraphBelowEquation(review,value){
 const equations=value.split(/\n+/).map(cleanLessonEquation).filter(Boolean).map(equation=>{
  const relation=normalizeLessonRelation(equation);
  return /[<>]/.test(relation)?relation:equation;
 });
 if(!equations.length||equations.length>15||equations.some(equation=>equation.length>1000))return;
 const specs=equations.map(equationPreviewGraphSpec);
 const expressions=specs.flatMap(spec=>[spec.latex,...(spec.extraLatex?[spec.extraLatex]:[])])
  .map(latex=>latex.replace(/<=/g,'\\le ').replace(/>=/g,'\\ge '));
 const labels=specs[0];
 const shareAxes=specs.every(spec=>spec.xLabel===labels.xLabel&&spec.yLabel===labels.yLabel);
 const point=uniqueLessonIntersection(specs);
 const plot=new URL('./assets/equation-preview-graph.html?v=20261206-fit-width',location.href);
 plot.hash=encodeURIComponent(JSON.stringify({
  expressions,
  featureModels:expressions.map(latex=>{
   try{
    if(/[<>]|\\(?:le|ge)/.test(latex))return null;
    let rational;
    const relation=lessonTwoVariableRelation(latex);
    if(relation?.linearCoefficients){
     const [a,b,c]=relation.linearCoefficients;
     rational={n:[ldFraction(BigInt(Math.round(c*1e9)),1000000000n),ldFraction(BigInt(Math.round(-a*1e9)),1000000000n)],d:[ldFraction(BigInt(Math.round(b*1e9)),1000000000n)]};
    }else if(/^y=/.test(latex))rational=ldParse(latex);
    else return null;
    const convert=p=>p.map(c=>Number(c.n)/Number(c.d));
    const n=convert(rational.n),d=convert(rational.d);
    return [...n,...d].every(Number.isFinite)?{n,d}:null;
   }catch{return null;}
  }),
  apiKey:LESSON_DESMOS_KEY, point:point?.every(Number.isFinite)?point:null,
  bounds:specs.length===1?labels.equationBounds:undefined,
  xAxisLabel:shareAxes?labels.xLabel:undefined,yAxisLabel:shareAxes?labels.yLabel:undefined
 }));
 let region=review.querySelector(':scope > .equation-inline-graph');
 if(!region){
  region=document.createElement('section');
  region.className='equation-inline-graph';
  region.setAttribute('aria-label','Graph below the equation');
  const frame=document.createElement('iframe');
  frame.title='Interactive Desmos graph of the equation';
  region.append(frame);
  review.append(region);
  review.setAttribute('data-inline-equation-graph','');
 }
 const frame=region.querySelector('iframe');
 if(frame.src!==plot.href)frame.src=plot.href;
 requestAnimationFrame(()=>{
  const host=review.parentElement;
  const previewHeight=region.getBoundingClientRect().top-review.getBoundingClientRect().top;
  if(host?.id==='nexus-overview-framing'&&previewHeight+150<=host.clientHeight){
   window.revealNexusLessonPopout?.(review);
  }else region.scrollIntoView({block:'nearest'});
 });
}

let lessonGraphReviewSequence=0;
function openLessonGraphReview(target,inColumnTwo=false){
 const existing=[...document.querySelectorAll('.lesson-graph-review[open]')].find(panel=>panel.previewTarget===target&&panel.classList.contains('equation-preview-card')===inColumnTwo);
 if(existing){window.revealNexusLessonPopout?.(existing);return existing;}
 const panel=document.createElement('dialog');
 const fieldID='lesson-graph-equation-'+(++lessonGraphReviewSequence);
 panel.classList.add('lesson-graph-review');
 panel.classList.toggle('equation-preview-card',inColumnTwo);
 panel.previewTarget=target;
 panel.style.cssText='width:min(680px,90vw);max-height:90dvh;overflow:auto;padding:18px;border:2px solid #248675;border-radius:10px;background:#fff;color:#173c4c;font:16px Arial,sans-serif;box-sizing:border-box';
 panel.innerHTML='<form method="dialog" style="display:flex;align-items:center;justify-content:space-between;gap:12px"><h2 style="margin:0;font-size:21px">Graph this picture in Desmos</h2><button aria-label="Close equation review">× Close</button></form><img alt="Selected lesson graphic" style="display:block;max-width:100%;max-height:30dvh;margin:16px auto;object-fit:contain"><p class="graph-read-status" role="status" aria-live="polite"></p><label for="'+fieldID+'">Review the equation (one per line)</label><textarea id="'+fieldID+'" rows="3" spellcheck="false" placeholder="For example: y=(x^2+4x+2)/(x-3)" style="box-sizing:border-box;width:100%;padding:10px;margin:8px 0;font:20px monospace"></textarea><p style="font-size:14px;margin-top:0">Check exponents, fractions, and signs against the picture. Use ^ for powers and parentheses around fractions. A picture reader cannot infer a formula from a drawn graph.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" class="graph-read-picture">Try reading picture</button><button type="button" class="graph-submit-equation" style="background:#dff4ee;font-weight:bold">Graph in Pane 3</button></div>';
 const cards=inColumnTwo?$('nexus-overview-framing'):null;
 const docked=Boolean(cards);
 panel.toggleAttribute('data-equation-card',docked);
 (docked?cards:document.body).append(panel);
 if(docked){
  panel.setAttribute('aria-label','Equation preview');
  const header=document.createElement('header');
  header.className='equation-card-heading';
  const title=document.createElement('strong');
  title.textContent='Equation';
  const close=document.createElement('button');
  close.type='button';
  close.className='equation-card-close';
  close.setAttribute('aria-label','Close equation preview');
  close.textContent='×';
  close.onclick=()=>panel.close();
  const maximize=document.createElement('button');
  maximize.type='button';
  maximize.setAttribute('data-max','');
  maximize.className='equation-card-close';
  function fitMaximized(){
   if(graphEquationReview===panel&&equationGraphPlacement())return;
   panel.style.setProperty('--equation-preview-width',maximizedPreviewWidth()+'px');
  }
  function syncMaximize(){
   const expanded=panel.hasAttribute('data-equation-maximized');
   maximize.textContent=expanded?'❐':'⛶';
   maximize.setAttribute('aria-label',expanded?'Restore equation to column 2':'Maximize equation preview');
   maximize.title=maximize.getAttribute('aria-label');
   if(expanded)fitMaximized();
   if(graphEquationReview===panel&&calculatorIsOpen('desmos'))positionThirdPaneCalculator();
  }
  maximize.onclick=()=>{
   const expanded=panel.toggleAttribute('data-equation-maximized');
   const host=expanded?document.body:cards;
   if(typeof host.moveBefore==='function')host.moveBefore(panel,null);
   else host.append(panel);
   syncMaximize();
  };
  window.addEventListener('resize',fitMaximized);
  panel.addEventListener('close',()=>{
   window.removeEventListener('resize',fitMaximized);
   if(graphEquationReview===panel){
    setGraphEquationReview(null);
    if(calculatorIsOpen('desmos'))positionThirdPaneCalculator();
   }
  },{once:true});
  syncMaximize();
  header.append(title,panel.querySelector('.graph-submit-equation').parentElement,maximize,close);
  panel.prepend(header);
 }
 const image=panel.querySelector('img'),input=panel.querySelector('textarea'),status=panel.querySelector('.graph-read-status'),read=panel.querySelector('.graph-read-picture'),graph=panel.querySelector('.graph-submit-equation');
 let imageSource='';try{imageSource=lessonGraphicSource(target);}catch(e){}
 image.hidden=!imageSource;if(imageSource)image.src=imageSource;
 const exact=readLessonEquation(target)||'';
 input.value=cleanLessonEquation(exact);
 const say=text=>{if(panel.isConnected)status.textContent=text;};
 panel.show();if(docked){window.dockNexusLessonPopout?.(panel);}else if(inColumnTwo){const frame=$('material-frame').getBoundingClientRect();const left=frame.left+frame.width/2+8;panel.dataset.equationColumnPreview='true';panel.style.setProperty('position','fixed','important');panel.style.setProperty('left',left+'px','important');panel.style.setProperty('right','auto','important');panel.style.setProperty('top',Math.max(8,frame.top)+'px','important');panel.style.setProperty('margin','0','important');panel.style.setProperty('width',Math.max(240,Math.min(frame.right,innerWidth-12)-left)+'px','important');panel.style.setProperty('max-height',Math.max(240,innerHeight-Math.max(8,frame.top)-12)+'px','important');panel.style.zIndex='2147483000';}else placePopout(panel,true);enableFloatingControls(panel,panel.querySelector('form'));
 const readPicture=async()=>{
  if(!imageSource){say('This graphic has no readable image source. Enter the equation above.');return;}
  read.disabled=true;const startingText=input.value;
  say('Reading the picture… The first use downloads the reader and may take a moment.');
  try{
   const canvas=await lessonGraphicCanvas(imageSource);
   await loadLessonScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',()=>!!window.Tesseract?.createWorker);
   if(!lessonOCRWorker){lessonOCRWorker=Tesseract.createWorker('eng',1);lessonOCRWorker.catch(()=>{lessonOCRWorker=null;});}
   const worker=await lessonOCRWorker;const result=await worker.recognize(canvas);
   if(!panel.isConnected)return;
   if(input.value!==startingText){say('Reading finished. Your edits were kept; graph the equation when ready.');return;}
   const text=cleanLessonEquation(result.data.text);
   if(text){input.value=text;say('Picture reading is approximate. Correct the equation before graphing, especially fractions and powers.');}
   else say('No equation was recognized. You can type it above while keeping the picture in view.');
  }catch(e){say('Automatic reading was unavailable for this picture. You can type the equation above and still graph it.');}
  finally{read.disabled=false;}
 };
 read.disabled=!imageSource;read.addEventListener('click',readPicture);
 graph.addEventListener('click',async()=>{
  if(panel.classList.contains('image-only-equation-preview')){
   showGraphBelowEquation(panel,input.value);
   return;
  }
  if(externalDesmos){
   const copied=await openExternalDesmos(input.value.trim());
   say(copied?'Equation copied. Paste it into the Desmos tab.':'Enter or copy the equation into the Desmos tab.');
   return;
  }
  graph.disabled=true;say('Opening Desmos…');try{const point=await graphLessonEquations(input.value,inColumnTwo?panel:null);if(!point)say('Graph ready.');if(!inColumnTwo){panel.close();panel.remove();}}catch(e){say(e.message||'Desmos could not load. Try again.');}finally{graph.disabled=false;}});
 panel.addEventListener('close',()=>panel.remove(),{once:true});
 say(exact?'Equation text found. Check it, then graph in Desmos.':'Try the picture reader, or type the equation while viewing the picture.');
 if(!exact&&imageSource)readPicture();
 return panel;
}

const LESSON_MATH_GLYPHS={"im-g-756b013e41fb2487eca3": "2", "im-g-77e92f17697e26492670": "+", "im-g-117a58d5f18a978aaa4f": "7", "im-g-7e8e68a2ee83aeb86e30": "−", "im-g-7d7db5ed9b8e5b453251": "·", "im-g-0e34d5ded16eeea0af6d": "÷", "im-g-2ad3e8645201a683d5f5": "1", "im-g-03ed85b68d043cec3e93": "0", "im-g-380943576599e00847ef": ".", "im-g-f7a789dfbacc2d97e1ac": "3", "im-g-c82bd7d9e35c6d348c17": " ", "im-g-ae8b1ed59b56361d92e1": "(", "im-g-13e1f9ed19576a0c3b43": ")", "im-g-5152d0a3a8c7033f4781": "4", "im-g-c85c3f343ebb738c647d": "=", "im-g-6683b480cf247746a0f3": "𝐴", "im-g-fb6ec8033cf9424ec2c0": "𝑎", "im-g-b381d83e4f08e31da07c": "𝑏", "im-g-ec478237f32a27754ada": "9", "im-g-e8bf517563203374e39d": "5", "im-g-21ffd815923d5df6640f": "(", "im-g-33d1e3425a8b68035dbb": ")", "im-g-2902ed33b89bbe5f2b1c": "Σ", "im-g-63fe58eece510246ac07": "𝑥", "im-g-0520002b1e2c675ab7ed": "–", "im-g-4be5597e496422e630ef": ">", "im-g-58724f44690f3216094a": "Q", "im-g-94a7f5e6fea544e6698e": "I", "im-g-b2a64a85b420394ebdb5": "R", "im-g-332143a7b0d2b00efc17": "<", "im-g-d62009277da6f9253396": "6", "im-g-b80dff87bfcfc41f15ac": "𝐶", "im-g-6e4d868075bf621946f0": "𝐹", "im-g-734690af45d80a252aa0": "𝑚", "im-g-4b8864343e5289115294": "𝑛", "im-g-744247d4aee509c31948": "𝑠", "im-g-e669c24c4081351eaf36": "𝑡", "im-g-377d6b50e9c41e9ab8ec": "≤", "im-g-b30c00a1634bb1fd52fc": "8", "im-g-bbf6f1b3ecd2c685a0b6": "o", "im-g-5060952b1b589ca6e805": "r", "im-g-5c5e1f1d081dfefbcb3c": "𝑑", "im-g-604ec47378fa8da2af98": "≥", "im-g-4d1911ef8571443be496": "𝑇", "im-g-15d6bd73d899ef44d1e0": "𝑐", "im-g-8159cc5ebe654497abd4": "𝑓", "im-g-be894e24e37314da9a7f": "𝑝", "im-g-9c89338a9d8cd2d5e8ef": "𝐸", "im-g-a4ab84d362040718c96f": "𝑉", "im-g-4443c774fc449f382332": "𝑞", "im-g-0144ece6a2a3ac5f003a": "𝑣", "im-g-0f5b7bf14d58cd5fb0a4": "𝑤", "im-g-5ff09f000ac468305cb4": "𝑦", "im-g-fabba1f7066990879e35": "𝑟", "im-g-70c980033faec7e18ea0": "𝐵", "im-g-f64b27fd68829b133c9d": "𝐷", "im-g-4f5c24058210583c8415": "𝑀", "im-g-47e06536fbc1dc071eb2": "𝑁", "im-g-b806f87b6fe131247eaa": "𝑔", "im-g-93322cb618d94d9f3fa1": "𝑢", "im-g-62a9527c3863dd6e457a": "𝑃", "im-g-cd31d7399862a27edde5": ",", "im-g-09de1776f8dedfba52d0": "𝑊", "im-g-1bc04de7cbcf435db38f": "ℎ", "im-g-9fc6b5ddb15ab840841f": "ℓ", "im-g-e4c54dff85f980c4bfb1": "𝑆", "im-g-2f90888e9cb2ee01e331": "-", "im-g-902293f2a9e51b72e9d4": "i", "im-g-7b0b79fa438c1e871b2d": "g", "im-g-5d3857b3668674fbbbea": "n", "im-g-1d9d451c862b1dfc2fc9": "a", "im-g-36065bd8a4ce95a187dd": "l", "im-g-6644398a082150d210b0": "e", "im-g-0c3dcdb1e86e3bbb1efa": "q", "im-g-99b73e846c5112e8b4e2": "u", "im-g-ed6adcfce7b800431198": "t", "im-g-7ed8f68643c334b39297": "p", "im-g-20e7f572d9622721b235": "y", "im-g-622af643785de546d4c3": "h", "im-g-4df5878d66796e567dd6": "c", "im-g-a322e1e2613313ed33ba": "m", "im-g-2cd5c73ef6d97d694db0": "v", "im-g-cbcc9f5a108f9b1d5bf7": "b", "im-g-62e088433a58d61da106": "k", "im-g-a21d1baacbc632938ed7": "s", "im-g-819a9752e4b7e8d64fb5": "f", "im-g-3bce397057634c0b68dc": "d", "im-g-f23bbaaae4ca7c067f21": "∘", "im-g-560e701c9f1202a6e43b": "𝑙", "im-g-b353be79d0fc59d7b358": "𝜋", "im-g-27b1a9316301b9970a69": "𝑅", "im-g-24ec5d149e5bab529a0f": "{", "im-g-d8ccfd2c1a95e5c1b193": "𝑧", "im-g-dc3583d0f09bc15d20a6": "E", "im-g-645279f914ce556a27d1": "A", "im-g-6e206b309c7e3860fd8f": "B", "im-g-91dfdbee5d4ab195f452": "⎧", "im-g-d3fc5892f7d44668306e": "⎩", "im-g-2a762b875dfcd70d8fce": "⎨", "im-g-8c8def236cafc56ebf4f": "𝑒", "im-g-689d4ad5aaa4f0dbd1d8": "{", "im-g-374b6163f4fc30075b1c": "≈", "im-g-0ccc47918bba10559031": ":", "im-g-c959b20a8253a0e2cc2e": "C", "im-g-14f551029691b79773f6": "𝑘", "im-g-a2c49f41aac50fe84487": "𝐺", "im-g-b4863846d10e8aea63bb": "J", "im-g-d35725d360c75e4c5b46": "D", "im-g-423b5246cf4f47aa06cb": "𝑂", "im-g-943139b98fe0adc260a9": "≠", "im-g-a99677ba39e6a2c16daa": "F", "im-g-a6366ef017e749c67f71": "𝐻", "im-g-30ea0a88fea5571446a0": "𝐿", "im-g-04077816e647589a40ab": "𝐾", "im-g-33390c8397f6b4c466b4": "⎪", "im-g-b77c96eade24ae05af17": "|", "im-g-f4f230270e6d73583b99": "𝑗", "im-g-76c231d627970f05df24": "𝑄", "im-g-691ff16c3a1cc960d701": "?", "im-g-0b98b2d730d61ead33be": "(", "im-g-e56850efe86d3fd85029": ")", "im-g-d1cc127b9abb6f230f8d": "[", "im-g-97707d983b7883e573a1": "Y", "im-g-2ad5967a5175ef12a143": "]", "im-g-acf951df600ed602aa5e": "%", "im-g-a562814201a752401dbd": "(", "im-g-f4ef4c9b819024eebee0": ")", "im-g-4444abe64d3c4f7b51a9": "𝑖", "im-g-6c5671bafb4eb57d4a13": "x", "im-g-08d2ec8903ad6451b214": "(", "im-g-7c2f7330efa2f9ea105a": ")", "im-g-89d2aa16845be9d5ee5a": "√", "im-g-032402ee3af42016e19a": "O", "im-g-d84cc73a913152054c09": "S", "im-g-afdea34ee84a2d73d26e": "w", "im-g-699ba729ee3232574bf8": "z", "im-g-3a1853df10a6f4dcf668": "_", "im-g-ee038589a0bb5bd0cd93": "N", "im-g-cdd4ba7a8a42a95e35d0": "𝑈", "im-g-f18c8af8c5b1d39b16be": "±", "im-g-c011c5d37fe14f847e20": "√", "im-g-c192ad7372aa58ede058": "√", "im-g-cbbefcc8b09e24ce03b0": "M", "im-g-3b4e0c2ba5c34454c59e": "U", "im-g-0280bffde9b406c3fb5b": "𝐼", "im-g-4ca4a965f73c9e88ca5e": "…", "im-g-158ebfbe07a24a1a8d00": "𝐽", "im-g-4aa662bf50b02762c47b": "⋯", "im-g-34a3d9d2f8b445bbff6b": "𝑍", "im-g-335bc78b92ce40384ea4": "/", "im-g-1ce9cc23d7d2434aee79": "×", "im-g-d82e41b2418b5d17a985": "√", "im-g-dcc6d2e8bd071c9bb875": "ʹ", "im-g-2f349a0b6398fe479431": "𝜃", "im-g-ef5ad70719a772b2f804": "j", "im-g-d674699243eeacd9d70d": "⊥", "im-g-a26669f9857ed2aa21da": "≅", "im-g-452f9af786fd842872b6": "𝑋", "im-g-f361ccfedbc1215ea26b": "∠", "im-g-86397b355f2f82ec562f": "△", "im-g-ff695270cea53e3e2ed8": "𝑌", "im-g-b1596db98812e67018b2": "‖", "im-g-dcca7c5b6f984d4cae42": "𝑜", "im-g-f076416e635812d09577": "∼", "im-g-dec6253ef5251e8185dc": "↔", "im-g-70c0e7a34d92b0f5e30a": "→", "im-g-2892e37d67179f5b9af4": "←", "im-g-a6c031b760e01875e3e1": "𝛽", "im-g-12438039f1fd1862b461": "𝛼", "im-g-3b0a51a2cf25365c4e3c": "→", "im-g-3b636ae0616895cdbf2f": "T", "im-g-3ca93ec19c7ac15d2b07": "X", "teacher-g-756b013e41fb2487eca3": "2", "teacher-g-b30c00a1634bb1fd52fc": "8", "teacher-g-0e34d5ded16eeea0af6d": "÷", "teacher-g-c85c3f343ebb738c647d": "=", "teacher-g-f7a789dfbacc2d97e1ac": "3", "teacher-g-380943576599e00847ef": ".", "teacher-g-e8bf517563203374e39d": "5", "teacher-g-2ad3e8645201a683d5f5": "1", "teacher-g-7d7db5ed9b8e5b453251": "·", "teacher-g-5152d0a3a8c7033f4781": "4", "teacher-g-ae8b1ed59b56361d92e1": "(", "teacher-g-7e8e68a2ee83aeb86e30": "−", "teacher-g-13e1f9ed19576a0c3b43": ")", "teacher-g-fb6ec8033cf9424ec2c0": "𝑎", "teacher-g-b381d83e4f08e31da07c": "𝑏", "teacher-g-4b8864343e5289115294": "𝑛", "teacher-g-f0e747db27432604771a": "𝜎", "teacher-g-744247d4aee509c31948": "𝑠", "teacher-g-2902ed33b89bbe5f2b1c": "Σ", "teacher-g-c82bd7d9e35c6d348c17": " ", "teacher-g-63fe58eece510246ac07": "𝑥", "teacher-g-117a58d5f18a978aaa4f": "7", "teacher-g-03ed85b68d043cec3e93": "0", "teacher-g-77e92f17697e26492670": "+", "teacher-g-d62009277da6f9253396": "6", "teacher-g-ec478237f32a27754ada": "9", "teacher-g-4be5597e496422e630ef": ">", "teacher-g-76c231d627970f05df24": "𝑄", "teacher-g-0280bffde9b406c3fb5b": "𝐼", "teacher-g-27b1a9316301b9970a69": "𝑅", "teacher-g-2f90888e9cb2ee01e331": "-", "teacher-g-cd31d7399862a27edde5": ",", "teacher-g-734690af45d80a252aa0": "𝑚", "teacher-g-15d6bd73d899ef44d1e0": "𝑐", "teacher-g-be894e24e37314da9a7f": "𝑝", "teacher-g-332143a7b0d2b00efc17": "<", "teacher-g-b80dff87bfcfc41f15ac": "𝐶", "teacher-g-a4ab84d362040718c96f": "𝑉", "teacher-g-6e4d868075bf621946f0": "𝐹", "teacher-g-9c89338a9d8cd2d5e8ef": "𝐸", "teacher-g-5c5e1f1d081dfefbcb3c": "𝑑", "teacher-g-4443c774fc449f382332": "𝑞", "teacher-g-e669c24c4081351eaf36": "𝑡", "teacher-g-0144ece6a2a3ac5f003a": "𝑣", "teacher-g-0f5b7bf14d58cd5fb0a4": "𝑤", "teacher-g-5ff09f000ac468305cb4": "𝑦", "teacher-g-4d1911ef8571443be496": "𝑇", "teacher-g-fabba1f7066990879e35": "𝑟", "teacher-g-f64b27fd68829b133c9d": "𝐷", "teacher-g-4f5c24058210583c8415": "𝑀", "teacher-g-47e06536fbc1dc071eb2": "𝑁", "teacher-g-b806f87b6fe131247eaa": "𝑔", "teacher-g-93322cb618d94d9f3fa1": "𝑢", "teacher-g-e4c54dff85f980c4bfb1": "𝑆", "teacher-g-377d6b50e9c41e9ab8ec": "≤", "teacher-g-604ec47378fa8da2af98": "≥", "teacher-g-1bc04de7cbcf435db38f": "ℎ", "teacher-g-8159cc5ebe654497abd4": "𝑓", "teacher-g-09de1776f8dedfba52d0": "𝑊", "teacher-g-6683b480cf247746a0f3": "𝐴", "teacher-g-9fc6b5ddb15ab840841f": "ℓ", "teacher-g-36065bd8a4ce95a187dd": "l", "teacher-g-6644398a082150d210b0": "e", "teacher-g-5d3857b3668674fbbbea": "n", "teacher-g-7b0b79fa438c1e871b2d": "g", "teacher-g-ed6adcfce7b800431198": "t", "teacher-g-622af643785de546d4c3": "h", "teacher-g-afdea34ee84a2d73d26e": "w", "teacher-g-902293f2a9e51b72e9d4": "i", "teacher-g-3bce397057634c0b68dc": "d", "teacher-g-560e701c9f1202a6e43b": "𝑙", "teacher-g-24ec5d149e5bab529a0f": "{", "teacher-g-d8ccfd2c1a95e5c1b193": "𝑧", "teacher-g-b353be79d0fc59d7b358": "𝜋", "teacher-g-14f551029691b79773f6": "𝑘", "teacher-g-8c8def236cafc56ebf4f": "𝑒", "teacher-g-91dfdbee5d4ab195f452": "⎧", "teacher-g-d3fc5892f7d44668306e": "⎩", "teacher-g-2a762b875dfcd70d8fce": "⎨", "teacher-g-33390c8397f6b4c466b4": "⎪", "teacher-g-0520002b1e2c675ab7ed": "–", "teacher-g-0b98b2d730d61ead33be": "(", "teacher-g-e56850efe86d3fd85029": ")", "teacher-g-70c980033faec7e18ea0": "𝐵", "teacher-g-f23bbaaae4ca7c067f21": "∘", "teacher-g-374b6163f4fc30075b1c": "≈", "teacher-g-943139b98fe0adc260a9": "≠", "teacher-g-b77c96eade24ae05af17": "|", "teacher-g-a99677ba39e6a2c16daa": "F", "teacher-g-30ea0a88fea5571446a0": "𝐿", "teacher-g-f4f230270e6d73583b99": "𝑗", "teacher-g-62a9527c3863dd6e457a": "𝑃", "teacher-g-645279f914ce556a27d1": "A", "teacher-g-cbcc9f5a108f9b1d5bf7": "b", "teacher-g-5060952b1b589ca6e805": "r", "teacher-g-1d9d451c862b1dfc2fc9": "a", "teacher-g-a322e1e2613313ed33ba": "m", "teacher-g-98b229af683bd7878f76": "L", "teacher-g-4df5878d66796e567dd6": "c", "teacher-g-bbf6f1b3ecd2c685a0b6": "o", "teacher-g-99b73e846c5112e8b4e2": "u", "teacher-g-20e7f572d9622721b235": "y", "teacher-g-0958dc4b462b9898d368": "K", "teacher-g-b4863846d10e8aea63bb": "J", "teacher-g-0ccc47918bba10559031": ":", "teacher-g-dc3583d0f09bc15d20a6": "E", "teacher-g-a21d1baacbc632938ed7": "s", "teacher-g-a6366ef017e749c67f71": "𝐻", "teacher-g-a2c49f41aac50fe84487": "𝐺", "teacher-g-819a9752e4b7e8d64fb5": "f", "teacher-g-04077816e647589a40ab": "𝐾", "teacher-g-a366c70d2895b35fa8c9": "H", "teacher-g-335bc78b92ce40384ea4": "/", "teacher-g-21ffd815923d5df6640f": "(", "teacher-g-33d1e3425a8b68035dbb": ")", "teacher-g-c959b20a8253a0e2cc2e": "C", "teacher-g-8ddb930c142761cb29c2": "{", "teacher-g-b14c9b0d74817d5c932c": "}", "teacher-g-d1cc127b9abb6f230f8d": "[", "teacher-g-2ad5967a5175ef12a143": "]", "teacher-g-08d2ec8903ad6451b214": "(", "teacher-g-7c2f7330efa2f9ea105a": ")", "teacher-g-4444abe64d3c4f7b51a9": "𝑖", "teacher-g-89d2aa16845be9d5ee5a": "√", "teacher-g-f18c8af8c5b1d39b16be": "±", "teacher-g-c192ad7372aa58ede058": "√", "teacher-g-c011c5d37fe14f847e20": "√", "teacher-g-0c3dcdb1e86e3bbb1efa": "q", "teacher-g-d84cc73a913152054c09": "S", "teacher-g-2cd5c73ef6d97d694db0": "v", "teacher-g-7ed8f68643c334b39297": "p", "teacher-g-6c5671bafb4eb57d4a13": "x", "teacher-g-ee038589a0bb5bd0cd93": "N", "teacher-g-653fc100f815428b21c0": "W", "teacher-g-3b636ae0616895cdbf2f": "T", "teacher-g-62e088433a58d61da106": "k", "teacher-g-b2a64a85b420394ebdb5": "R", "teacher-g-d35725d360c75e4c5b46": "D", "teacher-g-cbbefcc8b09e24ce03b0": "M", "teacher-g-3b4e0c2ba5c34454c59e": "U", "teacher-g-158ebfbe07a24a1a8d00": "𝐽", "teacher-g-4aa662bf50b02762c47b": "⋯", "teacher-g-691ff16c3a1cc960d701": "?", "teacher-g-1ce9cc23d7d2434aee79": "×", "teacher-g-1b3f6d74db0b7e9b3f70": "∣", "teacher-g-dcc6d2e8bd071c9bb875": "ʹ", "teacher-g-86397b355f2f82ec562f": "△", "teacher-g-2f349a0b6398fe479431": "𝜃", "teacher-g-423b5246cf4f47aa06cb": "𝑂", "teacher-g-cdd4ba7a8a42a95e35d0": "𝑈", "teacher-g-a562814201a752401dbd": "(", "teacher-g-f4ef4c9b819024eebee0": ")", "teacher-g-d82e41b2418b5d17a985": "√", "teacher-g-ef5ad70719a772b2f804": "j", "teacher-g-34a3d9d2f8b445bbff6b": "𝑍", "teacher-g-452f9af786fd842872b6": "𝑋", "teacher-g-ff695270cea53e3e2ed8": "𝑌", "teacher-g-f361ccfedbc1215ea26b": "∠", "teacher-g-a26669f9857ed2aa21da": "≅", "teacher-g-d674699243eeacd9d70d": "⊥", "teacher-g-b1596db98812e67018b2": "‖", "teacher-g-f076416e635812d09577": "∼", "teacher-g-dcca7c5b6f984d4cae42": "𝑜", "teacher-g-12438039f1fd1862b461": "𝛼", "teacher-g-3b0a51a2cf25365c4e3c": "→", "teacher-g-a6c031b760e01875e3e1": "𝛽", "teacher-g-6e206b309c7e3860fd8f": "B", "teacher-g-3ca93ec19c7ac15d2b07": "X"};
function decodeLessonSVG(target){
 const svg=target.matches('svg')?target:target.querySelector('svg');if(!svg)return '';
 const positioned=node=>{
  const transform=node.getAttribute('transform')||'',m=transform.match(/translate\(\s*([-\d.]+)[,\s]+([-\d.]+)\s*\)/);
  return {y:m?Number(m[2]):0,small:/scale\(0\.[0-9]+\)/.test(transform)};
 };
 const glyph=node=>{
  const href=node.getAttribute('href')||node.getAttribute('xlink:href')||'';
  const value=LESSON_MATH_GLYPHS[href.replace(/^#/,'')];if(value===undefined)throw Error('Unrecognized symbol');
  const ch=value.normalize('NFKD');
  if(ch===','){
   const group=node.parentElement,adjustment=group?.nextElementSibling,next=adjustment?.nextElementSibling,previous=group?.previousElementSibling;
   // TeX thousands separators include a negative-spacing group after the comma.
   if(previous&&adjustment&&next&&!adjustment.querySelector('use,rect,path')&&/\d$/.test(read(previous))&&/^\d{3}(?!\d)/.test(read(next)))return '';
  }
  if(/^[\x20-\x7e]$/.test(ch))return ch;
  const symbols={'…':'{\\ldots}','⋯':'{\\cdots}','−':'-','–':'-','×':'*','·':'*','÷':'/','≤':'<=','≥':'>=','π':'{\\pi}','θ':'{\\theta}','α':'{\\alpha}','β':'{\\beta}','∞':'{\\infty}','∣':'|','⋅':'*','⁡':'','⁢':'','⁤':''};
  if(Object.hasOwn(symbols,ch))return symbols[ch];throw Error('Unsupported mathematical symbol');
 };
 function read(node){
  const tag=node.tagName.toLowerCase();if(tag==='use')return glyph(node);if(tag==='defs'||tag==='title'||tag==='desc')return '';
  if(!['svg','g','mjx-container'].includes(tag))throw Error('Unsupported graphic structure');
  const children=Array.from(node.children).filter(c=>!['defs','title','desc'].includes(c.tagName.toLowerCase()));
  const rect=children.find(c=>c.tagName.toLowerCase()==='rect');
  // MathJax fractions have separate numerator/denominator groups and a rule.
  if(rect){
   const parts=children.filter(c=>c!==rect);
   if(parts.length===2&&parts.every(c=>c.tagName.toLowerCase()==='g')&&positioned(parts[0]).y>0&&positioned(parts[1]).y<0&&Number(rect.getAttribute('height'))<=100){
    return '\\frac{'+read(parts[0])+'}{'+read(parts[1])+'}';
   }
   throw Error('This layout needs equation review');
  }
  // A reduced group raised/lowered beside its base is a power/subscript.
  if(children.length>=2&&children.length<=3&&!positioned(children[0]).small){
   const scripts=children.slice(1);
   if(scripts.every(c=>c.tagName.toLowerCase()==='g'&&positioned(c).small&&Math.abs(positioned(c).y)>50)){
    let text=read(children[0]);
    for(const child of scripts)text+=(positioned(child).y>0?'^{':'_{')+read(child)+'}';
    return text;
   }
  }
  for(const child of children){
   const p=positioned(child);
   if(child.tagName.toLowerCase()==='svg'||(Math.abs(p.y)>50&&children.length>1)||p.small)throw Error('This layout needs equation review');
  }
  return children.map(read).join('');
 }
 try{return cleanLessonEquation(read(svg)).replace(/\s+/g,'').replace(/\b(sin|cos|tan|log|ln)(?=[(^])/g,'\\$1');}catch(e){return '';}
}
function readLessonEquation(target){
 const exact=target.getAttribute('data-latex')||target.getAttribute('data-tex')||target.querySelector('annotation[encoding="application/x-tex"]')?.textContent;
 if(exact)return cleanLessonEquation(exact);
 if(target.matches('mjx-container,svg')||target.querySelector('svg'))return decodeLessonSVG(target);
 // Only explicitly mathematical alt text is used directly, never a diagram description.
 if(target.matches('img')){
  const text=(target.getAttribute('alt')||'').trim();
  if(text.length<200&&/^[\s\dxyfgt()+*/^{}=<>.,\\|−–×÷²³-]+$/i.test(text)&&/[xy]/i.test(text))return cleanLessonEquation(text);
 }
 return '';
}
window.readClassroomMathExpression=readLessonEquation;
function canGraphLessonEquation(text){
 if(!text||text.length>1000||/[=+*/^<>-]\s*$/.test(text))return false;
 if(!/[a-z]/i.test(text.replace(/\\(?:frac|sqrt|left|right|cdot|pi|infty)\s*/g,'')))return false;
 const stack=[],pairs={')':'(',']':'[','}':'{'};
 for(const ch of text){if('([{'.includes(ch))stack.push(ch);if(')]}'.includes(ch)&&stack.pop()!==pairs[ch])return false;}
 return stack.length===0;
}
const lessonEquationGraphIDs=new Map();
let lessonEquationQueue=Promise.resolve();
function lessonGraphMessage(message){
 let notice=$('lesson-graph-notice');if(!notice){notice=document.createElement('p');notice.id='lesson-graph-notice';notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');notice.style.cssText='margin:0;padding:7px 10px;background:#e5f5ef;color:#173c4c;font:14px Arial,sans-serif;flex:0 0 auto';$('desmos-dialog').querySelector('.calculator-frame-wrap').before(notice);}
 notice.textContent=message;notice.hidden=false;
}
window.graphClassroomEquation=sendLessonEquationToGraph;
function sendLessonEquationToGraph(target){
 const equation=readLessonEquation(target);
 if(externalDesmos||!canGraphLessonEquation(equation)){openLessonGraphReview(target);return;}
 // Queue loading and additions so fast successive clicks do not reset the calculator.
 lessonGraphMessage('Opening Desmos…');
 lessonEquationQueue=lessonEquationQueue.catch(()=>{}).then(async()=>{
  try{
   const point=await graphLessonEquations(equation);
   target.classList.add('lesson-equation-graphed');
   if(!point)lessonGraphMessage('Added: '+equation+' · Click another equation to compare.');
  }catch(e){lessonGraphMessage('Could not add the equation. Try clicking it again.');openLessonGraphReview(target);}
 });
 return lessonEquationQueue;
}

// Exact polynomial arithmetic for the classroom long-division view.
function ldFraction(n,d=1n){
 n=BigInt(n);d=BigInt(d);if(!d)throw Error('Division by zero is undefined.');if(d<0n){n=-n;d=-d;}
 let a=n<0n?-n:n,b=d;while(b){const r=a%b;a=b;b=r;}return {n:n/(a||1n),d:d/(a||1n)};
}
const ldZero=()=>ldFraction(0n);
const ldAdd=(a,b)=>ldFraction(a.n*b.d+b.n*a.d,a.d*b.d);
const ldNeg=a=>ldFraction(-a.n,a.d);
const ldMul=(a,b)=>ldFraction(a.n*b.n,a.d*b.d);
const ldDiv=(a,b)=>ldFraction(a.n*b.d,a.d*b.n);
function ldTrim(p){p=p.slice();while(p.length>1&&!p[p.length-1].n)p.pop();return p.length?p:[ldZero()];}
function ldPolyAdd(a,b,subtract=false){return ldTrim(Array.from({length:Math.max(a.length,b.length)},(_,i)=>ldAdd(a[i]||ldZero(),subtract?ldNeg(b[i]||ldZero()):b[i]||ldZero())));}
function ldPolyMul(a,b){if(a.length+b.length>42)throw Error('Please use polynomials of degree 20 or less.');const p=Array.from({length:a.length+b.length-1},ldZero);a.forEach((v,i)=>b.forEach((w,j)=>p[i+j]=ldAdd(p[i+j],ldMul(v,w))));return ldTrim(p);}
function ldParse(source){
 let text=String(source||'').trim();if(text.length>1000)throw Error('Please use a shorter rational expression.');
 text=text.replace(/^\s*(?:[a-z](?:_\{[^}]+\})?\s*\(\s*x\s*\)|y)\s*=\s*/i,'').replace(/\\(?:left|right|,|!|;|quad|qquad)/g,'').replace(/[−–—]/g,'-').replace(/[×·]/g,'*').replace(/÷/g,'/').replace(/\\(?:cdot|times)/g,'*').replace(/\\div/g,'/');
 const supers={'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','⁻':'-','⁺':'+'};
 text=text.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g,s=>'^('+Array.from(s,c=>supers[c]).join('')+')');
 function group(at){while(/\s/.test(text[at]||'')&&at<text.length)at++;if(text[at]!=='{')throw Error('Use a numerator and denominator enclosed in braces after \\frac.');let depth=1,end=at+1;for(;end<text.length&&depth;end++){if(text[end]==='{')depth++;if(text[end]==='}')depth--;}if(depth)throw Error('Check the brackets in the expression.');return {inside:text.slice(at+1,end-1),end};}
 let macro;let conversions=0;while((macro=/\\(?:dfrac|tfrac|frac)\s*/.exec(text))){if(++conversions>40)throw Error('Too many nested fractions.');const a=group(macro.index+macro[0].length),b=group(a.end);text=text.slice(0,macro.index)+'(('+a.inside+')/('+b.inside+'))'+text.slice(b.end);}
 text=text.replace(/[\{\[]/g,'(').replace(/[\}\]]/g,')').replace(/\s+/g,'');
 if(!text||/[^0-9xX.+*/^()-]/.test(text))throw Error('Choose a rational expression in x with polynomial numerator and denominator. Roots and other variables are not supported here.');
 const tokens=text.match(/(?:\d+(?:\.\d*)?|\.\d+)|[xX()+*/^\-]/g)||[];if(tokens.join('').toLowerCase()!==text.toLowerCase())throw Error('Check the expression.');
 let pos=0,depth=0;const one=()=>[ldFraction(1n)],pair=n=>({n,d:one()}),peek=()=>tokens[pos];
 const combine=(a,b,op)=>op==='+'||op==='-'?{n:ldPolyAdd(ldPolyMul(a.n,b.d),ldPolyMul(b.n,a.d),op==='-'),d:ldPolyMul(a.d,b.d)}:op==='*'?{n:ldPolyMul(a.n,b.n),d:ldPolyMul(a.d,b.d)}:{n:ldPolyMul(a.n,b.d),d:ldPolyMul(a.d,b.n)};
 function primary(){if(++depth>40)throw Error('Too many nested brackets.');let r;const t=tokens[pos++];if(t==='('){r=sum();if(tokens[pos++]!==')')throw Error('Check the brackets in the expression.');}else if(t?.toLowerCase()==='x')r=pair([ldZero(),ldFraction(1n)]);else if(t&&/^(?:\d|\.)/.test(t)){if(t.length>20)throw Error('Please use smaller coefficients.');const [whole,decimal='']=t.split('.');r=pair([ldFraction(BigInt((whole||'0')+decimal),10n**BigInt(decimal.length))]);}else throw Error('Expected a number, x, or parentheses.');depth--;return r;}
 function power(){let a=primary();if(peek()==='^'){pos++;const b=signed();if(b.n.length!==1||b.d.length!==1)throw Error('Polynomial exponents must be whole numbers.');const v=ldDiv(b.n[0],b.d[0]);if(v.d!==1n||v.n<0n||v.n>20n)throw Error('Use whole-number exponents from 0 to 20.');let r=pair(one());for(let i=0n;i<v.n;i++)r=combine(r,a,'*');a=r;}return a;}
 function signed(){if(peek()==='+'||peek()==='-'){const op=tokens[pos++],v=signed();return op==='-'?{n:v.n.map(ldNeg),d:v.d}:v;}return power();}
 function product(){let a=signed();while(pos<tokens.length){const t=peek(),implicit=t==='('||t?.toLowerCase()==='x'||/^(?:\d|\.)/.test(t||'');if(t!=='*'&&t!=='/'&&!implicit)break;if(!implicit)pos++;a=combine(a,signed(),implicit?'*':t);}return a;}
 function sum(){let a=product();while(peek()==='+'||peek()==='-'){const op=tokens[pos++];a=combine(a,product(),op);}return a;}
 const value=sum();if(pos!==tokens.length)throw Error('Check the expression and parentheses.');const n=ldTrim(value.n),d=ldTrim(value.d);if(d.length===1&&!d[0].n)throw Error('The divisor cannot be zero.');if(n.length>21||d.length>21)throw Error('Use polynomials of degree 20 or less.');return {n,d};
}
function ldDivide(n,d){
 n=ldTrim(n);d=ldTrim(d);if(d.length===1&&!d[0].n)throw Error('The divisor cannot be zero.');
 let remainder=n.slice(),quotient=[ldZero()];const steps=[];
 while(remainder.some(c=>c.n)&&remainder.length>=d.length){
  const power=remainder.length-d.length,coefficient=ldDiv(remainder.at(-1),d.at(-1)),term=Array.from({length:power+1},ldZero);term[power]=coefficient;
  const before=remainder,product=ldPolyMul(term,d);remainder=ldPolyAdd(before,product,true);quotient=ldPolyAdd(quotient,term);steps.push({power,coefficient,term,product,remainder,before});if(steps.length>22)throw Error('The calculation exceeded the supported degree.');
 }
 return {n,d,quotient,remainder,steps};
}
function ldNumber(c){return c.d===1n?String(c.n):String(c.n)+'/'+String(c.d);}
function ldPolynomial(p,html=false){
 const terms=[];for(let i=p.length-1;i>=0;i--){const c=p[i];if(!c.n)continue;const negative=c.n<0n,abs=ldFraction(negative?-c.n:c.n,c.d),unit=abs.n===abs.d;let term=i?(unit?'':(abs.d===1n?String(abs.n):'('+ldNumber(abs)+')'))+'x'+(i>1?(html?'<sup>'+i+'</sup>':'^'+i):''):ldNumber(abs);terms.push((terms.length?(negative?' − ':' + '):(negative?'−':''))+term);}return terms.join('')||'0';
}
let lessonLongDivision=null,lessonLongDivisionStage=0;
function renderLessonLongDivision(){
 const model=lessonLongDivision,panel=$('lesson-long-division'),output=panel.querySelector('.ld-output'),status=panel.querySelector('.ld-status');if(!model){output.innerHTML='';return;}
 const total=model.steps.length*3,stage=lessonLongDivisionStage,degree=model.n.length-1;
 const cells=(p,kind='',blank=false)=>{let started=false;return Array.from({length:degree+1},(_,column)=>{const exponent=degree-column,c=p[exponent]||ldZero();let text='';if(c.n){const single=Array.from({length:exponent+1},ldZero);single[exponent]=ldFraction(c.n<0n?-c.n:c.n,c.d);text=(started?(c.n<0n?'− ':'+ '):(c.n<0n?'−':''))+ldPolynomial(single,true);started=true;}else if(exponent===0&&!blank&&!p.some(v=>v.n))text='0';return '<td class="'+kind+'">'+text+'</td>';}).join('');};
 let quotient=[ldZero()];model.steps.forEach((s,i)=>{if(stage>=i*3+1)quotient=ldPolyAdd(quotient,s.term);});
 let rows='<tr class="ld-quotient"><td></td>'+cells(quotient)+'</tr><tr class="ld-dividend"><td class="ld-divisor">'+ldPolynomial(model.d,true)+'</td>'+cells(model.n)+'</tr>';
 model.steps.forEach((s,i)=>{if(stage>=i*3+2)rows+='<tr class="ld-product"><td class="ld-operation">−</td>'+cells(s.product)+'</tr>';if(stage>=i*3+3)rows+='<tr class="ld-remainder"><td></td>'+cells(s.remainder)+'</tr>';});
 const final=stage===total;
 output.innerHTML='<div class="ld-table-scroll"><table aria-label="Polynomial long division"><tbody>'+rows+'</tbody></table></div>'+(final?'<p class="ld-answer"><strong>Quotient:</strong> '+ldPolynomial(model.quotient,true)+'<br><strong>Remainder:</strong> '+ldPolynomial(model.remainder,true)+'</p><p class="ld-identity">'+ldPolynomial(model.n,true)+' = ('+ldPolynomial(model.d,true)+')('+ldPolynomial(model.quotient,true)+') + ('+ldPolynomial(model.remainder,true)+')</p>':'');
 if(final)status.textContent='Complete. The remainder has lower degree than the divisor'+(model.d.length===1?' (remainder 0).':'.');
 else if(stage===0)status.textContent='Start with the dividend inside the division bracket and the divisor outside.';
 else {const index=Math.floor((stage-1)/3),part=(stage-1)%3,s=model.steps[index];status.innerHTML=(part===0?'Divide the leading terms: '+ldPolynomial([s.before.at(-1)],true)+(s.before.length>1?'x'+(s.before.length>2?'<sup>'+(s.before.length-1)+'</sup>':''):'')+' ÷ '+ldPolynomial([model.d.at(-1)],true)+(model.d.length>1?'x'+(model.d.length>2?'<sup>'+(model.d.length-1)+'</sup>':''):'')+' = '+ldPolynomial(s.term,true)+'. Write it on top.':part===1?'Multiply '+ldPolynomial(s.term,true)+' by ('+ldPolynomial(model.d,true)+'). Write the product underneath.':'Subtract the entire product and bring down the remaining terms.');}
 panel.querySelector('[data-ld=previous]').disabled=stage===0;panel.querySelector('[data-ld=next]').disabled=final;panel.querySelector('.ld-count').textContent='Step '+stage+' of '+total;
}
function showLessonLongDivision(target){
 let panel=$('lesson-long-division');if(!panel){
  const style=document.createElement('style');style.textContent='#lesson-long-division{display:flex;flex-direction:column;background:white;color:#173c4c;min-height:0;overflow:hidden}#lesson-long-division[hidden]{display:none!important}.ld-body{overflow:auto;flex:1;min-height:0;padding:14px}.ld-controls{position:sticky;top:0;z-index:2;background:#fff;display:flex;gap:7px;flex-wrap:wrap;align-items:center;margin-bottom:12px;padding-bottom:8px}.ld-controls button{padding:7px 10px;font:700 14px Arial;cursor:pointer}.ld-status{min-height:3em;font:16px/1.5 Arial}.ld-table-scroll{overflow:auto;margin:16px 0}.ld-output table{border-collapse:separate;border-spacing:0;font:24px/1.5 "Cambria Math",Georgia,serif;white-space:nowrap;width:max-content;min-width:0;max-width:none;table-layout:auto}.ld-output td{padding:6px 8px;text-align:right;min-width:0}.ld-output td:first-child{min-width:0}.ld-quotient td:not(:first-child){color:#126743;font-weight:bold}.ld-dividend td:not(:first-child){border-top:3px solid #173c4c}.ld-dividend td:nth-child(2){border-left:3px solid #173c4c;border-top-left-radius:14px}.ld-output .ld-divisor{padding-right:12px}.ld-operation{color:#b02525}.ld-product td:not(:first-child){border-bottom:2px solid #173c4c;color:#9a2525}.ld-remainder td:not(:first-child){color:#174d93}.ld-answer{padding:12px;background:#edf7ef;border-radius:7px;font:20px/1.6 "Cambria Math",Georgia,serif}.ld-identity{font:18px/1.6 "Cambria Math",Georgia,serif}.ld-expression{display:flex;gap:8px;margin-top:10px}.ld-expression input{flex:1;min-width:0;font:16px monospace;padding:7px}';document.head.append(style);
  panel=document.createElement('section');panel.id='lesson-long-division';panel.setAttribute('aria-label','Polynomial long division');
  panel.innerHTML='<header class="web-tool-header"><strong style="flex:1">Polynomial Long Division</strong><button type="button" class="ld-close" aria-label="Close long division">×</button></header><div class="ld-body"><div class="ld-controls"><button type="button" data-ld="previous">Previous</button><button type="button" data-ld="next">Next Step</button><button type="button" data-ld="all">Show All</button><button type="button" data-ld="reset">Start Over</button><span class="ld-count"></span></div><p class="ld-status" role="status" aria-live="polite"></p><div class="ld-output"></div><details class="ld-edit"><summary>Change expression</summary><form class="ld-expression"><input aria-label="Rational expression in x" placeholder="(x^2+4x+5)/(x-3)" spellcheck="false"><button type="submit">Divide</button></form><button type="button" class="ld-example" style="margin-top:8px">Use example: (x² + 4x + 5) ÷ (x − 3)</button></details></div>';
  document.body.append(panel);panel.querySelector('.ld-close').addEventListener('click',()=>{panel.hidden=true;syncToolPane3();});
  panel.querySelector('.ld-controls').addEventListener('click',event=>{const action=event.target.closest('button[data-ld]')?.dataset.ld;if(!action||!lessonLongDivision)return;event.stopPropagation();const total=lessonLongDivision.steps.length*3;lessonLongDivisionStage=action==='next'?Math.min(total,lessonLongDivisionStage+1):action==='previous'?Math.max(0,lessonLongDivisionStage-1):action==='all'?total:0;renderLessonLongDivision();});
  panel.querySelector('form').addEventListener('submit',event=>{event.preventDefault();solve(panel.querySelector('input').value);});panel.querySelector('.ld-example').addEventListener('click',()=>solve('(x^2+4x+5)/(x-3)'));
  enableFloatingControls(panel,panel.querySelector('header'));
 }
 function solve(source){
  panel.querySelector('input').value=source;lessonLongDivision=null;lessonLongDivisionStage=0;
  try{const value=ldParse(source);lessonLongDivision=ldDivide(value.n,value.d);panel.querySelector('details').open=false;renderLessonLongDivision();}
  catch(e){panel.querySelector('.ld-output').innerHTML='';panel.querySelector('.ld-status').textContent=e.message;panel.querySelector('.ld-count').textContent='';panel.querySelector('details').open=true;for(const button of panel.querySelectorAll('[data-ld=previous],[data-ld=next]'))button.disabled=true;}
 }
 panel.hidden=false;placePopout(panel,false);const expression=readLessonEquation(target);solve(expression||'');
}

function ldSolutionFraction(numerator,denominator){return '<span class="solution-fraction"><span>'+numerator+'</span><span>'+denominator+'</span></span>';}
function ldLeadingTerm(poly){const term=poly.map((c,i)=>i===poly.length-1?c:ldZero());return ldPolynomial(term,true);}
function ldWrittenSolution(model,label='f(x)'){
 const polynomial=p=>ldPolynomial(p,true),fraction=(n,d)=>ldSolutionFraction(polynomial(n),polynomial(d));
 let html='<p class="solution-equation">'+label+' = '+fraction(model.n,model.d)+'</p><ol class="solution-steps">';
 for(const step of model.steps){
  html+='<li><p><strong>Divide:</strong> '+ldLeadingTerm(step.before)+' ÷ '+ldLeadingTerm(model.d)+' = '+polynomial(step.term)+'.</p>';
  html+='<p><strong>Multiply:</strong> ('+polynomial(step.term)+')('+polynomial(model.d)+') = '+polynomial(step.product)+'.</p>';
  html+='<p><strong>Subtract:</strong></p><p class="solution-equation">('+polynomial(step.before)+') − ('+polynomial(step.product)+') = '+polynomial(step.remainder)+'.</p></li>';
 }
 html+='</ol>';
 if(!model.steps.length)html+='<p>The dividend already has lower degree than the divisor, so the quotient is 0 and the remainder is the dividend.</p>';
 html+='<p>The <strong>quotient is '+polynomial(model.quotient)+'</strong> and the <strong>remainder is '+polynomial(model.remainder)+'</strong>.</p>';
 const hasRemainder=model.remainder.some(c=>c.n),hasQuotient=model.quotient.some(c=>c.n);
 const rewritten=hasRemainder?(hasQuotient?polynomial(model.quotient)+' + ':'')+fraction(model.remainder,model.d):polynomial(model.quotient);
 html+='<div class="solution-final">'+label+' = '+rewritten+'</div>';
 if(model.d.length===2){const excluded=ldDiv(ldNeg(model.d[0]),model.d[1]);html+='<p class="solution-domain">Domain: x ≠ '+ldNumber(excluded)+'.</p>';}
 else if(model.d.length>2)html+='<p class="solution-domain">Domain: '+polynomial(model.d)+' ≠ 0.</p>';
 return html;
}
function showLessonWrittenSolution(target){
 let panel=$('lesson-written-solution');
 if(!panel){
  const style=document.createElement('style');style.textContent='#lesson-written-solution{display:flex;flex-direction:column;min-height:0;overflow:hidden;background:#fff;color:#173c4c}#lesson-written-solution[hidden]{display:none!important}.solution-body{flex:1;min-height:0;overflow:auto;padding:16px;font:18px/1.65 Arial,sans-serif}.solution-output p{margin:8px 0}.solution-equation,.solution-final{font-family:"Cambria Math",Georgia,serif;font-size:24px;line-height:1.6;overflow-wrap:anywhere}.solution-steps{padding-left:26px}.solution-steps>li{padding:8px 0 14px;border-bottom:1px solid #dce7e2}.solution-fraction{display:inline-flex;flex-direction:column;align-items:stretch;vertical-align:middle;text-align:center;line-height:1.3;margin:4px 5px}.solution-fraction>span{padding:2px 7px}.solution-fraction>span:first-child{border-bottom:1.5px solid currentColor}.solution-final{border:2px solid #248675;background:#edf7ef;border-radius:7px;padding:12px;margin-top:14px}.solution-domain{font-family:"Cambria Math",Georgia,serif}.solution-edit{margin-top:16px;font-size:14px}.solution-input-row{display:flex;gap:7px;margin:10px 0}.solution-input-row input{flex:1;min-width:0;font:16px monospace;padding:7px}.solution-status:empty{display:none}.solution-status{padding:10px;background:#fff4d6;border-radius:5px}';document.head.append(style);
  panel=document.createElement('section');panel.id='lesson-written-solution';panel.setAttribute('aria-label','Written polynomial division solution');
  panel.innerHTML='<header class="web-tool-header"><strong style="flex:1">Step-by-Step Solution</strong><button type="button" class="solution-close" aria-label="Close solution">×</button></header><div class="solution-body"><p class="solution-status" role="status" aria-live="polite"></p><div class="solution-output"></div><details class="solution-edit"><summary>Change expression</summary><form class="solution-input-row"><input aria-label="Rational expression for written solution" placeholder="(x^2+4x+5)/(x-3)" spellcheck="false"><button type="submit">Show Solution</button></form><button type="button" class="solution-example">Use example: (x² + 4x + 5) ÷ (x − 3)</button></details></div>';
  document.body.append(panel);panel.querySelector('.solution-close').addEventListener('click',()=>{panel.hidden=true;syncToolPane3();});
  panel.querySelector('form').addEventListener('submit',event=>{event.preventDefault();solve(panel.querySelector('input').value);});
  panel.querySelector('.solution-example').addEventListener('click',()=>solve('(x^2+4x+5)/(x-3)'));
  enableFloatingControls(panel,panel.querySelector('header'));
 }
 function solve(expression){
  panel.querySelector('input').value=expression;
  try{const parsed=ldParse(expression),model=ldDivide(parsed.n,parsed.d);const named=String(expression).match(/^\s*([a-z](?:_\{\d+\})?\(x\)|y)\s*=/i);const label=named?named[1].replace(/_\{(\d+)\}/,'<sub>$1</sub>'):'f(x)';panel.querySelector('.solution-output').innerHTML=ldWrittenSolution(model,label);panel.querySelector('.solution-status').textContent='';panel.querySelector('details').open=false;}
  catch(error){panel.querySelector('.solution-output').innerHTML='';panel.querySelector('.solution-status').textContent=error.message;panel.querySelector('details').open=true;}
  panel.querySelector('.solution-body').scrollTop=0;
 }
 panel.hidden=false;placePopout(panel,false);solve(readLessonEquation(target)||'');
}

function lessonMediaMathActions(target){
 const equation=readLessonEquation(target);
 const graph=canGraphLessonEquation(equation);
 let division=false;
 if(graph&&/(?:\/|\\(?:dfrac|tfrac|frac|div)\b)/.test(equation)){
  try{division=ldParse(equation).d.length>1;}catch(e){/* Division requires a supported polynomial quotient. */}
 }
 return {graph,division};
}

function openLessonReferenceInPane3(url,label){
 let panel=$('lesson-reference-pane');
 if(!panel){
  panel=document.createElement('section');panel.id='lesson-reference-pane';panel.className='web-tool-panel';panel.setAttribute('aria-label','Referenced lesson');
  const header=document.createElement('header');header.className='web-tool-header';const title=document.createElement('strong');title.className='lesson-reference-title';title.style.flex='1';
  const external=document.createElement('a');external.className='lesson-reference-external';external.target='_blank';external.rel='noopener noreferrer';external.textContent='↗';external.title='Open original page in a browser tab';external.setAttribute('aria-label',external.title);
  const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Close referenced lesson');close.addEventListener('click',()=>{panel.hidden=true;syncToolPane3();syncWebToolsDock();});
  const note=document.createElement('div');note.className='lesson-reference-note';note.style.cssText='padding:5px 9px;font:13px/1.3 Arial,sans-serif;background:var(--site-tint,#e1f5ef);';
  const frame=document.createElement('iframe');frame.className='lesson-reference-frame';frame.title='Referenced lesson';frame.style.cssText='display:block;flex:1;width:100%;min-height:0;border:0;background:white';
  frame.addEventListener('load',()=>{try{const doc=frame.contentDocument;if(frame.hasAttribute('srcdoc')){syncMaterialWebsiteTheme(doc);installLessonReferenceLinks(doc);installTwoFingerLessonScroll(doc,doc.body);}}catch(e){}});
  header.append(title,external,close);panel.append(header,note,frame);document.body.append(panel);enableFloatingControls(panel,header);
 }
 panel.querySelector('.lesson-reference-title').textContent=label||'Referenced lesson';panel.querySelector('.lesson-reference-external').href=url;
 const frame=panel.querySelector('iframe');let markup=null;
 try{
  const path=new URL(url).pathname;const course=path.includes('/algebra-1/')?'Algebra 1':path.includes('/algebra-2/')?'Algebra 2':path.includes('/geometry/')?'Geometry':null;
  const unit=path.match(/\/unit-(\d+)/)?.[1],lesson=path.match(/\/lesson-(\d+)/)?.[1];
  if(course&&unit&&lesson)markup=CONTENT_ONLY[[course,unit,lesson].join('|')]?.lesson;
 }catch(e){}
 if(markup){frame.removeAttribute('src');frame.srcdoc=supplementalDocument(label||'Referenced lesson',markup,true);panel.querySelector('.lesson-reference-note').textContent='Saved lesson copy · ↗ opens the original website.';}
 else{frame.removeAttribute('srcdoc');frame.src=url;panel.querySelector('.lesson-reference-note').textContent='Live page · If embedding is blocked or sign-in is required, use ↗ to open the original website.';}
 panel.hidden=false;placePopout(panel,false);highlightPopout(panel);
}
function installLessonReferenceLinks(doc){
 if(!doc?.body||doc.body.dataset.pane3LessonLinks)return;doc.body.dataset.pane3LessonLinks='true';
 doc.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  const link=event.target.closest?.('a[href]');if(!link||link.hasAttribute('download')||link.closest('.credit')||link.classList.contains('lesson-reference-external'))return;
  const raw=link.getAttribute('href');if(!raw||raw.startsWith('#'))return;
  let url;try{url=new URL(raw,selectedLesson?.url||'https://accessim.org/');}catch(e){return;}
  if(!['https:','http:'].includes(url.protocol))return;
  event.preventDefault();event.stopPropagation();openLessonReferenceInPane3(url.href,link.textContent.trim()||'Referenced lesson');
 },true);
}
function installPaneMediaExpander(doc){
 if(!doc?.body||doc.body.dataset.mediaExpanderInstalled)return;
 doc.body.dataset.mediaExpanderInstalled='true';
 const style=doc.createElement('style');
 style.textContent='.pane-expandable-media{cursor:zoom-in!important;outline-offset:3px}.pane-expandable-media:focus-visible{outline:3px solid #248675!important}.pane-media-lightbox{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:clamp(12px,3vw,36px);background:rgba(10,25,35,.78);opacity:0;transition:opacity .15s ease}.pane-media-lightbox.is-open{opacity:1}.pane-media-lightbox__panel{position:relative;display:flex;align-items:center;justify-content:center;max-width:96vw;max-height:92vh;min-width:120px;min-height:80px;overflow:auto;padding:18px;background:#fff;border:2px solid #248675;border-radius:12px;box-shadow:0 14px 42px rgba(0,0,0,.38)}.pane-media-lightbox__panel>img,.pane-media-lightbox__panel>svg,.pane-media-lightbox__panel>canvas,.pane-media-lightbox__panel>video,.pane-media-lightbox__panel>mjx-container,.pane-media-lightbox__panel>math{display:block;max-width:calc(100vw - 64px)!important;max-height:calc(100dvh - 100px)!important;width:auto!important;height:auto!important;object-fit:contain;font-size:clamp(22px,4vw,42px)!important;line-height:1.35!important}.pane-media-lightbox__panel>table{display:table;width:max-content!important;max-width:90vw!important;max-height:84vh;overflow:auto;margin:0;font-size:inherit}.pane-media-lightbox__close{position:absolute;top:5px;right:7px;z-index:2;width:32px;height:32px;padding:0;border:1px solid #93badc;border-radius:50%;background:#fff;color:#173c5b;font:700 23px/28px Arial,sans-serif;cursor:pointer}.pane-media-lightbox__hint{position:fixed;left:50%;bottom:10px;transform:translateX(-50%);padding:5px 9px;border-radius:5px;background:rgba(0,0,0,.68);color:#fff;font:12px Arial,sans-serif;pointer-events:none}';
 (doc.head||doc.documentElement).appendChild(style);
 const closeOverlay=overlay=>{overlay.classList.remove('is-open');setTimeout(()=>overlay.remove(),160);};
 const openOverlay=target=>{
  if(window.openClassroomImagePreview){window.openClassroomImagePreview(target.matches('mjx-container')?(target.querySelector('svg')||target):target);return;}
  const overlay=doc.createElement('div');overlay.className='pane-media-lightbox';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Expanded graphic');
  const panel=doc.createElement('div');panel.className='pane-media-lightbox__panel';
  const close=doc.createElement('button');close.type='button';close.className='pane-media-lightbox__close';close.setAttribute('aria-label','Close expanded graphic');close.textContent='×';
  const clone=target.cloneNode(true);clone.classList.remove('pane-expandable-media');clone.removeAttribute('tabindex');clone.removeAttribute('role');clone.removeAttribute('aria-label');
  panel.style.flexDirection='column';panel.style.alignItems='stretch';
  const toolbar=doc.createElement('div');toolbar.style.cssText='display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;flex:none;margin-bottom:10px';
  const graphButton=doc.createElement('button');graphButton.type='button';graphButton.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h18M12 3v18M4 19c3 0 3-14 8-14s5 14 8 14"/></svg>';graphButton.setAttribute('aria-label','Graph in Desmos in Pane 3');graphButton.style.cssText='padding:8px 12px;border:1px solid #248675;border-radius:6px;background:#edf6f1;color:#173c5b;font:700 14px Arial;cursor:pointer';
  const divisionButton=doc.createElement('button');divisionButton.type='button';divisionButton.textContent='Show Long Division';divisionButton.title='Show polynomial long division step by step in Pane 3';divisionButton.style.cssText=graphButton.style.cssText;divisionButton.addEventListener('click',()=>{closeOverlay(overlay);showLessonLongDivision(target);});
  const solutionButton=doc.createElement('button');solutionButton.type='button';solutionButton.textContent='Show Solution';solutionButton.title='Show the written divide, multiply, and subtract steps in Pane 3';solutionButton.style.cssText=graphButton.style.cssText;solutionButton.addEventListener('click',()=>{closeOverlay(overlay);showLessonWrittenSolution(target);});
  Object.assign(graphButton.style,{width:'44px',height:'44px',minWidth:'44px',padding:'7px',display:'inline-flex',alignItems:'center',justifyContent:'center'});
  const actions=lessonMediaMathActions(target);
  let maximized=false;const maximize=doc.createElement('button');maximize.type='button';maximize.textContent='⛶';maximize.style.display='none';maximize.title='Maximize to window';maximize.setAttribute('aria-label','Maximize image to window');maximize.style.cssText=graphButton.style.cssText;maximize.onclick=()=>{maximized=!maximized;maximize.textContent=maximized?'❐':'⛶';maximize.title=maximized?'Fit to column':'Maximize to window';maximize.setAttribute('aria-label',maximize.title);fitZoomBesideTools();};toolbar.append(maximize);
  if(actions.graph)toolbar.append(graphButton);
  if(actions.division)toolbar.append(divisionButton,solutionButton);
  close.hidden=true;close.style.display='none';if(!toolbar.childElementCount)toolbar.style.display='none';
  graphButton.title='Graph this equation in Desmos in Pane 3';
  graphButton.addEventListener('click',()=>{closeOverlay(overlay);sendLessonEquationToGraph(target);});
  const mediaHolder=doc.createElement('div');mediaHolder.className='expanded-media-fit-holder';mediaHolder.style.cssText='position:relative;flex:0 0 auto;margin:auto;overflow:visible';mediaHolder.append(clone);panel.append(toolbar,mediaHolder);overlay.append(panel);
  const hint=doc.createElement('div');hint.className='pane-media-lightbox__hint';hint.textContent='';hint.hidden=true;hint.style.setProperty('display','none','important');overlay.append(hint);
  const closeNow=()=>closeOverlay(overlay);close.addEventListener('click',closeNow);overlay.addEventListener('click',event=>{if(event.target===overlay)closeNow();});
  const onKey=event=>{if(event.key==='Escape'){event.preventDefault();closeNow();doc.removeEventListener('keydown',onKey);}};doc.addEventListener('keydown',onKey);
  function fitZoomBesideTools(){
   const frame=$('material-frame'),f=frame.getBoundingClientRect(),scale=f.width/(doc.documentElement.clientWidth||f.width);
   const question=target.closest('.problem-question-card,.section-question-card,.im-c-card--lesson'),q=question?.getBoundingClientRect();
   const viewportWidth=doc.documentElement.clientWidth||f.width;
   const top=Math.max(0,-f.top/scale),height=Math.max(140,Math.min(doc.documentElement.clientHeight,(innerHeight-Math.max(0,f.top))/scale));
   const split=target.closest('.practice-answer-layout,.section-question-grid');const answer=split?.querySelector(':scope>details.teacher-answers');
   const rightLeft=q&&q.width<viewportWidth*.75?Math.min(viewportWidth,q.right+8):viewportWidth/2+8;
   const rightRect={left:f.left+rightLeft*scale,right:f.right,top:Math.max(0,f.top),bottom:Math.min(innerHeight,f.bottom)};
   const occupiedByTool=Array.from(document.querySelectorAll('#chalkboard-panel,#framing-dialog,#objective-vocabulary-panel,#lesson-standard-popout,.nexus-solution-popout,#passage-animation-panel,#box-construction-animation,.nexus-illustrated-visual,#lesson-lab-panel,#pane3-tool-layer>*,.web-tool-panel,.prominent-popout')).some(el=>{if(el.hidden||el.closest('[hidden]')||(el.tagName==='DIALOG'&&!el.open))return false;const css=getComputedStyle(el),r=el.getBoundingClientRect();return css.display!=='none'&&css.visibility!=='hidden'&&r.width>30&&r.height>30&&r.left<rightRect.right&&r.right>rightRect.left&&r.top<rightRect.bottom&&r.bottom>rightRect.top;});
   const occupiedInLesson=!!(answer&&!answer.hidden&&!split.classList.contains('answer-below-for-popout'))||Array.from(doc.querySelectorAll('.digital-side-column:not([hidden]),.section-question-grid>details:not([hidden])')).some(el=>{const r=el.getBoundingClientRect();return doc.defaultView.getComputedStyle(el).display!=='none'&&r.width>30&&r.right>rightLeft&&r.top<top+height&&r.bottom>top;});
   const canUseRight=!occupiedByTool&&!occupiedInLesson&&viewportWidth-rightLeft>=220;
   const left=maximized?0:canUseRight?rightLeft:Math.max(0,q?.left||0),width=maximized?viewportWidth:canUseRight?viewportWidth-rightLeft:Math.min(viewportWidth-left,q?.width||viewportWidth/2);

   overlay.style.cssText='position:fixed;inset:auto;left:'+left+'px;top:'+top+'px;width:'+width+'px;height:'+height+'px;box-sizing:border-box;padding:8px;display:flex;align-items:center;justify-content:center';
   panel.style.cssText='position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;box-sizing:border-box;width:'+Math.max(80,width-16)+'px;height:'+Math.max(100,height-16)+'px;max-width:none;max-height:none;min-width:0;min-height:0;padding:8px;overflow:hidden;background:white;border:2px solid #248675;border-radius:12px';
   toolbar.style.alignSelf='stretch';toolbar.style.marginBottom='4px';
   const availableWidth=Math.max(30,width-40),availableHeight=Math.max(40,height-toolbar.getBoundingClientRect().height-48);
   const tag=target.tagName.toLowerCase(),v=target.viewBox?.baseVal,rect=target.getBoundingClientRect();
   const naturalWidth=target.naturalWidth||v?.width||rect.width,naturalHeight=target.naturalHeight||v?.height||rect.height;
   const ratio=Math.min(availableWidth/(naturalWidth||1),availableHeight/(naturalHeight||1));
   mediaHolder.style.width=naturalWidth*ratio+'px';mediaHolder.style.height=naturalHeight*ratio+'px';
   if(['img','svg','canvas','video'].includes(tag)){clone.style.setProperty('width',naturalWidth*ratio+'px','important');clone.style.setProperty('height',naturalHeight*ratio+'px','important');}else{
    const font=doc.defaultView.getComputedStyle(target);clone.style.setProperty('font-size',font.fontSize,'important');clone.style.setProperty('line-height',font.lineHeight,'important');clone.style.setProperty('width',naturalWidth+'px','important');clone.style.setProperty('height',naturalHeight+'px','important');clone.style.setProperty('position','absolute','important');clone.style.setProperty('left','0','important');clone.style.setProperty('top','0','important');clone.style.setProperty('margin','0','important');clone.style.setProperty('transform-origin','top left','important');clone.style.setProperty('transform','scale('+ratio+')','important');clone.style.setProperty('overflow','visible','important');
   }
   clone.style.setProperty('max-width',['img','svg','canvas','video'].includes(tag)?availableWidth+'px':'none','important');clone.style.setProperty('max-height',['img','svg','canvas','video'].includes(tag)?availableHeight+'px':'none','important');clone.style.setProperty('object-fit','contain','important');clone.style.setProperty('flex','0 1 auto','important');
   hint.style.position='absolute';hint.style.bottom='3px';
  }
  fitZoomBesideTools();
  const zoomFitTimer=setInterval(()=>{if(!overlay.isConnected){clearInterval(zoomFitTimer);return;}fitZoomBesideTools();},300);
  doc.body.appendChild(overlay);requestAnimationFrame(()=>{overlay.classList.add('is-open');overlay.tabIndex=-1;overlay.focus();});
 };
 const candidates=doc.querySelectorAll('figure img, img:not(.im-c-icon-component), table, figure svg, .im-c-card--lesson>svg, canvas, video, mjx-container, math, .im-c-card--glossary');
 candidates.forEach(el=>{
  if(el.closest('a,button,summary,.teacher-answers'))return;
  if(el.matches('img')&&!el.getAttribute('src')&&!el.querySelector('use'))return;
  if(el.getAttribute('aria-label'))el.dataset.originalLabel=el.getAttribute('aria-label');
  el.classList.add('pane-expandable-media');el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label','Expand graphic, table, or graph');
  const activate=event=>{if(event.type==='click'&&event.target.closest('a,button'))return;event.preventDefault();event.stopPropagation();openOverlay(el);};
  el.addEventListener('click',activate);el.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){activate(event);}});
 });
}
function diagramFitSize(width,height,maxWidth,maxHeight){
 if(!(width>0&&height>0&&maxWidth>0&&maxHeight>0))return null;
 const scale=Math.min(1,maxWidth/width,maxHeight/height);return {width:width*scale,height:height*scale};
}
function fitLessonDiagrams(frame,doc){
 const host=frame.getBoundingClientRect(),view=doc.defaultView,viewport=window.visualViewport;
 const viewportLeft=viewport?.offsetLeft||0,viewportTop=viewport?.offsetTop||0;
 const hostWidth=Math.min(host.right,viewportLeft+(viewport?.width||innerWidth))-Math.max(host.left,viewportLeft);
 const hostHeight=Math.min(host.bottom,viewportTop+(viewport?.height||innerHeight))-Math.max(host.top,viewportTop);
 const maxWidth=Math.max(1,Math.min(doc.documentElement.clientWidth||frame.clientWidth,view?.visualViewport?.width||Infinity,hostWidth>0?hostWidth:frame.clientWidth)-32);
 const maxHeight=Math.max(1,Math.min(doc.documentElement.clientHeight||frame.clientHeight,view?.visualViewport?.height||Infinity,hostHeight>0?hostHeight:frame.clientHeight)-64);
 doc.querySelectorAll('img,svg,canvas,video').forEach(el=>{
  if(el.closest('button,a,.im-c-icon-component,.phase-section-icon,mjx-container,math,.MathJax,.inline-math,.pane-media-lightbox')||el.parentElement?.closest('svg')||el.getAttribute('aria-hidden')==='true')return;
  if(el.tagName.toLowerCase()==='svg'&&(el.getAttribute('width')==='0'||el.getAttribute('height')==='0'))return;
  const parentWidth=Math.max(1,(el.parentElement?.clientWidth||maxWidth)-16),availableWidth=Math.min(maxWidth,parentWidth);
  const tag=el.tagName.toLowerCase(),box=el.viewBox?.baseVal;
  const width=tag==='img'?el.naturalWidth:tag==='video'?el.videoWidth:tag==='svg'?box?.width||parseFloat(el.getAttribute('width')):el.width;
  const height=tag==='img'?el.naturalHeight:tag==='video'?el.videoHeight:tag==='svg'?box?.height||parseFloat(el.getAttribute('height')):el.height;
  const fit=diagramFitSize(width,height,availableWidth,maxHeight);
  const styles={'max-width':availableWidth+'px','max-height':maxHeight+'px','object-fit':'contain','box-sizing':'border-box',width:fit?fit.width+'px':'auto',height:fit?fit.height+'px':'auto'};
  for(const [name,value]of Object.entries(styles))if(el.style.getPropertyValue(name)!==value||el.style.getPropertyPriority(name)!=='important')el.style.setProperty(name,value,'important');
 });
 const ink=anchoredInkDocs.get(doc);if(ink){ink.geometryDirty=true;requestAnimationFrame(()=>renderAnchoredInk(doc));}
}
const GEOMETRY_BUILD_IT_DIGITAL={"The Right Tool": "<ol>\n\t<li>\n\t<p>Copy this figure using only the “Pen” tool. </p>\n\n\t<p><div><iframe src=\"https://www.geogebra.org/material/iframe/id/hmmuws4u\" title=\"G.1.1.1 Right Tool Free Draw\" style=\"width:100%;height:580px;border:1px solid #9dbdb2;border-radius:8px;background:white\" allowfullscreen=\"\" loading=\"lazy\"></iframe><a href=\"https://www.geogebra.org/m/hmmuws4u\" target=\"_blank\" rel=\"noopener noreferrer\">Open G.1.1.1 Right Tool Free Draw in GeoGebra ↗</a></div></p>\n\n\t<p></p>\n\t</li>\n\t<li>\n\t<p>Familiarize yourself with your digital straightedge and compass tools by:</p>\n\n\t<ol>\n\t\t<li>\n\t\t<p>drawing a few <strong>circles</strong> of different sizes.</p>\n\t\t</li>\n\t\t<li>\n\t\t<p>drawing a few<strong> line segments</strong> of different lengths.</p>\n\t\t</li>\n\t\t<li>\n\t\t<p>extending some of those line segments in both directions.</p>\n\n\t\t<p><div><iframe src=\"https://www.geogebra.org/material/iframe/id/srxwuh5r\" title=\"G1.1 Constructions\" style=\"width:100%;height:580px;border:1px solid #9dbdb2;border-radius:8px;background:white\" allowfullscreen=\"\" loading=\"lazy\"></iframe><a href=\"https://www.geogebra.org/m/srxwuh5r\" target=\"_blank\" rel=\"noopener noreferrer\">Open G1.1 Constructions in GeoGebra ↗</a></div></p>\n\n\t\t<p></p>\n\t\t</li>\n\t</ol>\n\t</li>\n</ol>\n", "Illegal Construction Moves": "<p>Complete these steps with the available tools:</p>\n\n<ol>\n\t<li>Draw a point and label it <span class=\"math\"><mjx-container class=\"MathJax\" jax=\"SVG\" overflow=\"overflow\"><svg style=\"vertical-align: 0;\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1.697ex\" height=\"1.62ex\" role=\"img\" focusable=\"false\" viewbox=\"0 -716 750 716\" xmlns:xlink=\"http://www.w3.org/1999/xlink\"><defs><path id=\"MJX-4670-TEX-I-1D434\" d=\"M42 0L50 0C70 2 104 2 141 2C178 2 217 0 251 0C265 0 266 4 270 22C272 28 273 33 273 36C273 44 268 46 254 46C230 48 208 57 208 75C208 79 209 84 212 90C213 94 230 123 249 155L283 213L521 213L533 63C523 48 497 47 469 46L449 46L445 43C443 40 442 37 439 27C434 7 436 7 443 0L455 0C484 2 531 2 578 2C626 2 666 0 704 0C719 0 719 4 723 22C725 30 726 34 726 36C726 46 720 46 701 46C677 46 640 48 636 57C632 62 579 703 578 706C578 710 574 713 572 716L555 716C532 716 530 716 523 704C514 691 174 106 164 96C142 64 110 48 62 46L48 46L44 43C42 40 35 17 35 11C35 6 39 3 42 0M516 260C516 259 469 259 413 259L310 260L400 412C481 550 490 565 490 562C491 561 516 276 516 260Z\"></path></defs><g stroke=\"currentColor\" fill=\"currentColor\" stroke-width=\"0\" transform=\"scale(1,-1)\"><g data-mml-node=\"math\" data-latex=\"A\" data-semantic-structure=\"0\"><g data-mml-node=\"mi\" data-latex=\"A\" data-semantic-type=\"identifier\" data-semantic-role=\"latinletter\" data-semantic-font=\"italic\" data-semantic-annotation=\"clearspeak:simple;nemeth:number;depth:1\" data-semantic-id=\"0\" data-semantic-attributes=\"latex:A\" data-semantic-level-number=\"0\" data-speech-node=\"true\"><use data-c=\"1D434\" xlink:href=\"#MJX-4670-TEX-I-1D434\"></use></g></g></g></svg></mjx-container></span>.</li>\n\t<li>Draw a circle centered at point <span class=\"math\"><mjx-container class=\"MathJax\" jax=\"SVG\" overflow=\"overflow\"><svg style=\"vertical-align: 0;\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1.697ex\" height=\"1.62ex\" role=\"img\" focusable=\"false\" viewbox=\"0 -716 750 716\" xmlns:xlink=\"http://www.w3.org/1999/xlink\"><defs><path id=\"MJX-4671-TEX-I-1D434\" d=\"M42 0L50 0C70 2 104 2 141 2C178 2 217 0 251 0C265 0 266 4 270 22C272 28 273 33 273 36C273 44 268 46 254 46C230 48 208 57 208 75C208 79 209 84 212 90C213 94 230 123 249 155L283 213L521 213L533 63C523 48 497 47 469 46L449 46L445 43C443 40 442 37 439 27C434 7 436 7 443 0L455 0C484 2 531 2 578 2C626 2 666 0 704 0C719 0 719 4 723 22C725 30 726 34 726 36C726 46 720 46 701 46C677 46 640 48 636 57C632 62 579 703 578 706C578 710 574 713 572 716L555 716C532 716 530 716 523 704C514 691 174 106 164 96C142 64 110 48 62 46L48 46L44 43C42 40 35 17 35 11C35 6 39 3 42 0M516 260C516 259 469 259 413 259L310 260L400 412C481 550 490 565 490 562C491 561 516 276 516 260Z\"></path></defs><g stroke=\"currentColor\" fill=\"currentColor\" stroke-width=\"0\" transform=\"scale(1,-1)\"><g data-mml-node=\"math\" data-latex=\"A\" data-semantic-structure=\"0\"><g data-mml-node=\"mi\" data-latex=\"A\" data-semantic-type=\"identifier\" data-semantic-role=\"latinletter\" data-semantic-font=\"italic\" data-semantic-annotation=\"clearspeak:simple;nemeth:number;depth:1\" data-semantic-id=\"0\" data-semantic-attributes=\"latex:A\" data-semantic-level-number=\"0\" data-speech-node=\"true\"><use data-c=\"1D434\" xlink:href=\"#MJX-4671-TEX-I-1D434\"></use></g></g></g></svg></mjx-container></span> with a radius of length <span class=\"math\"><mjx-container class=\"MathJax\" jax=\"SVG\" overflow=\"overflow\"><svg style=\"vertical-align: -0.439ex;\" xmlns=\"http://www.w3.org/2000/svg\" width=\"3.489ex\" height=\"2.032ex\" role=\"img\" focusable=\"false\" viewbox=\"0 -704 1542 898\" xmlns:xlink=\"http://www.w3.org/1999/xlink\"><defs><path id=\"MJX-4672-TEX-I-1D443\" d=\"M287 628C287 605 149 65 146 61C142 54 137 51 127 49C116 48 89 46 67 46C41 46 41 46 36 25C34 17 33 13 33 11C33 9 34 8 35 6C37 2 38 1 51 1C88 1 123 2 182 2C243 2 279 0 319 0C332 0 332 2 335 5C337 9 342 29 342 35C342 40 338 43 336 46L305 46C275 47 254 49 250 51C248 52 247 54 247 59C247 61 260 116 277 182L307 301L402 301C484 302 498 302 507 303C579 315 639 344 685 389C720 423 741 458 749 497C751 505 751 518 751 530C751 540 751 550 750 556C734 626 675 667 600 680C587 682 585 682 397 683C210 683 206 683 203 681C199 678 193 658 193 648C193 637 195 637 230 637C260 636 287 637 287 628M645 554C645 534 643 522 635 489C622 438 611 413 590 392C566 367 532 351 487 344C477 343 464 343 395 342C317 342 314 342 314 344C316 346 381 612 386 627C389 632 394 635 404 636C408 636 442 637 480 637C540 636 551 636 560 635C608 626 645 609 645 554Z\"></path><path id=\"MJX-4672-TEX-N-2062\" d=\"\"></path><path id=\"MJX-4672-TEX-I-1D444\" d=\"M399-80C399-147 416-194 481-194C498-194 515-190 531-183C583-157 620-92 642-27C648-7 649-2 649 2C648 7 643 11 638 11C632 11 629 7 625-3C613-44 569-82 516-82C473-82 459-63 448-13C446-6 445 1 444 3L444 8L461 16C603 81 740 248 740 435C740 583 653 685 524 703C514 704 493 704 476 704L459 704C379 697 299 661 227 601C212 588 180 556 167 541C104 467 63 379 51 289C50 279 50 262 50 244C50 153 77 94 126 46C173 1 234-22 303-22C330-22 358-18 387-11L402-7L402-11C402-27 399-59 399-80M347 155C296 155 236 108 236 46C236 44 238 38 236 38C234 38 216 51 207 59C170 95 153 142 153 216C153 231 153 246 154 257C174 425 256 580 379 640C413 657 446 665 477 665C516 665 543 654 568 635C613 602 636 549 636 468C636 452 636 435 635 425C615 270 553 136 448 64L435 55C428 119 395 155 347 155M314 18C287 18 274 30 274 52C274 83 299 107 324 115C330 117 333 118 337 118C340 118 342 117 347 117C355 117 360 116 366 115C389 107 400 88 403 49L404 39C379 27 343 18 314 18Z\"></path></defs><g stroke=\"currentColor\" fill=\"currentColor\" stroke-width=\"0\" transform=\"scale(1,-1)\"><g data-mml-node=\"math\" data-latex=\"PQ\" data-semantic-type=\"infixop\" data-semantic-role=\"implicit\" data-semantic-annotation=\"clearspeak:simple;clearspeak:unit;depth:1\" data-semantic-id=\"3\" data-semantic-children=\"0,1\" data-semantic-content=\"2\" data-semantic-attributes=\"latex:PQ\" data-semantic-owns=\"0 2 1\" data-semantic-level-number=\"0\" data-speech-node=\"true\" data-semantic-structure=\"(3 0 2 1)\"><g data-mml-node=\"mi\" data-latex=\"P\" data-semantic-type=\"identifier\" data-semantic-role=\"latinletter\" data-semantic-font=\"italic\" data-semantic-annotation=\"clearspeak:simple;nemeth:number;depth:2\" data-semantic-id=\"0\" data-semantic-parent=\"3\" data-semantic-attributes=\"latex:P\" data-semantic-level-number=\"1\" data-speech-node=\"true\"><use data-c=\"1D443\" xlink:href=\"#MJX-4672-TEX-I-1D443\"></use></g><g data-mml-node=\"mo\" data-semantic-type=\"operator\" data-semantic-role=\"multiplication\" data-semantic-annotation=\"depth:2\" data-semantic-id=\"2\" data-semantic-parent=\"3\" data-semantic-added=\"true\" data-semantic-operator=\"infixop,⁢\" data-semantic-level-number=\"1\" data-speech-node=\"true\" transform=\"translate(751,0)\"><use data-c=\"2062\" xlink:href=\"#MJX-4672-TEX-N-2062\"></use></g><g data-mml-node=\"mi\" data-latex=\"Q\" data-semantic-type=\"identifier\" data-semantic-role=\"latinletter\" data-semantic-font=\"italic\" data-semantic-annotation=\"clearspeak:simple;depth:2\" data-semantic-id=\"1\" data-semantic-parent=\"3\" data-semantic-attributes=\"latex:Q\" data-semantic-level-number=\"1\" data-speech-node=\"true\" transform=\"translate(751,0)\"><use data-c=\"1D444\" xlink:href=\"#MJX-4672-TEX-I-1D444\"></use></g></g></g></svg></mjx-container></span>.</li>\n\t<li>Mark a point on the circle and label it <span class=\"math\"><mjx-container class=\"MathJax\" jax=\"SVG\" overflow=\"overflow\"><svg style=\"vertical-align: 0;\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1.717ex\" height=\"1.545ex\" role=\"img\" focusable=\"false\" viewbox=\"0 -683 759 683\" xmlns:xlink=\"http://www.w3.org/1999/xlink\"><defs><path id=\"MJX-4673-TEX-I-1D435\" d=\"M288 628C288 605 150 65 147 61C143 54 138 51 128 49C117 48 90 46 68 46L62 46C42 46 43 45 37 24C35 17 35 13 35 10C35 6 36 4 39 2C42 0 49 0 242 0C366 0 446 0 453 1C521 7 587 37 636 84C678 124 702 174 702 219C702 294 641 345 555 357L565 360C635 375 707 422 737 476C749 497 756 521 756 544C756 585 741 609 716 633C690 658 655 674 608 681C601 682 450 683 335 683C264 683 206 683 205 682C201 680 200 677 196 662C193 647 193 647 195 644C197 638 198 637 231 637C261 636 288 637 288 628M649 544C649 520 642 495 628 470C601 422 548 385 494 376C482 374 477 374 401 374L320 374L351 500C376 597 383 626 385 629C388 633 392 635 403 636C406 636 447 637 493 637C577 636 578 636 585 634C624 624 649 589 649 544M595 229C595 127 510 56 429 47C422 46 394 46 333 46C241 47 240 47 240 52C240 53 309 331 310 336C311 337 374 337 429 337C470 337 506 337 512 336C559 329 595 289 595 229Z\"></path></defs><g stroke=\"currentColor\" fill=\"currentColor\" stroke-width=\"0\" transform=\"scale(1,-1)\"><g data-mml-node=\"math\" data-latex=\"B\" data-semantic-structure=\"0\"><g data-mml-node=\"mi\" data-latex=\"B\" data-semantic-type=\"identifier\" data-semantic-role=\"latinletter\" data-semantic-font=\"italic\" data-semantic-annotation=\"clearspeak:simple;nemeth:number;depth:1\" data-semantic-id=\"0\" data-semantic-attributes=\"latex:B\" data-semantic-level-number=\"0\" data-speech-node=\"true\"><use data-c=\"1D435\" xlink:href=\"#MJX-4673-TEX-I-1D435\"></use></g></g></g></svg></mjx-container></span>.</li>\n\t<li>Draw another circle centered at point <span class=\"math\"><mjx-container class=\"MathJax\" jax=\"SVG\" overflow=\"overflow\"><svg style=\"vertical-align: 0;\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1.717ex\" height=\"1.545ex\" role=\"img\" focusable=\"false\" viewbox=\"0 -683 759 683\" xmlns:xlink=\"http://www.w3.org/1999/xlink\"><defs><path id=\"MJX-4674-TEX-I-1D435\" d=\"M288 628C288 605 150 65 147 61C143 54 138 51 128 49C117 48 90 46 68 46L62 46C42 46 43 45 37 24C35 17 35 13 35 10C35 6 36 4 39 2C42 0 49 0 242 0C366 0 446 0 453 1C521 7 587 37 636 84C678 124 702 174 702 219C702 294 641 345 555 357L565 360C635 375 707 422 737 476C749 497 756 521 756 544C756 585 741 609 716 633C690 658 655 674 608 681C601 682 450 683 335 683C264 683 206 683 205 682C201 680 200 677 196 662C193 647 193 647 195 644C197 638 198 637 231 637C261 636 288 637 288 628M649 544C649 520 642 495 628 470C601 422 548 385 494 376C482 374 477 374 401 374L320 374L351 500C376 597 383 626 385 629C388 633 392 635 403 636C406 636 447 637 493 637C577 636 578 636 585 634C624 624 649 589 649 544M595 229C595 127 510 56 429 47C422 46 394 46 333 46C241 47 240 47 240 52C240 53 309 331 310 336C311 337 374 337 429 337C470 337 506 337 512 336C559 329 595 289 595 229Z\"></path></defs><g stroke=\"currentColor\" fill=\"currentColor\" stroke-width=\"0\" transform=\"scale(1,-1)\"><g data-mml-node=\"math\" data-latex=\"B\" data-semantic-structure=\"0\"><g data-mml-node=\"mi\" data-latex=\"B\" data-semantic-type=\"identifier\" data-semantic-role=\"latinletter\" data-semantic-font=\"italic\" data-semantic-annotation=\"clearspeak:simple;nemeth:number;depth:1\" data-semantic-id=\"0\" data-semantic-attributes=\"latex:B\" data-semantic-level-number=\"0\" data-speech-node=\"true\"><use data-c=\"1D435\" xlink:href=\"#MJX-4674-TEX-I-1D435\"></use></g></g></g></svg></mjx-container></span> that goes through point <span class=\"math\"><mjx-container class=\"MathJax\" jax=\"SVG\" overflow=\"overflow\"><svg style=\"vertical-align: 0;\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1.697ex\" height=\"1.62ex\" role=\"img\" focusable=\"false\" viewbox=\"0 -716 750 716\" xmlns:xlink=\"http://www.w3.org/1999/xlink\"><defs><path id=\"MJX-4675-TEX-I-1D434\" d=\"M42 0L50 0C70 2 104 2 141 2C178 2 217 0 251 0C265 0 266 4 270 22C272 28 273 33 273 36C273 44 268 46 254 46C230 48 208 57 208 75C208 79 209 84 212 90C213 94 230 123 249 155L283 213L521 213L533 63C523 48 497 47 469 46L449 46L445 43C443 40 442 37 439 27C434 7 436 7 443 0L455 0C484 2 531 2 578 2C626 2 666 0 704 0C719 0 719 4 723 22C725 30 726 34 726 36C726 46 720 46 701 46C677 46 640 48 636 57C632 62 579 703 578 706C578 710 574 713 572 716L555 716C532 716 530 716 523 704C514 691 174 106 164 96C142 64 110 48 62 46L48 46L44 43C42 40 35 17 35 11C35 6 39 3 42 0M516 260C516 259 469 259 413 259L310 260L400 412C481 550 490 565 490 562C491 561 516 276 516 260Z\"></path></defs><g stroke=\"currentColor\" fill=\"currentColor\" stroke-width=\"0\" transform=\"scale(1,-1)\"><g data-mml-node=\"math\" data-latex=\"A\" data-semantic-structure=\"0\"><g data-mml-node=\"mi\" data-latex=\"A\" data-semantic-type=\"identifier\" data-semantic-role=\"latinletter\" data-semantic-font=\"italic\" data-semantic-annotation=\"clearspeak:simple;nemeth:number;depth:1\" data-semantic-id=\"0\" data-semantic-attributes=\"latex:A\" data-semantic-level-number=\"0\" data-speech-node=\"true\"><use data-c=\"1D434\" xlink:href=\"#MJX-4675-TEX-I-1D434\"></use></g></g></g></svg></mjx-container></span>.</li>\n\t<li>Draw a line segment between points <span class=\"math\"><mjx-container class=\"MathJax\" jax=\"SVG\" overflow=\"overflow\"><svg style=\"vertical-align: 0;\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1.697ex\" height=\"1.62ex\" role=\"img\" focusable=\"false\" viewbox=\"0 -716 750 716\" xmlns:xlink=\"http://www.w3.org/1999/xlink\"><defs><path id=\"MJX-4676-TEX-I-1D434\" d=\"M42 0L50 0C70 2 104 2 141 2C178 2 217 0 251 0C265 0 266 4 270 22C272 28 273 33 273 36C273 44 268 46 254 46C230 48 208 57 208 75C208 79 209 84 212 90C213 94 230 123 249 155L283 213L521 213L533 63C523 48 497 47 469 46L449 46L445 43C443 40 442 37 439 27C434 7 436 7 443 0L455 0C484 2 531 2 578 2C626 2 666 0 704 0C719 0 719 4 723 22C725 30 726 34 726 36C726 46 720 46 701 46C677 46 640 48 636 57C632 62 579 703 578 706C578 710 574 713 572 716L555 716C532 716 530 716 523 704C514 691 174 106 164 96C142 64 110 48 62 46L48 46L44 43C42 40 35 17 35 11C35 6 39 3 42 0M516 260C516 259 469 259 413 259L310 260L400 412C481 550 490 565 490 562C491 561 516 276 516 260Z\"></path></defs><g stroke=\"currentColor\" fill=\"currentColor\" stroke-width=\"0\" transform=\"scale(1,-1)\"><g data-mml-node=\"math\" data-latex=\"A\" data-semantic-structure=\"0\"><g data-mml-node=\"mi\" data-latex=\"A\" data-semantic-type=\"identifier\" data-semantic-role=\"latinletter\" data-semantic-font=\"italic\" data-semantic-annotation=\"clearspeak:simple;nemeth:number;depth:1\" data-semantic-id=\"0\" data-semantic-attributes=\"latex:A\" data-semantic-level-number=\"0\" data-speech-node=\"true\"><use data-c=\"1D434\" xlink:href=\"#MJX-4676-TEX-I-1D434\"></use></g></g></g></svg></mjx-container></span> and <span class=\"math\"><mjx-container class=\"MathJax\" jax=\"SVG\" overflow=\"overflow\"><svg style=\"vertical-align: 0;\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1.717ex\" height=\"1.545ex\" role=\"img\" focusable=\"false\" viewbox=\"0 -683 759 683\" xmlns:xlink=\"http://www.w3.org/1999/xlink\"><defs><path id=\"MJX-4677-TEX-I-1D435\" d=\"M288 628C288 605 150 65 147 61C143 54 138 51 128 49C117 48 90 46 68 46L62 46C42 46 43 45 37 24C35 17 35 13 35 10C35 6 36 4 39 2C42 0 49 0 242 0C366 0 446 0 453 1C521 7 587 37 636 84C678 124 702 174 702 219C702 294 641 345 555 357L565 360C635 375 707 422 737 476C749 497 756 521 756 544C756 585 741 609 716 633C690 658 655 674 608 681C601 682 450 683 335 683C264 683 206 683 205 682C201 680 200 677 196 662C193 647 193 647 195 644C197 638 198 637 231 637C261 636 288 637 288 628M649 544C649 520 642 495 628 470C601 422 548 385 494 376C482 374 477 374 401 374L320 374L351 500C376 597 383 626 385 629C388 633 392 635 403 636C406 636 447 637 493 637C577 636 578 636 585 634C624 624 649 589 649 544M595 229C595 127 510 56 429 47C422 46 394 46 333 46C241 47 240 47 240 52C240 53 309 331 310 336C311 337 374 337 429 337C470 337 506 337 512 336C559 329 595 289 595 229Z\"></path></defs><g stroke=\"currentColor\" fill=\"currentColor\" stroke-width=\"0\" transform=\"scale(1,-1)\"><g data-mml-node=\"math\" data-latex=\"B\" data-semantic-structure=\"0\"><g data-mml-node=\"mi\" data-latex=\"B\" data-semantic-type=\"identifier\" data-semantic-role=\"latinletter\" data-semantic-font=\"italic\" data-semantic-annotation=\"clearspeak:simple;nemeth:number;depth:1\" data-semantic-id=\"0\" data-semantic-attributes=\"latex:B\" data-semantic-level-number=\"0\" data-speech-node=\"true\"><use data-c=\"1D435\" xlink:href=\"#MJX-4677-TEX-I-1D435\"></use></g></g></g></svg></mjx-container></span>.</li>\n</ol>\n\n<p><div><iframe src=\"https://www.geogebra.org/material/iframe/id/muyhkvv7\" title=\"G.1.1.1 Right Tools w Construction Tools\" style=\"width:100%;height:580px;border:1px solid #9dbdb2;border-radius:8px;background:white\" allowfullscreen=\"\" loading=\"lazy\"></iframe><a href=\"https://www.geogebra.org/m/muyhkvv7\" target=\"_blank\" rel=\"noopener noreferrer\">Open G.1.1.1 Right Tools w Construction Tools in GeoGebra ↗</a></div></p>\n", "Can You Make a Perfect Copy?": "<p>Here is a hexagon with all congruent angles and all congruent sides (called a “<em>regular</em> hexagon”). </p>\n\n<ol>\n\t<li>\n\t<p>Draw a copy of the regular hexagon using only the “Pen” tool. Draw your copy next to the hexagon given, and then drag the given one onto yours. What happened?</p>\n\n\t<p><div><iframe src=\"https://www.geogebra.org/material/iframe/id/brwcfyrw\" title=\"Can You Make a Perfect Copy? (1)\" style=\"width:100%;height:580px;border:1px solid #9dbdb2;border-radius:8px;background:white\" allowfullscreen=\"\" loading=\"lazy\"></iframe><a href=\"https://www.geogebra.org/m/brwcfyrw\" target=\"_blank\" rel=\"noopener noreferrer\">Open Can You Make a Perfect Copy? (1) in GeoGebra ↗</a></div></p>\n\t</li>\n\t<li>\n\t<p>Here is a figure that shows the first few steps to constructing the regular hexagon. Use straightedge and compass moves to finish constructing the regular hexagon. Drag the given hexagon onto yours, and confirm that it fits perfectly.</p>\n\n\t<p><div><iframe src=\"https://www.geogebra.org/material/iframe/id/tyvvsabv\" title=\"Can You Make a Perfect Copy? (Part 2)\" style=\"width:100%;height:580px;border:1px solid #9dbdb2;border-radius:8px;background:white\" allowfullscreen=\"\" loading=\"lazy\"></iframe><a href=\"https://www.geogebra.org/m/tyvvsabv\" target=\"_blank\" rel=\"noopener noreferrer\">Open Can You Make a Perfect Copy? (Part 2) in GeoGebra ↗</a></div></p>\n\t</li>\n\t<li>How do you know each of the sides of the shape is the same length? Show or explain your reasoning.</li>\n</ol>\n"};
function installDigitalSourceViews(doc){
 if(!doc.getElementById('digital-right-column-style')){const style=doc.createElement('style');style.id='digital-right-column-style';style.textContent='html body main.lesson .section-question-grid.has-digital-activity,html body main.lesson .practice-answer-layout.has-digital-activity{display:grid!important;grid-template-columns:minmax(0,1fr) 20px minmax(0,1fr)!important;align-items:start!important}html body main.lesson .has-digital-activity>.digital-side-column{grid-column:3!important;grid-row:1!important;min-width:0;width:100%;padding:8px;background:var(--site-surface,#fcfefd);border:1px solid var(--site-border,#6ccfbd);border-radius:8px;box-sizing:border-box}html body main.lesson .has-digital-activity>.digital-side-column[hidden]{display:none!important}html body main.lesson .has-digital-activity>.section-question-card{grid-column:1!important;grid-row:1!important}html body main.lesson .has-digital-activity>details.teacher-answers:not([hidden]){grid-column:3!important;grid-row:2!important}html body main.lesson .digital-side-column iframe{display:block;width:100%!important;max-width:100%!important;height:560px;min-height:350px}';doc.head.append(style);}

 const lessonKey=source==='ilc'?(ILC_PUBLIC_MAP[key()]||key()):key();
 for(const controls of doc.querySelectorAll('.im-c-toggle-button__container')){
  if(controls.dataset.digitalViewBound)continue;controls.dataset.digitalViewBound='true';
  const buttons=Array.from(controls.querySelectorAll('button')),digital=buttons.find(b=>b.textContent.trim()==='Digital'),print=buttons.find(b=>b.textContent.trim()==='Print');if(!digital||!print)continue;
  const card=controls.closest('.im-c-card--lesson,.im-c-card--problem');const title=card?.querySelector('h3')?.textContent.trim();const content=lessonKey==='Geometry|1|1'?GEOMETRY_BUILD_IT_DIGITAL[title]:null;
  const root=controls.parentElement,original=Array.from(root.children).filter(n=>n!==controls);const sideLayout=root.closest('.section-question-grid,.practice-answer-layout')||card?.querySelector('.section-question-grid,.practice-answer-layout');let view;
  digital.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(!content){let notice=root.querySelector('.digital-not-saved-note');if(!notice){notice=doc.createElement('p');notice.className='digital-not-saved-note';notice.textContent='This digital activity is not saved in this file. ';const a=doc.createElement('a');a.href=selectedLesson.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Open the original lesson’s Digital view ↗';notice.append(a);root.append(notice);}return;}
   if(!view){view=doc.createElement('div');view.className='restored-digital-activity digital-side-column';view.innerHTML=content;(sideLayout||root).append(view);}for(const n of original)n.hidden=false;if(sideLayout)sideLayout.classList.add('has-digital-activity');view.hidden=false;digital.classList.add('im-c-toggle-button--active');print.classList.remove('im-c-toggle-button--active');digital.setAttribute('aria-pressed','true');print.setAttribute('aria-pressed','false');
  });
  print.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();for(const n of original)n.hidden=false;if(view)view.hidden=true;if(sideLayout)sideLayout.classList.remove('has-digital-activity');root.querySelector('.digital-not-saved-note')?.remove();print.classList.add('im-c-toggle-button--active');digital.classList.remove('im-c-toggle-button--active');print.setAttribute('aria-pressed','true');digital.setAttribute('aria-pressed','false');});
 }
}
function tightenLessonOuterSpacing(doc){if(!doc?.head||doc.getElementById('compact-lesson-outer-spacing'))return;const style=doc.createElement('style');style.id='compact-lesson-outer-spacing';style.textContent='html body{margin:0!important;padding:0!important}html body main.lesson{padding:4px!important;margin:0!important;max-width:none!important;width:100%!important;box-sizing:border-box!important}html body main.lesson>.im-c-card--problem,html body main.lesson>.im-c-card--lesson,html body main.lesson>.native-cooldown{margin-top:0!important;padding-top:0!important;padding-left:0!important;padding-right:0!important}html body main.lesson .practice-answer-layout,html body main.lesson .section-question-grid{margin-top:0!important}';doc.head.append(style);}
function fitMaterialFrame(){
 updatePaneHighlighterAvailability();
 placeMaterialExpand();
 const frame=$('material-frame');if(contentFitCleanup){contentFitCleanup();contentFitCleanup=null;}if(contentFitObserver){contentFitObserver.disconnect();contentFitObserver=null;}
 applyMaterialFrameScale();
 if(!frame.hasAttribute('srcdoc'))return;
 try{
  const doc=frame.contentDocument;if(!doc?.body)return;
  tightenLessonOuterSpacing(doc);
  installDigitalSourceViews(doc);
  installTwoFingerLessonScroll(doc,doc.body);
  installPaneHighlighter(doc);
  applyMaterialTextScale(doc);
  installPaneMediaExpander(doc);
  installLessonReferenceLinks(doc);
  requestAnimationFrame(renderAnchoredInk);
  if(document.body.classList.contains('workspace-window')){doc.documentElement.style.overscrollBehavior='contain';doc.body.style.overscrollBehavior='contain';}
  let scheduled=false;
  const fit=()=>{scheduled=false;if(!frame.hasAttribute('srcdoc')||frame.contentDocument!==doc)return;
   // Fit pictures/diagrams in both dimensions, then fit wide equations and tables.
   fitLessonDiagrams(frame,doc);
   doc.querySelectorAll('table,mjx-container').forEach(el=>{el.style.zoom='1';const available=el.parentElement?.clientWidth||doc.documentElement.clientWidth;const natural=Math.max(el.scrollWidth,el.getBoundingClientRect().width);if(available>0&&natural>available)el.style.zoom=String((available-2)/natural);});
  };
  const schedule=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(fit);}};
  fit();if(typeof ResizeObserver!=='undefined'){contentFitObserver=new ResizeObserver(schedule);for(const el of [doc.body,doc.documentElement,frame])contentFitObserver.observe(el);}
  const view=doc.defaultView,viewports=[window.visualViewport,view?.visualViewport].filter(Boolean);
  window.addEventListener('resize',schedule);view?.addEventListener('resize',schedule);
  for(const viewport of viewports)viewport.addEventListener('resize',schedule);
  contentFitCleanup=()=>{window.removeEventListener('resize',schedule);view?.removeEventListener('resize',schedule);for(const viewport of viewports)viewport.removeEventListener('resize',schedule);};
  doc.querySelectorAll('img').forEach(img=>{if(!img.complete)img.addEventListener('load',schedule,{once:true});});
  doc.querySelectorAll('video').forEach(video=>video.addEventListener('loadedmetadata',schedule,{once:true}));
 }catch(e){/* Original ILC or Drive pages retain their own sizing. */}
}
// Keep the previous document out of view until the requested navigation is ready.
let materialNavigation=0;
function navigateMaterial(frame,kind,value){
 const token=String(++materialNavigation);
 frame.dataset.pendingMaterial=token;
 frame.style.visibility='hidden';
 frame.setAttribute('aria-busy','true');
 if(kind==='srcdoc'){
  const theme=websiteThemes[websiteTheme];
  const css=websiteTheme==='classic'?'':`:root{--site-tint:${theme.tint};--site-ink:${theme.ink};--site-accent:${theme.accent}}body{background:${theme.surface}!important}.lesson a{color:${theme.accent}}th{background:${theme.accent}!important;color:white!important}tbody tr:nth-child(even){background:${theme.tint}!important}.answer-card,.table-scroll{border-color:${theme.border}!important}`;
  const marker='<meta name="accessim-navigation" content="'+token+'"><style id="accessim-material-theme">'+css+'</style>';
  frame.srcdoc=/<\/head\s*>/i.test(value)?value.replace(/<\/head\s*>/i,marker+'</head>'):marker+value;
  frame.removeAttribute('src');
 }else{
  frame.src=value;
  frame.removeAttribute('srcdoc');
 }
}
$('material-frame').addEventListener('load',()=>{
 const frame=$('material-frame'),token=frame.dataset.pendingMaterial;
 if(token){
  if(frame.hasAttribute('srcdoc')){
   if(frame.contentDocument?.querySelector('meta[name="accessim-navigation"]')?.content!==token)return;
  }else{
   try{if(frame.contentWindow.location.href==='about:blank'&&frame.getAttribute('src')!=='about:blank')return;}catch(e){/* Cross-origin material. */}
  }
 }
 try{fitMaterialFrame();}finally{
  if(token&&frame.dataset.pendingMaterial===token){
   const loadedDoc=frame.hasAttribute('srcdoc')?frame.contentDocument:null;
   const reveal=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{if(frame.dataset.pendingMaterial!==token)return;if(loadedDoc&&frame.contentDocument!==loadedDoc)return;delete frame.dataset.pendingMaterial;frame.style.removeProperty('visibility');frame.removeAttribute('aria-busy');}));
   if(loadedDoc?.fonts?.ready)Promise.race([loadedDoc.fonts.ready,new Promise(resolve=>setTimeout(resolve,1500))]).then(reveal,reveal);else reveal();
  }
 }
});
$('increase-material-text').addEventListener('click',()=>{materialTextScale=materialTextScale>=1.3?1:Math.round((materialTextScale+0.15)*100)/100;$('increase-material-text').setAttribute('aria-pressed',String(materialTextScale>1));$('increase-material-text').textContent='T±';saveLessonSpacing();fitMaterialFrame();});

function viewerURL(url){try{const u=new URL(url);const match=u.pathname.match(/^\/file\/d\/([^/]+)/);if(u.hostname==='drive.google.com'&&match)return 'https://drive.google.com/file/d/'+match[1]+'/preview';}catch(e){}return url;}
const ILC_VERSION_MAP = NEXUS_LESSON_CATALOG.ILC_VERSION_MAP;
let ilcPreferredFormat='digital';
const ilcFormatLabels={digital:'Digital',pdf:'PDF',word:'Word'};
function ilcVersionState(section,preferred=ilcPreferredFormat){
 const record=ILC_VERSION_MAP[key()];
 const formats=['lesson','preparation'].includes(section)?(record?{digital:{url:record.lesson}}:{}):record?.[section==='summary'?'activity':section]||{};
 const format=formats[preferred]?preferred:['digital','pdf','word'].find(kind=>formats[kind]);
 return {record,formats,format,item:format?formats[format]:null,preferred};
}
function renderILCVersions(section,state){
 $('ilc-version-controls').hidden=false;
 const caption=section==='summary'?'Lesson Overview · Student Task Statements':section==='activity'?'Activities · Student Task Statements':section==='cooldown'?'Cool Down':section==='practice'?'Practice':fields.find(field=>field[0]===section)?.[1]||'ILC Materials';
 $('ilc-material-caption').textContent=caption;
 const select=$('ilc-version-select');select.replaceChildren();
 for(const format of ['digital','pdf','word']){
  const opt=document.createElement('option');opt.value=format;opt.disabled=!state.formats[format];opt.textContent=ilcFormatLabels[format]+(opt.disabled?' — not listed':'');select.appendChild(opt);
 }
 select.disabled=!state.item;if(state.format)select.value=state.format;
 const notes=[];
 if(!state.item)notes.push('No verified version is listed for this material. Open All lesson materials to check ILC.');
 else if(state.preferred!==state.format)notes.push(ilcFormatLabels[state.preferred]+' is not listed here; showing '+ilcFormatLabels[state.format]+'.');
 if(section==='summary')notes.push('Lesson Overview is included in the Student Task Statements file.');
 if(state.format==='word')notes.push('Use ILC’s document page to download the Word file for editing.');
 const note=$('ilc-version-note');note.textContent=notes.join(' ');note.hidden=!notes.length;
}
$('ilc-version-select').addEventListener('change',()=>{ilcPreferredFormat=$('ilc-version-select').value;openSection(activeSection);});
$('ilc-all-materials').addEventListener('click',()=>{const record=ILC_VERSION_MAP[key()];if(record)openILCWindow(record.materials);});
let ilcLessonWindow=null;
function openILCWindow(url){
 const placement=calculatorPopoutPlacement('desmos');
 if(ilcLessonWindow&&!ilcLessonWindow.closed){
  try{ilcLessonWindow.location.href=url;positionCalculatorPopout(ilcLessonWindow,placement);ilcLessonWindow.focus();return;}catch(e){}
 }
 ilcLessonWindow=window.open(url,'K478_ILC_Lesson','popup=yes,width='+placement.width+',height='+placement.height+',left='+placement.left+',top='+placement.top+',resizable=yes,scrollbars=yes');
 if(!ilcLessonWindow){alert('Please allow pop-ups to open ILC outside the embedded frame.');return;}
 ilcLessonWindow.focus();
}
$('ilc-sign-in').addEventListener('click',()=>openILCWindow('https://doe1nyc.ilclassroom.com/login/teacher-login'));
function ilcMaterialURL(url,section,format){
 if(format!=='pdf'||!url)return url;
 const ref=workbookSectionReference(workbookRecord(),section);
 if(!ref?.pdfPage)return url;
 return url+(url.includes('#')?'&':'#')+'page='+encodeURIComponent(ref.pdfPage);
}
function showILCMaterialOptions(url,label,versionState){
 if(materialsExpanded)closeMaterialOverlay();
 const frame=$('material-frame');
 const materialURL=ilcMaterialURL(url,activeSection,versionState.format);
 document.body.classList.remove('material-inline-controls','material-expand-in-heading');document.body.classList.add('ilc-pane-mode');
 $('empty-view').replaceChildren();$('empty-view').hidden=true;
 $('open-material').href=materialURL;$('open-material').hidden=false;
 renderILCVersions(activeSection,versionState);
 const actions=$('ilc-pane-actions');actions.replaceChildren();actions.hidden=false;
 const pane=document.createElement('button');pane.type='button';pane.className='phase-link';pane.textContent='Reload pane';
 const loadPane=()=>{navigateMaterial(frame,'src',viewerURL(materialURL));frame.hidden=false;frame.title=label+' · '+ilcFormatLabels[versionState.format];$('empty-view').hidden=true;$('expand-material').hidden=false;$('presentation-materials').disabled=false;};
 pane.addEventListener('click',loadPane);
 const open=document.createElement('button');open.type='button';open.className='phase-link';open.textContent='Open ILC '+ilcFormatLabels[versionState.format]+' ↗';open.addEventListener('click',()=>openILCWindow(materialURL));
 const signin=document.createElement('button');signin.type='button';signin.className='phase-link';signin.textContent='ILC Sign In ↗';signin.addEventListener('click',()=>openILCWindow('https://doe1nyc.ilclassroom.com/login/teacher-login'));
 actions.append(pane,open,signin);loadPane();
}
function showSectionWorkbookPage(){
 const ref=source==='public'?workbookSectionReference(workbookRecord(),activeSection):null;
 if(ref){const pageText=String(ref.pages||'').trim();const pageWord=/[,;]|[-–—]/.test(pageText)?'Pages':'Page';setWorkbookPageNote(pageWord+' '+pageText,workbookPageNoteVisible);}else setWorkbookPageNote('');
}
let supplementalView='original';
let supplementalContext='';
const supplementalCache=new Map();
const principalSquareRootDocument = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Principal Square Root</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f5f9fc;color:#173450;font:clamp(15px,2.3vw,24px)/1.38 system-ui,sans-serif}
main{max-width:920px;margin:auto;padding:clamp(12px,3vw,26px)}
h1{font-size:1.55em;margin:0 0 .4em;line-height:1.15}
p{margin:.45em 0}
figure{margin:1em 0;padding:clamp(12px,3vw,26px);background:white;border:1px solid #adc5dd;border-radius:12px}
.area-diagram{position:relative;width:min(58vw,220px);margin:0 auto;padding-bottom:1.2em}
.square{display:grid;place-items:center;aspect-ratio:1;border:3px solid #157b60;background-color:#e0f1ec;background-image:linear-gradient(to right,#96c4b5 1px,transparent 1px),linear-gradient(to bottom,#96c4b5 1px,transparent 1px);background-size:25% 25%}
.area-label{display:grid;place-items:center;padding:.4em .75em;border-radius:.4em;background:#10765a;color:white;text-align:center}
.area-label strong{font-size:1.22em}
.side{position:absolute;right:100%;top:calc(50% - 1.1em);padding-right:.45em}
.bottom{position:absolute;left:50%;bottom:0;transform:translateX(-50%)}
.branch{display:flex;align-items:center;justify-content:center;gap:.7em;margin:.2em 0 .4em;text-align:center}
.branch span{font-size:1.55em;color:#13745b}
.branch span:last-child{color:#8c4d09}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(7px,2vw,16px)}
.card{padding:.55em .5em;border:1px solid #b7c9db;border-radius:.5em;text-align:center;overflow-wrap:anywhere}
.card p{margin:.2em 0}
.principal{background:#e8f4ef;border-color:#278267;color:#155842}
.negative{background:#fff5e6;border-color:#a26322;color:#75450e}
.root{font-size:1.4em;font-weight:750;white-space:nowrap}
.comparison{border-top:1px solid #c8d8e3;margin-top:1em;padding-top:1em}
.comparison h2{font-size:1em;margin:0;line-height:1.25}
math{font-size:1.13em}
</style></head>
<body><main>
<h1>Principal Square Root</h1>
<p>Every nonnegative number has exactly one nonnegative square root. We call it the <strong>principal square root</strong>.</p>
<p>Both 4 and −4 square to 16. The principal square root of 16 is 4.</p>
<figure aria-label="Square roots of 16">
  <div class="area-diagram" role="img" aria-label="A four-by-four grid with side lengths of four units and an area of sixteen square units">
    <div class="square"><div class="area-label">Area <strong>16 units²</strong></div></div>
    <span class="side" aria-hidden="true">4</span><span class="bottom" aria-hidden="true">4</span>
  </div>
  <div class="branch"><span aria-hidden="true">↙</span><strong>Square roots</strong><span aria-hidden="true">↘</span></div>
  <div class="pair">
    <section class="card principal"><p class="root">+4</p><p>4² = 16</p><p><strong>Principal</strong> square root</p></section>
    <section class="card negative"><p class="root">−4</p><p>(−4)² = 16</p><p><strong>Negative</strong> square root</p></section>
  </div>
  <div class="pair comparison">
    <section class="card"><h2>Evaluating a radical</h2>
      <p class="root"><math><msqrt><mn>16</mn></msqrt><mo>=</mo><mn>4</mn></math></p><p>One principal value</p>
    </section>
    <section class="card"><h2>Solving an equation</h2>
      <p class="root"><math><msup><mi>x</mi><mn>2</mn></msup><mo>=</mo><mn>16</mn></math></p><p>x = ±4</p><p>Two solutions</p>
    </section>
  </div>
</figure>
</main></body></html>`;
const riceSolutionDocument=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rice on a Chessboard</title>
<style>
body{margin:0;padding:clamp(12px,3vw,32px);background:#f5f9ff;color:#173450;font:clamp(15px,2.1vw,21px)/1.5 system-ui,sans-serif}
h1{margin:0 0 14px;font-size:1.45em}
.table-scroll{overflow:auto;border:1px solid #adc5dd;border-radius:9px}
table{width:100%;min-width:700px;border-collapse:collapse;background:white;text-align:left}
.table-layout{position:relative;min-width:700px}
table{table-layout:fixed}
col:first-child{width:var(--expression-width,56%)}
.column-divider{position:absolute;top:0;bottom:0;left:var(--expression-width,56%);width:16px;transform:translateX(-50%);cursor:col-resize;touch-action:none}
.column-divider::after{content:"";position:absolute;inset:0 7px;background:#adc5dd}
.column-divider:is(:hover,:focus-visible,.dragging)::after{background:#194e81;width:3px}
td.math{white-space:nowrap}
th,td{padding:.65em .8em;vertical-align:top}
th{background:#194e81;color:white}
td{border-top:1px solid #c8d9ea}
td+td{border-left:1px solid #c8d9ea}
tr:nth-child(even){background:#edf5ff}
tr:last-child{font-weight:700}
.math{font-family:Cambria,"Times New Roman",serif;font-size:1.09em}
sup{line-height:0}
</style>
<h1>Rice on a Chessboard</h1>
<div class="table-scroll" role="region" aria-label="Worked solution table" tabindex="0">
<div class="table-layout">
<table><colgroup><col><col></colgroup><thead><tr><th scope="col">Expression</th><th scope="col">Reason</th></tr></thead><tbody>
<tr><td class="math"><i>s</i> = 1 + 2 + 4 + ⋯ + 2<sup>63</sup></td><td>Let <i>s</i> be the total number of grains. The first square has 2<sup>0</sup> = 1 grain, and the 64th square has 2<sup>63</sup> grains.</td></tr>
<tr><td class="math">2<sup>63</sup> + 2<sup>62</sup> + ⋯ + 2<sup>2</sup> + 2 + 1 = <i>s</i></td><td>Reverse the order of the terms to match the geometric sum identity. The sum stays the same.</td></tr>
<tr><td class="math">(2 − 1)(2<sup>63</sup> + 2<sup>62</sup> + ⋯ + 2<sup>2</sup> + 2 + 1) = (2 − 1)<i>s</i></td><td>Multiply both sides by 2 − 1 to put the left side in the form of the identity.</td></tr>
<tr><td class="math">2<sup>64</sup> − 1 = (2 − 1)<i>s</i></td><td>Apply the identity <span class="math">(<i>x</i> − 1)(<i>x</i><sup><i>n</i>−1</sup> + ⋯ + <i>x</i> + 1) = <i>x</i><sup><i>n</i></sup> − 1</span> with <i>x</i> = 2 and <i>n</i> = 64.</td></tr>
<tr><td class="math">(2<sup>64</sup> − 1) / (2 − 1) = <i>s</i></td><td>Divide both sides by 2 − 1 to isolate <i>s</i>.</td></tr>
<tr><td class="math"><i>s</i> = 2<sup>64</sup> − 1</td><td>Simplify the denominator since 2 − 1 = 1.</td></tr>
<tr><td class="math"><i>s</i> = 18,446,744,073,709,551,615</td><td>Evaluate 2<sup>64</sup> − 1 to find the total number of grains on the chessboard.</td></tr>
</tbody></table>
<div class="column-divider" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Resize expression column"></div>
</div></div>
<script>
const layout=document.querySelector('.table-layout');
const divider=document.querySelector('.column-divider');
const cells=Array.from(document.querySelectorAll('td.math'));
const reasonMinimum=200;
let preferredWidth=56;
let dragOffset=0;
function expressionMinimum(){
 const range=document.createRange();
 return Math.ceil(Math.max(...cells.map(cell=>{
  range.selectNodeContents(cell);
  const style=getComputedStyle(cell);
  return range.getBoundingClientRect().width+parseFloat(style.paddingLeft)+parseFloat(style.paddingRight);
 })))+2;
}
function resize(width,remember=false){
 const minimum=expressionMinimum();
 layout.style.minWidth=Math.max(700,minimum+reasonMinimum)+'px';
 const total=layout.getBoundingClientRect().width;
 const maximum=total-reasonMinimum;
 const adjusted=Math.max(minimum,Math.min(width,maximum));
 if(remember)preferredWidth=adjusted/total*100;
 layout.style.setProperty('--expression-width',adjusted+'px');
 divider.setAttribute('aria-valuemin',Math.round(minimum/total*100));
 divider.setAttribute('aria-valuemax',Math.round(maximum/total*100));
 divider.setAttribute('aria-valuenow',Math.round(adjusted/total*100));
}
function fit(){resize(layout.getBoundingClientRect().width*preferredWidth/100);}
divider.addEventListener('pointerdown',event=>{
 if(event.button!==0)return;
 dragOffset=event.clientX-(divider.getBoundingClientRect().left+divider.offsetWidth/2);
 divider.setPointerCapture(event.pointerId);
 divider.classList.add('dragging');
});
divider.addEventListener('pointermove',event=>{
 if(divider.hasPointerCapture(event.pointerId)){
  resize(event.clientX-layout.getBoundingClientRect().left-dragOffset,true);
 }
});
divider.addEventListener('lostpointercapture',()=>divider.classList.remove('dragging'));
divider.addEventListener('keydown',event=>{
 const width=parseFloat(layout.style.getPropertyValue('--expression-width'));
 const positions={ArrowLeft:width-16,ArrowRight:width+16,Home:0,End:Infinity};
 if(!Object.hasOwn(positions,event.key))return;
 event.preventDefault();
 resize(positions[event.key],true);
});
new ResizeObserver(fit).observe(layout);
fit();
</scr${''}ipt></html>`;
const supplementalVisuals={
 'Algebra 2|3|10|summary':'<figure><img alt="Chessboard showing the rice count doubling on every square" src="data:image/png;base64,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"></figure>',
 'Algebra 2|3|10|cooldown':'<figure><img alt="Bar chart showing daily views growing by 23% across 14 days" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAB04AAAQNCAYAAADaEmlPAAAAOnRFWHRTb2Z0d2FyZQBNYXRwbG90bGliIHZlcnNpb24zLjEwLjgsIGh0dHBzOi8vbWF0cGxvdGxpYi5vcmcvwVt1zgAAAAlwSFlzAAAaJQAAGiUBh+i34AABAABJREFUeJzs3XdYU+fbB/Avey9BQERFQJYgMt2jzjpqrVpta7etHbZ2r1+ndu++Wtva2tYut3XvhVtBRJmy9957k/ePQAwQkpwQBJvv57p6FeE55zxAchKe+7nvW6u8pkkEIiIiIiIiIiIiIiIiIiINpt3bEyAiIiIiIiIiIiIiIiIi6m0MnBIRERERERERERERERGRxmPglIiIiIiIiIiIiIiIiIg0HgOnRERERERERERERERERKTxGDglIiIiIiIiIiIiIiIiIo3HwCkRERERERERERERERERaTwGTomIiIiIiIiIiIiIiIhI4zFwSkREREREREREREREREQaj4FTIiIiIiIiIiIiIiIiItJ4DJwSERERERERERERERERkcZj4JSIiIiIiIiIiIiIiIiINB4Dp0RERERERERERERERESk8Rg4JSIiIiIiIiIiIiIiIiKNx8ApEREREREREREREREREWk8Bk6JiIiIiIiIiIiIiIiISOMxcEpEREREREREREREREREGo+BUyIiIiIiIiIiIiIiIiLSeAycEhEREREREREREREREZHGY+CUiIiIiIiIiIiIiIiIiDQeA6dEREREREREREREREREpPEYOCUiIiIiIiIiIiIiIiIijcfAKRERERERERERERERERFpPAZOiYiIiIiIiIiIiIiIiEjjMXBKRERERERERERERERERBqPgVMiIiIiIiIiIiIiIiIi0ngMnBIRERERERERERERERGRxmPglIiIiIiIiIiIiIiIiIg0HgOnRERERERERERERERERKTxGDglIiIiIiIiIiIiIiIiIo3HwCkRERERERERERERERERaTwGTomIiIiIiIiIiIiIiIhI4zFwSkREREREREREREREREQaj4FTIiIiIiIiIiIiIiIiItJ4DJwSERERERERERERERERkcZj4JSIiIiIiIiIiIiIiIiINB4Dp0RERERERERERERERESk8Rg4JSIiIiIiIiIiIiIiIiKNx8ApERERERERERERERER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Drg1GaejArwFBXj6Cm9PV3h7uuKNFx5FQWEJLodHIfRqDMKuRiMxJRMikUgt1xlgZ4Npk0fh7lmT4e/rqZZzagp7Wxt88u7zeOnZB7F99zEcOHoWcQmpKp9PX18PowN9sGDuVNw5bSz09Xq+nPe4YF9s3LRX8HFCn486OjoI8PXC6Qvhgo7T0tLCmKDulRQmIiIiIiIiItJkWuU1TepZSSQiuoWSUzNxLSoBsQkpSE3PRn5BMQqKSlFbW4f6hgZoa2nDyMgAJsZGMDY2hIWZKRwH2mHIIAcMHewAp8EO8BjmBMNbUDqSepZIJEJcQioiYxIQl5CKtIwc5BcUo6i4DLV19WhobISOtjaMjY1gbGQIE2MjWFiYYojjAAwZJP5v6JCBcHd1gp4e9xP9F1VV1yAlLRtpGTlIzchGano2cvIKUVVVg+qaWlRX16K6tg4NDY3Q09OFvr4eLMxM0c/KAgPsbeA02AHuLkPgN8KDPUzVLDe/CGFXYxBzIxlJqZnIzStEYVEpamrr0NDYCC0tLRga6MPUxBj2djYYOMAW7q5D4O3piuAAbxgbGfb2t0BERERERERERP8hDJwSERERERERERERERERkcZjj1MiIiIiIiIiIiIiIiIi0ngMnBIRERERERERERERERGRxmPglIiIiIiIiIiIiIiIiIg0HgOnRERERERERERERERERKTxGDglIiIiIiIiIiIiIiIiIo3HwCkRERERERERERERERERaTwGTomIiIiIiIiIiIiIiIhI4zFwSkREREREREREREREREQaj4FTIiIiIiIiIiIiIiIiItJ4DJwSERERERERERERERERkcZj4JSIiIiIiIiIiIiIiIiINB4Dp0RERERERERERERERESk8Rg4JSIiIiIiIiIiIiIiIiKNx8ApEREREREREREREREREWk8Bk6JiIiIiIiIiIiIiIiISOMxcEpEREREREREREREREREGo+BUyIiIiIiIiIiIiIiIiLSeAycEhEREREREREREREREZHGY+CUiIiIiIiIiIiIiIiIiDQeA6dEREREREREREREREREpPEYOCUiIiIiIiIiIiIiIiIijcfAKRERERERERERERERERFpPAZOiYiIiIiIiIiIiIiIiEjjMXBKRERERERERERERERERBqPgVMiIiIiIiIiIiIiIiIi0ngMnBIRERERERERERERERGRxmPglIiIiIiIiIiIiIiIiIg0HgOnRERERERERERERERERKTxGDglIiIiIiIiIiIiIiIiIo3HwCkRERERERERERERERERaTwGTomIiIiIiIiIiIiIiIhI4zFwSkREREREREREREREREQaj4FTIiIiIiIiIiIiIiIiItJ4DJwSERERERERERERERERkcZj4JSIiIiIiIiIiIiIiIiINB4Dp0RERERERERERERERESk8Rg4JSIiIiIiIiIiIiIiIiKNx8ApEREREREREREREREREWk8Bk6JiIiIiIiIiIiIiIiISOMxcEpEREREREREREREREREGo+BUyIiIiIiIiIiIiIiIiLSeAycEhEREREREREREREREZHGY+CUiIiIiIiIiIiIiIiIiDQeA6dEREREREREREREREREpPEYOCUiIiIiIiIiIiIiIiIijcfAKRERERERERERERERERFpPAZOiYiIiIiIiIiIiIiIiEjjMXBKRERERERERERERERERBqPgVMiIiIiIiIiIiIiIiIi0ngMnBIRERERERERERERERGRxmPglIiIiIiIiIiIiIiIiIg0HgOnRERERERERERERERERKTxGDglIiKi29ovWw9i9MKVGL1wJcKjE3t7OnQbCY9OlDx2ftl6sLenQyraf/Ky5Pe4/+Tl3p6OWvExSvTfl1NQLHmer177d29P57bV3NyCB1/+DKMXrsTn67f29nRIyquf/ozRC1fiuQ++7+2pEBERESlFt7cnQNQbRi9cKfPzOjraMDEyhLGRIfpZmsHNaSDchjpiXMBw2NlY3eJZ9o66+gYkpWfjRkoW4lMyEZ+SiZTMPDQ1NQMAli2+E08umd3Ls7ypsroGW/aHAADcnBwxadSI3p2QAuHRibgaIw7szLljFBxsrXt5Ruq3/+Rl5BYWA4BaHytNzc24HpeC8KgExCSmIzUrD2UVVdDS0oK5qTFchwzEWH8vzJoUBFMTI4Xnm//0B8grLFHq2jra2ji//btufgftXb+Rgv0nLiEiNhlFpeXQ09WBnY0Vxvp7Yf6McYIeGzW19dhz/AJOXbqOzNxCVNfUwsrCDMOcBmLmxEBMG+sHLS2tXpkb3f7CoxOx4v21go8zNTbC8b8+74EZEZEmaWhsxJWoRIRHJyIuKR3p2QWoqKqGjo4OLM1N4T7UEROCfDBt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ve4YPbJ3J0REEqHX4wEA9991h9KlqoiI6Pb306b9ko+XzJ3cexMhItJgpiZGePzemQCAXUfPtev3Sb0vLSsfJ85HAACeefCuPl3SnoiIiAhgj1OiPu1iRCxELSLkFBRj095Tkj6KyxbfCV1d5XsuEVHPKSwpR0pmLqzMTfHAvCm9PR0iIupBSek5KCwpQ1V1LY6fj8D58BgAwAgPZ4zx8+rl2RERaa5FsyZi34nLSM7IwS9bDuLNp+/r7SlRq3V/70FzSwsCfdwwfZx/b0+HiIiISCH2OCXqw0YvXNnpc2P8vPDN209BS0urF2ZEREREpLlWr/0bB0NC233O1NgIGz59GU6Odr00KyIiIiIiIiJSF2acEt0GDA30MdDOBrMnB2HRrIkMmhIRERH1Im1tLdj2s8RILxc8sWQWe5sSERERERER/Ucw45SIiIiIiIiIiIiIiIiINJ52b0+AiIiIiIiIiIiIiIiIiKi3MXBKRERERERERERERERERBqPgVMiIiIiIiIiIiIiIiIi0ngMnBIRERERERERERERERGRxmPglIiIiIiIiIiIiIiIiIg0HgOnRERERERERERERERERKTxGDglIiIiIiIiIiIiIiIiIo3HwCkRERERERERERERERERaTwGTomIiIiIiIiIiIiIiIhI4zFwSkREREREREREREREREQaj4FTIiIiIiIiIiIiIiIiItJ4DJwSERERERERERERERERkcZj4JSIiIiIiIiIiIiIiIiINB4Dp0RERERERERERERERESk8Rg4JSIiIiIiIiIiIiIiIiKNx8ApEREREREREREREREREWk8Bk6JiIiIiIiIiIiIiIiISOMxcEpEREREREREREREREREGo+BUyIiIiIiIiIiIiIiIiLSeAycEhEREREREREREREREZHGY+CUiIiIiIiIiIiIiIiIiDQeA6dEREREREREREREREREpPEYOCUiIiIiIiIiIiIiIiIijcfAKRERERERERERERERERFpPAZOiYiIiIiIiIiIiIiIiEjjMXBKRERERERERERERERERBqPgVMiIiIiIiIiIiIiIiIi0ngMnBIRERERERERERERERGRxmPglIiIiIiIiIiIiIiIiIg0HgOnRERERERERERERERERKTxGDglIiIiIiIiIiIiIiIiIo3HwCkRERERERERERERERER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l5eny36n5L2Pqu6a7fPBw2lU0rDyeP0u3fJN736Vx2f//uCccsx+lcdXXnd3Lv777ZXHyy7dIW8+fePc3+ACzKN6Z59H9QIAAAAAANSiadPKZxhbvH3bys/3PPxCZWiaJLt12TRbbrJWpk2blsFDR2TkqLGzPH/rVs3TsEH9KmMN6v/8uF6V4w6Ltp7t/mfHDXc8WuV4x202qhKaJsnKnTvmz2d2myE0TZI6depk5203nmF83PiyKseLL9amyvGM91n1eF7fJws3wSkAAAAAAEANGTtuQvr0G5zefQbk/U965ZpbHswfL7upypodtt4gbRZpUXn85nufVZlfdukO+d0Zl2eZdffOSpsckOXW75oVNtovZ1z47wwZNnKGa9apUycH7LldlbGL/35bfug3KBPKJubRZ17Pyz3er5xrUL9e9tp5i3lxu0mS734YkBd/9pjdow7aZY7P8/NHqDZsUD+tWzWvMvbzx+7efOfjef/jXpk4aXLe/6RXbrrjsSrzB+xV9fdCYfOoXphDHtULAAAAAMCvddMdj+XMi66d6XyXrTbINX89tcquy9W2OLjKu0GLiooq30f6c21bt8yDt1yczsstWWW8bOKkHH/WlXn06ddm2V/TJo1y/eVnZNvN152d25kt51x8Xa6//X87Tldbabm8+OA/5+gc5eXl2Wbv31d5z+seO26eG644Y4a1/7jhvvz16v9mypSpMz1fnTp1ctrv9s8fjp+z97gujDyqd/bZcQoAAAAAALAA2HGbDXPRWUfN8KjaUaOrPop3ZqFp8uP7TA867oJMnjylynhJwwa59tLTctzhe860duklF8tz9/1jnoam48aX5a6Hnq8y9mt2m172rzurhKYNG9TPqcfuW+3ak47qmn9dcuoMjyf+SeNGDXPbv84riNCUOSM4BQAAAAAAWAA8+XzPbLTj0Xn82e5Vxif9LARNkq67bpVPXv1vvnrj3pz9+4OrzPXuMzAPPflKlbFvevfLxjsfm2tueXCm1+/9w4Bsuuuxuf72R371PfzcPQ8/n7HjJlQet27VPLvvsNkcneOKa+/O5f++q/K4qKgo//jLyem07JIzrB03viz7Hf3HHH3apZk4aXK15xs/YWIO+t0F+d0Zl2fS5OrXUJgEpwAAAAAAADXkyAN3ybAvn87ATx7Px6/cnmv+emqW7NCucn7ipMk57szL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H887KwMHDKh2/dAhQzJyxIgkmWG36U9atmyZ1q3bJEl69fryF/scN25c9t59pzz/3DNZYcWV8szzrwhNAQAAAAAAmCk7TpkjV/ztkkyaNClNmjTJbrvvWe2a4cOGZeSIEWlWWpqxY8bkk08+yieffJRbb7oht9x25wyPIB40aGDl53btFp3ptdu2WzRDhgzOkMGDZtnjqFGjstduO+adt9/KaquvmUcefzotW7Wag7tMOrRtMdO5sWPHpnGTpvmq/+g5OicAAAAAAAsXfwdeOPieZq1dyya13cJCw45TZturr7yUa//1zyTJH846N4u0bl1lvt2ii+ac8/6Ut9//JENGjs8P/Yem/5BRue3Oe9Ohw+IZPXp0Dtq/a3p9+UWVugkTxld+blhSMtPrN2r049y4ceNnumbY0KHZafut887bb2W99TfI408/P8ehKQAAAAAAAIXHjlNmy7fffJ3DDzkg06ZNy9bbbJcTf3/qDGu22nrbbLX1tlXGSkpKstvue2adddbLJhuuneHDhuWvF/85t95+1zzvceDAgdlhuy3T68svstkWW+bu+x5O48aNf9W5+g0eOdO5n3ajLt++9FedGwAAAACAhYO/Ay8cfE+zNqZsWm23sNCw45Rf1L9fv+y2c5cMGzo0a661dm67894UFRXN0Tnad+iQbkcdmyR54blnUl5eXjnXqNH/ws2JZWUzPceECT/ONWlSfRh62603pdeXX6Rt23a55/5HfnVoCgAAAAAAQOERnDJLQ4cMyW47b58+P3yfFVZcKQ8+8mSaNPl1z8Jea+11kiRjxozJiOHDK8enf6/p9O87/bmf3m3adibvQd12uy5p0qRJBg8elLPPOO1X9QgAAAAAAEBhEpwyU6NGjcruu+yQr3p9maWW7phHHn9mvrwvtHWbNmnRsmWS5KteX1a7ZuTIkRkyZHCSpFOnztWuWXOttXPvg4+mpKQkt958Q84+Y8bHCQMAAAAAAEB1BKdUa/z48dl7953yyccfZrHF2uexp55Lu0Wr3+k5u957950kSZMmTWYIYDfeZLMkySsvvVht7auvvJSKiorUq1cv62+48UyvsfEmm+WOex5I/fr1c83V/8hFF5w/Vz0DAAAAAABQGASnNejSi/+cf/3zqtlef92/r86lF/95PnZUvUmTJmX/ffbI22+9mdZt2uSxp57LkksuNcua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zVu0yMCBA9J1z11meM/ohAnjKz/PKuBsVNIoSTJu3LiZrvn222+y/Vab5dtvvs5Ou+yWu+9/eI5DUwAAAAAAAAqPHac1qHWbNvnd8Sfld8eflK96fZl77roj9993T/r2+SFvvflG3n7rzZx5+snZrsuO2WffA7Jdlx1SXLzwfEV777PfDGPNmjXLwYcenjXWXCtbbrpBhg4Zkqv/eWUu+PMl8/z6X3zxWS7847kZNGhguu67f6678dbUrVv3V52r3+DqHyuc/G836vLtS3/VuQEAAAAWZv4msnDwPS0cfE8LPt/RwsH3NGtjyqbVdgsLDTtOa8nynTrn/AsuyidffJOnnnspBx1yeJqVlmbSpEl57JGHcuB+e2X5jh1y+ikn1Xar88Qqq66WvbrumyR59umnqsw1atS48nNZWdlMzzGhbEKSpEmT6reUX/33KzNo0MCsutoauf6m//zq0BQAAAAAAIDCIzhdAGy40Sa5+t/X5+ve/XP7nfdlx512SVFRUUYMH56bbri2ttubZ9Zca50kyQ/f964y3q5du8rPgwcNrLZ24sSJGf3/jzGe2XtQd9519xQXF+fjjz7IVVdcNg86BgAAAAAAoFAIThcggwcPytdf98q3336TioqK2m6nxizXqXPl515fflntmq96/W+803Trp9dlh51y/U3/SZ06dXLhH8/Ndf++et42CgAAAAAAwG/WwvMCzd+o0aNH5+EH789999yZN9/omYqKisrQdK2118m++x9Uyx3OO++/906SZIkll6oy3qxZs6y2+pr56MP388rLL2bHnXeZofaVl19MkrRp0zadOq8w02vs1XXflJWV5YTfHZUzTz8lJSWNcshhR8y7mwAAAAAAAOA3SXBaC6ZMmZJnn34q995zZ55/9ulMmjSpMixdfIkls8+++2e/Aw7KMssuV8udzr6KiooUFRXNdP6zTz/Jg/ffmyTZdvsuM8zv1XWffPTh+7nv3rty5tnnpdUii1TOTZw4MbfcdEOSZI+9uqZOnVlvlD7okMNSNmFCTj/1pPz+hGNTUlKSrvvu/2tuCwAAAAAAgALhUb016I2e3fP7E36X5Tt2yEH7750nHnskEydOTNOmTXPQIYfnyWdfzCdffJNz/3hhrYam5eXlGT5sWOXPmNGjK+emHx893XiP7q9lj112yEMP3p+hQ4ZUjo8dOzZ33P6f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"></figure>'
};
const supplementalSections={summary:'Overview',activity:'Activity & Synthesis',practice:'Apply & Extend',cooldown:'Cool-Down'};
const wheatStoryDocument="<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Wheat & Chessboard</title><style>\n*{box-sizing:border-box}body{margin:0;background:#f6f3e8;color:#173c4b;font:20px/1.45 Arial,sans-serif}main{max-width:1150px;margin:auto;padding:18px}h1{font-size:32px;margin:0 0 8px}h2{font-size:24px;margin:0 0 10px}.story,.challenge,.lab,details{background:white;border:1px solid #9db4ad;border-radius:10px;padding:16px;margin:12px 0}.story{border-left:6px solid #b78a14}.story p{margin:8px 0}.tag{font-size:14px;font-weight:bold;color:#66521c}.two{display:grid;grid-template-columns:minmax(280px,1fr) minmax(260px,1fr);gap:18px}.board{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));width:100%;aspect-ratio:1;border:3px solid #173c4b}.square{border:0;border-radius:0!important;padding:2px!important;min-height:0!important;background:#e5eee6;color:#163d43;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:clamp(11px,1.8vw,18px);cursor:pointer}.square.dark{background:#194f62;color:white}.square small{font-size:10px}.square.selected{outline:4px solid #f1bc26;outline-offset:-4px}.square.future{opacity:.38}.controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:12px 0}button,summary{cursor:pointer}button{min-height:44px;padding:8px 14px;border:1px solid #8baaaa;border-radius:7px;background:#edf5f2;color:#173c4b;font:700 18px Arial}button:focus-visible,summary:focus-visible{outline:3px solid #b78600;outline-offset:2px}input{width:100%;height:44px;accent-color:#194f62}.stat{background:#eef4f1;border-radius:8px;padding:10px;margin:8px 0;overflow-wrap:anywhere}.stat strong{display:block;font-size:25px}.bar-track{height:30px;background:#edf0f3;border-radius:4px;overflow:hidden;margin:6px 0 12px}.bar{height:100%;background:#b78a14}.bar.linear{background:#237b93}table{width:100%;border-collapse:collapse;font-size:17px}th,td{padding:8px;text-align:left;border-bottom:1px solid #b8c9c6;overflow-wrap:anywhere}th{background:#e5eee6}.answer[hidden]{display:none}.notice{font-size:16px}.chosen{background:#194f62;color:white}footer{font-size:14px;margin-top:18px}summary{font-weight:bold;min-height:44px}#feedback{min-height:32px;font-weight:bold}@media(max-width:700px){.two{grid-template-columns:1fr}main{padding:10px}.square{font-size:16px}}@media(prefers-reduced-motion:no-preference){.bar{transition:width .25s}}\n</style></head><body><main class=\"supplemental-visual\">\n<div class=\"tag\">A LEGEND ABOUT EXPONENTIAL GROWTH</div><h1>Would you accept this reward? \ud83c\udf3e</h1>\n<section class=\"story\"><h2>The king\u2019s promise</h2><p>In a traditional legend, a king offers a reward to a wise inventor named Sissa. Sissa asks for one grain of wheat on the first chessboard square, two on the next, four on the next\u2014and twice as many on every new square.</p><p>The king thinks the request sounds small. <strong>Do you agree?</strong> Turn to a partner: what might the king be overlooking?</p><p class=\"notice\">This is a legend, not a verified account of how chess was invented. Some versions use rice; the doubling mathematics is the same.</p></section>\n<section class=\"challenge\"><h2>Predict before you calculate</h2><p>By which square does the <strong>total wheat collected so far</strong> first exceed one billion grains?</p><div class=\"controls\" id=\"predictions\"><button data-guess=\"20\">Square 20</button><button data-guess=\"30\">Square 30</button><button data-guess=\"40\">Square 40</button><button id=\"check\">Check prediction</button></div><div id=\"feedback\" aria-live=\"polite\">Choose a prediction, then test it on the board.</div></section>\n<section class=\"lab\"><h2>Build the reward</h2><p>Tap any square, drag the slider, or play the doubling. Read each row from left to right.</p><div class=\"two\"><div><div class=\"board\" id=\"board\" aria-label=\"Interactive 64-square wheat chessboard\"></div><div class=\"controls\"><button id=\"reset\">\u21ba Reset</button><button id=\"previous\">\u2212 Square</button><button id=\"play\">\u25b6 Play</button><button id=\"next\">+ Square</button></div><label for=\"square-range\">Selected square <strong id=\"selected\">8</strong></label><input id=\"square-range\" type=\"range\" min=\"1\" max=\"64\" value=\"8\"></div><div><div class=\"stat\">Grains on this square<strong id=\"grain\"></strong><span id=\"power\"></span></div><div class=\"stat\">Total through this square<strong id=\"total\"></strong></div><h2>Same number of squares. Different rewards.</h2><p>Compare <strong>doubling</strong> with adding just <strong>one grain per square</strong>.</p><div id=\"double-label\"></div><div class=\"bar-track\"><div class=\"bar\" id=\"double-bar\"></div></div><div id=\"linear-label\"></div><div class=\"bar-track\"><div class=\"bar linear\" id=\"linear-bar\"></div></div><p class=\"notice\">Both bars use the same linear scale. A tiny blue bar may be too short to see; the exact values are printed above it.</p><div class=\"stat\" id=\"ratio\"></div><p><strong>Discuss:</strong> Why can a pattern look small at first and then grow so quickly?</p></div></div></section>\n<details><summary>Reveal the pattern and the full-board reward</summary><p>Grains on square <i>n</i>: <strong>2<sup>n\u22121</sup></strong>.<br>Total through square <i>n</i>: <strong>2<sup>n</sup> \u2212 1</strong>.</p><p>On square 64 alone: <strong>9,223,372,036,854,775,808</strong> grains.<br>Across all 64 squares: <strong>18,446,744,073,709,551,615</strong> grains.</p><div style=\"overflow-x:auto\"><table><thead><tr><th>Through square</th><th>One per square</th><th>Doubling total</th></tr></thead><tbody id=\"milestones\"></tbody></table></div><p><strong>Convince the king:</strong> Explain why the last square contains one more grain than all the previous squares combined.</p><p>Connection to a geometric series: a = 1, r = 2, and S<sub>n</sub> = (2<sup>n</sup> \u2212 1)/(2 \u2212 1).</p></details>\n<footer>Story retold for classroom discussion. Mathematical reference: <a href=\"https://mathworld.wolfram.com/WheatandChessboardProblem.html\" target=\"_blank\" rel=\"noopener\">Wolfram MathWorld</a>. Legend context: <a href=\"https://cs.gettysburg.edu/~tneller/cs107/hw2.html\" target=\"_blank\" rel=\"noopener\">Gettysburg College</a>.</footer>\n</main><script>\n(()=>{const $=id=>document.getElementById(id);let n=8,timer=null,guess=null;const format=x=>x.toLocaleString('en-US');const sum=k=>(1n<<BigInt(k))-1n;\nfor(let i=1;i<=64;i++){const b=document.createElement('button');b.className='square'+((Math.floor((i-1)/8)+(i-1)%8)%2?' dark':'');b.innerHTML='<small>'+i+'</small><span>'+(i<=10?format(1n<<BigInt(i-1)):'2<sup>'+(i-1)+'</sup>')+'</span>';b.setAttribute('aria-label','Square '+i);b.addEventListener('click',()=>{stop();n=i;render()});$('board').append(b)}\nfunction render(){const grains=1n<<BigInt(n-1),total=sum(n);$('selected').textContent=n;$('square-range').value=n;$('grain').textContent=format(grains);$('power').textContent='2 raised to '+(n-1);$('total').textContent=format(total);$('double-label').textContent='Doubling: '+format(total)+' grains';$('linear-label').textContent='One per square: '+n+' grains';$('double-bar').style.width='100%';$('linear-bar').style.width=(Number(BigInt(n)*1000000n/total)/10000)+'%';$('ratio').textContent='Doubling gives about '+(Number(total)/n).toLocaleString('en-US',{maximumFractionDigits:1})+' times as much wheat.';[...$('board').children].forEach((b,i)=>{b.classList.toggle('selected',i+1===n);b.classList.toggle('future',i+1>n);b.setAttribute('aria-pressed',String(i+1===n))});$('previous').disabled=n===1;$('next').disabled=n===64;}\nfunction stop(){clearInterval(timer);timer=null;$('play').textContent='\u25b6 Play'}$('square-range').addEventListener('input',e=>{stop();n=+e.target.value;render()});$('previous').onclick=()=>{stop();n=Math.max(1,n-1);render()};$('next').onclick=()=>{stop();n=Math.min(64,n+1);render()};$('reset').onclick=()=>{stop();n=1;render()};$('play').onclick=()=>{if(timer){stop();return}if(n===64)n=1;$('play').textContent='\u2161 Pause';render();timer=setInterval(()=>{n++;render();if(n===64)stop()},650)};\nfor(const b of document.querySelectorAll('[data-guess]'))b.onclick=()=>{guess=+b.dataset.guess;for(const x of document.querySelectorAll('[data-guess]')){x.classList.toggle('chosen',x===b);x.setAttribute('aria-pressed',String(x===b))}$('feedback').textContent='Prediction saved. Explain your reasoning, then check.'};$('check').onclick=()=>{if(!guess){$('feedback').textContent='Choose a prediction first.';return}$('feedback').textContent=(guess===30?'You found it! ':'Test square 30! ')+'Square 29 totals 536,870,911; square 30 totals 1,073,741,823 grains.';stop();n=30;render()};for(const k of [1,8,16,32,64]){const row=document.createElement('tr');for(const value of [k,k,format(sum(k))]){const td=document.createElement('td');td.textContent=value;row.append(td)}$('milestones').append(row)}window.addEventListener('pagehide',stop);render();})();\n<\/script><\/body></html>\n";
const alternativeCooldownDocument="<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Alternative Cool Down \u00b7 After the Last Dose</title><style>*{box-sizing:border-box}body{margin:0;background:#f7faf8;color:#173c4b;font:26px/1.5 Georgia,serif}main{max-width:1300px;margin:auto;padding:20px}header{display:flex;align-items:center;justify-content:space-between;gap:12px;background:#e3f2e8;border-left:6px solid #2b6045;border-radius:8px;padding:10px 16px}h1{font:700 27px/1.3 Arial,sans-serif;margin:0}h2{font:700 23px Arial,sans-serif;margin:18px 0 10px}.context{font:16px Arial,sans-serif;margin:0 0 10px}button{min-width:44px;min-height:44px;padding:6px 10px;border:1px solid #2b6045;border-radius:7px;background:#fff;color:#173c4b;cursor:pointer;font-size:24px}button:focus-visible{outline:3px solid #2b6045;outline-offset:3px}.layout{display:grid;grid-template-columns:minmax(0,1fr);gap:20px}.layout.show{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.question,.answer{min-width:0;overflow-wrap:anywhere}.answer{padding:14px 18px;border:1px solid #adc5b6;border-radius:8px;background:#eef6f1}.answer[hidden]{display:none}.math{white-space:nowrap;display:inline-block}.fraction{display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;font-size:.9em;line-height:1.2;margin:0 .12em}.fraction>span:first-child{border-bottom:1px solid currentColor;padding:0 .15em .1em}.fraction>span:last-child{padding-top:.1em}small{font:16px/1.4 Arial,sans-serif}.work{border-bottom:1px solid #b7c9c0;height:55px}p{margin:16px 0}@media(max-width:700px){.layout.show{grid-template-columns:1fr}body{font-size:23px}main{padding:10px}}</style><style>main.supplemental-visual{padding:5px 7px!important}main.supplemental-visual>.context{margin-bottom:5px!important}main.supplemental-visual>header{padding:6px 9px!important}</style></head><body><main class=\"supplemental-visual\">\n<p class=\"context\">Algebra 2 \u00b7 Unit 3 \u00b7 Lesson 10 \u00b7 Alternative Cool Down</p><header><h1>After the Last Dose</h1><button id=\"toggle\" type=\"button\" aria-label=\"Show secondary view\" aria-controls=\"answer\" aria-expanded=\"false\" title=\"Toggle view\"><svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" aria-hidden=\"true\"><path d=\"M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/></svg></button></header>\n<div class=\"layout\" id=\"layout\"><section class=\"question\"><p>The formula for the sum of the first <i>n</i> terms in a geometric sequence is given by <span class=\"math\"><i>s</i> = <i>a</i><span class=\"fraction\"><span>1 \u2212 <i>r</i><sup><i>n</i></sup></span><span>1 \u2212 <i>r</i></span></span></span>, where <i>a</i> is the initial value and <i>r</i> is the common ratio.</p><p>A drug is prescribed for a patient to take 200 mg every 12 hours for 10 days. After 12 hours about 4% of this dose is still in the body. How much of the drug is in the body right after the last dose?</p><div aria-label=\"Space for student reasoning\"><div class=\"work\"></div><div class=\"work\"></div><div class=\"work\"></div></div></section>\n<section id=\"answer\" class=\"answer\" hidden><h2>Teacher solution</h2><p>There are 2 doses per day for 10 days: <strong>20 doses</strong>.</p><p>Right after the last dose, add the new 200 mg dose to what remains of the previous 19 doses:</p><p>200 + 200(0.04) + 200(0.04)<sup>2</sup> + \u22ef + 200(0.04)<sup>19</sup>.</p><p><i>a</i> = 200, <i>r</i> = 0.04, <i>n</i> = 20.</p><p><span class=\"math\"><i>s</i> = 200<span class=\"fraction\"><span>1 \u2212 0.04<sup>20</sup></span><span>1 \u2212 0.04</span></span></span></p><p><strong>Approximately 208.33 mg.</strong></p><small>Model assumption: 20 scheduled doses over 10 days; 4% is the amount retained, so the ratio is 0.04. Each older dose has undergone one additional 12-hour decay interval. This is a simplified classroom model.</small></section></div>\n</main><script>document.getElementById('toggle').addEventListener('click',()=>{const answer=document.getElementById('answer'),button=document.getElementById('toggle');answer.hidden=!answer.hidden;document.getElementById('layout').classList.toggle('show',!answer.hidden);button.setAttribute('aria-expanded',String(!answer.hidden));button.setAttribute('aria-label',answer.hidden?'Show secondary view':'Hide secondary view');});<\/script><\/body></html>\n";
const geometricFormulaDocument = NEXUS_LESSON_CONTENT.geometricFormulaDocument;
const geometricDecayFormulaDocument = NEXUS_LESSON_CONTENT.geometricDecayFormulaDocument;
const summingPracticeDocument = NEXUS_LESSON_CONTENT.summingPracticeDocument;
const antibioticActivityDocument="<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>The Sum of Antibiotics</title><style>*{box-sizing:border-box}body{margin:0;background:#f7faf8;color:#173c4b;font:26px/1.5 Georgia,serif}main{max-width:1300px;margin:auto;padding:20px}header{display:flex;align-items:center;justify-content:space-between;gap:12px;background:#e3f2e8;border-left:6px solid #2b6045;border-radius:8px;padding:10px 16px}h1{font:700 27px/1.3 Arial,sans-serif;margin:0}h2{font:700 23px Arial,sans-serif;margin:18px 0 10px}.context{font:16px Arial,sans-serif;margin:0 0 10px}button{min-width:44px;min-height:44px;padding:6px 10px;border:1px solid #2b6045;border-radius:7px;background:#fff;color:#173c4b;cursor:pointer;font-size:24px}button:focus-visible{outline:3px solid #2b6045;outline-offset:3px}.layout{display:grid;grid-template-columns:minmax(0,1fr);gap:20px}.layout.show{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.question,.answer{min-width:0;overflow-wrap:anywhere}.answer{padding:14px 18px;border:1px solid #adc5b6;border-radius:8px;background:#eef6f1}.answer[hidden]{display:none}.math{white-space:nowrap;display:inline-block}.fraction{display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;font-size:.9em;line-height:1.2;margin:0 .12em}.fraction>span:first-child{border-bottom:1px solid currentColor;padding:0 .15em .1em}.fraction>span:last-child{padding-top:.1em}small{font:16px/1.4 Arial,sans-serif}.work{border-bottom:1px solid #b7c9c0;height:55px}p{margin:16px 0}@media(max-width:700px){.layout.show{grid-template-columns:1fr}body{font-size:23px}main{padding:10px}}</style><style>main.supplemental-visual{padding:5px 7px!important}main.supplemental-visual>.context,main.supplemental-visual>.intro{margin-bottom:5px!important}main.supplemental-visual>header{padding:6px 9px!important}</style></head><body><main class=\"supplemental-visual\">\n<p class=\"context\">Algebra 2 \u00b7 Unit 3 \u00b7 Lesson 10 \u00b7 Activity &amp; Synthesis</p><header><h1>The Sum of Antibiotics</h1><button id=\"toggle\" type=\"button\" aria-label=\"Show secondary view\" aria-controls=\"answer\" aria-expanded=\"false\" title=\"Toggle view\"><svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" aria-hidden=\"true\"><path d=\"M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/></svg></button></header>\n<div class=\"layout\" id=\"layout\"><section class=\"question\"><p>Han is prescribed a course of antibiotics for an infection. He is told to take a 150 mg dose of the antibiotic regularly every 12 hours for 15 days. Han is curious about the antibiotic and learns that at the end of the 12 hours, only 5% of the dose is still in his body.</p><ol><li>How much of the antibiotic is in the body right after the first, second, and third doses?</li><li>When will the total amount of the antibiotic in Han be highest over the course of the 15 day treatment? Explain your reasoning.</li></ol><div aria-label=\"Space for student reasoning\"><div class=\"work\"></div><div class=\"work\"></div><div class=\"work\"></div></div></section>\n<section id=\"answer\" class=\"answer\" hidden><h2>Solution</h2><p><strong>1.</strong> The retained fraction is r = 0.05.</p><p>First dose: <strong>150 mg</strong>.</p><p>Second dose: 150 + 0.05(150) = <strong>157.5 mg</strong>.</p><p>Third dose: 150 + 0.05(157.5) = <strong>157.875 mg</strong>.</p><p><strong>2. Immediately after the final (30th) dose on day 15.</strong></p><p>There are 2 doses per day for 15 days. Right after dose n, the amount is the sum of n positive terms:</p><p>150 + 150(0.05) + \u22ef + 150(0.05)<sup>n\u22121</sup>.</p><p>Each additional dose adds another positive term to this post-dose sum, so these totals increase. Between doses, the amount decreases.</p><p>Maximum: <span class=\"math\">S<sub>30</sub> = 150<span class=\"fraction\"><span>1 \u2212 0.05<sup>30</sup></span><span>1 \u2212 0.05</span></span></span> \u2248 <strong>157.895 mg</strong>.</p><small>This classroom model assumes 30 scheduled doses over 15 days, with each dose instantaneously added and 5% retained after each 12-hour interval.</small></section></div>\n</main><script>document.getElementById('toggle').addEventListener('click',()=>{const answer=document.getElementById('answer'),button=document.getElementById('toggle');answer.hidden=!answer.hidden;document.getElementById('layout').classList.toggle('show',!answer.hidden);button.setAttribute('aria-expanded',String(!answer.hidden));button.setAttribute('aria-label',answer.hidden?'Show secondary view':'Hide secondary view');});<\/script><\/body></html>\n";
const housesActivityDocument = NEXUS_LESSON_CONTENT.housesActivityDocument;
const overviewAlternativeDocument="<!doctype html><html><meta charset=\"utf-8\"><style>body{font:clamp(18px,2.4vw,32px)/1.45 Arial;color:#173451;padding:1em}li{margin:1em 0}.frac{display:inline-flex;flex-direction:column;text-align:center;vertical-align:middle;line-height:1.1}.frac span:first-child{border-bottom:1px solid}</style><main><h1>Lesson Overview</h1><p>Recall that for any geometric sequence starting at <i>a</i> with a common ratio <i>r</i>, the sum <i>s</i> of the first <i>n</i> terms is given by <i>s = a</i> <span class=\"frac\"><span>1 \u2212 r<sup>n</sup></span><span>1 \u2212 r</span></span>. Find the approximate sum of the first 50 terms of each sequence:</p><ol><li>\u00bd, \u00bc, \u215b, 1/16, \u2026</li><li>1, \u00bd, \u00bc, \u215b, 1/16, \u2026</li></ol></main></html>";
const housesAlternativeAnswers="<ol><li>About 83.8 thousand in 2013 and about 98.9 thousand in 2014.</li><li>The total number of homes in thousands sold between 2012 and 2022.</li><li>About 670.4 thousand homes. The yearly sales form a geometric sequence. Use the geometric series sum with a = 71, r = 1.18 and n = 6: 71(1\u22121.18<sup>6</sup>)/(1\u22121.18) \u2248 670.4.</li><li>Sample response: That level of growth seems difficult to sustain for a long period of time.</li></ol>";
const supplementalButtons={principalSquareRoot:'principal-square-root-tab',inequalitiesAlternative:'inequalities-alternative-tab',overviewAlt:"overview-alternative-tab",houses:"houses-activity-tab",original:'overview-original',solution:'overview-rice',visual:'overview-visual',story:'overview-wheat-story',alternative:'alternative-cooldown-tab',formula:'geometric-formula-tab',decayFormula:'geometric-decay-formula-tab',summingPractice:'summing-practice-tab',antibiotics:'antibiotics-activity-tab'};
function inequalitiesActivityTemplate(){
 const template=document.createElement('template');
 template.innerHTML=CONTENT_ONLY['Algebra 1|4|3']?.activity||'';
 return template;
}
function intervalNotationActivity(){
 const x=value=>26+(value+10)*23;
 const ticks=Array.from({length:21},(_,i)=>{
  const value=i-10;
  return '<path d="M'+x(value)+' 15v10"/><text x="'+x(value)+'" y="42">'+String(value).replace('-','−')+'</text>';
 }).join('');
 function numberLine(start,end,endClosed,description){
  const left=start===null?14:x(start),right=x(end);
  const from=start===null?'<path fill="currentColor" d="M9 20l10-5v10z"/>':
   '<circle cx="'+left+'" cy="20" r="4" fill="white" stroke-width="2"/>';
  const endFill=endClosed?'currentColor':'white';
  return '<svg viewBox="0 0 512 48" role="img" aria-label="'+description+'">'+
   '<g fill="none" stroke="currentColor"><path d="M20 20h472"/>'+ticks+
   '<path stroke-width="3" d="M'+left+' 20H'+right+'"/>'+from+
   '<circle cx="'+right+'" cy="20" r="4" fill="'+endFill+'" stroke-width="2"/></g></svg>';
 }
 const matching='<h3>Interval Notation</h3>'+
  '<p>Match each graph, inequality, or description with an interval that describes the same values. For any graph, inequality, or description without a matching interval, write one.</p>'+
  '<div class="interval-matching"><ol type="A">'+
  '<li>All numbers greater than or equal to −5</li><li>All numbers greater than −5 and less than 8</li>'+
  '<li>All numbers between −5 and 8, including −5 but not 8</li><li><var>x</var> &gt; −5</li><li><var>x</var> ≤ 8</li>'+
  '<li>'+numberLine(-5,8,true,'Open point at −5 and closed point at 8, connected by a segment')+'</li>'+
  '<li>'+numberLine(null,-5,true,'Closed point at −5 with a ray extending to the left')+'</li>'+
  '<li>'+numberLine(null,8,false,'Open point at 8 with a ray extending to the left')+'</li></ol>'+
  '<ol aria-label="Interval choices"><li>[−5, 8]</li><li>[−5, 8)</li><li>(−5, 8)</li><li>(−5, 8]</li><li>[−5, ∞)</li><li>(−∞, 8)</li></ol></div>';
 const css='<style>.interval-matching{display:grid;grid-template-columns:minmax(0,1fr) max-content;gap:1rem}'+
  '.interval-matching li{margin-block:.4em}.interval-matching svg{display:block;width:100%;height:auto;max-width:650px}'+
  '.interval-matching svg text{stroke:none;fill:currentColor;text-anchor:middle;font:14px Arial,sans-serif}'+
  '@media(max-width:540px){.interval-matching{grid-template-columns:1fr}.interval-matching>ol:last-child{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:1.5rem}}</style>';
 return '<section class="im-c-card im-c-card--lesson" id="interval-notation-activity">'+css+matching+'</section>';
}
function inequalitiesAlternativeDocument(){
 const dinner=inequalitiesActivityTemplate().content.querySelector('#activity-1');
 return supplementalDocument('Alternative Warm-Up',(dinner?.outerHTML||'')+
  '<footer>Adapted from Imagine Learning’s Algebra 1, Unit 4, Lesson 3 Student Task Statements, page 165.</footer>',false);
}
function supplementalMaterial(lessonKey,section){
 const cacheKey=lessonKey+'|'+section;
 const archived=CONTENT_ONLY[lessonKey]?.[section];
 const curatedVisual=supplementalVisuals[cacheKey];
 if(supplementalCache.has(cacheKey))return supplementalCache.get(cacheKey);
 if(!archived)return {answers:[],visuals:curatedVisual?[curatedVisual]:[]};
 const doc=new DOMParser().parseFromString(archived,'text/html');
 const answers=Array.from(doc.querySelectorAll('.teacher-answer-content'),item=>item.innerHTML)
  .filter(html=>html.trim());
 const visuals=curatedVisual?[curatedVisual]:Array.from(doc.querySelectorAll('figure,img,svg,canvas'))
  .filter(item=>!item.closest('mjx-container,.math,.im-c-page-heading')&&
   (item.tagName.toLowerCase()!=='figure'||item.querySelector('img,svg,canvas'))&&
   (item.tagName.toLowerCase()==='figure'||!item.closest('figure'))&&
   (item.tagName.toLowerCase()!=='img'||item.getAttribute('src'))&&
   !['canvas'].includes(item.tagName.toLowerCase())&&
   (item.tagName.toLowerCase()!=='svg'||!!item.getAttribute('viewBox')))
  .map(item=>item.outerHTML);
 const result={answers,visuals:[...new Set(visuals)]};
 supplementalCache.set(cacheKey,result);
 return result;
}
function supplementalDocument(title,body,credit){
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+
  CONTENT_CSS+CONTENT_FIX_CSS+popoutLessonCSS()+
  'body{background:#f5f9ff}.lesson img,.lesson figure,.lesson figure svg{max-width:100%;height:auto}.lesson mjx-container svg{max-width:none}.lesson figure{margin:16px 0}.supplemental-visual{margin:0 auto!important;padding:12px!important;max-width:1200px!important}.supplemental-visual>h1{margin:0 0 12px!important}.supplemental-visual figure{display:flex;justify-content:center;align-items:center;width:100%;margin:8px auto!important}.supplemental-visual figure img{display:block;width:min(100%,850px)!important;max-width:100%!important;height:auto!important;object-fit:contain}.supplemental-visual figure svg{display:block;width:min(100%,850px);height:auto;margin:auto}.answer-card{background:white;border:1px solid #adc5dd;border-radius:9px;padding:12px 16px;margin:12px 0;overflow:auto}</style></head><body><main class="lesson '+(title==='Visual'?'supplemental-visual':'supplemental-answer')+'">'+
  CONTENT_GLYPHS+TEACHER_GLYPHS+'<h1>'+title+'</h1>'+body+
  (credit?'<footer class="credit">Lesson materials © Illustrative Mathematics®. <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener noreferrer">CC BY-NC 4.0</a>.</footer>':'')+
  '</main><\/body></html>';
}
for(const [view,id] of Object.entries(supplementalButtons)){
 $(id).addEventListener('click',()=>{supplementalView=view;openSection(activeSection);});
}
$('principal-square-root-overview').addEventListener('click',()=>{supplementalView='original';openSection('summary');$('principal-square-root-tab').focus({preventScroll:true});});
window.nexusOpenTeachingSection=section=>{
 if(classMode.mode!=='regular'||!['summary','activity','practice','cooldown'].includes(section))return false;
 if(activeSection!==section||supplementalView!=='original'){
  supplementalView='original';
  openSection(section);
 }
 return true;
};
window.openClassroomLearningCheck=()=>{openSection('cooldown');window.reopenNexusLearningCheck?.();};
window.classroomRegentsContext=()=>({course:$('course-select').value,key:source==='ilc'?(ILC_PUBLIC_MAP[key()]||key()):key(),title:selectedLesson?.title||''});
window.nexusScrollLessonContent=()=>{
 if(!selectedLesson||source==='ilc'||classMode.mode!=='regular')return null;
 const saved=settings();
 return {key:key(),state:contentState,objective:lessonObjective(),teacherUrl:saved.preparation,
  sections:Object.fromEntries(['summary','activity','practice','cooldown'].map(section=>{
   const url=saved[section];
   return [section,{url,markup:url===AUTO_SETTINGS[key()]?.[section]?bundledLessonMarkup(section):null}];
  })),
  css:CONTENT_CSS+CONTENT_FIX_CSS+popoutLessonCSS(),glyphs:CONTENT_GLYPHS+TEACHER_GLYPHS};
};
window.nexusStyleScrollLesson=syncMaterialWebsiteTheme;
window.nexusIllustratedContext=()=>({
 source,key:key(),lessonKey:illustratedLessonKey(),section:activeSection,view:supplementalView
});
function installUnit3AlternativeCards(){
 const frame=$('material-frame');let doc;try{doc=frame.contentDocument;}catch(e){return;}
 if(!doc?.body||activeSection!=='activity'||$('course-select').value!=='Algebra 2'||Number($('unit-select').value)!==3||Number(selectedLesson?.number)!==11||classMode.mode==='assessment')return;
 const normalize=t=>t.replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
 const cards=doc.querySelectorAll('.section-question-card,.problem-question-card,.im-c-card--lesson,.im-c-card--problem');
 for(const card of cards){
 if(card.querySelector('.section-question-card,.problem-question-card'))continue;
 const h=[...card.querySelectorAll('.compact-material-title,.im-c-card__heading,.im-c-problem__heading,h1,h2,h3,h4,strong')].find(n=>normalize(n.textContent).startsWith("That's a Lot of Houses"));
 if(!h||card.querySelector('[data-houses-alternative]'))continue;
 const heading=h.closest('.compact-material-title,.im-c-card__heading,.im-c-problem__heading')||h;
 const bar=doc.createElement('span');bar.dataset.housesAlternative='true';bar.style.cssText='display:inline-flex;gap:6px;align-items:center;flex:none;margin-inline:8px';
 const alt=doc.createElement('button'),answer=doc.createElement('button');for(const [b,t] of [[alt,'Alternative'],[answer,'Answers ▸']]){b.type='button';b.textContent=t;b.style.cssText='font:600 0.8em Arial;padding:8px;border:1px solid #087c85;border-radius:6px;background:#fff;color:#173c60;cursor:pointer';bar.append(b);}
 const menu=heading.querySelector('.heading-controls-menu');if(menu)menu.before(bar);else heading.append(bar);
 const task=doc.createElement('div');task.hidden=true;task.style.cssText='padding:12px;overflow-wrap:anywhere';const parsed=new DOMParser().parseFromString(housesActivityDocument,'text/html');const main=parsed.querySelector('main');main?.querySelector('h1')?.remove();task.innerHTML=main?.innerHTML||'';task.querySelectorAll('details').forEach(e=>e.remove());task.querySelectorAll('img').forEach(e=>e.style.maxWidth='100%');card.append(task);
 let active=false, saved=[];const close=()=>{$('nexus-alternative-answer')?.remove();};
 function toggle(){close();active=!active;if(active){saved=[...card.children].filter(e=>e!==task&&e!==heading&&!e.contains(heading)).map(e=>[e,e.style.display,e.style.getPropertyPriority('display')]);saved.forEach(([e])=>e.style.setProperty('display','none','important'));}else{saved.forEach(([e,v,p])=>v?e.style.setProperty('display',v,p):e.style.removeProperty('display'));}task.hidden=!active;task.style.display=active?'block':'none';alt.textContent=active?'Original':'Alternative';alt.setAttribute('aria-pressed',String(active));answer.hidden=!active;answer.style.display=active?'':'none';}
 alt.onclick=e=>{e.stopPropagation();toggle();};answer.onclick=e=>{e.stopPropagation();const previous=supplementalView;supplementalView='houses';try{showOrganizedPassageWork({});}finally{supplementalView=previous;}};answer.hidden=true;answer.style.display='none';task.style.display='none';break;
 }
}
$('material-frame').addEventListener('load',()=>{setTimeout(installUnit3AlternativeCards,150);setTimeout(installUnit3AlternativeCards,700);});setInterval(installUnit3AlternativeCards,500);
function openSection(section,openExternal=false){
 if(openExternal&&window.nexusScrollLessonPhase?.(section))return;
 document.getElementById('nexus-alternative-answer')?.remove();
 if(classMode.mode==='assessment'){window.dispatchEvent(new CustomEvent('nexus-assessment-section',{detail:section}));return;}
 $('overview-heading-controls')?.remove();$('merged-section-answer')?.remove();
 if(lessonSelectionReady)queueMicrotask(saveLastLessonSelection);
 $('ilc-pane-actions').hidden=true;$('ilc-version-controls').hidden=true;$('ilc-version-note').hidden=true;document.body.classList.remove('ilc-pane-mode');
 workbookPreview=false;setWorkbookPageNote('');syncPdfWebSwitch();$('switch-workbook-pdf').hidden=true;hideWorkbookNavigation();
 activeSection=section;$('material-frame').dataset.lessonSection=section;
 syncFloatingWorkbookPage();
 const openPhase=['summary','activity','practice','cooldown'].indexOf(section);
 for(const [index,segment] of Array.from($('objective-phase-progress').querySelectorAll('.objective-phase-segment[data-phase-index]')).entries()){
  if(index===openPhase)segment.setAttribute('aria-current','step');
  else segment.removeAttribute('aria-current');
 }
 window.dispatchEvent(new Event('nexus-illustrated-context'));showSectionWorkbookPage();const saved=settings();let label=fields.find(f=>f[0]===section)[1];if(section==='summary'&&saved.summaryTaskFallback)label='Lesson Overview · ILC student lesson (Lesson Summary inside)';else if(section==='summary'&&saved.summaryFallback&&saved.summary===saved.lesson)label='Full student lesson · no separate summary';
 $('material-title').textContent=$('course-select').value+' · Unit '+$('unit-select').value+'·Lesson '+selectedLesson.number+' · '+label;
 const sectionLabel=supplementalSections[section];
 const context=source+'|'+key()+'|'+section;
 if(supplementalContext!==context){supplementalContext=context;supplementalView='original';}
 const lessonKey=source==='ilc'?ILC_PUBLIC_MAP[key()]:key();
 const hasRiceSolution=section==='summary'&&lessonKey==='Algebra 2|3|10';
 const hasPrincipalSquareRoot=section==='summary'&&lessonKey==='Algebra 2|4|6';
 $('principal-square-root-tab').hidden=!hasPrincipalSquareRoot;
 if(supplementalView==='principalSquareRoot'&&!hasPrincipalSquareRoot)supplementalView='original';
 $('principal-square-root-overview').hidden=supplementalView!=='principalSquareRoot';
 const material=sectionLabel?supplementalMaterial(lessonKey,section):null;
 $('overview-views').hidden=!sectionLabel;
 setSectionTabIcon(sectionLabel||'Overview');
 $('overview-visual').hidden=!material?.visuals.length;
 $('overview-wheat-story').hidden=!hasRiceSolution;
 $('geometric-formula-tab').hidden=!hasRiceSolution;
 $('geometric-decay-formula-tab').hidden=!hasRiceSolution;
 if(supplementalView==='decayFormula'&&!hasRiceSolution)supplementalView='original';
 if(supplementalView==='formula'&&!hasRiceSolution)supplementalView='original';
 const hasAlternativeCooldown=section==='cooldown'&&lessonKey==='Algebra 2|3|10';
 $('alternative-cooldown-tab').hidden=!hasAlternativeCooldown;
 const hasSummingPractice=section==='practice'&&lessonKey==='Algebra 2|3|10';
 $('summing-practice-tab').hidden=!hasSummingPractice;
 const hasHouses=section==='activity'&&lessonKey==='Algebra 2|3|11';
 $('houses-activity-tab').hidden=true; const hasOverviewAlt=section==='activity'&&lessonKey==='Algebra 2|3|11'; $('overview-alternative-tab').hidden=true; if(supplementalView==='overviewAlt'&&!hasOverviewAlt)supplementalView='original';
 if(supplementalView==='houses'&&!hasHouses)supplementalView='original';
 const hasAntibiotics=section==='activity'&&lessonKey==='Algebra 2|3|10';
 $('antibiotics-activity-tab').hidden=!hasAntibiotics;
 const hasInequalitiesAlternative=section==='activity'&&lessonKey==='Algebra 1|4|3';
 $('inequalities-alternative-tab').hidden=!hasInequalitiesAlternative;
 if(supplementalView==='inequalitiesAlternative'&&!hasInequalitiesAlternative)supplementalView='original';
 if(supplementalView==='antibiotics'&&!hasAntibiotics)supplementalView='original';
 if(supplementalView==='summingPractice'&&!hasSummingPractice)supplementalView='original';
 if(supplementalView==='alternative'&&!hasAlternativeCooldown)supplementalView='original';
 if(supplementalView==='story'&&!hasRiceSolution)supplementalView='original';
 if(!sectionLabel||(supplementalView==='visual'&&!material?.visuals.length))supplementalView='original';
 for(const [view,id] of Object.entries(supplementalButtons)){
  $(id).setAttribute('aria-pressed',String(view===supplementalView));
 }
 ensureWorkedSolutionControl();

 if(supplementalView!=='original'){
  const visual=supplementalView==='visual';
  const title=supplementalView==='principalSquareRoot'?'Principal Square Root':supplementalView==='inequalitiesAlternative'?'Alternative Warm-Up':supplementalView==='overviewAlt'?'Some Interesting Sums':supplementalView==='houses'?'That’s a Lot of Houses · Alternative':supplementalView==='antibiotics'?'The Sum of Antibiotics':supplementalView==='summingPractice'?'Summing Up · Practice':supplementalView==='decayFormula'?'Geometric Series · Ratio Less Than 1':supplementalView==='formula'?'Geometric Series Formula':supplementalView==='alternative'?'Alternative Cool Down':supplementalView==='story'?'Wheat & Chessboard':visual?'Visual':'Solution';
  const answerBody=material.answers.length?material.answers.map(html=>'<section class="answer-card">'+html+'</section>').join(''):
   '<p>A worked solution is unavailable for this section.</p>';
  document.body.classList.remove('material-inline-controls','material-expand-in-heading');
  const frame=$('material-frame');
  frame.removeAttribute('scrolling');
  navigateMaterial(frame,'srcdoc',supplementalView==='principalSquareRoot'?principalSquareRootDocument:supplementalView==='inequalitiesAlternative'?inequalitiesAlternativeDocument():supplementalView==='overviewAlt'?overviewAlternativeDocument:supplementalView==='houses'?housesActivityDocument:supplementalView==='antibiotics'?antibioticActivityDocument:supplementalView==='summingPractice'?summingPracticeDocument:supplementalView==='decayFormula'?geometricDecayFormulaDocument:supplementalView==='formula'?geometricFormulaDocument:supplementalView==='alternative'?alternativeCooldownDocument:supplementalView==='story'?wheatStoryDocument:visual?supplementalDocument(title,material.visuals.join(''),!supplementalVisuals[lessonKey+'|'+section]):
   hasRiceSolution?riceSolutionDocument:supplementalDocument(title,answerBody,material.answers.length>0));
  frame.title=title;
  frame.style.height='100%';
  frame.hidden=false;
  $('empty-view').hidden=true;
  $('open-material').hidden=true;
  $('expand-material').hidden=materialsExpanded;
  $('presentation-materials').disabled=false;
  return;
 }
 const versionState=source==='ilc'?ilcVersionState(section):null;
 const url=versionState?versionState.item?.url:saved[section],has=validURL(url);
 // Nexus fallback only when the regular lesson has no linked official Cool Down.
 if(section==='cooldown'&&classMode.mode==='regular'&&!has){
  if(materialsExpanded)closeMaterialOverlay();
  const frame=$('material-frame');frame.hidden=true;frame.removeAttribute('src');frame.removeAttribute('srcdoc');
  $('open-material').hidden=true;$('expand-material').hidden=true;$('presentation-materials').disabled=true;
  const host=$('empty-view');host.hidden=false;host.replaceChildren();
  const card=document.createElement('section');card.style.cssText='max-width:850px;margin:12px auto;padding:22px;border:1px solid #93badc;border-radius:12px;background:#fff;color:#173c5b;font:clamp(18px,2vw,30px)/1.45 Arial,sans-serif';
  const add=(tag,text,parent=card)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;};
  add('h2','Learning Check — Exit Ticket').style.margin='0 0 8px';
  add('p','Nexus-generated • No linked official Cool Down').style.cssText='font-size:14px;color:#52635e;margin:0 0 16px';
  add('strong','Today’s objective');add('p',lessonObjective());
  const list=add('ol','');
  add('li','Choose a problem from today’s lesson that demonstrates the objective. Write a similar problem using your own numbers, diagram, or example.',list);
  add('li','Solve your problem independently. Show your reasoning and explain how your answer demonstrates today’s objective.',list);
  const reflection=add('details','');add('summary','Closure — Reflection and self-check',reflection);
  add('p','Check that your example matches the objective, your steps are mathematically valid, and your conclusion answers your question. Explain one mistake to avoid.',reflection);
  const link=add('a','Open original teacher resources ↗');link.href=saved.preparation||selectedLesson.url;link.target='_blank';link.rel='noopener noreferrer';link.style.cssText='display:block;font-size:14px;margin-top:18px';
  const button=add('button','Add a custom Cool Down link');button.type='button';button.className='phase-link';button.onclick=()=>{const input=prompt('Paste the official or custom Cool Down URL:');if(!input)return;try{const u=new URL(input);if(!['https:','http:'].includes(u.protocol))throw Error();const field=$('url-cooldown');field.value=u.href;field.dispatchEvent(new Event('input',{bubbles:true}));const setup=$('setup');setup.open=true;setup.style.setProperty('display','block','important');setup.scrollIntoView({behavior:'smooth'});}catch(e){alert('Please enter a valid HTTP or HTTPS URL.');}};
  host.append(card);return;
 }

 if(source==='ilc'){
  if(has){showILCMaterialOptions(url,label,versionState);return;}
  renderILCVersions(section,versionState);document.body.classList.add('ilc-pane-mode');
  if(materialsExpanded)closeMaterialOverlay();
  const frame=$('material-frame');frame.hidden=true;frame.removeAttribute('src');frame.removeAttribute('srcdoc');
  $('open-material').hidden=true;$('expand-material').hidden=true;$('presentation-materials').disabled=true;
  $('empty-view').hidden=false;$('empty-view').replaceChildren();
  const message=document.createElement('p');message.textContent='No verified '+label+' version is listed for this lesson. Use All lesson materials above to view the original ILC list.';$('empty-view').appendChild(message);return;
 }
 $('material-frame').hidden=!has;$('open-material').hidden=!has;$('empty-view').hidden=has;
 $('presentation-materials').disabled=!has;$('expand-material').hidden=!has||materialsExpanded;if(!has&&materialsExpanded)closeMaterialOverlay();
 if(has){
  const frame=$('material-frame');frame.style.height='100%';
  const clean=contentDocument(section,url);
  if(source==='public'&&(['lesson','summary','activity','practice'].includes(section)||(section==='cooldown'&&COOLDOWN_KEYS.has(key())))&&url===AUTO_SETTINGS[key()]?.[section]&&!clean){
   frame.removeAttribute('src');frame.removeAttribute('srcdoc');frame.hidden=true;$('empty-view').hidden=false;$('expand-material').hidden=true;$('presentation-materials').disabled=true;
   $('empty-view').textContent=contentState==='loading'?'Loading lesson…':'The lesson could not load. Try a current browser or use Open material in new tab.';
   $('open-material').href=url;return;
  }
  if(clean&&url===AUTO_SETTINGS[key()]?.[section]){
    navigateMaterial(frame,'srcdoc',clean);

  }else{frame.removeAttribute('scrolling');navigateMaterial(frame,'src',viewerURL(url));}
  frame.title=label;$('open-material').href=url;
 }
 else{
  $('material-frame').removeAttribute('srcdoc');$('material-frame').removeAttribute('src');$('empty-view').textContent='';
  const p=document.createElement('p');
  p.textContent=source==='ilc'?'No separate digital '+label+' is listed for this ILC lesson. Open the full lesson below or add a custom link.':section==='cooldown'?'No separate cool-down is provided on the teacher page for this lesson.':'No public '+label+' link was found for this lesson. You can open the full student lesson or add your own resource below.';
  const b=document.createElement('button');b.type='button';b.textContent='Add a custom '+label+' link';b.className='phase-link';b.addEventListener('click',()=>{$('setup').open=true;$('setup').scrollIntoView({behavior:'smooth'});});
  const p2=document.createElement('p'),a=document.createElement('a');
  a.textContent=source==='ilc'?'Open full ILC lesson ↗':section==='cooldown'?'Open this lesson’s teacher resources ↗':'Open full AccessIM student lesson ↗';a.href=section==='cooldown'?saved.preparation:selectedLesson.url;a.target='_blank';a.rel='noopener noreferrer';p2.appendChild(a);$('empty-view').append(p,p2,b);
 }
}
fields.forEach(([id,label])=>{const wrap=document.createElement('div');const l=document.createElement('label');l.htmlFor='url-'+id;l.textContent=label+' URL';const input=document.createElement('input');input.id='url-'+id;input.type='url';input.placeholder='Paste exact section link';wrap.append(l,input);$('setup-fields').appendChild(wrap);});
$('source-select').addEventListener('change',()=>{source=$('source-select').value;CATALOG=source==='ilc'?ILC_CATALOG:PUBLIC_CATALOG;AUTO_SETTINGS=source==='ilc'?ILC_AUTO_SETTINGS:PUBLIC_AUTO_SETTINGS;STORE_KEY=source==='ilc'?'k478-ilc-lesson-settings-v1':'k478-all-course-lesson-settings-v1';try{personalSettings=removePDFCooldowns(JSON.parse(localStorage.getItem(STORE_KEY)||'{}'));localStorage.setItem(STORE_KEY,JSON.stringify(personalSettings));}catch(e){personalSettings={};}resetImport();courses();});
$('course-select').addEventListener('change',units);$('unit-select').addEventListener('change',lessons);$('lesson-select').addEventListener('change',selectLesson);
$('save-lesson').addEventListener('click',()=>{const value={objective:$('objective-input').value.trim()};for(const [id]of fields){const url=$('url-'+id).value.trim();if(url&&!validURL(url)){$('setup-message').textContent='Use a complete http or https URL for '+id+'.';return;}value[id]=url;}personalSettings[key()]=value;let stored=true;try{localStorage.setItem(STORE_KEY,JSON.stringify(personalSettings));}catch(e){stored=false;}selectLesson();$('setup-message').textContent=stored?'Saved for this browser. Use Show settings to share in the embed code.':'Applied for this session. Use Show settings to keep or share your changes.';});
$('show-config').addEventListener('click',()=>{const merged={...currentOverrides(),...personalSettings};$('config-output').value='const '+(source==='ilc'?'ILC_LESSON_OVERRIDES':'LESSON_OVERRIDES')+' = '+JSON.stringify(merged,null,2)+';';$('config-panel').hidden=false;});

let checkedImport=null;
function validateImport(text){
 let raw=text.trim();
 if(/^const (?:ILC_)?LESSON_OVERRIDES/.test(raw))raw=raw.replace(/^const\s+(?:ILC_)?LESSON_OVERRIDES\s*=\s*/,'').replace(/;\s*$/,'');
 const parsed=JSON.parse(raw);
 if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error('Settings must be a JSON object.');
 if(parsed.source&&parsed.source!==source)throw Error('Switch the Materials source to '+parsed.source+' before importing these settings.');
 const entries=Object.hasOwn(parsed,'lessons')?parsed.lessons:parsed;
 if(!entries||typeof entries!=='object'||Array.isArray(entries))throw Error('The lessons field must be an object.');
 const output={};const allowed=['objective',...fields.map(f=>f[0])];
 for(const [id,value]of Object.entries(entries)){
  const [course,unitNum,lessonNum,...extra]=id.split('|');
  if(extra.length||!Object.hasOwn(CATALOG,course))throw Error('Unknown lesson key: '+id);
  const unit=CATALOG[course].find(u=>String(u.number)===unitNum);
  if(!unit||!unit.lessons.some(l=>String(l.number)===lessonNum))throw Error('Unknown unit or lesson: '+id);
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid settings for '+id);
  const clean={};
  for(const [field,v]of Object.entries(value)){
   if(!allowed.includes(field))throw Error('Unrecognized field '+field+' in '+id+'. Only objectives and material links are accepted.');
   if(typeof v!=='string')throw Error('Use text for '+field+' in '+id);
   if(field!=='objective'&&v.trim()){
    if(!validURL(v.trim()))throw Error('Invalid material URL in '+id);
    const u=new URL(v.trim());if(u.username||u.password)throw Error('URLs must not contain login credentials.');
   }
   clean[field]=v.trim();
  }
  output[id]=clean;
 }
 if(!Object.keys(output).length)throw Error('No lesson settings were found.');
 return output;
}
function resetImport(){checkedImport=null;$('apply-import').disabled=true;$('import-status').textContent='';}
$('open-import').addEventListener('click',()=>{const open=$('import-panel').hidden;$('import-panel').hidden=!open;$('open-import').setAttribute('aria-expanded',String(open));});
$('import-text').addEventListener('input',resetImport);
$('import-file').addEventListener('change',async()=>{resetImport();const file=$('import-file').files[0];if(!file)return;if(file.size>2000000){$('import-status').textContent='Choose a settings file smaller than 2 MB.';return;}try{$('import-text').value=await file.text();$('import-status').textContent='File loaded. Click Check settings to preview it.';}catch(e){$('import-status').textContent='Could not read this file.';}});
$('check-import').addEventListener('click',()=>{resetImport();try{checkedImport=validateImport($('import-text').value);const keys=Object.keys(checkedImport);const existing={...currentOverrides(),...personalSettings};const updates=keys.filter(k=>Object.hasOwn(existing,k)).length;$('import-status').textContent=keys.length+' valid lessons · '+(keys.length-updates)+' new · '+updates+' updates. Click Import checked settings to apply.';$('apply-import').disabled=false;}catch(e){$('import-status').textContent='Not imported: '+e.message;}});
$('apply-import').addEventListener('click',()=>{if(!checkedImport)return;const count=Object.keys(checkedImport).length;for(const [id,v]of Object.entries(checkedImport)){personalSettings[id]={...(currentOverrides()[id]||{}),...(personalSettings[id]||{}),...v};}let stored=true;try{localStorage.setItem(STORE_KEY,JSON.stringify(personalSettings));}catch(e){stored=false;}selectLesson();$('import-status').textContent='Imported '+count+' lessons. '+(stored?'Saved on this browser.':'Applied for this session; export a backup.')+' Use Show settings for embed code to share with all visitors.';checkedImport=null;$('apply-import').disabled=true;});
$('export-settings').addEventListener('click',()=>{const lessons={...currentOverrides(),...personalSettings};const payload={version:2,source,lessons};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='K478_'+source+'_Lesson_Settings.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);$('setup-message').textContent=Object.keys(lessons).length+' lesson settings exported. Import this file on another browser or device.';});



// Edit the announcement message and scrolling duration here.
const ANNOUNCEMENT_MESSAGE = "Welcome! Start with the Cool Down, then review the Lesson Overview. Complete the activity, practice and apply what you learned, and finish with Lesson Closure. Keep your voice low during group discussions.";
const ANNOUNCEMENT_SECONDS = 45;
let announcementPaused=Boolean(window.K478_POPUP_BOOT?.announcementPaused);
$('announcement-text').textContent=ANNOUNCEMENT_MESSAGE;
$('announcement-repeat').textContent=ANNOUNCEMENT_MESSAGE;
$('announcement-track').style.animationDuration=ANNOUNCEMENT_SECONDS+'s';
function updateAnnouncementPause(){
 $('announcement-bar').setAttribute('data-paused',String(announcementPaused));
 const toggle=$('announcement-toggle');
 const label=announcementPaused?'Resume announcement':'Pause announcement';
 toggle.setAttribute('aria-pressed',String(announcementPaused));
 toggle.setAttribute('aria-label',label);
 toggle.title=label;
}
$('announcement-toggle').addEventListener('click',()=>{announcementPaused=!announcementPaused;updateAnnouncementPause();});
updateAnnouncementPause();
window.resumeClassroomHeadlines=()=>{announcementPaused=false;updateAnnouncementPause();$('announcement-toggle').hidden=false;};

async function togglePresentationFullscreen(){
 const message=$('workspace-message');
 try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
  message.textContent='';
 }catch(error){message.textContent='Fullscreen could not start. Use your browser’s fullscreen shortcut to hide the address bar.';}
}

const schoolPresentationUrl='https://www.k478.org/full';
const presentationSnapshots=new Map();
window.addEventListener('message',event=>{
 if(event.origin!==location.origin||event.data?.type!=='k478-full-request-presentation'||
    typeof event.data.requestId!=='string'||!event.source)return;
 const popup=event.source.top;
 const snapshot=presentationSnapshots.get(popup);
 if(!snapshot)return;
 presentationSnapshots.delete(popup);
 event.source.postMessage({type:'k478-full-restore-presentation',requestId:event.data.requestId,snapshot},location.origin);
});
function requestSchoolPresentation(){
 if(window.top===window||presentationWindow)return;
 const opener=window.top.opener;
 if(!opener)return;
 const requestId=crypto.randomUUID();
 const timeout=window.setTimeout(()=>window.removeEventListener('message',receive),60000);
 function receive(event){
  if(event.origin!==location.origin||event.source!==opener||event.data?.type!=='k478-full-restore-presentation'||
     event.data.requestId!==requestId)return;
  window.removeEventListener('message',receive);
  window.clearTimeout(timeout);
  const snapshot=event.data.snapshot;
  if(!snapshot||typeof snapshot!=='object')return;
  presentationWindow=true;
  lessonSelectionReady=false;
  window.K478_POPUP_BOOT=snapshot;
  workbookPageSettings=snapshot.workbookPages;
  announcementPaused=Boolean(snapshot.announcementPaused);
  updateAnnouncementPause();
  restoreWorkspaceSelection();
  installPresentationFullscreenShortcut();
  lessonSelectionReady=true;
  saveLastLessonSelection();
 }
 window.addEventListener('message',receive);
 opener.postMessage({type:'k478-full-request-presentation',requestId},location.origin);
}
function openLessonWorkspace(){
 const message=$('workspace-message');
 const popup=window.open(schoolPresentationUrl,'_blank','popup=yes,width=1280,height=900,resizable=yes,scrollbars=yes');
 if(!popup){
  message.textContent='The browser blocked the window. Allow pop-ups for this site, then click Lesson Presentation again.';
  return;
 }
 presentationSnapshots.set(popup,{
  source,course:$('course-select').value,unit:$('unit-select').value,lesson:$('lesson-select').value,
  section:activeSection,view:supplementalView,settings:personalSettings,
  announcementPaused,workbookPages:workbookPageSettings
 });
 window.setTimeout(()=>presentationSnapshots.delete(popup),60000);
 popup.focus();
 message.textContent='';
}
$('open-workspace').addEventListener('click',openLessonWorkspace);
let fullscreenShortcut;
function installPresentationFullscreenShortcut(){
 if(!presentationWindow||!document.fullscreenEnabled||fullscreenShortcut)return;
 fullscreenShortcut=document.createElement('button');
 fullscreenShortcut.type='button';
 fullscreenShortcut.id='presentation-fullscreen-shortcut';
 fullscreenShortcut.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/></svg>';
 fullscreenShortcut.addEventListener('click',togglePresentationFullscreen);
 $('presentation-toolbar').prepend(fullscreenShortcut);
 updatePresentationFullscreenControls();
}
function updatePresentationFullscreenControls(){
 if(!fullscreenShortcut)return;
 const label=document.fullscreenElement===document.documentElement?'Exit fullscreen':'Present fullscreen';
 fullscreenShortcut.title=label;
 fullscreenShortcut.setAttribute('aria-label',label);
}
document.addEventListener('fullscreenchange',updatePresentationFullscreenControls);
installPresentationFullscreenShortcut();

function positionPresentationMenu(){
 const menu=$('presentation-lesson-menu'),panel=$('presentation-lesson-panel');
 if(!panel.hasAttribute('popover'))panel.setAttribute('popover','manual');if(!menu.open){if(panel.matches(':popover-open'))panel.hidePopover();panel.hidden=true;return;}panel.hidden=false;if(!panel.matches(':popover-open'))panel.showPopover();panel.style.setProperty('z-index','2147483647','important');
 delete panel.dataset.popoutPlacement;delete panel.dataset.freePosition;
 if(panel.parentElement!==document.body)document.body.appendChild(panel);
 const height=window.visualViewport?.height||window.innerHeight||800;
 const top=Math.min(Math.round(menu.getBoundingClientRect().bottom+6),Math.max(8,height-240));
 panel.style.top=top+'px';panel.style.maxHeight=Math.max(90,height-top-12)+'px';
}
function closePresentationLessonMenu(){$('presentation-lesson-menu').open=false;positionPresentationMenu();}
function youtubeEmbedAddress(value){
 const url=new URL(browserAddress(value));
 const host=url.hostname.replace(/^www\./,'');
 if(!['youtube.com','m.youtube.com','youtu.be','youtube-nocookie.com'].includes(host))throw new Error('Paste a YouTube video or playlist link.');
 const video=host==='youtu.be'?url.pathname.split('/')[1]:url.searchParams.get('v')||url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];
 const playlist=url.searchParams.get('list');
 if(!video&&!playlist)throw new Error('Paste a video or playlist link to play it here.');
 return 'https://www.youtube.com/embed/'+(video?encodeURIComponent(video):'videoseries')+(playlist?'?list='+encodeURIComponent(playlist):'');
}
function openYouTubePopout(){
 if(document.body.classList.contains('writing-board-docked'))closeWritingBoard();
 if(document.body.classList.contains('calculator-docked')||document.body.classList.contains('calculator-screen-expanded'))closeCalculator();
 const existing=$('youtube-tool-pane');if(existing){existing.hidden=false;stretchPopoutToPage(existing);return;}
 const panel=document.createElement('section');panel.id='youtube-tool-pane';panel.className='web-tool-panel';panel.setAttribute('aria-label','YouTube');
 const header=document.createElement('div');header.className='web-tool-header';
 const title=document.createElement('span');title.textContent='YouTube';title.style.flex='1';
 const float=makeWebToolFloatButton(panel);
 const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Close YouTube');close.addEventListener('click',()=>{panel.remove();syncWebToolsDock();});
 header.append(title,float,close);
 const form=document.createElement('form');form.className='web-tool-address';
 const address=document.createElement('input');address.type='text';address.placeholder='Paste YouTube video or playlist URL';address.setAttribute('aria-label','YouTube video or playlist address');
 const go=document.createElement('button');go.type='submit';go.textContent='Play';form.append(address,go);
 const help=document.createElement('p');help.className='web-tool-help';help.textContent='Paste a video or playlist link above. ';
 const channel=document.createElement('a');channel.href='https://www.youtube.com/@emathinstruction8071/courses';channel.target='_blank';channel.rel='noopener noreferrer';channel.textContent='eMATHinstruction courses ↗';help.append(channel);
 const frame=document.createElement('iframe');frame.title='YouTube video player';frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';frame.allowFullscreen=true;
 form.addEventListener('submit',event=>{event.preventDefault();try{frame.src=youtubeEmbedAddress(address.value);help.textContent='';}catch(e){help.textContent=e.message;}});
 panel.append(header,form,help,frame);ensureWebToolsDock().appendChild(panel);syncWebToolsDock();enableFloatingControls(panel,header);float.click();address.focus();
}
$('open-youtube').addEventListener('click',openYouTubePopout);
let studentToolsMode='selector',studentNames=[],studentPicked=[],studentFlashTimer=null,studentToolsPageNoteWasVisible=null;
let studentSelectedThisOpening=false;
let studentGroupedThisOpening=false;
const studentResultMemoryKey='k478-student-results-v1';
let studentResultMemory={periods:{},selectedPeriod:''},studentRunVersion=0,studentRosterRequest=0;
let studentReelAnimation=null;
let studentReelCleanup=null;
let studentGroupFlightCleanup=null;
try{const saved=JSON.parse(localStorage.getItem(studentResultMemoryKey)||'null');if(saved&&saved.periods&&typeof saved.periods==='object'&&!Array.isArray(saved.periods))studentResultMemory={periods:saved.periods,selectedPeriod:typeof saved.selectedPeriod==='string'?saved.selectedPeriod:''};}catch(e){}
function studentResultPeriod(){const selected=$('student-roster-period')?.value||studentResultMemory.selectedPeriod||currentRosterPeriod();return Object.hasOwn(STUDENT_ROSTER_SOURCES,selected)?selected:'3';}
function studentSavedContext(period=studentResultPeriod()){
 let value=studentResultMemory.periods[period];if(!value||typeof value!=='object'||Array.isArray(value))value=studentResultMemory.periods[period]={};
 return value;
}
function saveStudentResultMemory(){studentResultMemory.selectedPeriod=studentResultPeriod();try{localStorage.setItem(studentResultMemoryKey,JSON.stringify(studentResultMemory));}catch(e){const status=$('student-drive-status');if(status)status.textContent='Results are kept for this session. This browser could not save them for a refresh.';}}
function stopStudentToolAnimation(){
 studentRunVersion++;
 clearInterval(studentFlashTimer);clearTimeout(studentFlashTimer);studentFlashTimer=null;
 studentReelAnimation?.cancel();studentReelAnimation=null;
 studentReelCleanup?.();studentReelCleanup=null;
 studentGroupFlightCleanup?.();studentGroupFlightCleanup=null;
 const result=$('student-tools-result');
 result?.classList.remove('flash','is-shuffling','is-roulette');
 result?.querySelector('.student-glitter-layer')?.remove();
}
function rememberStudentInputs(){const value=studentSavedContext();value.names=($('student-names-input')?.value||'').split(/[\n,]+/).map(s=>s.trim()).filter(Boolean);value.groupSize=Number($('student-group-size')?.value)||3;value.noRepeat=$('student-no-repeat')?.checked!==false;value.picked=studentPicked.slice();saveStudentResultMemory();}
function restoreStudentInputs(){
 const period=studentResultPeriod(),value=studentSavedContext(period);
 const saved=Array.isArray(value.names)?value.names.filter(name=>typeof name==='string'&&name.trim()):[];
 studentNames=saved.length?saved.slice():(STUDENT_ROSTER_SOURCES[period]?.fallback||[]).slice();
 if(!saved.length&&studentNames.length){value.names=studentNames.slice();saveStudentResultMemory();}
 studentPicked=Array.isArray(value.picked)?value.picked.filter(name=>typeof name==='string'):[];
 $('student-names-input').value=studentNames.join('\n');
 $('student-group-size').value=String([2,3,4,5].includes(value.groupSize)?value.groupSize:3);
 if($('student-group-menu'))$('student-group-menu').querySelector('summary').textContent='Group maker · '+$('student-group-size').value+' ▾';
 $('student-no-repeat').checked=value.noRepeat!==false;
}
function bindStudentRosterControls(){
 const select=$('student-roster-period'),refresh=$('student-load-drive'),action=$('student-action');
 if(select&&!select.dataset.bound){
  select.dataset.bound='true';
  select.addEventListener('change',()=>{
   stopStudentToolAnimation();studentRosterRequest++;
   studentResultMemory.selectedPeriod=select.value;
   restoreStudentInputs();saveStudentResultMemory();
   studentSelectedThisOpening=false;
   studentGroupedThisOpening=false;
   renderSavedStudentResult();
   setStudentRosterStatus('');
  });
 }
 if(refresh&&!refresh.dataset.bound){
  refresh.dataset.bound='true';
  refresh.addEventListener('click',()=>{
   stopStudentToolAnimation();
   if(studentToolsMode==='selector')renderSavedStudentResult('selector');
   loadStudentNamesFromDrive({showResults:false});
  });
 }
 if(action&&!action.dataset.bound){
  action.dataset.bound='true';
  action.addEventListener('click',runStudentTool);
 }
 for(const id of ['student-names-input','student-group-size','student-no-repeat']){
  const input=$(id);
  if(input&&!input.dataset.memoryBound){
   input.dataset.memoryBound='true';
   input.addEventListener(id==='student-names-input'?'input':'change',rememberStudentInputs);
  }
 }
}
function renderSavedStudentResult(mode=studentToolsMode){
 const pane=$('student-tools-pane');if(!pane)return;const value=studentSavedContext(),result=$('student-tools-result'),box=$('student-tools-groups');result.classList.remove('flash','is-shuffling','is-roulette');box.replaceChildren();
 const selected=mode==='selector'&&studentSelectedThisOpening&&typeof value.selector==='string'&&Boolean(value.selector);
 const intro=mode==='selector'?!selected:!studentGroupedThisOpening;
 pane.toggleAttribute('data-student-intro',intro);
 pane.querySelector('.student-selection-action').textContent=mode==='selector'
  ? (intro?'Select a student':'Select another student')
  : (intro?'Make groups':'Make new groups');
 if(mode==='selector'){
  result.replaceChildren();
  if(selected){
   const name=document.createElement('span');
   name.className='selected-student-name';
   name.textContent=value.selector;
   result.append(name);
  }
 }
 else {const original=!intro&&Array.isArray(value.groups)?value.groups.filter(group=>Array.isArray(group)&&group.every(name=>typeof name==='string')):[];
 const maximum=[2,3,4,5].includes(value.groupSize)?value.groupSize:3;
 const groups=original.flatMap(group=>{
  const chunks=[];
  for(let i=0;i<group.length;i+=maximum)chunks.push(group.slice(i,i+maximum));
  return chunks;
 });
 if(original.some(group=>group.length>maximum)){value.groups=groups;saveStudentResultMemory();}
 result.textContent=groups.length?groups.length+' groups created':'Enter names and choose group size';groups.forEach((group,i)=>{const card=document.createElement('div');card.className='student-group';const heading=document.createElement('strong');heading.textContent='Group '+(i+1);card.appendChild(heading);for(const name of group){const row=document.createElement('div');row.textContent=name;card.appendChild(row);}box.appendChild(card);});}
 if(mode==='groups')document.documentElement.style.setProperty('--group-pane-preferred',box.children.length>4?'760px':'520px');
 $('student-action').textContent='Again';$('student-action').hidden=false;
}

function setStudentToolsPageNoteHidden(hidden){const note=$('workbook-page-note'),footer=$('materials-dialog')?.querySelector('.material-footer');if(!note)return;if(hidden){if(studentToolsPageNoteWasVisible===null)studentToolsPageNoteWasVisible=!note.hidden;note.hidden=true;footer?.classList.add('student-tools-page-hidden');}else if(studentToolsPageNoteWasVisible!==null){note.hidden=!studentToolsPageNoteWasVisible;footer?.classList.remove('student-tools-page-hidden');studentToolsPageNoteWasVisible=null;}}
function loadStudentNames(){try{studentNames=JSON.parse(localStorage.getItem('k478-student-names')||'[]');}catch(e){studentNames=[];}}
function saveStudentNames(){try{localStorage.setItem('k478-student-names',JSON.stringify(studentNames));}catch(e){}}
function currentRosterPeriod(){try{const parts=Object.fromEntries(partFmt.formatToParts(new Date()).map(v=>[v.type,v.value]));const seconds=Number(parts.hour)*3600+Number(parts.minute)*60+Number(parts.second);const current=periods.find(p=>seconds>=p[1]*60&&seconds<p[2]*60),next=periods.find(p=>seconds<p[1]*60),match=(current||next)?.[0]?.match(/\d+/);return match?match[0]:'3';}catch(e){return '3';}}
function studentToolsDocked(pane){return pane?.parentElement===$('web-tools-pane')&&pane.dataset.freePosition!=='true';}
function toggleStudentToolsDock(){
 const pane=$('student-tools-pane');if(!pane)return;
 if(studentToolsDocked(pane)){
  $('material-content-viewport').appendChild(pane);pane.classList.remove('web-tool-panel');
  pane.style.cssText='';delete pane.dataset.freePosition;resetStudentToolsPosition(pane);
 }else{
  if(document.body.classList.contains('writing-board-docked'))closeWritingBoard();
  if(document.body.classList.contains('calculator-docked'))closeCalculator();
  pane.style.cssText='';delete pane.dataset.freePosition;pane.dataset.moved='false';
  pane.classList.add('web-tool-panel');ensureWebToolsDock().appendChild(pane);
 }
 syncWebToolsDock();
 const button=pane.querySelector('.student-tools-dock');button.textContent=studentToolsDocked(pane)?'Float':'Dock to Pane 3';
 if(!studentToolsDocked(pane)){stretchPopoutToPage(pane);pane.dataset.freePosition='true';}else pane.classList.remove('prominent-popout');
 fitStudentToolsPane(pane);
}
function resetStudentToolsPosition(pane){
 if(studentToolsDocked(pane))return;
 pane.dataset.moved='false';pane.style.left='50%';pane.style.top='0px';pane.style.transform='translateX(-50%)';
}
function fitStudentToolsPane(pane){
 if(pane.hidden||studentToolsDocked(pane)||pane.dataset.freePosition==='true')return;
 const availableHeight=Math.max(0,pane.parentElement.clientHeight-16);
 const maxHeight=availableHeight+'px';
 if(pane.style.maxHeight!==maxHeight)pane.style.maxHeight=maxHeight;
 clampStudentToolsPosition(pane);
}
function clampStudentToolsPosition(pane){
 if(studentToolsDocked(pane)||pane.dataset.freePosition==='true')return;
 if(pane.hidden||pane.dataset.moved!=='true')return;
 const parent=pane.parentElement;
 pane.style.left=Math.max(0,Math.min(parseFloat(pane.style.left)||0,parent.clientWidth-pane.offsetWidth))+'px';
 pane.style.top=Math.max(0,Math.min(parseFloat(pane.style.top)||0,parent.clientHeight-pane.offsetHeight))+'px';
}
function enableStudentToolsDragging(pane){
 const handle=pane?.querySelector('.student-tools-bar');if(!handle||handle.dataset.dragBound)return;
 handle.dataset.dragBound='true';
 handle.addEventListener('pointerdown',event=>{
  if(studentToolsDocked(pane)||pane.dataset.freePosition==='true'||event.button!==0||event.target.closest('button'))return;
  const parent=pane.parentElement,rect=pane.getBoundingClientRect(),bounds=parent.getBoundingClientRect();
  pane.dataset.moved='true';pane.style.transform='none';
  pane.style.left=(rect.left-bounds.left-parent.clientLeft)+'px';pane.style.top=(rect.top-bounds.top-parent.clientTop)+'px';
  const offsetX=event.clientX-rect.left,offsetY=event.clientY-rect.top;
  handle.setPointerCapture?.(event.pointerId);event.preventDefault();
  const move=e=>{if(e.pointerId!==event.pointerId)return;const bounds=parent.getBoundingClientRect();pane.style.left=(e.clientX-bounds.left-parent.clientLeft-offsetX)+'px';pane.style.top=(e.clientY-bounds.top-parent.clientTop-offsetY)+'px';clampStudentToolsPosition(pane);};
  const stop=e=>{if(e.pointerId!==event.pointerId)return;handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',stop);handle.removeEventListener('pointercancel',stop);handle.removeEventListener('lostpointercapture',stop);if(handle.hasPointerCapture?.(event.pointerId))handle.releasePointerCapture(event.pointerId);};
  handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',stop);handle.addEventListener('pointercancel',stop);handle.addEventListener('lostpointercapture',stop);
 });
 if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(()=>fitStudentToolsPane(pane));observer.observe(pane);observer.observe(pane.parentElement);}
}
function ensureStudentToolsPane(mode){
 const viewport=$('material-content-viewport');if(!viewport)return null;const modeChanged=studentToolsMode!==mode;studentToolsMode=mode;
 let pane=$('student-tools-pane');
 if(!pane){pane=document.createElement('section');pane.id='student-tools-pane';pane.hidden=true;pane.setAttribute('aria-label','Student participation tools');pane.innerHTML='<div class="student-tools-bar"><span id="student-tools-title"></span><button type="button" class="student-tools-dock" title="Dock to Pane 3 or float">Dock to Pane 3</button><button type="button" class="student-tools-close" aria-label="Close student tools">×</button></div><div class="student-tools-body"><p id="student-drive-status" class="student-drive-status">Roster updates automatically when the tool opens.</p><svg class="student-selection-icon" viewBox="0 0 120 92" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="116" height="88" rx="18" fill="var(--site-tint,#eaf5ff)" stroke="none"/><circle cx="27" cy="53" r="8"/><path d="M12 79v-3a14 14 0 0 1 14-14h2a14 14 0 0 1 14 14v3"/><circle cx="60" cy="43" r="10"/><path d="M45 79V68a15 15 0 0 1 15-15h5l13-15V19m0 0 5 5m-5-5-5 5M70 79V67"/><circle cx="94" cy="53" r="8"/><path d="M80 79v-3a14 14 0 0 1 14-14 14 14 0 0 1 14 14v3"/></svg><svg class="student-group-intro-icon" viewBox="0 0 120 92" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="116" height="88" rx="18" fill="var(--site-tint,#eaf5ff)" stroke="none"/><circle cx="60" cy="31" r="9"/><circle cx="30" cy="42" r="7"/><circle cx="90" cy="42" r="7"/><path d="M45 69V57a15 15 0 0 1 30 0v12M17 70v-6a13 13 0 0 1 21-10m65 16v-6a13 13 0 0 0-21-10M47 77h26"/></svg><div id="student-tools-result" class="student-tools-result"></div><button type="button" class="student-selection-action">Select a student</button><div id="student-tools-groups" class="student-tools-groups"></div></div>';viewport.appendChild(pane);
  loadStudentNames();$('student-names-input').value=studentNames.join('\n');moveStudentRosterControlsToFlow();
  enableStudentToolsDragging(pane);pane.querySelector('.student-tools-dock').addEventListener('click',toggleStudentToolsDock);pane.querySelector('.student-tools-close').addEventListener('click',closeStudentToolsPane);
  pane.querySelector('.student-selection-action').addEventListener('click',runStudentTool);
  bindStudentRosterControls();
 }
 if(pane.hidden||modeChanged){
  if(mode==='selector')studentSelectedThisOpening=false;
  else studentGroupedThisOpening=false;
 }
 const periodSelect=$('student-roster-period');if(periodSelect&&!STUDENT_ROSTER_SOURCES[periodSelect.value])periodSelect.value='3';
 if(modeChanged){stopStudentToolAnimation();studentRosterRequest++;}
 pane.dataset.mode=mode;
 if((pane.hidden||modeChanged)&&!pane.hasAttribute('data-nexus-focus-window'))resetStudentToolsPosition(pane);
 pane.hidden=false;syncWebToolsDock();fitStudentToolsPane(pane);pane.querySelector('#student-tools-title').textContent=mode==='selector'?'Student Participation':'Group Maker';$('student-group-size-label').hidden=false;restoreStudentInputs();renderSavedStudentResult(mode);pane.tabIndex=-1;if(!pane.contains(document.activeElement))pane.focus({preventScroll:true});return pane;
}
const STUDENT_ROSTER_FOLDER_URL='https://drive.google.com/drive/folders/1L8_f3TNxjSXr1pyFZdsK-P_nRvJwtTfu?usp=drive_link';
const STUDENT_ROSTER_SOURCES={
 '3':{label:'Period 3 · Algebra 2',url:'https://docs.google.com/spreadsheets/d/14-feNsXsl_Wk4oThs2LYRqo4VaUrjeAj/edit?usp=drive_link',fallback:['Sasha','Justin','Daniyah','Charlotte','Reina-Cristina','Noemi','Tifhani','Daniel','Sean','James','Andel','Jayden','Kevin','Ryan']},
 '4':{label:'Period 4 · Algebra 1',url:'https://docs.google.com/spreadsheets/d/1MAfjoEqIi5I9yDlftjBcjA5m1Z40xP3e/edit?usp=drive_link',fallback:['Kenya','Christopher','Tianna','Kevin','Litzy','Elizabeth','Lynett','Donato','Carlin','Milford','Nicole','Niaomi','Angel','Edgar','Angellys','Pasang','Dereck','Juliette','Elijah']},
 '5':{label:'Period 5 · Algebra 2',url:'https://docs.google.com/spreadsheets/d/1VjXsL-cYPGAJ3ez4KuaxpUm302284Skm/edit?usp=drive_link',fallback:['Anthony','Serenity','Jaylah','Sami','Mason','Aaron','Guillermo','Ezekiel','Walter','Raymond','Jodi','Axel','Melanie','Joshua','Waijin','Leandro','Philip','Anelia','Jocelyn','Destica','Benjamin','Ronaldihno','Kayla','Adan','Jeancarlos']},
 '8':{label:'Period 8 · Algebra 1',url:'https://docs.google.com/spreadsheets/d/1lAwhxaO94ituDrrhwuWUPtTirA-4v1VS/edit?usp=drive_link',fallback:['Madison','Jailen','Myah','Krismery','Justin Manuel','Jefferson','Ryleigh','Philip','Brian','Rocio','Azonie','Justin']}
};
function currentStudentNames(){const names=$('student-names-input')?.value.split(/[\n,]+/).map(v=>v.trim()).filter(Boolean)||studentNames;studentNames=[...new Set(names)];saveStudentNames();return studentNames;}
function driveDownloadUrl(raw){const value=String(raw||'').trim();const m=value.match(/\/file\/d\/([A-Za-z0-9_-]+)/)||value.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]+)/)||value.match(/[?&]id=([A-Za-z0-9_-]+)/);return m?'https://drive.google.com/uc?export=download&id='+m[1]:value;}
function parseRosterCsv(text){const rows=[];let row=[],field='',quoted=false;for(let i=0;i<text.length;i++){const ch=text[i],next=text[i+1];if(ch==='"'){if(quoted&&next==='"'){field+='"';i++;}else quoted=!quoted;}else if(ch===','&&!quoted){row.push(field.trim());field='';}else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&next==='\n')i++;row.push(field.trim());if(row.some(v=>v)){rows.push(row);}row=[];field='';}else field+=ch;}if(field||row.length){row.push(field.trim());if(row.some(v=>v))rows.push(row);}if(!rows.length)return[];const header=rows[0].map(v=>v.toLowerCase().replace(/^\ufeff/,''));const first=header.findIndex(v=>/first.?name|given.?name/.test(v));const last=header.findIndex(v=>/last.?name|surname|family.?name/.test(v));const nameCol=header.findIndex(v=>/^name$|student.?name|full.?name/.test(v));return rows.slice(1).map(r=>{const name=nameCol>=0?r[nameCol]:[first>=0?r[first]:'',last>=0?r[last]:''].filter(Boolean).join(' ');return String(name||'').trim();}).filter(Boolean);}
function firstNameOnly(name){return String(name||'').trim().split(/\s+/)[0]||'';}
function setStudentRosterStatus(message){
 for(const id of ['student-drive-status','student-roster-feedback']){
  const status=$(id);
  if(status)status.textContent=message;
 }
}
async function loadStudentNamesFromDrive({showResults=true}={}){
 if(showResults)ensureStudentToolsPane(studentToolsMode);
 const period=studentResultPeriod(),rosterSource=STUDENT_ROSTER_SOURCES[period],request=++studentRosterRequest;
 if(!rosterSource)return[];
 setStudentRosterStatus('Updating roster…');
 let names=[];
 try{const response=await fetch(driveDownloadUrl(rosterSource.url),{cache:'no-store'});if(!response.ok)throw Error('Roster unavailable');names=parseRosterCsv(await response.text());}catch(e){}
 if(request!==studentRosterRequest||period!==studentResultPeriod())return[];
 const downloaded=names.length>0;
 if(!downloaded){
  const saved=studentSavedContext(period).names;
  names=Array.isArray(saved)&&saved.length?saved:rosterSource.fallback||[];
 }
 if(names.length){studentNames=[...new Set(names)];const saved=studentSavedContext(period);saved.names=studentNames.slice();studentPicked=(Array.isArray(saved.picked)?saved.picked:[]).filter(name=>studentNames.map(firstNameOnly).includes(name));saved.picked=studentPicked.slice();saveStudentNames();$('student-names-input').value=studentNames.join('\n');saveStudentResultMemory();setStudentRosterStatus(downloaded?'Roster refreshed for '+rosterSource.label+'.':'Could not refresh from Drive. Using the saved roster.');}
 else setStudentRosterStatus('No names found for this period.');
 return studentNames;
}
function emphasizeStudentNames(mode){
 const result=$('student-tools-result');
 const targets=mode==='groups'?Array.from($('student-tools-groups').querySelectorAll('.student-group div')):[result];
 if(!targets.length)return;
 result.setAttribute('role','status');
 result.setAttribute('aria-live','polite');
 for(const [index,target] of targets.entries()){
  target.classList.remove('student-name-reveal');
  void target.offsetWidth;
  target.style.setProperty('--reveal-delay',Math.min(index,8)*60+'ms');
  target.classList.add('student-name-reveal');
 }
}
function glitterSelectedStudent(){
 const result=$('student-tools-result');
 result.querySelector('.student-glitter-layer')?.remove();
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const layer=document.createElement('span');
 layer.className='student-glitter-layer';
 layer.setAttribute('aria-hidden','true');
 for(let i=0;i<18;i++){
  const star=document.createElement('span');
  star.className='student-glitter-star';
  star.textContent=i%3===0?'✧':'✦';
  star.style.left=(5+Math.random()*90)+'%';
  star.style.top=(7+Math.random()*82)+'%';
  star.style.setProperty('--glitter-delay',(Math.random()*.6)+'s');
  star.style.setProperty('--glitter-turn',(Math.random()*70-35)+'deg');
  layer.appendChild(star);
 }
 for(let burst=0;burst<2;burst++){
  for(let i=0;i<16;i++){
   const particle=document.createElement('span');
   particle.className='student-firework-particle';
   particle.style.left=burst===0?'14%':'86%';
   particle.style.top='50%';
   const angle=Math.PI*2*i/16;
   particle.style.setProperty('--burst-x',Math.cos(angle)*70+'px');
   particle.style.setProperty('--burst-y',Math.sin(angle)*75+'px');
   particle.style.setProperty('--burst-delay',(burst*.35)+'s');
   layer.appendChild(particle);
  }
 }
 layer.addEventListener('animationend',event=>{if(event.target===layer)layer.remove();});
 result.appendChild(layer);
}
function pickStudent(){
 rememberStudentInputs();
 ensureStudentToolsPane('selector');
 stopStudentToolAnimation();
 const names=currentStudentNames().map(firstNameOnly).filter(Boolean);
 if(!names.length){$('student-drive-status').textContent='Add student names or refresh the roster first.';return;}
 const noRepeat=$('student-no-repeat').checked;
 let pool=noRepeat?names.filter(n=>!studentPicked.includes(n)):names;
 if(!pool.length){studentPicked=[];pool=names;}
 rememberStudentInputs();
 const period=studentResultPeriod(),run=studentRunVersion,result=$('student-tools-result');
 const pane=$('student-tools-pane');
 pane.removeAttribute('data-student-intro');
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const chosen=pool[Math.floor(Math.random()*pool.length)];
 const duration=5000;
 result.replaceChildren();
 const flashingName=document.createElement('span');
 flashingName.className='selected-student-name';
 flashingName.textContent='Selecting…';
 result.appendChild(flashingName);
 result.setAttribute('aria-live','off');
 function reveal(){
  if(run!==studentRunVersion||period!==studentResultPeriod())return;
  studentFlashTimer=null;
  studentReelAnimation?.cancel();studentReelAnimation=null;
  studentReelCleanup?.();studentReelCleanup=null;
  if(noRepeat)studentPicked.push(chosen);
  const saved=studentSavedContext(period);
  saved.selector=chosen;saved.picked=studentPicked.slice();
  studentSelectedThisOpening=true;
  saveStudentResultMemory();renderSavedStudentResult('selector');
  emphasizeStudentNames('selector');glitterSelectedStudent();
  $('student-drive-status').textContent='';
 }
 const started=Date.now();
 function flashNextName(){
  if(run!==studentRunVersion||period!==studentResultPeriod())return;
  const remaining=duration-(Date.now()-started);
  if(remaining<=0){reveal();return;}
  if(!reduced)flashingName.textContent=names[Math.floor(Math.random()*names.length)];
  studentFlashTimer=setTimeout(flashNextName,Math.min(100,remaining));
 }
 if(reduced)studentFlashTimer=setTimeout(reveal,duration);
 else flashNextName();
}
async function runStudentTool(){
 if(studentToolsMode==='selector'){pickStudent();return;}
 const pane=$('student-tools-pane');
 if(!pane||pane.hidden)return;
 const run=studentRunVersion;
 if(!currentStudentNames().length)await loadStudentNamesFromDrive({showResults:false});
 if(run===studentRunVersion&&!pane.hidden&&studentToolsMode==='groups')makeStudentGroups();
}
function makeStudentGroups(){
 rememberStudentInputs();
 ensureStudentToolsPane('groups');stopStudentToolAnimation();
 const names=currentStudentNames().map(firstNameOnly).filter(Boolean);
 const size=Number($('student-group-size').value)||3;
 if(!names.length){$('student-drive-status').textContent='Add student names or refresh the roster first.';return;}
 rememberStudentInputs();
 const period=studentResultPeriod(),run=studentRunVersion;
 const result=$('student-tools-result'),box=$('student-tools-groups');
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const groupCount=Math.ceil(names.length/size);
 studentGroupedThisOpening=true;
 const pane=$('student-tools-pane');
 pane.removeAttribute('data-student-intro');
 pane.querySelector('.student-selection-action').textContent='Make new groups';
 document.documentElement.style.setProperty('--group-pane-preferred',groupCount>4?'760px':'520px');
 box.replaceChildren();
 result.classList.add('is-shuffling');
 result.textContent=groupCount+' groups · Shuffling…';
 const slots=[],cards=[];
 for(let group=0;group<groupCount;group++){
  const card=document.createElement('div');card.className='student-group';
  const heading=document.createElement('strong');heading.textContent='Group '+(group+1);
  card.appendChild(heading);
  for(let member=0;member<Math.min(size,names.length-group*size);member++){
   const row=document.createElement('div');row.textContent=names[slots.length];
   card.appendChild(row);slots.push(row);
  }
  box.appendChild(card);cards.push(card);
 }
 function shuffledRows(){
  const shuffled=[...slots];
  for(let i=shuffled.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1));
   [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
  }
  return shuffled;
 }
 const flights=new Set();
 function clearFlights(){
  for(const flight of Array.from(flights)){
   flight.animation.cancel();flight.row.style.visibility='';flight.ghost.remove();
  }
  flights.clear();
 }
 studentGroupFlightCleanup=clearFlights;
 function showShuffle(){
  clearFlights();
  const previous=new Map(slots.map(row=>[row,row.getBoundingClientRect()]));
  const shuffled=shuffledRows();
  slots.forEach(row=>row.remove());
  let index=0;
  cards.forEach((card,group)=>{
   const count=Math.min(size,names.length-group*size);
   for(let member=0;member<count;member++)card.appendChild(shuffled[index++]);
  });
  slots.forEach(row=>{
   const before=previous.get(row),after=row.getBoundingClientRect();
   const x=after.left-before.left,y=after.top-before.top;
   if(!x&&!y)return;
   const ghost=document.createElement('div');
   ghost.className='student-group-flyer';ghost.textContent=row.textContent;
   ghost.setAttribute('aria-hidden','true');
   const font=getComputedStyle(row);
   Object.assign(ghost.style,{
    left:before.left+'px',top:before.top+'px',width:before.width+'px',
    minHeight:before.height+'px',fontFamily:font.fontFamily,
    fontSize:font.fontSize,fontWeight:font.fontWeight,lineHeight:font.lineHeight
   });
   document.body.appendChild(ghost);row.style.visibility='hidden';
   const animation=ghost.animate([
    {transform:'translate(0,0) scale(1)'},
    {transform:'translate('+(x*.5)+'px,'+(y*.5-28)+'px) scale(1.1)',offset:.5},
    {transform:'translate('+x+'px,'+y+'px) scale(1)'}
   ],{duration:650,easing:'ease-in-out',fill:'forwards'});
   const flight={animation,row,ghost};flights.add(flight);
   animation.addEventListener('finish',()=>{
    row.style.visibility='';ghost.remove();flights.delete(flight);
   },{once:true});
  });
 }
 if(!reduced)showShuffle();
 const started=Date.now();
 function advance(){
  if(run!==studentRunVersion||period!==studentResultPeriod())return;
  const remaining=8000-(Date.now()-started);
  if(remaining<=0){
   studentFlashTimer=null;clearFlights();studentGroupFlightCleanup=null;
   const groups=cards.map(card=>Array.from(card.querySelectorAll(':scope > div'),row=>row.textContent));
   studentSavedContext(period).groups=groups;saveStudentResultMemory();
   renderSavedStudentResult('groups');emphasizeStudentNames('groups');
   $('student-drive-status').textContent='';
   return;
  }
  if(!reduced)showShuffle();
  studentFlashTimer=setTimeout(advance,Math.min(800,remaining));
 }
 studentFlashTimer=setTimeout(advance,800);
}
function closeStudentToolsPane(){const pane=$('student-tools-pane');if(!pane)return;stopStudentToolAnimation();studentRosterRequest++;renderSavedStudentResult();pane.hidden=true;setStudentToolsPageNoteHidden(false);syncWebToolsDock();syncToolPane3();}
function openSavedStudentTool(mode){
 const pane=$('student-tools-pane');
 if(pane&&!pane.hidden&&studentToolsMode===mode&&mode==='selector'){
  closeStudentToolsPane();return;
 }
 stopStudentToolAnimation();studentRosterRequest++;
 if(mode==='groups')studentGroupedThisOpening=false;
 setStudentToolsPageNoteHidden(true);const active=ensureStudentToolsPane(mode);if(!active)return;if(studentToolsDocked(active))toggleStudentToolsDock();stretchPopoutToPage(active);
 $('student-drive-status').textContent='';
}
async function openRandomSelectorPopout(){return openSavedStudentTool('selector');}
async function openGroupMakerPopout(){return openSavedStudentTool('groups');}

$('open-random-selector').addEventListener('click',openRandomSelectorPopout);
$('open-group-maker').addEventListener('click',openGroupMakerPopout);
function browserAddress(value){
 const text=String(value||'').trim();if(!text)throw new Error('Enter a web address.');
 const url=new URL(/^[a-z][a-z0-9+.-]*:/i.test(text)?text:'https://'+text);
 if(!['http:','https:'].includes(url.protocol))throw new Error('Use an http or https web address.');
 return url.href;
}
function ensureWebToolsDock(){
 let dock=$('web-tools-pane');if(!dock){dock=document.createElement('div');dock.id='web-tools-pane';$('lesson-panes').appendChild(dock);}return dock;
}
function syncWebToolsDock(){
 const dock=$('web-tools-pane');if(!dock)return;
 const panels=Array.from(dock.children),docked=panels.filter(panel=>!panel.hidden&&panel.dataset.freePosition!=='true');
 document.body.classList.toggle('browser-third-pane',docked.length>0);
 document.body.classList.toggle('web-tools-both',docked.length>1);
 dock.style.display=docked.length?'grid':'contents';
 for(const panel of panels){const studentButton=panel.querySelector('.student-tools-dock');if(studentButton)studentButton.textContent=studentToolsDocked(panel)?'Float':'Dock to Pane 3';const button=panel.querySelector('[data-web-float]');if(button){const floating=panel.dataset.freePosition==='true';button.textContent=floating?'Dock':'Float';button.title=floating?'Return to third pane':'Float over lesson';}}
}
function makeWebToolFloatButton(panel){
 const button=document.createElement('button');button.type='button';button.dataset.webFloat='true';button.textContent='Float';button.title='Float over lesson';
 button.addEventListener('click',()=>{
  if(panel.dataset.freePosition==='true'){
   delete panel.dataset.freePosition;panel.style.cssText='';
   if(document.body.classList.contains('writing-board-docked'))closeWritingBoard();
   if(document.body.classList.contains('calculator-docked'))closeCalculator();
  }else{
   const pane=$('materials-dialog').getBoundingClientRect(),offset=panel.id==='youtube-tool-pane'?56:20,width=Math.min(600,innerWidth-24),height=Math.min(650,innerHeight-88);
   panel.dataset.freePosition='true';
   for(const [key,value]of Object.entries({position:'fixed',left:Math.max(8,Math.min(pane.left+offset,innerWidth-width-8))+'px',top:(offset+4)+'px',right:'auto',bottom:'auto',width:width+'px',height:height+'px','max-width':'calc(100vw - 16px)','max-height':'calc(100dvh - 16px)',margin:'0',transform:'none','z-index':'1200'}))panel.style.setProperty(key,value,'important');
  }
  if(panel.dataset.freePosition==='true')stretchPopoutToPage(panel);else panel.classList.remove('prominent-popout');
  syncWebToolsDock();
 });return button;
}
let popoutStackLevel=1600;
function highlightPopout(panel){panel.classList.add('prominent-popout');if(window.raiseClassroomPopout)window.raiseClassroomPopout(panel);else panel.style.setProperty('z-index',String(++popoutStackLevel),'important');}
function pane3ToolLayer(){
 let layer=$('pane3-tool-layer');if(!layer){layer=document.createElement('div');layer.id='pane3-tool-layer';$('lesson-panes').appendChild(layer);}return layer;
}
function embedToolInPane3(panel){
 if(panel.tagName==='DIALOG')return;
 const layer=pane3ToolLayer();if(panel.parentElement===layer)return;
 if(typeof layer.moveBefore==='function'&&panel.isConnected)layer.moveBefore(panel,null);else layer.appendChild(panel);
}
function syncToolPane3(){
 const layer=$('pane3-tool-layer');if(!layer)return;
 const active=Array.from(document.querySelectorAll('[data-popout-placement="pane3"],[data-popout-placement="pane4"]')).some(panel=>!panel.hidden&&(panel.tagName!=='DIALOG'||panel.open)&&getComputedStyle(panel).visibility!=='hidden');
 document.body.classList.toggle('tools-third-pane',active);layer.style.display=active?'block':'contents';
}
window.dockClassroomChalkboard=panel=>placePopout(panel);window.syncClassroomToolPanes=syncToolPane3;
function pane2ToolLayer(){
 let layer=$('pane2-tool-layer');if(!layer){layer=document.createElement('div');layer.id='pane2-tool-layer';$('materials-dialog').appendChild(layer);}return layer;
}
function moveToolToLayer(panel,layer){
 if(panel.tagName==='DIALOG'||panel.parentElement===layer)return;
 if(typeof layer.moveBefore==='function'&&panel.isConnected)layer.moveBefore(panel,null);else layer.appendChild(panel);
}
function maximizedPreviewWidth(){
 const rail=$('presentation-toolbar')?.getBoundingClientRect();
 return Math.max(1,rail?.width>0&&rail.left>0?Math.min(innerWidth,rail.left-6):innerWidth);
}
function pane2FloatingBounds(){
 const pane=$('materials-dialog').getBoundingClientRect();
 const rail=$('presentation-toolbar')?.getBoundingClientRect();
 const right=Math.max(pane.left+1,Math.min(pane.right,rail?.width?rail.left-6:innerWidth-8));
 const left=Math.max(0,pane.left),top=Math.max(0,pane.top);
 return {left,top,width:Math.max(1,right-left),height:Math.max(1,Math.min(pane.bottom,innerHeight)-top)};
}
window.nexusIllustratedPaneBounds=pane2FloatingBounds;
window.learningInfoPopoutAnchor=()=>{
 const bounds=pane2FloatingBounds();let left=bounds.left+bounds.width/2+10,top=bounds.top+8;
 try{const frame=$('material-frame'),view=frame.getBoundingClientRect(),doc=frame.contentDocument;const scale=view.width/(doc.documentElement.clientWidth||view.width);const question=Array.from(doc.querySelectorAll('.problem-question-card,.section-question-card')).find(item=>{const r=item.getBoundingClientRect();return r.width>0&&r.bottom>0&&r.top<doc.documentElement.clientHeight;});if(question){const r=question.getBoundingClientRect();left=view.left+r.right*scale+16;top=Math.max(view.top,view.top+r.top*scale);}else top=Math.max(bounds.top,view.top+8);}catch(e){}
 return {left,top,right:bounds.left+bounds.width-8,bottom:bounds.top+bounds.height-8,minLeft:bounds.left+8};
};
function rightColumnBounds(){
 if(document.documentElement.dataset.nexusEdition==='mobile'&&innerWidth<=700){
  const inset=8,height=window.visualViewport?.height||innerHeight;
  const top=Math.max(inset,Math.min(70,height*.12));
  return {left:inset,top,width:innerWidth-inset*2,height:height-top-inset};
 }
 const pane=pane2FloatingBounds(),view=$('material-content-viewport')?.getBoundingClientRect();
 const card=$('nexus-overview-framing');
 const column=card&&!card.hidden?card.getBoundingClientRect():null;
 const right=Math.min(pane.left+pane.width,view?.width?view.right:pane.left+pane.width);
 const bottom=Math.min(pane.top+pane.height,view?.height?view.bottom:pane.top+pane.height);
 const top=Math.max(pane.top,view?.height?view.top:pane.top);
 const left=column?.width?column.left:(pane.left+right)/2;
 return {left,top,width:Math.max(1,right-left),height:Math.max(1,bottom-top)};
}
window.nexusRightColumnBounds=rightColumnBounds;

function placePopout(panel, _inPane2=false, raise=true){
 if(!panel||panel.id==='materials-dialog'||panel.id==='presentation-lesson-panel')return;
 if(window.dockNexusLessonPopout?.(panel))return;
 if(panel.hasAttribute('data-calculator-tool')){
  dockCalculatorPanel(panel);
  return;
 }
 panel.dataset.freePosition='true';
 if(panel.dataset.userPosition){if(raise)highlightPopout(panel);return;}
 panel.dataset.popoutPlacement='column2';
 panel.dataset.paneDefaultApplied='true';
 if(panel.parentElement!==document.body){
  if(typeof document.body.moveBefore==='function'&&panel.isConnected)document.body.moveBefore(panel,null);
  else document.body.appendChild(panel);
 }
 let bounds=rightColumnBounds();
 if(panel.classList.contains('classroom-image-zoom')&&panel.hasAttribute('data-image-expanded')){
  bounds={left:0,top:0,width:maximizedPreviewWidth(),height:innerHeight};
 }else if(panel.hasAttribute('data-regents-expanded')){
  const frame=$('material-frame').getBoundingClientRect();
  const columnEnd=bounds.left+bounds.width;
  const left=Math.min(frame.left,columnEnd-1);
  bounds={...bounds,left,width:Math.max(1,columnEnd-left)};
 }
 const values={position:'fixed',left:bounds.left+'px',top:bounds.top+'px',right:'auto',bottom:'auto',
  width:bounds.width+'px',height:bounds.height+'px','max-width':bounds.width+'px','max-height':bounds.height+'px',
  'min-width':'0','min-height':'0',margin:'0',transform:'none','box-sizing':'border-box'};
 for(const [key,value] of Object.entries(values)){
  if(panel.style.getPropertyValue(key)!==value||panel.style.getPropertyPriority(key)!=='important')panel.style.setProperty(key,value,'important');
 }
 if(raise)highlightPopout(panel);
}
window.positionNexusColumnPopout=panel=>placePopout(panel,false,false);
function stretchPopoutToPage(panel){placePopout(panel,false);}
function preparePane3Popout(panel){
 if(!panel||panel.id==='materials-dialog'||panel.id==='presentation-lesson-panel'||panel.ownerDocument!==document)return;
 const visible=!panel.hidden&&panel.getClientRects().length&&getComputedStyle(panel).display!=='none'&&getComputedStyle(panel).visibility!=='hidden';
 if(!visible){delete panel.dataset.paneDefaultApplied;return;}
 if(!panel.dataset.paneDefaultApplied)placePopout(panel,false);
}
const SCHOOL_PORTALS={
 teachhub:{label:'TeachHub',url:'https://teachhub.schools.nyc/Home/Index'},
 clever:{label:'Clever',url:'https://clever.com/in/nyc'},
 ilc:{label:'ILC',url:'https://doe1nyc.ilclassroom.com/login'},
 jumprope:{label:'Attendance',url:'https://app.jumpro.pe/login'}
};
function fitSchoolPortalToPane(name){
 const panel=$(name+'-pane');if(!panel||panel.dataset.freePosition==='true')return;
 const pane=$('materials-dialog').getBoundingClientRect(),left=Math.max(0,pane.left),top=0;
 const width=Math.max(0,Math.min(pane.right,innerWidth)-left),height=window.visualViewport?.height||innerHeight;
 for(const [key,value]of Object.entries({left:left+'px',top:top+'px',width:width+'px',height:height+'px','max-width':'100vw','max-height':'100dvh',margin:'0','box-sizing':'border-box'}))panel.style.setProperty(key,value,'important');
}
const attendanceStorageKey='k478-attendance-v1';
let attendanceData={};
try{attendanceData=JSON.parse(localStorage.getItem(attendanceStorageKey)||'{}')||{};}catch(e){}
let attendanceRequest=0;
function attendanceToday(){
 const now=new Date();
 return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
}
function renderAttendance(){
 const panel=$('local-attendance-pane');
 if(!panel)return;
 const period=panel.querySelector('[data-attendance-period]').value;
 const date=panel.querySelector('[data-attendance-date]').value;
 const records=attendanceData[date+'|'+period]||{};
 const rows=panel.querySelector('[data-attendance-rows]');
 rows.replaceChildren();
 const counts={Present:0,Absent:0,Late:0,Unmarked:0};
 for(const name of panel.attendanceNames||[]){
  const status=['Present','Absent','Late'].includes(records[name])?records[name]:'';
  counts[status||'Unmarked']++;
  const row=document.createElement('div');row.className='attendance-row';
  const label=document.createElement('strong');label.textContent=name;
  const options=document.createElement('div');options.className='attendance-options';
  options.setAttribute('role','group');options.setAttribute('aria-label',name+' attendance');
  for(const value of ['Present','Absent','Late']){
   const button=document.createElement('button');button.type='button';button.textContent=value;
   button.dataset.status=value;button.setAttribute('aria-pressed',String(status===value));
   button.addEventListener('click',()=>{
    if(!date)return;
    // Read the latest stored marks before changing this student's record.
    try{attendanceData=JSON.parse(localStorage.getItem(attendanceStorageKey)||'{}')||{};}catch(e){}
    const key=date+'|'+period;
    attendanceData[key] ||= {};
    Object.defineProperty(attendanceData[key],name,{value,writable:true,enumerable:true,configurable:true});
    let saved=true;
    try{localStorage.setItem(attendanceStorageKey,JSON.stringify(attendanceData));}catch(e){saved=false;}
    panel.querySelector('[data-attendance-status]').textContent=saved?'Saved in this browser.':'Could not save. Keep this page open to retain this session’s marks.';
    queueAttendanceCloudMark(date,period,name,value);
    renderAttendance();
   });
   options.append(button);
  }
  row.append(label,options);rows.append(row);
 }
 panel.querySelector('[data-attendance-counts]').textContent=Object.entries(counts).map(([key,value])=>key+' '+value).join(' · ');
}
async function loadAttendanceRoster(){
 const panel=$('local-attendance-pane'),request=++attendanceRequest;
 const period=panel.querySelector('[data-attendance-period]').value;
 const saved=studentResultMemory.periods[period]?.names;
 let names=Array.isArray(saved)&&saved.length?saved.slice():null;
 if(period===studentResultPeriod()){
  const edited=$('student-names-input')?.value.trim();
  if(edited)names=edited.split(/[\n,]+/).map(v=>v.trim()).filter(Boolean);
 }
 const status=panel.querySelector('[data-attendance-status]');
 status.textContent='Loading roster…';
 if(!names){
  try{
   const response=await fetch(driveDownloadUrl(STUDENT_ROSTER_SOURCES[period].url),{cache:'no-store'});
   if(response.ok)names=parseRosterCsv(await response.text());
  }catch(e){}
 }
 if(request!==attendanceRequest)return;
 panel.attendanceNames=[...new Set((names?.length?names:STUDENT_ROSTER_SOURCES[period].fallback||[]).filter(v=>typeof v==='string'&&v.trim()))];
 status.textContent=panel.attendanceNames.length?'Marks save by date and period in this browser.':'No names found. Add names to this period’s selector roster.';
 renderAttendance();
}
function openLocalAttendance(){
 let panel=$('local-attendance-pane');
 if(!panel){
  panel=document.createElement('section');panel.id='local-attendance-pane';panel.className='web-tool-panel';
  panel.setAttribute('aria-label','Class attendance');
  panel.innerHTML='<header class="web-tool-header"><strong style="flex:1">Attendance</strong><button type="button" data-attendance-close aria-label="Close attendance">×</button></header><div class="attendance-body"><div class="attendance-filters"><select data-attendance-period aria-label="Attendance period"></select><input type="date" data-attendance-date aria-label="Attendance date"><button type="button" data-attendance-refresh>Refresh Roster</button></div><p data-attendance-counts aria-live="polite"></p><p data-attendance-status role="status"></p><div data-attendance-rows></div></div>';
  document.body.append(panel);
  installAttendanceGoogleControls(panel);
  const periods=panel.querySelector('[data-attendance-period]');
  for(const [value,source]of Object.entries(STUDENT_ROSTER_SOURCES))periods.add(new Option(source.label,value));
  panel.querySelector('[data-attendance-date]').value=attendanceToday();
  periods.addEventListener('change',loadAttendanceRoster);
  panel.querySelector('[data-attendance-date]').addEventListener('change',renderAttendance);
  panel.querySelector('[data-attendance-refresh]').addEventListener('click',loadAttendanceRoster);
  panel.querySelector('[data-attendance-close]').addEventListener('click',()=>{panel.hidden=true;syncToolPane3();});
  enableFloatingControls(panel,panel.querySelector('.web-tool-header'));
 }
 panel.querySelector('[data-attendance-period]').value=studentResultPeriod();
 panel.hidden=false;placePopout(panel,false);loadAttendanceRoster();updateAttendanceCloudStatus();flushAttendanceCloud();
}
window.addEventListener('storage',event=>{
 if(event.key!==attendanceStorageKey)return;
 try{attendanceData=JSON.parse(event.newValue||'{}')||{};}catch(e){return;}
 renderAttendance();
});

const attendanceCloudStorageKey='k478-attendance-cloud-v1';
let attendanceCloud={url:'',key:'',pending:{},revisions:{},sheetUrl:''};
try{Object.assign(attendanceCloud,JSON.parse(localStorage.getItem(attendanceCloudStorageKey)||'{}'));}catch(e){}
let attendanceCloudBusy=false;
let attendanceEmailBusy=false;
let attendanceCloudMessage='';

function persistAttendanceCloud(){
 try{localStorage.setItem(attendanceCloudStorageKey,JSON.stringify(attendanceCloud));return true;}
 catch(e){attendanceCloudMessage='Could not save the Google queue on this device. Keep this page open.';return false;}
}
function attendanceRecordKey(date,period,name){return JSON.stringify([date,period,name]);}
function queueAttendanceCloudMark(date,period,name,status){
 const recordKey=attendanceRecordKey(date,period,name);
 const revision=Math.max(Date.now(),Number(attendanceCloud.revisions[recordKey]||0)+1);
 attendanceCloud.revisions[recordKey]=revision;
 attendanceCloud.pending[recordKey]={date,period,name,status,revision};
 persistAttendanceCloud();
 attendanceCloudMessage='';
 updateAttendanceCloudStatus();
 flushAttendanceCloud();
}
function updateAttendanceCloudStatus(){
 const panel=$('local-attendance-pane');if(!panel)return;
 const status=panel.querySelector('[data-attendance-cloud-status]');
 if(!status)return;
 const count=Object.keys(attendanceCloud.pending).length;
 status.textContent=attendanceCloudMessage||(!attendanceCloud.url||!attendanceCloud.key?
  'Google saving needs setup. Marks save in this browser.':
  attendanceCloudBusy?'Saving to Google Sheets…':
  count?count+' mark(s) waiting to save to Google Sheets.':'Google Sheets connected. All queued marks saved.');
 const email=panel.querySelector('[data-attendance-email]');
 if(email)email.disabled=attendanceEmailBusy;
 const link=panel.querySelector('[data-attendance-sheet]');
 if(link){link.hidden=!attendanceCloud.sheetUrl;link.href=attendanceCloud.sheetUrl||'#';}
}
function attendanceCloudRequest(action,payload){
 return new Promise((resolve,reject)=>{
  if(!attendanceCloud.url||!attendanceCloud.key){reject(Error('Open Google setup to connect your attendance Sheet.'));return;}
  const id=crypto.randomUUID();
  const frame=document.createElement('iframe');
  frame.name='attendance-'+id;frame.hidden=true;frame.title='Attendance Google save';
  const form=document.createElement('form');
  form.hidden=true;form.method='POST';form.action=attendanceCloud.url;form.target=frame.name;
  for(const [name,value] of Object.entries({id,key:attendanceCloud.key,action,payload:JSON.stringify(payload),origin:location.origin})){
   const field=document.createElement('input');field.type='hidden';field.name=name;field.value=value;form.append(field);
  }
  function finish(error,data){
   clearTimeout(timer);window.removeEventListener('message',receipt);form.remove();frame.remove();
   if(error)reject(error);else resolve(data);
  }
  function receipt(event){
   let host;
   try{host=new URL(event.origin).hostname;}catch(e){return;}
   if(host!=='script.google.com'&&host!=='script.googleusercontent.com'&&!host.endsWith('.googleusercontent.com'))return;
   const data=event.data;
   if(!data||data.kind!=='accessim-attendance-receipt'||data.id!==id)return;
   finish(data.ok?null:Error(data.error||'Google could not save attendance.'),data);
  }
  const timer=setTimeout(()=>finish(Error(action==='email'?
   'Email confirmation did not arrive. Check your inbox before sending again.':
   'Google did not confirm the save. Marks remain queued for retry.')),40000);
  window.addEventListener('message',receipt);
  document.body.append(frame,form);form.submit();
 });
}
async function flushAttendanceCloud(){
 if(attendanceCloudBusy||attendanceEmailBusy||!attendanceCloud.url||!attendanceCloud.key||!navigator.onLine)return;
 const entry=Object.entries(attendanceCloud.pending)[0];if(!entry){updateAttendanceCloudStatus();return;}
 const [recordKey,mark]=entry;
 attendanceCloudBusy=true;updateAttendanceCloudStatus();
 let success=false;
 try{
  const response=await attendanceCloudRequest('save',{date:mark.date,period:mark.period,marks:[mark]});
  if(attendanceCloud.pending[recordKey]?.revision===mark.revision)delete attendanceCloud.pending[recordKey];
  attendanceCloud.sheetUrl=response.sheetUrl||attendanceCloud.sheetUrl;
  attendanceCloudMessage='';persistAttendanceCloud();success=true;
 }catch(e){attendanceCloudMessage=e.message;}
 finally{attendanceCloudBusy=false;updateAttendanceCloudStatus();}
 if(success&&Object.keys(attendanceCloud.pending).length)setTimeout(flushAttendanceCloud,100);
}
function selectedAttendanceSnapshot(){
 const panel=$('local-attendance-pane');
 const date=panel.querySelector('[data-attendance-date]').value;
 const period=panel.querySelector('[data-attendance-period]').value;
 const records=attendanceData[date+'|'+period]||{};
 return {date,period,marks:(panel.attendanceNames||[]).map(name=>({
  name,status:records[name]||'Unmarked',
  revision:attendanceCloud.revisions[attendanceRecordKey(date,period,name)]||Date.now()
 }))};
}
function syncSelectedAttendance(){
 const snapshot=selectedAttendanceSnapshot();
 for(const mark of snapshot.marks){
  if(mark.status!=='Unmarked')queueAttendanceCloudMark(snapshot.date,snapshot.period,mark.name,mark.status);
 }
 flushAttendanceCloud();
}
async function emailAttendanceSummary(){
 if(attendanceEmailBusy)return;
 if(!attendanceCloud.url||!attendanceCloud.key){attendanceCloudMessage='Open Google setup before emailing.';updateAttendanceCloudStatus();return;}
 const snapshot=selectedAttendanceSnapshot();
 if(!snapshot.date||!snapshot.marks.length){attendanceCloudMessage='Choose a date and load a roster first.';updateAttendanceCloudStatus();return;}
 attendanceEmailBusy=true;attendanceCloudMessage='Sending summary to adelmundo@nycdoe.onmicrosoft.com…';updateAttendanceCloudStatus();
 try{
  const response=await attendanceCloudRequest('email',snapshot);
  attendanceCloud.sheetUrl=response.sheetUrl||attendanceCloud.sheetUrl;
  persistAttendanceCloud();attendanceCloudMessage='Email summary sent to adelmundo@nycdoe.onmicrosoft.com.';
 }catch(e){attendanceCloudMessage=e.message;}
 finally{attendanceEmailBusy=false;updateAttendanceCloudStatus();}
}
function installAttendanceGoogleControls(panel){
 const controls=document.createElement('div');controls.className='attendance-google-controls';
 controls.innerHTML='<div class="attendance-google-actions"><button type="button" data-attendance-sync>Save to Sheets</button><button type="button" data-attendance-email>Email Summary</button><a data-attendance-sheet hidden target="_blank" rel="noopener noreferrer">Open Sheet ↗</a></div><p data-attendance-cloud-status role="status"></p><details class="attendance-google-setup"><summary>Google setup</summary><p>One-time setup is included in Attendance_Google_Setup.zip. Use your DOE Google account. Summaries go to adelmundo@nycdoe.onmicrosoft.com.</p><label>Apps Script web app URL<input data-attendance-url type="url" placeholder="https://script.google.com/macros/s/…/exec"></label><label>Private connection key<input data-attendance-key type="password" autocomplete="off"></label><button type="button" data-attendance-connect>Connect &amp; Test</button><p>Keep the private key on this device. Google saves begin after the connection succeeds.</p></details>';
 panel.querySelector('.attendance-filters').after(controls);
 const actions=controls.querySelector('.attendance-google-actions');
 actions.setAttribute('aria-label','Submit attendance');
 panel.querySelector('.attendance-body').before(actions);

 const url=controls.querySelector('[data-attendance-url]'),key=controls.querySelector('[data-attendance-key]');
 url.value=attendanceCloud.url;key.value=attendanceCloud.key;
 panel.querySelector('[data-attendance-sync]').addEventListener('click',syncSelectedAttendance);
 panel.querySelector('[data-attendance-email]').addEventListener('click',emailAttendanceSummary);
 controls.querySelector('[data-attendance-connect]').addEventListener('click',async event=>{
  const value=url.value.trim();
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(value)||key.value.trim().length<32){
   attendanceCloudMessage='Enter the deployed web app URL and private connection key from setup.';updateAttendanceCloudStatus();return;
  }
  event.target.disabled=true;
  attendanceCloud.url=value;attendanceCloud.key=key.value.trim();persistAttendanceCloud();
  attendanceCloudMessage='Testing Google connection…';updateAttendanceCloudStatus();
  try{
   const result=await attendanceCloudRequest('ping',{});
   attendanceCloud.sheetUrl=result.sheetUrl;persistAttendanceCloud();
   attendanceCloudMessage='Google connected. Use Save to Sheets to upload existing marks.';
   controls.querySelector('details').open=false;
  }catch(e){attendanceCloudMessage=e.message;}
  finally{event.target.disabled=false;updateAttendanceCloudStatus();flushAttendanceCloud();}
 });
 updateAttendanceCloudStatus();
}
window.addEventListener('online',()=>{attendanceCloudMessage='';flushAttendanceCloud();});
setInterval(flushAttendanceCloud,30000);

function openSchoolPortal(name){
 if(name==='jumprope'){openLocalAttendance();return;}
 const config=SCHOOL_PORTALS[name];if(!config)return;
 if(config.external){window.open(config.url,'_blank','noopener,noreferrer');return;}
 let panel=$(name+'-pane');
 if(!panel){
  panel=document.createElement('section');panel.id=name+'-pane';panel.className='web-tool-panel school-portal-panel';panel.setAttribute('role','region');panel.setAttribute('aria-label',config.label);
  const header=document.createElement('div');header.className='web-tool-header';
  const title=document.createElement('strong');title.textContent=config.label;title.style.flex='1';
  const external=document.createElement('a');external.href=config.url;external.target='_blank';external.rel='noopener noreferrer';external.textContent='Open in tab ↗';external.title='Open '+config.label+' in a browser tab';
  const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Close '+config.label);
  close.addEventListener('click',()=>{panel.hidden=true;$('open-'+name).setAttribute('aria-expanded','false');$('open-'+name).focus();});
  header.append(title,external,close);
  const help=document.createElement('p');help.className='web-tool-help';help.textContent='If the sign-in page cannot display here, use Open in tab.';
  const frame=document.createElement('iframe');frame.title=config.label;frame.src=config.url;
  if(name==='jumprope'){
   help.textContent='Use your DOE Google account. If sign-in is blocked here, choose Open in tab, sign in, then return and reload this pane.';
   frame.allow='identity-credentials-get';
   const reload=document.createElement('button');
   reload.type='button';reload.textContent='Reload';
   reload.addEventListener('click',()=>{frame.src=config.url;});
   header.insertBefore(reload,close);
  }
  panel.append(header,help,frame);document.body.appendChild(panel);enableFloatingControls(panel,header);
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(!panel.hidden)fitSchoolPortalToPane(name);}).observe($('materials-dialog'));
  window.addEventListener('resize',()=>{if(!panel.hidden)fitSchoolPortalToPane(name);});
 }
 if(panel.hidden||panel.dataset.freePosition!=='true'){delete panel.dataset.freePosition;fitSchoolPortalToPane(name);}
 panel.hidden=false;placePopout(panel,false);$('open-'+name).setAttribute('aria-expanded','true');
}
function openTeachHub(){openSchoolPortal('teachhub');}
// Published custom shoutout content; Google Sites itself disallows external framing.
const CLASS_SHOUTOUT_PAGE_DOC = NEXUS_LESSON_CONTENT.CLASS_SHOUTOUT_PAGE_DOC;
function installClassShoutout(){
 const rail=$('presentation-toolbar');if(!rail||$('open-class-shoutout'))return;
 const style=document.createElement('style');style.textContent='#open-class-shoutout{font-size:28px!important;line-height:1!important;min-height:44px;cursor:pointer}#class-shoutout-pane{display:flex;flex-direction:column;min-height:0;overflow:hidden;background:#fff;color:#173c4c}#class-shoutout-pane[hidden]{display:none!important}#class-shoutout-pane>.web-tool-header{flex-wrap:wrap}.class-shoutout-body{display:flex;flex:1;min-height:0;flex-direction:column;overflow:hidden;padding:0;background:#fff}.class-shoutout-page{display:block;flex:1;width:100%;height:100%;min-height:0;border:0}';document.head.append(style);
 const button=document.createElement('button');button.id='open-class-shoutout';button.type='button';button.textContent='📣';button.title='Class Shoutouts';button.setAttribute('aria-label','Class Shoutouts');button.setAttribute('aria-controls','class-shoutout-pane');button.setAttribute('aria-expanded','false');rail.appendChild(button);
 button.setAttribute('aria-haspopup','dialog');
 let panel=null,resetBirthdays;
 const lock=document.createElement('dialog');
 lock.className='class-shoutout-lock';
 lock.setAttribute('aria-labelledby','class-shoutout-lock-title');
 lock.innerHTML=`
  <style>
   .class-shoutout-lock{box-sizing:border-box;width:min(22rem,calc(100% - 32px));max-height:calc(100% - 32px);margin:auto;padding:20px;border:1px solid #91b7c0;border-radius:10px;background:#fff;color:#173451;font:16px/1.4 system-ui,sans-serif}
   .class-shoutout-lock::backdrop{background:#102b4566}
   .class-shoutout-lock h2{margin:0 0 12px;font-size:1.2rem}
   .class-shoutout-lock label{display:block;margin-bottom:5px}
   .class-shoutout-lock input{box-sizing:border-box;width:100%;min-height:44px;padding:8px;border:1px solid #739da8;border-radius:5px;color:inherit;background:#fff;font:inherit}
   .class-shoutout-lock [role="alert"]{margin:8px 0 0;color:#a32727}
   .class-shoutout-lock footer{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
   .class-shoutout-lock button{min-height:44px;padding:6px 14px;border:1px solid #739da8;border-radius:5px;background:#eaf6fa;color:#173451;font:inherit;cursor:pointer}
   .class-shoutout-lock button[type="submit"]{background:#173451;color:#fff}
  </style>
  <form>
   <h2 id="class-shoutout-lock-title">Unlock Shout Out</h2>
   <label for="class-shoutout-code">Access code</label>
   <input id="class-shoutout-code" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-describedby="class-shoutout-code-error" autofocus>
   <p id="class-shoutout-code-error" role="alert" hidden></p>
   <footer><button type="button">Cancel</button><button type="submit">Unlock</button></footer>
  </form>`;
 const form=lock.querySelector('form');
 const code=form.querySelector('input');
 const error=form.querySelector('[role="alert"]');
 const unlock=form.querySelector('button[type="submit"]');
 form.querySelector('button[type="button"]').onclick=()=>lock.close();
 lock.addEventListener('keydown',event=>{if(event.key==='Escape')event.stopPropagation();});
 lock.addEventListener('close',()=>{
  code.value='';
  if(!panel||panel.hidden)button.focus({preventScroll:true});
 });
 button.addEventListener('click',()=>{
  if(panel&&!panel.hidden){panel.querySelector('[data-shoutout=close]').focus();return;}
  if(lock.open)return;
  error.hidden=true;
  error.textContent='';
  code.removeAttribute('aria-invalid');
  lock.showModal();
 });
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(unlock.disabled)return;
  unlock.disabled=true;
  let verified=false;
  let message='Incorrect code. Try again.';
  try{
   if(/^\d{4}$/.test(code.value)){
    // The static site uses this prompt as a classroom screen lock.
    const bytes=new TextEncoder().encode('nexus-class-shoutouts|'+code.value);
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    const hex=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
    verified=hex==='fddc3aaa3f8bd5cb41273b794ae66221a1435015c34a35501765ea523e764a55';
   }
  }catch{
   message='The code check is unavailable. Reopen Shout Out on the secure site.';
  }finally{
   unlock.disabled=false;
  }
  if(!lock.open)return;
  if(!verified){
   code.value='';
   code.setAttribute('aria-invalid','true');
   error.textContent=message;
   error.hidden=false;
   code.focus();
   return;
  }
  lock.close();
  openShoutouts();
 });
 document.body.append(lock);
 function openShoutouts(){
  if(!panel){
   panel=document.createElement('section');panel.id='class-shoutout-pane';panel.setAttribute('aria-label','Class shoutout');
   panel.innerHTML='<header class="web-tool-header"><strong style="flex:1">📣 Shoutout <small style="font-size:11px;font-weight:400">· Drag here to move</small></strong><a class="shoutout-pop-out" href="https://sites.google.com/view/14k478/Ryan" target="_blank" rel="noopener noreferrer" title="Open the live Ryan page separately" style="padding:7px 9px;border:2px solid #64d4c3;border-radius:5px;font:700 14px Arial;text-decoration:none">Pop Out ↗</a><button type="button" data-shoutout="close" aria-label="Close shoutout">×</button></header><div class="class-shoutout-body"><iframe class="class-shoutout-page" title="Ryan shoutout page" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"></iframe></div>';
   document.body.append(panel);panel.querySelector('iframe').srcdoc=CLASS_SHOUTOUT_PAGE_DOC;
   resetBirthdays=window.mountNexusBirthdayShoutouts?.(panel,periods.map(period=>period[0]));
   panel.querySelector('[data-shoutout=close]').addEventListener('click',()=>{panel.hidden=true;button.setAttribute('aria-expanded','false');syncToolPane3();button.focus();});
   enableFloatingControls(panel,panel.querySelector('header'));
   const placement=panel.querySelector('.popout-placement-toggle');
   if(placement){placement.style.setProperty('background','#ffcf4b');placement.style.setProperty('font-weight','700');panel.querySelector('header').insertBefore(placement,panel.querySelector('[data-shoutout=close]'));}
  }
  const clock=window.nexusMorningClock;
  resetBirthdays?.(clock && state(clock.day,clock.seconds).current?.[0]);
  panel.hidden=false;placePopout(panel,false);button.setAttribute('aria-expanded','true');
  panel.querySelector('[data-shoutout=close]').focus({preventScroll:true});
 }
}


function installTeachHubTab(){
 const flow=$('lesson-flow-pane');if(!flow)return;
 let rail=$('school-portal-tabs');if(!rail){rail=document.createElement('div');rail.id='school-portal-tabs';rail.setAttribute('aria-label','School portals');const rows=$('rows');if(rows?.parentElement===flow)rows.insertAdjacentElement('afterend',rail);else flow.appendChild(rail);}
 for(const [name,config]of Object.entries(SCHOOL_PORTALS)){
  let tab=$('open-'+name);if(!tab){tab=document.createElement('button');tab.id='open-'+name;tab.type='button';tab.textContent=config.label+' ↗';tab.setAttribute('aria-controls',name+'-pane');tab.setAttribute('aria-expanded','false');tab.addEventListener('click',()=>openSchoolPortal(name));}
  if(config.external){tab.removeAttribute('aria-controls');tab.removeAttribute('aria-expanded');tab.title='Open JumpRope attendance · sign in with DOE Google';}
  tab.className='school-portal-tab';rail.appendChild(tab);
 }
}
function openBrowserPopout(){
 let panel=$('browser-tool-pane');
 if(!panel){
  panel=document.createElement('section');
  panel.id='browser-tool-pane';
  panel.className='web-tool-panel';
  panel.setAttribute('aria-label','Browser');
  panel.innerHTML=`<header class="web-tool-header">
   <strong>Browser</strong><button type="button" data-close aria-label="Close browser">×</button>
  </header>
  <form class="web-tool-address">
   <input type="text" inputmode="url" aria-label="Web address" placeholder="Enter a web address" autocomplete="off" autocapitalize="none" spellcheck="false">
   <button type="submit">Go</button>
   <button type="button" data-reload aria-label="Reload page" title="Reload page">↻</button>
   <a target="_blank" rel="noopener noreferrer" title="Open in a regular browser tab" aria-label="Open in a regular browser tab">↗</a>
  </form>
  <p class="web-tool-help">If a website does not display here, use ↗ to open it in a regular tab.</p>
  <p class="web-tool-help" role="status"></p>
  <iframe title="Web page" allowfullscreen></iframe>`;
  const launch=$('open-browser');
  const address=panel.querySelector('input'),frame=panel.querySelector('iframe');
  const external=panel.querySelector('a'),error=panel.querySelector('[role="status"]');
  const navigate=value=>{
   try{
    const url=browserAddress(value);
    address.value=frame.src=external.href=url;
    error.textContent='';
   }catch(e){error.textContent=e.message;address.focus();}
  };
  panel.querySelector('form').addEventListener('submit',event=>{event.preventDefault();navigate(address.value);});
  panel.querySelector('[data-reload]').addEventListener('click',()=>navigate(address.value));
  panel.querySelector('[data-close]').addEventListener('click',()=>{
   panel.remove();
   launch.setAttribute('aria-expanded','false');
   launch.focus({preventScroll:true});
  });
  frame.addEventListener('load',()=>{
   try{
    const current=frame.contentWindow.location.href;
    if(current&&current!=='about:blank')address.value=external.href=current;
   }catch(e){/* Cross-origin pages retain the entered destination. */}
  });
  const host=$('nexus-overview-framing')||document.body;
  host.append(panel);
  window.dockNexusLessonPopout?.(panel);
  navigate(selectedLesson?.url||AUTO_SETTINGS[key()]?.lesson||'https://accessim.org/hs');
  launch.setAttribute('aria-expanded','true');
 }
 window.revealNexusLessonPopout?.(panel);
}
$('open-browser').setAttribute('aria-controls','browser-tool-pane');
$('open-browser').setAttribute('aria-expanded','false');
$('open-browser').addEventListener('click',openBrowserPopout);
function openOriginalTeacherGuide(lesson,id){
 const pdf=TEACHER_GUIDE_PDF_MAP[id];
 const saved=settings(id);
 // Preserve the lesson's exact section slug from the catalog URL; do not guess section letters.
 const lessonPage=lesson.url||saved.lesson||AUTO_SETTINGS[id]?.lesson||'';
 let teacherPage='';
 try{const u=new URL(lessonPage);if(isAccessIMURL(u.href)){u.searchParams.set('a','teacher');u.pathname=u.pathname.replace(/\/$/,'')+'/preparation';teacherPage=u.href;}}catch(e){}
 const target=pdf||teacherPage||(isAccessIMURL(saved.preparation||'')?saved.preparation:'');
 if(!target){alert('No AccessIM teacher lesson page is available for this lesson.');return;}
 // Open the original page/PDF in its own tab so the browser's native PDF print works.
 const popup=window.open(target,'_blank');
 if(!popup){alert('Please allow pop-ups for Lesson Flow, then try again.');return;}
 try{popup.focus();}catch(e){}
}
const DELIVERY_ROUTINE_MODELING = {
 'Notice and Wonder':'Point to one detail in the activity and model turning an observation into a mathematical question',
 'Math Talk':'Think aloud through a short mental calculation and explain why you chose that strategy',
 'Which One Doesn’t Belong?':'Choose one item and model justifying the choice with a mathematical property',
 'Think Pair Share':'Model a brief explanation a student could share with a partner',
 mlr1:'Share a brief first draft and demonstrate how a partner’s question can lead to a more precise revision',
 mlr2:'Record a student phrase or sketch where everyone can see it and connect it to the mathematical language students need',
 mlr3:'Model how to identify an unclear step and ask what evidence would make it valid',
 mlr4:'Demonstrate how to ask a partner for one missing piece of information and explain why you need it',
 mlr5:'Think aloud while turning one detail from the context into a mathematical question',
 mlr6:'Model the three reads by focusing first on the situation, then on the quantities, and finally on the question',
 mlr7:'Put two approaches side by side and show where the same quantity or relationship appears in each',
 mlr8:'Model explaining a decision and restating or pressing for a partner’s reasoning using a sentence frame'
};

const DELIVERY_OTHER_ROUTINES = {
 '5 Practices':['Anticipate likely strategies and monitor students as they work', 'Select and sequence student solutions, then connect them to the objective.'],
 'Analyze It':['Model how to check one claim or step against the information in the task', 'Ask students to use evidence to explain which parts of the reasoning are valid or need revision.'],
 'Aspects of Mathematical Modeling':['Model how to name one assumption or identify a relevant quantity in the situation', 'Ask students to explain how their choices affect the model and whether its result makes sense in context.'],
 'Card Sort':['Place one card and explain the mathematical feature that supports its placement', 'Have students justify their categories and use a disputed placement to clarify the defining features.'],
 'Construct It':['Demonstrate the first construction step and explain what it preserves or guarantees', 'Have students compare constructions and justify how each meets the conditions.'],
 'Draw It':['Sketch and label one feature from the task, explaining what it represents', 'Ask students to use their diagrams to explain a relationship they need for the task.'],
 'Extend It':['Model how to vary one condition or try a new case using the same idea', 'Have students explain what still holds and where the original reasoning needs to change.'],
 'Fit It':['Show how to try one candidate and check it against a condition in the task', 'Have students justify how their chosen fit satisfies the relevant conditions.'],
 'Graph It':['Model how to place and interpret one point from the task on labeled axes', 'Have students use the graph to explain the relationship it represents.'],
 'Poll the Class':['Pose the activity question and collect an initial response from each student', 'Invite students with different responses to explain their reasoning, then clarify what the responses show about the objective.'],
 'Take Turns':['Model one turn that includes both a decision and the reason for it', 'Have partners alternate moves, check each other’s reasoning, and share a decision that helped them solve the task.'],
 'Which Three Go Together?':['Model how to name a shared feature that could link three items', 'Have students justify their groupings and compare the mathematical properties behind different choices.']
};

function deliveryRoutineNarration(routine,customDemonstration){
 if(!routine)return customDemonstration;
 const code=routine.match(/^MLR\d+/i)?.[0].toLowerCase();
 const details=INSTRUCTIONAL_ROUTINES[code]||Object.values(INSTRUCTIONAL_ROUTINES).find(item=>item.name===routine);
 const [modeling,synthesis]=DELIVERY_OTHER_ROUTINES[routine]||[];
 const model=DELIVERY_ROUTINE_MODELING[code||routine]||modeling;
 const demonstration=customDemonstration||(model?model+'.':'Model the first move of the routine with the activity prompt.');
 const studentDirections=details?.steps?'Give students these directions. “'+details.steps+'”':'';
 const debrief=synthesis||details?.synthesis||'Use students’ work to explain the mathematics behind their decisions.';
 return ['Use '+routine+'.',demonstration,studentDirections,debrief,'Connect what students did in the routine to the lesson objective. Ask them to carry that reasoning into Practice & Apply.'].filter(Boolean).join(' ');
}

// Word's HTML import part retains the selected plan's headings, tables and styling.
function lessonPlanWordPackage(html){
 const files={
  '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="html" ContentType="text/html"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  '_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  'word/document.xml':'<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body><w:altChunk r:id="planHtml"/><w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="936" w:right="936" w:bottom="936" w:left="936"/></w:sectPr></w:body></w:document>',
  'word/_rels/document.xml.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="planHtml" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/aFChunk" Target="lesson.html"/></Relationships>',
  'word/lesson.html':html
 };
 const encoder=new TextEncoder(),chunks=[],directory=[];let offset=0;
 const crc32=data=>{let crc=0xffffffff;for(const byte of data){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;};
 const header=(length,fields)=>{const data=new Uint8Array(length),view=new DataView(data.buffer);for(const [position,value,size]of fields)size===2?view.setUint16(position,value,true):view.setUint32(position,value,true);return data;};
 for(const [path,content]of Object.entries(files)){
  const name=encoder.encode(path),data=encoder.encode(content),crc=crc32(data);
  const local=header(30,[[0,0x04034b50,4],[4,20,2],[6,0x800,2],[14,crc,4],[18,data.length,4],[22,data.length,4],[26,name.length,2]]);
  chunks.push(local,name,data);
  const central=header(46,[[0,0x02014b50,4],[4,20,2],[6,20,2],[8,0x800,2],[16,crc,4],[20,data.length,4],[24,data.length,4],[28,name.length,2],[42,offset,4]]);
  directory.push(central,name);offset+=local.length+name.length+data.length;
 }
 const directorySize=directory.reduce((sum,part)=>sum+part.length,0),count=Object.keys(files).length;
 const end=header(22,[[0,0x06054b50,4],[8,count,2],[10,count,2],[12,directorySize,4],[16,offset,4]]);
 return new Blob([...chunks,...directory,end],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
function downloadLessonPlanWord(doc,title){
 doc.querySelectorAll('.no-print,script').forEach(el=>el.remove());
 doc.querySelectorAll('img[src]').forEach(img=>{const src=img.getAttribute('src');if(src&&!/^(data:|https?:)/i.test(src))img.setAttribute('src',new URL(src,location.href).href);});
 const blob=lessonPlanWordPackage('<!DOCTYPE html>\n'+doc.documentElement.outerHTML);
 const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=title.replace(/[^a-z0-9 _-]/gi,'').trim()+'.docx';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}

function printLessonPlan(){
 if(!selectedLesson)return;
 const old=document.getElementById('nexus-print-center');if(old){old.remove();return;}
 const d=document.createElement('dialog');d.id='nexus-print-center';d.style.cssText='width:min(850px,92vw);max-height:88vh;overflow:auto;background:white;color:#173451;border:1px solid #8bbdb5;border-radius:12px;padding:14px;font:15px Arial';
 const make=(tag,text,parent=d)=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e;};
 make('style','#nexus-print-center .nexus-print-compact-options{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px 12px;margin:8px 0!important}#nexus-print-center .nexus-print-compact-options label{display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:8px!important;padding:4px 6px!important;margin:0!important;min-height:26px!important}#nexus-print-center input[type=checkbox]{display:inline-block!important;width:17px!important;height:17px!important;min-width:17px!important;flex:0 0 17px!important;margin:0 6px 0 0!important}#nexus-print-center h2,#nexus-print-center h3{margin:8px 0!important}@media(max-width:480px){#nexus-print-center .nexus-print-compact-options{grid-template-columns:1fr}}');make('h2','Print Lesson Plan');const printIntro=make('p','To print the original without changes, click Original Lesson Plan. To customize your lesson plan, adjust the entries below, then choose Preview / Print / Save PDF or Download Word.');
 const section=(title)=>{const group=make('fieldset','');group.className='nexus-print-section';make('legend',title,group);return group;};
 const heading=section('Heading');
 const names=make('div','',heading);names.className='nexus-print-fields';
 let controls=make('div','',heading);controls.className='nexus-print-compact-options';const entries=[];const check=(label,value,def=true,parent=controls)=>{const l=make('label','',parent);l.style.cssText='display:block;padding:6px';const c=document.createElement('input');c.type='checkbox';c.checked=def;l.append(c,document.createTextNode(' '+label));entries.push({label,value,c});return c;};
 const text=id=>$(id)?.textContent.trim()||'';
 const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const teacherLabel=make('label','Teacher name (optional)',names);teacherLabel.style.cssText='display:block;margin:12px 0';const teacher=document.createElement('input');teacher.type='text';teacher.placeholder='Enter teacher name';teacher.style.cssText='display:block;width:100%;padding:8px;box-sizing:border-box';teacherLabel.append(teacher);try{teacher.value=localStorage.getItem('nexus-print-teacher-name')||'';}catch(e){}teacher.addEventListener('input',()=>{try{localStorage.setItem('nexus-print-teacher-name',teacher.value);}catch(e){}});const includeTeacher=check('Teacher name','',true);
 const coTeacherLabel=make('label','Co-Teacher name (optional)',names);
 coTeacherLabel.style.cssText=teacherLabel.style.cssText;
 const coTeacher=make('input','',coTeacherLabel);
 coTeacher.type='text';
 coTeacher.placeholder='Enter co-teacher name';
 coTeacher.style.cssText=teacher.style.cssText;
 try{coTeacher.value=localStorage.getItem('nexus-print-co-teacher-name')||'';}catch(e){}
 coTeacher.addEventListener('input',()=>{try{localStorage.setItem('nexus-print-co-teacher-name',coTeacher.value);}catch(e){}});

 const includeCoTeacher=check('Co-Teacher name','',true);
 const date=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',dateStyle:'full'}).format(new Date());
 check('Date',escape(date));
 const periodFields=make('div','',heading);
 periodFields.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:8px;margin:12px 0';
 const periodSelect=make('select','',make('label','Nexus bell schedule',periodFields));
 const printPeriod=make('input','',make('label','Period / time (editable)',periodFields));
 for(const field of [periodSelect,printPeriod])field.style.cssText='display:block;width:100%;padding:8px;box-sizing:border-box';
 periodSelect.add(new Option('Custom period or time',''));
 for(const [label,start,end] of periods){
  const value=label+' ('+timeLabel(start)+' – '+timeLabel(end)+')';
  periodSelect.add(new Option(value,value));
 }
 printPeriod.type='text';
 printPeriod.placeholder='Enter a period, time, or time range';
 printPeriod.value=text('next-period-countdown').replace(/^Next\s+/i,'');
 const syncPeriodSelect=()=>{
  periodSelect.value=Array.from(periodSelect.options).some(option=>option.value===printPeriod.value.trim())?printPeriod.value.trim():'';
 };
 syncPeriodSelect();
 periodSelect.addEventListener('change',()=>{
  if(periodSelect.value)printPeriod.value=periodSelect.value;
  else printPeriod.focus();
 });
 printPeriod.addEventListener('input',syncPeriodSelect);
 heading.insertBefore(periodFields,controls);
 const includePeriod=check('Period / time','');
 for(const label of ['Course','Unit','Lesson'])check(label,'');
 const selection=section('Lesson Selection');
 const lessonFields=make('div','',selection);lessonFields.className='nexus-print-fields';
 const [printCourse,printUnit,printLesson]=['Course','Unit','Lesson'].map(label=>{
  const select=make('select','',make('label',label,lessonFields));
  select.setAttribute('aria-label',label);
  select.style.cssText=periodSelect.style.cssText;
  return select;
 });
 for(const course of ['Algebra 1','Algebra 2','Geometry']){
  printCourse.add(option(course,course));
 }
 const classroomLesson=key();
 const [currentCourse,currentUnit,currentLesson]=classroomLesson.split('|');
 const selectedUnit=()=>CATALOG[printCourse.value].find(unit=>String(unit.number)===printUnit.value);
 const populateLessons=(number)=>{
  printLesson.replaceChildren(...selectedUnit().lessons.map(lesson=>option(lesson.number,lesson.number+'. '+lesson.title)));
  if([...printLesson.options].some(o=>o.value===number))printLesson.value=number;
 };
 const populateUnits=(unitNumber,lessonNumber)=>{
  printUnit.replaceChildren(...CATALOG[printCourse.value].map(unit=>option(unit.number,'Unit '+unit.number+' · '+unit.title)));
  if([...printUnit.options].some(o=>o.value===unitNumber))printUnit.value=unitNumber;
  populateLessons(lessonNumber);
 };
 printCourse.value=currentCourse;
 populateUnits(currentUnit,currentLesson);
 const bodyOptions=section('Lesson Plan Body');
 controls=make('div','',bodyOptions);controls.className='nexus-print-compact-options';
 check('Objective','');
 check('Standards','');
 check('Essential Questions','',false);
 check('Enduring Understanding','',false);
 const includeDelivery=check('Lesson Delivery','',false);
 const deliveryOptions=make('div','',bodyOptions);deliveryOptions.className='nexus-print-fields';
 const deliveryRoutine=make('fieldset','',deliveryOptions);make('legend','Delivery routines · select one or more',deliveryRoutine);
 const routineDemo=make('textarea','',make('label','Routine demonstration (optional)',deliveryOptions));
 routineDemo.rows=2;routineDemo.placeholder='Override how you will model the selected routine.';
 for(const field of [deliveryRoutine,routineDemo])field.style.cssText='display:block;width:100%;padding:6px';
 const syncDeliveryOptions=()=>{deliveryOptions.hidden=!includeDelivery.checked;};
 includeDelivery.addEventListener('change',syncDeliveryOptions);
 syncDeliveryOptions();
 const includeRoutines=check('Instructional Routines','');
 const includeSequence=check('Nexus instructional sequence',phases.map(p=>'<p>'+escape(p[0])+' · '+(p[2]-p[1])+' min</p>').join(''),false);
 const problems=[];let summaryDoc,plan;const guideFields=['Goals','Learning Targets','Lesson Narrative','Required Materials','Required Preparation','Student Facing Learning Goals','Activity Narrative','Launch','Activity Synthesis','Access for English Language Learners','Access for Students with Disabilities','Lesson Synthesis','Responding to Student Thinking']; const guideInputs=[]; const guideBox=make('details','',bodyOptions);guideBox.className='nexus-print-guide';
 make('summary','Additional Teacher Guide text',guideBox);
 for(const name of guideFields){
  const field=make('div','',guideBox);field.className='nexus-print-guide-field';
  const c=check(name,'',true,field);
  const t=make('textarea','',field);t.setAttribute('aria-label',name+' text');t.placeholder='Paste Teacher Guide text';t.style.cssText='display:block;width:100%;min-height:48px';guideInputs.push({name,c,t});} const tasks=check('Student Task Statements','',true); const summary=check('Lesson Summary','',true);
 const activities=section('Activities & Practice');const list=make('div','',activities);const groups={};const group=(section)=>{if(groups[section])return groups[section];const wrap=make('div','',list);const label=make('label','',wrap);label.style.cssText='display:flex;align-items:center;font-weight:bold;margin:6px 0';const master=document.createElement('input');master.type='checkbox';master.checked=true;label.append(master,document.createTextNode(({lesson:'Lesson activities',practice:'All practice problems',cooldown:'Cool Down'})[section]));const grid=make('div','',wrap);grid.className='nexus-print-compact-options';const g={grid,master,items:[]};g.sync=()=>{master.checked=g.items.every(c=>c.checked);master.indeterminate=!master.checked&&g.items.some(c=>c.checked);};master.onchange=()=>{g.items.forEach(c=>c.checked=master.checked);g.sync();};return groups[section]=g;};
 function refreshPrintLesson(){
  const course=printCourse.value,unit=selectedUnit();
  const lesson=unit.lessons.find(item=>String(item.number)===printLesson.value);
  const id=[course,unit.number,lesson.number].join('|');
  const isClassroomLesson=id===classroomLesson&&id===key();
  const assessment=isClassroomLesson&&classMode.mode==='assessment';
  const {question,understanding}=lessonConceptualFocus(id,lesson.title);
  plan={id,course,lesson,question,understanding,objective:isClassroomLesson?text('objective-text'):lessonObjectiveFor(id)};
  const categories=assessment?window.getCurrentLessonStandards().categories:lessonStandardsCategories(id);
  const standards=Object.entries(categories).filter(([,codes])=>codes.length).map(([cat,codes])=>
   '<p><b>'+escape(cat)+'</b>: '+codes.map(code=>escape(code)+' — '+escape(typeof STANDARD_DESCRIPTIONS!=='undefined'?STANDARD_DESCRIPTIONS[code]||'':'')).join('<br>')+'</p>'
  ).join('');
  const routines=ACCESSIM_LESSON_ROUTINES[illustratedLessonKey(id)];
  const choices=assessment?[]:(routines||[]);
  const priorRoutines=new Set([...deliveryRoutine.querySelectorAll('input:checked')].map(input=>input.value));
  deliveryRoutine.replaceChildren();make('legend','Delivery routines · select one or more',deliveryRoutine);
  if(!choices.length)make('p','No delivery routines listed for this lesson.',deliveryRoutine);
  for(const routine of choices){const label=make('label','',deliveryRoutine);label.style.cssText='display:flex;align-items:center;gap:8px;margin:6px 0';const input=make('input','',label);input.type='checkbox';input.value=routine;input.checked=priorRoutines.has(routine)||choices.length===1;label.append(document.createTextNode(routine));}
  const routineSection=document.createElement('div');
  if(assessment)routineSection.textContent='Independent Work';
  else appendRoutineList(routineSection,routines);
  const fields={
   Course:escape(course),
   Unit:escape(printUnit.selectedOptions[0].label),
   Lesson:escape(printLesson.selectedOptions[0].label),
   Standards:standards,
   'Essential Questions':escape(question),
   'Enduring Understanding':escape(understanding),
   'Instructional Routines':routineSection.innerHTML
  };
  for(const entry of entries){
   if(Object.hasOwn(fields,entry.label))entry.value=fields[entry.label];
  }
  const record=CONTENT_ONLY[lessonContentKey(id)]||{};
  summaryDoc=new DOMParser().parseFromString(typeof record.summary==='string'?record.summary:'','text/html');
  summaryDoc.querySelectorAll('script,button,iframe,style,form,.teacher-answers').forEach(node=>node.remove());
  list.replaceChildren();
  problems.length=0;
  for(const section of Object.keys(groups))delete groups[section];
  if(assessment)make('p','Assessment questions are not automatically imported. Add authorized questions below.',list);
  else for(const [section,selector] of [['lesson','.im-c-card--lesson[id^="activity-"]'],['practice','.im-c-card--problem'],['cooldown','.native-cooldown']]){if(typeof record[section]!=='string')continue;const doc=new DOMParser().parseFromString(record[section],'text/html');for(const [i,node] of [...doc.querySelectorAll(selector)].entries()){const title=node.querySelector('h3,h2')?.textContent.trim()||section+' '+(i+1);const g=group(section);const l=make('label','',g.grid);const c=document.createElement('input');c.type='checkbox';c.checked=true;g.items.push(c);c.onchange=g.sync;const actual=node.querySelector('.im-c-card__heading, .im-c-card__title, h4')?.textContent.trim();const display=actual&&actual!==title?title+' — '+actual:title+(section==='lesson'&&/^Activity$/i.test(title)?' '+(i+1):'');l.append(c,document.createTextNode(' '+display));const clone=node.cloneNode(true);const answers=[...clone.querySelectorAll('.teacher-answer-content')].map(n=>n.innerHTML);clone.querySelectorAll('.teacher-answer-content,button,script,iframe,form,style').forEach(n=>n.remove());clone.querySelectorAll('details').forEach(n=>{if(/teacher answer|solution/i.test(n.querySelector('summary')?.textContent||''))n.remove();});const ordinal=node.querySelector('.im-c-card-heading__ordinal-title')?.textContent.trim()||String(i+1);clone.querySelectorAll('.im-c-card-heading,.im-c-card__heading,.screenreader-only').forEach(n=>n.remove());clone.querySelectorAll('img').forEach(n=>n.loading='eager');problems.push({title:display,ordinal,section,html:clone.outerHTML,answers,c});}}
  if(!assessment&&!problems.length)make('p','No archived selectable problems available for this lesson.',list);
 }
 printCourse.addEventListener('change',()=>{populateUnits();refreshPrintLesson();});
 printUnit.addEventListener('change',()=>{populateLessons();refreshPrintLesson();});
 printLesson.addEventListener('change',refreshPrintLesson);
 refreshPrintLesson();
 const bulk=make('div','',activities);activities.insertBefore(bulk,list);bulk.style.cssText='display:flex;gap:8px;margin:6px 0';for(const [label,value] of [['Select all',true],['Clear all',false]]){const btn=make('button',label,bulk);btn.type='button';btn.onclick=()=>{entries.forEach(x=>x.c.checked=value);problems.forEach(x=>x.c.checked=value);Object.values(groups).forEach(g=>g.sync());syncDeliveryOptions();};}const printLayout=section('Print Layout');
 const iconsLabel=make('label','',printLayout);
 iconsLabel.style.cssText='display:flex;align-items:center;margin-bottom:8px';
 const sectionIcons=make('input','',iconsLabel);
 sectionIcons.type='checkbox';sectionIcons.checked=true;
 try{sectionIcons.checked=localStorage.getItem('nexus-print-section-icons')!=='false';}catch(e){}
 iconsLabel.append(document.createTextNode(' Show section icons'));
 sectionIcons.addEventListener('change',()=>{try{localStorage.setItem('nexus-print-section-icons',String(sectionIcons.checked));}catch(e){}});
 const sol=make('label','',printLayout);const sc=document.createElement('input');sc.type='checkbox';sc.checked=true;sol.append(sc,document.createTextNode(' Include available suggested solutions (teacher copy)'));
 const printSettings=make('div','',printLayout);printSettings.style.cssText='display:flex;gap:12px;flex-wrap:wrap;margin:10px 0';const setting=(label,options,def)=>{const l=make('label',label+' ',printSettings);const select=make('select','',l);for(const [v,t] of options){const o=make('option',t,select);o.value=v;}select.value=def;return select;};const placementChoices=[['body','Lesson Plan Body'],['heading','Right column of the heading']];
 const routinesPlacement=setting('Instructional Routines placement',placementChoices,'body');
 const sequencePlacement=setting('Nexus Instructional Sequence placement',placementChoices,'body');
 const answerLayout=setting('Answer placement',[['right','Right column'],['below','Below problems'],['hide','Hide answers']],'right');const imageScale=setting('Image / diagram size',[['25','25%'],['50','50%'],['75','75%'],['100','100%']],'25');const printFont=setting('Text font', ['Book Antiqua','Arial Nova Cond Light','Arial','Arial Narrow','Seaford Display','Seaford','Times New Roman','Calibri','Aptos Narrow','Verdana','Tahoma','Georgia','Courier New','David'].map(f=>[f,f]),'Book Antiqua');const printSize=setting('Text size',Array.from({length:23},(_,i)=>[String(i+8),(i+8)+' px']),'15');
 make('h3','Additional teacher guide notes / problems',bodyOptions);const notes=make('textarea','',bodyOptions);notes.placeholder='Paste authorized teacher guide excerpts, selected problems or your own suggested solutions.';notes.style.cssText='width:100%;min-height:100px;box-sizing:border-box';
 const actions=make('div','');actions.style.cssText='display:flex;gap:10px;flex-wrap:wrap;margin-top:18px';const button=(label,fn)=>{const b=make('button',label,actions);b.type='button';b.style.cssText='padding:10px;border:1px solid #8bbdb5;border-radius:6px;background:#dcf5ee;color:#173451';b.onclick=fn;};
 function createPlanPreview(asWord=false){const w=asWord?{document:document.implementation.createHTMLDocument('Lesson Plan')}:window.open('','_blank');if(!w){alert('Allow popups to open print preview.');return;}const iconSources=["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACMAAAApCAYAAAC/QpA/AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAGGSURBVFhH7de/SwJhHMfxj2ZqSRqnQ0Vlag7VUAmKVEiohCJBg4OLg3tEQxSYDdIgNfRHNLRENESLEATNYVEKGa0ODuGPslOOrk3wgafzCkzieY3P93vw5h44OIUoiiK6hJI8+EsshobF0LAYGoXUd0YQPpG9L+D8JIN8rohGXSBXvqU3aOH2WBFYm8G4hSPHLSTfzMtTEafHt3jMFGSHAEClzCN9kcPl2QPeqnVy3EIyhv8QUC3z5LFstffG72M6icXQsBgaFkPDYmhYDA2LoWExNP8nRqVSYt41hsRBCBtxL8w2I7kiy49jrHYTNhM+bCVXMOcchcdvx24qiEjMCc6kI9fbIjtmkOtHOOrA3mEIbo8VGo2qOeNMOoSjDsRTQSx6J6FW97Q8K6XtGG1fLzx+O5JHq4jEnBgwaMmVpgmbEes7y9jeD2B6dpgcU0n+qmTvCrhO5+FcMMO1ZCHHkiolHjdXzyi91uALTWFoRE+uNEnGdFLb19QJLIaGxdCwGJquivkCJ9VkVAXLv+QAAAAASUVORK5CYII=","data:image/webp;base64,UklGRugDAABXRUJQVlA4WAoAAAAgAAAAHwAAIAAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZWUDgg+gEAANAKAJ0BKiAAIQA+MRSIQqIhIRqqBAAgAwSgDHPiAOe3/YD4Kf2x/YD2c3fezIGObtQUwb/pf2T8ZvZr9F+wP+q3+yK2hTL4s42P0HM7wbzp/YM1+cio4uwRXIMzx1TAAP7/+Pu/vo5v/V6YT5CaP7QaCN0fOWSGA8JNGv+mh79ML8baHO/Nv1HpzvjstY3Jtj/gZ1H/6/H02xPzFE5GT1rVgBfzRfmS4nZiUH8XBmuDcMf/feI6SZwVg9Jtp8nu/4z1qkLGj9+eHp/U1Fn2LI5RxMWjjDJX+cKYKPMlMTTIz4k6ffOm8n9kftY2zVYb2/h11dOoyIHiMS1JXZRBdJatF8zmsZXXw5qYPVAxh6K+YfHDjcv/V5IE9yKI2O2UM5fa2B8Z/pZnDp/7TkyZx5Je6kCx/4nKg7Y6hHtNrPqyNi6Cdv5rBGKzEdkbmpF56axQuoizbFnBF++EN/pjdU6/A8nXuALzO+UF+GEvk6eogJz/Rfj041CkRo+3LO38GS9P3IiPT0apLjJv8dAU8nt7qO+W4Uo/SOvD638RrtlrF1Bg4EcjPtXQo6zsqQLbO7yyL85L+d06y/+o97NSAVpgoNs1Ks4CCnaM3EgJyn+1/p0L6ujtojWaNVFZ2rd7jY4n/dZsX5yE+pAj9JTHU2+GRqimcjxlAAAA","data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABoAAAAhCAYAAADH97ugAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAMASURBVEhL7ZU7TBNxHIA/aEsVbQtqUGgLJhawgAUVMD4wFkGUhw+CDiZOrq4ujm4uTrq4uDApvgJiEBJBk4qIEKhSyvshilWMgLaVq+DSo157UEAlDn7j//fPfbm77/4XMTc3N8cqEBm88Lf4L1oxqyaKWE51799O8ri6C1tjP+6vM2TmGDl+xkJK2ubgrSGEFfmEWYYGJqivcdDybJDpKa9kvjZaRXqWnqITaaRbEohSKyRzkQVFPt8s/c6P1FR18qp5hJnvvuAtEpQqBSlpcZRWWMjKNoYIQ0Rej4C9bYwHtzroto//OloyhqRYissz2HdoG+s1apAT2Rr7uXalMewdhEOpUnD8jIWz53NBTgQw/m6KR/de87S+N+SdhGNtdBS79hgpO23BtD1ufl1WJPLJ9ZWm+l6aHjt5NzoZPJawYdM6svcmYT2aSrI5IBBZVCTy5bOb5qeDNNQ6GOqbkMxiN0aTV5BMYYmZeINOMvsVWZHXI9DjcPFl4htZuYlodWsA8HgEOlpHedbQh8/3g6wcIwfyTWi0/rl7Bod9HK9HwLLbMB8CciLnmw9U3mjG4S9ui17LsZMZHCxIRuMXBuNxC7S3jFB9u5Nehwv85VWc28WBfBMs5QgaH5vi5nUbly7cp/aunenJQBwet4CtqZ/LF2u4erlhXiJHyB3hf3Rd9vfU3e/C3j4mST3eoMNalIpGq+ZJnZOeLunF9UkxlJTvkHxDLCQSWc7poE+MofhUBvusJjTagEBkUZGIT5ilz+mipqqTthejEmGCMYbi8gz2W7fNRyGHrGih6nzCLL3dLuoevGF6yov1aCqZ2YZ/q7oQ0fDABHcq22l9PiyNQK/j2Kl08g4HhB63QPvLEapvBQQiYUWIEfR85GFVJ63PpRHEG3TkHTYRvU6NrbFPUp1SpcC4NZbCUvPfqU6pUpBi9v+LckL/RYQTiSxUnVIVSbJ5M6UVO9iZkygrEFmSSCS4uiNlaezMNRKlVgZvDWFZot8h7Fn3p/gvWjGrJvoJQTjBpTJ2zJQAAAAASUVORK5CYII=","data:image/webp;base64,UklGRpwDAABXRUJQVlA4WAoAAAAgAAAAJgAAIwAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZWUDggrgEAAFAKAJ0BKicAJAA+MRaJQyIhIRHGfCADBKAM75cA6Sfyo6VOsrvWvx2zFXIRtE54waLvk6fQfsAfqf/u+ur5Mxdv4DJ7oM2xbuJy0a/FV0hG2+dVwzdaVxGHYiAA/v/+JoM3/NvweftqCZIDu8L1Mv4otDA9v82b9XP9VDz8oc/8oODz9UEHhd1eie9IIGv/1K9k8l/mi5cpbZBmsZZ+f4gMdz02/zj/oWuM4b/sdrIn/vNMGG2+c3PAFce09ZOhcp5wnc36v87pzX/Z2c+NypQ4tQe7Qgsm/2ik7cP/8Nc64RqhyFfMiqz10Y+Zxq7ppOWpIUFIsCMMVM0Lt/+6YzsBWxo0Cnnrc35j//R53xkfn/t/wxGmY2xv/Z6S1/9eM1/Q9vFIj5HOge7tvMj3nkmYxK/gKNWDr1IwDj9MoLu4WjWv5qWW30XXWrFqc+ymw9SQsnc4etxoi6pZozlG39XpiZAMJnwvJikhBoUwwsFXETSyRIq5flV38ZOgC/2bPnAfce5/8NTqPH+QKhdhiEAfp0t/to6FDhAuqeMUIAWoUt87P3rCl3n2xDQAAAA=","data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACcAAAAlCAYAAADBa/A+AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAIvSURBVFhH7ZYxTBpRGMf/dsCE4yY9vDCdqcGBNDo0LHXgpnNoXEwc6tAunepkjIxN6EQXF2hHt3aRSUxkOobq4HSIZ0KjkemqEiaqSV1wEJH7Do57j7Yw3G/838vl9+573/durNlsNjGiPKPBKOHL8eLL8TLScmODjpKjH1UcHVzg+rIBAIgvTEPVZiGEAnQpMwPJZdI6ioWfNIY0JSL5SYMyM0EfMcFd1nyu3FUMAGpXDWTSOo2Z4Zbb2ynTyEb1vA7TsGjMBJfcze871K4ezpgbZmkocn9o9E/gkgvLIoJC/26MzUVoxASXHACsvHtJIxvK8wnE5ock93r5BRJalMZAa5SsJVUaO8jnyq5NM9CcQ2sI64UKqmd1SHLI8xDunJEfNhNQF2fpksHkTMOCMjPpEDENC5IsIiyLtvwR07DwcX3Xln359saxnlnONCxsZw9RPa+3M2lKhCSHAACnpV+2XF2MYuXt0/nMpPV2o2Q/FwEAQSGAr99XHZtkktP3K+0XspDQolhLqo5SAsB29hCpraWuV51nuevLBjbe7+D25o4+ciUoBJDaWkI+d+y47jZTGmLzEccXe8RztxYLlb8qFhQCCMtiTzGwyF2cPZ0xL/QT61XKTjzLsV5Z8QUFJyWLWwwsckJonEauhGURt2RDLGJgkYu/UmjUl5OO6c8qBpZuRatji4UKjbsSm4tAkkXUWr/vbkO5F0xy/xvPZR0Gvhwvvhwvvhwvvhwv90wQ2xfIVff+AAAAAElFTkSuQmCC","data:image/webp;base64,UklGRt4EAABXRUJQVlA4WAoAAAAgAAAANQAALQAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZWUDgg8AIAAFAQAJ0BKjYALgA+MRSIQqIhIRgMBgAgAwSyAGTYf8uR6AMcA9ADyyfY3rrCVVycf4/OOf3TeCOHf0z+2d4EWByJn+x5Nfov/of274BP0+/2PrM+un0E/1PTM1ul3b+R8LOh9IxgibZVFuLhk8/NTr5lI6I27dwyN+AxM8Ij/hCaHyvTpv6TyMpCc9gA/v/+YgV4EGSfhmAzWe8Poiu+euzadWROWajQ+dRtnj/hiUSCSus8OcwlL8rDX7ELC4bqeJZcERl6n7U5q0eYVbkpBxOdmaxdlGI+wg6of+5T0u9sH05YYDubjPNS9j9RpV7HfzhrYD3T46Sbyn3rSrCTFyoiO0woqGDTJlqxlBtqs4hWf2fZz7zMejPlfwccwNMvQcN1eG3PKwGOxk+KQm84Q/We3Bds4EuGJkCKyVScR0G84KpiYY5fzegtEbPfRne9ia5U7EMiUhpfNhv3Rj6RS55/4sVSyMWiuwK/lxpKOPcs/ojrRGfYP3Zpfwn5P/psYeUh7zNE3f13LsA9hHHAEwLibeFtyvzPg2HZW9gwa4xPwfw/eCTAWHZXO9eoAeLvHPNmbXvK//Pg0z9crIJBG3nJDUbsX7C6M8AqfYpX/+DVoabfcUmJwV9jsNZOJzXSG0/gt0j4DCRvFJL233Re++q5iK9kmDGk+l/qxR1+UbBmjbg3KFAEWGbHyXsZCL/I3/Dz2OvyU0RWLCMd77RvrseWRdvqP80JJ/zvBKrbmNAZpVlw0BQ8lxFU3oxhaV1iGGdgg81c2tbN7Y0XoAroub1UkCB+CfkJfiJ5y7Tf53beVq1d2V8/94+1qW/wa4hRkiizwfvUlxR9B11+21366rgZZhaDn425eqXPsYUUTldPKZgmDvYfrz9UGc2NjClE2VJsenuiAZz/PO8+ay+AMX0bGU8gjYhu7afrw3ngOT/P/n/xk8G70lgq9yLa0VCBMgbpaij7nkx660KOikdywjpfEMr+p6Jqg/8Gqy+hIAAA","data:image/webp;base64,UklGRlYFAABXRUJQVlA4WAoAAAAgAAAAMwAAJwAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZWUDggaAMAAJASAJ0BKjQAKAA+MRaJQyIhIRQNVcQgAwSgDNl2A24DrAPQA8sr2If2q/ZX2brmfz9voKMGRr/fPyO5AfbF+3eGveCOLftJoxXnn3g0XH+4+4D4cP8H7jPZr8tf8X3BP5J/TP8t9wXfm/XL2Kf1VY7xyXpNfS1HoTzacyRvJyNNaQE1xivRoiUK6XT/ZDhHsjHOlc9IlzUx9ss1jrAA/v/+lCN6G+DTlxtn/M80+58Wb4GD1L7Aj8682j9bYvwQxpf5xhmez75nx5KR1Wt3MNNZ+ycPHzCjaFZ3pYKwS7ud8KkIGJgwz9umTm8nxUk2Mr2DbwuU/SAbR3uJu64Tldea/5J+rRpTC4WpL2V6o0SWSM60rhj4wwTR77+0nEj1HisQHUkiQS3oUH3Lohd4wg4Ap/CKkF+sbOFnVV6hvU8nNhNtuu3N/rZ+8qaFk9QvBixHK4a6F21mG00Dz7E81NB8y8r6did4ihISXTYc66u+J54dbVbAfyFHzbA56M3R5qZ4rG+ruLBVyEE2JTUacjtb0L/eQ+n+Mddy75P/ehI5xdKubDP/Ft2Pyobqr9S3GFRBh5D8uQvcVE/6if139zBaOdJpaKNzxdw7Ojhlt0qpbtlIQT89VvdD4PmecOucUJT1BhLYfgydooxIH3DC5mwl/LRkN39lDm+XH8v1CXUqTkFC6juuHeTgrqtTiSJlchfOrXgZPZqXYY1v4gC5aU1lmbL2PvA/qLPJTeXH/5j5+E2f5PwJulK7YPr2lek8QvjNajuLVIA6uXW/AmK//P8v0MEFZH03XNd8l3jgZlxqgyuZ1oDw+sF+Zp5F9cPWX+G4ihH/2i1peTpQz/VvtrR684mC7F+gnqh3EBOD8wLV1dhR1jcHqPiH5TBv+Zz2d4dUbup1T0PRbbvYZfIH7mDZPXwjb8yzfPlXcOKKl1D3o/xP06gpMoGeidYuZ7kxZYt7Aiv3ZAXR4wbgPS+dwEGMk2ofseQJ+u51qXtthPpefoUAf3ViU/sPsRyIw6ORCSD9EATc2bHcOJPNxQX+mIOPFFoWlF9d1GQtVFO+Y4aoFedU1XmtpO4zu0pBKpk7uD3f9zkuAb/hsePNK/fup6MXcjG24Bvfl6FfyhnFhyi/RwEDTkvEHhz/WH22Q4niO/rQ0MKmAAAA","data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADUAAAAvCAYAAABDq4KNAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAALJSURBVGhD7Zi9T9tAGId/dEilGE/5bCZHWEUqpWUpCwxkygBiYey/kIWlmUpVOqULS1BHylQpUhYEQ6Z0CAwplfhoKrVylZtoKXjCRsJLOpCg9M2HnctZYORn/F2s+Lm8d/deRhqNRgP3jAc0uA/4Ul7Bl/IKvpRX8KW8wohbHQXTdFR366hrOkzjCtG4DEUNI5UehzQaoB8XinAp07BQ2NzHTvGYDgEAIjEZmewcJqYSdEgYwqVWlrfw/fA3jTt4tZrG9KxCYyEIXVPbxWNHQgCQz5VhGhaNhSBUqvBxn0Y9uTQt7BSPaCwEYVJM03FpDjbz3w5OaCQEYVJ17ZxGtjBNp5EQhElJow9pZAvPM04QJqWoIRrZwvOME4RJReMyIjGZxn1x66wSJgUAmewcjXqijIWwsDRJYyEIlZqYSmDewYsGpQAy2RSNbak53C2FdxQAUK0w5HPlrlv8k+ePkMmmEI07L1XTsPBmeQvslw5lLIS3a4t9+0dXpNB8Eaado3Z4PbuRmIykGh54c2gXamEn5pqUKAqb+yhsfqUx5tKPe5awEKnawQmquwx17fym93sxo2BiKoHk2PUvYxoWaocnqFYYzk4vEJQC1+NqCPNLzzpm3TQslEs/sLA0iXyujM+ln/+Nuyq1sb7X85rhlEhMRvZd+qY020uu9fLtYq6WX+51CV92GY25CEoBfPj0EgA61lC7GNP0vkIYRqpaYXi/UqIxF0EpgNW1RUTicodQi5aYaVh9hTDMObWxvkcjLpwIodn8OhECr5RpWDg7vaDxwDgVsltDFC4pxnHNoLglBF4pEShqCIoaEi6E25RKqmEAEC6E25SSRgP4+6f7uhxGCLxSihpGUOL7wnbOukgNK4Rhzimm6dguHvWcbTtS6XFMzyabf5Vd4WnzwtitZRoUbqm7DFf53XV8Ka/gS3kFX8or+FJe4R+zbURaukL8PgAAAABJRU5ErkJggg=="],headingIcons={"Lesson Summary":0,"Objective":1,"Goals":1,"Learning Targets":1,"Student Facing Learning Goals":1,"Standards":2,"Essential Questions":1,"Enduring Understanding":0,"Required Materials":2,"Required Preparation":2,"Nexus instructional sequence":2,"Launch":3,"Activity Synthesis":3,"Lesson Synthesis":3,"Lesson Narrative":4,"Activity Narrative":4,"Instructional Routines":4,"Access for English Language Learners":5,"Access for Students with Disabilities":6,"Practice Problems":7,"Cool Down":7,"Teacher notes":7,"Responding to Student Thinking":7};
 const icon=(label,alternate)=>{
  if(!sectionIcons.checked)return '';
  const src=iconSources[headingIcons[label]??alternate];
  return src?'<img class="print-section-icon" alt="" width="16" height="16" src="'+src+'">':'';
 };
 const printedObjective=()=>{
  const original=plan.objective;
  const timed=original.match(/^(By the end of class,\s+)([\s\S]+)$/i);
  const goal=timed?timed[2]:original;
  if(/^students will be able to\b/i.test(goal))return original;
  const action=goal.match(/^students (?:will|can)\s+([\s\S]+)$/i)?.[1];
  if(timed){
   if(!action&&/^students\b/i.test(goal))return original;
   return timed[1]+'students will be able to '+(action||goal);
  }
  return action?'Students will be able to '+action:original;
 };
 const selectedSections=entries.filter(x=>x.c.checked&&x.c!==tasks&&x.c!==summary&&x.c!==includeDelivery&&!guideInputs.some(g=>g.c===x.c)&&(x.c!==includeTeacher||teacher.value.trim())&&(x.c!==includeCoTeacher||coTeacher.value.trim()));
 const headingFields=new Set(['Teacher name','Co-Teacher name','Date','Period / time','Course','Unit','Lesson']);
 const renderSection=x=>{
  if(x.label==='Objective')return '<section class="print-objective"><div class="print-objective-label">'+escape(plan.course)+'<span>'+icon('Objective')+'Objective</span></div><div class="print-objective-text">'+escape(printedObjective())+'</div></section>';
  if(headingFields.has(x.label)){
   const label=x.c===includeTeacher?"Teacher's name":x.c===includeCoTeacher?'Co-Teacher':x.label;
   const value=x.c===includeTeacher?escape(teacher.value.trim()):x.c===includeCoTeacher?escape(coTeacher.value.trim()):x.c===includePeriod?escape(printPeriod.value.trim()):x.value;
   return '<section class="print-meta"><strong>'+escape(label)+':</strong> '+value+'</section>';
  }
  return '<section><h2>'+icon(x.label)+escape(x.label)+'</h2>'+x.value+'</section>';
 };
 const inRightColumn=x=>(x.c===includeRoutines&&routinesPlacement.value==='heading')||(x.c===includeSequence&&sequencePlacement.value==='heading');
 const headingContent=selectedSections.filter(x=>headingFields.has(x.label)).map(renderSection).join('');
 const rightContent=selectedSections.filter(inRightColumn).map(renderSection).join('');
 const layoutHeading=rightContent&&headingContent?'<div class="print-heading-columns"><div>'+headingContent+'</div><div>'+rightContent+'</div></div>':headingContent+rightContent;
 const sections=layoutHeading+selectedSections.filter(x=>!headingFields.has(x.label)&&!inRightColumn(x)).map(renderSection).join('');
 const renderDelivery=()=>{
  if(!includeDelivery.checked)return '';
  const selectedTitles=section=>problems.filter(problem=>problem.c.checked&&problem.section===section&&!(section==='lesson'&&/^warm[- ]up\b/i.test(problem.title))).map(problem=>problem.title);
  const activity=selectedTitles('lesson');
  const practice=selectedTitles('practice');
  const selectedRoutines=[...deliveryRoutine.querySelectorAll('input:checked')].map(input=>input.value);
  const routineNarration=selectedRoutines.length?selectedRoutines.map(routine=>deliveryRoutineNarration(routine,'')).join(' ')+(routineDemo.value.trim()?' '+routineDemo.value.trim():''):routineDemo.value.trim();
  const objective=printedObjective();
  const {question,understanding}=plan;
  const lines=[
   ['Preview the Cool Down · 2 min','Present the Cool Down. Ask students to read the prompt, review the details, and identify what they will need to show. Have them solve it during lesson closure.'],
   ['Lesson Overview',[
    'Ask students to read the overview, discuss a key idea with a partner, and share it with the class.',
    objective&&'Connect their ideas to the objective. “'+objective+'”',
    question&&'Pose the essential question. “'+question+'”'
   ].filter(Boolean).join(' ')],
   ['Activity & Synthesis · 15 min',[
    activity.length?'Launch '+activity.join(' and ')+'.':'Launch the activity you selected for the lesson.',
    routineNarration
   ].filter(Boolean).join(' ')],
   ['Practice & Apply',(practice.length?'Assign '+practice.join(' and ')+'. ':'Assign the practice you selected for the lesson. ')+'Ask students to explain how their work demonstrates the objective.'],
   ['Lesson Closure',[
    'Return to the Cool Down and have students complete it independently.',
    question&&'Revisit the essential question using evidence from their work.',
    understanding?'Connect their responses to the enduring understanding. “'+understanding+'”':'Ask students to explain the key idea they can carry forward.'
   ].filter(Boolean).join(' ')]
  ];
  return '<section class="print-lesson-delivery"><h2>'+icon('Lesson Narration')+'Lesson Delivery</h2><ol>'+lines.map(([label,content])=>'<li><strong>'+escape(label)+'</strong><p>'+escape(content)+'</p></li>').join('')+'</ol></section>';
 };
 const lessonTitle=plan.lesson.title;
 const topic=lessonTitle.replace(/^Solutions to (Inequalities in One Variable)$/i,'$1');
 const planTitle=topic?'Lesson Plan: '+topic:'Lesson Plan';
 const sideBySide=sc.checked&&tasks.checked&&answerLayout.value==='right';
 const printableSummary=summaryDoc.body.cloneNode(true);
 if(sideBySide)printableSummary.querySelectorAll('.im-c-page-heading').forEach(heading=>heading.remove());
 const extra=guideInputs.filter(g=>g.c.checked&&g.t.value.trim()).map(g=>'<section><h2>'+icon(g.name)+escape(g.name)+'</h2><div style="white-space:pre-wrap">'+escape(g.t.value)+'</div></section>').join('');const chosen= ['lesson','cooldown','practice'].map(kind=>{const items=problems.filter(x=>x.c.checked&&x.section===kind);return (kind==='practice'&&items.length?'<h1 class="guide-section">'+icon('Practice Problems')+'Practice Problems</h1>':'')+items.map(x=>'<article><h2 class="guide-activity">'+icon(x.title,kind==='lesson'?4:7)+'<span class="guide-number">'+escape(x.ordinal)+'</span> '+escape(x.title)+'</h2><div class="problem-pair'+(sideBySide&&x.answers.length?' with-solution':'')+'">'+(tasks.checked?'<div class="problem-content"><h3>Student Task Statement</h3>'+x.html+'</div>':'')+(sc.checked&&answerLayout.value!=='hide'&&x.answers.length?'<div class="solution"><h3>'+(kind==='practice'?'Solution':'Student Response')+'</h3>'+x.answers.join('')+'</div>':'')+'</div></article>').join('')+(kind==='cooldown'&&summary.checked&&printableSummary.textContent.trim()?'<section><h2>'+icon('Lesson Summary')+'Lesson Summary</h2>'+printableSummary.innerHTML+'</section>':'');}).join('');w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>'+escape(planTitle)+'</title><style>@page{size:letter;margin:.65in}body{font:15px/1.45 "Book Antiqua", "Palatino Linotype", Palatino, serif;color:#172b42;max-width:8in;margin:24px auto;padding:0 12px}h1{font-size:24pt;border-bottom:3px solid #173451}.print-meta{margin:0 0 2px;padding:0;break-inside:avoid;font-size:15px;line-height:1.45}.print-meta strong{color:#173451}.print-lesson-delivery{break-inside:auto}.print-lesson-delivery ol{margin:4px 0;padding-left:23px}.print-lesson-delivery li{margin-bottom:7px;break-inside:avoid}.print-heading-columns{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start;gap:18px;margin-bottom:8px}.print-heading-columns>div{min-width:0}.print-heading-columns>div:nth-child(2) section:first-child h2{margin-top:0}h2{font-size:13pt;color:#173451;margin:8px 0 3px;break-after:avoid}h3{font-size:12pt;break-after:avoid}section{break-inside:avoid}article{border-top:1px solid #b5c4d2;margin-top:9px}p{margin:3px 0}img,figure,svg{max-width:100%;height:auto}img.print-section-icon{display:inline-block;width:1.45em!important;height:1.45em!important;object-fit:contain;vertical-align:middle;margin-right:.25em}mjx-container svg{height:revert;max-width:100%}table{border-collapse:collapse;max-width:100%}td,th{border:1px solid #aaa;padding:5px}.print-objective{display:grid;grid-template-columns:minmax(90px,20%) minmax(0,1fr);align-items:stretch;gap:8px;background:#102b4d;color:white;border-radius:6px;padding:5px;margin:14px 0;print-color-adjust:exact;-webkit-print-color-adjust:exact;break-inside:avoid;font: bold 15px/1.35 "Book Antiqua","Palatino Linotype",Palatino,serif}.print-objective-label{display:grid;align-content:center;text-align:center;background:#dcf5ee;color:#102b4d;border:1px solid #b82a89;border-radius:5px;padding:8px 4px}.print-objective-text{align-self:center;padding:7px 5px;overflow-wrap:anywhere}.problem-pair{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;align-items:start}.problem-pair.with-solution{grid-template-columns:minmax(0,3fr) minmax(0,2fr)}.problem-content,.solution{min-width:0;overflow-wrap:anywhere}.problem-content *,.solution *{font-family:inherit;font-size:inherit}.problem-content mjx-container,.solution mjx-container{max-width:100%;overflow-wrap:normal}.solution{border-left:3px solid #41766a;padding:8px 12px;margin:0;background:#f2f7f5}.solution h3{margin:0 0 8px;font-size:15px}.problem-content ol,.solution ol{padding-left:24px} @media screen and (max-width:600px){.problem-pair.with-solution{grid-template-columns:1fr}}button{padding:10px} .guide-activity{color:#574395;font-size:17px;display:flex;align-items:center;gap:8px}.guide-number{background:#574395;color:white;border-radius:12px;padding:5px 9px;print-color-adjust:exact}.guide-section,h1,h2{color:#574395}h1{border-bottom-color:#574395}.problem-content{border-left:3px solid #b9addd;padding-left:10px}.problem-content h3{margin-top:0}section{break-inside:auto}figure{margin:8px 0}body img:not(mjx-container img){width:auto!important;max-width:100%!important;height:auto!important;max-height:none!important;object-fit:contain;break-inside:avoid}footer{font-size:11px;border-top:1px solid #999;margin-top:16px}@page{@bottom-right{content:counter(page)}} @media print{.no-print{display:none}body{margin:0;padding:0}a{color:inherit}}</style></head><body>'+CONTENT_GLYPHS+TEACHER_GLYPHS+'<div class="no-print"><button onclick="window.print()">Print / Save as PDF</button></div><h1>'+escape(planTitle)+'</h1>'+sections+renderDelivery()+extra+chosen+(notes.value.trim()?'<h2>'+icon('Teacher notes')+'Teacher notes</h2><div style="white-space:pre-wrap">'+escape(notes.value)+'</div>':'')+'<footer><p>Selected archived lesson materials: Illustrative Mathematics, CC BY-NC 4.0. Nexus instructional framing is an adaptation.</p></footer><\/body></html>');w.document.close();const fontStyle=w.document.createElement('style');const fontFamily=JSON.stringify(printFont.value)+', '+(['Book Antiqua','Times New Roman','Georgia','David'].includes(printFont.value)?'serif':'Arial, sans-serif');const fontSize=Number(printSize.value)||15;fontStyle.textContent='body{font-family:'+fontFamily+';font-size:'+fontSize+'px} .print-meta,.print-objective,.solution h3{font-family:inherit;font-size:1em} h1{font-size:2.13em} h2{font-size:1.16em} h3{font-size:1.07em} .guide-activity{font-size:1.13em} footer{font-size:.73em}';w.document.head.append(fontStyle);const scale=Number(imageScale.value)/100;const resize=el=>{if(el.matches('.print-section-icon')||el.closest('mjx-container,.mathjax,.MathJax,.math,.katex')||el.matches('svg[role="math"],svg[data-mml-node],svg[data-math],svg.math-svg,svg.math-inline,svg.math-display')||el.querySelector('[data-mml-node]'))return;const apply=()=>{const raw=el.tagName.toLowerCase()==='img'?el.naturalWidth:0;const width=raw||parseFloat(el.getAttribute('width'))||el.viewBox?.baseVal?.width||el.getBoundingClientRect().width;if(width>0){el.style.setProperty('width',width*scale+'px','important');el.style.setProperty('max-width','100%','important');el.style.setProperty('height','auto','important');}};if(el.tagName.toLowerCase()==='img'&&!el.complete)el.addEventListener('load',apply,{once:true});else apply();};w.document.querySelectorAll('.problem-content img,.solution img,section img,.problem-content svg,.solution svg,section svg').forEach(resize);if(asWord)downloadLessonPlanWord(w.document,planTitle);}
 button('Original Lesson Plan',()=>openOriginalTeacherGuide(plan.lesson,plan.id));button('Preview / Print / Save PDF',()=>createPlanPreview());button('Download Word (.docx)',()=>createPlanPreview(true));button('Close',()=>d.remove());printIntro.after(actions);document.body.append(d);d.showModal();d.addEventListener('cancel',()=>d.remove());
}
$('print-lesson-plan').addEventListener('click',printLessonPlan);
function moveFramingControlsToFlow(){const flow=$('lesson-flow-pane'),framing=$('framing-controls'),anchor=flow?.querySelector('.calculator-tools')||flow?.querySelector('.lesson-flow-title');if(flow&&framing&&framing.parentElement!==flow)flow.insertBefore(framing,anchor||flow.firstChild);}
function compactStudentControls(){
 const rail=$('student-strategy-tools'),action=$('student-action'),repeat=$('student-no-repeat')?.closest('label'),size=$('student-group-size-label');
 if(!rail||!action||!repeat||!size)return;
 action.textContent='Again';
 action.hidden=false;
 const select=$('student-group-size');
 select.setAttribute('aria-label','Students per group');
 select.title='Students per group';
 for(const node of Array.from(size.childNodes))if(node.nodeType===3)node.remove();
 const group=$('open-group-maker');
 let menu=$('student-group-menu');
 if(!menu){
  menu=document.createElement('details');menu.id='student-group-menu';
  const trigger=document.createElement('summary');
  trigger.setAttribute('aria-label','Group Maker and group size');
  const panel=document.createElement('div');panel.className='student-group-menu-panel';
  group.before(menu);menu.append(trigger,panel);panel.append(group,size);
  group.classList.remove('strategy-tool');
  group.textContent='Open Group Maker';
  size.hidden=false;
  const update=()=>{trigger.textContent='Group maker · '+select.value+' ▾';};
  select.addEventListener('change',()=>{rememberStudentInputs();update();menu.open=false;group.click();});update();
  const choices=document.createElement('div');
  choices.className='student-group-number-choices';
  choices.setAttribute('role','group');
  choices.setAttribute('aria-label','Students per group');
  for(const option of Array.from(select.options)){
   const choice=document.createElement('button');
   choice.type='button';choice.textContent=option.value;
   choice.setAttribute('aria-label',option.value+' students per group');
   choice.addEventListener('click',()=>{
    select.value=option.value;
    select.dispatchEvent(new Event('change',{bubbles:true}));
   });
   choices.appendChild(choice);
  }
  panel.appendChild(choices);

  group.addEventListener('click',()=>{menu.open=false;});
  document.addEventListener('pointerdown',event=>{if(menu.open&&!menu.contains(event.target))menu.open=false;});
 }
 menu.after(action);
 action.after(repeat);
 repeat.classList.add('student-repeat-inline');
 const empty=$('student-input-controls')?.querySelector('.student-tools-controls');
 if(empty&&!empty.children.length)empty.remove();
}
function moveStudentRosterControlsToFlow(){const flow=$('lesson-flow-pane');if(!flow)return;let box=$('student-roster-controls');if(!box){box=document.createElement('div');box.id='student-roster-controls';box.setAttribute('aria-label','Roster controls');box.innerHTML='<div class="student-roster-line"><select id="student-roster-period" aria-label="Current roster period"><option value="3">Period 3 · Algebra 2</option><option value="4">Period 4 · Algebra 1</option><option value="5">Period 5 · Algebra 2</option><option value="8">Period 8 · Algebra 1</option></select><button type="button" id="student-load-drive">Refresh Roster</button></div><p id="student-roster-feedback" role="status"></p>';const rail=$('student-strategy-tools');if(rail&&rail.parentElement===flow)rail.insertAdjacentElement('afterend',box);else flow.appendChild(box);}let inputs=$('student-input-controls');if(!inputs){inputs=document.createElement('div');inputs.id='student-input-controls';inputs.setAttribute('aria-label','Student names and grouping controls');inputs.innerHTML='<label for="student-names-input">Student Names</label><textarea id="student-names-input" spellcheck="false" placeholder="Alex\nJordan\nTaylor"></textarea><div class="student-tools-controls"><label><input type="checkbox" id="student-no-repeat" checked> No Repeats</label><label id="student-group-size-label" hidden>Students per group <select id="student-group-size"><option>2</option><option selected>3</option><option>4</option><option>5</option></select></label><button type="button" id="student-action" class="primary">Again</button></div>';box.insertAdjacentElement('afterend',inputs);}compactStudentControls();bindStudentRosterControls();const periodSelect=$('student-roster-period');if(periodSelect&&!periodSelect.dataset.memoryPeriodReady){const active=studentResultMemory.selectedPeriod||currentRosterPeriod();if(STUDENT_ROSTER_SOURCES[active])periodSelect.value=active;periodSelect.dataset.memoryPeriodReady='true';}}
function moveStudentToolsToFlowBottom(){const flow=$('lesson-flow-pane');if(!flow)return;let rail=$('student-strategy-tools');if(!rail){rail=document.createElement('div');rail.id='student-strategy-tools';rail.setAttribute('aria-label','Student strategies');const note=flow.querySelector('.note');if(note)flow.insertBefore(rail,note);else flow.appendChild(rail);}$('open-random-selector').textContent='Student Participation';['open-random-selector','open-group-maker'].forEach(id=>{const tool=$(id);if(tool){tool.classList.add('strategy-tool');rail.appendChild(tool);}});moveStudentRosterControlsToFlow();}
moveFramingControlsToFlow();
moveStudentToolsToFlowBottom();
restoreStudentInputs();
function reorderAnnotationTools(){const tools=$('annotation-tools'),nav=$('pane-ink-navigate');if(tools&&nav)tools.insertBefore(nav,tools.firstElementChild);}
reorderAnnotationTools();
function moveStaffWorkIconsToRail(){
 const rail=$('presentation-toolbar'),staff=$('staff-work-icons');if(!rail||!staff)return;
 staff.append($('open-pd'),$('open-opw'));staff.classList.remove('staff-work-tabs');
 if(staff.parentElement!==rail)rail.appendChild(staff);
}
moveStaffWorkIconsToRail();
$('annotation-tools-rail-toggle').addEventListener('click',()=>{const tools=$('annotation-tools'),open=!tools.classList.contains('annotation-tools-open');tools.classList.toggle('annotation-tools-open',open);$('toggle-annotation-tools').setAttribute('aria-expanded',String(open));if(open){setPaneInkMode('off');$('toggle-annotation-tools').focus();}});
function configureMainHeader(){
 if(window.K478_POPUP_BOOT)return;
 document.body.classList.add('workspace-window','main-presentation-layout');
 configurePresentationHeader();
 const toolbar=$('presentation-toolbar');
 $('presentation-toolbar').appendChild($('open-workspace').parentElement);
}
let faceClockTimer=null;
const faceClockParts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function faceClockAngles(hour,minute,second){return [(hour%12)*30+minute/2+second/120,minute*6+second/10,second*6];}
function faceClockLessonState(day,seconds){
 const s=state(day,seconds);
 if(!s.current)return {period:'',phase:s.status,remaining:'',progress:0};
 if(s.current[3])return {period:s.current[0],phase:timeLabel(s.current[1])+' – '+timeLabel(s.current[2]),remaining:countdown(s.current[2]*60-seconds)+' remaining',progress:(seconds-s.current[1]*60)/((s.current[2]-s.current[1])*60)*100};
 const elapsed=seconds-s.current[1]*60;
 const phase=phases.find(p=>elapsed>=p[1]*60&&elapsed<p[2]*60);
 if(!phase)return {period:s.current[0],phase:'',remaining:'',progress:0};
 return {period:s.current[0],phase:phase[0],remaining:countdown(phase[2]*60-elapsed)+' remaining',progress:(elapsed-phase[1]*60)/((phase[2]-phase[1])*60)*100};
}
function updateFaceClock(){
 const now=new Date();
 const p=Object.fromEntries(faceClockParts.formatToParts(now).map(v=>[v.type,v.value]));
 const angles=faceClockAngles(+p.hour,+p.minute,+p.second);
 ['hour','minute','second'].forEach((hand,i)=>$('face-'+hand+'-hand').setAttribute('transform','rotate('+angles[i]+' 150 150)'));
 $('face-clock-digital').textContent=clockFmt.format(now);
 const parts=Object.fromEntries(partFmt.formatToParts(now).map(v=>[v.type,v.value]));
 const lesson=faceClockLessonState(parts.weekday,+parts.hour*3600 + +parts.minute*60 + +parts.second);
 $('face-clock-flow-period').textContent=lesson.period;
 $('face-clock-flow-phase').textContent=lesson.phase;
 $('face-clock-flow-remaining').textContent=lesson.remaining;
 $('face-clock-flow-progress').style.width=lesson.progress+'%';
 $('face-clock-dialog').setAttribute('aria-label','Classroom clock: '+clockFmt.format(now)+' New York time');
}
function closeFaceClock(){
 if(faceClockTimer!==null){clearInterval(faceClockTimer);faceClockTimer=null;}
 if($('face-clock-dialog').open)$('face-clock-dialog').close();
 $('open-face-clock').focus();
}
$('open-face-clock').addEventListener('click',()=>{
 closePresentationLessonMenu();
 updateFaceClock();
 if(!$('face-clock-dialog').open)$('face-clock-dialog').show();
 window.dockNexusLessonPopout?.($('face-clock-dialog'));
 window.revealNexusLessonPopout?.($('face-clock-dialog'));
 if(faceClockTimer===null)faceClockTimer=setInterval(updateFaceClock,1000);
 $('close-face-clock').focus();
});
$('close-face-clock').setAttribute('aria-label','Close classroom clock');
$('close-face-clock').addEventListener('click',closeFaceClock);
$('face-clock-dialog').addEventListener('cancel',event=>{event.preventDefault();closeFaceClock();});
$('face-clock-dialog').addEventListener('close',()=>{if(faceClockTimer!==null){clearInterval(faceClockTimer);faceClockTimer=null;}});
$('face-clock-dialog').addEventListener('click',event=>{if(event.target!==$('face-clock-dialog'))return;const r=event.target.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeFaceClock();});

function configurePresentationHeader(){
 if(!window.K478_POPUP_BOOT&&!document.body.classList.contains('main-presentation-layout'))return;
 if(window.K478_POPUP_BOOT)document.body.classList.remove('main-presentation-layout');
 $('main-header-controls').hidden=true;const toolbar=$('presentation-toolbar');toolbar.hidden=false;$('presentation-materials').setAttribute('aria-expanded','false');
 // The main header may already have moved this menu out of the toolbar.
 toolbar.appendChild($('presentation-lesson-menu'));
 toolbar.insertBefore($('open-ti84').parentElement,$('presentation-lesson-menu'));
 $('open-ti84-material').hidden=true;$('open-desmos-material').hidden=true;
 $('presentation-selectors-slot').appendChild($('lesson-selectors'));
 toolbar.appendChild($('increase-material-text'));toolbar.appendChild($('toggle-workbook-page-note'));toolbar.appendChild($('annotation-tools'));

 closePresentationLessonMenu();
}
const lastLessonStorageKey='k478-last-lesson-v1';
let lessonSelectionReady=false;
function saveLastLessonSelection(){
 if(!lessonSelectionReady)return;
 const selection={source,course:$('course-select').value,unit:$('unit-select').value,lesson:$('lesson-select').value,section:activeSection,view:supplementalView};
 const value=JSON.stringify(selection);
 if(presentationWindow){
  try{history.replaceState({...history.state,accessimPresentation:true,accessimPresentationLesson:selection},'');}catch{}
 }
 try{localStorage.setItem(lastLessonStorageKey,value);}catch(e){}
 try{sessionStorage.setItem(lastLessonStorageKey,value);}catch(e){}
 if(presentationWindow)return;
 try{const url=new URL(location.href);const hash=new URLSearchParams(url.hash.slice(1));hash.set('lesson',value);url.hash=hash.toString();history.replaceState(history.state,'',url.href);}catch(e){}
}
function restoreLastLessonSelection(){
 // A newly opened presentation uses its requested lesson; a refresh uses the latest saved selection.
 const refreshed=window.performance?.getEntriesByType?.('navigation')?.[0]?.type==='reload';
 if(receivedPresentation&&!refreshed)return;
 let selection=presentationWindow?history.state?.accessimPresentationLesson:null;
 if(!selection)try{selection=JSON.parse(new URLSearchParams(location.hash.slice(1)).get('lesson')||'null');}catch(e){}
 if(!selection)try{selection=JSON.parse(localStorage.getItem(lastLessonStorageKey)||sessionStorage.getItem(lastLessonStorageKey)||'null');}catch(e){try{selection=JSON.parse(sessionStorage.getItem(lastLessonStorageKey)||'null');}catch(e){}}
 if(!selection||typeof selection!=='object'||Array.isArray(selection))return;
 if(['public','ilc'].includes(selection.source)&&selection.source!==source){$('source-select').value=selection.source;$('source-select').dispatchEvent(new Event('change'));}
 if(!Object.hasOwn(CATALOG,selection.course))return;
 $('course-select').value=selection.course;units();
 const unit=CATALOG[selection.course].find(item=>String(item.number)===String(selection.unit));if(!unit)return;
 $('unit-select').value=String(unit.number);lessons();
 if(unit.lessons.some(item=>String(item.number)===String(selection.lesson))){$('lesson-select').value=String(selection.lesson);selectLesson();}
 if(fields.some(field=>field[0]===selection.section)){
  const lessonKey=source==='ilc'?(ILC_PUBLIC_MAP[key()]||key()):key();
  supplementalContext=source+'|'+key()+'|'+selection.section;
  supplementalView=Object.hasOwn(supplementalButtons,selection.view)?selection.view:'original';
  const nowParts=Object.fromEntries(partFmt.formatToParts(new Date()).map(p=>[p.type,p.value]));
  const timed=materialPeriodProgress(nowParts.weekday,+nowParts.hour*3600 + +nowParts.minute*60 + +nowParts.second);
  openSection(selection.section==='cooldown'&&timed.activePhase?.index===0?'summary':selection.section);
 }
 if(window.K478_POPUP_BOOT)document.title=$('course-select').value+' · Unit '+$('unit-select').value+' · Lesson '+$('lesson-select').value+' · Lesson Workspace';
}
for(const id of ['source-select','course-select','unit-select','lesson-select'])$(id).addEventListener('change',saveLastLessonSelection);
window.addEventListener('pagehide',saveLastLessonSelection);
function restoreWorkspaceSelection(){
 const boot=window.K478_POPUP_BOOT;if(!boot)return;
 document.body.classList.add('workspace-window');configurePresentationHeader();
 if(['public','ilc'].includes(boot.source)){$('source-select').value=boot.source;$('source-select').dispatchEvent(new Event('change'));}
 if(boot.settings&&typeof boot.settings==='object'&&!Array.isArray(boot.settings))personalSettings=removePDFCooldowns(boot.settings);
 if(Object.hasOwn(CATALOG,boot.course)){$('course-select').value=boot.course;units();}
 const unit=CATALOG[$('course-select').value].find(u=>String(u.number)===String(boot.unit));
 if(unit){$('unit-select').value=String(unit.number);lessons();if(unit.lessons.some(l=>String(l.number)===String(boot.lesson))){$('lesson-select').value=String(boot.lesson);selectLesson();}}
 if(fields.some(f=>f[0]===boot.section)){supplementalContext=source+'|'+key()+'|'+boot.section;supplementalView=Object.hasOwn(supplementalButtons,boot.view)?boot.view:'original';openSection(boot.section);}
 document.title=$('course-select').value+' · Unit '+$('unit-select').value+' · Lesson '+$('lesson-select').value+' · Lesson Workspace';
 $('workspace-message').textContent='';
}

const framingTopics=[
 ["open-learning-goal-prompt","learning-goal-prompt-text","What is today's learning goal?",false],
 ['open-learning-goal','published-learning-goal-text','Learning Goal',false],
 ['open-essential-question','essential-question-text','Essential Question',true],
 ['open-enduring-understanding','enduring-understanding-text','Enduring Understanding',true]
];
let activeFramingButton=null;
function resetFramingFocus(){
 if(activeFramingButton){activeFramingButton.setAttribute('aria-expanded','false');activeFramingButton.focus();activeFramingButton=null;}
}
function closeFramingDialog(){
 const dialog=$('framing-dialog');if(dialog.open)dialog.close();resetFramingFocus();syncToolPane3();
}
let framingPanelPosition=null,framingPanelDrag=null;
function framingBounds(){
 const header=$('learning-header').getBoundingClientRect(),flow=$('lesson-flow-pane').getBoundingClientRect();
 return {left:Math.max(8,flow.right+12),top:Math.max(8,header.bottom+8),right:window.innerWidth-8,bottom:window.innerHeight-8};
}
function boundedPanelPosition(x,y,width,height,bounds){
 return {left:Math.max(bounds.left,Math.min(x,Math.max(bounds.left,bounds.right-width))),top:Math.max(bounds.top,Math.min(y,Math.max(bounds.top,bounds.bottom-height)))};
}
function positionFramingPanel(){
 const dialog=$('framing-dialog');if(!dialog.open||dialog.dataset.freePosition==='true')return;
 const bounds=framingBounds(),width=Math.max(120,Math.min(650,bounds.right-bounds.left));
 dialog.style.width=width+'px';dialog.style.maxHeight=Math.max(60,bounds.bottom-bounds.top)+'px';
 const box=dialog.getBoundingClientRect();
 const desired=framingPanelPosition||{left:bounds.left+(bounds.right-bounds.left-width)/2,top:bounds.top};
 framingPanelPosition=boundedPanelPosition(desired.left,desired.top,box.width,box.height,bounds);
 dialog.style.left=framingPanelPosition.left+'px';dialog.style.top=framingPanelPosition.top+'px';stretchPopoutToPage(dialog);
}
const framingHandle=$('framing-dialog').querySelector('.framing-dialog-header');
framingHandle.title='Drag to move this panel';
framingHandle.addEventListener('pointerdown',event=>{
 if(event.button!==0||event.target.closest('button'))return;
 const rect=$('framing-dialog').getBoundingClientRect();
 framingPanelDrag={id:event.pointerId,x:event.clientX,y:event.clientY,left:rect.left,top:rect.top};
 framingHandle.setPointerCapture(event.pointerId);event.preventDefault();
});
framingHandle.addEventListener('pointermove',event=>{
 if(!framingPanelDrag||event.pointerId!==framingPanelDrag.id)return;
 const dialog=$('framing-dialog'),rect=dialog.getBoundingClientRect();
 framingPanelPosition=boundedPanelPosition(framingPanelDrag.left+event.clientX-framingPanelDrag.x,framingPanelDrag.top+event.clientY-framingPanelDrag.y,rect.width,rect.height,framingBounds());
 dialog.style.left=framingPanelPosition.left+'px';dialog.style.top=framingPanelPosition.top+'px';
});
for(const name of ['pointerup','pointercancel','lostpointercapture'])framingHandle.addEventListener(name,()=>{framingPanelDrag=null;});
window.addEventListener('resize',positionFramingPanel);
if(typeof ResizeObserver!=='undefined'){const framingHeaderObserver=new ResizeObserver(positionFramingPanel);framingHeaderObserver.observe($('learning-header'));}
function openFramingDialog(topic){
 closePresentationLessonMenu();
 syncPopupObjectives();
 const [buttonId,textId,title,suggested]=topic;
 const card={'open-learning-goal':'goal','open-essential-question':'question','open-enduring-understanding':'understanding'}[buttonId];
 if(card&&window.toggleNexusPhaseCard?.(card))return;
 const existing=$('framing-dialog');if(existing.open&&existing.dataset.topic===buttonId){closeFramingDialog();syncToolPane3();return;}
 $('objective-vocabulary-panel').hidden=true;$('open-vocabulary').setAttribute('aria-expanded','false');
 if(activeFramingButton)activeFramingButton.setAttribute('aria-expanded','false');
 activeFramingButton=$(buttonId);activeFramingButton.setAttribute('aria-expanded','true');
 $('framing-dialog-title').textContent=title;
 const note=$('framing-dialog-note');note.textContent='Suggested: ';note.hidden=!suggested||Boolean(lessonFraming());
 $('framing-dialog-content').replaceChildren(note,document.createTextNode($(textId).textContent));
 const dialog=$('framing-dialog');dialog.dataset.topic=buttonId;
 if(!dialog.open)dialog.show();placePopout(dialog);$('close-framing-dialog').focus();
}
framingTopics.forEach(topic=>$(topic[0]).addEventListener('click',()=>openFramingDialog(topic)));
// Keep quick icon state synchronized with actual panel visibility.
function syncQuickIconState(){
 const dialog=$('framing-dialog'), vocab=$('objective-vocabulary-panel');
 for(const topic of framingTopics){const button=$(topic[0]);const active=dialog.open&&dialog.dataset.topic===topic[0];button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-expanded',String(active));}
 const active=!vocab.hidden;$('open-vocabulary').setAttribute('aria-pressed',String(active));$('open-vocabulary').setAttribute('aria-expanded',String(active));
}
const quickStateObserver=new MutationObserver(syncQuickIconState);
quickStateObserver.observe($('framing-dialog'),{attributes:true,attributeFilter:['open','data-topic']});
quickStateObserver.observe($('objective-vocabulary-panel'),{attributes:true,attributeFilter:['hidden']});
syncQuickIconState();
$('close-framing-dialog').addEventListener('click',closeFramingDialog);
$('framing-dialog').addEventListener('cancel',event=>{event.preventDefault();closeFramingDialog();});
$('framing-dialog').addEventListener('close',()=>{if(!$('framing-dialog').open)resetFramingFocus();});
$('framing-dialog').addEventListener('click',event=>{if(event.target===$('framing-dialog')){const box=$('framing-dialog').getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)closeFramingDialog();}});

let materialOverlayTrigger=null;
let materialsExpanded=false;
function positionExpandedMaterial(){
 if(!materialsExpanded)return;
 const flow=$('lesson-flow-pane'),width=window.innerWidth||1000;
 const gap=typeof window.getComputedStyle==='function'?(parseFloat(window.getComputedStyle(flow.parentElement).columnGap)||12):12;
 const left=Math.max(0,Math.min(Math.round(flow.getBoundingClientRect().right+gap),width-160));
 const docked=document.body.classList.contains('calculator-docked');
 const right=docked?$('calculator-dialog').getBoundingClientRect().left:width-68;
 const objective=$('objective-text').closest('.admin-objective').getBoundingClientRect();
 const top=Math.max(0,Math.ceil(objective.bottom+8));
 $('materials-dialog').style.setProperty('--material-popout-top',top+'px');
 $('materials-dialog').style.left=left+'px';$('materials-dialog').style.width=Math.max(160,right-left-(docked?10:0))+'px';
}
function expandMaterial(event){
 if(materialsExpanded||$('material-frame').hidden)return;materialOverlayTrigger=event&&event.currentTarget||$('expand-material');closePresentationLessonMenu();syncPopupObjectives();
 const dialog=$('materials-dialog');materialsExpanded=true;document.body.classList.add('materials-overlay-open');positionExpandedMaterial();
 dialog.classList.add('materials-expanded');highlightPopout(dialog);dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','false');dialog.setAttribute('aria-describedby','material-time-elapsed material-time-remaining');
 $('presentation-materials').setAttribute('aria-expanded','true');$('expand-material').setAttribute('aria-expanded','true');$('expand-material').hidden=true;$('close-material-overlay').hidden=false;
 // Promote the existing viewer to a modal without moving or reloading its iframe.
 dialog.close();dialog.setAttribute('aria-modal','false');dialog.show();positionExpandedMaterial();placeMaterialExpand();
 try{const inline=$('material-frame').contentDocument?.getElementById('inline-material-expand');if(inline)inline.focus({preventScroll:true});else $('close-material-overlay').focus();}catch(e){$('close-material-overlay').focus();}
}
function closeMaterialOverlay(){
 if(!materialsExpanded)return;$('materials-dialog').classList.remove('prominent-popout');finishAnnotationInput();const panel=$('materials-dialog');delete panel.dataset.freePosition;for(const property of ['position','left','top','right','bottom','width','height','max-width','max-height','min-width','min-height','margin','transform','overflow','box-sizing'])panel.style.removeProperty(property);materialsExpanded=false;document.body.classList.remove('materials-overlay-open');
 const dialog=$('materials-dialog');dialog.close();dialog.classList.remove('materials-expanded');dialog.style.left='';dialog.style.width='';dialog.style.removeProperty('--material-popout-top');dialog.setAttribute('role','region');dialog.removeAttribute('aria-modal');dialog.removeAttribute('aria-describedby');dialog.show();
 $('presentation-materials').setAttribute('aria-expanded','false');$('expand-material').setAttribute('aria-expanded','false');$('expand-material').hidden=$('material-frame').hidden;$('close-material-overlay').hidden=true;
 placeMaterialExpand();
 if(materialOverlayTrigger){materialOverlayTrigger.focus();materialOverlayTrigger=null;}else if(!$('expand-material').hidden)$('expand-material').focus();
}
if(typeof window.addEventListener==='function')window.addEventListener('resize',positionExpandedMaterial);
$('expand-material').addEventListener('click',expandMaterial);
$('close-material-overlay').addEventListener('click',closeMaterialOverlay);
$('materials-dialog').addEventListener('cancel',event=>{if(materialsExpanded){event.preventDefault();closeMaterialOverlay();}});
$('materials-dialog').addEventListener('close',()=>{if(materialsExpanded&&!$('materials-dialog').open)closeMaterialOverlay();});
$('materials-dialog').addEventListener('click',event=>{if(materialsExpanded&&event.target===$('materials-dialog')){const box=$('materials-dialog').getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)closeMaterialOverlay();}});

const CALCULATORS={
 ti84:{title:'TI-84 Calculator',url:'https://ti84calculator.io/ti84calc',frame:'calculator-ti84-frame',note:'The calculator used on k478.org · Independent website.'},
 desmos:{title:'Desmos Graphing Calculator',url:'https://www.desmos.com/calculator',frame:'calculator-desmos-frame',note:'Desmos Graphing Calculator'}
};
function openExternalDesmos(equation=''){
 let copied=Promise.resolve(false);
 if(equation&&navigator.clipboard){
  copied=navigator.clipboard.writeText(equation).then(()=>true,()=>false);
 }
 window.open(CALCULATORS.desmos.url,'_blank','noopener');
 return copied;
}
let calculatorReturnFocus=null,desmosReturnFocus=null,calculatorsSwapped=false;
const calculatorPanels={ti84:$('calculator-dialog'),desmos:$('desmos-dialog')};
function calculatorIsOpen(kind){
 const panel=calculatorPanels[kind];
 return panel.open&&!panel.hidden;
}
const calculatorFrameWrap=$('calculator-dialog').querySelector('.calculator-frame-wrap');if(calculatorFrameWrap){['calculator-in-frame-close','ti84-normal-layout','ti84-flipped-layout','toggle-ti84-layout','full-desmos-graph','toggle-calculator-size','expand-calculator'].forEach(id=>{const control=$(id);if(control)calculatorFrameWrap.appendChild(control);});}
let ti84ContentHeight=604;
function calculatorFitGeometry(width,height,contentHeight){
 const surfaceWidth=contentHeight*258/604;
 const nativeWidth=Math.max(300,surfaceWidth+32);
 // Maximize the calculator housing, rather than fitting the source page's blank margins.
 const widthFactor=1.15;
 const scale=Math.max(0.001,Math.min(width/(surfaceWidth*widthFactor),height/contentHeight));
 const scaleX=scale*widthFactor;
 return {nativeWidth,scale,scaleX,left:-(nativeWidth-surfaceWidth)*scaleX/2};
}
function ensureTI84SplitView(wrap){
 let split=document.getElementById('ti84-split-view');
 if(split)return split;
 split=document.createElement('div');split.id='ti84-split-view';split.hidden=true;
 split.innerHTML='<div class="ti84-split-panel ti84-screen-panel"><iframe id="calculator-ti84-screen-split" title="TI-84 screen panel" allowfullscreen></iframe></div><div class="ti84-split-panel ti84-keypad-panel"><iframe id="calculator-ti84-keypad-split" title="TI-84 keypad panel" allowfullscreen></iframe></div>';
 wrap.appendChild(split);
 const url=CALCULATORS.ti84.url;split.querySelectorAll('iframe').forEach(frame=>{frame.src=url;});
 return split;
}
function positionTI84Controls(dialog,frame){
 const box=frame.getBoundingClientRect();
 if(!box.width||!box.height)return;
 const scaleX=box.width/frame.offsetWidth,scaleY=box.height/frame.offsetHeight;
 // The centered faceplate spans 256 SVG units and the controls sit 8 units inside its right edge.
 const faceplateInset=120*ti84ContentHeight/604;
 const right=box.left+box.width/2+faceplateInset*scaleX-dialog.getBoundingClientRect().left;
 dialog.style.setProperty('--ti84-controls-right',right+'px');
 dialog.style.setProperty('--ti84-control-size',Math.min(24,20*scaleY*ti84ContentHeight/604)+'px');
}
function fitCalculatorViewport(){
 if(!calculatorIsOpen('ti84'))return;
 const frame=$('calculator-ti84-frame'),dialog=$('calculator-dialog'),wrap=frame.parentElement;
 if(dialog.hasAttribute('data-calculator-column2')){
  const height=dialog.parentElement.clientHeight;
  if(height)dialog.style.setProperty('--ti84-section-height',height+'px');
 }
 const rotation=dialog.classList.contains('ti84-layout-normal')?-90:dialog.classList.contains('ti84-layout-flipped')?90:0;
 const horizontal=rotation!==0;
 if(dialog.hasAttribute('data-calculator-tool')&&!horizontal){
  // Fit the whole SVG and leave clearance for iframe and pane rounding.
  const unit=ti84ContentHeight/604;
  const faceplateWidth=258*unit;
  const nativeWidth=Math.max(300,faceplateWidth+32);
  const edgeGap=6;
  let availableWidth=wrap.clientWidth;
  let availableHeight=wrap.clientHeight;
  if(innerWidth>700&&dialog.parentElement.id==='pane3-tool-layer'){
   const bounds=wrap.getBoundingClientRect();
   const viewport=document.documentElement;
   availableWidth=Math.min(availableWidth,viewport.clientWidth-bounds.left);
   availableHeight=Math.min(availableHeight,viewport.clientHeight-bounds.top);
  }
  if(availableWidth<=2*edgeGap||availableHeight<=2*edgeGap)return;
  const scale=Math.min((availableWidth-2*edgeGap)/faceplateWidth,
   (availableHeight-2*edgeGap)/ti84ContentHeight);
  const splitView=$('ti84-split-view');
  if(splitView)splitView.hidden=true;
  wrap.style.removeProperty('--ti84-layout-width');
  wrap.style.removeProperty('--ti84-layout-height');
  frame.hidden=false;
  frame.style.width=nativeWidth+'px';
  frame.style.height=(Math.max(604,ti84ContentHeight)+150)+'px';
  frame.style.left=((availableWidth-nativeWidth*scale)/2)+'px';
  frame.style.top=(edgeGap-78*scale)+'px';
  frame.style.transformOrigin='top left';
  frame.style.transform='scale('+scale+','+scale+')';
  positionTI84Controls(dialog,frame);
  return;
 }
 const h=Math.max(1,wrap.clientHeight-2);
 const w=Math.max(1,wrap.clientWidth-2);
 const g=calculatorFitGeometry(w,h,ti84ContentHeight);
 const visibleWidth=ti84ContentHeight*258/604*g.scaleX,visibleHeight=ti84ContentHeight*g.scale;
 const calculatorDisplayScale=1,displayWidth=visibleWidth,displayHeight=visibleHeight;
 dialog.style.setProperty('--ti84-crop-width',displayWidth+'px');
 dialog.style.setProperty('--ti84-crop-height',displayHeight+'px');
 document.documentElement.style.setProperty('--ti84-crop-column',Math.ceil(displayWidth+2)+'px');
 frame.style.width=g.nativeWidth+'px';frame.style.height=(ti84ContentHeight+150)+'px';frame.style.transformOrigin=horizontal?'center center':'top left';
 if(horizontal){
  const splitView=ensureTI84SplitView(wrap),screenPanel=splitView.querySelector('.ti84-screen-panel'),keypadPanel=splitView.querySelector('.ti84-keypad-panel'),screenFrame=splitView.querySelector('#calculator-ti84-screen-split'),keypadFrame=splitView.querySelector('#calculator-ti84-keypad-split');
  const screenCut=displayHeight*.38,splitHeight=Math.max(240,displayHeight*.70);
  frame.hidden=true;splitView.hidden=false;splitView.style.width='100%';splitView.style.height=splitHeight+'px';wrap.style.setProperty('--ti84-layout-width','100%');wrap.style.setProperty('--ti84-layout-height',splitHeight+'px');
  screenPanel.style.height=splitHeight+'px';keypadPanel.style.height=splitHeight+'px';
  [screenFrame,keypadFrame].forEach((part,index)=>{part.style.width=g.nativeWidth+'px';part.style.height=(ti84ContentHeight+150)+'px';part.style.transform='scale('+(g.scaleX*calculatorDisplayScale)+','+(g.scale*calculatorDisplayScale)+')';part.style.left=(-(g.nativeWidth*g.scaleX-visibleWidth)*calculatorDisplayScale/2)+'px';part.style.top=((index===0?-74*g.scale*calculatorDisplayScale:-(screenCut+74*g.scale*calculatorDisplayScale)))+'px';part.style.clipPath='none';});
  screenFrame.style.clipPath='inset(0 0 '+Math.max(0,displayHeight-screenCut)+'px 0)';
  if(dialog.classList.contains('ti84-layout-flipped')){splitView.appendChild(keypadPanel);splitView.appendChild(screenPanel);}else{splitView.appendChild(screenPanel);splitView.appendChild(keypadPanel);}
 }
 else{const splitView=document.getElementById('ti84-split-view');if(splitView)splitView.hidden=true;frame.hidden=false;wrap.style.removeProperty('--ti84-layout-width');wrap.style.removeProperty('--ti84-layout-height');frame.style.left=(1+(w-displayWidth)/2-(g.nativeWidth*g.scaleX-visibleWidth)*calculatorDisplayScale/2)+'px';frame.style.top=(1-74*g.scale*calculatorDisplayScale)+'px';frame.style.transform='rotate(0deg) scale('+(g.scaleX*calculatorDisplayScale)+','+(g.scale*calculatorDisplayScale)+')';positionTI84Controls(dialog,frame);}
}
window.addEventListener('message',event=>{
 if(event.origin!=='https://ti84calculator.io'||event.source!==$('calculator-ti84-frame').contentWindow)return;
 const height=event.data?.height;
 if(event.data?.type!=='updateHeight'||typeof height!=='number'||!Number.isFinite(height)||height<250||height>4000)return;
 ti84ContentHeight=height-150;fitCalculatorViewport();
});
$('calculator-ti84-frame').addEventListener('load',()=>requestAnimationFrame(fitCalculatorViewport));
if(typeof ResizeObserver!=='undefined'){
 const observer=new ResizeObserver(fitCalculatorViewport);
 for(const element of [$('calculator-ti84-frame').parentElement,$('materials-dialog'),$('learning-header')])observer.observe(element);
}
window.addEventListener('resize',()=>requestAnimationFrame(fitCalculatorViewport));
function openCalculator(kind,trigger,review=null){
 const config=CALCULATORS[kind],panel=calculatorPanels[kind];
 if(!config)return;
 if(kind==='desmos'&&externalDesmos){openExternalDesmos();return;}
 const wasOpen=calculatorIsOpen(kind);
 if(kind==='desmos'){
  setGraphEquationReview(review);
  if(!wasOpen)desmosReturnFocus=trigger||$('open-desmos');
 }else{
  if(!wasOpen){
   calculatorReturnFocus=trigger||$('open-ti84');
  }
  $('calculator-title').textContent=config.title;
  $('calculator-source-note').textContent=config.note;
  $('calculator-original').href=config.url;
  $('calculator-ti84-frame').hidden=false;
  if(!$('calculator-ti84-frame').getAttribute('src'))$('calculator-ti84-frame').src=config.url;
  const restore=$('restore-minimized-calculator');
  if(restore)restore.hidden=true;
 }
 if(document.body.classList.contains('writing-board-docked'))closeWritingBoard();
 panel.hidden=false;
 panel.style.removeProperty('display');
 if(!panel.open)panel.show();
 syncPopupObjectives();
 positionThirdPaneCalculator();
 if(kind==='ti84'&&!wasOpen&&panel.hasAttribute('data-calculator-column2')){
  window.revealNexusLessonPopout?.(panel);
 }
 if(kind==='desmos'){
  if(!lessonDesmos)ensureLessonDesmos().catch(()=>{
   if(!calculatorIsOpen('desmos')||lessonDesmos)return;
   const frame=$(config.frame);
   if(!frame.getAttribute('src'))frame.src=config.url;
   frame.hidden=false;
  });
  syncLessonDesmos();
 }
}
const geometryLauncher=$('open-desmos-geometry');
let geometryPanel;
function closeDesmosGeometry(){
 geometryPanel.hidden=true;
 geometryLauncher.setAttribute('aria-expanded','false');
 geometryLauncher.focus({preventScroll:true});
}
geometryLauncher.addEventListener('click',event=>{
 if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 event.preventDefault();
 if(geometryPanel&&!geometryPanel.hidden){
  closeDesmosGeometry();
  return;
 }
 if(!geometryPanel){
  geometryPanel=document.createElement('section');
  geometryPanel.id='desmos-geometry-panel';
  geometryPanel.setAttribute('aria-label','Desmos Geometry');
  geometryPanel.innerHTML='<header><strong>Desmos Geometry</strong><button type="button" data-close aria-label="Close Desmos Geometry">×</button></header><iframe title="Desmos Geometry construction workspace" allowfullscreen></iframe>';
  geometryPanel.querySelector('[data-close]').addEventListener('click',closeDesmosGeometry);
  document.body.append(geometryPanel);
 }
 geometryPanel.hidden=false;
 window.orderNexusLessonPopout?.(geometryPanel,true);
 window.dockNexusLessonPopout?.(geometryPanel);
 const geometryFrame=geometryPanel.querySelector('iframe');
 if(!geometryFrame.hasAttribute('src'))geometryFrame.src=geometryLauncher.href;
 geometryLauncher.setAttribute('aria-expanded','true');
 window.revealNexusLessonPopout?.(geometryPanel);
});

function calculatorPopoutPlacement(kind){
 // Align the detached window with the RIGHT edge of the middle materials pane,
 // not with the lesson-flow pane. Keep it in the third-column screen region.
 const middle=$('materials-dialog').getBoundingClientRect();
 const calculator=$('calculator-dialog').getBoundingClientRect();
 const screenLeft=Number(window.screen.availLeft)||0;
 const screenTop=Number(window.screen.availTop)||0;
 const screenRight=screenLeft+(Number(window.screen.availWidth)||window.innerWidth);
 const screenBottom=screenTop+(Number(window.screen.availHeight)||window.innerHeight);
 // screenX is the browser window's outer left; account for its side chrome.
 const sideChrome=Math.max(0,((window.outerWidth||window.innerWidth)-window.innerWidth)/2);
 const viewportLeft=(window.screenX||0)+sideChrome;
 const rail=$('presentation-toolbar').getBoundingClientRect();
 const safeRight=Math.min(screenRight,Math.floor(viewportLeft+rail.left-12));
 const desiredLeft=Math.ceil(viewportLeft+middle.right+6);
 const left=Math.max(screenLeft,Math.min(safeRight-180,desiredLeft));
 const width=Math.max(180,Math.floor(safeRight-left-sideChrome*2));
 const top=screenTop;
 const height=Math.max(240,Math.floor(screenBottom-screenTop));
 return {left,top,width,height};
}
function positionCalculatorPopout(popup,placement){
 try{popup.resizeTo(placement.width,placement.height);popup.moveTo(placement.left,placement.top);}catch(e){/* Browser window placement may be restricted. */}
}
function calculatorRestoreButton(){
 let button=$('restore-minimized-calculator');
 if(!button){
  button=document.createElement('button');
  button.id='restore-minimized-calculator';
  button.type='button';
  button.textContent='▣';
  button.title='Restore calculator';
  button.setAttribute('aria-label',button.title);
  document.body.append(button);
  button.addEventListener('click',()=>openCalculator('ti84'));
 }
 return button;
}
let ti84InColumn2=false,desmosInColumn2=false;
function calculatorsShareRightPanes(){
 return !ti84InColumn2&&!desmosInColumn2&&calculatorIsOpen('ti84')&&calculatorIsOpen('desmos');
}
function dockCalculatorPanel(panel){
 const kind=panel.dataset.calculatorTool;
 const inColumn2=kind==='desmos'?desmosInColumn2:ti84InColumn2&&Boolean($('nexus-overview-framing'));
 panel.toggleAttribute('data-calculator-column2',inColumn2);
 if(inColumn2){
  panel.removeAttribute('data-equation-side');
  // Start the TI-84 above the phase cards so the keypad is visible on open.
  if(kind==='ti84')panel.style.order='-10';
  window.dockNexusLessonPopout?.(panel);
  return;
 }
 if(kind==='ti84')panel.style.removeProperty('order');
 panel.removeAttribute('data-lesson-dock');
 const pair=kind==='desmos'&&equationGraphPlacement();
 const layer=pair?document.body:pane3ToolLayer();
 if(panel.parentElement!==layer){
  if(typeof layer.moveBefore==='function'&&panel.isConnected)layer.moveBefore(panel,null);
  else layer.appendChild(panel);
 }
 panel.toggleAttribute('data-equation-side',Boolean(pair));
 if(pair){
  panel.dataset.popoutPlacement='equation-side';
  panel.style.setProperty('--paired-graph-left',pair.left+'px');
  panel.style.setProperty('--paired-graph-top',pair.top+'px');
  panel.style.setProperty('--paired-graph-width',pair.width+'px');
  panel.style.setProperty('--paired-graph-height',pair.height+'px');
 }else{
  const right=calculatorsShareRightPanes()&&((kind==='ti84')!==calculatorsSwapped);
  panel.dataset.popoutPlacement=right?'pane4':'pane3';
 }
}
const ti84Pane3FitButton=$('fit-ti84-pane3');
function setTI84Pane3FullHeight(expanded){
 calculatorPanels.ti84.toggleAttribute('data-ti84-pane3-full-height',expanded);
 const label=expanded?'Restore TI-84 size and position':'Fit TI-84 to full Pane 3 height';
 ti84Pane3FitButton.title=label;
 ti84Pane3FitButton.setAttribute('aria-label',label);
 ti84Pane3FitButton.setAttribute('aria-pressed',String(expanded));
}
ti84Pane3FitButton.addEventListener('click',()=>{
 setTI84Pane3FullHeight(!calculatorPanels.ti84.hasAttribute('data-ti84-pane3-full-height'));
 requestAnimationFrame(fitCalculatorViewport);
});
function positionThirdPaneCalculator(){
 const both=calculatorsShareRightPanes();
 if(!calculatorIsOpen('ti84')&&!calculatorIsOpen('desmos'))calculatorsSwapped=false;
 document.body.toggleAttribute('data-dual-calculators',both);
 for(const [kind,panel] of Object.entries(calculatorPanels)){
  if(calculatorIsOpen(kind))dockCalculatorPanel(panel);
  panel.querySelector('[data-swap-calculators]').hidden=!both;
 }
 const ti84InPane3=calculatorIsOpen('ti84')&&!ti84InColumn2&&
  calculatorPanels.ti84.dataset.popoutPlacement==='pane3'&&innerWidth>700;
 ti84Pane3FitButton.hidden=!ti84InPane3;
 if(!ti84InPane3&&calculatorPanels.ti84.hasAttribute('data-ti84-pane3-full-height'))setTI84Pane3FullHeight(false);
 syncToolPane3();
 requestAnimationFrame(fitCalculatorViewport);
}
const ti84DockButton=calculatorPanels.ti84.querySelector('[data-dock-calculator]');
ti84DockButton.addEventListener('click',()=>{
 ti84InColumn2=!ti84InColumn2;
 const label=ti84InColumn2?'Dock TI-84 in Column 3':'Return TI-84 to Column 2, Section 3';
 ti84DockButton.title=label;
 ti84DockButton.setAttribute('aria-label',label);
 positionThirdPaneCalculator();
 if(ti84InColumn2)window.revealNexusLessonPopout?.(calculatorPanels.ti84);
});
const desmosDockButton=calculatorPanels.desmos.querySelector('[data-dock-calculator]');
function setDesmosColumn(inColumn2){
 desmosInColumn2=inColumn2;
 const label=inColumn2?'Return Desmos to calculator panes':'Dock Desmos in Column 2';
 desmosDockButton.title=label;
 desmosDockButton.setAttribute('aria-label',label);
 desmosDockButton.setAttribute('aria-pressed',String(inColumn2));
}
desmosDockButton.addEventListener('click',()=>{
 const panel=calculatorPanels.desmos;
 setDesmosColumn(!desmosInColumn2);
 if(desmosInColumn2)window.orderNexusLessonPopout?.(panel,true);
 positionThirdPaneCalculator();
 if(desmosInColumn2)window.revealNexusLessonPopout?.(panel);
});
function swapCalculators(){
 if(!calculatorsShareRightPanes())return;
 calculatorsSwapped=!calculatorsSwapped;
 positionThirdPaneCalculator();
}
for(const panel of Object.values(calculatorPanels)){
 const header=panel.querySelector('.calculator-header');
 const swap=header.querySelector('[data-swap-calculators]');
 swap.addEventListener('click',swapCalculators);
 let drag;
 header.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0||event.target.closest('button,a,input,select'))return;
  drag={id:event.pointerId,x:event.clientX,y:event.clientY};
  header.setPointerCapture(event.pointerId);
 });
 header.addEventListener('pointermove',event=>{
  if(drag?.id!==event.pointerId)return;
  const x=event.clientX-drag.x,y=event.clientY-drag.y;
  if(!drag.moved&&Math.hypot(x,y)<5)return;
  drag.moved=true;
  panel.style.translate=x+'px '+y+'px';
  event.preventDefault();
 });
 function finishDrag(event){
  if(drag?.id!==event.pointerId)return;
  const moved=drag.moved;
  drag=null;
  panel.style.removeProperty('translate');
  if(event.type!=='pointerup'||!moved||!calculatorsShareRightPanes())return;
  const rail=pane3ToolLayer().getBoundingClientRect();
  if(event.clientX<rail.left-24)return;
  const right=event.clientX>=rail.left+rail.width/2;
  if(right!==(panel.dataset.popoutPlacement==='pane4'))swapCalculators();
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])header.addEventListener(event,finishDrag);
}
window.addEventListener('resize',()=>requestAnimationFrame(positionThirdPaneCalculator));
const calculatorMinimizeButton=document.createElement('button');
calculatorMinimizeButton.type='button';
calculatorMinimizeButton.id='minimize-calculator';
calculatorMinimizeButton.hidden=true;
$('close-calculator').before(calculatorMinimizeButton);
$('minimize-calculator').addEventListener('click',()=>{
 calculatorPanels.ti84.hidden=true;
 calculatorRestoreButton().hidden=false;
 positionThirdPaneCalculator();
});
$('expand-calculator').addEventListener('click',()=>openCalculator('ti84'));
let calculatorResizing=false,calculatorResizeStartX=0,calculatorResizeStartWidth=0;
const calculatorResizeHandle=$('calculator-resize-handle');
calculatorResizeHandle.addEventListener('pointerdown',event=>{if(!document.body.classList.contains('calculator-docked')||event.button!==0)return;calculatorResizing=true;calculatorResizeStartX=event.clientX;calculatorResizeStartWidth=$('calculator-dialog').getBoundingClientRect().width;calculatorResizeHandle.setPointerCapture?.(event.pointerId);document.body.style.userSelect='none';document.body.style.cursor='col-resize';event.preventDefault();});
calculatorResizeHandle.addEventListener('pointermove',event=>{if(!calculatorResizing)return;const width=Math.max(300,Math.min(window.innerWidth-300,calculatorResizeStartWidth-(event.clientX-calculatorResizeStartX)));document.body.style.setProperty('--calculator-pane-width',width+'px');requestAnimationFrame(fitCalculatorViewport);event.preventDefault();});
const stopCalculatorResize=()=>{calculatorResizing=false;document.body.style.userSelect='';document.body.style.cursor='';};
for(const type of ['pointerup','pointercancel','lostpointercapture'])calculatorResizeHandle.addEventListener(type,stopCalculatorResize);
window.addEventListener('pointerup',stopCalculatorResize);
// Fallback resize capture: the entire left edge of Pane 3 acts as a draggable divider.
window.addEventListener('pointerdown',event=>{
 if(!document.body.classList.contains('calculator-docked')||document.body.classList.contains('calculator-screen-expanded')||event.button!==0)return;
 const dialog=$('calculator-dialog'),rect=dialog.getBoundingClientRect();
 if(event.clientX<rect.left-4||event.clientX>rect.left+28||event.clientY<rect.top||event.clientY>rect.bottom)return;
 calculatorResizing=true;calculatorResizeStartX=event.clientX;calculatorResizeStartWidth=rect.width;
 calculatorResizeHandle.setPointerCapture?.(event.pointerId);document.body.style.userSelect='none';document.body.style.cursor='col-resize';event.preventDefault();event.stopPropagation();
},true);
window.addEventListener('pointermove',event=>{
 if(!calculatorResizing)return;
 const width=Math.max(300,Math.min(window.innerWidth-300,calculatorResizeStartWidth-(event.clientX-calculatorResizeStartX)));
 document.body.style.setProperty('--calculator-pane-width',width+'px');requestAnimationFrame(fitCalculatorViewport);event.preventDefault();
},true);

function closeCalculator(kind='ti84'){
 const panel=calculatorPanels[kind];
 if(!panel)return;
 if(kind==='desmos'){
  setGraphEquationReview(null);
  panel.close();
  syncLessonDesmos();
  desmosReturnFocus?.focus();
  desmosReturnFocus=null;
 }else{
  const restore=$('restore-minimized-calculator');
  if(restore)restore.hidden=true;
  panel.close();
  calculatorReturnFocus?.focus();
  calculatorReturnFocus=null;
 }
 positionThirdPaneCalculator();
}
for(const [id,kind]of [['open-ti84','ti84'],['open-desmos','desmos'],['open-ti84-material','ti84'],['open-desmos-material','desmos']]){
 $(id).addEventListener('click',()=>{
  if(calculatorIsOpen(kind)){
   closeCalculator(kind);
   return;
  }
  if(kind==='desmos'){
   setDesmosColumn(true);
   window.orderNexusLessonPopout?.(calculatorPanels[kind],true);
  }
  openCalculator(kind,$(id));
  if(kind==='desmos')window.revealNexusLessonPopout?.(calculatorPanels[kind]);
 });
}
$('choose-ti84').addEventListener('click',()=>openCalculator('ti84'));
$('choose-desmos').addEventListener('click',()=>openCalculator('desmos'));
$('close-calculator').addEventListener('click',()=>closeCalculator('ti84'));
$('calculator-in-frame-close').addEventListener('click',()=>closeCalculator('ti84'));
for(const [kind,panel] of Object.entries(calculatorPanels)){
 panel.addEventListener('cancel',event=>{event.preventDefault();closeCalculator(kind);});
}

$('presentation-materials').addEventListener('click',expandMaterial);
// Keep the floating panel outside clipped headers and scrollable icon rails.
document.body.appendChild($('presentation-lesson-panel'));
positionPresentationMenu();
$('presentation-lesson-menu').addEventListener('toggle',positionPresentationMenu);
document.addEventListener('click',event=>{if(!$('presentation-lesson-menu').contains(event.target)&&!$('presentation-lesson-panel').contains(event.target))closePresentationLessonMenu();});
document.addEventListener('keydown',event=>{if(event.key==='Escape')closePresentationLessonMenu();});
window.visualViewport?.addEventListener('resize',positionPresentationMenu);
$('presentation-lesson-done').addEventListener('click',()=>{closePresentationLessonMenu();$('presentation-lesson-menu').querySelector('summary').focus();});
$('lesson-select').addEventListener('change',closePresentationLessonMenu);
if(typeof window.addEventListener==='function')window.addEventListener('resize',positionPresentationMenu);



// Nonmodal notes sheet: outside controls stay interactive while typing.
const notesKey='k478-lesson-notes-v1';
try{$('notes-sheet').value=localStorage.getItem(notesKey)||'';}catch(e){}
function saveNotes(){try{localStorage.setItem(notesKey,$('notes-sheet').value);$('notes-save-status').textContent='Saved on this browser.';}catch(e){$('notes-save-status').textContent='Browser storage unavailable. Copy your notes to keep them.';}}
let notesSaveTimer=null;
$('notes-sheet').addEventListener('input',()=>{clearTimeout(notesSaveTimer);$('notes-save-status').textContent='Saving…';notesSaveTimer=setTimeout(saveNotes,300);});
$('notes-sheet').addEventListener('blur',saveNotes);
window.closeClassroomToolbarTool=id=>{if(id==='calculator-dialog')closeCalculator('ti84');else if(id==='desmos-dialog')closeCalculator('desmos');else if(id==='notes-panel')closeWritingBoard();syncToolPane3();};
function closeWritingBoard(){
 finishBoardStroke();saveNotes();$('notes-panel').hidden=true;document.body.classList.remove('writing-board-docked');$('open-notes').setAttribute('aria-expanded','false');
}
function dockWritingBoard(){
 $('notes-panel').classList.remove('prominent-popout');
 const webDock=$('web-tools-pane');if(webDock){for(const item of webDock.children){if(item.dataset.freePosition!=='true')item.hidden=true;}syncWebToolsDock();}
 if(calculatorIsOpen('ti84')&&document.body.classList.contains('calculator-docked'))closeCalculator('ti84');
 const panel=$('notes-panel');for(const key of ['left','top','right','width','height','max-width','max-height'])panel.style.removeProperty(key);
 $('lesson-panes').appendChild(panel);document.body.classList.add('writing-board-docked');panel.hidden=false;
 $('board-popout').hidden=false;$('board-minimize').hidden=true;boardResizeHandle.hidden=false;
 $('open-notes').setAttribute('aria-expanded','true');placePopout(panel,true);requestAnimationFrame(renderBoard);
}
function floatWritingBoard(){
 const panel=$('notes-panel');document.body.classList.remove('writing-board-docked');document.body.appendChild(panel);
 const r=$('materials-dialog').getBoundingClientRect();
 const narrow=innerWidth<=700;
 panel.style.setProperty('left',(narrow?8:Math.max(8,r.left+8))+'px','important');
 panel.style.setProperty('top',(narrow?Math.max(8,innerHeight*.1):Math.max(8,r.top+8))+'px','important');
 resizeWritingBoard(Math.min(560,(narrow?innerWidth:r.width)-16),Math.min(620,(narrow?innerHeight*.75:r.height)-16));stretchPopoutToPage(panel);
 $('board-popout').hidden=true;$('board-minimize').hidden=false;requestAnimationFrame(renderBoard);
}
const boardHeader=$('notes-handle');
for(const [id,label,action]of [['board-popout','Pop Out ↗',floatWritingBoard],['board-minimize','Minimize ↙',dockWritingBoard]]){
 const button=$(id)||document.createElement('button');button.type='button';button.id=id;button.textContent=label;button.hidden=id==='board-minimize';button.addEventListener('click',action);boardHeader.insertBefore(button,$('close-notes'));
}
$('open-notes').addEventListener('click',()=>{const panel=$('notes-panel');if(!panel.hidden){closeWritingBoard();return;}panel.hidden=false;$('open-notes').setAttribute('aria-expanded','true');floatWritingBoard();if(boardTool==='text')$('notes-sheet').focus();});
$('close-notes').addEventListener('click',()=>{closeWritingBoard();$('open-notes').focus();});
window.addEventListener('pagehide',saveNotes);
let notesDrag=null;
$('notes-handle').addEventListener('pointerdown',event=>{if(document.body.classList.contains('writing-board-docked'))return;if(event.button!==0||event.target.closest('button'))return;const r=$('notes-panel').getBoundingClientRect();notesDrag={id:event.pointerId,x:event.clientX,y:event.clientY,left:r.left,top:r.top};$('notes-handle').setPointerCapture(event.pointerId);event.preventDefault();});
$('notes-handle').addEventListener('pointermove',event=>{if(!notesDrag||event.pointerId!==notesDrag.id)return;const panel=$('notes-panel'),r=panel.getBoundingClientRect();panel.style.setProperty('left',Math.max(8,Math.min(innerWidth-r.width-8,notesDrag.left+event.clientX-notesDrag.x))+'px','important');panel.style.setProperty('top',Math.max(8,Math.min(innerHeight-r.height-8,notesDrag.top+event.clientY-notesDrag.y))+'px','important');panel.style.setProperty('right','auto','important');});
for(const type of ['pointerup','pointercancel','lostpointercapture'])$('notes-handle').addEventListener(type,()=>{notesDrag=null;});


function isHardwarePenEraser(event){return event.pointerType==='eraser'||event.pointerType==='pen'&&(event.button===5||(event.buttons&32)!==0);}
// Strokes use normalized coordinates, so resizing preserves the drawing.
let boardTool='pen',boardColor='#1756c2',boardStrokes=[],boardStroke=null,boardPointer=null,boardHardwareEraserPointer=null;
const boardKey='k478-writing-board-v1';
try{const saved=JSON.parse(localStorage.getItem(boardKey)||'[]');if(Array.isArray(saved))boardStrokes=saved;}catch(e){}
function saveBoard(){try{localStorage.setItem(boardKey,JSON.stringify(boardStrokes));$('notes-save-status').textContent='Board saved on this browser.';}catch(e){$('notes-save-status').textContent='Board is available for this session; browser storage is full.';}}
function renderBoard(){
 const canvas=$('board-canvas'),box=canvas.getBoundingClientRect();if(!box.width||!box.height)return;
 const ratio=window.devicePixelRatio||1;const width=Math.round(box.width*ratio),height=Math.round(box.height*ratio);
 if(canvas.width!==width)canvas.width=width;
 if(canvas.height!==height)canvas.height=height;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 ctx.setTransform(ratio,0,0,ratio,0,0);
 ctx.clearRect(0,0,box.width,box.height);ctx.lineCap='round';ctx.lineJoin='round';
 for(const stroke of [...boardStrokes,...(boardStroke?[boardStroke]:[])]){
  if(!stroke.points?.length)continue;
  // Draw each translucent highlight once so overlapping segments do not darken the stroke.
  ctx.globalAlpha=stroke.tool==='highlighter'?.3:1;ctx.strokeStyle=stroke.color;ctx.fillStyle=stroke.color;ctx.lineWidth=stroke.tool==='highlighter'?20:3;
  const points=stroke.points;ctx.beginPath();ctx.moveTo(points[0][0]*box.width,points[0][1]*box.height);
  for(const point of points.slice(1))ctx.lineTo(point[0]*box.width,point[1]*box.height);
  if(points.length===1){ctx.arc(points[0][0]*box.width,points[0][1]*box.height,ctx.lineWidth/2,0,Math.PI*2);ctx.fill();}else ctx.stroke();
 }
 ctx.globalAlpha=1;
}
function boardPoint(event){const r=$('board-canvas').getBoundingClientRect();return [Math.max(0,Math.min(1,(event.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(event.clientY-r.top)/r.height))];}
// Measure distance to stroke segments, including long gaps between samples.
function inkSegmentHit(points,x,y,radius){
 for(let i=0;i<points.length;i++){
  const a=points[Math.max(0,i-1)],b=points[i],dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy;
  const t=length?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/length)):0;
  if(Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)<=radius)return true;
 }return false;
}
function eraseBoardAt(event){
 const r=$('board-canvas').getBoundingClientRect();
 const index=boardStrokes.findLastIndex(stroke=>inkSegmentHit(stroke.points.map(p=>[r.left+p[0]*r.width,r.top+p[1]*r.height]),event.clientX,event.clientY,20));
 if(index>=0){boardStrokes.splice(index,1);saveBoard();renderBoard();}
}
// A visible touch-sized corner grip works with finger, stylus and mouse.
const boardResizeHandle=$('board-resize-handle')||document.createElement('button');boardResizeHandle.type='button';boardResizeHandle.id='board-resize-handle';boardResizeHandle.textContent='◢';boardResizeHandle.title='Drag to resize the writing board';boardResizeHandle.setAttribute('aria-label','Resize writing board; use arrow keys or drag');$('notes-panel').appendChild(boardResizeHandle);
let boardResizeDrag=null;
function resizeWritingBoard(width,height){
 if(document.body.classList.contains('writing-board-docked')){const w=Math.max(240,Math.min(width,innerWidth-280));document.body.style.setProperty('--writing-board-width',w+'px');requestAnimationFrame(renderBoard);return;}
 const panel=$('notes-panel'),r=panel.getBoundingClientRect(),vw=window.visualViewport?.width||innerWidth,vh=window.visualViewport?.height||innerHeight;
 const left=Math.max(8,Math.min(r.left,vw-218)),top=Math.max(8,Math.min(r.top,vh-188));
 const values={left:left+'px',top:top+'px',right:'auto',width:Math.max(210,Math.min(width,vw-left-8))+'px',height:Math.max(180,Math.min(height,vh-top-8))+'px','max-width':Math.max(210,vw-left-8)+'px','max-height':Math.max(180,vh-top-8)+'px'};
 for(const [key,value]of Object.entries(values))panel.style.setProperty(key,value,'important');
 requestAnimationFrame(renderBoard);
}
boardResizeHandle.addEventListener('pointerdown',event=>{if(event.button!==0&&event.pointerType!=='touch'&&event.pointerType!=='pen')return;finishBoardStroke();const r=$('notes-panel').getBoundingClientRect();boardResizeDrag={id:event.pointerId,x:event.clientX,y:event.clientY,width:r.width,height:r.height};boardResizeHandle.setPointerCapture(event.pointerId);event.preventDefault();event.stopPropagation();});
boardResizeHandle.addEventListener('pointermove',event=>{if(boardResizeDrag?.id!==event.pointerId)return;resizeWritingBoard(boardResizeDrag.width+event.clientX-boardResizeDrag.x,boardResizeDrag.height+event.clientY-boardResizeDrag.y);event.preventDefault();});
for(const type of ['pointerup','pointercancel','lostpointercapture'])boardResizeHandle.addEventListener(type,()=>{boardResizeDrag=null;});
boardResizeHandle.addEventListener('keydown',event=>{const steps={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]},step=steps[event.key];if(!step)return;const r=$('notes-panel').getBoundingClientRect();resizeWritingBoard(r.width+step[0],r.height+step[1]);event.preventDefault();});
window.addEventListener('resize',()=>{if(!$('notes-panel').hidden){const r=$('notes-panel').getBoundingClientRect();resizeWritingBoard(r.width,r.height);}});

$('board-canvas').addEventListener('pointerdown',event=>{if(isHardwarePenEraser(event)){finishBoardStroke();boardPointer=event.pointerId;boardHardwareEraserPointer=event.pointerId;eraseBoardAt(event);captureInkPointer(event.currentTarget,event.pointerId);event.preventDefault();return;}if(event.button!==0)return;if(boardPointer!==null){if(event.pointerType==='touch')return;finishBoardStroke();}minimizeAnnotationTools();boardPointer=event.pointerId;if(boardTool==='eraser'){eraseBoardAt(event);captureInkPointer($('board-canvas'),event.pointerId);event.preventDefault();return;}boardStroke={tool:boardTool,color:boardColor,points:[boardPoint(event)]};captureInkPointer($('board-canvas'),event.pointerId);event.preventDefault();renderBoard();});
let boardRenderPending=false;
$('board-canvas').addEventListener('pointermove',event=>{if(event.pointerId!==boardPointer)return;if(event.pointerType==='mouse'&&event.buttons===0){finishBoardStroke(event);return;}if(boardTool==='eraser'||boardHardwareEraserPointer===event.pointerId){eraseBoardAt(event);event.preventDefault();return;}if(!boardStroke)return;const samples=event.getCoalescedEvents?.();for(const sample of samples?.length?samples:[event])boardStroke.points.push(boardPoint(sample));if(!boardRenderPending){boardRenderPending=true;requestAnimationFrame(()=>{boardRenderPending=false;renderBoard();});}});
function finishBoardStroke(event){if(event&&event.pointerId!==boardPointer)return;const pointer=boardPointer;boardPointer=null;boardHardwareEraserPointer=null;releaseInkPointer($('board-canvas'),pointer);if(boardStroke){boardStrokes.push(boardStroke);boardStroke=null;saveBoard();}boardPointer=null;renderBoard();}
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('board-canvas').addEventListener(event,finishBoardStroke);
document.querySelectorAll('[data-board-tool]').forEach(button=>button.addEventListener('click',()=>{finishBoardStroke();boardTool=button.dataset.boardTool;$('board-canvas').dataset.eraser=String(boardTool==='eraser');document.querySelectorAll('[data-board-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));$('board-drawing').hidden=boardTool==='text';$('notes-sheet').hidden=boardTool!=='text';if(boardTool==='text')$('notes-sheet').focus();else requestAnimationFrame(renderBoard);}));
document.querySelectorAll('[data-board-color]').forEach(button=>button.addEventListener('click',()=>{boardColor=button.dataset.boardColor;document.querySelectorAll('[data-board-color]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));}));
$('board-undo').addEventListener('click',()=>{boardStrokes.pop();saveBoard();renderBoard();});
$('board-clear').addEventListener('click',()=>{finishBoardStroke();if(boardStrokes.length&&confirm('Clear the drawing board?')){boardStrokes=[];saveBoard();renderBoard();}});
$('board-symbols-toggle').addEventListener('click',()=>{const panel=$('board-symbols'),open=panel.hidden;panel.hidden=!open;$('board-symbols-toggle').setAttribute('aria-expanded',String(open));if(open){boardTool='text';document.querySelectorAll('[data-board-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.boardTool==='text')));$('board-drawing').hidden=true;$('notes-sheet').hidden=false;$('notes-sheet').focus();}});
document.querySelectorAll('[data-symbol]').forEach(button=>button.addEventListener('click',()=>{const field=$('notes-sheet'),symbol=button.dataset.symbol;field.hidden=false;$('board-drawing').hidden=true;boardTool='text';document.querySelectorAll('[data-board-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.boardTool==='text')));field.focus();const start=field.selectionStart??field.value.length,end=field.selectionEnd??start;field.setRangeText(symbol,start,end,'end');field.dispatchEvent(new Event('input',{bubbles:true}));}));
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>requestAnimationFrame(renderBoard)).observe($('board-drawing'));


let paneHighlighterOn=false;
// Undo belongs to the visible lesson or overlay, never a previous iframe document.
let paneCanvasUndo=[];
function activeAnnotationInk(){try{if(!$('material-frame').hasAttribute('srcdoc'))return null;installAnchoredInk();return currentAnchoredInk();}catch(e){return null;}}
function annotationSnapshot(ink){return {strokes:ink.strokes.slice(),marks:Array.from(ink.doc.querySelectorAll('mark.lesson-text-highlight')).map(mark=>({mark,parent:mark.parentNode,children:Array.from(mark.childNodes)}))};}
function rememberAnnotationUndo(ink){if(!ink)return;ink.undo=ink.undo||[];ink.undo.push(annotationSnapshot(ink));if(ink.undo.length>50)ink.undo.shift();}
function rememberCanvasUndo(){paneCanvasUndo.push(panePenStrokes.slice());if(paneCanvasUndo.length>50)paneCanvasUndo.shift();}
function unwrapAnnotationMark(mark){const parent=mark.parentNode;if(!parent)return;while(mark.firstChild)parent.insertBefore(mark.firstChild,mark);mark.remove();}
function restoreAnnotationSnapshot(ink,snapshot){
 for(const stroke of ink.strokes)if(!snapshot.strokes.includes(stroke))stroke.path.remove();ink.strokes=snapshot.strokes.slice();
 for(const stroke of ink.strokes)if(stroke.path.parentNode!==ink.svg)ink.svg.appendChild(stroke.path);
 for(const mark of Array.from(ink.doc.querySelectorAll('mark.lesson-text-highlight')))if(!snapshot.marks.some(m=>m.mark===mark))unwrapAnnotationMark(mark);
 for(const saved of snapshot.marks)if(!saved.mark.isConnected&&saved.parent?.isConnected&&saved.children.length&&saved.children.every(node=>node.parentNode===saved.parent)){saved.parent.insertBefore(saved.mark,saved.children[0]);for(const node of saved.children)saved.mark.appendChild(node);}
 ink.geometryDirty=true;saveAnchoredInk(ink);renderAnchoredInk(ink.doc);
}
function undoPaneAnnotation(){
 finishAnnotationInput();const ink=activeAnnotationInk();
 if(ink){const snapshot=ink.undo?.pop();if(snapshot)restoreAnnotationSnapshot(ink,snapshot);else if(ink.strokes.length){ink.strokes.pop()?.path.remove();saveAnchoredInk(ink);renderAnchoredInk(ink.doc);}}
 else {const snapshot=paneCanvasUndo.pop();if(snapshot)panePenStrokes=snapshot;else panePenStrokes.pop();renderPaneInk();}
}
function clearPaneAnnotations(){
 finishAnnotationInput();const ink=activeAnnotationInk();
 if(ink){if(!ink.strokes.length&&!ink.doc.querySelector('mark.lesson-text-highlight'))return;rememberAnnotationUndo(ink);for(const stroke of ink.strokes)stroke.path.remove();ink.strokes=[];for(const mark of Array.from(ink.doc.querySelectorAll('mark.lesson-text-highlight')))unwrapAnnotationMark(mark);saveAnchoredInk(ink);renderAnchoredInk(ink.doc);}
 else {if(!panePenStrokes.length)return;rememberCanvasUndo();panePenStrokes=[];renderPaneInk();}
}

function highlightPaneSelection(doc){
 const selection=doc.getSelection();if(!selection||selection.isCollapsed||!selection.rangeCount)return false;
 const range=selection.getRangeAt(0);if(!doc.body.contains(range.commonAncestorContainer))return false;
 const nodes=[],walker=doc.createTreeWalker(doc.body,NodeFilter.SHOW_TEXT);
 let node;while(node=walker.nextNode()){
  if(!node.textContent.trim()||node.parentElement.closest('script,style,button,input,textarea,select,svg'))continue;
  if(range.intersectsNode(node))nodes.push(node);
 }
 if(nodes.length){installAnchoredInk(doc);rememberAnnotationUndo(anchoredInkDocs.get(doc));}
 let count=0;const color=$('pane-highlight-color').value;
 // Work backwards so splitting selected text does not disturb later offsets.
 for(const text of nodes.reverse()){
  const from=text===range.startContainer?range.startOffset:0;
  const to=text===range.endContainer?range.endOffset:text.length;
  if(to<=from)continue;
  if(to<text.length)text.splitText(to);
  const selected=from?text.splitText(from):text;
  const mark=doc.createElement('mark');mark.className='lesson-text-highlight';mark.style.backgroundColor=color;mark.style.color='#17252b';
  selected.parentNode.insertBefore(mark,selected);mark.appendChild(selected);count++;
 }
 if(count){selection.removeAllRanges();$('pane-highlight-status').textContent='Text highlighted.';}
 return count>0;
}
// Two-finger vertical navigation keeps the selected annotation tool enabled.
const lessonTwoFingerDocs=new WeakMap();
function installTwoFingerLessonScroll(doc,root){
 if(!doc?.body||!root||lessonTwoFingerDocs.has(doc))return;
 const state={points:new Map(),active:false,blocked:false,lastY:0,scroller:null,snapshot:null,suppressClickUntil:0};lessonTwoFingerDocs.set(doc,state);
 const inArea=target=>root.contains(target)&&!target.closest?.('button,a,input,select,textarea,summary,.web-tool-panel,.web-tool-header,.student-tools-bar,#notes-panel,#pane-ink-palette');
 const center=()=>{const points=Array.from(state.points.values()).slice(0,2);return points.reduce((sum,p)=>sum+p.y,0)/points.length;};
 const scrollTarget=target=>{for(let node=target?.nodeType===1?target:target?.parentElement;node&&root.contains(node);node=node.parentElement){const style=doc.defaultView.getComputedStyle(node);if(node.scrollHeight>node.clientHeight+1&&/(auto|scroll|overlay)/.test(style.overflowY))return node;if(node===root)break;}return doc===document?root:(doc.scrollingElement||doc.documentElement);};
 function snapshot(id,target){const ink=anchoredInkDocs.get(doc);return {id,target,ink,strokes:ink?.strokes.slice(),undoLength:ink?.undo?.length||0,canvasUndoLength:paneCanvasUndo.length,canvas:doc===document?panePenStrokes.slice():null};}
 function cancelTouchInk(){
  const saved=state.snapshot;if(!saved)return;
  const ink=saved.ink;
  if(ink){
   if(ink.pointer!==null&&ink.pointer!==saved.id)ink.finish?.();
   else {
    if(ink.live){ink.live.path.remove();ink.live=null;}const capture=ink.captureTarget;ink.captureTarget=null;ink.pointer=null;releaseInkPointer(capture,saved.id);
    if(ink.undo)ink.undo.length=saved.undoLength;
    if(saved.strokes){for(const stroke of ink.strokes)if(!saved.strokes.includes(stroke))stroke.path.remove();ink.strokes=saved.strokes.slice();for(const stroke of ink.strokes)if(!stroke.path.isConnected)ink.svg.appendChild(stroke.path);}
    clearTimeout(ink.saveTimer);ink.saveTimer=null;ink.geometryDirty=true;saveAnchoredInk(ink);renderAnchoredInk(doc);
   }
  }
  if(doc===document){if(panePenPointer===saved.id||panePenPointer==='touch'){panePenStroke=null;panePenPointer=null;releaseInkPointer($('pane-ink-canvas'),saved.id);if(saved.canvas)panePenStrokes=saved.canvas.slice();paneCanvasUndo.length=saved.canvasUndoLength;renderPaneInk();}else if(panePenPointer!==null)finishPaneInk(panePenPointer);}
 }
 function begin(){state.active=true;state.blocked=true;state.lastY=center();state.suppressClickUntil=Date.now()+500;cancelTouchInk();try{doc.getSelection()?.removeAllRanges();}catch(e){}}
 function consume(event){if(event.cancelable)event.preventDefault();event.stopImmediatePropagation();}
 function move(){const y=center(),delta=state.lastY-y;state.lastY=y;if(state.scroller&&Number.isFinite(delta))state.scroller.scrollTop+=delta;state.suppressClickUntil=Date.now()+500;}
 function end(id){state.points.delete(id);if(state.points.size<2)state.active=false;if(!state.points.size){state.blocked=false;state.snapshot=null;state.scroller=null;}}
 if(doc.defaultView.PointerEvent){
  doc.addEventListener('pointerdown',event=>{if(event.pointerType!=='touch'||!inArea(event.target)||!(panePenOn||paneHighlighterOn||paneEraserOn))return;if(!state.points.size){state.snapshot=snapshot(event.pointerId,event.target);state.scroller=scrollTarget(event.target);}state.points.set(event.pointerId,{y:event.clientY});if(state.points.size>=2&&!state.active)begin();if(state.blocked)consume(event);},true);
  doc.addEventListener('pointermove',event=>{if(event.pointerType!=='touch'||!state.points.has(event.pointerId))return;state.points.set(event.pointerId,{y:event.clientY});if(state.active)move();if(state.blocked)consume(event);},true);
  for(const type of ['pointerup','pointercancel'])doc.addEventListener(type,event=>{if(!state.points.has(event.pointerId))return;const blocked=state.blocked;end(event.pointerId);if(blocked)consume(event);},true);
 }else{
  const update=event=>{state.points.clear();for(const touch of Array.from(event.touches))if(inArea(touch.target))state.points.set(touch.identifier,{y:touch.clientY});};
  doc.addEventListener('touchstart',event=>{if(!(panePenOn||paneHighlighterOn||paneEraserOn))return;if(!state.points.size&&event.touches.length){const first=event.touches[0];if(!inArea(first.target))return;state.snapshot=snapshot('touch',first.target);state.scroller=scrollTarget(first.target);}update(event);if(state.points.size>=2&&!state.active)begin();if(state.blocked)consume(event);},{capture:true,passive:false});
  doc.addEventListener('touchmove',event=>{update(event);if(state.active&&state.points.size>=2)move();if(state.blocked)consume(event);},{capture:true,passive:false});
  for(const type of ['touchend','touchcancel'])doc.addEventListener(type,event=>{const blocked=state.blocked;update(event);if(state.points.size<2)state.active=false;if(!state.points.size){state.blocked=false;state.snapshot=null;state.scroller=null;}if(blocked)consume(event);},{capture:true,passive:false});
 }
 doc.addEventListener('click',event=>{if(inArea(event.target)&&Date.now()<state.suppressClickUntil)consume(event);},true);
 doc.defaultView.addEventListener('blur',()=>{state.points.clear();state.active=false;state.blocked=false;state.snapshot=null;state.scroller=null;});
}

function installPaneHighlighter(doc){
 if(doc.body.dataset.paneHighlighterReady)return;doc.body.dataset.paneHighlighterReady='true';
 const block=e=>{if(paneHighlighterOn){if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();}};
 doc.defaultView.addEventListener('contextmenu',block,true);doc.addEventListener('selectstart',block,true);
}
function updatePaneHighlighterAvailability(){
 const frame=$('material-frame'),webLesson=!frame.hidden&&frame.hasAttribute('srcdoc');
 $('toggle-pane-highlighter').disabled=false;$('pane-highlight-color').disabled=false;$('toggle-pane-pen').disabled=false;
 $('toggle-pane-pen').title='Write on the displayed lesson with the webpage pen.';
 $('toggle-pane-highlighter').title=webLesson?'Draw highlights over the web lesson':'Draw highlights on the displayed page overlay';
}
$('material-frame').addEventListener('load',updatePaneHighlighterAvailability);
for(const id of ['toggle-annotation-tools','toggle-pane-highlighter','toggle-pane-eraser'])$(''+id).querySelector('img')?.addEventListener('load',applyPaneCursor);


let paneInkTool='highlight',panePenOn=false,paneEraserOn=false,panePenColor='#1756c2',panePenStrokes=[],panePenStroke=null,panePenPointer=null,paneHardwareEraserPointer=null;
function smallCursorFromImage(image){try{if(!image||!image.complete||!image.naturalWidth)return 'crosshair';const canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,32,32);return `url("${canvas.toDataURL('image/png')}") 8 8, crosshair`;}catch(e){return 'crosshair';}}
function applyPaneCursor(){try{const brush=$('toggle-pane-highlighter').querySelector('img');const pen=$('toggle-annotation-tools').querySelector('img');const eraser=$('toggle-pane-eraser').querySelector('img');const cursor=paneHighlighterOn&&brush?smallCursorFromImage(brush):panePenOn&&pen?smallCursorFromImage(pen):paneEraserOn&&eraser?smallCursorFromImage(eraser):'default';$('material-frame').style.cursor=cursor;$('material-content-viewport').style.cursor=cursor;$('pane-ink-canvas').style.cursor=cursor;const lessonDoc=$('material-frame').contentDocument;if(lessonDoc?.body){lessonDoc.body.style.cursor=cursor;lessonDoc.documentElement.style.cursor=cursor;let style=lessonDoc.getElementById('pane-cursor-style');if(!style){style=lessonDoc.createElement('style');style.id='pane-cursor-style';lessonDoc.head?.appendChild(style);}if(style)style.textContent='*,*::before,*::after{cursor:'+cursor+' !important;}';}}catch(e){}}
function syncPaneTouchMode(){
 const active=panePenOn||paneHighlighterOn||paneEraserOn;
 try{const doc=$('material-frame').contentDocument;if(!doc?.body)return;
 let style=doc.getElementById('pane-touch-style');if(!style){style=doc.createElement('style');style.id='pane-touch-style';doc.head.appendChild(style);}
 doc.documentElement.classList.toggle('nexus-annotation-active',active);
 style.textContent=active?'html.nexus-annotation-active,html.nexus-annotation-active body,html.nexus-annotation-active body *:not(#nexus-unused):not(#nexus-unused2){touch-action:none!important;-webkit-user-select:none!important;user-select:none!important;-webkit-touch-callout:none!important}':'';
 if(active)doc.getSelection()?.removeAllRanges();
 }catch(e){}
}
function setPaneInkMode(mode){
 finishAnnotationInput();
 if(mode!=='off')window.nexusCancelTextZoom?.();
 panePenOn=mode==='pen';paneEraserOn=mode==='eraser';paneHighlighterOn=mode==='highlight';if(mode==='pen'||mode==='highlight')paneInkTool=mode;
 document.body.classList.toggle('pane-pen-mode',panePenOn);document.body.classList.toggle('pane-eraser-mode',paneEraserOn);document.body.classList.toggle('pane-brush-mode',paneHighlighterOn);
 applyPaneCursor();
 $('pane-ink-canvas').classList.toggle('ink-enabled',(panePenOn||paneHighlighterOn||paneEraserOn)&&!$('material-frame').hasAttribute('srcdoc'));$('material-content-viewport').classList.toggle('annotation-ink-active',panePenOn||paneHighlighterOn||paneEraserOn);
 if(panePenOn||paneHighlighterOn||paneEraserOn){installAnchoredInk();}
 syncPaneTouchMode();
 $('toggle-pane-pen').setAttribute('aria-pressed',String(panePenOn));$('toggle-pane-highlighter').setAttribute('aria-pressed',String(paneHighlighterOn));$('toggle-pane-eraser').setAttribute('aria-pressed',String(paneEraserOn));
 $('pane-highlight-status').hidden=!(panePenOn||paneHighlighterOn||paneEraserOn);
 $('pane-highlight-status').textContent=panePenOn?'Pen on · one finger, mouse or stylus writes. Swipe with two fingers to scroll. Esc switches to navigation.':paneHighlighterOn?'Highlighter on · draw over the lesson. Swipe with two fingers to scroll.':paneEraserOn?'Eraser on · drag across marks to erase them.':'';
 if(panePenOn||paneHighlighterOn)requestAnimationFrame(renderPaneInk);
}
function closePaneInkPalette(){ $('pane-ink-palette').hidden=true;for(const id of ['toggle-pane-pen','toggle-pane-highlighter'])$(id).setAttribute('aria-expanded','false'); }
function positionPaneInkPalette(){const panel=$('pane-ink-palette'),anchor=$('annotation-tools');if(!panel||panel.hidden||!anchor)return;const a=anchor.getBoundingClientRect(),p=panel.getBoundingClientRect(),gap=6;let left=Math.max(8,Math.min(window.innerWidth-p.width-8,a.left));let top=a.bottom+gap;if(top+p.height>window.innerHeight-8)top=Math.max(8,a.top-p.height-gap);panel.style.left=Math.round(left)+'px';panel.style.top=Math.round(top)+'px';panel.style.right='auto';}
function openPaneInkPalette(tool){paneInkTool=tool;const panel=$('pane-ink-palette');panel.hidden=false;$('pane-ink-title').textContent=tool==='pen'?'Pen colors':'Highlighter colors';$('pane-ink-help').textContent=tool==='pen'?'Choose a color. Write with one finger, mouse or stylus; swipe with two fingers to scroll.':'Choose a color, then draw over the lesson to highlight it.';for(const [id,kind]of [['toggle-pane-pen','pen'],['toggle-pane-highlighter','highlight']])$(id).setAttribute('aria-expanded',String(tool===kind));requestAnimationFrame(positionPaneInkPalette);}
$('toggle-annotation-tools').addEventListener('click',()=>{const tools=$('annotation-tools');tools.classList.add('annotation-tools-open');$('toggle-annotation-tools').setAttribute('aria-expanded','true');setPaneInkMode('pen');});
function minimizeAnnotationTools(){
 $('annotation-tools').classList.remove('annotation-tools-open');
 $('toggle-annotation-tools').setAttribute('aria-expanded','false');
 closePaneInkPalette();
}
$('annotation-tools-minimize').addEventListener('click',minimizeAnnotationTools);
$('annotation-color-toggle').addEventListener('click',()=>{const tool=paneHighlighterOn?'highlight':'pen';$('annotation-tools').classList.add('annotation-tools-open');$('toggle-annotation-tools').setAttribute('aria-expanded','true');openPaneInkPalette(tool);});
$('toggle-pane-highlighter').addEventListener('click',()=>{ $('annotation-tools').classList.add('annotation-tools-open');$('toggle-annotation-tools').setAttribute('aria-expanded','true');if(paneHighlighterOn&&$('pane-ink-palette').hidden)openPaneInkPalette('highlight');else{setPaneInkMode('highlight');closePaneInkPalette();}});
$('toggle-pane-pen').addEventListener('click',()=>{ $('annotation-tools').classList.add('annotation-tools-open');$('toggle-annotation-tools').setAttribute('aria-expanded','true');if(panePenOn&&$('pane-ink-palette').hidden)openPaneInkPalette('pen');else{setPaneInkMode('pen');closePaneInkPalette();}});
$('toggle-pane-eraser').addEventListener('click',()=>{$('annotation-tools').classList.add('annotation-tools-open');$('toggle-annotation-tools').setAttribute('aria-expanded','true');setPaneInkMode('eraser');closePaneInkPalette();$('toggle-pane-eraser').setAttribute('aria-pressed','true');});
$('close-pane-ink-palette').addEventListener('click',closePaneInkPalette);
window.addEventListener('resize',positionPaneInkPalette);
$('pane-ink-off').addEventListener('click',()=>{setPaneInkMode('off');closePaneInkPalette();});
document.querySelectorAll('[data-pane-ink]').forEach(button=>button.addEventListener('click',()=>{
 panePenColor=button.dataset.paneInk;$('pane-highlight-color').value=button.dataset.paneHighlight;
 setPaneInkMode(paneInkTool);closePaneInkPalette();
 if(paneHighlighterOn)try{const doc=$('material-frame').contentDocument;if(doc){installPaneHighlighter(doc);doc.getSelection()?.removeAllRanges();}}catch(e){}
}));
function renderPaneInk(){
 if($('material-frame').hasAttribute('srcdoc')){renderAnchoredInk();return;}
 const canvas=$('pane-ink-canvas'),box=canvas.getBoundingClientRect();if(!box.width||!box.height)return;
 const ratio=devicePixelRatio||1;canvas.width=Math.round(box.width*ratio);canvas.height=Math.round(box.height*ratio);
 const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';
 for(const stroke of [...panePenStrokes,...(panePenStroke?[panePenStroke]:[])]){ctx.globalAlpha=stroke.tool==='highlighter'?.3:1;ctx.strokeStyle=stroke.color;ctx.fillStyle=stroke.color;ctx.lineWidth=stroke.tool==='highlighter'?20:3;const points=stroke.points;if(!points.length)continue;ctx.beginPath();ctx.moveTo(points[0][0]*box.width,points[0][1]*box.height);for(const point of points.slice(1))ctx.lineTo(point[0]*box.width,point[1]*box.height);if(points.length===1){ctx.arc(points[0][0]*box.width,points[0][1]*box.height,ctx.lineWidth/2,0,2*Math.PI);ctx.fill();}else ctx.stroke();}ctx.globalAlpha=1;
}
function paneInkPoint(event){const r=$('pane-ink-canvas').getBoundingClientRect();return [(event.clientX-r.left)/r.width,(event.clientY-r.top)/r.height];}
function startPaneInkAt(clientX,clientY,pointerId,hardwareEraser=false){if(panePenPointer!==null||!(panePenOn||paneHighlighterOn||paneEraserOn||hardwareEraser))return;rememberCanvasUndo();paneHardwareEraserPointer=hardwareEraser?pointerId:null;if(paneEraserOn||hardwareEraser){paneHardwareEraserPointer=hardwareEraser?pointerId:null;minimizeAnnotationTools();panePenPointer=pointerId;eraseAnnotationAtPoint(clientX,clientY);return;}if(!(panePenOn||paneHighlighterOn)||panePenPointer!==null)return;minimizeAnnotationTools();panePenPointer=pointerId;panePenStroke={tool:paneHighlighterOn?'highlighter':'pen',color:paneHighlighterOn?$('pane-highlight-color').value:panePenColor,points:[paneInkPoint({clientX,clientY})]};renderPaneInk();}
function movePaneInkAt(clientX,clientY,pointerId){if(paneEraserOn||paneHardwareEraserPointer===pointerId){if(panePenPointer===pointerId)eraseAnnotationAtPoint(clientX,clientY);return;}if(!panePenStroke||panePenPointer!==pointerId)return;panePenStroke.points.push(paneInkPoint({clientX,clientY}));if(!paneInkRenderPending){paneInkRenderPending=true;requestAnimationFrame(()=>{paneInkRenderPending=false;renderPaneInk();});}}
function finishPaneInk(pointerId){if(pointerId!==panePenPointer)return;panePenPointer=null;paneHardwareEraserPointer=null;releaseInkPointer($('pane-ink-canvas'),pointerId);if(panePenStroke)panePenStrokes.push(panePenStroke);panePenStroke=null;panePenPointer=null;renderPaneInk();}
$('pane-ink-canvas').addEventListener('pointerdown',event=>{if(event.button!==0&&!isHardwarePenEraser(event))return;if(panePenPointer!==null){if(event.pointerType==='touch')return;finishPaneInk(panePenPointer);}startPaneInkAt(event.clientX,event.clientY,event.pointerId,isHardwarePenEraser(event));if(panePenPointer===event.pointerId)captureInkPointer(event.currentTarget,event.pointerId);event.preventDefault();});
document.addEventListener('pointerdown',event=>{
 if(!isHardwarePenEraser(event)||$('material-frame').hasAttribute('srcdoc')||!event.target.closest?.('#material-content-viewport')||event.target.closest('button,a,input,select,textarea,summary,.web-tool-panel'))return;
 finishAnnotationInput();startPaneInkAt(event.clientX,event.clientY,event.pointerId,true);captureInkPointer($('pane-ink-canvas'),event.pointerId);event.preventDefault();event.stopImmediatePropagation();
},true);
let paneInkRenderPending=false;
$('pane-ink-canvas').addEventListener('pointermove',event=>{if(event.pointerType==='mouse'&&event.buttons===0){finishPaneInk(event.pointerId);return;}const samples=event.getCoalescedEvents?.();
 for(const sample of samples?.length?samples:[event])movePaneInkAt(sample.clientX,sample.clientY,event.pointerId);
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])$('pane-ink-canvas').addEventListener(type,event=>finishPaneInk(event.pointerId));
const paneInkCanvas=$('pane-ink-canvas');
if(!window.PointerEvent)paneInkCanvas.addEventListener('touchstart',event=>{const touch=event.changedTouches[0];if(!touch)return;startPaneInkAt(touch.clientX,touch.clientY,'touch');event.preventDefault();},{passive:false});
if(!window.PointerEvent)paneInkCanvas.addEventListener('touchmove',event=>{const touch=event.changedTouches[0];if(!touch)return;movePaneInkAt(touch.clientX,touch.clientY,'touch');event.preventDefault();},{passive:false});
if(!window.PointerEvent)for(const type of ['touchend','touchcancel'])paneInkCanvas.addEventListener(type,event=>{finishPaneInk('touch');event.preventDefault();},{passive:false});
$('pane-ink-undo').addEventListener('click',undoPaneAnnotation);
$('pane-ink-clear').addEventListener('click',clearPaneAnnotations);
$('material-frame').addEventListener('load',()=>{paneCanvasUndo=[];panePenStrokes=[];panePenStroke=null;panePenPointer=null;paneHardwareEraserPointer=null;setPaneInkMode('off');renderPaneInk();});
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>requestAnimationFrame(renderPaneInk)).observe($('material-content-viewport'));


// DOM-anchored SVG ink scrolls and zooms with the actual web lesson.
const anchoredInkDocs=new WeakMap();
let lastAnchoredInk=null;
// Pointer capture is optional: some interactive displays reject it after a pen handoff.
function captureInkPointer(target,id){try{target?.setPointerCapture?.(id);}catch(e){}}
function releaseInkPointer(target,id){if(id===null||id===undefined)return;try{if(target?.hasPointerCapture?.(id))target.releasePointerCapture(id);}catch(e){}}
function finishAnnotationInput(){
 if(panePenPointer!==null)finishPaneInk(panePenPointer);
 for(const doc of [document,(()=>{try{return $('material-frame').contentDocument;}catch(e){return null;}})()]){
  const ink=doc&&anchoredInkDocs.get(doc);if(ink?.pointer!==null&&ink?.pointer!==undefined)ink.finish();
 }
}
// Run before tool clicks, even if a previous stroke never received pointerup.
for(const id of ['annotation-tools','pane-ink-palette','board-tools']){
 const toolbar=$(id);toolbar?.addEventListener('pointerdown',finishAnnotationInput,true);
}
window.addEventListener('blur',finishAnnotationInput);
document.addEventListener('pointerdown',event=>{if(event.target.closest('button,a,input,select,textarea,summary,.web-tool-header,.student-tools-bar,#notes-panel'))finishAnnotationInput();},true);
window.addEventListener('pagehide',finishAnnotationInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden)finishAnnotationInput();});
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,event=>{
 finishBoardStroke(event);finishPaneInk(event.pointerId);
},true);


function annotationStorageKey(doc){return 'k478-lesson-ink-v1|'+source+'|'+key()+'|'+activeSection+'|'+(doc===document?'screen':'lesson');}
function inkAnchorSelector(anchor){
 const parts=[];let el=anchor;
 while(el&&el!==el.ownerDocument.body){const tag=el.tagName?.toLowerCase();if(!tag)break;let index=1;for(let sib=el.previousElementSibling;sib;sib=sib.previousElementSibling)if(sib.tagName===el.tagName)index++;parts.unshift(tag+':nth-of-type('+index+')');el=el.parentElement;}
 return parts.join(' > ')||'body';
}
function makeAnchoredInkPath(ink,tool,color){
 const path=ink.doc.createElementNS(ink.svg.namespaceURI,'path');
 for(const [name,value]of Object.entries({fill:'none',stroke:color,'stroke-width':tool==='highlighter'?'20':'3','stroke-opacity':tool==='highlighter'?'.3':'1','stroke-linecap':'round','stroke-linejoin':'round'}))path.setAttribute(name,value);
 ink.svg.appendChild(path);return path;
}
function saveAnchoredInk(ink){
 if(!ink)return;clearTimeout(ink.saveTimer);ink.saveTimer=null;
 try{const strokes=[...ink.strokes,...(ink.live?[ink.live]:[])].filter(stroke=>stroke.anchor.isConnected).map(stroke=>({anchor:inkAnchorSelector(stroke.anchor),width:stroke.width,height:stroke.height,points:stroke.points,tool:stroke.tool||'pen',color:stroke.color||stroke.path.getAttribute('stroke')}));localStorage.setItem(ink.storageKey,JSON.stringify(strokes));}catch(e){}
}
function queueAnchoredInkSave(ink){if(!ink.saveTimer)ink.saveTimer=setTimeout(()=>saveAnchoredInk(ink),750);}
function restoreAnchoredInk(ink){
 try{const saved=JSON.parse(localStorage.getItem(ink.storageKey)||'[]');if(!Array.isArray(saved))return;
 for(const stroke of saved){if(!Array.isArray(stroke.points)||!stroke.points.length||!stroke.width||!stroke.height)continue;const anchor=ink.doc.querySelector(stroke.anchor);if(!anchor)continue;const path=makeAnchoredInkPath(ink,stroke.tool,stroke.color);ink.strokes.push({...stroke,anchor,path});}
 }catch(e){}
}
function currentAnchoredInk(){try{return anchoredInkDocs.get($('material-frame').contentDocument);}catch(e){return null;}}
function svgInkPoint(svg,x,y){const point=svg.createSVGPoint();point.x=x;point.y=y;return point.matrixTransform(svg.getScreenCTM().inverse());}
function eraseAnnotationAtPoint(clientX,clientY,targetDoc=null){
 let removed=false;
 try{
  const frame=$('material-frame'),doc=targetDoc||(frame.hasAttribute('srcdoc')?frame.contentDocument:null),ink=doc&&anchoredInkDocs.get(doc);
  if(ink){
   const element=doc.elementFromPoint?.(clientX,clientY);const mark=element?.closest?.('mark.lesson-text-highlight');
   if(mark){unwrapAnnotationMark(mark);saveAnchoredInk(ink);return true;}
   for(let i=ink.strokes.length-1;i>=0;i--){const stroke=ink.strokes[i],matrix=stroke.path?.getScreenCTM?.();if(!matrix)continue;
    const points=stroke.points.map(([x,y])=>{const p=ink.svg.createSVGPoint();p.x=x;p.y=y;const screen=p.matrixTransform(matrix);return [screen.x,screen.y];});
    if(inkSegmentHit(points,clientX,clientY,24)){stroke.path.remove();ink.strokes.splice(i,1);lastAnchoredInk=ink;saveAnchoredInk(ink);renderAnchoredInk(doc);return true;}
   }
  }
 }catch(e){}
 try{
  const canvas=$('pane-ink-canvas'),rect=canvas.getBoundingClientRect();if(rect.width&&rect.height){const index=panePenStrokes.findLastIndex(stroke=>inkSegmentHit(stroke.points.map(p=>[rect.left+p[0]*rect.width,rect.top+p[1]*rect.height]),clientX,clientY,24));if(index>=0){panePenStrokes.splice(index,1);renderPaneInk();removed=true;}}
 }catch(e){}
 return removed;
}
function installAnchoredInk(targetDoc=null){
 const frame=$('material-frame');if(!targetDoc&&!frame.hasAttribute('srcdoc'))return;
 const doc=targetDoc||frame.contentDocument;
 if(doc===document||!doc?.body||anchoredInkDocs.has(doc))return;
 const pending=frame.dataset.pendingMaterial;
 if(doc===frame.contentDocument&&pending&&doc.querySelector('meta[name="accessim-navigation"]')?.content!==pending)return;
 const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('aria-hidden','true');svg.style.cssText='position:absolute;left:0;top:0;width:100%;height:1px;overflow:visible;pointer-events:none;z-index:90;';
 doc.body.appendChild(svg);
 if(getComputedStyle(doc.body).position==='static')doc.body.style.position='relative';
 const ink={doc,svg,strokes:[],live:null,pointer:null,pending:false,geometryDirty:true,storageKey:annotationStorageKey(doc),saveTimer:null};anchoredInkDocs.set(doc,ink);restoreAnchoredInk(ink);
 const schedule=()=>{if(ink.pending)return;ink.pending=true;requestAnimationFrame(()=>{ink.pending=false;renderAnchoredInk(doc);});};
 const finish=()=>{const pointer=ink.pointer,target=ink.captureTarget;ink.hardwareEraser=false;ink.pointer=null;ink.captureTarget=null;if(ink.live){ink.strokes.push(ink.live);ink.live=null;saveAnchoredInk(ink);}releaseInkPointer(target,pointer);schedule();};
 ink.finish=finish;
 doc.addEventListener('pointerdown',event=>{
  const hardwareEraser=isHardwarePenEraser(event);
  // Pen pickup/hover alone does not capture the page. Contact selects the webpage pen.
  if(!hardwareEraser&&event.pointerType==='pen'&&event.button===0&&!(panePenOn||paneHighlighterOn||paneEraserOn)&&!event.target.closest('button,a,input,select,textarea,summary,.teacher-answers'))setPaneInkMode('pen');
  // The selected annotation tool handles touch; Navigate restores scrolling.
  if(!(panePenOn||paneHighlighterOn||paneEraserOn||hardwareEraser)||(event.button!==0&&!hardwareEraser&&event.pointerType!=='touch'&&event.pointerType!=='pen')||event.target.closest('button,a,input,select,textarea,summary,#notes-panel,#pane-ink-palette,#presentation-lesson-panel'))return;
  if(doc===document&&(!event.target.closest('#material-content-viewport')||event.target.closest('#pane-ink-canvas')))return;
  if(ink.pointer!==null){if(event.pointerType==='touch')return;finish();}
  minimizeAnnotationTools();rememberAnnotationUndo(ink);ink.hardwareEraser=hardwareEraser;
  if(paneEraserOn||hardwareEraser){ink.pointer=event.pointerId;lastAnchoredInk=ink;ink.captureTarget=event.target;captureInkPointer(event.target,event.pointerId);eraseAnnotationAtPoint(event.clientX,event.clientY,doc);event.preventDefault();return;}
  const target=event.target;const anchor=paneHighlighterOn?(target.closest('p,li,h1,h2,h3,td,th,figure,section,article')||target.closest('svg')||target): (target.closest('p,li,h1,h2,h3,td,th,figure,section,article')||target.closest('svg')||target);
  if(!anchor.getBoundingClientRect)return;
  const rect=anchor.getBoundingClientRect(),start=svgInkPoint(svg,event.clientX,event.clientY),origin=svgInkPoint(svg,rect.left,rect.top),corner=svgInkPoint(svg,rect.right,rect.bottom);
  const path=doc.createElementNS(svg.namespaceURI,'path');path.setAttribute('fill','none');path.setAttribute('stroke',paneHighlighterOn?$('pane-highlight-color').value:panePenColor);path.setAttribute('stroke-width',paneHighlighterOn?'20':'3');path.setAttribute('stroke-opacity',paneHighlighterOn?'.3':'1');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.appendChild(path);
  ink.live={anchor,path,tool:paneHighlighterOn?'highlighter':'pen',color:paneHighlighterOn?$('pane-highlight-color').value:panePenColor,width:Math.max(1,corner.x-origin.x),height:Math.max(1,corner.y-origin.y),points:[[start.x-origin.x,start.y-origin.y]]};ink.pointer=event.pointerId;lastAnchoredInk=ink;
  ink.captureTarget=anchor;captureInkPointer(anchor,event.pointerId);event.preventDefault();schedule();
 },true);
 doc.addEventListener('pointermove',event=>{if(ink.pointer===event.pointerId&&event.pointerType==='mouse'&&event.buttons===0){finish();return;}if((paneEraserOn||ink.hardwareEraser)&&ink.pointer===event.pointerId){eraseAnnotationAtPoint(event.clientX,event.clientY,doc);event.preventDefault();return;}if(!ink.live||event.pointerId!==ink.pointer)return;const rect=ink.live.anchor.getBoundingClientRect(),origin=svgInkPoint(svg,rect.left,rect.top);const samples=event.getCoalescedEvents?.();for(const sample of samples?.length?samples:[event]){const p=svgInkPoint(svg,sample.clientX,sample.clientY);const next=[p.x-origin.x,p.y-origin.y],last=ink.live.points[ink.live.points.length-1];if(Math.hypot(next[0]-last[0],next[1]-last[1])>=.7)ink.live.points.push(next);}event.preventDefault();queueAnchoredInkSave(ink);schedule();},true);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])doc.addEventListener(type,event=>{if(event.pointerId===ink.pointer)finish();},true);
 doc.addEventListener('keydown',event=>{if(event.key==='Escape'){finish();setPaneInkMode('off');}});
 doc.addEventListener('wheel',()=>{if(ink.live)finish();},{passive:true});
 doc.addEventListener('scroll',()=>{if(ink.pointer!==null)finish();ink.geometryDirty=true;schedule();},{passive:true,capture:true});
 doc.defaultView?.addEventListener('blur',finish);
 doc.defaultView?.addEventListener('pagehide',()=>{finish();if(ink.saveTimer)saveAnchoredInk(ink);});
 doc.addEventListener('pointerdown',event=>{if(event.target.closest('button,a,input,select,textarea,summary')&&ink.pointer!==null)finish();},true);
 doc.addEventListener('pointerover',event=>{if(!paneHighlighterOn&&event.pointerType==='pen'&&event.buttons===0&&!(event.pressure>0)&&ink.pointer!==null)finish();},true);
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{ink.geometryDirty=true;schedule();}).observe(doc.body);
 schedule();
}
function renderAnchoredInk(targetDoc=null){
 // requestAnimationFrame passes a timestamp, not a document.
 if(targetDoc?.nodeType!==9)targetDoc=null;
 const frame=$('material-frame');if(!targetDoc&&!frame.hasAttribute('srcdoc'))return;
 installAnchoredInk(targetDoc);const ink=targetDoc?anchoredInkDocs.get(targetDoc):currentAnchoredInk();if(!ink)return;
 const keep=new Set();
 for(const stroke of [...ink.strokes,...(ink.live?[ink.live]:[])]){
  if(!stroke.anchor.isConnected)continue;keep.add(stroke.path);
  if(stroke!==ink.live&&!ink.geometryDirty&&stroke.renderedPoints===stroke.points.length)continue;
  const rect=stroke.anchor.getBoundingClientRect(),origin=svgInkPoint(ink.svg,rect.left,rect.top),corner=svgInkPoint(ink.svg,rect.right,rect.bottom);
  const sx=(corner.x-origin.x)/stroke.width,sy=(corner.y-origin.y)/stroke.height;
  stroke.path.setAttribute('transform','translate('+origin.x+' '+origin.y+') scale('+sx+' '+sy+')');
  if(stroke.renderedPoints!==stroke.points.length){stroke.path.setAttribute('d',stroke.points.map((p,i)=>(i?'L':'M')+p[0]+' '+p[1]).join(' ')+(stroke.points.length===1?'l0.1 0':''));stroke.renderedPoints=stroke.points.length;}
 }
 for(const child of Array.from(ink.svg.children))if(!keep.has(child))child.remove();
 ink.geometryDirty=false;
}
const paneScrollSwitch=document.createElement('button');paneScrollSwitch.type='button';paneScrollSwitch.id='pane-scroll-switch';paneScrollSwitch.textContent='☝';paneScrollSwitch.title='Save the current stroke and switch between drawing and scrolling';
let lastDrawingMode='pen';
paneScrollSwitch.addEventListener('pointerdown',finishAnnotationInput,true);
paneScrollSwitch.addEventListener('click',()=>{if(panePenOn||paneHighlighterOn||paneEraserOn){lastDrawingMode=paneHighlighterOn?'highlight':paneEraserOn?'eraser':'pen';setPaneInkMode('off');paneScrollSwitch.textContent='✎';}else{setPaneInkMode(lastDrawingMode);paneScrollSwitch.textContent='☝';}});
$('annotation-tools-rail-toggle').after(paneScrollSwitch);paneScrollSwitch.setAttribute('aria-label','Switch between drawing and scrolling');
$('pane-ink-navigate').addEventListener('click',()=>{setPaneInkMode('off');closePaneInkPalette();$('pane-ink-canvas').classList.remove('ink-enabled');$('material-frame').style.pointerEvents='auto';$('material-content-viewport').style.pointerEvents='auto';$('material-content-viewport').style.touchAction='auto';try{const doc=$('material-frame').contentDocument;if(doc?.body){doc.body.style.cursor='default';doc.body.style.userSelect='auto';doc.body.style.touchAction='auto';}}catch(e){}});
window.addEventListener('keydown',event=>{if(event.key==='Escape'){setPaneInkMode('off');closePaneInkPalette();}});


// Own-document overlay for external calculator frames; Navigate leaves the iframe interactive.
function installExternalInk(win,box,header){
 if(box.dataset.externalInk)return;box.dataset.externalInk='true';
 const doc=box.ownerDocument;const canvas=doc.createElement('canvas');
 canvas.setAttribute('aria-label','Calculator handwriting overlay');canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:5;pointer-events:none;touch-action:none;';box.appendChild(canvas);
 const tools=doc.createElement('div');tools.style.cssText='display:flex;gap:4px;align-items:center;flex-wrap:wrap;';
 const make=(label,title)=>{const b=doc.createElement('button');b.type='button';b.textContent=label;b.title=title;b.style.cssText='padding:5px 7px;border:1px solid #93badc;border-radius:5px;background:#edf6f1;color:#173c5b;font:700 11px Arial,sans-serif;cursor:pointer;';tools.appendChild(b);return b;};
 const pen=make('✎','Write over calculator'),highlight=make('▰','Highlight over calculator'),nav=make('☝','Navigate calculator'),undo=make('↶','Undo handwriting'),clear=make('Clear','Clear handwriting');let highlighting=false;
 const colors=doc.createElement('select');colors.setAttribute('aria-label','Calculator pen color');colors.style.cssText='width:68px;padding:4px;font-size:11px;';
 for(const [name,value]of [['Blue','#1756c2'],['Red','#d62828'],['Yellow','#c8a300'],['Green','#168344'],['Pink','#d92b85'],['Orange','#e46a0c']]){const option=doc.createElement('option');option.textContent=name;option.value=value;colors.appendChild(option);}tools.appendChild(colors);header.appendChild(tools);header.style.flexWrap='wrap';
 let enabled=false,strokes=[],live=null,pointer=null,pending=false;
 function draw(){pending=false;const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;const dpr=win.devicePixelRatio||1;canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);const c=canvas.getContext('2d');c.scale(dpr,dpr);c.lineWidth=3;c.lineCap='round';c.lineJoin='round';for(const stroke of [...strokes,...(live?[live]:[])]){c.strokeStyle=stroke.color;c.globalAlpha=stroke.highlight?.3:1;c.lineWidth=stroke.highlight?20:3;c.beginPath();stroke.points.forEach((p,i)=>i?c.lineTo(p[0]*r.width,p[1]*r.height):c.moveTo(p[0]*r.width,p[1]*r.height));if(stroke.points.length===1)c.lineTo(stroke.points[0][0]*r.width+.1,stroke.points[0][1]*r.height);c.stroke();}}
 const schedule=()=>{if(!pending){pending=true;win.requestAnimationFrame(draw);}};
 const finish=()=>{const id=pointer;pointer=null;if(live)strokes.push(live);live=null;releaseInkPointer(canvas,id);schedule();};
 function mode(on){finish();enabled=on;canvas.style.pointerEvents=on?'auto':'none';pen.setAttribute('aria-pressed',String(on));nav.setAttribute('aria-pressed',String(!on));pen.style.background=on?'#fff176':'#edf6f1';}
 pen.addEventListener('click',()=>{highlighting=false;mode(true);});highlight.addEventListener('click',()=>{highlighting=true;mode(true);});nav.addEventListener('click',()=>mode(false));undo.addEventListener('click',()=>{strokes.pop();schedule();});clear.addEventListener('click',()=>{strokes=[];schedule();});
 const point=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];};
 canvas.addEventListener('pointerdown',e=>{if(!enabled||(e.button!==0&&e.pointerType!=='pen'&&e.pointerType!=='touch'))return;if(pointer!==null){if(e.pointerType==='touch')return;finish();}pointer=e.pointerId;live={color:colors.value,highlight:highlighting,points:[point(e)]};captureInkPointer(canvas,e.pointerId);e.preventDefault();schedule();});
 canvas.addEventListener('pointermove',e=>{if(!live||pointer!==e.pointerId)return;if(e.pointerType==='mouse'&&e.buttons===0&&!highlighting){finish();return;}live.points.push(point(e));schedule();});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(e.pointerId===pointer)finish();});
 // First wheel gesture exits ink mode; subsequent gestures go directly to the external frame.
 canvas.addEventListener('wheel',()=>mode(false),{passive:true});
 tools.addEventListener('pointerdown',finish,true);win.addEventListener('blur',finish);doc.addEventListener('visibilitychange',()=>{if(doc.hidden)finish();});
 doc.addEventListener('keydown',e=>{if(e.key==='Escape')mode(false);});
 if(win.ResizeObserver)new win.ResizeObserver(schedule).observe(box);
 win.addEventListener('resize',schedule);mode(false);schedule();
}

const STAFF_WORK={pd:{day:1,title:'Professional Development (PD)',start:875,end:935},opw:{day:2,title:'Other Professional Work / Teacher Initiated',start:875,end:915}};
let selectedStaffWork='pd';
function staffWorkState(kind,now=new Date()){
 const block=STAFF_WORK[kind];
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
 const date=new Date(Date.UTC(+parts.year,+parts.month-1,+parts.day,12));
 const seconds=+parts.hour*3600+ +parts.minute*60+ +parts.second;
 let days=(block.day-date.getUTCDay()+7)%7;
 if(days===0&&seconds>=block.end*60)days=7;
 date.setUTCDate(date.getUTCDate()+days);
 // Resolve the scheduled New York wall time to an instant, including DST changes.
 const instant=minutes=>{const wall=Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate(),Math.floor(minutes/60),minutes%60);let result=wall;for(let i=0;i<3;i++){const values=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(result)).map(p=>[p.type,p.value]));const shown=Date.UTC(+values.year,+values.month-1,+values.day,+values.hour,+values.minute,+values.second);result+=wall-shown;}return result;};
 const start=instant(block.start),end=instant(block.end),active=now.getTime()>=start&&now.getTime()<end;
 const remaining=Math.max(0,Math.ceil(((active?end:start)-now.getTime())/1000));
 const d=Math.floor(remaining/86400),h=Math.floor(remaining%86400/3600),m=Math.floor(remaining%3600/60),sec=remaining%60;
 return {title:block.title,date:new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(date),time:timeLabel(block.start)+' – '+timeLabel(block.end)+' · '+(block.end-block.start)+' minutes',active,countdown:(d?d+'d ':'')+(h?h+'h ':'')+m+'m '+String(sec).padStart(2,'0')+'s'};
}
function updateStaffWorkDialog(){
 if(!$('staff-work-dialog').open)return;
 const info=staffWorkState(selectedStaffWork);
 $('staff-work-title').textContent=info.title;$('staff-work-date').textContent=info.date;$('staff-work-time').textContent=info.time;
 $('staff-work-state').textContent=info.active?'Time remaining':'Starts in';$('staff-work-countdown').textContent=info.countdown;
}
for(const kind of ['pd','opw'])$('open-'+kind).addEventListener('click',()=>{selectedStaffWork=kind;closePresentationLessonMenu();if(!$('staff-work-dialog').open)$('staff-work-dialog').show();updateStaffWorkDialog();});
$('close-staff-work').addEventListener('click',()=>$('staff-work-dialog').close());


function updateLessonFlowToggle(){
 const collapsed=document.body.classList.contains('lesson-flow-collapsed');
 const button=$('toggle-lesson-flow');
 button.textContent=collapsed?'›':'‹';
 button.setAttribute('aria-expanded',String(!collapsed));
 button.setAttribute('aria-label',collapsed?'Show Lesson Flow':'Collapse Lesson Flow');
 button.title=collapsed?'Show Lesson Flow':'Collapse Lesson Flow';
}
$('toggle-lesson-flow').addEventListener('click',()=>{
 document.body.classList.toggle('lesson-flow-collapsed');updateLessonFlowToggle();
 requestAnimationFrame(()=>{positionExpandedMaterial();positionThirdPaneCalculator();window.dispatchEvent(new Event('resize'));});
});
updateLessonFlowToggle();

// Shared touch, pen and mouse drag/resize controls for floating tools.
function enableFloatingControls(panel,handle){
 if(!panel||!handle||panel.hasAttribute('data-calculator-tool')||panel.dataset.floatingControls)return;
 panel.dataset.floatingControls='true';
 
 const doc=panel.ownerDocument,win=doc.defaultView;
 const adjustableGroup=()=>panel.id==='student-tools-pane'&&panel.dataset.mode==='groups';
 if(doc===document&&!panel.hasAttribute('data-nexus-floating')&&!['materials-dialog','framing-dialog','objective-vocabulary-panel'].includes(panel.id)){
  const placement=doc.createElement('button');placement.type='button';placement.className='popout-placement-toggle';placement.textContent='Open in Pane 2';placement.title='Move this tool into Pane 2';placement.setAttribute('aria-pressed','false');
  placement.style.cssText='flex:none;width:auto;min-height:32px;padding:5px 8px;border:1px solid #93badc;border-radius:5px;background:#fff;color:#173c5b;font:700 12px Arial;cursor:pointer;touch-action:manipulation';
  placement.addEventListener('pointerdown',event=>event.stopPropagation());
  placement.addEventListener('click',()=>placePopout(panel,panel.dataset.popoutPlacement!=='pane2'));handle.appendChild(placement);
 }

 handle.addEventListener('pointerdown',event=>{if(panel.id!=='materials-dialog'&&panel.dataset.popoutPlacement==='pane3'&&!adjustableGroup()&&!event.target.closest('button,a,input,select,textarea,summary')){event.preventDefault();event.stopImmediatePropagation();}},true);
 handle.style.cursor='grab';handle.style.touchAction='none';
 const grip=doc.createElement('button');grip.type='button';grip.className='floating-resize-grip';grip.textContent='◢';grip.title='Drag to resize';grip.setAttribute('aria-label','Resize popout; drag or use arrow keys');
 grip.style.cssText='position:absolute;right:0;bottom:0;z-index:200;width:32px;height:30px;padding:0;border:1px solid #93badc;border-radius:6px 0 6px 0;background:#dceeff;color:#173c5b;font:700 22px Arial;cursor:nwse-resize;touch-action:none';
 panel.appendChild(grip);
 let drag=null;
 function bounds(){return panel.hasAttribute('data-nexus-floating')?{left:0,top:0,width:maximizedPreviewWidth(),height:innerHeight}:pane2FloatingBounds();}
 function place(left,top,width,height,promote=true){
  if(adjustableGroup()&&panel.dataset.popoutPlacement==='pane3'){
   const parent=panel.parentElement,bounds=parent.getBoundingClientRect();
   const w=Math.min(Math.max(220,width),bounds.width);
   const h=Math.min(Math.max(160,height),bounds.height);
   const x=Math.max(0,Math.min(left-bounds.left,bounds.width-w));
   const y=Math.max(0,Math.min(top-bounds.top,bounds.height-h));
   panel.dataset.groupManual='true';
   for(const [name,value] of Object.entries({
    position:'absolute',left:x+'px',top:y+'px',right:'auto',bottom:'auto',
    width:w+'px',height:h+'px','max-width':'100%','max-height':'100%',
    transform:'none',margin:'0',overflow:'hidden'
   }))panel.style.setProperty(name,value,'important');
   return;
  }
  if(panel.id!=='materials-dialog'&&panel.dataset.popoutPlacement==='pane3'&&!adjustableGroup()){placePopout(panel,false);return;}
  const b=bounds(),w=Math.min(Math.max(120,width),b.width),h=Math.min(Math.max(90,height),b.height);
  const x=Math.max(b.left,Math.min(left,b.left+b.width-w)),y=Math.max(b.top,Math.min(top,b.top+b.height-h));
  for(const [key,value]of Object.entries({position:'fixed',left:x+'px',top:y+'px',right:'auto',bottom:'auto',width:w+'px',height:h+'px','max-width':b.width+'px','max-height':b.height+'px','min-width':'0','min-height':'0',margin:'0',transform:'none',overflow:'auto','box-sizing':'border-box'}))panel.style.setProperty(key,value,'important');
  if(panel.hasAttribute('data-nexus-floating'))panel.dataset.userPosition='true';
  else if(panel.id==='class-shoutout-pane')moveToolToLayer(panel,pane2ToolLayer());
  panel.dataset.freePosition='true';if(!panel.hasAttribute('data-nexus-floating'))panel.dataset.popoutPlacement='float';syncToolPane3();panel.dataset.paneDefaultApplied='true';const placement=panel.querySelector('.popout-placement-toggle');if(placement){placement.textContent=panel.id==='class-shoutout-pane'?'Expand':'Back to Pane 3';placement.setAttribute('aria-pressed','true');}delete panel.dataset.fullHeightDefault;if(promote)highlightPopout(panel);
  if(panel.id==='youtube-tool-pane'||panel.id==='student-tools-pane')syncWebToolsDock();
  if(panel.id==='calculator-dialog')requestAnimationFrame(()=>{fitCalculatorViewport();});
  if(panel.id==='notes-panel')requestAnimationFrame(renderBoard);
  if(panel.id==='materials-dialog'){finishAnnotationInput();requestAnimationFrame(()=>{renderAnchoredInk();});}
 }
 function start(event,mode){
  if(panel.matches('.illustrated-fullscreen,[data-image-expanded],[data-equation-maximized]')||(panel.id!=='materials-dialog'&&panel.dataset.popoutPlacement==='pane3'&&!adjustableGroup()))return;
  if((event.button!==0&&event.pointerType!=='touch'&&event.pointerType!=='pen')||drag)return;
  if(panel.id==='materials-dialog'&&!materialsExpanded)return;
  if(mode==='move'&&!handle.classList.contains('nexus-popout-drag-handle')&&event.target.closest('button,a,input,select,textarea,summary'))return;
  const r=panel.getBoundingClientRect();if(!r.width||!r.height)return;
  if(panel.id==='calculator-dialog')document.body.classList.remove('calculator-docked','calculator-screen-expanded','desmos-full-graph');
  if(panel.id==='notes-panel')document.body.classList.remove('writing-board-docked');

  place(r.left,r.top,r.width,r.height);
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:r.left,top:r.top,width:r.width,height:r.height,mode,target:event.currentTarget};
  captureInkPointer(event.currentTarget,event.pointerId);event.preventDefault();event.stopImmediatePropagation();
 }
 function move(event){if(drag?.id!==event.pointerId)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  if(drag.mode==='move')place(drag.left+dx,drag.top+dy,drag.width,drag.height,false);else place(drag.left,drag.top,drag.width+dx,drag.height+dy,false);
  event.preventDefault();event.stopImmediatePropagation();
 }
 function finish(event){if(!drag||(event&&event.pointerId!==drag.id))return;const active=drag;drag=null;releaseInkPointer(active.target,active.id);}
 handle.addEventListener('pointerdown',event=>start(event,'move'),true);
 grip.addEventListener('pointerdown',event=>start(event,'resize'),true);
 for(const target of [handle,grip]){target.addEventListener('pointermove',move,true);for(const type of ['pointerup','pointercancel','lostpointercapture'])target.addEventListener(type,finish,true);}
 win.addEventListener('blur',()=>finish());
 win.addEventListener('resize',()=>{if(panel.dataset.userPosition||(!panel.hasAttribute('data-nexus-floating')&&panel.dataset.freePosition==='true')){const r=panel.getBoundingClientRect();if(r.width&&r.height)place(r.left,r.top,r.width,r.height,false);}});
 grip.addEventListener('keydown',event=>{if(panel.matches('.illustrated-fullscreen,[data-image-expanded],[data-equation-maximized]'))return;const steps={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]},step=steps[event.key];if(!step)return;const r=panel.getBoundingClientRect();place(r.left,r.top,r.width+step[0],r.height+step[1]);event.preventDefault();});
}
window.installNexusFloatingControls=panel=>{
 if(!panel||panel.matches('[data-nexus-floating],[data-calculator-tool]'))return;
 panel.setAttribute('data-nexus-floating','');
 let handle=panel.querySelector(':scope>header,:scope>.standard-handle,:scope>.web-tool-header,:scope>.framing-dialog-header,:scope>.objective-vocabulary-header,:scope>.face-clock-header,:scope>.vocabulary-dialog-header,:scope>.student-tools-bar,:scope>.animation-controls,:scope>form');
 if(handle?.getClientRects().length===0)handle=null;
 if(!handle){
  handle=document.createElement('button');
  handle.type='button';
  handle.className='nexus-popout-drag-handle';
  handle.textContent='⠿';
  handle.setAttribute('aria-label','Move popout by dragging');
  panel.append(handle);
 }
 handle.classList.add('nexus-popout-draggable');
 enableFloatingControls(panel,handle);
};

function installFloatingControls(){
 const tools=[['#class-shoutout-pane','.web-tool-header'],['#lesson-written-solution','.web-tool-header'],['#lesson-long-division','.web-tool-header'],['#materials-dialog','.viewer-head'],['#notes-panel','#notes-handle'],['#student-tools-pane','.student-tools-bar'],['#youtube-tool-pane','.web-tool-header'],['#framing-dialog','.framing-dialog-header'],['#vocabulary-dialog','.vocabulary-dialog-header'],['#staff-work-dialog','h2'],['#presentation-lesson-panel','.presentation-lesson-note']];
 for(const [selector,handleSelector]of tools){const panel=document.querySelector(selector);if(panel){enableFloatingControls(panel,panel.querySelector(handleSelector));preparePane3Popout(panel);}}
 syncToolPane3();
}


installTwoFingerLessonScroll(document,$('material-content-viewport'));
configureMainHeader();
courses();
restoreWorkspaceSelection();
restoreLastLessonSelection();
lessonSelectionReady=true;
saveLastLessonSelection();
requestSchoolPresentation();

update();setInterval(()=>{update();updateStaffWorkDialog();},1000);
installTeachHubTab();
installPopoutFontPicker();
installClassShoutout();
installFloatingControls();
let embeddedToolResizePending=false,lastEmbeddedPaneSize='';
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{
 const rect=$('materials-dialog').getBoundingClientRect(),size=[rect.left,rect.top,rect.width,rect.height].map(n=>Math.round(n*10)).join('|');
 if(size===lastEmbeddedPaneSize||embeddedToolResizePending)return;lastEmbeddedPaneSize=size;embeddedToolResizePending=true;
 requestAnimationFrame(()=>{embeddedToolResizePending=false;for(const panel of document.querySelectorAll('[data-popout-placement="pane3"],[data-popout-placement="pane2"]'))if(!panel.hidden&&panel.getClientRects().length)placePopout(panel,panel.dataset.popoutPlacement==='pane2',false);});
}).observe($('materials-dialog'));
let floatingToolsScanPending=false;
new MutationObserver(records=>{if(floatingToolsScanPending||!records.some(record=>{
 const localPanel=record.target.closest?.('#lesson-long-division,#lesson-written-solution,#class-shoutout-pane');
 if(localPanel&&!(record.type==='attributes'&&record.target===localPanel&&record.attributeName==='hidden'))return false;
 return record.type==='attributes'||record.addedNodes.length;
}))return;floatingToolsScanPending=true;requestAnimationFrame(()=>{floatingToolsScanPending=false;installFloatingControls();});}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden']});
// Objective-only font size, relative to the responsive default.
{
 const objective = $('objective-text');
 const note = objective.parentElement;
 const toggle = $('objective-size-toggle');
 const storageKey = 'k478-objective-size-adjustment-v1';
 const edit=document.createElement('button');
 edit.type='button';
 edit.className='objective-edit-button';
 edit.textContent='✎';
 edit.setAttribute('aria-label','Edit objective for today');
 edit.title='Edit objective for today';
 edit.setAttribute('aria-controls','objective-inline-editor');
 edit.setAttribute('aria-expanded','false');
 toggle.before(edit);
 const input=document.createElement('textarea');
 input.id='objective-inline-editor';
 input.hidden=true;
 input.rows=2;
 input.maxLength=240;
 input.setAttribute('aria-label','Objective for today');
 input.placeholder='Leave blank to use the lesson default';
 objective.after(input);
 const status=document.createElement('span');
 status.className='objective-edit-status';
 status.setAttribute('role','status');
 input.after(status);
 let editing,keyBeforeEdit,priorValue,openingText,savedValue;
 function finishEdit(cancel=false){
  if(!editing)return;
  editing=false;
  edit.setAttribute('aria-expanded','false');
  if(cancel)window.nexusWriteDay('objectives',keyBeforeEdit,priorValue);
  input.hidden=true;
  objective.classList.remove('is-editing');
  if(keyBeforeEdit===objectiveDayKey()){
   objective.textContent=lessonObjective();
   $('objective-input').value=savedObjective();
   syncPopupObjectives();
  }
  if(cancel)status.textContent='Objective edit canceled.';
  else if(input.value.trim()!==openingText)status.textContent=savedValue?'Objective saved for today.':'Objective saved for this tab only. Browser storage is unavailable.';
 }
 const beginEdit=()=>{
  if(editing){finishEdit();return;}
  editing=true;
  edit.setAttribute('aria-expanded','true');
  keyBeforeEdit=objectiveDayKey();
  priorValue=window.nexusReadDay('objectives',keyBeforeEdit);
  openingText=objective.textContent;
  savedValue=true;
  status.textContent='';
  const css=getComputedStyle(objective);
  input.style.gridArea=[css.gridRowStart,css.gridColumnStart,css.gridRowEnd,css.gridColumnEnd].join(' / ');
  input.value=openingText;
  objective.classList.add('is-editing');
  input.hidden=false;
  input.focus();
  input.select();
 };
 edit.addEventListener('click',beginEdit);
 input.addEventListener('input',()=>{
  const value=input.value.replace(/\s+/g,' ').trim();
  savedValue=window.nexusWriteDay('objectives',keyBeforeEdit,value===openingText?priorValue:value);
 });
 input.addEventListener('blur',()=>finishEdit());
 input.addEventListener('keydown',event=>{
  if(event.key!=='Escape'&&event.key!=='Enter')return;
  event.preventDefault();
  event.stopPropagation();
  finishEdit(event.key==='Escape');
  summary.focus();
 });
 window.addEventListener('nexus-illustrated-context',()=>{
  if(editing&&keyBeforeEdit!==objectiveDayKey())finishEdit();
 });

 const controls=toggle.parentElement;
 const tray=installHeadingControlsMenu(document,controls);
 const menu=tray.parentElement;
 menu.id='objective-actions-menu';
 const summary=menu.querySelector('summary');
 summary.textContent='⚙';
 summary.title='Objective tools';
 summary.setAttribute('aria-label',summary.title);
 const actions=[
  ['Read aloud','◖))',()=>note.querySelector(':scope>.box-read-aloud')],
  ['Edit objective','✎',()=>edit],
  ['Text size','±',()=>toggle],
  ['Move Objective to Pane 1','‹',()=>$('objective-slide-toggle')]
 ];
 for(const [label,icon,target] of actions){
  const action=document.createElement('button');
  action.type='button';
  action.textContent=label;
  action.setAttribute('aria-label',label);
  action.dataset.controlIcon=icon;
  tray.append(action);
  action.addEventListener('click',event=>{
   const button=target();
   if(button===toggle&&event.shiftKey){changeObjectiveSize(-step);return;}
   button?.click();
  });
 }
 menu.addEventListener('toggle',()=>{
  if(!menu.open)return;
  const [read,,size,move]=tray.querySelectorAll('button');
  read.textContent=actions[0][2]()?.getAttribute('aria-pressed')==='true'?'Stop reading':'Read aloud';
  read.setAttribute('aria-label',read.textContent);
  size.title=toggle.title;
  move.textContent=$('objective-slide-toggle')?.title||actions[3][0];
  move.setAttribute('aria-label',move.textContent);
 });
 const step = 2;
 let adjustment = 0;
 try {
  const saved = Number(localStorage.getItem(storageKey));
  if (Number.isInteger(saved)) adjustment = saved;
 } catch (error) {}

 let scheduled=false, lastWidth=0, lastCardWidth=0, sizes;
 function fitObjective(){
  scheduled=false;
  const cardWidth=note.getBoundingClientRect().width;
  if(!cardWidth)return;
  lastCardWidth=cardWidth;
  const compact = cardWidth <= 560;
  note.toggleAttribute('data-compact-objective',compact);
  objective.title=objective.textContent;
  function setSize(size){
   const fontSize=size+'px';
   objective.style.setProperty('font-size',fontSize,'important');
   note.style.setProperty('--objective-label-size',fontSize);
  }
  const minimum=compact && note.closest('#learning-header') ? 13 : 8;
  const preferred=Math.max(12,Math.min(100,Math.floor(innerHeight*.075)));
  const maximum=Math.min(100,preferred+18);
  function firstSizeWithLines(lines){
   let low=minimum,high=maximum+1;
   while(low<high){
    const size=Math.floor((low+high)/2);
    setSize(size);
    const lineHeight=parseFloat(getComputedStyle(objective).lineHeight)||size*1.15;
    if(!objective.clientWidth||Math.round(objective.scrollHeight/lineHeight)>=lines)high=size;
    else low=size+1;
   }
   return low;
  }
  const lower=firstSizeWithLines(2);
  const upper=firstSizeWithLines(3)-1;
  if(lower<=upper){
   const base=Math.max(lower,Math.min(upper,preferred));
   const current=Math.max(lower,Math.min(upper,base+adjustment));
   sizes={lower,upper,base,current};
   setSize(current);
  }else{
   sizes=undefined;
   // Allow more lines when two lines would make the objective too small.
   setSize(upper<minimum?minimum:preferred);
  }
  lastWidth=objective.getBoundingClientRect().width;
 }
 function queueObjectiveFit(){
  if(!scheduled){scheduled=true;requestAnimationFrame(fitObjective);}
 }
 function renderObjectiveSize() {
  note.style.setProperty('--objective-size-adjustment', adjustment + 'px');
  toggle.title = 'Increase Objective text size. Shift-click to decrease. Stops at two lines.';
  queueObjectiveFit();
 }
 new MutationObserver(queueObjectiveFit).observe(objective,{childList:true,characterData:true,subtree:true});
 const objectiveResize=new ResizeObserver(()=>{
  if(Math.abs(note.getBoundingClientRect().width-lastCardWidth)>0.5||
     Math.abs(objective.getBoundingClientRect().width-lastWidth)>0.5)queueObjectiveFit();
 });
 objectiveResize.observe(note);
 objectiveResize.observe(objective);
 window.addEventListener('resize',queueObjectiveFit);
 document.fonts?.ready.then(queueObjectiveFit);

 function changeObjectiveSize(delta) {
  if(!sizes)return;
  const {lower,upper,base,current}=sizes;
  const next=Math.max(lower,Math.min(upper,current+delta));
  if(next===current)return;
  adjustment=next-base;
  renderObjectiveSize();
  try {
   localStorage.setItem(storageKey, String(adjustment));
  } catch (error) {}
  positionExpandedMaterial();
 }

 toggle.addEventListener('click', event => changeObjectiveSize(event.shiftKey ? -step : step));
 renderObjectiveSize();
}
loadContent().then(()=>{
 // Open the options only after the saved lesson and bundled content are ready.
 // This link never starts a print job; the teacher still chooses Preview/Print.
 if(new URLSearchParams(location.search).get('print')==='1'&&selectedLesson&&!document.getElementById('nexus-print-center'))printLessonPlan();
});
})();

(function(){
 const dateElement=document.getElementById('today-date');
 if(!dateElement)return;
 function refreshDate(){const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'long',month:'long',day:'numeric',year:'numeric'}).formatToParts(new Date());const get=t=>parts.find(p=>p.type===t)?.value||'';dateElement.textContent=`${get('weekday')}, ${get('month')} ${get('day')}, ${get('year')}`;}
 refreshDate();setInterval(refreshDate,60000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDate();});
})();

