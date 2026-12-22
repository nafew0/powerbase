import { PB_FEATURES } from '@/config/features';
import { useState, useRef } from 'react';
import { useSiteSettings } from '@/contexts/SiteSettingsContext';
import {
    Save,
    Upload,
    Palette,
    Type,
    Image,
    Globe,
    Loader2,
    Check,
    X,
    Puzzle,
    Radio,
    Key,
    Lightbulb,
    Rocket,
} from 'lucide-react';
import type { FeatureAccess } from '@/contexts/SiteSettingsContext';

const BRAND_COLOR: boolean = false;
const COLOR_PRESETS = [
    { name: 'Sky Blue', value: '#0ea5e9' },
    { name: 'Indigo', value: '#6366f1' },
    { name: 'Emerald', value: '#10b981' },
    { name: 'Rose', value: '#f43f5e' },
    { name: 'Amber', value: '#f59e0b' },
    { name: 'Purple', value: '#8b5cf6' },
    { name: 'Teal', value: '#14b8a6' },
    { name: 'Orange', value: '#f97316' },
    { name: 'Cyan', value: '#06b6d4' },
    { name: 'Slate', value: '#64748b' },
];

export default function AdminSiteSettings() {
    const { settings, updateSettings, uploadBrandingAsset } = useSiteSettings();
    const [form, setForm] = useState(settings);
    const [isSaving, setIsSaving] = useState(false);
    const [isUploading, setIsUploading] = useState<string | null>(null);
    const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const logoRef = useRef<HTMLInputElement>(null);
    const logoDarkRef = useRef<HTMLInputElement>(null);
    const faviconRef = useRef<HTMLInputElement>(null);

    const handleSave = async () => {
        setIsSaving(true);
        setMessage(null);
        try {
            await updateSettings({
                site_name: form.site_name,
                site_tagline: form.site_tagline,
                site_description: form.site_description,
                primary_color: form.primary_color,
                support_email: form.support_email,
                support_url: form.support_url,
                ...(PB_FEATURES.liveRoom && { feature_live_room: form.feature_live_room }),
                ...(PB_FEATURES.activations && { feature_activations: form.feature_activations }),
                ...(PB_FEATURES.roadmap && { feature_roadmap: form.feature_roadmap }),
                ...(PB_FEATURES.showcase && { feature_showcase: form.feature_showcase }),
            });
            setMessage({ type: 'success', text: 'Saved.' });
        } catch (err) {
            setMessage({ type: 'error', text: err instanceof Error ? err.message : 'The settings were not saved.' });
        } finally {
            setIsSaving(false);
        }
    };

    const handleUpload = async (file: File, type: 'logo' | 'logo_dark' | 'favicon') => {
        setIsUploading(type);
        setMessage(null);
        try {
            const url = await uploadBrandingAsset(file, type);
            const key = type === 'logo' ? 'logo_url' : type === 'logo_dark' ? 'logo_dark_url' : 'favicon_url';
            setForm(prev => ({ ...prev, [key]: url }));
            setMessage({ type: 'success', text: `${type === 'favicon' ? 'Favicon' : 'Logo'} uploaded!` });
        } catch (err) {
            setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Upload failed' });
        } finally {
            setIsUploading(null);
        }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'logo' | 'logo_dark' | 'favicon') => {
        const file = e.target.files?.[0];
        if (file) handleUpload(file, type);
        e.target.value = '';
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl text-pb-text">Site settings</h1>
                    <p className="text-sm text-pb-muted mt-1">
                        The name, logo and support address people see.
                    </p>
                </div>
                <button
                    onClick={handleSave}
                    disabled={isSaving}
                    className="btn-primary min-h-11"
                >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Save
                </button>
            </div>

            {/* Status message */}
            {message && (
                <div className={`flex items-center gap-2 p-3 rounded-lg text-sm ${
                    message.type === 'success'
                        ? 'border border-success/40 bg-success/15 text-pb-text'
                        : 'border border-danger/40 bg-danger/15 text-pb-text'
                }`}>
                    {message.type === 'success' ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
                    {message.text}
                </div>
            )}

            {/* Site Identity */}
            <div className="card p-6">
                <div className="flex items-center gap-2 mb-4">
                    <Type className="w-5 h-5 text-pb-accent-text" />
                    <h2 className="text-lg font-semibold text-pb-text">Name</h2>
                </div>

                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-pb-text mb-1">
                            Name
                        </label>
                        <input
 aria-label="Name"
                            type="text"
                            value={form.site_name}
                            onChange={e => setForm(prev => ({ ...prev, site_name: e.target.value }))}
                            className="input"
                            placeholder="My Community"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-pb-text mb-1">
                            Tagline
                        </label>
                        <input
 aria-label="Tagline"
                            type="text"
                            value={form.site_tagline}
                            onChange={e => setForm(prev => ({ ...prev, site_tagline: e.target.value }))}
                            className="input"
                            placeholder="Learn, Build, Grow Together"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-pb-text mb-1">
                            Description
                        </label>
                        <textarea
 aria-label="Description"
                            value={form.site_description}
                            onChange={e => setForm(prev => ({ ...prev, site_description: e.target.value }))}
                            rows={2}
                            className="input resize-none"
                            placeholder="A community platform for learning and growing together."
                        />
                    </div>
                </div>
            </div>

            {/* Logos */}
            <div className="card p-6">
                <div className="flex items-center gap-2 mb-4">
                    <Image className="w-5 h-5 text-pb-accent-text" />
                    <h2 className="text-lg font-semibold text-pb-text">Logos</h2>
                </div>

                <div className="grid md:grid-cols-3 gap-6">
                    {/* Light Logo */}
                    <div>
                        <label className="block text-sm font-medium text-pb-text mb-2">
                            Logo on Day
                        </label>
                        <div className="border-2 border-dashed border-pb-border rounded-lg p-4 text-center">
                            {form.logo_url ? (
                                <img src={form.logo_url} alt="Logo" className="h-16 mx-auto mb-2 object-contain" />
                            ) : (
                                <div className="h-16 flex items-center justify-center text-pb-muted">
                                    <Image className="w-8 h-8" />
                                </div>
                            )}
                            <input ref={logoRef} type="file" accept="image/*" className="hidden" onChange={e => handleFileSelect(e, 'logo')} />
                            <button
                                onClick={() => logoRef.current?.click()}
                                disabled={isUploading === 'logo'}
                                className="btn-secondary min-h-11"
                            >
                                {isUploading === 'logo' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                                Upload
                            </button>
                        </div>
                    </div>

                    {/* Dark Logo */}
                    <div>
                        <label className="block text-sm font-medium text-pb-text mb-2">
                            Logo on Night
                        </label>
                        <div className="border-2 border-dashed border-pb-border rounded-lg p-4 text-center bg-surface-900">
                            {form.logo_dark_url ? (
                                <img src={form.logo_dark_url} alt="Logo on Night" className="h-16 mx-auto mb-2 object-contain" />
                            ) : (
                                <div className="h-16 flex items-center justify-center text-pb-muted">
                                    <Image className="w-8 h-8" />
                                </div>
                            )}
                            <input ref={logoDarkRef} type="file" accept="image/*" className="hidden" onChange={e => handleFileSelect(e, 'logo_dark')} />
                            <button
                                onClick={() => logoDarkRef.current?.click()}
                                disabled={isUploading === 'logo_dark'}
                                className="inline-flex min-h-11 items-center gap-1.5 px-3 text-xs bg-surface-700 text-surface-200 rounded-xl transition-colors disabled:opacity-50"
                            >
                                {isUploading === 'logo_dark' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                                Upload
                            </button>
                        </div>
                    </div>

                    {/* Favicon */}
                    <div>
                        <label className="block text-sm font-medium text-pb-text mb-2">
                            Browser icon
                        </label>
                        <div className="border-2 border-dashed border-pb-border rounded-lg p-4 text-center">
                            {form.favicon_url ? (
                                <img src={form.favicon_url} alt="Favicon" className="h-16 w-16 mx-auto mb-2 object-contain" />
                            ) : (
                                <div className="h-16 flex items-center justify-center text-pb-muted">
                                    <Globe className="w-8 h-8" />
                                </div>
                            )}
                            <input ref={faviconRef} type="file" accept="image/png,image/x-icon,image/svg+xml" className="hidden" onChange={e => handleFileSelect(e, 'favicon')} />
                            <button
                                onClick={() => faviconRef.current?.click()}
                                disabled={isUploading === 'favicon'}
                                className="btn-secondary min-h-11"
                            >
                                {isUploading === 'favicon' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                                Upload
                            </button>
                        </div>
                        <p className="text-xs text-pb-muted mt-1">A PNG of 32 × 32 or 64 × 64 pixels.</p>
                    </div>
                </div>
            </div>

            {/* Roost's colour picker. PowerBase's colours are the HONEST tokens in
                src/index.css, so a choice here would change nothing: hidden, code kept. */}
            {BRAND_COLOR && <div className="card p-6">
                <div className="flex items-center gap-2 mb-4">
                    <Palette className="w-5 h-5 text-pb-accent-text" />
                    <h2 className="text-lg font-semibold text-pb-text">Brand Color</h2>
                </div>

                <div className="space-y-4">
                    {/* Color presets */}
                    <div>
                        <label className="block text-sm font-medium text-pb-text mb-2">
                            Presets
                        </label>
                        <div className="flex flex-wrap gap-2">
                            {COLOR_PRESETS.map(preset => (
                                <button
                                    key={preset.value}
                                    onClick={() => setForm(prev => ({ ...prev, primary_color: preset.value }))}
                                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                                        form.primary_color === preset.value
                                            ? 'border-pb-border ring-2 ring-offset-2 ring-pb-border'
                                            : 'border-pb-border hover:border-pb-border'
                                    }`}
                                    title={preset.name}
                                >
                                    <span
                                        className="w-4 h-4 rounded-full border border-pb-accent/40"
                                        style={{ backgroundColor: preset.value }}
                                    />
                                    {preset.name}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Custom color */}
                    <div className="flex items-center gap-3">
                        <label className="text-sm font-medium text-pb-text">
                            Custom
                        </label>
                        <input
 aria-label="Custom"
                            type="color"
                            value={form.primary_color}
                            onChange={e => setForm(prev => ({ ...prev, primary_color: e.target.value }))}
                            className="w-10 h-10 rounded-lg cursor-pointer border border-pb-border"
                        />
                        <input
                            type="text"
                            value={form.primary_color}
                            onChange={e => {
                                const val = e.target.value;
                                if (val.match(/^#[0-9a-fA-F]{0,6}$/)) {
                                    setForm(prev => ({ ...prev, primary_color: val }));
                                }
                            }}
                            className="w-28 px-3 py-2 bg-pb-surface border border-pb-border rounded-lg text-sm font-mono"
                            placeholder="#0ea5e9"
                        />
                        {/* Preview */}
                        <div className="flex items-center gap-2 ml-4">
                            <span className="text-xs text-pb-muted">Preview:</span>
                            <button
                                className="px-4 py-1.5 rounded-lg text-white text-xs font-medium"
                                style={{ backgroundColor: form.primary_color }}
                            >
                                Button
                            </button>
                            <span
                                className="text-sm font-medium"
                                style={{ color: form.primary_color }}
                            >
                                Link text
                            </span>
                        </div>
                    </div>
                </div>
            </div>}

            {/* Support */}
            <div className="card p-6">
                <div className="flex items-center gap-2 mb-4">
                    <Globe className="w-5 h-5 text-pb-accent-text" />
                    <h2 className="text-lg font-semibold text-pb-text">Support</h2>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-pb-text mb-1">
                            Support email
                        </label>
                        <input
 aria-label="Support email"
                            type="email"
                            value={form.support_email}
                            onChange={e => setForm(prev => ({ ...prev, support_email: e.target.value }))}
                            className="input"
                            placeholder="support@example.com"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-pb-text mb-1">
                            Support page
                        </label>
                        <input
 aria-label="Support page"
                            type="url"
                            value={form.support_url}
                            onChange={e => setForm(prev => ({ ...prev, support_url: e.target.value }))}
                            className="input"
                            placeholder="https://support.example.com"
                        />
                    </div>
                </div>
            </div>

            {/* Feature Modules */}
            {(PB_FEATURES.liveRoom || PB_FEATURES.activations || PB_FEATURES.roadmap || PB_FEATURES.showcase) && (
            <div className="card p-6">
                <div className="flex items-center gap-2 mb-4">
                    <Puzzle className="w-5 h-5 text-pb-accent-text" />
                    <h2 className="text-lg font-semibold text-pb-text">Feature Modules</h2>
                </div>
                <p className="text-sm text-pb-muted mb-4">
                    Enable or disable features and control who can access them.
                </p>

                <div className="space-y-3">
                    {([
                        { enabled: PB_FEATURES.liveRoom, key: 'feature_live_room' as const, name: 'Live Room', description: 'Live streaming sessions with chat', icon: Radio },
                        { enabled: PB_FEATURES.activations, key: 'feature_activations' as const, name: 'Activations', description: 'Product activation and license management', icon: Key },
                        { enabled: PB_FEATURES.roadmap, key: 'feature_roadmap' as const, name: 'Roadmap & Issues', description: 'Feature requests and bug reports from users', icon: Lightbulb },
                        { enabled: PB_FEATURES.showcase, key: 'feature_showcase' as const, name: 'Showcase', description: 'Member project gallery with reviews and voting', icon: Rocket },
                    ]).filter(feature => feature.enabled).map(feature => {
                        const Icon = feature.icon;
                        const value = (form[feature.key] || 'all') as FeatureAccess;
                        return (
                            <div key={feature.key} className="flex items-center justify-between p-3 bg-pb-raised/50 rounded-lg">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-pb-surface rounded-lg">
                                        <Icon className="w-4 h-4 text-pb-muted" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-pb-text">{feature.name}</p>
                                        <p className="text-xs text-pb-muted">{feature.description}</p>
                                    </div>
                                </div>
                                <select
                                    value={value}
                                    onChange={e => setForm(prev => ({ ...prev, [feature.key]: e.target.value as FeatureAccess }))}
                                    className="px-3 py-1.5 bg-pb-surface border border-pb-border rounded-lg text-sm focus:ring-2 focus:ring-pb-accent focus:border-transparent"
                                >
                                    <option value="all">Everyone</option>
                                    {PB_FEATURES.payments && <option value="premium_only">Premium Only</option>}
                                    <option value="disabled">Disabled</option>
                                </select>
                            </div>
                        );
                    })}
                </div>
            </div>)}
        </div>
    );
}
