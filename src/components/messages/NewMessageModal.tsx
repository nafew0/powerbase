import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PB_FEATURES } from '@/config/features';
import { listSavedContacts } from '@/features/profile-business/business';
import { Modal } from '@/ui';
import UserSearchInput, { type FoundMember } from './UserSearchInput';

/** Whom to write to: the saved contacts first, everyone else by name. */
export default function NewMessageModal({ isOpen, onClose, onUserSelect }: { isOpen: boolean; onClose: () => void; onUserSelect: (user: FoundMember) => void }) {
    const [saved, setSaved] = useState<FoundMember[]>([]);
    useEffect(() => {
        if (!isOpen || !PB_FEATURES.contacts) return;
        let active = true;
        void listSavedContacts().then(rows => { if (active) setSaved(rows.map(row => ({ id: row.user_id, username: row.username, display_name: row.display_name, avatar_url: row.avatar_url }))); }).catch(() => undefined);
        return () => { active = false; };
    }, [isOpen]);
    return (
        <Modal open={isOpen} onClose={onClose} title="New message">
            <UserSearchInput suggestions={{ title: 'Saved contacts', members: saved }} onUserSelect={member => { onClose(); onUserSelect(member); }} />
            {PB_FEATURES.directory && <p className="mt-4 text-sm text-pb-muted">Looking for a service? <Link to="/directory" onClick={onClose} className="text-pb-accent-text underline underline-offset-2">Open the directory</Link></p>}
        </Modal>
    );
}
