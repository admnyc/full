(() => {
  window.installEquationFeatureControls = (calculator, graph) => {
    const group = document.getElementById('feature-controls');
    const message = document.getElementById('feature-status');
    const data = EquationGraphFeatures.analyze(graph.featureModels || graph.expressions.map(()=>null), graph.point, graph.expressions);
    let saved;
    try { saved=JSON.parse(localStorage.getItem('nexus-graph-feature-options-v1')); } catch {}
    const active = new Set(Array.isArray(saved)?saved.filter(kind=>['intersections','intercepts','asymptotes'].includes(kind)):(graph.point?['intersections']:[]));
    const ids = [];
    const kinds = ['intersections','intercepts','asymptotes'];
    const symbols = ['⋂','⊕','┆'];
    const buttons = new Map();
    const number = x => String(Number(x.toPrecision(7)));
    const latexNumber = x => String(x).replace(/e([+-]?\d+)$/,'\\cdot 10^{$1}');
    let rendering = false;
    let stale = false;

    function add(expression) {
      expression.id = 'feature-' + ids.length;
      ids.push(expression.id);
      calculator.setExpression(expression);
    }
    function fit() {
      const points = [...active].flatMap(kind=>kind==='asymptotes'?[]:data[kind]);
      const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
      if(active.has('asymptotes')) for(const line of data.asymptotes) {
        if(line.axis==='x')xs.push(line.value);
        else ys.push(line.value);
      }
      if(!xs.length&&!ys.length)return;
      const left=Math.min(0,...xs),right=Math.max(0,...xs);
      const bottom=Math.min(0,...ys),top=Math.max(0,...ys);
      const xp=Math.max(3,(right-left)*.2),yp=Math.max(3,(top-bottom)*.2);
      calculator.setMathBounds({left:left-xp,right:right+xp,bottom:bottom-yp,top:top+yp});
    }
    function render(zoom=true) {
      rendering=true;
      for(const id of ids.splice(0))calculator.removeExpression({id});
      for(const kind of active) {
        const color=kind==='intersections'?'#b51630':kind==='intercepts'?'#1468b3':'#7a3e9d';
        for(const feature of data[kind]) {
          if(kind==='asymptotes') {
            const line=feature.axis==='slant'?'y='+latexNumber(feature.slope)+'x+'+latexNumber(feature.value):
              feature.axis+'='+latexNumber(feature.value);
            add({latex:line,lineStyle:Desmos.Styles.DASHED,color});
            const x=feature.axis==='x'?feature.value:0;
            const y=feature.axis==='x'?0:feature.value;
            const label=feature.axis==='slant'?'y = '+number(feature.slope)+'x + '+number(feature.value):feature.axis+' = '+number(feature.value);
            add({latex:'('+latexNumber(x)+','+latexNumber(y)+')',pointSize:'1',color,showLabel:true,label});
          } else {
            const label='('+number(feature.x)+', '+number(feature.y)+')';
            add({latex:'('+latexNumber(feature.x)+','+latexNumber(feature.y)+')',color,pointSize:'10',showLabel:true,label});
          }
        }
      }
      for(const [kind,button] of buttons) button.setAttribute('aria-pressed',String(kind==='all'?kinds.every(k=>active.has(k)):active.has(kind)));
      const counts=[...active].map(k=>(data.partial?(data[k].length?data[k].length+' known':'Unavailable'):data[k].length)+' '+k).join(' · ');
      message.textContent=stale?'Equations edited. Reopen the lesson graph to recalculate features.':
        (counts||'Choose graph features.')+(data.partial?' Some features are unavailable for these equations.':'');
      if(zoom&&!stale)fit();
      rendering=false;
    }
    for(const [index,kind] of [...kinds,'all'].entries()){
      const button=document.createElement('button');
      button.type='button';
      button.title=kind==='all'?'Show all graph features':'Show '+kind;
      button.setAttribute('aria-label',button.title);
      button.textContent=kind==='all'?'✳':symbols[index];
      button.onclick=()=>{
        if(stale)return;
        if(kind==='all'){
          const all=kinds.every(k=>active.has(k));
          active.clear();
          if(!all)kinds.forEach(k=>active.add(k));
        }else if(active.has(kind))active.delete(kind);else active.add(kind);
        try { localStorage.setItem('nexus-graph-feature-options-v1',JSON.stringify([...active])); } catch {}
        render();
      };
      buttons.set(kind,button);
      group.append(button);
    }
    const initial=graph.expressions.slice();
    calculator.observeEvent('change',()=>{
      if(rendering||stale)return;
      const expressions=calculator.getExpressions();
      if(initial.every((latex,i)=>expressions.some(e=>e.id==='equation-'+(i+1)&&e.latex===latex))&&
        !expressions.some(e=>e.latex&&!/^equation-\d+$|^feature-\d+$/.test(e.id)))return;
      stale=true;
      active.clear();
      render(false);
      buttons.forEach(button=>{button.disabled=true;});
    });
    render(false);
  };
})();
