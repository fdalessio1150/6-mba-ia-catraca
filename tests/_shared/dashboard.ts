import type { Page } from './browser.js';

const labels = ['Confirmados', 'Pendentes', 'Check-ins', 'Vagas disponíveis', 'Receita', 'Estornados'] as const;

/** The six numbers of R12, each as the text that the page shows. */
export type DashboardNumbers = Readonly<Record<(typeof labels)[number], string>>;

/** An event without any ticket, but for the seats left. */
export const noSales = {
  Confirmados: '0',
  Pendentes: '0',
  'Check-ins': '0',
  Receita: 'R$ 0,00',
  Estornados: '0',
} as const;

/**
 * The numbers of the "Painel" section of a page, or `undefined` if it has no such section. One with other labels, or in
 * another order, is an error, so that no test has to check them.
 */
export function dashboardNumbers(page: Page): DashboardNumbers | undefined {
  const section = /<section[^>]*aria-labelledby="dashboard-title"[^]*?<\/section>/.exec(page.html)?.[0];
  if (section === undefined) {
    return undefined;
  }
  const pairs = [...section.matchAll(/<dt>([^<]*)<\/dt>\s*<dd[^>]*>([^<]*)<\/dd>/g)].map(
    ([, label = '', value = '']) => [label, value] as const,
  );
  if (!section.includes('>Painel</h2>') || pairs.map(([label]) => label).join() !== labels.join()) {
    throw new Error(`The dashboard does not have its title and its six numbers, in order:\n${section}`);
  }
  return Object.fromEntries(pairs) as DashboardNumbers;
}
