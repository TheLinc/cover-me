// Why a case gets more than one sample: https://github.com/TheLinc/cover-me/blob/master/docs/quality/process.md#tuning
export const MAX_SAMPLES = 3

export type Samples = Map<string, boolean[]>

export function addSample(samples: Samples, caseId: string, failed: boolean) {
  samples.set(caseId, [...(samples.get(caseId) ?? []), failed])
}

export const failedEvery = (samples: Samples) => [...samples].filter(([, s]) => s.every(Boolean)).map(([id]) => id)

export const failedSome = (samples: Samples) =>
  [...samples].filter(([, s]) => s.some(Boolean) && !s.every(Boolean)).map(([id, s]) => `${id} (${s.filter(Boolean).length} of ${s.length})`)
