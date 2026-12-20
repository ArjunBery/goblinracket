// Prices in copper. Compare complete, order-independent material lists and output.
const signature=r=>JSON.stringify([r.item,r.qty,r.r.map(x=>x.slice()).sort((a,b)=>a[0]-b[0])])
function audit(data){
 const feed=data.recipes.filter(r=>r.prof==='Alchemy'&&!r.cat.toUpperCase().includes('SEASON OF DISCOVERY'))
 if(!feed.length)throw Error('Empty catalog')
 const map=new Map(feed.map(r=>[r.id,signature(r)]))
 const pending=new Set()
 for(const r of catalog.recipes){
  if(map.get(r.id)!==signature(r))pending.add(r.id)
  map.delete(r.id)
 }
 return {pending,added:map.size}
}
function parseMarket(data){
 if(!data.t||!data.items.length||!data.f.includes('ask'))throw Error('No snapshot')
 const prices=new Map()
 for(const i of data.items)if(catalog.names[i.id]){
  const o=Object.fromEntries(data.f.map((key,k)=>[key,i.o[k]]))
  const last=i.v?.slice(-3)||[],old=i.s?.at(-4)
  o.trend=old>0&&o.ask>0?(o.ask/old-1)*100:null
  o.recent=last.length===3&&last.every(Number.isFinite)?last.reduce((s,v)=>s+v,0):null
  o.sold=o.flowHours===24?o.vol24:null
  prices.set(i.id,o)
 }
 return prices
}
function quote(id,n,market,books){
 const vendor=catalog.vendor[id],p=market.get(id),book=books.get(id)
 const result={id,n,total:null,method:'No price'}
 if(book){
  let left=n,sum=0
  for(const [price,q] of book){
   if(vendor&&price>=vendor)break
   const take=Math.min(left,q);left-=take;sum+=price*take
   if(!left)break
  }
  if(!left||vendor)return {...result,total:sum+left*(vendor||0),method:left===n?'Vendor':left?'AH + vendor':'AH depth'}
  return {...result,method:'Insufficient depth'}
 }
 if(vendor&&(!p?.ask||vendor<=p.ask))return {...result,total:n*vendor,method:'Vendor'}
 if(!p?.ask)return result
 if(p.listed<n&&!vendor)return {...result,method:'Low supply'}
 return {...result,total:p.ask*n,method:n===1?'AH':'Lowest ask',estimate:n>1}
}
function scoreFor(profit,roi,p){
 if(profit==null)return {value:null}
 if(profit<=0)return {value:0,reason:'No net profit'}
 if(p.sold==null||p.listed==null||p.recent==null||p.trend==null)return {value:null}
 const cap=x=>Math.min(1,Math.max(0,x))
 const demand=.65*p.sold+.35*p.recent*8
 const parts=[30*cap(Math.log1p(profit/1000)/Math.log(201)),30*cap(Math.log1p(demand)/Math.log(1001)),20*cap(roi/100),15*cap(demand/(p.listed+demand||1)),5*cap(1-Math.abs(p.trend)/50)]
 const risks=[]
 if(p.trend< -12)risks.push('price falling')
 if(p.trend>50)risks.push('price spike')
 if(p.listings===1)risks.push('single listing')
 if(p.ask2>1.5*p.ask)risks.push('large price gap')
 if(!p.recent)risks.push('no recent sales')
 let value=Math.round(parts.reduce((a,b)=>a+b,0)*Math.pow(.8,risks.length))
 if(!p.sold)value=Math.min(value,20)
 return {value:Math.max(1,value),parts,risks}
}
function compute(r,market,books,cut,blocked=false,batch=1){
 const p=market.get(r.item)||{},parts=r.r.map(([id,n])=>quote(id,n*batch,market,books))
 const cost=!blocked&&parts.every(a=>a.total!=null)?parts.reduce((s,a)=>s+a.total,0):null
 const sale=p.ask>0?p.ask:null,gross=sale==null?null:sale*r.qty*batch
 const fee=gross==null?null:Math.floor(gross*cut/100)
 const profit=cost==null||gross==null?null:gross-fee-cost
 const roi=cost>0&&profit!=null?profit*100/cost:null
 const score=scoreFor(profit,roi,p)
 return {r,id:r.id,name:r.name,p,parts,cost,sale,gross,fee,profit,roi,score:score.value,why:score,sold:p.sold??null,estimate:parts.some(a=>a.estimate),blocked}
}
