import type { ConfigContext, ExpoConfig } from 'expo/config';

// Three versions that can sit side by side on one phone (docs/MOBILE_PLAN.md, M0).
// The IDs are temporary: Nafew picks the real domain before the first store
// upload, and they can never change after release.
const VARIANTS = {
    development: { name: 'PowerBase Dev', id: 'com.powerbase.temporary.dev', scheme: 'powerbase-dev' },
    preview: { name: 'PowerBase Preview', id: 'com.powerbase.temporary.preview', scheme: 'powerbase-preview' },
    production: { name: 'PowerBase', id: 'com.powerbase.temporary', scheme: 'powerbase' },
} as const;

export default ({ config }: ConfigContext): ExpoConfig => {
    const key = (process.env.APP_VARIANT ?? 'development') as keyof typeof VARIANTS;
    const variant = VARIANTS[key];
    if (!variant) throw new Error(`Unknown APP_VARIANT "${key}". Use development, preview or production.`);
    return {
        ...config,
        name: variant.name,
        slug: config.slug ?? 'powerbase',
        scheme: variant.scheme,
        ios: { ...config.ios, bundleIdentifier: variant.id },
        android: { ...config.android, package: variant.id },
        extra: { ...config.extra, variant: key },
    };
};
