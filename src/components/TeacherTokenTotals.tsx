"use client";
import {useEffect,useState} from 'react';
import {loadTeacherTokenTotals} from '@/app/admin/ai/actions';
type Totals=Awaited<ReturnType<typeof loadTeacherTokenTotals>>;
export default function TeacherTokenTotals(){
 const [period,setPeriod]=useState<'all'|'30d'>('all');
 const [revision,setRevision]=useState(0);
 const [state,setState]=useState<{key:string;rows:Totals}|null>(null);
 const [error,setError]=useState('');
 const key=`${period}:${revision}`;
 useEffect(()=>{let active=true;loadTeacherTokenTotals(period).then(rows=>{if(active){setState({key,rows});setError('');}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[period,key]);
 const rows=state?.key===key?state.rows:null;
 const format=(n:number)=>n.toLocaleString('vi-VN');
 return <section className="ta-token-summary" aria-label="Token theo giáo viên"><div className="ta-token-toolbar"><h2>Token theo giáo viên</h2><label>Thời gian <select value={period} onChange={e=>setPeriod(e.target.value as 'all'|'30d')}><option value="all">Toàn bộ thời gian</option><option value="30d">30 ngày gần nhất</option></select></label><button type="button" onClick={()=>{setError('');setRevision(v=>v+1);}}>Làm mới</button></div><p>Token thực tế từ các lượt AI đã hoàn tất và lưu vào hệ thống. Tổng = đầu vào + đầu ra.</p>{error?<p role="alert">{error}</p>:!rows?<p role="status">Đang tính token…</p>:<div className="ta-token-scroll"><table><thead><tr><th>Giáo viên AI</th><th>Lượt hoàn tất</th><th>Token vào</th><th>Token ra</th><th>Tổng token</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><th scope="row">{r.name}</th><td>{format(r.requests)}</td><td>{format(r.inputTokens)}</td><td>{format(r.outputTokens)}</td><td><strong>{format(r.totalTokens)}</strong></td></tr>)}</tbody><tfoot><tr><th scope="row">Tổng cộng</th><td>{format(rows.reduce((n,r)=>n+r.requests,0))}</td><td>{format(rows.reduce((n,r)=>n+r.inputTokens,0))}</td><td>{format(rows.reduce((n,r)=>n+r.outputTokens,0))}</td><td><strong>{format(rows.reduce((n,r)=>n+r.totalTokens,0))}</strong></td></tr></tfoot></table></div>}</section>;
}
