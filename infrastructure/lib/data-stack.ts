import { Stack, StackProps, RemovalPolicy } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { AttributeType, BillingMode, Table, ProjectionType } from 'aws-cdk-lib/aws-dynamodb';

export class DataStack extends Stack {
  readonly table: Table;
  readonly testTable: Table;
  constructor(scope: Construct, id: string, props: StackProps) {
    super(scope, id, props);
    this.table = this.makeTable('Table', 'Sahayog', RemovalPolicy.RETAIN);
    // Throwaway table for automated concurrency tests against real DynamoDB semantics
    this.testTable = this.makeTable('TestTable', 'SahayogTest', RemovalPolicy.DESTROY);
  }
  private makeTable(logicalId: string, tableName: string, removalPolicy: RemovalPolicy): Table {
    const table = new Table(this, logicalId, {
      tableName,
      partitionKey: { name: 'PK', type: AttributeType.STRING },
      sortKey: { name: 'SK', type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      timeToLiveAttribute: 'ttl',
      removalPolicy,
    });
    for (const n of ['GSI1', 'GSI2']) {
      table.addGlobalSecondaryIndex({
        indexName: n,
        partitionKey: { name: `${n}PK`, type: AttributeType.STRING },
        sortKey: { name: `${n}SK`, type: AttributeType.STRING },
        projectionType: ProjectionType.ALL,
      });
    }
    return table;
  }
}
