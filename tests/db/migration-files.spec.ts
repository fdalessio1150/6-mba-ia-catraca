import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';

const directory = fileURLToPath(new URL('../../db/migrations', import.meta.url));

// AAAAMMDDhhmmss_<nome>.sql: the executor applies in name order, so the date must sort.
const migrationName =
  /^\d{4}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])([01]\d|2[0-3])[0-5]\d[0-5]\d_[a-z0-9]+(_[a-z0-9]+)*\.sql$/;

describe('nomes dos arquivos de db/migrations/', () => {
  test('os do projeto seguem o padrão', () => {
    const files = readdirSync(directory);

    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((file) => !migrationName.test(file))).toEqual([]);
  });

  test.each([
    ['sem a hora', '20261214_events.sql'],
    ['com mês inexistente', '20261314120000_events.sql'],
    ['sem nome', '20261214120000_.sql'],
    ['com hífen', '20261214120000_create-events.sql'],
    ['com maiúscula', '20261214120000_Events.sql'],
    ['com outra extensão', '20261214120000_events.sql.bak'],
  ])('recusa um arquivo %s', (_reason, file) => {
    expect(file).not.toMatch(migrationName);
  });
});
