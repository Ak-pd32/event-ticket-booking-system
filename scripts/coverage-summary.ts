import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const file = resolve('coverage/coverage-summary.json');
let summary = 'Coverage was not generated; inspect the test step for details.\n';
if (existsSync(file)) {
  const report = JSON.parse(readFileSync(file, 'utf8')) as {
    total: Record<string, { pct: number }>;
  };
  summary =
    '# Backend coverage\n\n| Metric | Coverage |\n| --- | --- |\n' +
    ['statements', 'branches', 'functions', 'lines']
      .map((metric) => `| ${metric} | ${report.total[metric]!.pct}% |`)
      .join('\n') +
    '\n';
}
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
else console.log(summary);
