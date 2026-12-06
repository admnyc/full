(() => {
  const trim = p => {
    p = p.slice();
    while (p.length > 1 && p.at(-1) === 0) p.pop();
    return p;
  };
  const evaluate = (p, x) => p.reduceRight((v, c) => v * x + c, 0);
  const derivative = p => p.slice(1).map((c, i) => c * (i + 1));
  const tolerance = (p, x) => 1e-9 * Math.max(1, p.reduce((v, c, i) => v + Math.abs(c) * Math.abs(x) ** i, 0));
  const zero = (p, x) => Math.abs(evaluate(p, x)) <= tolerance(p, x);
  const distinct = values => values.sort((a, b) => a - b).filter((x, i, a) => !i || Math.abs(x-a[i-1]) > 1e-6 * Math.max(1, Math.abs(x)));

  function roots(input) {
    const p = trim(input);
    if (p.length < 2 || p.length > 13) return [];
    if (p.length === 2) return [-p[0] / p[1]];
    const limit = 1 + Math.max(...p.slice(0,-1).map(c => Math.abs(c / p.at(-1))));
    if (!Number.isFinite(limit) || limit > 1e8) return [];
    const stops = [-limit, ...roots(derivative(p)).filter(x => x > -limit && x < limit), limit];
    const found = stops.filter(x => zero(p, x));
    for (let i = 1; i < stops.length; i++) {
      let low = stops[i-1], high = stops[i];
      if (zero(p, low) || zero(p, high) || Math.sign(evaluate(p, low)) === Math.sign(evaluate(p, high))) continue;
      for (let j = 0; j < 100; j++) {
        const mid = (low + high) / 2;
        if (Math.sign(evaluate(p, low)) === Math.sign(evaluate(p, mid))) low = mid;
        else high = mid;
      }
      found.push((low + high) / 2);
    }
    return distinct(found).filter(Number.isFinite);
  }

  function multiply(a,b) {
    const p = Array(a.length+b.length-1).fill(0);
    a.forEach((x,i) => b.forEach((y,j) => { p[i+j] += x*y; }));
    return trim(p);
  }
  function subtract(a,b) {
    return trim(Array.from({length:Math.max(a.length,b.length)}, (_,i) => (a[i]||0)-(b[i]||0)));
  }
  function multiplicity(p,x) {
    let count = 0;
    while (p.length && zero(p,x)) { count++; p = derivative(p); }
    return count;
  }
  function quotient(n,d) {
    let remaining = n.slice();
    const q = Array(Math.max(1,n.length-d.length+1)).fill(0);
    for (let power=n.length-d.length; power>=0; power--) {
      const c = remaining[power+d.length-1] / d.at(-1);
      q[power] = c;
      for (let j=0;j<d.length;j++) remaining[power+j] -= c*d[j];
    }
    return trim(q);
  }

  function exponential(latex) {
    // Recognize an explicit positive-base exponential without evaluating user code.
    const text=String(latex||'').replace(/\\left|\\right|\s/g,'');
    const match=text.match(/^y=([0-9]+(?:\.[0-9]+)?)\^(?:x|\{x\})$/);
    if(!match)return null;
    const base=Number(match[1]);
    if(!(base>0)||!Number.isFinite(base))return null;
    return base===1?{n:[1],d:[1]}:{type:'exponential',base};
  }

  function analyze(models, knownPoint, expressions=[]) {
    models=models.map((model,i)=>model||exponential(expressions[i]));
    const result = {intersections:[], intercepts:[], asymptotes:[], partial:models.some(m=>!m)};
    const usable = models.filter(Boolean);
    const value = (m,x) => m.type==='exponential'?m.base**x:evaluate(m.n,x) / evaluate(m.d,x);
    const defined = (m,x) => m.type==='exponential'||!zero(m.d,x);
    const addPoint = (type,x,y) => {
      if (!Number.isFinite(x)||!Number.isFinite(y)) return;
      if (!result[type].some(p => Math.hypot(p.x-x,p.y-y)<1e-6*Math.max(1,Math.abs(x),Math.abs(y)))) result[type].push({x,y});
    };
    for (const m of usable) {
      if(m.type==='exponential'){
        addPoint('intercepts',0,1);
        if(!result.asymptotes.some(line=>line.axis==='y'&&line.value===0))result.asymptotes.push({axis:'y',value:0});
        continue;
      }
      if (m.n.length > 13 || m.d.length > 13) { result.partial=true; continue; }
      for (const x of roots(m.n)) if (defined(m,x)) addPoint('intercepts',x,0);
      if (defined(m,0)) addPoint('intercepts',0,value(m,0));
      for (const x of roots(m.d)) {
        if (m.n.some(c=>c!==0) && multiplicity(m.d,x) > multiplicity(m.n,x)) result.asymptotes.push({axis:'x',value:x});
      }
      if (m.d.length > 1 && m.n.length <= m.d.length+1) {
        const q = quotient(m.n,m.d);
        result.asymptotes.push(q.length===1?{axis:'y',value:q[0]}:{axis:'slant',slope:q[1],value:q[0]});
      }
    }
    for (let i=0;i<usable.length;i++) for (let j=i+1;j<usable.length;j++) {
      const a=usable[i],b=usable[j];
      if(a.type==='exponential'||b.type==='exponential'){
        if(a.type==='exponential'&&b.type==='exponential'){
          if(a.base!==b.base)addPoint('intersections',0,1);
          else result.partial=true; // Coincident curves have infinitely many shared points.
        }else{
          const exp=a.type==='exponential'?a:b,other=exp===a?b:a;
          if(other.n.length===1&&other.d.length===1&&other.d[0]!==0){
            const y=value(other,0);
            if(y>0)addPoint('intersections',Math.log(y)/Math.log(exp.base),y);
          }else result.partial=true;
        }
        continue;
      }
      const difference=subtract(multiply(a.n,b.d),multiply(b.n,a.d));
      if (difference.length>13) {result.partial=true;continue;}
      for (const x of roots(difference)) if (defined(a,x)&&defined(b,x)) addPoint('intersections',x,value(a,x));
    }
    if (knownPoint) addPoint('intersections',...knownPoint);
    return result;
  }
  window.EquationGraphFeatures = {analyze, roots};
})();
