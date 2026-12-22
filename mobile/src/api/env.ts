/** Settings built into the app (mobile/.env.example). Nothing here is secret. */
function required(name: string, value: string | undefined): string {
    if (!value) throw new Error(`${name} is missing. Copy mobile/.env.example to mobile/.env.local and restart Expo.`);
    return value.replace(/\/+$/, '');
}

export const ENV = {
    supabaseUrl: required('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL),
    supabaseKey: required('EXPO_PUBLIC_SUPABASE_KEY', process.env.EXPO_PUBLIC_SUPABASE_KEY),
    apiUrl: required('EXPO_PUBLIC_API_URL', process.env.EXPO_PUBLIC_API_URL),
};

/** Local databases only send mail to the test inbox. */
export const IS_LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)(:|$)/.test(ENV.supabaseUrl);
