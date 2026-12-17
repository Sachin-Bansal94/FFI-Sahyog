export const K = {
  user: (id: string) => ({ PK: `USER#${id}`, SK: 'PROFILE' }),
  adminCount: { PK: 'ORG', SK: 'ADMINCOUNT' },
  settings: { PK: 'ORG', SK: 'SETTINGS' },
  duty: (date: string, period: string, uid: string) => ({ PK: `DUTY#${date}`, SK: `${period}#${uid}` }),
  donor: (id: string) => ({ PK: `DONOR#${id}`, SK: 'PROFILE' }),
  donation: (donorId: string, sourceKey: string) => ({ PK: `DONOR#${donorId}`, SK: `DON#${sourceKey}` }),
  ident: (hmac: string, donorId: string) => ({ PK: `IDENT#${hmac}`, SK: `MAP#${donorId}` }),
  lock: (donorId: string) => ({ PK: `DLOCK#${donorId}`, SK: 'LOCK' }),
  case: (id: string) => ({ PK: `CASE#${id}`, SK: 'META' }),
  resp: (caseId: string, uid: string) => ({ PK: `CASE#${caseId}`, SK: `RESP#${uid}` }),
  claim: (caseId: string, donorId: string, claimId: string) => ({ PK: `CASE#${caseId}`, SK: `CD#${donorId}#${claimId}` }),
  idemp: (key: string) => ({ PK: `IDEMP#${key}`, SK: 'v1' }),
  notif: (uid: string, eventId: string) => ({ PK: `USER#${uid}`, SK: `NOTIF#${eventId}` }),
  outbox: (eventId: string) => ({ PK: `OUTBOX#${eventId}`, SK: 'v1' }),
};
export const padTs = (t: number) => String(t).padStart(15, '0');
