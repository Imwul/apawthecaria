import { CLOUD_PAYLOAD_SAFE_BYTES, cloudPayloadByteLength, formatCloudPayloadBytes } from './cloudSlots';

export interface CloudCapacityIssue { payloadBytes: number; limitBytes: number }

export const cloudCapacityIssueForPayload = (payload: string): CloudCapacityIssue | null => {
  const payloadBytes = cloudPayloadByteLength(payload);
  return payloadBytes >= CLOUD_PAYLOAD_SAFE_BYTES ? { payloadBytes, limitBytes: CLOUD_PAYLOAD_SAFE_BYTES } : null;
};

export const cloudCapacityMessage = (issue: CloudCapacityIssue, localSaved: boolean) =>
  `기록은 ${formatCloudPayloadBytes(issue.payloadBytes)}인데 저장 칸 하나에는 ${formatCloudPayloadBytes(issue.limitBytes)}까지 올릴 수 있어요. ${localSaved ? '이 기기에는 저장했어요.' : '이 기기에 저장됐는지도 확인해 주세요.'} 먼저 JSON 백업을 내려받아 주세요. 그런 다음 일지에서 사진처럼 큰 것을 덜어 내면 다시 저절로 올라가요. 백업은 기록 · 설정의 ‘JSON 백업 불러오기’로 되살릴 수 있어요.`;
