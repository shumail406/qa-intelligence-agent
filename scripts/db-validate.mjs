import { spawnSync } from 'node:child_process';

function run(args, env) {
  const result = spawnSync('npx', args, {
    stdio: 'inherit',
    env: { ...process.env, ...env },
    shell: false,
  });
  return result.status ?? 1;
}

const sqliteStatus = run(
  ['prisma', 'validate', '--schema', 'prisma/schema.sqlite.prisma'],
  { DATABASE_URL: 'file:./dev.db' },
);
if (sqliteStatus !== 0) process.exit(sqliteStatus);

const postgresStatus = run(
  ['prisma', 'validate', '--schema', 'prisma/schema.prisma'],
  {
    DATABASE_URL:
      'postgresql://user:password@localhost:5432/placeholder?schema=public',
  },
);
process.exit(postgresStatus);
