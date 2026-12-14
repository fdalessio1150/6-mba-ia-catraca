import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { findViolations, type SourceFile } from './source-conventions.js';

const root = fileURLToPath(new URL('../../', import.meta.url));

function readSource(): SourceFile[] {
  return readdirSync(join(root, 'src'), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.ts'))
    .map((entry) => join(entry.parentPath, entry.name))
    .map((path) => ({
      path: relative(root, path).split(sep).join('/'),
      content: readFileSync(path, 'utf8'),
    }));
}

function violationsOf(...files: SourceFile[]): string[] {
  return findViolations(files);
}

function file(path: string, content = ''): SourceFile {
  return { path, content };
}

const dto = file('src/app/events/create-event.dto.ts');
const useCase = (members: string) =>
  file('src/app/events/create-event.usecase.ts', `export class CreateEventUseCase { ${members} }`);

describe('convenções de src/', () => {
  test('o código do projeto as segue', () => {
    const source = readSource();

    expect(source.length).toBeGreaterThan(0);
    expect(findViolations(source)).toEqual([]);
  });

  test.each([
    'src/main.ts',
    'src/app/events/event.ts',
    'src/app/events/event.repository.ts',
    'src/app/sales/payment.gateway.ts',
    'src/out/postgres/events/event.pg.ts',
    'src/out/postgres/events/event.row.ts',
    'src/out/gateway/payment.simulated.ts',
    'src/out/postgres/postgres.config.ts',
    'src/in/http/partner-api/purchase-ticket.handler.ts',
    'src/in/http/partner-api/purchase-ticket.model.ts',
    'src/in/http/partner-api/partner-api.routes.ts',
    'src/in/http/http.config.ts',
  ])('aceita %s', (path) => {
    expect(violationsOf(file(path))).toEqual([]);
  });

  test.each([
    ['arquivo fora do kebab-case', 'src/app/events/createEvent.ts'],
    ['pasta fora do kebab-case', 'src/app/myEvents/event.ts'],
    ['sufixo de out em app', 'src/app/events/event.pg.ts'],
    ['sufixo de app em in', 'src/in/http/event.repository.ts'],
    ['sufixo de in em out', 'src/out/postgres/event.handler.ts'],
    ['sufixo desconhecido', 'src/app/events/event.service.ts'],
    ['sufixo na raiz', 'src/app.config.ts'],
    ['dois sufixos', 'src/out/postgres/event.repository.pg.ts'],
    ['teste sem o arquivo testado', 'src/app/events/event.spec.ts'],
  ])('recusa %s', (_reason, path) => {
    expect(violationsOf(file(path))).toEqual([expect.stringContaining(path)]);
  });

  test('aceita o teste ao lado do arquivo testado', () => {
    expect(violationsOf(file('src/app/events/event.ts'), file('src/app/events/event.spec.ts'))).toEqual([]);
  });

  test('aceita um caso de uso com execute, construtor e membros privados', () => {
    const members = 'constructor(private readonly events: Events) {} async execute() {} private check() {} #log() {}';

    expect(violationsOf(dto, useCase(members))).toEqual([]);
  });

  test.each([
    ['sem execute', 'run() {}'],
    ['com outro método público', 'execute() {} cancel() {}'],
    ['com uma função pública em propriedade', 'execute() {} cancel = () => {};'],
  ])('recusa um caso de uso %s', (_reason, members) => {
    expect(violationsOf(dto, useCase(members))).toEqual([expect.stringContaining('execute')]);
  });

  test('recusa um caso de uso sem o .dto.ts irmão', () => {
    expect(violationsOf(useCase('execute() {}'))).toEqual([expect.stringContaining('create-event.dto.ts')]);
  });
});
