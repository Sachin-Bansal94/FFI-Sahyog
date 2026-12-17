import { Link } from 'react-router-dom';

import { PageHeader, Card, Badge, SectionTitle, Stat } from '../components/ui';
import { Feed, Row, Panel } from '../components/Operations';
import { title } from '../lib/format';

export default function Readiness() {
  return (
    <div className="space-y-5">
      <PageHeader title="Winter readiness" sub="Declared availability · synthetic demonstration" />
      <Panel path="/analytics/readiness">
        {(d) => (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Upcoming departures" value={d.departures} />
              <Stat label="Shifts covered · 14 days" value={d.dutyGaps.covered + ' / ' + d.dutyGaps.total} />
            </div>
            <SectionTitle>Blood group coverage</SectionTitle>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {d.coverage.map((g: any) => (
                <Card key={g.group}>
                  <Row name={g.group} detail={g.total + ' registered'}>
                    <Badge>{g.away} away</Badge>
                  </Row>
                  <div className="my-4 flex h-2 overflow-hidden rounded-full bg-sunken">
                    {['campus', 'local', 'external'].map((k, i) => (
                      <div
                        key={k}
                        className={['bg-forest-700', 'bg-forest-500', 'bg-crimson-600'][i]}
                        style={{ width: (100 * g[k]) / Math.max(g.total, 1) + '%' }}
                      />
                    ))}
                  </div>
                  <p className="text-sm">
                    {g.campus} campus · {g.local} local · {g.external} external
                  </p>
                </Card>
              ))}
            </div>
            <SectionTitle
              right={
                <Link className="btn-ghost" to="/roster">
                  Manage shifts
                </Link>
              }
            >
              Uncovered shifts
            </SectionTitle>
            <Feed items={d.dutyGaps.gaps} empty="All shifts covered">
              {(g) => <Row name={g.date} detail={title(g.period)} />}
            </Feed>
          </>
        )}
      </Panel>
    </div>
  );
}
