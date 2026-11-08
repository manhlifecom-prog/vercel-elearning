import test from 'node:test';
import assert from 'node:assert/strict';
import {elearningDatabaseSchema} from './project-binding';

test('shared Elearning can only address the Thay Vinh schema',()=>{
  assert.equal(elearningDatabaseSchema('https://osqfydttjcjdjiwiqzjl.supabase.co'),'crm_thay_vinh');
  assert.equal(elearningDatabaseSchema('https://yohoomcfkapthyztcyne.supabase.co'),'public');
  assert.throws(()=>elearningDatabaseSchema('https://gkuezzibxhngggtgamcb.supabase.co'));
  assert.throws(()=>elearningDatabaseSchema('https://osqfydttjcjdjiwiqzjl.supabase.co.evil.example'));
});
