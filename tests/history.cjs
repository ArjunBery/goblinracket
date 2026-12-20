const assert=require('node:assert/strict')
const src=require('node:fs').readFileSync(__dirname+'/../alchemy/history.js','utf8').split('function activity')[0]
const hour=3600000, end=720
const histories=new Map()
const sample=new Function('histories','hour','state','catalog','$',src+';return (period,e)=>{range=period;return samples(e)}')(histories,hour,{time:end*hour},{vendor:{}},()=>({value:5}))
const r={item:1,qty:1,r:[[2,2]]}
const t=h=>h*hour+1234
const prices=new Map(),mats=new Map()
histories.set(1,prices)
histories.set(2,mats)
for(let h=709;h<=720;h++){
 prices.set(h,{t:t(h),ask:h,sold:1})
 mats.set(h,{t:t(h),ask:h-700})
}
const last=period=>sample(period,{r}).at(-1)
assert.equal(last('7D').t,t(720))
prices.delete(720)
assert.deepEqual(last('7D'),{t:t(719),ask:719,cost:38,profit:646,sold:null})
assert.equal(last('1D').ask,null)
prices.get(719).ask=null
assert.equal(last('3D').ask,718)
mats.delete(718)
assert.equal(last('3D').profit,null)
prices.delete(718)
assert.equal(last('7D').ask,null)
assert.equal(last('1M').ask,717)
console.log('Passed snapshot selection, window boundaries, matching costs and incomplete sales')
