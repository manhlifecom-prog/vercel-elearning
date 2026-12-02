import test from "node:test";
import assert from "node:assert/strict";
import { createTextReveal } from "./text-reveal";
function harness(animate=true){
 let now=0,id=0;const frames=new Map<number,(time:number)=>void>();const deltas:string[]=[];
 const reveal=createTextReveal(delta=>deltas.push(delta),{requestFrame:fn=>{frames.set(++id,fn);return id;},cancelFrame:id=>{frames.delete(id);},now:()=>now,shouldAnimate:()=>animate});
 return {reveal,deltas,frames,step(){now+=16;const jobs=[...frames.values()];frames.clear();jobs.forEach(fn=>fn(now));},disable(){animate=false;}};
}
test("SSE bursts reveal progressively and finish only after exact text is visible",async()=>{
 const h=harness();const text="Con hãy thử tính $36 + 27$ rồi giải thích từng bước nhé. ".repeat(12);
 h.reveal.append(text);assert.equal(h.deltas.length,0);let finished=false;
 const done=h.reveal.finish().then(()=>{finished=true;});h.step();await Promise.resolve();
 assert.ok(h.deltas.join("").length>0 && h.deltas.join("").length<text.length);assert.equal(finished,false);
 for(let i=0;i<70&&h.frames.size;i++)h.step();await done;
 assert.equal(h.deltas.join(""),text);assert.equal(finished,true);assert.equal(h.frames.size,0);
});
test("Vietnamese combining marks and emoji stay intact",async()=>{
 const h=harness();h.reveal.append("a\u0301👩‍🏫".repeat(20));const done=h.reveal.finish();
 for(let i=0;i<80&&h.frames.size;i++)h.step();await done;
 for(const delta of h.deltas)assert.match(delta,/^(?:a\u0301|👩‍🏫)+$/u);
});
test("cancelling drops queued letters and settles pending completion",async()=>{
 const h=harness();h.reveal.append("hidden text".repeat(20));const done=h.reveal.finish();h.reveal.cancel();h.reveal.append("late");h.step();await done;
 assert.deepEqual(h.deltas,[]);assert.equal(h.frames.size,0);
});
test("reduced motion and background flush immediately without stalling",async()=>{
 const h=harness(false);h.reveal.append("Bài Toán");await h.reveal.finish();assert.deepEqual(h.deltas,["Bài Toán"]);
 const b=harness();b.reveal.append("Câu tiếp theo");const done=b.reveal.finish();b.disable();b.reveal.flush();await done;assert.equal(b.deltas.join(""),"Câu tiếp theo");assert.equal(b.frames.size,0);
});
