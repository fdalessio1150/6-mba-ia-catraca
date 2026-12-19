// Adaptado do .dependency-cruiser.cjs da skill clean-arch do curso:
// https://github.com/devfullcycle/mba-ia-videomax-harness-scaffold
// As regras são as de docs/sdd/arquitetura.md ("Organização" e "Dependência entre contextos").

const entryPoints = 'main\\.ts$|migrate\\.ts$';
const packages = (names) => `(^|/)node_modules/(@types/)?(${names})/`;

/** @type {import('dependency-cruiser').IConfiguration} */
export default {
  forbidden: [
    {
      name: 'in-only-from-entry-points',
      severity: 'error',
      comment: 'in/ is imported only by in/ and by the entry points, which wire everything.',
      from: { path: '^src/', pathNot: `^src/(in/|${entryPoints})` },
      to: { path: '^src/in/' },
    },
    {
      name: 'out-only-from-entry-points',
      severity: 'error',
      comment: 'out/ is imported only by out/ and by the entry points. The others depend on the ports of app/.',
      from: { path: '^src/', pathNot: `^src/(out/|${entryPoints})` },
      to: { path: '^src/out/' },
    },
    {
      name: 'env-only-from-entry-points',
      severity: 'error',
      comment: 'Only the entry points read the Env: the others receive their own configuration model.',
      from: { path: '^src/', pathNot: `^src/(env\\.spec\\.ts$|${entryPoints})` },
      to: { path: '^src/env\\.ts$' },
    },
    {
      name: 'app-without-frameworks',
      severity: 'error',
      comment: 'app/ has no HTTP framework and no database driver (zod is allowed).',
      from: { path: '^src/app/' },
      to: { path: packages('fastify|@fastify|pg') },
    },
    {
      name: 'app-without-io',
      severity: 'error',
      comment: 'app/ does no I/O: declare a port and implement it in out/.',
      from: { path: '^src/app/' },
      to: { path: '^(node:)?(fs|http|https|net|child_process)(/|$)' },
    },
    {
      name: 'contexts-isolated',
      severity: 'error',
      comment: 'A context of app/ uses only itself and app/shared/. Sales and dashboard have their own rules below.',
      from: { path: '^src/app/([^/]+)/', pathNot: '^src/app/(sales|dashboard)/' },
      to: { path: '^src/app/', pathNot: '^src/app/($1|shared)/' },
    },
    {
      name: 'sales-uses-events',
      severity: 'error',
      comment: 'Sales uses only events.',
      from: { path: '^src/app/sales/' },
      to: { path: '^src/app/', pathNot: '^src/app/(sales|events|shared)/' },
    },
    {
      name: 'dashboard-uses-events-and-sales',
      severity: 'error',
      comment: 'Dashboard uses only events and sales.',
      from: { path: '^src/app/dashboard/' },
      to: { path: '^src/app/', pathNot: '^src/app/(dashboard|events|sales|shared)/' },
    },
    {
      name: 'pg-only-in-its-owners',
      severity: 'error',
      comment: 'Every adapter receives the Db, never the pool: a query outside the transaction breaks R07 silently.',
      from: { path: '^src/', pathNot: '^src/out/postgres/(pool|transaction-context|migrator)\\.ts$' },
      to: { path: packages('pg') },
    },
    {
      name: 'tests-only-from-specs',
      severity: 'error',
      comment: 'Production code does not import tests.',
      from: { path: '^src/', pathNot: '\\.spec\\.ts$' },
      to: { path: '^tests/' },
    },
    {
      name: 'specs-use-only-fakes',
      severity: 'error',
      comment: 'A unit test in src/ uses only the fakes of tests/_shared/fakes/.',
      from: { path: '^src/.*\\.spec\\.ts$' },
      to: { path: '^tests/', pathNot: '^tests/_shared/fakes/' },
    },
    {
      name: 'no-barrel',
      severity: 'error',
      comment: 'No index.ts that re-exports: import from the file itself.',
      from: { path: '^src/' },
      to: { path: '^src/index\\.ts$|^src/.+/index\\.ts$' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      from: { path: '^src/' },
      to: { circular: true },
    },
    {
      name: 'not-to-unresolvable',
      severity: 'error',
      comment: 'An import that does not resolve would pass every rule above silently.',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    // Sem isto, "import type" não contaria.
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'node', 'default', 'types'],
    },
  },
};
