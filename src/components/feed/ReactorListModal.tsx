import { useCallback, useEffect, useState } from 'react';
import MemberLink from '@/features/moderation/MemberLink';
import { getReactors } from '@/services/reaction';
import type { ReactableType, ReactionCounts, ReactorInfo } from '@/services/reaction';
import type { ReactionType } from '@/types';
import { Avatar, Button, Chip, Modal, Skeleton } from '@/ui';
import { REACTIONS } from './reactions';

interface ReactorListModalProps {
    onClose: () => void;
    reactableType: ReactableType;
    reactableId: string;
    reactionCounts: ReactionCounts;
}

/** Who reacted, and with what. */
export default function ReactorListModal({ onClose, reactableType, reactableId, reactionCounts }: ReactorListModalProps) {
    const [reactors, setReactors] = useState<ReactorInfo[]>();
    const [failed, setFailed] = useState(false);
    const [only, setOnly] = useState<ReactionType>();

    const load = useCallback(async () => {
        setFailed(false);
        try { setReactors(await getReactors(reactableType, reactableId)); } catch { setFailed(true); }
    }, [reactableType, reactableId]);
    useEffect(() => { void load(); }, [load]);

    const kinds = REACTIONS.filter(({ type }) => reactionCounts[type] > 0);
    return (
        <Modal open onClose={onClose} title="Reactions">
            {kinds.length > 1 && (
                <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter by reaction">
                    <Chip className="min-h-11" selected={!only} onClick={() => setOnly(undefined)}>All <span className="num">{reactionCounts.total}</span></Chip>
                    {kinds.map(({ type, label, icon: Icon, color }) => (
                        <Chip key={type} className="min-h-11" title={label} selected={only === type} onClick={() => setOnly(type)} icon={<Icon className={`h-4 w-4 ${color}`} aria-hidden="true" />}>
                            <span className="sr-only">{label}</span><span className="num">{reactionCounts[type]}</span>
                        </Chip>
                    ))}
                </div>
            )}
            {failed ? <div className="space-y-3 text-sm text-pb-text"><p role="alert">The list did not load.</p><Button variant="secondary" onClick={() => void load()}>Try again</Button></div>
                : !reactors ? <div className="space-y-2" role="status" aria-label="Loading reactions">{[1, 2, 3].map(n => <Skeleton key={n} className="h-11 w-full" />)}</div>
                    : (
                        <ul className="-mx-2">
                            {reactors.filter(reactor => !only || reactor.reaction_type === only).map(reactor => {
                                const { icon: Icon, color, label } = REACTIONS.find(({ type }) => type === reactor.reaction_type)!;
                                return (
                                    <li key={reactor.user_id} onClick={onClose}>
                                        <MemberLink person={reactor.user} className="flex min-h-14 items-center gap-3 rounded-xl px-2 transition-colors hover:bg-pb-raised">
                                            <Avatar name={reactor.user.display_name} src={reactor.user.avatar_url} size={40} />
                                            <span className="min-w-0 flex-1 truncate text-sm font-medium text-pb-text">{reactor.user.display_name}</span>
                                            <Icon className={`h-5 w-5 shrink-0 ${color}`} role="img" aria-label={label} />
                                        </MemberLink>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
        </Modal>
    );
}
