(() => {
  const frames=()=>document.querySelectorAll('.equation-inline-graph > iframe');
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin||event.data?.type!=='nexus-equation-graph-focus')return;
    const frame=Array.from(frames()).find(frame=>frame.contentWindow===event.source);
    const preview=frame?.closest('.lesson-graph-review');
    if(!preview)return;
    const alreadyFocused=preview.hasAttribute('data-nexus-focus-window');
    const graphFocused=preview.hasAttribute('data-graph-only-focus');
    if(!graphFocused)preview.setAttribute('data-graph-only-focus','');
    if(!alreadyFocused||graphFocused)preview.querySelector('button.nexus-focus-toggle')?.click();
  });
  new MutationObserver(records=>{
    for(const {target} of records){
      if(!target.matches?.('.lesson-graph-review'))continue;
      if(!target.hasAttribute('data-nexus-focus-window'))target.removeAttribute('data-graph-only-focus');
      const frame=target.querySelector('.equation-inline-graph > iframe');
      frame?.contentWindow?.postMessage({type:'nexus-equation-graph-focus-state',focused:target.hasAttribute('data-nexus-focus-window')},location.origin);
    }
  }).observe(document.body,{subtree:true,attributes:true,attributeFilter:['data-nexus-focus-window']});
})();
