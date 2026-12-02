import test from 'node:test';import assert from 'node:assert/strict';import {parseVcbUsdQuote} from './ai-billing-quote';
const xml='<ExrateList><DateTime>11/12/2026 6:12:24 PM</DateTime><Exrate CurrencyCode="USD" Sell="25,870.00" /></ExrateList>';
test('bank quote parses sell rate and Vietnam time without guessing',()=>{const quote=parseVcbUsdQuote(xml,Date.parse('2026-11-12T12:00:00Z'));assert.equal(quote.rate,25870);assert.equal(quote.asOf,'2026-11-12T11:12:24.000Z');});
test('stale, future and malformed bank quotes cannot create top-up credit',()=>{assert.throws(()=>parseVcbUsdQuote('bad'));assert.throws(()=>parseVcbUsdQuote(xml,Date.parse('2026-12-01T12:00:00Z')));assert.throws(()=>parseVcbUsdQuote(xml,Date.parse('2026-10-01T12:00:00Z')));});
