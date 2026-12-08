// F12: AI 가 필요한 일을 브리지 없이 눌렀을 때 맡아 두었다가, 연결되면 한 번만 이어 가는 상태
export type Job =
  | { kind: 'propose' }
  | { kind: 'vary' }
  | { kind: 'review' }
  | { kind: 'instruct'; text: string }
  | { kind: 'again'; id: string }

export const JOB_LABEL: Record<Job['kind'], string> = {
  propose: '심볼 6안 제안',
  vary: '변형 4안',
  review: 'AI 고치기',
  instruct: '지시 적용',
  again: '이 칸만 다시',
}

/** 연결 상태가 바뀔 때마다 부름. 연결됐고 맡긴 일이 있으면 그 일을 꺼내 돌려주고 비움(두 번 돌지 않음) */
export function takeJob(parked: Job | null, connected: boolean): { run: Job | null; parked: Job | null } {
  return connected && parked ? { run: parked, parked: null } : { run: null, parked }
}
