import { useId, useState } from 'react';
import { Button, Modal } from '@/ui';
import { saveContactMethods, toMessengerLink, toWhatsApp, type BusinessProfile } from './business';

export default function ContactEditor({ profile, onClose, onSaved }: { profile: BusinessProfile; onClose: () => void; onSaved: () => void }) {
    const id = useId();
    const [value, setValue] = useState({
        phone: profile.contacts?.phone ?? '', email: profile.contacts?.email ?? '',
        whatsapp: profile.contacts?.whatsapp ?? '', messenger: profile.contacts?.messenger ?? '',
    });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const fields = [
        { key: 'phone', label: 'Phone', type: 'tel', placeholder: '(305) 555-0134', max: 25 },
        { key: 'email', label: 'Email', type: 'email', placeholder: 'you@example.com', max: 254 },
        { key: 'whatsapp', label: 'WhatsApp, with the country code', type: 'tel', placeholder: '+1 305 555 0134', max: 25 },
        { key: 'messenger', label: 'Messenger name or link', type: 'text', placeholder: 'your.name', max: 200 },
    ] as const;
    async function save() {
        const whatsapp = toWhatsApp(value.whatsapp);
        const messenger = toMessengerLink(value.messenger);
        if (value.phone.trim() && !/^[+(]?[0-9][0-9 ().-]{5,23}$/.test(value.phone.trim())) return setError('Enter a phone number with digits, like (305) 555-0134.');
        if (whatsapp === null) return setError('Start your WhatsApp number with + and the country code.');
        if (messenger === null) return setError('Enter your Messenger name, or a link that starts with m.me.');
        setBusy(true); setError('');
        try {
            await saveContactMethods({ phone: value.phone, email: value.email, whatsapp, messenger });
            onSaved();
        } catch (e) {
            setError((e as Error).message);
            setBusy(false);
        }
    }
    return (
        <Modal open onClose={onClose} title="Contact methods" footer={<>
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" form={`${id}-form`} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
            <form id={`${id}-form`} className="space-y-4" onSubmit={e => { e.preventDefault(); void save(); }}>
                <p className="text-sm text-pb-muted">
                    {profile.intent === 'find' || !profile.intent
                        ? 'Only you can see these while you look for services. Other members reach you by chat.'
                        : 'Approved members see these on your profile. Leave empty what you do not want to share.'}
                </p>
                {fields.map(field => (
                    <div key={field.key}>
                        <label className="label" htmlFor={`${id}-${field.key}`}>{field.label}</label>
                        <input id={`${id}-${field.key}`} type={field.type} className="input min-h-11" maxLength={field.max} placeholder={field.placeholder}
                            autoCapitalize="none" value={value[field.key]} onChange={e => setValue(current => ({ ...current, [field.key]: e.target.value }))} />
                    </div>
                ))}
                {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            </form>
        </Modal>
    );
}
