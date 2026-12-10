import test from 'node:test';import assert from 'node:assert/strict';import {TEMPLATE,orientations,selectCandidate,scoreAnswers,quality} from '../scanner/foundation.mjs';
test('physical geometry independent of active count',()=>{assert.equal(TEMPLATE.groups*TEMPLATE.rows*TEMPLATE.choices.length,200);for(const n of [10,20,30,40,50])assert.equal(scoreAnswers(Array(50).fill('A'),Array(50).fill('A'),n),n)});
test('all rotations',()=>assert.deepEqual(orientations(),[0,90,180,270]));
test('reject ambiguous and invalid geometry',()=>{assert.equal(selectCandidate([{valid:true,confidence:.92},{valid:true,confidence:.90}]),null);assert.equal(selectCandidate([{valid:false,confidence:1}]),null);assert.equal(selectCandidate([{valid:true,confidence:.95}]).confidence,.95)});
test('flat image quality',()=>assert.deepEqual(quality(new Uint8Array(25).fill(80),5,5),{brightness:80,sharpness:0}));
