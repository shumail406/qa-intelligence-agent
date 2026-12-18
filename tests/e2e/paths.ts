import path from 'node:path';

export const AUTH_DIR = path.join(process.cwd(), 'tests/e2e/.auth');
export const STATE_PATH = path.join(AUTH_DIR, 'state.json');
export const CREDENTIALS_PATH = path.join(AUTH_DIR, 'credentials.json');
export const WORKSPACE_PATH = path.join(AUTH_DIR, 'workspace.json');
