(() => {
  const group=document.getElementById('feature-controls');
  const ink=document.getElementById('graph-ink');
  const icons={
    pen:'<path d="m4 20 2-6L17 3l4 4L10 18l-6 2Zm3-7 4 4M15 5l4 4"/>',
    eraser:'<path d="m4 14 9-11 9 8-9 10H9l-5-4v-3Zm4-5 9 8M12 21h10"/>',
    focus:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><circle cx="12" cy="12" r="2" fill="currentColor"/>'
  };
  let tool;
  let pointer;
  let stroke;
  let erased;
  const buttons=new Map();

  function finish(cancel=false) {
    if(cancel&&stroke)stroke.remove();
    stroke=undefined;
    pointer=undefined;
    erased=undefined;
  }
  function setTool(next) {
    finish();
    tool=next;
    if(tool)ink.dataset.tool=tool;else delete ink.dataset.tool;
    for(const kind of ['pen','eraser'])buttons.get(kind).setAttribute('aria-pressed',String(tool===kind));
  }
  function point(event) {
    const bounds=ink.getBoundingClientRect();
    const view=ink.viewBox.baseVal;
    return [(event.clientX-bounds.left)*view.width/bounds.width,(event.clientY-bounds.top)*view.height/bounds.height];
  }
  function erase(event) {
    const bounds=ink.getBoundingClientRect(),view=ink.viewBox.baseVal;
    const x=event.clientX-bounds.left,y=event.clientY-bounds.top;
    for(const path of ink.querySelectorAll('polyline')) {
      const points=Array.from(path.points,p=>[p.x*bounds.width/view.width,p.y*bounds.height/view.height]);
      for(let i=1;i<points.length;i++){
        const [ax,ay]=points[i-1],[bx,by]=points[i];
        const dx=bx-ax,dy=by-ay;
        const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
        if(Math.hypot(x-ax-t*dx,y-ay-t*dy)<=14){path.remove();break;}
      }
    }
  }

  // Mount after the feature controls finish loading.
  function mount() {
    if(!group.querySelector('button'))return;
    ready.disconnect();
    for(const [kind,label] of [['pen','Write on graph'],['eraser','Erase graph writing'],['focus','Focus graph']]){
      const button=document.createElement('button');
      button.type='button';button.title=label;
      button.setAttribute('aria-label',label);button.setAttribute('aria-pressed','false');
      button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[kind]+'</svg>';
      button.onclick=()=>{
        if(kind==='focus'){
          if(window.parent!==window)window.parent.postMessage({type:'nexus-equation-graph-focus'},location.origin);
          else if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.();
          return;
        }
        if(!ink.hasAttribute('viewBox'))ink.setAttribute('viewBox','0 0 '+Math.max(1,ink.clientWidth)+' '+Math.max(1,ink.clientHeight));
        setTool(tool===kind?undefined:kind);
      };
      buttons.set(kind,button);group.append(button);
    }
  }

  ink.addEventListener('pointerdown',event=>{
    if(event.button!==0||pointer!==undefined)return;
    pointer=event.pointerId;ink.setPointerCapture(pointer);
    erased=tool==='eraser'||event.pointerType==='pen'&&(event.buttons&32)!==0;
    if(erased){erase(event);return;}
    stroke=document.createElementNS('http://www.w3.org/2000/svg','polyline');
    const [x,y]=point(event);
    stroke.setAttribute('points',x+','+y+' '+(x+.01)+','+y);
    ink.append(stroke);
  });
  ink.addEventListener('pointermove',event=>{
    if(event.pointerId!==pointer)return;
    if(erased){erase(event);return;}
    const samples=event.getCoalescedEvents?.();
    for(const sample of samples?.length?samples:[event]){
      const [x,y]=point(sample);
      stroke.setAttribute('points',stroke.getAttribute('points')+' '+x+','+y);
    }
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])ink.addEventListener(type,event=>{
    if(pointer===event.pointerId)finish(type==='pointercancel');
  });
  window.addEventListener('blur',()=>finish());
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&tool){event.preventDefault();setTool(undefined);}
  });
  window.addEventListener('message',event=>{
    if(event.origin===location.origin&&event.source===parent&&event.data?.type==='nexus-equation-graph-focus-state'){
      buttons.get('focus')?.setAttribute('aria-pressed',String(event.data.focused===true));
    }
  });
  const ready=new MutationObserver(mount);
  ready.observe(group,{childList:true});
  mount();
})();
