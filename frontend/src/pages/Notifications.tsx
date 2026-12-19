import { Link } from 'react-router-dom';

import { PageHeader } from '../components/ui';
import { Action, Feed, Row, Panel } from '../components/Operations';
import { fmtDateTime } from '../lib/format';

export default function Notifications() {
  return (
    <>
      <PageHeader title="Notifications" sub="Marking an update as read only clears your unread count. Open the case or task to respond." />
      <Panel path="/notifications" poll={15000}>
        {(d) => (
          <Feed items={d} empty="You're all caught up">
            {(n) => (
              <Row name={n.title} detail={n.body + ' · ' + fmtDateTime(n.createdAt)}>
                {n.caseId && (
                  <Link className="btn-ghost" to={'/bloodline/cases/' + n.caseId}>
                    View case
                  </Link>
                )}
                {n.type === 'TASK_ASSIGNED' && <Link className="btn-ghost" to="/winter/tasks">View tasks</Link>}
                {n.type === 'DUTY_ASSIGNED' && <Link className="btn-ghost" to="/roster">View roster</Link>}
                {!n.read && (
                  <Action label="Mark as read" path={'/notifications/' + encodeURIComponent(n.id) + '/read'} />
                )}
              </Row>
            )}
          </Feed>
        )}
      </Panel>
    </>
  );
}
