import { PageHeader, Card } from '../components/ui';
import { Action, Feed, Row, Panel } from '../components/Operations';
import { title, fmtDateTime } from '../lib/format';

export default function Admin({ kind }: { kind: string }) {
  return (
    <>
      <PageHeader
        title={kind === 'audit' ? 'Audit trail' : 'Organization settings'}
        sub={kind === 'audit' ? 'This month · latest 100 events' : 'Changes apply to future operations'}
      />
      <Panel path={'/' + kind}>
        {(d) =>
          kind === 'audit' ? (
            <Feed items={d}>
              {(r) => <Row name={title(r.action)} detail={r.actor + ' · ' + fmtDateTime(r.at)} />}
            </Feed>
          ) : (
            <Card>
              <Row
                name="Escalation and call leases"
                detail={d.escalationMinutes + ' min to escalation · ' + d.leaseMinutes + ' min per call'}
              >
                <Action
                  label="Edit timers"
                  method="PUT"
                  path="/settings"
                  fields={{ escalationMinutes: 'number', leaseMinutes: 'number' }}
                  initial={d}
                />
              </Row>
            </Card>
          )
        }
      </Panel>
    </>
  );
}
