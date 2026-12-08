import test from 'node:test';
import assert from 'node:assert/strict';
import {elearningDatabaseSchema} from './project-binding';

test('shared Elearning can only address the Thay Vinh schema',()=>{
  assert.equal(elearningDatabaseSchema('https://osqfydttjcjdjiwiqzjl.supabase.co'),'crm_thay_vinh');
  assert.equal(elearningDatabaseSchema('https://yohoomcfkapthyztcyne.supabase.co'),'public');
  assert.throws(()=>elearningDatabaseSchema('https://gkuezzibxhngggtgamcb.supabase.co'));
  assert.throws(()=>elearningDatabaseSchema('https://osqfydttjcjdjiwiqzjl.supabase.co.evil.example'));
});

test('extra Supabase projects can be allowed via SUPABASE_ALLOWED_PROJECT_REFS without changing defaults',()=>{
  const extra='abcdefghijklmnopqrst,zyxwvutsrqponmlkjihg:crm_thay_vinh';
  assert.equal(elearningDatabaseSchema('https://abcdefghijklmnopqrst.supabase.co',extra),'public');
  assert.equal(elearningDatabaseSchema('https://zyxwvutsrqponmlkjihg.supabase.co',extra),'crm_thay_vinh');
  assert.equal(elearningDatabaseSchema('https://osqfydttjcjdjiwiqzjl.supabase.co',extra),'crm_thay_vinh');
  assert.equal(elearningDatabaseSchema('https://osqfydttjcjdjiwiqzjl.supabase.co','osqfydttjcjdjiwiqzjl:public'),'crm_thay_vinh');
  assert.throws(()=>elearningDatabaseSchema('https://abcdefghijklmnopqrst.supabase.co',''));
  assert.throws(()=>elearningDatabaseSchema('https://abcdefghijklmnopqrst.supabase.co','abcdefghijklmnopqrst:secret_schema'));
  assert.throws(()=>elearningDatabaseSchema('https://abcdefghijklmnopqrst.supabase.co.evil.example',extra));
});
