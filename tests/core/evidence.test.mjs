// Consistency checks for published aggregates. No DSH installation, model or raw logs.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const dataset = file => JSON.parse(readFileSync(new URL('../../benchmarks/2026-12-28/' + file, import.meta.url), 'utf8'))

function usage(row) {
  const {inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens, totalTokens} = row
  for (const n of Object.values(row)) assert.ok(Number.isSafeInteger(n) && n >= 0)
  assert.equal(totalTokens, inputTokens + outputTokens + cacheReadTokens + cacheWriteTokens)
}

function overlap(samples) {
  const intervals = Object.values(samples)
  for (const [start, end] of intervals)
    assert.ok(Number.isSafeInteger(start) && Number.isSafeInteger(end) && end > start && start >= 0)
  const lastStart = Math.max(...intervals.map(([start]) => start))
  const firstEnd = Math.min(...intervals.map(([,end]) => end))
  return Math.max(0, firstEnd - lastStart)
}

test('eight tool-only trials reconcile wall times, concurrent reads and token counts', () => {
  const rows = dataset('trials.json')
  assert.deepEqual(rows.map(r => r.mode), ['bare','OFF','ON','Extra','Extra','ON','OFF','bare'])
  for (const [i,r] of rows.entries()) {
    assert.equal(r.trial, i + 1)
    assert.equal(r.finalMs, r.firstSampleMs + r.sampleWindowMs + r.afterResultsMs)
    assert.equal(r.turnMs, r.finalMs + r.afterFinalMs)
    assert.deepEqual(Object.keys(r.intervalsMs).sort(), ['A','B','C'])
    assert.equal(r.commonMs, overlap(r.intervalsMs))
    usage(r.tokens)
  }
})

test('four delegation trials account for denied starts, completed children and separate token totals', () => {
  const rows = dataset('delegates.json')
  assert.deepEqual(rows.map(r => r.variant), ['release','preview','preview','release'])
  for (const [i,r] of rows.entries()) {
    assert.equal(r.trial, i + 1)
    assert.ok([0,1,2].includes(r.delegated))
    assert.equal(r.delegated + r.denied, 2)
    assert.equal(typeof r.answerVerified, 'boolean')
    assert.equal(r.childTokens.totalTokens > 0, r.delegated > 0)
    assert.equal(Object.keys(r.readsMs).length, r.delegated + 1)
    assert.equal(Object.keys(r.childTurnsMs).length, r.delegated)
    assert.ok(r.answerMs > 0 && r.elapsedMs >= r.answerMs)
    assert.equal(r.commonReadMs, r.delegated === 2 ? overlap(r.readsMs) : null)
    assert.equal(r.childOverlapMs, r.delegated === 2 ? overlap(r.childTurnsMs) : null)
    if (r.answerVerified) {
      assert.deepEqual(Object.keys(r.readsMs).sort(), ['A','B','C'])
      assert.ok(r.lastNoticeMs > 0 && r.lastNoticeMs <= r.answerMs)
      assert.ok(r.childOverlapMs <= r.answerMs)
    }
    if (!r.delegated) {
      assert.equal(r.childTokens.totalTokens, 0)
      assert.equal(r.lastNoticeMs, null)
      assert.equal(r.childOverlapMs, null)
    }
    usage(r.mainTokens)
    usage(r.childTokens)
  }
})
