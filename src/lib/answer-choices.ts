export type AnswerChoice = {label: string; text: string};
// Accept one complete A–D block, never infer answers from prose or incomplete output.
export function answerChoices(content: string): {body: string; choices: AnswerChoice[]} | null {
  const clean = content.replace(/\*\*/g, '');
  const matches = [...clean.matchAll(/(?:^|\s)([A-D])[.)]\s+/g)];
  for (let i=0;i+3<matches.length;i++) {
    const group=matches.slice(i,i+4);
    if(group.map(m=>m[1]).join('')!=='ABCD') continue;
    const tailStart=group[3].index!+group[3][0].length;
    const tail=clean.slice(tailStart);
    const stop=tail.search(/\n\s*\n|\n(?=(?:Con|Em|Bạn)\s)/);
    const end=stop<0?-1:tailStart+stop;
    const blockEnd=end<0?clean.length:end;
    const choices=group.map((m,j)=>({label:m[1],text:clean.slice(m.index!+m[0].length,j<3?group[j+1].index:blockEnd).trim()}));
    if(choices.some(c=>!c.text||c.text.length>700))return null;
    return {body:clean.slice(0,group[0].index).trim()+'\n\n'+clean.slice(blockEnd).trim(),choices};
  }
  return null;
}
export function remainingPracticeSeconds(startedAt: string, duration: number, now=Date.now()) {
  const start=Date.parse(startedAt);
  return Number.isFinite(start)?Math.max(0,Math.ceil((start+duration*1000-now)/1000)):duration;
}
