import { Link } from 'react-router-dom';

import { PageHeader } from '../components/ui';
import { Action, Feed, Row, Panel } from '../components/Operations';
import { title, fmtDateTime } from '../lib/format';

export default function Notifications() {
  return (
    <>
      <PageHeader title="Notifications" sub="Latest assignments and case updates" />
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
                {!n.read && (
                  <Action label="Mark read" path={'/notifications/' + encodeURIComponent(n.id) + '/read'} />
                )}
              </Row>
            )}
          </Feed>
        )}
      </Panel>
    </>
  );
}
