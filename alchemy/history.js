const windows={'1D':[24,1],'3D':[72,3],'7D':[168,3],'1M':[720,12]}
let range='7D'
function indexHours(series){
 const m=new Map()
 series.t.forEach((t,i)=>m.set(Math.floor(t/hour),{t,ask:series.ask[i]>0?series.ask[i]:null,sold:series.sold?.[i]??null}))
 return m
}
// Intervals end at h. Use the closest valid ask inside that interval only.
// Material prices follow the selected snapshot. Sales keep the original bounds.
function samples(e){
 const [hours,step]=windows[range],end=Math.floor(state.time/hour)
 const out=histories.get(e.r.item)
 return Array.from({length:hours/step},(_,i)=>{
  const h=end-hours+(i+1)*step
  let selected=h
  while(selected>h-step+1 && !out?.get(selected)?.ask)selected--
  const p=out?.get(selected)?.ask?out.get(selected):null
  let cost=e.blocked||!p?null:0
  for(const [id,n] of e.r.r){
   const q=histories.get(id)?.get(selected)
   if(!q||q.t!==p?.t){cost=null;break}
   const price=Math.min(q.ask??Infinity,catalog.vendor[id]??Infinity)
   if(!Number.isFinite(price)){cost=null;break}
   cost+=price*n
  }
  let sold=0
  for(let j=0;j<step;j++){
   const v=out?.get(h-j)?.sold
   if(!Number.isFinite(v)){sold=null;break}
   sold+=v
  }
  const ask=p?.ask??null,gross=ask*e.r.qty
  const profit=cost==null||ask==null?null:gross-Math.floor(gross*+$('fee').value/100)-cost
  return {t:p?.t??h*hour,ask,cost:cost==null?null:cost/e.r.qty,profit,sold}
 })
}
function activity(e,wide){
 return `<div class="chartHead"><h3>${wide?e.name:'Market Activity'}</h3><div class="periods">${Object.keys(windows).map(k=>`<button data-range="${k}" aria-pressed="${k===range}">${k}</button>`).join('')}</div>${wide?'':'<button id="expand" aria-label="Expand chart" title="Expand chart"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8V3H8 M12 3H17V8 M17 12V17H12 M8 17H3V12"/></svg></button>'}</div>
 <div class="metrics"><span>Listed <b>${num(e.p.listed)}</b></span><span>Est. sold 3h <b>${num(e.p.recent)}</b></span><span>Est. sold 24h <b>${num(e.sold)}</b></span><button data-info title="Profit 30 · Sales 30 · ROI 20 · Supply 15 · Stability 5">Racket Score <b>${num(e.score)}</b> ⓘ</button></div>
 <div class="plot" tabindex="0" aria-label="Price history. Use arrow keys to inspect snapshots."></div>
 <div class="legend"><span>● Lowest buyout</span><span title="Estimated per unit from historical lowest asks and vendor prices">◆ Est. craft cost</span><span>▥ Est. sales</span><small>UTC · ${windows[range][1]}h</small></div><div class="extremes"></div>`
}
const gold='#ffce58',mint='#68e5b0'
const dateLabel=(t,opts)=>new Date(t).toLocaleString('en-US',{timeZone:'UTC',...opts})
const shortPrice=v=>v>=10000?+(v/10000).toFixed(2)+'g':v>=100?+(v/100).toFixed(2)+'s':v+'c'
function draw(el){
 const r=catalog.recipes.find(r=>r.id===expanded)
 if(!r||!el.clientWidth)return
 const e=computeRow(r),data=samples(e),asks=data.map(d=>d.ask).filter(Number.isFinite)
 const stats=el.parentNode.querySelector('.extremes')
 if(!asks.length){
  el.textContent=histories.has(r.item)||!state.time?'No price history for this period':'Loading price history…'
  stats.textContent='';return
 }
 const diff=(asks.at(-1)/asks[0]-1)*100
 const waiting=!e.blocked&&r.r.some(([id])=>!histories.has(id))
 const costs=data.map(d=>d.cost).filter(Number.isFinite)
 stats.innerHTML=`<span>Low ${money(Math.min(...asks))}</span><span>High ${money(Math.max(...asks))}</span><span>Change <b class="${tint(diff)}">${asks.length<2?'—':(diff>0?'+':'')+diff.toFixed(1)+'%'}</b></span>`+(waiting?'<small>Loading costs…</small>':!costs.length?'<small>Cost unavailable</small>':'')
 const W=el.clientWidth,H=el.clientHeight,L=W<420?48:65,R=W-9,T=12,B=H-79,V=H-28
 const top=Math.max(...asks,...costs),bottom=Math.min(...asks,...costs)
 const raw=Math.max((top-bottom)/4,top*.01,1),unit=10**Math.floor(Math.log10(raw))
 const step=Math.ceil(raw/unit)*unit,lo=Math.floor(bottom/step)*step,hi=Math.max(lo+step*2,Math.ceil(top/step)*step)
 const dx=(R-L)/(data.length-1),x=i=>L+i*dx,y=v=>B-(v-lo)/(hi-lo)*(B-T)
 const max=Math.max(1,...data.map(d=>d.sold||0)),size=Math.min(3,dx*.29)
 const g=el.firstElementChild?.dataset.index
 let svg=''
 for(let v=lo;v<=hi;v+=step){
  svg+=`<path stroke="#293b34" d="M${L} ${y(v)}H${R}"/><text x="${L-7}" y="${y(v)+4}" text-anchor="end">${shortPrice(v)}</text>`
 }
 const ticks=W<460?3:5
 for(let j=0;j<ticks;j++){
  const i=Math.round(j*(data.length-1)/(ticks-1))
  const label=dateLabel(data[i].t,range==='1D'?{hour:'numeric'}:{month:'short',day:'numeric',...(range==='3D'?{hour:'numeric'}:{})})
  svg+=`<path stroke="#22352e" d="M${x(i)} ${T}V${V}"/><text text-anchor="${j===0?'start':j===ticks-1?'end':'middle'}" x="${x(i)}" y="${H-7}">${label}</text>`
 }
 svg+=`<text x="${L-7}" y="${V-29}" text-anchor="end">${fmt(max)}</text><text x="${L-7}" y="${V}" text-anchor="end">0</text>`
 data.forEach((d,i)=>{
  const h=(d.sold||0)*35/max,w=Math.min(dx*.58,10)
  if(h)svg+=`<rect fill="#84948c" x="${x(i)-w/2}" width="${w}" height="${h}" y="${V-h}"/>`
 })
 if(data.at(-1).ask)svg+=`<path stroke="${gold}" opacity=".55" stroke-dasharray="4 4" d="M${L} ${y(data.at(-1).ask)}H${R}"/>`
 const dot=(k,i,s)=>k==='cost'?`<path fill="${mint}" d="M${x(i)} ${y(data[i][k])-s}l${s} ${s} -${s} ${s} -${s} -${s}Z"/>`:`<circle cx="${x(i)}" cy="${y(data[i][k])}" r="${s}" fill="${k==='ask'?gold:mint}"/>`
 for(const k of ['ask','cost']){
  let path='',dots=''
  data.forEach((d,i)=>{
   if(d[k]==null)return
   const X=x(i),Y=y(d[k])
   path+=data[i-1]?.[k]!=null?'H'+X+'V'+Y:'M'+X+' '+Y
   dots+=k==='ask'?dot(k,i,size):`<rect fill="${mint}" x="${X-size}" y="${Y-size}" width="${size*2}" height="${size*2}" transform="rotate(45 ${X} ${Y})"/>`
  })
  svg+=`<path fill="none" stroke="${k==='ask'?gold:mint}" stroke-width="1.65" d="${path}"/>`+dots
 }
 el.innerHTML=`<svg width="100%" height="100%">${svg}<g></g></svg><div class="tip" hidden></div>`
 const mark=el.querySelector('g'),tip=el.lastElementChild
 let index=data.length-1
 function show(i){
  index=Math.min(data.length-1,Math.max(0,i))
  el.firstElementChild.dataset.index=index
  const d=data[index],X=x(index)
  mark.innerHTML=`<path stroke="#d9ddcf" stroke-dasharray="3 3" d="M${X} 0V${V}"/>`+['ask','cost'].map(k=>d[k]==null?'':dot(k,index,5)).join('')
  tip.hidden=false
  tip.innerHTML=`<b>${dateLabel(d.t,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})} UTC</b>
   <span>Buyout</span><span>${money(d.ask)}</span>
   <span>Est. cost${r.qty>1?' / unit':''}</span><span>${money(d.cost)}</span>
   <span>Net${r.qty>1?' / craft':' profit'}</span><strong class="${tint(d.profit)}">${money(d.profit,false)}</strong>`
  tip.style.left=Math.max(0,Math.min(W-tip.offsetWidth,X>W/2?X-tip.offsetWidth-10:X+10))+'px'
 }
 el.onpointermove=el.onpointerdown=ev=>show(Math.round((ev.clientX-el.getBoundingClientRect().left-L)/dx))
 el.onblur=el.onpointerleave=()=>{mark.innerHTML='';tip.hidden=true;delete el.firstElementChild.dataset.index}
 el.onkeydown=ev=>{if(ev.key==='ArrowLeft'||ev.key==='ArrowRight'){ev.preventDefault();show(index+(ev.key==='ArrowLeft'?-1:1))}}
 if(g!=null)show(+g)
}
const observer=new ResizeObserver(entries=>entries.forEach(({target})=>draw(target)))
function syncCharts(){
 observer.disconnect()
 const r=catalog.recipes.find(r=>r.id===expanded)
 if(!r)return
 if($('large').open)$('wide').innerHTML=activity(computeRow(r),true)
 document.querySelectorAll('.plot').forEach(el=>observer.observe(el))
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button')
 if(!b)return
 if(b.id==='expand'){$('large').showModal();syncCharts()}
 if(b.id==='shrink')$('large').close()
 if(b.hasAttribute('data-info'))$('explain').click()
 if(b.dataset.range){
  range=b.dataset.range
  document.querySelectorAll('[data-range]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.range===range))
  document.querySelectorAll('.legend small').forEach(s=>s.textContent='UTC · '+windows[range][1]+'h')
  document.querySelectorAll('.plot').forEach(draw)
 }
})
document.getElementById('large').onclose=()=>{$('wide').innerHTML='';syncCharts()}
