import assert from 'node:assert/strict';
import test from 'node:test';
import { consumeAnswerStream } from './consume-answer-stream';
function response(text: string, chunkSize = 1) {
  const bytes = new TextEncoder().encode(text);
  return new Response(new ReadableStream({ start(c) {
    for(let i=0;i<bytes.length;i+=chunkSize)c.enqueue(bytes.slice(i,i+chunkSize));
    c.close();
  }}));
}
test('reads split UTF-8, CRLF and a final done frame without trailing newline', async () => {
  let text=''; let done=0;
  await consumeAnswerStream(response('event: delta\r\ndata: {"delta":"Đúng rồi"}\r\n\r\nevent: done\r\ndata: {"citations":[]}'), d=>{text+=d;}, ()=>{done++;});
  assert.equal(text,'Đúng rồi'); assert.equal(done,1);
});
test('reports interrupted answers instead of leaving the bubble pending', async () => {
  await assert.rejects(consumeAnswerStream(response('event: delta\ndata: {"delta":"abc"}\n\n'), ()=>{}, ()=>{}), /ngắt giữa chừng/);
});
test('surfaces stream errors', async () => {
  await assert.rejects(consumeAnswerStream(response('event: error\ndata: {"error":"Hết lượt"}\n\n'), ()=>{}, ()=>{}), /Hết lượt/);
});
