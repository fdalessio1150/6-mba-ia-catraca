export type PostgresConfig = Readonly<{
  url: string;
  connectionTimeoutMs: number;
  lockTimeoutMs: number;
  statementTimeoutMs: number;
  idleInTransactionTimeoutMs: number;
}>;
