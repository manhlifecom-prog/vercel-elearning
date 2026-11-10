import test from 'node:test';
import assert from 'node:assert/strict';
import {answerChoices,remainingPracticeSeconds} from './answer-choices';
test('extracts only complete choice blocks and preserves question and follow-up',()=>{
 const result=answerChoices('Câu 1: 6 × 4 = ?\n**A.** 12\n**B.** 24\n**C.** 20\n**D.** 30\n\nCon chọn gì?');
 assert.deepEqual(result?.choices.map(c=>c.text),['12','24','20','30']);
 assert.match(result!.body,/Câu 1/);assert.match(result!.body,/Con chọn gì/);
 assert.equal(answerChoices('Đáp án B. đúng vì A. sai'),null);
 assert.equal(answerChoices('A. 1 B. 2 C. 3'),null);
 assert.equal(answerChoices('Chọn A. 1 B. 2 C. 3 D. 4')?.choices.length,4);
});
test('deadline is anchored to saved conversation time across reloads',()=>{
 const start='2026-11-11T00:00:00Z';
 assert.equal(remainingPracticeSeconds(start,600,Date.parse(start)+65000),535);
 assert.equal(remainingPracticeSeconds(start,600,Date.parse(start)+610000),0);
});
