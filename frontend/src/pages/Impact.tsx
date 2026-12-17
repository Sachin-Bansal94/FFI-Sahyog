import { useState } from 'react';

import { useAuth, hasMod } from '../lib/auth';
import { PageHeader, Card, Badge, SectionTitle, Stat, Empty } from '../components/ui';
import { Feed, Row, Panel } from '../components/Operations';
import { title } from '../lib/format';

export default function Impact() {
  const { me } = useAuth();
  const day = (offset: number) => new Date(Date.now() + 330 * 60000 - offset * 86400000).toISOString().slice(0, 10);
  const [from, start] = useState(day(29)),
    [to, end] = useState(day(0));
  return (
    <div className="space-y-6">
      <PageHeader
        title="Impact"
        sub="Synthetic demonstration · Operational records"
        actions={
          <div className="flex flex-wrap gap-2 text-sm">
            <label>
              From
              <input className="input" type="date" value={from} max={to} onChange={(e) => start(e.target.value)} />
            </label>
            <label>
              Through
              <input className="input" type="date" min={from} value={to} onChange={(e) => end(e.target.value)} />
            </label>
          </div>
        }
      />
      {from && to && from <= to && (
        <Panel path={'/analytics/impact?from=' + from + '&to=' + to}>
          {(d) => (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Object.keys(d.current).map((k) => (
                  <Stat
                    key={k}
                    label={title(k.replace(/([A-Z])/g, ' $1'))}
                    value={d.current[k]}
                    hint={d.previous[k] + ' in previous period'}
                  />
                ))}
              </div>
              <p className="text-sm text-muted">{d.notes.join(' ')}</p>
            </>
          )}
        </Panel>
      )}
      {hasMod(me, 'BLOODLINE') && (
        <Panel path="/analytics/bloodline">
          {(b) => (
            <>
              <SectionTitle>Bloodline · All records</SectionTitle>
              <div className="grid gap-3 sm:grid-cols-3">
                <Stat label="Fulfilment" value={b.fulfilmentRate == null ? '—' : b.fulfilmentRate + '%'} />
                <Stat
                  label="Median response"
                  value={b.medianResponseMinutes == null ? '—' : b.medianResponseMinutes.toFixed(1) + ' min'}
                  hint={'Latest ' + b.sampleSize + ' cases'}
                />
                <Stat label="Blocked claims" value={b.blockedClaimAttempts} hint={b.blockedNote} />
              </div>
              <div className="grid gap-5 lg:grid-cols-2">
                <Card>
                  <SectionTitle>Monthly response</SectionTitle>
                  <p className="mb-5 text-xs text-muted">
                    Fulfilled cases against registered cases · latest 6 months with activity
                  </p>
                  {b.trend.filter((r: any) => r.cases > 0).slice(-6).map((r: any) => (
                    <div key={r.month} className="mb-4 text-sm">
                      <div className="flex justify-between">
                        <span>{r.month}</span>
                        <span>
                          {r.fulfilled} / {r.cases} cases · {r.units} units
                        </span>
                      </div>
                      <div className="mt-2 h-2 rounded-full bg-sunken">
                        <div
                          className="h-full rounded-full bg-crimson-600"
                          style={{ width: (100 * r.fulfilled) / Math.max(1, r.cases) + '%' }}
                        />
                      </div>
                    </div>
                  ))}
                  {!b.trend.some((r: any) => r.cases > 0) && <Empty title="No activity yet" />}
                </Card>
                <Card>
                  <SectionTitle>Available donors by group</SectionTitle>
                  {b.groups.map((g: any) => (
                    <div key={g.group} className="my-3 flex items-center gap-4 text-sm">
                      <b className="w-10">{g.group}</b>
                      <div className="h-3 flex-1 rounded bg-sunken">
                        <div
                          className="h-full rounded bg-forest-600"
                          style={{
                            width: (100 * g.available) / Math.max(1, ...b.groups.map((x: any) => x.total)) + '%',
                          }}
                        />
                      </div>
                      {g.available} / {g.total}
                    </div>
                  ))}
                </Card>
              </div>
              <SectionTitle>Historical camps</SectionTitle>
              <Feed items={b.camps}>
                {(c) => (
                  <Row name={c.name} detail={c.date + ' · ' + c.importedDonors + (c.importedDonors === 1 ? ' imported donor' : ' imported donors')}>
                    <Badge>{c.verifiedUnits} {c.verifiedUnits === 1 ? 'unit' : 'units'}</Badge>
                  </Row>
                )}
              </Feed>
            </>
          )}
        </Panel>
      )}
    </div>
  );
}
