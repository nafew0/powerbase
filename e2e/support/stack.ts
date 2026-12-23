// Where the tests run. scripts/dev/e2e.sh fills these in; nothing here has a default,
// so a test started by hand against some other place stops before it does anything.
function from(name: string): string {
    const value = process.env[name];
    if (!value) throw new Error(`${name} is missing. Start the browser tests with "npm run test:e2e:local" (docs/TESTING.md).`);
    return value;
}

export const STACK = {
    name: from('E2E_STACK'),
    web: from('E2E_WEB_URL'),
    passwordWeb: from('E2E_PASSWORD_WEB_URL'),
    api: from('E2E_API_URL'),
    supabase: from('E2E_SUPABASE_URL'),
    mail: from('E2E_MAIL_URL'),
    key: from('E2E_KEY'),
    secret: from('E2E_SECRET'),
    database: from('E2E_DB_CONTAINER'),
    run: from('E2E_RUN'),
};

// The tests write to the database without asking, so it has to be one of the two test stacks on this Mac.
for (const url of [STACK.web, STACK.passwordWeb, STACK.api, STACK.supabase, STACK.mail]) {
    if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) throw new Error(`${url} is not on this computer. The browser tests only run locally.`);
}
if (!/^supabase_db_powerbase-(alt|opus)$/.test(STACK.database) || !/:5[56]321$/.test(STACK.supabase)) {
    throw new Error('The browser tests only use the alt and opus stacks (scripts/dev/alt-supabase.sh), never the default one.');
}
