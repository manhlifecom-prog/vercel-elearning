export function choosePracticeDocument<T extends {id:string;grade:number|null}>(documents:T[],grade:number|null,currentId:string,random= Math.random):T|null {
  const eligible=documents.filter(d=>!grade || d.grade==null || d.grade===grade);
  const fresh=eligible.filter(d=>d.id!==currentId);
  const pool=fresh.length?fresh:eligible;
  return pool.length?pool[Math.min(pool.length-1,Math.max(0,Math.floor(random()*pool.length)))]:null;
}
