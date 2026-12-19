import { PageHeader, Badge } from '../components/ui';
import { Action, Feed, Row, Panel } from '../components/Operations';
import { title } from '../lib/format';

export default function Banks() {
  return (
    <>
      <PageHeader
        title="Blood banks"
        sub="Log each response from the relevant case workspace."
        actions={
          <Action
            primary
            path="/blood-banks"
            label="Add blood bank"
            fields={{ name: 'text', area: 'text', phone: 'tel' }}
          />
        }
      />
      <Panel path="/blood-banks">
        {(d) => (
          <Feed items={d}>
            {(b) => (
              <Row name={b.name} detail={b.area}>
                <Badge>{b.phone.startsWith('+91000000') ? 'Demo contact' : b.phone}</Badge>
              </Row>
            )}
          </Feed>
        )}
      </Panel>
    </>
  );
}
