/* Shared title typography, page contrast, and viewport-sized student results. */
(() => {
 const css = `
 html body :is(.compact-material-title,.im-c-card-heading,.im-c-problem__heading,.lesson-popout-titlebar,.nexus-focus-titlebar,.popout-ink-titlebar,.equation-card-heading,.calculator-header,.web-tool-header,.face-clock-header,.vocabulary-dialog-header,.objective-vocabulary-header,.standard-handle,#notes-handle),
 html body :is(.compact-material-title,.lesson-popout-titlebar,.nexus-focus-titlebar,.popout-ink-titlebar,.calculator-header,.web-tool-header,.face-clock-header,.objective-vocabulary-header) :is(h1,h2,h3,h4,strong,[data-material-phase-label]),
 html body #nexus-overview-framing#nexus-overview-framing :is(h2,h3,h4),
 html body #student-tools-pane#student-tools-pane #student-tools-title {
 font-family:var(--popout-text-font,'Book Antiqua',Palatino,serif)!important;
 font-size:clamp(20px,5.5vw,26px)!important;font-weight:700!important;line-height:1.15!important;
 }
 html body #floating-workbook-pages#floating-workbook-pages,html body #floating-workbook-pages#floating-workbook-pages>.objective-phase-page {
 background:#173c5b!important;color:#fff!important;border:2px solid #fff!important;
 box-shadow:0 2px 7px #0005!important;
 }
 html body #floating-workbook-pages#floating-workbook-pages :is(span,strong,button){color:#fff!important}
 html body #floating-workbook-pages#floating-workbook-pages::before,html body #floating-workbook-pages#floating-workbook-pages::after,
 html body #floating-workbook-pages#floating-workbook-pages>.objective-phase-page::before,html body #floating-workbook-pages#floating-workbook-pages>.objective-phase-page::after{background:#173c5b!important}
 html body #student-tools-pane#student-tools-pane[data-lesson-dock]{position:relative!important;inset:auto!important;left:auto!important;top:auto!important;transform:none!important;width:100%!important;max-width:100%!important;margin:0!important;overflow:hidden!important;flex-shrink:0!important;}
 html body #student-tools-pane#student-tools-pane .student-tools-bar{flex-shrink:0;cursor:default;gap:4px;flex-wrap:wrap!important;}
 html body #student-tools-pane#student-tools-pane .student-tools-dock{display:none!important}
 html body #student-tools-pane#student-tools-pane #student-tools-title{display:block!important;flex:1 0 100%!important;margin:0!important;min-width:0;}
 html body #student-tools-pane#student-tools-pane .student-tools-bar>button{display:inline-flex!important;align-items:center;justify-content:center;flex:0 0 36px!important;width:36px!important;height:36px!important;min-height:36px!important;padding:4px!important;font:700 18px Arial!important;}
 html body #student-tools-pane#student-tools-pane .student-tools-bar>:is(.student-tools-dock,.popout-placement-toggle,.lesson-popout-expand){display:none!important;}
 html body #student-tools-pane#student-tools-pane .student-tools-bar>.pane-ink-tools{flex:0 0 auto!important;}
 html body #student-tools-pane#student-tools-pane .student-tools-bar .pane-ink-tools>button{width:30px!important;height:36px!important;min-height:36px!important;padding:3px!important;}

 html body #student-tools-pane#student-tools-pane .student-tools-body{flex:1;min-height:0;overflow:hidden;gap:6px;padding:8px;}
 html body #student-tools-pane#student-tools-pane .student-drive-status{margin:0;font:12px Arial!important;}
 html body #student-tools-pane#student-tools-pane[data-mode=groups] #student-tools-result{font:14px Arial!important;flex:0 0 auto;min-height:0;height:auto;padding:0;}
 html body #student-tools-pane#student-tools-pane[data-mode=groups] #student-tools-groups{display:grid!important;grid-template-columns:repeat(var(--student-fit-columns,2),minmax(0,1fr))!important;grid-auto-rows:minmax(0,1fr);gap:6px;flex:1 1 0!important;min-height:0;overflow:hidden;}
 html body #student-tools-pane#student-tools-pane #student-tools-groups .student-group{min-width:0;min-height:0;padding:6px!important;overflow:hidden;}
 html body #student-tools-pane#student-tools-pane[data-mode=groups] #student-tools-groups .student-group>div{font-size:var(--student-fit-font,20px)!important;line-height:1.2!important;white-space:nowrap!important;margin:0!important;}
 html body #student-tools-pane#student-tools-pane #student-tools-groups .student-group>strong{display:block;font-size:var(--student-fit-heading,14px)!important;line-height:1.2!important;margin:0 0 4px!important;}
 html body #student-tools-pane#student-tools-pane[data-mode=selector] #student-tools-groups{display:none!important}
 html body #student-tools-pane#student-tools-pane[data-mode=selector] #student-tools-result:not(.is-roulette){flex:1;min-height:0;display:flex;align-items:center;justify-content:center;font-size:var(--student-selector-font,40px)!important;overflow-wrap:normal!important;}
 html body #student-tools-pane#student-tools-pane #student-tools-result .selected-student-name{font-size:inherit!important;line-height:1.15!important;white-space:nowrap!important;max-width:100%!important;}
 `;
 function install(doc){if(!doc||doc.getElementById('presentation-fit-style'))return;const s=doc.createElement('style');s.id='presentation-fit-style';s.textContent=css;doc.head.append(s);}
 install(document);
 const frame=document.getElementById('material-frame');frame?.addEventListener('load',()=>{try{install(frame.contentDocument)}catch{}});try{install(frame?.contentDocument)}catch{}
 let queued=false,observed,lastMode,lastHeight;
 const measure=document.createElement('canvas').getContext('2d');
 function set(el,key,value,priority=''){if(el.style.getPropertyValue(key)!==value)el.style.setProperty(key,value,priority);}
 function fit(){queued=false;const pane=document.getElementById('student-tools-pane');if(!pane||pane.hidden)return;
 if(!pane.hasAttribute('data-nexus-focus-window')&&!pane.hasAttribute('data-lesson-popout-expanded')){
 window.dockNexusLessonPopout?.(pane);
 const col=document.getElementById('nexus-overview-framing');
 if(pane.parentElement===col){const height=Math.max(240,Math.min(col.clientHeight||innerHeight,innerHeight-Math.max(0,col.getBoundingClientRect().top)-12));set(pane,'height',Math.floor(height)+'px','important');set(pane,'max-height',Math.floor(height)+'px','important');}
 }
 const header=pane.querySelector('.student-tools-bar');if(header){for(const [key,value] of Object.entries({display:'flex','flex-wrap':'wrap','justify-content':'flex-start',position:'static',width:'100%','max-width':'100%',margin:'0',padding:'6px',transform:'none',overflow:'visible'}))set(header,key,value,'important');}
 const title=pane.querySelector('#student-tools-title');if(title){for(const [key,value] of Object.entries({display:'block',position:'static',flex:'1 0 100%',margin:'0',transform:'none',width:'100%',height:'auto','max-width':'100%',visibility:'visible',opacity:'1',overflow:'visible','font-size':'26px','font-family':getComputedStyle(document.documentElement).getPropertyValue('--popout-text-font')||'Book Antiqua,serif'}))set(title,key,value,'important');}
 if(observed!==pane){observed=pane;new ResizeObserver(schedule).observe(pane);}
 const grid=pane.querySelector('#student-tools-groups'),cards=[...grid.children];
 if(pane.dataset.mode==='groups'&&cards.length){
 const width=grid.clientWidth-24,height=grid.clientHeight-24;let best={size:0,columns:1};
 const family=getComputedStyle(cards[0].querySelector('div')||cards[0]).fontFamily;
 for(let columns=1;columns<=Math.min(5,cards.length);columns++){
 const w=(width-(columns-1)*6)/columns-12,h=(height-(Math.ceil(cards.length/columns)-1)*6)/Math.ceil(cards.length/columns)-12;
 for(let size=32;size>=8;size--){measure.font=`700 ${size}px ${family}`;if(cards.every(card=>{const names=[...card.querySelectorAll(':scope>div')];return names.length*size*1.2+Math.max(12,size*.65)*1.2+4<=h&&names.every(n=>measure.measureText(n.textContent).width<=w)})){if(size>best.size)best={size,columns};break;}}
 }
 set(pane,'--student-fit-columns',String(best.columns));set(pane,'--student-fit-font',Math.max(8,best.size)+'px');set(pane,'--student-fit-heading',Math.max(12,best.size*.65)+'px');
 }else{const result=pane.querySelector('#student-tools-result');if(result&&!result.classList.contains('is-roulette')){measure.font='700 40px '+getComputedStyle(result.querySelector('.selected-student-name')||result).fontFamily;const size=Math.min(48,(result.clientWidth-60)/Math.max(1,measure.measureText(result.textContent).width)*40,(result.clientHeight-16)/1.15);set(pane,'--student-selector-font',Math.max(12,Math.floor(size))+'px');for(const el of [result,...result.querySelectorAll('.selected-student-name')]){set(el,'font-size',Math.max(12,Math.floor(size))+'px','important');set(el,'white-space','nowrap','important');}}}
 if(lastMode!==pane.dataset.mode||lastHeight!==pane.clientHeight){lastMode=pane.dataset.mode;lastHeight=pane.clientHeight;window.revealNexusLessonPopout?.(pane);}
 }
 function schedule(){if(!queued){queued=true;requestAnimationFrame(fit)}}
 new MutationObserver(records=>{if(records.some(r=>r.type==='childList'&&(r.target.id==='student-tools-pane'||r.target.closest?.('#student-tools-pane')||[...r.addedNodes].some(n=>n.id==='student-tools-pane'))||r.target.id==='student-tools-pane'&&['hidden','data-mode','data-nexus-focus-window'].includes(r.attributeName)))schedule()}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','data-mode','data-nexus-focus-window']});
 addEventListener('resize',schedule);schedule();
})();
