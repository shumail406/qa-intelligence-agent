import { readFileSync } from 'node:fs';

const strip = (path) =>
  readFileSync(path, 'utf8').replace(/datasource db \{[\s\S]*?\}/, '');

const pg = strip('prisma/schema.prisma');
const sqlite = strip('prisma/schema.sqlite.prisma');

if (pg !== sqlite) {
  console.error(
    '[schemas:diff] drift between prisma/schema.prisma and prisma/schema.sqlite.prisma outside the datasource block',
  );
  process.exit(1);
}
console.log('[schemas:diff] schemas in sync');
