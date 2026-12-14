export type DatabaseHealth = Readonly<{ responding: true } | { responding: false; reason: string }>;

export interface DatabaseHealthGateway {
  check(): Promise<DatabaseHealth>;
}
