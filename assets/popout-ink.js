
(()=>{const frame=document.getElementById('material-frame'),records=new Map();let sequence=0;
const icons=Object.freeze({scroll:"✋",paragraph:"▰",sentence:"S",pen:'<svg viewBox="0 0 28 28" width="25" height="25" aria-hidden="true"><path d="M4 24 7 14 21 2l5 5L13 21z" fill="#173c38" stroke="#173c38"/><path d="m7 14 6 7M17 6l5 5M4 24l5-2" fill="none" stroke="#fffde6" stroke-width="1.3"/></svg>',eraser:'<svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true"><path d="m4 18 12-14 9 8-12 14H10z" fill="#e5eceb" stroke="#173c38" stroke-width="1.8"/><path d="m9 12 9 8M12 26h13" stroke="#173c38" stroke-width="1.8"/></svg>'});
window.nexusAnnotationIcons=icons;
function hash(text){let n=2166136261;for(let i=0;i<text.length;i++)n=Math.imul(n^text.charCodeAt(i),16777619);return(n>>>0).toString(36);}
function lesson(){return['course-select','unit-select','lesson-select'].map(id=>document.getElementById(id)?.value||'').join('|')+'|'+(frame.dataset.lessonSection||'');}
function imageKey(root){const media=root.querySelector('img,mjx-container,math,svg');return media?.getAttribute('src')||media?.getAttribute('data-latex')||root.textContent.replace(/[▶Ⅱ←→↺×]/g,'').trim();}
function create(root,kind,key){
const doc=root.ownerDocument,view=doc.defaultView;
const focus=kind==='focus';
const writingSpace=focus?root.querySelector(':scope>.nexus-focus-writing-space'):null;
const positionBeforeInk=root.style.position;
let strokes=[];try{strokes=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(strokes))strokes=[];}catch(e){}const lastSavedRow=writingSpace?strokes.reduce((bottom,stroke)=>
 stroke.points.reduce((position,point)=>Math.max(position,point.y),bottom),0):0;
const canvas=doc.createElement('canvas');canvas.className='persistent-pane-ink';canvas.setAttribute('aria-label','Saved writing layer');canvas.style.cssText='position:absolute;left:0;top:0;z-index:50;pointer-events:none;touch-action:none;';if(doc.defaultView.getComputedStyle(root).position==='static')root.style.position='relative';root.append(canvas);const toolbar=document.createElement('div');toolbar.className='pane-ink-tools';toolbar.innerHTML='<button type="button" data-tool="hand" title="Scroll / interact" aria-label="Scroll or interact">'+icons.scroll+'</button><button type="button" data-tool="pen" title="Write" aria-label="Write on this view">✎</button><button type="button" data-tool="eraser" title="Erase strokes" aria-label="Erase strokes">▱</button><select aria-label="Ink color" title="Ink color"><option value="#174ba0">Blue</option><option value="#d82532">Red</option><option value="#b88600">Yellow</option></select><button type="button" data-clear title="Erase all notes in this view" aria-label="Erase all notes in this view">⌫</button>';const tray=document.createElement('div');tray.className='pane-ink-tray';while(toolbar.firstChild)tray.append(toolbar.firstChild);tray.setAttribute('popover','auto');toolbar.append(tray);const toggle=document.createElement('button');toggle.type='button';toggle.className='pane-ink-toggle';toggle.innerHTML=icons.pen;toggle.dataset.tool='pen';toggle.title='Pen · click to write or return to interacting; right-click for more tools';toggle.setAttribute('aria-label','Writing tools');toggle.setAttribute('aria-expanded','false');toolbar.prepend(toggle);const quickEraser=document.createElement('button');quickEraser.type='button';quickEraser.dataset.tool='eraser';quickEraser.className='pane-ink-quick-eraser';quickEraser.title='Eraser · click again to interact';quickEraser.setAttribute('aria-label','Erase writing on this popout');quickEraser.innerHTML=icons.eraser;toolbar.append(quickEraser);const moreInk=document.createElement('button');moreInk.type='button';moreInk.textContent='⋯';moreInk.title='Open writing tools';moreInk.setAttribute('aria-label',moreInk.title);toolbar.append(moreInk);moreInk.onclick=()=>toggle.oncontextmenu({preventDefault(){}});toggle.oncontextmenu=e=>{e.preventDefault();if(tray.matches(':popover-open')){tray.hidePopover();return;}const r=toggle.getBoundingClientRect();tray.style.left=Math.max(8,Math.min(innerWidth-250,r.right-235))+'px';tray.style.top=Math.min(innerHeight-48,r.bottom+5)+'px';tray.showPopover();};tray.addEventListener('toggle',()=>toggle.setAttribute('aria-expanded',String(tray.matches(':popover-open'))));tray.addEventListener('click',e=>{if(e.target.closest('button[data-tool],button[data-clear]')&&tray.matches(':popover-open'))tray.hidePopover();});document.body.append(toolbar);let focusStyle;
const clearWriting=tray.querySelector('[data-clear]');
const colorPicker=tray.querySelector('select[aria-label="Ink color"]');
let color=colorPicker.value;
const quickClear=doc.createElement('button');
quickClear.type='button';
quickClear.className='pane-ink-focus-clear';
quickClear.textContent='Clear';
quickClear.title='Clear all writing in this Focus window';
quickClear.setAttribute('aria-label',quickClear.title);
quickClear.hidden=true;
quickClear.onclick=()=>clearWriting.click();
for(const control of [clearWriting,quickClear]){
 control.dataset.focusTool='clear';
 control.dataset.focusShortcutIcon='🗑';
}
if(!focus)toolbar.append(quickClear);
if(focus){
 // Keep the writing overlay out of the lesson's diagram fitting rules.
 canvas.removeAttribute('aria-label');
 canvas.setAttribute('aria-hidden','true');
 canvas.style.setProperty('position','absolute','important');
 if(writingSpace)canvas.style.setProperty('max-height','none','important');
 toolbar.classList.add('focus-ink-tools');
 focusStyle=doc.createElement('style');
 focusStyle.textContent=`
  [data-nexus-focus-card] .nexus-focus-titlebar > .focus-ink-tools {
   display:inline-flex;position:static;align-items:center;order:2;flex:none;gap:4px;margin:0;padding:0;
  }
  .focus-ink-tools > :is(button,select) {
   display:inline-grid;place-items:center;width:44px;height:44px;box-sizing:border-box;padding:5px;
   border:1px solid var(--site-border,#91b7c0);border-radius:6px;
   background:var(--site-tint,#e2f4f3);color:var(--site-ink,#173451);cursor:pointer;
  }
  .focus-ink-tools > select {
   display:inline-block;width:auto;min-width:4em;flex:none;
   font:600 14px Arial,sans-serif;
  }
  .focus-ink-tools > button[aria-pressed="true"] {background:#fff1a8;outline:2px solid var(--site-accent,#377fa9);outline-offset:-2px}
  .focus-ink-tools > button[hidden],.focus-ink-tools[hidden] {display:none!important}
 `;
 doc.head.append(focusStyle);
 quickEraser.setAttribute('aria-label','Eraser for Focus window');
 clearWriting.textContent='Clear';
 clearWriting.title='Clear all writing and annotations in this lesson view';
 clearWriting.setAttribute('aria-label',clearWriting.title);
 clearWriting.style.width='auto';
 clearWriting.style.minWidth='44px';
 toolbar.append(clearWriting);
 moreInk.hidden=true;
}
let touches=new Map(),gesture=false,baseline=null,history=[],redo=[],mode='hand',active=null,W=1,H=1,canvasOffset=0,ctx,selected=-1,drag=null,auto=false;
const extra=(label,title,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.title=title;b.onclick=fn;tray.append(b);return b;};const hi=extra(icons.paragraph,'Highlighter',()=>setMode('highlight'));hi.dataset.tool='highlight';extra('↶','Undo',()=>{if(history.length){redo.push(structuredClone(strokes));strokes=history.pop();save();draw();}});extra('↷','Redo',()=>{if(redo.length){history.push(structuredClone(strokes));strokes=redo.pop();save();draw();}});const selectButton=document.createElement('button');selectButton.type='button';selectButton.dataset.tool='select';selectButton.className='pane-ink-move-resize';selectButton.innerHTML='<svg viewBox="0 0 28 28" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3v15M3 10h15M7 6l3-3 3 3M7 15l3 3 3-3M6 7l-3 3 3 3M15 7l3 3-3 3"/><rect x="15" y="15" width="10" height="10" rx="1"/><path d="m17 23 6-6m-4 0h4v4"/></svg>';selectButton.title='Move / resize: drag a shape or its bottom-right corner';selectButton.setAttribute('aria-label',selectButton.title);toolbar.insertBefore(selectButton,moreInk);if(focus)selectButton.hidden=true;
const shapePicker=document.createElement('select');shapePicker.setAttribute('aria-label','Shapes');shapePicker.title='Choose a shape';shapePicker.innerHTML='<option value="">△</option><option value="line">╱ Line</option><option value="square">□ Square</option><option value="triangle">△ Triangle</option><option value="circle">○ Circle</option>';tray.insertBefore(shapePicker,tray.querySelector('select'));shapePicker.onchange=()=>{if(shapePicker.value)setMode(shapePicker.value);if(tray.matches(':popover-open'))tray.hidePopover();};
const autoButton=document.createElement('button');autoButton.type='button';autoButton.textContent='✧';autoButton.dataset.focusTool='auto-shape';autoButton.title='Auto-shape · tidy hand-drawn shapes';autoButton.setAttribute('aria-label','Auto-shape');autoButton.setAttribute('aria-pressed',String(auto));autoButton.onclick=()=>{auto=!auto;autoButton.setAttribute('aria-pressed',String(auto));};tray.append(autoButton);
function bounds(s){const xs=s.points.map(p=>p.x),ys=s.points.map(p=>p.y);return{x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};}
function shapePoints(type,a,z){let dx=z.x-a.x,dy=z.y-a.y;if(type==='circle'||type==='square'){const side=Math.max(Math.abs(dx*W),Math.abs(dy*H));dx=Math.sign(dx||1)*side/W;dy=Math.sign(dy||1)*side/H;}if(type==='line')return[a,{x:a.x+dx,y:a.y+dy}];if(type==='triangle')return[{x:a.x+dx/2,y:a.y},{x:a.x+dx,y:a.y+dy},{x:a.x,y:a.y+dy},{x:a.x+dx/2,y:a.y}];if(type==='square')return[a,{x:a.x+dx,y:a.y},{x:a.x+dx,y:a.y+dy},{x:a.x,y:a.y+dy},a];return Array.from({length:65},(_,i)=>({x:a.x+dx/2+dx/2*Math.cos(i*Math.PI/32),y:a.y+dy/2+dy/2*Math.sin(i*Math.PI/32)}));}
function save(){try{localStorage.setItem(key,JSON.stringify(strokes));toolbar.title='Notes saved on this device';}catch(e){toolbar.title='Storage full: notes remain for this session';}}
function draw(){ctx=canvas.getContext('2d');ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);ctx.clearRect(0,0,canvas.width/devicePixelRatio,canvas.height/devicePixelRatio);ctx.translate(0,-canvasOffset);for(const s of strokes){ctx.beginPath();ctx.strokeStyle=s.color;ctx.lineWidth=s.highlight?19:4;ctx.globalAlpha=s.highlight?.32:1;ctx.lineJoin='round';ctx.lineCap='round';s.points.forEach((p,i)=>i?ctx.lineTo(p.x*W,p.y*H):ctx.moveTo(p.x*W,p.y*H));ctx.stroke();}ctx.globalAlpha=1;if(selected>=0&&strokes[selected]){const b=bounds(strokes[selected]);ctx.strokeStyle='#d49a16';ctx.lineWidth=1;ctx.setLineDash([4,4]);ctx.strokeRect(b.x*W-3,b.y*H-3,b.w*W+6,b.h*H+6);ctx.setLineDash([]);ctx.fillStyle='#d49a16';ctx.fillRect((b.x+b.w)*W-5,(b.y+b.h)*H-5,10,10);}}
const swatches=doc.createElement('div');
swatches.className='nexus-focus-color-swatches';
swatches.setAttribute('role','group');
swatches.setAttribute('aria-label','Ink color');
const colorMenu=doc.createElement('div');
colorMenu.className='nexus-focus-pen-palette';
colorMenu.setAttribute('popover','auto');
colorMenu.setAttribute('role','group');
colorMenu.setAttribute('aria-label','Pen colors');
colorMenu.style.cssText='position:fixed;inset:auto;margin:0;display:none;gap:5px;padding:6px;border:1px solid #91b7c0;border-radius:8px;background:#fff;box-shadow:0 5px 20px #132e423b';
toolbar.append(colorMenu);
for(const option of colorPicker.options){
 const button=doc.createElement('button');
 button.type='button';
 button.title=option.text;
 button.setAttribute('aria-label',option.text+' ink');
 button.dataset.inkSwatch=option.value;
 button.dataset.focusTool='ink-'+option.value;
 const dot=doc.createElement('span');
 dot.className='nexus-focus-ink-swatch';
 dot.style.setProperty('--ink-swatch',option.value);
 button.append(dot);
 button.onclick=()=>{
  colorPicker.value=option.value;
  colorPicker.dispatchEvent(new Event('change'));
 };
 swatches.append(button);
 const choice=button.cloneNode(true);
 delete choice.dataset.focusTool;
 choice.style.cssText='display:grid;place-items:center;width:44px;height:44px;padding:4px;border:1px solid #91b7c0;border-radius:6px;background:#edf7fb;cursor:pointer';
 choice.onclick=()=>{
  button.click();
  setMode('pen');
  colorMenu.hidePopover();
  toggle.focus({preventScroll:true});
 };
 colorMenu.append(choice);
}
let combinedPen=false,press=null,skipTap=false;
const openWritingTools=toggle.oncontextmenu;
function showPenColors(){
 if(colorMenu.matches(':popover-open'))return;
 const box=toggle.getBoundingClientRect();
 colorMenu.style.left=Math.max(4,Math.min(box.left,view.innerWidth-160))+'px';
 colorMenu.style.top=(box.bottom+62>view.innerHeight?Math.max(4,box.top-62):box.bottom+4)+'px';
 colorMenu.style.display='flex';
 colorMenu.showPopover();
}
colorMenu.addEventListener('toggle',()=>{
 const open=colorMenu.matches(':popover-open');
 if(!open)colorMenu.style.display='none';
 if(combinedPen)toggle.setAttribute('aria-expanded',String(open));
});
function useCombinedPen(enabled){
 if(combinedPen===enabled)return;
 combinedPen=enabled;
 if(!enabled&&colorMenu.matches(':popover-open'))colorMenu.hidePopover();
 toggle.style.touchAction=enabled?'none':'';
 toggle.style.userSelect=enabled?'none':'';
 toggle.title=enabled?'Pen · tap to write, hold for colors':'Pen · click to write or return to interacting; right-click for more tools';
 toggle.setAttribute('aria-label',enabled?'Pen for Focus window':'Writing tools');
 toggle.setAttribute('aria-expanded','false');
 if(enabled)toggle.setAttribute('aria-keyshortcuts','ArrowDown');
 else toggle.removeAttribute('aria-keyshortcuts');
}
toggle.oncontextmenu=event=>{
 if(!combinedPen){openWritingTools(event);return;}
 event.preventDefault();
 if(press){skipTap=true;press=null;}
 showPenColors();
};
toggle.addEventListener('pointerdown',event=>{
 skipTap=false;
 if(combinedPen&&event.isPrimary&&event.button===0){
  press={id:event.pointerId,x:event.clientX,y:event.clientY,start:event.timeStamp};
 }
});
toggle.addEventListener('pointermove',event=>{
 if(press?.id===event.pointerId&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>10)press=null;
});
for(const type of ['pointercancel','pointerleave'])toggle.addEventListener(type,event=>{if(press?.id===event.pointerId)press=null;});
toggle.addEventListener('pointerup',event=>{
 if(!combinedPen||press?.id!==event.pointerId)return;
 const held=event.timeStamp-press.start>=450;
 press=null;
 if(held){skipTap=true;showPenColors();}
});
toggle.addEventListener('click',event=>{
 if(!skipTap||event.detail===0)return;
 skipTap=false;
 event.preventDefault();
 event.stopImmediatePropagation();
},true);
toggle.addEventListener('keydown',event=>{
 if(combinedPen&&event.key==='ArrowDown'){
  event.preventDefault();
  showPenColors();
  colorMenu.querySelector('[aria-pressed="true"]')?.focus();
 }
});
for(const control of [toggle,colorMenu])control.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&colorMenu.matches(':popover-open')){
  event.preventDefault();
  event.stopPropagation();
  colorMenu.hidePopover();
  toggle.focus({preventScroll:true});
 }
});
function position(){
 const box=root.getBoundingClientRect();
 if(!root.isConnected||root.closest('[hidden]')||(root.tagName==='DIALOG'&&!root.open)||box.width<30||box.height<30){
  toolbar.hidden=true;return;
 }
 toolbar.hidden=false;
 if(kind==='lesson'){
  const play=document.getElementById('passage-animation-panel');
  if(play&&!play.hidden&&getComputedStyle(play).display!=='none')toolbar.hidden=true;
 }
 W=Math.max(1,root.clientWidth);
 const focusHeader=(focus||root.hasAttribute('data-nexus-focus-window'))?root.querySelector('.nexus-focus-titlebar'):null;
 useCombinedPen(Boolean(focusHeader));
 const header=focusHeader||root.querySelector(':scope>.lesson-popout-titlebar,:scope>.zoom-surface>.zoom-controls')||
  (kind==='popout'?root.querySelector(':scope>header,:scope>.calculator-header,:scope>.student-tools-bar,:scope>.web-tool-header,:scope>.face-clock-header,:scope>.vocabulary-dialog-header,:scope>.objective-vocabulary-header,:scope>.standard-handle'):null);
 // Show the same pen controls on lesson and tool Focus title bars.
 const more=focusHeader?.querySelector(':scope > .nexus-focus-more-panel');
 if(more){
  if(colorPicker.parentElement!==tray)tray.append(colorPicker);
  for(const control of [swatches,autoButton,focus?clearWriting:quickClear]){
   if(control.parentElement!==more)more.append(control);
  }
 }else if(focusHeader){
  if(colorPicker.parentElement!==tray)tray.append(colorPicker);
  if(autoButton.parentElement!==toolbar)toolbar.insertBefore(autoButton,clearWriting.parentElement===toolbar?clearWriting:quickClear);
  if(focus&&clearWriting.parentElement!==toolbar)toolbar.append(clearWriting);
  if(!focus&&quickClear.parentElement!==toolbar)toolbar.append(quickClear);
 }else{
  if(colorPicker.parentElement!==tray)tray.append(colorPicker,autoButton);
  if(!focus&&quickClear.parentElement!==toolbar)toolbar.append(quickClear);
 }

 quickClear.hidden=!focusHeader||focus;
 const inset=header?(focus?header.offsetHeight:Math.max(0,header.getBoundingClientRect().bottom-box.top)):0;
 const viewportHeight=focus?doc.documentElement.clientHeight-box.top-view.scrollY:0;
 // Keep the coordinate space tied to the lesson content as blank writing space grows.
 let contentHeight;
 if(writingSpace){
  contentHeight=writingSpace.getBoundingClientRect().top-box.top;
 }else{
  // Non-Focus canvases can contribute to scrollHeight.
  const display=canvas.style.display;
  canvas.style.display='none';
  contentHeight=Math.max(root.clientHeight,root.scrollHeight);
  canvas.style.display=display;
 }
 const oldHeight=H,oldOffset=canvasOffset;
 H=Math.max(1,Math.max(contentHeight,viewportHeight)-inset);
 let canvasHeight=H;
 if(writingSpace){
  const pageHeight=view.innerHeight;
  writingSpace.style.minHeight=Math.ceil(Math.max(pageHeight,lastSavedRow*H+inset-contentHeight+pageHeight))+'px';
  // Draw just the visible part of the page plus a buffer, independent of total scroll length.
  canvasOffset=Math.max(0,Math.floor((-box.top-inset)/pageHeight)*pageHeight);
  canvasHeight=Math.min(pageHeight*2,Math.max(1,root.clientHeight-inset-canvasOffset));
 }
 canvas.style.top=inset+canvasOffset+'px';
 canvas.style.width=W+'px';
 canvas.style.setProperty('height',canvasHeight+'px',focus?'important':'');
 const w=Math.round(W*devicePixelRatio),h=Math.round(canvasHeight*devicePixelRatio);
 const resized=canvas.width!==w||canvas.height!==h;
 if(resized){canvas.width=w;canvas.height=h;}
 if(resized||oldHeight!==H||oldOffset!==canvasOffset)draw();
 let left=box.left,top=box.top;
 if(doc!==document){
  const f=frame.getBoundingClientRect(),scale=f.width/(doc.documentElement.clientWidth||f.width);
  left=f.left+left*scale;top=f.top+top*scale;
 }
 if(focus&&header){
 if(toolbar.parentElement!==header)header.append(toolbar);
}else if(focusHeader){
 if(toolbar.parentElement!==focusHeader)focusHeader.append(toolbar);
 Object.assign(toolbar.style,{position:'static',left:'auto',top:'auto',boxShadow:'none',border:'0',background:'transparent'});
}else if(kind==='play'){const header=root.closest('#passage-animation-panel')?.querySelector('header');if(header){if(toolbar.parentElement!==header)header.insertBefore(toolbar,header.querySelector('[data-close]'));toolbar.style.position='static';toolbar.style.left='auto';toolbar.style.top='auto';toolbar.style.boxShadow='none';toolbar.style.border='0';toolbar.style.background='transparent';}}else if(kind==='lesson'){const rail=document.getElementById('passage-control-rail');if(rail){if(toolbar.parentElement!==rail)rail.append(toolbar);toolbar.style.position='static';toolbar.style.left='auto';toolbar.style.top='auto';toolbar.classList.add('pane-ink-in-left-rail');}}else if (kind === 'image' && !focusHeader && root.classList.contains('lesson-graph-review') && root.querySelector('.graph-submit-equation')) {
 const controls=root.querySelector('.graph-submit-equation').parentElement;
 controls.classList.add('equation-preview-controls');
 if(toolbar.parentElement!==controls)controls.append(toolbar);
 toolbar.classList.add('equation-preview-ink-tools');
 Object.assign(toolbar.style,{position:'static',left:'auto',top:'auto',boxShadow:'none',border:'0',background:'transparent'});
}else if ((kind === 'image' || kind === 'popout') && header) {
 header.classList.add('popout-ink-titlebar');
 const controls=header.querySelector(':scope>.regents-title-controls')||header;
 const close=controls.querySelector(':scope>[data-close],:scope>.lesson-popout-close');
 if(toolbar.parentElement!==controls)controls.insertBefore(toolbar,close);
 Object.assign(toolbar.style,{position:'static',left:'auto',top:'auto',boxShadow:'none',border:'0',background:'transparent'});
}else{if((kind==='image'||kind==='popout')&&toolbar.parentElement!==root)root.append(toolbar);toolbar.style.position='fixed';toolbar.style.left=Math.max(8,Math.min(innerWidth-44,left+8))+'px';toolbar.style.top=Math.max(4,top+(kind==='popout'?inset+5:6))+'px';if(kind==='popout')toolbar.style.left=Math.max(8,Math.min(innerWidth-92,box.right-94))+'px';}}
function updatePenColor(){
 for(const button of swatches.children)button.setAttribute('aria-pressed',String(button.dataset.inkSwatch===color));
 for(const choice of colorMenu.children){
  const selected=choice.dataset.inkSwatch===color;
  choice.setAttribute('aria-pressed',String(selected));
  choice.style.background=selected?'#fff1a8':'#edf7fb';
 }
 const icon=toggle.querySelector('path');
 icon.setAttribute('fill',color);
 icon.setAttribute('stroke',color);
 canvas.style.setProperty('cursor',toolCursor(mode),'important');
}
function toolCursor(value){if(value!=='pen'&&value!=='eraser')return value==='hand'?'auto':value==='select'?'move':'crosshair';const pen='<path d="M4 24 7 14 21 2l5 5L13 21z" fill="'+color+'" stroke="'+color+'"/><path d="m7 14 6 7M17 6l5 5M4 24l5-2" fill="none" stroke="#fffde6" stroke-width="1.3"/>',eraser='<path d="m4 18 12-14 9 8-12 14H10z" fill="#e5eceb" stroke="#173c38" stroke-width="1.8"/><path d="m9 12 9 8M12 26h13" stroke="#173c38" stroke-width="1.8"/>';const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" width="32" height="32">'+(value==='pen'?pen:eraser)+'</svg>';return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'") '+(value==='pen'?'4 28':'12 24')+', auto';}
function clearSelectionOverInk(){
 const selection=doc.getSelection();
 if(!selection||selection.isCollapsed)return;
 for(let i=0;i<selection.rangeCount;i++){
  if(selection.getRangeAt(i).intersectsNode(root)){selection.removeAllRanges();return;}
 }
}
const inkListeners=new AbortController();
let positionFrame=0,inkDrawFrame=0;
function requestInkDraw(){
 if(inkDrawFrame)return;
 inkDrawFrame=view.requestAnimationFrame(()=>{
  inkDrawFrame=0;
  draw();
 });
}
if(writingSpace)view.addEventListener('scroll',()=>{
 if(!positionFrame)positionFrame=view.requestAnimationFrame(()=>{positionFrame=0;position();});
},{passive:true,signal:inkListeners.signal});
for(const type of ['selectstart','dragstart']){
 root.addEventListener(type,event=>{
  if(mode!=='hand'&&!event.target.closest?.('input,textarea,select,[contenteditable]'))event.preventDefault();
 },{capture:true,signal:inkListeners.signal});
}
function setMode(value){
 finishStroke();
 mode=value;
 const inking=mode!=='hand';
 root.toggleAttribute('data-pane-inking',inking);
 if(inking)clearSelectionOverInk();
 canvas.style.pointerEvents=inking?'auto':'none';
 canvas.style.setProperty('cursor',toolCursor(mode),'important');
 toolbar.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===mode)));
}
updatePenColor();
function dispose(){
 finishStroke();
 inkListeners.abort();
 if(colorMenu.matches(':popover-open'))colorMenu.hidePopover();
 if(positionFrame)view.cancelAnimationFrame(positionFrame);
 if(inkDrawFrame)view.cancelAnimationFrame(inkDrawFrame);
 if(focus){
  focusStyle.remove();
  if(root.style.position==='relative')root.style.position=positionBeforeInk;
 }
 root.removeAttribute('data-pane-inking');
 for(const control of [colorPicker,autoButton,clearWriting,quickClear,swatches])control.remove();
 toolbar.remove();
 canvas.remove();
}
toolbar.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setMode(!b.closest('.pane-ink-tray')&&mode===b.dataset.tool?'hand':b.dataset.tool));colorPicker.onchange=()=>{color=colorPicker.value;updatePenColor();};toolbar.querySelector('[data-clear]').onclick=()=>{
 finishStroke();
 if(focus&&!root.hasAttribute('data-focus-book'))document.getElementById('pane-ink-clear')?.click();
 if(!strokes.length)return;
 history.push(structuredClone(strokes));if(history.length>30)history.shift();
 redo=[];selected=-1;strokes=[];save();draw();
};function point(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)/(focus?r.width:W),y:writingSpace?(e.clientY-r.top+canvasOffset)/H:(e.clientY-r.top)/(focus?r.height:H)};}function erase(p){
 const radiusSquared=18**2;
 const remaining=strokes.filter(s=>!s.points.some(q=>((q.x-p.x)*W)**2+((q.y-p.y)*H)**2<radiusSquared));
 if(remaining.length===strokes.length)return;
 strokes=remaining;
 // finishStroke saves after the pointer is released.
 requestInkDraw();
}
let drawingPointer=null;
canvas.addEventListener('pointerdown',e=>{
 const hardwareEraser=e.pointerType==='eraser'||e.pointerType==='pen'&&(e.button===5||(e.buttons&32)!==0);
 if(mode==='hand'||(e.button!==0&&!hardwareEraser)|| (drawingPointer!==null&&e.pointerType!=='touch'))return;
 e.preventDefault();e.stopImmediatePropagation();
 clearSelectionOverInk();
 try{canvas.setPointerCapture(e.pointerId);}catch{}if(e.pointerType==='touch'){touches.set(e.pointerId,e.clientY);if(touches.size>1){if(!gesture&&baseline){strokes=baseline;active=null;drag=null;draw();save();}gesture=true;return;}if(gesture)return;}drawingPointer=e.pointerId;baseline=structuredClone(strokes);history.push(baseline);if(history.length>30)history.shift();redo=[];const p=point(e);if(mode==='select'&&!hardwareEraser){const prior=selected>=0?strokes[selected]:null,b=prior&&bounds(prior);if(b&&Math.hypot((p.x-b.x-b.w)*W,(p.y-b.y-b.h)*H)<20){drag={resize:true,start:p,original:structuredClone(prior),b};active='drag';return;}selected=-1;for(let i=strokes.length-1;i>=0;i--){const b=bounds(strokes[i]);if(p.x>=b.x-.02&&p.x<=b.x+b.w+.02&&p.y>=b.y-.02&&p.y<=b.y+b.h+.02){selected=i;break;}}if(selected>=0){drag={start:p,original:structuredClone(strokes[selected])};active='drag';}draw();return;}selected=-1;if(mode==='eraser'||hardwareEraser){erase(p);active='erase';}else{active={color,highlight:mode==='highlight',shape:['line','square','circle','triangle'].includes(mode)?mode:null,origin:p,points:[p,{x:p.x+.0001,y:p.y+.0001}]};strokes.push(active);draw();}});canvas.addEventListener('pointermove',e=>{if(touches.has(e.pointerId)){const dy=touches.get(e.pointerId)-e.clientY;touches.set(e.pointerId,e.clientY);if(gesture){e.preventDefault();e.stopImmediatePropagation();let sc=root;while(sc&&sc.scrollHeight<=sc.clientHeight+2)sc=sc.parentElement; (focus?doc.scrollingElement:sc||doc.scrollingElement)?.scrollBy(0,dy/Math.max(1,touches.size));return;}}if(!active||drawingPointer!==e.pointerId)return;
 if(e.pointerType==='mouse'&&e.buttons===0){finishStroke();return;}
 e.preventDefault();e.stopImmediatePropagation();const p=point(e);if(active==='erase')erase(p);else if(active==='drag'){const original=drag.original;if(drag.resize){const b=drag.b;let nw=Math.max(.01,p.x-b.x),nh=Math.max(.01,p.y-b.y);if(original.shape==='circle'||original.shape==='square'){const side=Math.max(nw*W,nh*H);nw=side/W;nh=side/H;}strokes[selected]={...original,points:original.points.map(q=>({x:b.x+(q.x-b.x)*nw/(b.w||.01),y:b.y+(q.y-b.y)*nh/(b.h||.01)}))};}else strokes[selected]={...original,points:original.points.map(q=>({x:q.x+p.x-drag.start.x,y:q.y+p.y-drag.start.y}))};requestInkDraw();}else{if(active.shape)active.points=shapePoints(active.shape,active.origin,p);else{
 const samples=e.getCoalescedEvents?.();
 for(const sample of samples?.length?samples:[e])active.points.push(point(sample));
 }
 requestInkDraw();}
});
function end(e){
 touches.delete(e.pointerId);
 if(gesture){if(!touches.size){gesture=false;baseline=null;drawingPointer=null;}return;}
 if(drawingPointer!==e.pointerId)return;
 e.stopPropagation();finishStroke();
}
function finishStroke(){
 drawingPointer=null;
 if(!active)return;if(active&&typeof active==='object'&&!active.shape&&!active.highlight&&auto){const clean=window.neatenSavedImageInk?.({kind:'free',points:active.points,color:active.color},writingSpace?{getBoundingClientRect:()=>({width:W,height:H})}:canvas,true);if(clean&&clean.kind!=='free'){active.shape=clean.kind;active.points=shapePoints(clean.kind,{x:clean.x,y:clean.y},{x:clean.x+clean.w,y:clean.y+clean.h});draw();}}active=null;drag=null;save();}canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);canvas.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();});setMode('hand');position();draw();return{canvas,key,position,dispose};}
function sync(){const targets=[];try{const doc=frame.contentDocument;if(doc?.body){const main=doc.querySelector('main.lesson,main,.lesson')||doc.body;
const focusCard=main.querySelector('[data-nexus-focus-card]');
if(focusCard){
 const cards=[...main.querySelectorAll('.section-question-card,.problem-question-card')];
 const index=cards.indexOf(focusCard);
 const identity=index>=0?String(index):focusCard.id||'passage';
 targets.push([focusCard,'focus','k478-pane-ink|'+lesson()+'|focus|'+identity]);
}else targets.push([main,'lesson','k478-pane-ink|'+lesson()+'|lesson']);}}catch(e){}
for(const [id,kind]of [['passage-animation-stage','play']]){const root=document.getElementById(id);if(!root||root.closest('[hidden]')||(root.tagName==='DIALOG'&&!root.open))continue;const identity=kind==='image'?imageKey(root):root.textContent;targets.push([root,kind,'k478-pane-ink|'+lesson()+'|'+kind+'|'+hash(identity)]);}
for(const review of document.querySelectorAll('.lesson-graph-review[open],.classroom-image-zoom'))targets.push([review,'image','k478-pane-ink|'+lesson()+'|image|'+hash(imageKey(review))]);
const handled=new Set(targets.map(t=>t[0]));const skip=new Set(['classroom-settings-panel','learning-check-prompts','chalkboard-panel','notes-panel','passage-animation-panel','lesson-graph-review','classroom-image-zoom','overview-visual-popout','pane3-tool-layer','material-content-viewport','materials-dialog','lesson-panes','learning-header','announcement-bar']);for(const root of document.querySelectorAll('body>dialog,body>section,body>div,#pane3-tool-layer>[data-popout-placement],#nexus-overview-framing>[data-lesson-dock]')){if(handled.has(root)||skip.has(root.id)||!root.id||(!root.hasAttribute('data-lesson-dock')&&!/dialog|panel|popout|resources/.test(root.id))||root.closest('[hidden]')||(root.tagName==='DIALOG'&&!root.open)||root.classList.contains('latest-image-layer'))continue;const style=getComputedStyle(root),r=root.getBoundingClientRect();if(style.display==='none'||style.visibility==='hidden'||(!root.matches('[data-lesson-dock],[data-calculator-tool]')&&(!['fixed','absolute'].includes(style.position)||r.width<240||r.height<160)))continue;targets.push([root,'popout','k478-pane-ink|'+lesson()+'|popout|'+root.id]);}
for(const root of document.querySelectorAll('[data-nexus-focus-window]:not([data-nexus-material-focus],#notes-panel,#chalkboard-panel,.nexus-illustrated-visual)')){
 if(targets.some(([target])=>target===root)||!root.querySelector('.nexus-focus-titlebar'))continue;
 targets.push([root,'popout','k478-pane-ink|'+lesson()+'|popout|'+root.id]);
}
const live=new Set();for(const [root,kind,viewKey]of targets){const key=root.hasAttribute('data-focus-workspace')?viewKey+'|workspace':root.hasAttribute('data-focus-book')?viewKey+'|book':viewKey;let record=records.get(root);if(record&&(record.key!==key||!record.canvas.isConnected)){record.dispose();records.delete(root);record=null;}if(!record){record=create(root,kind,key);records.set(root,record);}live.add(root);record.position();}for(const [root,record]of records)if(!live.has(root)){record.dispose();records.delete(root);}}
// Writing on a preview must not trigger outside-click dismissal.

setInterval(sync,450);
frame.addEventListener('load',()=>frame.contentDocument?.addEventListener('nexus-focus-ink-layout',sync));
frame.contentDocument?.addEventListener('nexus-focus-ink-layout',sync);
document.addEventListener('nexus-focus-ink-layout',sync);
frame.addEventListener('load',sync);window.addEventListener('resize',sync);sync();})();
