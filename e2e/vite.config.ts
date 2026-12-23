import { mergeConfig, type ConfigEnv, type UserConfig } from 'vite';
import base from '../vite.config';

// The real build, except that .env.local is not read: the variables come from
// e2e/release.env and scripts/dev/e2e.sh, so every developer tests the same app.
export default (env: ConfigEnv): UserConfig =>
    mergeConfig((base as (env: ConfigEnv) => UserConfig)(env), { envDir: 'e2e/no-env-files' });
