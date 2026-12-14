import fs from 'node:fs';
import { seedPath } from './config';
import { ApiError } from './errors';

export interface AnalyticalQuery {
  id: number;
  section: number;
  sectionTitle: string;
  title: string;
  businessQuestion: string;
  concepts: string[];
  sql: string;
  isQualityCheck: boolean;
}
export const sections = [
  'Get to Know the Data', 'Players & Payroll', 'Teams & Match Results', 'Organization & Money', 'Data Quality Checks'
];

/** Extract statements verbatim from the bundled reference; never accept client SQL. */
export function parseQueries(source: string): AnalyticalQuery[] {
  const starts = [...source.matchAll(/^-- Query (\d+):\s*(.+)\r?$/gm)];
  const queries = starts.map((match, index) => {
    const id = Number(match[1]);
    const block = source.slice(match.index! + match[0].length, starts[index + 1]?.index ?? source.length);
    const sqlStart = block.search(/^SELECT\b/m);
    const sqlEnd = block.indexOf(';', sqlStart);
    if (sqlStart < 0 || sqlEnd < 0) throw new Error(`Missing SQL statement for query ${id}.`);
    const statement = block.slice(sqlStart, sqlEnd + 1);
    const features = block.match(/^-- Features:\s*(.+)/m)?.[1].trim() ?? '';
    const section = id <= 6 ? 1 : id <= 13 ? 2 : id <= 19 ? 3 : id <= 25 ? 4 : 5;
    const concepts = new Set(features.split(',').map(f => f.trim()).filter(Boolean));
    for (const badge of ['INNER JOIN', 'LEFT JOIN', 'GROUP BY', 'HAVING', 'CASE', 'DATEDIFF', 'NOT EXISTS']) {
      if (statement.includes(badge)) concepts.add(badge);
    }
    if (/subquery/i.test(features)) concepts.add('Subquery');
    return { id, section, sectionTitle: sections[section - 1], title: match[2].trim(), businessQuestion: match[2].trim(), concepts: [...concepts], sql: statement, isQualityCheck: id >= 26 };
  });
  if (queries.length !== 27 || queries.some((q, i) => q.id !== i + 1)) throw new Error('The seed must contain queries 1–27 in order.');
  return queries;
}

export const analyticalQueries = parseQueries(fs.readFileSync(seedPath, 'utf8'));
export function getAnalyticalQuery(id: number) {
  const item = analyticalQueries.find(q => q.id === id);
  if (!item) throw new ApiError(404, 'QUERY_NOT_FOUND', 'Select a query numbered 1 through 27.');
  return item;
}
