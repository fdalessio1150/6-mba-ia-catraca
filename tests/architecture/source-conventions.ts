import ts from 'typescript';

/** `path` starts at `src/` and uses `/`. */
export type SourceFile = Readonly<{ path: string; content: string }>;

const kebabCase = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** A file without a suffix is free; a file with one uses only those of its folder. */
const suffixesByFolder: Readonly<Record<string, readonly string[]>> = {
  app: ['usecase', 'dto', 'repository', 'gateway'],
  in: ['handler', 'model', 'routes', 'config'],
  out: ['pg', 'simulated', 'row', 'config'],
};

/** The conventions of docs/sdd/arquitetura.md ("Organização", names) that no linter checks. */
export function findViolations(files: readonly SourceFile[]): string[] {
  const paths = new Set(files.map((file) => file.path));
  return files.flatMap((file) => [...nameViolations(file.path, paths), ...useCaseViolations(file, paths)]);
}

function nameViolations(path: string, paths: ReadonlySet<string>): string[] {
  if (path.endsWith('.spec.ts')) {
    const tested = path.replace(/\.spec\.ts$/, '.ts');
    return paths.has(tested) ? [] : [`${path}: the tested file ${tested} does not exist`];
  }

  const folders = path.split('/').slice(1);
  const [name = '', ...suffixes] = folders.pop()?.replace(/\.ts$/, '').split('.') ?? [];
  if (![...folders, name].every((part) => kebabCase.test(part))) {
    return [`${path}: names must be in kebab-case`];
  }

  const allowed = suffixesByFolder[folders[0] ?? ''] ?? [];
  const [suffix] = suffixes;
  if (suffixes.length > 1 || (suffix !== undefined && !allowed.includes(suffix))) {
    return [`${path}: suffix ".${suffixes.join('.')}" is not one of this folder (${allowed.join(', ') || 'none'})`];
  }
  return [];
}

function useCaseViolations({ path, content }: SourceFile, paths: ReadonlySet<string>): string[] {
  if (!path.endsWith('.usecase.ts')) {
    return [];
  }
  const violations: string[] = [];
  const dto = path.replace(/\.usecase\.ts$/, '.dto.ts');
  if (!paths.has(dto)) {
    violations.push(`${path}: its sibling ${dto} does not exist`);
  }
  const members = publicMembers(content);
  if (members.join() !== 'execute') {
    violations.push(`${path}: the only public member must be execute (found: ${members.join(', ') || 'none'})`);
  }
  return violations;
}

/** Everything callable or readable from outside, except the constructor. */
function publicMembers(content: string): string[] {
  const source = ts.createSourceFile('usecase.ts', content, ts.ScriptTarget.Latest);
  return source.statements
    .filter(ts.isClassDeclaration)
    .flatMap((declaration) => [...declaration.members])
    .filter((member) => member.name !== undefined && !ts.isPrivateIdentifier(member.name) && !isHidden(member))
    .map((member) => member.name?.getText(source) ?? '');
}

function isHidden(member: ts.ClassElement): boolean {
  const hidden = ts.ModifierFlags.Private | ts.ModifierFlags.Protected;
  return (ts.getCombinedModifierFlags(member) & hidden) !== 0;
}
