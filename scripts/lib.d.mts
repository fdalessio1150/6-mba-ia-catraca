// Os tipos do que os testes importam do lib.mjs (spec da F01, A21).

export interface Stack {
  project: string;
  files: string[];
  bind: string;
  port: string;
  dbPort?: string;
  image: string;
}

export type Capture = (
  command: string,
  args: string[],
  env?: NodeJS.ProcessEnv,
) => Promise<{ code: number; stdout: string; stderr: string }>;

export class HarnessError extends Error {}

export function projectName(directory: string): string;
export function productStack(): Stack;
export function gatesStack(ports?: { port: string; dbPort: string }): Stack;
export function checkNode(version?: string): void;
export function checkDocker(execute?: Capture): Promise<void>;
export function checkPort(stack: Stack, execute?: Capture): Promise<void>;
export function findFailedServices(
  stack: Stack,
  services: string[],
  execute?: Capture,
): Promise<{ service: string; status: string }[]>;
export function captureLines(command: string, args: string[]): Promise<string[]>;
export function compose(stack: Stack, args: string[], dockerOptions?: string[]): Promise<number>;
export function startStack(stack: Stack): Promise<void>;
export function stopStack(stack: Stack, options?: { wipeData?: boolean }): Promise<{ running: boolean; data: boolean }>;
