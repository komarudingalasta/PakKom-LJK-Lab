import test from 'node:test';import assert from 'node:assert/strict';import {validateQuad} from '../scanner/geometry.mjs';
test('valid convex quad',()=>assert.equal(validateQuad([[10,10],[90,10],[90,90],[10,90]],100,100),true));
test('reject crossed, tiny, outside and reversed quads',()=>{for(const p of [[[10,10],[90,90],[90,10],[10,90]],[[10,10],[20,10],[20,20],[10,20]],[[0,0],[100,0],[90,90],[0,90]],[[10,10],[10,90],[90,90],[90,10]]])assert.equal(validateQuad(p,100,100),false)});
