import assert from 'node:assert/strict';
import test from 'node:test';
import {choosePracticeDocument} from './practice-selection';
test('random practice stays within selected grade, avoids immediate repeats and handles missing sets',()=>{
 const docs=[{id:'3a',grade:3},{id:'3b',grade:3},{id:'6a',grade:6}];
 assert.equal(choosePracticeDocument(docs,3,'3a',()=>0)?.id,'3b');
 assert.equal(choosePracticeDocument(docs,3,'',()=>0.99)?.id,'3b');
 assert.equal(choosePracticeDocument(docs,6,'6a',()=>0)?.id,'6a');
 assert.equal(choosePracticeDocument(docs,12,'',()=>0),null);
 assert.equal(choosePracticeDocument([],null,'',()=>0),null);
});
