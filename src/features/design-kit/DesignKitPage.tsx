import { useState, type ReactNode } from 'react';
import { Briefcase, MapPin, Volume2, VolumeX } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import {
    Avatar,
    Badge,
    Button,
    Card,
    Chip,
    Countdown,
    EmptyState,
    Logo,
    Modal,
    ProgressBar,
    ProgressRing,
    Skeleton,
    StatCounter,
    StreakFlame,
    Tabs,
    type BadgeKind,
} from '@/ui';
import { ACHIEVEMENT_COPY, originOf, playSound, useRewardContext, type SoundName } from '@/game';

// Development-only page (P1): every component and every celebration, for
// building and checking screens against docs/DESIGN.md. Not shipped.

function Section({ title, eyebrow, children }: { title: string; eyebrow: string; children: ReactNode }) {
    return (
        <section className="space-y-4">
            <div>
                <p className="eyebrow">{eyebrow}</p>
                <h2 className="mt-1 text-2xl font-medium text-pb-text">{title}</h2>
            </div>
            {children}
        </section>
    );
}

const PALETTE = [
    ['bg-honest-void', 'void'],
    ['bg-honest-void-2', 'void-2'],
    ['bg-honest-void-3', 'void-3'],
    ['bg-honest-starlight', 'starlight'],
    ['bg-honest-silver', 'silver'],
    ['bg-honest-gold', 'gold'],
    ['bg-honest-gold-deep', 'gold-deep'],
    ['bg-honest-gold-frontier', 'gold-frontier'],
    ['bg-honest-nebula-glow', 'nebula-glow'],
    ['bg-honest-nebula-haze', 'nebula-haze'],
    ['bg-honest-nebula-tint', 'nebula-tint'],
    ['bg-honest-nebula-teal', 'nebula-teal'],
    ['bg-honest-nebula-rose', 'nebula-rose'],
    ['bg-honest-amber', 'amber'],
    ['bg-success', 'success'],
    ['bg-warning', 'warning'],
    ['bg-danger', 'danger'],
] as const;

const ROLES = [
    ['bg-pb-bg', 'pb-bg'],
    ['bg-pb-surface', 'pb-surface'],
    ['bg-pb-raised', 'pb-raised'],
    ['bg-pb-border', 'pb-border'],
    ['bg-pb-accent', 'pb-accent'],
    ['bg-pb-accent-text', 'pb-accent-text'],
    ['bg-pb-text', 'pb-text'],
    ['bg-pb-muted', 'pb-muted'],
] as const;

const BADGES: BadgeKind[] = ['gold', 'silver', 'bronze', 'streak', 'star', 'verified', 'invited', 'holder'];
const SOUNDS: SoundName[] = ['tap', 'coin', 'streak', 'milestone', 'fanfare', 'drumroll', 'unlock'];

const SAMPLE_PODIUM = [
    { rank: 1, name: 'Maya Torres', points: 164 },
    { rank: 2, name: 'Arif Rahman', points: 141 },
    { rank: 3, name: 'Lexi Mead', points: 122 },
    { rank: 4, name: 'Jordan Blake', points: 97 },
    { rank: 5, name: 'Sam Ortiz', points: 88 },
];

export default function DesignKitPage() {
    const { resolvedTheme, setTheme } = useTheme();
    const { celebrate, soundOn, setSoundOn } = useRewardContext();
    const [count, setCount] = useState(128);
    const [progress, setProgress] = useState(0.62);
    const [tab, setTab] = useState<'new' | 'mine' | 'forme'>('new');
    const [league, setLeague] = useState('SFLBL');
    const [modalOpen, setModalOpen] = useState(false);
    const [achievement, setAchievement] = useState<keyof typeof ACHIEVEMENT_COPY>('week_one_target');
    const [endsAt] = useState(() => new Date(Date.now() + 7 * 60 * 60 * 1000 + 25 * 60 * 1000));

    return (
        <div className="mx-auto max-w-5xl space-y-14 px-4 py-8 sm:px-6">
            <header className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <Logo size={44} tagline />
                    <p className="mt-4 max-w-xl text-pb-muted">
                        Every component and every reward moment, for building and checking screens against docs/DESIGN.md.
                        Development only.
                    </p>
                </div>
                <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}>
                        {resolvedTheme === 'dark' ? 'Show Day' : 'Show Night'}
                    </Button>
                    <Button variant="secondary" onClick={() => setSoundOn(!soundOn)}>
                        {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                        Sound {soundOn ? 'on' : 'off'}
                    </Button>
                </div>
            </header>

            <Section eyebrow="Game layer" title="Reward moments">
                <Card className="space-y-5">
                    <p className="text-sm text-pb-muted">
                        Tap anything once first: browsers only allow sound after a tap. Tier 1 coins fly into the points pill in the top bar.
                    </p>
                    <div className="flex flex-wrap gap-2">
                        <Button onClick={e => celebrate({ tier: 1, points: 3, origin: originOf(e.currentTarget) })}>Tier 1: comment +3</Button>
                        <Button onClick={e => celebrate({ tier: 1, points: 8, origin: originOf(e.currentTarget) })}>Tier 1: post +8</Button>
                        <Button
                            variant="secondary"
                            onClick={e => {
                                const origin = originOf(e.currentTarget);
                                celebrate({ tier: 1, points: 3, origin });
                                celebrate({ tier: 1, points: 3, origin });
                                celebrate({ tier: 1, points: 5, origin });
                            }}
                        >
                            Three quick ones (merge to +11)
                        </Button>
                        <Button onClick={() => celebrate({ tier: 2, streakDay: 4, points: 8 })}>Tier 2: day 4 streak</Button>
                        <Button onClick={e => celebrate({ tier: 3, title: 'Introduced yourself', detail: 'Welcome checklist · 3 of 6', origin: originOf(e.currentTarget) })}>
                            Tier 3: milestone
                        </Button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            className="input w-auto"
                            value={achievement}
                            onChange={e => setAchievement(e.target.value as keyof typeof ACHIEVEMENT_COPY)}
                            aria-label="Achievement"
                        >
                            {Object.entries(ACHIEVEMENT_COPY).map(([key, copy]) => (
                                <option key={key} value={key}>{copy.title}</option>
                            ))}
                        </select>
                        <Button
                            onClick={() => {
                                const copy = ACHIEVEMENT_COPY[achievement];
                                celebrate({ tier: 4, badge: copy.badge, title: copy.title, detail: copy.detail });
                            }}
                        >
                            Tier 4: achievement
                        </Button>
                        <Button
                            onClick={() => celebrate({
                                tier: 5,
                                weekLabel: 'Dec 14 – 20',
                                podium: SAMPLE_PODIUM,
                                me: { rank: 2, points: 141, badge: 'silver' },
                            })}
                        >
                            Tier 5: weekly ceremony
                        </Button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {SOUNDS.map(sound => (
                            <Button key={sound} variant="ghost" size="sm" onClick={() => playSound(sound)}>
                                ♪ {sound}
                            </Button>
                        ))}
                    </div>
                </Card>
            </Section>

            <Section eyebrow="Colour" title="HONEST palette and theme roles">
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                    {PALETTE.map(([cls, label]) => (
                        <div key={label} className="space-y-1">
                            <div className={`h-14 rounded-xl border border-pb-border ${cls}`} />
                            <p className="text-xs text-pb-muted">{label}</p>
                        </div>
                    ))}
                </div>
                <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
                    {ROLES.map(([cls, label]) => (
                        <div key={label} className="space-y-1">
                            <div className={`h-10 rounded-xl border border-pb-border ${cls}`} />
                            <p className="text-xs text-pb-muted">{label}</p>
                        </div>
                    ))}
                </div>
            </Section>

            <Section eyebrow="Type" title="Bodoni Moda, Inter, Archivo Narrow">
                <Card className="space-y-3">
                    <p className="font-display text-6xl font-medium text-gold-metal num">1,248</p>
                    <h1 className="text-4xl font-medium">Heading one in Bodoni</h1>
                    <h2 className="text-2xl font-medium">Heading two in Bodoni</h2>
                    <h3 className="text-lg font-semibold">Heading three in Inter</h3>
                    <p className="text-pb-text">Body text in Inter. Members find each other, do business, and earn points for every real post and comment.</p>
                    <p className="text-sm text-pb-muted">Small text for times and helper lines.</p>
                    <p className="eyebrow">Eyebrow label</p>
                    <a className="mention-link">A link in accent text</a>
                </Card>
            </Section>

            <Section eyebrow="Controls" title="Buttons, chips and tabs">
                <div className="flex flex-wrap items-center gap-2">
                    <Button>Primary</Button>
                    <Button variant="secondary">Secondary</Button>
                    <Button variant="ghost">Ghost</Button>
                    <Button variant="danger">Danger</Button>
                    <Button size="sm">Small</Button>
                    <Button size="lg">Large</Button>
                    <Button disabled>Disabled</Button>
                </div>
                <div className="flex flex-wrap gap-2">
                    {['ESMG', 'SFLBL', 'DFWBL', 'MIBL'].map(code => (
                        <Chip key={code} league={code} selected={league === code} onClick={() => setLeague(code)}>
                            {code}
                        </Chip>
                    ))}
                    <Chip icon={<Briefcase className="h-3.5 w-3.5" />}>Videographer</Chip>
                    <Chip icon={<MapPin className="h-3.5 w-3.5" />}>Miami</Chip>
                </div>
                <Tabs
                    value={tab}
                    onChange={setTab}
                    tabs={[
                        { value: 'new', label: 'New' },
                        { value: 'mine', label: 'Mine', count: 2 },
                        { value: 'forme', label: 'For me', count: 5 },
                    ]}
                />
                <div>
                    <Button variant="secondary" onClick={() => setModalOpen(true)}>Open modal</Button>
                    <Modal
                        open={modalOpen}
                        onClose={() => setModalOpen(false)}
                        title="Ask for a service"
                        footer={
                            <>
                                <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
                                <Button onClick={() => setModalOpen(false)}>Send request</Button>
                            </>
                        }
                    >
                        <label className="label" htmlFor="dk-need">What do you need?</label>
                        <textarea id="dk-need" className="input min-h-[96px]" placeholder="A videographer for a café opening in Miami…" />
                    </Modal>
                </div>
            </Section>

            <Section eyebrow="Identity" title="Avatars and badges">
                <div className="flex flex-wrap items-end gap-5">
                    <Avatar name="Maya Torres" size={56} tier="gold" marks={['verified']} online />
                    <Avatar name="Arif Rahman" size={56} tier="silver" marks={['holder']} />
                    <Avatar name="Lexi Mead" size={56} tier="bronze" marks={['invited']} />
                    <Avatar name="New Member" size={56} />
                </div>
                <div className="flex flex-wrap items-center gap-4">
                    {BADGES.map(kind => (
                        <div key={kind} className="flex flex-col items-center gap-1">
                            <Badge kind={kind} size={56} />
                            <span className="text-xs text-pb-muted">{kind}</span>
                        </div>
                    ))}
                    <div className="flex flex-col items-center gap-1">
                        <Badge kind="gold" size={56} locked />
                        <span className="text-xs text-pb-muted">locked</span>
                    </div>
                </div>
            </Section>

            <Section eyebrow="Progress" title="Counters, progress, streaks, countdown">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Card className="space-y-4">
                        <div className="flex items-center gap-4">
                            <StatCounter value={count} metal className="font-display text-5xl" />
                            <div className="flex gap-2">
                                <Button size="sm" variant="secondary" onClick={() => setCount(c => c + 3)}>+3</Button>
                                <Button size="sm" variant="secondary" onClick={() => setCount(c => c + 47)}>+47</Button>
                            </div>
                        </div>
                        <ProgressBar value={progress} label="Full profile" celebrateAtFull />
                        <input
                            type="range"
                            min={0}
                            max={100}
                            value={Math.round(progress * 100)}
                            onChange={e => setProgress(Number(e.target.value) / 100)}
                            className="w-full accent-honest-gold"
                            aria-label="Progress"
                        />
                    </Card>
                    <Card className="flex flex-wrap items-center gap-6">
                        <ProgressRing value={progress} label="Week-one target" celebrateAtFull>
                            <span className="font-display text-2xl text-pb-text num">{Math.round(progress * 50)}</span>
                            <span className="text-xs text-pb-muted">of 50</span>
                        </ProgressRing>
                        <div className="flex items-end gap-4">
                            {[0, 3, 12, 30].map(days => (
                                <div key={days} className="flex flex-col items-center gap-1">
                                    <StreakFlame days={days} inactive={days === 0} size={32} />
                                    <span className="text-xs text-pb-muted num">{days}d</span>
                                </div>
                            ))}
                        </div>
                        <Countdown endsAt={endsAt} />
                    </Card>
                </div>
            </Section>

            <Section eyebrow="States" title="Empty and loading">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Card>
                        <EmptyState title="No requests yet. Ask for a service and the right people will see it." action={<Button>New request</Button>} />
                    </Card>
                    <Card className="space-y-3">
                        <div className="flex items-center gap-3">
                            <Skeleton className="h-12 w-12" rounded="rounded-full" />
                            <div className="flex-1 space-y-2">
                                <Skeleton className="h-4 w-1/2" />
                                <Skeleton className="h-3 w-1/3" />
                            </div>
                        </div>
                        <Skeleton className="h-24 w-full" rounded="rounded-2xl" />
                    </Card>
                </div>
            </Section>
        </div>
    );
}
