import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth, isCoord } from '../lib/auth';
import { PageHeader, Badge, SectionTitle, Stat, Empty } from '../components/ui';
import { Action, Feed, Row, choices, Selector, Panel } from '../components/Operations';
import { title } from '../lib/format';
import * as S from '@sahayog/shared';
const item = { category: S.ITEM_CATEGORIES, size: S.SIZES, quantity: 'number' },
  stock = { ...item, condition: ['GOOD', 'NEW'], reason: 'text' };
export default function Winter() {
  const { me } = useAuth(),
    staff = isCoord(me, 'WINTER'),
    section = useParams().section || 'tasks';
  const [condition, set] = useState('GOOD');
  if (!['communities', 'requirements', 'inventory', 'tasks'].includes(section))
    return <Empty title="Unknown section" />;
  const path = '/winter/' + section;
  return (
    <div className="space-y-5">
      <PageHeader
        title={section === 'tasks' ? 'Distribution tasks' : title(section)}
        sub="Winter Essentials"
        actions={
          <div className="flex flex-wrap gap-2">
            {section === 'communities' && staff && (
              <Action
                label="Add community"
                path={path}
                primary
                fields={{
                  name: 'text',
                  locality: 'text',
                  families: 'number',
                  children: 'number',
                  lastSurveyDate: 'date',
                }}
              />
            )}
            {section === 'requirements' && (
              <Panel path="/winter/communities">
                {(d) => (
                  <Action
                    label="New requirement"
                    primary
                    path={path}
                    fields={{ communityId: choices(d), urgency: S.URGENCY, requiredBy: 'date', ...item }}
                    initial={{ size: 'NA' }}
                    prepare={({ communityId, urgency, requiredBy, ...line }) => ({
                      communityId,
                      urgency,
                      requiredBy,
                      items: [line],
                    })}
                  />
                )}
              </Panel>
            )}
            {section === 'inventory' && staff && (
              <>
                <Action label="Record damage" path={path + '/damaged'} fields={stock} />
                <Action
                  label="Add stock"
                  primary
                  path={path}
                  fields={stock}
                  initial={{ size: 'NA', condition: 'GOOD' }}
                />
              </>
            )}
          </div>
        }
      />
      {section === 'inventory' && staff && (
        <Panel path="/analytics/winter">
          {(d) => (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Stat label="Distributed" value={d.distributedUnits} />
                <Stat label="Open tasks" value={d.pendingTasks} />
                <Stat label="Completed" value={d.completedTasks} />
              </div>
              <SectionTitle>Shortages</SectionTitle>
              <Feed items={d.shortages.filter((r: any) => r.shortage > 0)} empty="No current shortages">
                {(r) => (
                  <Row
                    name={title(r.category) + ' · ' + r.size}
                    detail={r.shortage + ' additional items needed'}
                  />
                )}
              </Feed>
              <SectionTitle>Stock ledger</SectionTitle>
            </>
          )}
        </Panel>
      )}
      {section === 'requirements' && staff && (
        <Selector
          label="Stock condition for recommendations"
          values={['GOOD', 'NEW']}
          value={condition}
          change={set}
        />
      )}
      <Panel path={path}>
        {(d) => (
          <Feed items={d}>
            {(r) => {
              if (section === 'communities')
                return (
                  <Row
                    name={r.name}
                    detail={r.locality + ' · ' + r.families + ' families · ' + r.children + ' children'}
                  >
                    <Link className="btn-ghost" to="/winter/requirements">
                      Requirements
                    </Link>
                  </Row>
                );
              if (section === 'inventory')
                return (
                  <Row
                    name={title(r.category) + ' · ' + r.size + ' · ' + title(r.condition)}
                    detail={
                      r.collected +
                      ' collected · ' +
                      r.reserved +
                      ' reserved · ' +
                      r.distributed +
                      ' distributed · ' +
                      r.damaged +
                      ' damaged'
                    }
                  >
                    <Badge tone="forest">{r.available} available</Badge>
                  </Row>
                );
              if (section === 'requirements')
                return (
                  <>
                    <Row name={r.communityName} detail={title(r.urgency) + ' · Due ' + r.requiredBy}>
                      <Badge>{title(r.status)}</Badge>
                      {staff && r.status === 'SUBMITTED' && (
                        <Action
                          label="Approve requirement"
                          path={path + '/' + r.communityId + '/' + r.id + '/approve'}
                          confirm="Approve all requested quantities?"
                        />
                      )}
                    </Row>
                    {r.lines.map((l: any) => (
                      <div key={l.lineId} className="mt-3 rounded-lg bg-sunken p-4 text-sm">
                        <b>
                          {title(l.category)} · {l.size}
                        </b>{' '}
                        · {l.requestedQty} requested · {l.reservedQty} reserved · {l.distributedQty} delivered
                        {staff && r.status === 'APPROVED' && l.outstanding > 0 && (
                          <Panel
                            path={
                              '/winter/recommend?category=' +
                              l.category +
                              '&size=' +
                              l.size +
                              '&condition=' +
                              condition
                            }
                          >
                            {(a) => {
                              // The allocation engine keys recommendations by the individual request line.
                              const n = a.lines.find((x: any) => x.requirementId === l.lineId)?.recommended ?? 0;
                              return (
                                <Row
                                  name={n + ' recommended'}
                                  detail={a.available + ' available · ' + l.outstanding + ' outstanding'}
                                >
                                  {a.available > 0 && (
                                    <Action
                                      label="Reserve stock"
                                      path="/winter/reserve"
                                      fields={{ quantity: 'number' }}
                                      initial={{ quantity: n }}
                                      prepare={(v) => ({
                                        ...v,
                                        category: l.category,
                                        size: l.size,
                                        condition,
                                        lineId: l.lineId,
                                        communityId: r.communityId,
                                        requirementId: r.id,
                                      })}
                                    />
                                  )}
                                </Row>
                              );
                            }}
                          </Panel>
                        )}
                      </div>
                    ))}
                  </>
                );
              const url = path + '/' + r.id,
                assigned = ['ASSIGNED', 'UNASSIGNED'].includes(r.status),
                open = ['ACCEPTED', 'IN_PROGRESS'].includes(r.status);
              return (
                <Row
                  name={r.communityName + ' · ' + title(r.category) + ' · ' + r.size}
                  detail={r.distributedQty + ' delivered · ' + r.remainingQty + ' remaining'}
                >
                  <Badge>{title(r.status)}</Badge>
                  {staff && assigned && (
                    <Panel path="/volunteers">
                      {(u) => (
                        <Action label="Assign task" path={url + '/assign'} fields={{ assigneeId: choices(u) }} />
                      )}
                    </Panel>
                  )}
                  {r.status === 'ASSIGNED' && (staff || me?.id === r.assigneeId) && (
                    <Action label="Accept task" path={url + '/accept'} />
                  )}
                  {open && (
                    <>
                      <Action
                        primary
                        label="Record delivery"
                        path={url + '/distribute'}
                        fields={{ quantity: 'number' }}
                      />
                      <Action
                        label="Complete task"
                        path={url + '/complete'}
                        confirm="Finish this delivery and return unused items to stock?"
                      />
                    </>
                  )}
                  {staff && (assigned || open) && (
                    <Action label="Cancel task" path={url + '/cancel'} fields={{ reason: 'text' }} />
                  )}
                  {staff && r.status === 'COMPLETED' && <Action label="Verify task" path={url + '/verify'} />}
                </Row>
              );
            }}
          </Feed>
        )}
      </Panel>
    </div>
  );
}
