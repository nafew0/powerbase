import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { Avatar, Card, Chip, Countdown } from '@/ui';
import { buyerStatus, providerStatus, type BuyerRequest, type ProviderRequest, type RequestBase } from './requests';

export const day = (value: string) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** League, area and date, the same on the card and on the request's own page. */
export function RequestFacts({ request }: { request: RequestBase }) {
    return (
        <div className="flex flex-wrap items-center gap-2">
            <Chip league={request.league}>{request.league}</Chip>
            <Chip icon={<MapPin className="h-3.5 w-3.5" />}>{request.area}</Chip>
            <span className="text-xs text-pb-muted">Sent {day(request.created_at)}</span>
        </div>
    );
}

function CardFrame({ request, eyebrow, children }: { request: RequestBase; eyebrow?: ReactNode; children: ReactNode }) {
    return (
        // The title's link covers the card, so screen readers hear one short link.
        <Card interactive className={`relative space-y-3 ${request.status === 'closed' ? 'bg-transparent' : ''}`}>
            {eyebrow}
            <h2 className="font-sans text-lg font-semibold text-pb-text">
                <Link to={`/requests/${request.id}`} className="after:absolute after:inset-0 after:rounded-2xl">{request.trade}</Link>
            </h2>
            <RequestFacts request={request} />
            <p className="line-clamp-2 break-words text-sm text-pb-text">{request.details}</p>
            {children}
        </Card>
    );
}

export function BuyerCard({ request }: { request: BuyerRequest }) {
    const people = request.interested.slice(0, 4);
    return (
        <CardFrame request={request}>
            <div className="flex flex-wrap items-center gap-3">
                {request.with_holder && <Countdown endsAt={request.opens_at} />}
                {people.length > 0 && (
                    <span className="flex -space-x-2" aria-hidden="true">
                        {people.map(person => <Avatar key={person.user_id} name={person.display_name} src={person.avatar_url} size={32} className="rounded-full ring-2 ring-pb-surface" />)}
                    </span>
                )}
                <span className="min-w-0 text-sm text-pb-muted">{buyerStatus(request)}</span>
            </div>
            {request.recommendation && request.status === 'open' && (
                <p className="text-sm text-pb-accent-text">{request.recommendation.recommended_by ?? 'An admin'} recommends {request.recommendation.display_name}</p>
            )}
            {request.follow_up && <p className="text-sm font-medium text-pb-accent-text">Have you talked to anyone? Tap to answer.</p>}
        </CardFrame>
    );
}

export function ProviderCard({ request }: { request: ProviderRequest }) {
    return (
        <CardFrame request={request} eyebrow={(
            <p className="flex items-center gap-2 text-sm text-pb-muted">
                <Avatar name={request.buyer.display_name} src={request.buyer.avatar_url} size={28} />
                <span className="min-w-0 truncate"><span className="text-pb-text">{request.buyer.display_name}</span> is looking for</span>
            </p>
        )}>
            <div className="flex flex-wrap items-center gap-3">
                {request.with_holder && <Countdown endsAt={request.opens_at} />}
                <span className={`min-w-0 text-sm ${request.my_interest && request.status === 'open' ? 'text-pb-accent-text' : 'text-pb-muted'}`}>{providerStatus(request)}</span>
            </div>
        </CardFrame>
    );
}
