const assert=require('node:assert/strict')
const fs=require('node:fs')
const src=['catalog','baseline','model'].map(k=>fs.readFileSync(__dirname+'/../alchemy/'+k+'.js','utf8')).join('\n')
const {catalog,baseline,audit,parseMarket,compute,quote}=new Function(src+'\nreturn {catalog,baseline,audit,parseMarket,compute,quote}')()
const recipes=catalog.recipes
assert.equal(new Set(recipes.map(r=>r.id)).size,181)
const flask=recipes.find(r=>r.item===13512)
assert.deepEqual(flask.r,[[13463,20],[13465,6],[13468,1],[8925,1]])
// Reviewed December 11 changes. Changes here require a new source review.
const changes={"6017":[[8845,2],[8925,1]],"9937":[[8846,2],[8925,1]],"9938":[[8838,1],[8839,1],[8925,1]],"9954":[[13463,2],[13465,1],[8925,1]],"9961":[[13463,2],[13467,1],[8925,1]],"9978":[[8846,20],[13423,6],[13468,1],[8925,1]],"9979":[[13463,20],[13467,6],[13468,1],[8925,1]],"9980":[[13463,20],[13465,6],[13468,1],[8925,1]],"9981":[[13467,20],[13465,6],[13468,1],[8925,1]],"54190":[[3819,4],[8846,1],[3372,1]],"54535":[[13463,3],[8846,1],[8925,1]],"54536":[[13464,2],[8838,2],[8925,1]],"54540":[[8836,2],[8831,1],[8925,1]],"54542":[[8838,3],[8925,1]],"54543":[[13464,3],[13463,1],[8925,1]],"54544":[[13463,3],[13465,2],[8925,1]],"54545":[[13463,3],[13464,2],[8925,1]],"54548":[[8839,2],[8836,1],[8925,1]],"54550":[[13464,3],[8838,1],[8925,1]],"54554":[[8836,2],[8831,2],[8925,1]],"54555":[[13463,2],[8846,1],[8925,1]],"54557":[[8846,2],[8845,1],[8925,1]],"54558":[[8846,2],[8839,1],[8925,1]],"54660":[[13463,2],[13465,1],[8925,1]],"54666":[[13466,2],[8839,2],[8925,1]],"54672":[[13463,2],[8838,1],[8925,1]]}
assert.equal(Object.keys(changes).length,26)
assert.deepEqual(Object.fromEntries(recipes.filter(r=>r.patch).map(r=>[r.id,r.r])),changes)
const feed={recipes:recipes.map(r=>({...r,prof:'Alchemy'}))}
assert.equal(audit(feed).pending.size,0)
const bad=feed.recipes.find(r=>r.id===flask.id)
bad.r=[[13463,30],...bad.r.slice(1)]
assert.deepEqual([...audit(feed).pending],[flask.id])
bad.r=flask.r
bad.qty++
assert(audit(feed).pending.has(flask.id))
const m=parseMarket(baseline),books=new Map()
assert.equal(compute(flask,m,books,5,true).profit,null)
assert.equal(compute(flask,new Map(),books,5).score,null)
books.set(13463,[[4098,13],[4210,87]])
assert.equal(quote(13463,20,m,books).total,13*4098+7*4210)
assert.equal(quote(13463,101,m,books).total,null)
m.set(13512,{ask:10000})
const row=compute(flask,m,books,5)
assert.equal(row.profit,9500-row.cost)
assert.equal(row.score,0)
assert.equal(compute(flask,m,books,15).fee,1500)
console.log('Passed. Priced recipes',recipes.filter(r=>compute(r,parseMarket(baseline),new Map(),5).profit!=null).length)
