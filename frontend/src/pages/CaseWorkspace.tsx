import { Link, useParams } from 'react-router-dom';

import { PageHeader, Card, Badge, SectionTitle, Segments } from '../components/ui';
import { Action, Feed, Row, choices, Panel } from '../components/Operations';
import { title, fmtDateTime } from '../lib/format';
import * as S from '@sahayog/shared';
export default function CaseWorkspace() {
  const path = '/cases/' + useParams().id;
  return (
    <Panel path={path} poll={10000}>
      {(d) => <Workspace d={d} path={path} />}
    </Panel>
  );
}
function Workspace({ d, path }: { d: any; path: string }) {
  const c = d.case,
    w = d.workspace,
    staff = d.isCoordinator,
    active = ['AWAITING_RESPONSE', 'ACTIVE'].includes(c.status),
    responder = staff || d.myResponse === 'ACCEPTED';
  return (
    <div className="space-y-5">
      <Link className="text-sm text-forest-700" to="/bloodline/cases">
        ← All cases
      </Link>
      <PageHeader
        title={c.bloodGroup + ' · ' + c.units + ' units · ' + c.hospitalArea}
        sub={title(c.component) + ' · Needed ' + fmtDateTime(c.requiredBy)}
        actions={
          <Badge tone={c.escalated ? 'solidCrimson' : 'neutral'}>
            {c.escalated ? 'Escalated · ' : ''}
            {title(c.status)}
          </Badge>
        }
      />
      <Card>
        <Row
          name={c.verifiedCount + ' verified · ' + c.confirmedCount + ' confirmed · ' + c.remaining + ' open'}
          detail={
            c.acceptedCount +
            ' responding · ' +
            title(c.urgency) +
            ' urgency' +
            (c.accelerated ? ' · Accelerated demo' : '')
          }
        >
          {active && (d.myResponse === 'PENDING' || (staff && !d.myResponse)) && (
            <>
              <Action primary label="Accept case" path={path + '/accept'} />
              {d.myResponse === 'PENDING' && (
                <Action label="Decline" path={path + '/decline'} confirm="Decline this assignment?" />
              )}
            </>
          )}
          {active && d.myResponse === 'ACCEPTED' && (
            <Action label="Withdraw" path={path + '/withdraw'} confirm="Leave the response team?" />
          )}
        </Row>
        <div className="mt-4">
          <Segments verified={c.verifiedCount} confirmed={c.confirmedCount} units={c.units} />
        </div>
      </Card>
      {d.private && (
        <Card>
          <Row
            name={d.private.hospital}
            detail={[
              d.private.attendantName,
              d.private.attendantPhone,
              d.private.hospitalRequirements,
              d.private.notes,
            ]
              .filter(Boolean)
              .join(' · ')}
          />
        </Card>
      )}
      {staff && active && (
        <Card>
          <Row
            name="Coordinate response"
            detail={w.responders.map((r: any) => r.userName + ' · ' + title(r.status)).join(' / ')}
          >
            <Panel path="/volunteers">
              {(u) => <Action label="Assign volunteer" path={path + '/assign'} fields={{ userId: choices(u) }} />}
            </Panel>
            {!c.escalated && !c.acceptedCount && (
              <Action label="Escalate" confirm="Notify coordinators now?" path={path + '/escalate'} />
            )}
            <Action label="Close case" path={path + '/close'} fields={{ resolution: 'text' }} />
            <Action label="Cancel case" path={path + '/cancel'} fields={{ reason: 'text' }} />
          </Row>
        </Card>
      )}
      {w && responder && (
        <>
          <SectionTitle>Donor reservations</SectionTitle>
          <Feed items={w.claims} empty="No active reservations">
            {(l) => {
              const url = path + '/donors/' + l.donorId,
                confirmed = l.state === 'CONFIRMED';
              return (
                <Row
                  name={l.donor?.name}
                  detail={[
                    l.donor?.phone,
                    l.volunteerName,
                    confirmed ? 'Confirmed' : 'Lease ends ' + fmtDateTime(l.leaseExpiresAt),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                >
                  {active && l.mine && !confirmed && (
                    <Action
                      primary
                      label="Record outcome"
                      path={url + '/outcome'}
                      fields={{ outcome: S.OUTCOMES }}
                      prepare={(v) => ({ ...v, claimId: l.claimId })}
                    />
                  )}
                  {active && staff && confirmed && (
                    <Action
                      primary
                      label="Verify donation"
                      confirm="Confirm this donation was completed and verified."
                      path={url + '/verify'}
                      prepare={() => ({ claimId: l.claimId })}
                    />
                  )}
                  {active && (staff || l.mine) && (
                    <Action label="Release" path={url + '/release'} fields={{ reason: 'text' }} />
                  )}
                </Row>
              );
            }}
          </Feed>
          {active && (
            <>
              <SectionTitle
                right={
                  <Action
                    label="External donor"
                    path={path + '/external-donors'}
                    fields={{
                      name: 'text',
                      phone: 'tel',
                      bloodGroup: S.BLOOD_GROUPS,
                      source: ['PERSONAL', 'FRIEND', 'WHATSAPP_GROUP', 'REFERRAL', 'LOCAL_NETWORK'],
                      willing: 'checkbox',
                      available: 'checkbox',
                      futureConsent: 'checkbox',
                    }}
                    initial={{ bloodGroup: c.bloodGroup, available: true }}
                  />
                }
              >
                Ranked donors
              </SectionTitle>
              <Panel path={path + '/recommendations'} poll={15000}>
                {(r) => (
                  <>
                    <Feed items={r.recommendations} empty="No eligible matches">
                      {(u, i) => (
                        <Row
                          name={i + 1 + '. ' + u.name + ' · ' + u.bloodGroup}
                          detail={[u.locality, ...u.reasons].filter(Boolean).join(' · ')}
                        >
                          <Badge>Score {u.score}</Badge>
                          {c.remaining > 0 && d.myResponse === 'ACCEPTED' && (
                            <Action primary label="Claim donor" path={path + '/donors/' + u.donorId + '/claim'} />
                          )}
                        </Row>
                      )}
                    </Feed>
                    {r.excludedCount > 0 && (
                      <details className="mt-3 text-sm text-muted">
                        <summary className="cursor-pointer font-medium">
                          {r.excludedCount} {r.excludedCount === 1 ? 'donor' : 'donors'} excluded from this list
                        </summary>
                        <ul className="my-2 list-inside list-disc">
                          {r.excludedReasons.map(({reason,count}:{reason:string;count:number}) =>
                            <li key={reason}>{count} &middot; {reason}</li>)}
                        </ul>
                        <p>These are contact rules. The blood bank determines medical eligibility.</p>
                      </details>
                    )}
                  </>
                )}
              </Panel>
              <Panel path={path + '/share'}>
                {(s) => (
                  <button className="btn-ghost" onClick={() => navigator.clipboard.writeText(s.message)}>
                    Copy WhatsApp request
                  </button>
                )}
              </Panel>
              {staff && (
                <Panel path="/blood-banks">
                  {(banks) => (
                    <Action
                      label="Log bank response"
                      path={path + '/bank-contacts'}
                      fields={{
                        bankId: choices(banks),
                        availability: ['AVAILABLE', 'NOT_AVAILABLE', 'PENDING', 'UNKNOWN'],
                        response: 'text',
                      }}
                    />
                  )}
                </Panel>
              )}
            </>
          )}
          {staff && w.externalDonors.length > 0 && (
            <>
              <SectionTitle>External referrals</SectionTitle>
              <Feed items={w.externalDonors}>
                {(u) => (
                  <Row name={title(u.source)} detail={'Reported by ' + u.registeredByName}>
                    {u.futureConsent ? (
                      <Action
                        label="Approve for registry"
                        path={'/donors/' + u.donorId + '/approve-registry'}
                        confirm="Approve this referral for future contact?"
                      />
                    ) : (
                      <Badge>Case only</Badge>
                    )}
                  </Row>
                )}
              </Feed>
            </>
          )}
          {w.bankContacts.length > 0 && (
            <Feed items={w.bankContacts}>{(b) => <Row name={b.bankName} detail={b.response} />}</Feed>
          )}
          <SectionTitle>Activity</SectionTitle>
          <Feed items={w.activity}>
            {(a) => <Row name={a.text || title(a.type)} detail={fmtDateTime(a.at)} />}
          </Feed>
        </>
      )}
    </div>
  );
}
