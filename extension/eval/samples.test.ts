import { expect, test } from 'vitest'
import { addSample, failedEvery, failedSome, type Samples } from './samples'

test('a case fails only when every sample failed, and one bad sample is still listed', () => {
  const samples: Samples = new Map()
  for (const [id, failed] of [['bad', true], ['fine', false], ['once', true], ['bad', true], ['once', false]] as const) addSample(samples, id, failed)
  expect(failedEvery(samples)).toEqual(['bad'])
  expect(failedSome(samples)).toEqual(['once (1 of 2)'])
})
