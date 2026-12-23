import type { ContactMethods } from '@/api/business';
import { Mail, MessageCircle, Phone, type LucideIcon } from '@/ui/icons';

/** The ways a member can be reached outside PowerBase, each as a link the phone opens. */
export function waysToReach(contacts: ContactMethods | null | undefined): { label: string; icon: LucideIcon; href: string }[] {
    if (!contacts) return [];
    return [
        ...(contacts.phone ? [{ label: 'Call', icon: Phone, href: `tel:${contacts.phone.replace(/[^\d+]/g, '')}` }] : []),
        ...(contacts.email ? [{ label: 'Email', icon: Mail, href: `mailto:${contacts.email}` }] : []),
        ...(contacts.whatsapp ? [{ label: 'WhatsApp', icon: MessageCircle, href: `https://wa.me/${contacts.whatsapp.slice(1)}` }] : []),
        ...(contacts.messenger ? [{ label: 'Messenger', icon: MessageCircle, href: contacts.messenger }] : []),
    ];
}
