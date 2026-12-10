import test from 'node:test';import assert from 'node:assert/strict';import {orderQuad,rectifyIfVerified} from '../scanner/document.mjs';
test('order shuffled corners',()=>assert.deepEqual(orderQuad([[90,90],[10,90],[90,10],[10,10]]),[[10,10],[90,10],[90,90],[10,90]]));
test('preserve source on absent or unverified candidate',()=>{const src={};for(const c of [null,{p:[]}])assert.equal(rectifyIfVerified(null,src,c,()=>false).image,src);});
