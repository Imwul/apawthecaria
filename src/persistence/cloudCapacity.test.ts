import { describe, expect, it } from 'vitest';
import { cloudCapacityIssueForPayload, cloudCapacityMessage } from './cloudCapacity';
import { CLOUD_PAYLOAD_SAFE_BYTES } from './cloudSlots';

describe('cloud capacity recovery presentation', () => {
  it('uses UTF-8 bytes and the same inclusive boundary as cloud upload', () => {
    expect(cloudCapacityIssueForPayload('a'.repeat(CLOUD_PAYLOAD_SAFE_BYTES - 1))).toBeNull();
    expect(cloudCapacityIssueForPayload('a'.repeat(CLOUD_PAYLOAD_SAFE_BYTES))?.payloadBytes).toBe(CLOUD_PAYLOAD_SAFE_BYTES);
    expect(cloudCapacityIssueForPayload('가'.repeat(Math.ceil(CLOUD_PAYLOAD_SAFE_BYTES / 3)))).not.toBeNull();
  });
  it('distinguishes a preserved device copy from failure of both destinations', () => {
    const issue = { payloadBytes: CLOUD_PAYLOAD_SAFE_BYTES, limitBytes: CLOUD_PAYLOAD_SAFE_BYTES };
    expect(cloudCapacityMessage(issue, true)).toContain('이 기기에는 저장했어요.');
    expect(cloudCapacityMessage(issue, false)).toContain('이 기기에 저장됐는지도 확인해 주세요.');
    expect(cloudCapacityMessage(issue, true)).toContain('그 파일은 기록 · 설정의 ‘기록 파일 불러오기’로 되살릴 수 있어요');
  });
});
