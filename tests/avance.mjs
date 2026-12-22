import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {seguimiento} from '../aula/avance.mjs';
const d=JSON.parse(readFileSync('site/aula/data.js','utf8').slice('window.CURSO='.length,-1));
const c=seguimiento(d);
assert.deepEqual(c.ids,['e1','e2','e3']);
assert.equal(d.quizzes['11'].preguntas.length,10);
assert.equal(d.final.n,20);
assert.equal(Object.keys(d.quizzes).length,17);
const st={done:{m11_sim:true},quiz:{final:{mejor:80}},sim:{}};
for(const m of d.modulos) {
 st.done['lec_'+m.n]=true;
 for(const id of m.quizIds) st.quiz[id]={mejor:80};
}
for(const id of c.ids) st.done['sim_'+id]=true;
assert.equal(c.pendientes(st).length,3);
const local=Object.fromEntries(c.ids.map(id=>[id,{mejor:80,ultimo:80,intentos:1,fecha:'2026-12-22T10:00:00Z'}]));
local.e2.mejor=79;
c.fusionar(st,local);
assert.equal(c.pendientes(st).length,1);
local.e2.mejor=80;
assert.ok(c.fusionar(st,local));
assert.ok(!c.fusionar(st,local));
assert.deepEqual(c.pendientes(st),[]);
for(const id of Object.keys(st.quiz)) {
 st.quiz[id].mejor=79;
 assert.equal(c.pendientes(st).length,1);
 st.quiz[id].mejor=80;
}
st.done.m11_sim=false;
assert.equal(c.pendientes(st).length,1);
for(const q of Object.values(d.quizzes)) for(const p of q.preguntas) assert.ok(p.o[p.c]);
