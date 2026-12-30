import { Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/ui';

const STEPS = [
    { title: 'The badge holder first', text: 'For 24 hours only the badge holder for that trade in that league sees it.' },
    { title: 'Then everyone who fits', text: 'It opens to members with that trade who work in that area.' },
    { title: 'You choose', text: 'They answer with a short note. They never see your phone or email.' },
];

/** What happens to a request, beside the form and the lists on wide screens. */
export default function RequestsRail() {
    return (
        <>
            <Card className="space-y-4">
                <h2 className="text-lg text-pb-text">How a request works</h2>
                <ol className="space-y-3">
                    {STEPS.map((step, index) => (
                        <li key={step.title} className="flex gap-3">
                            <span className="w-6 shrink-0 font-display text-xl text-pb-accent-text num">{index + 1}</span>
                            <span className="text-sm"><span className="block font-medium text-pb-text">{step.title}</span><span className="text-pb-muted">{step.text}</span></span>
                        </li>
                    ))}
                </ol>
            </Card>
            <Card className="space-y-3">
                <h2 className="text-lg text-pb-text">Know who you need?</h2>
                <p className="text-sm text-pb-muted">Find a member by trade and area, and write to them.</p>
                <Link to="/directory" className="btn-secondary min-h-11 w-full"><Users className="h-4 w-4" aria-hidden="true" />Directory</Link>
            </Card>
        </>
    );
}
