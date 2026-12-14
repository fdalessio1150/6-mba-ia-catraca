/** The stack the tests run against, started by `npm run gates` on ports chosen at the time. */
function portFrom(name: string): string {
  const port = process.env[name];
  if (port === undefined) {
    throw new Error(`${name} is not set: this test needs the stack of the gates, run it with "npm run gates"`);
  }
  return port;
}

/** Interface and partner API, through the load balancer. */
export function webUrl(): string {
  return `http://127.0.0.1:${portFrom('GATES_PORT')}`;
}

export function databaseUrl(database = 'catraca'): string {
  return `postgres://catraca:catraca@127.0.0.1:${portFrom('GATES_DB_PORT')}/${database}`;
}
