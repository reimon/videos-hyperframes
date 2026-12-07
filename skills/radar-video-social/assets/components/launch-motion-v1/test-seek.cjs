const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {gsap}=require(require('node:path').resolve(__dirname,'../../../../../node_modules/gsap/dist/gsap.js'));
const ctx={module:{exports:{}}};vm.runInNewContext(fs.readFileSync(__dirname+'/motion.js','utf8'),ctx);
const items=[{opacity:1,y:0},{opacity:1,y:0}];const tl=gsap.timeline({paused:true});
ctx.module.exports.reveal(tl,items,{start:.3,end:2});
function state(t){tl.seek(t);return items.map(x=>({opacity:x.opacity,y:x.y}));}
const first=state(.5);state(1.5);state(0);assert.deepEqual(state(.5),first);
console.log('Seek 0.5 -> 1.5 -> 0 -> 0.5: identical animation values (GSAP object targets; not pixel/media equality)');
gsap.ticker.sleep();
