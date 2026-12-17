import { useAuth, isCoord } from '../lib/auth';
import { PageHeader, Badge } from '../components/ui';
import { Action, Feed, Row, choices, Panel } from '../components/Operations';
import { title } from '../lib/format';
import * as S from '@sahayog/shared';
export default function Roster() {
  const { me } = useAuth(),
    coord = isCoord(me, 'BLOODLINE');
  return (
    <>
      <PageHeader
        title="Duty roster"
        sub="Next 14 days · IST"
        actions={
          <div className="flex flex-wrap gap-2">
            <Action
              label="My availability"
              path="/duty/availability"
              fields={{ date: 'date', available: 'checkbox' }}
            />
            {coord && (
              <Panel path="/volunteers">
                {(u) => (
                  <Action
                    primary
                    label="Assign shift"
                    path="/duty"
                    fields={{ date: 'date', period: S.PERIODS, userId: choices(u), backup: 'checkbox' }}
                  />
                )}
              </Panel>
            )}
          </div>
        }
      />
      <Panel path="/duty">
        {(d) => (
          <Feed items={d}>
            {(r) => (
              <Row name={r.userName} detail={r.date + ' · ' + title(r.period)}>
                <Badge>{r.backup ? 'Backup' : 'Primary'}</Badge>
                {coord && (
                  <Action
                    label="Remove"
                    confirm="Remove this shift?"
                    method="DELETE"
                    path={['/duty', r.date, r.period, r.userId].join('/')}
                  />
                )}
              </Row>
            )}
          </Feed>
        )}
      </Panel>
    </>
  );
}
