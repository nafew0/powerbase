import { Fragment, type ReactNode } from 'react';
import { CalendarDays, GraduationCap, MessageSquare, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Card, Chip, Coin, Page, PageHead, ProgressBar, StreakFlame, Tick } from '@/ui';

/**
 * How PowerBase works, for members and applicants. Every number is a rule in the
 * database: points and caps in 20261224090100, weeks and the first-week check in
 * 20261224090200, the full profile in 20261224100000, requests in 20261226100100.
 * Change them there first, then here.
 */
export default function HowItWorksPage({ waiting = false }: { waiting?: boolean }) {
    const Frame = waiting ? Fragment : Page;
    // Applicants cannot open these pages yet, so they read the words without a link.
    const To = ({ href, children }: { href: string; children: ReactNode }) => waiting ? <>{children}</> : <Link to={href} className="text-pb-accent-text underline">{children}</Link>;
    return (
        <Frame>
            <PageHead title="How PowerBase works" text="Everything with its exact numbers. Days start at midnight Eastern Time, weeks on Monday." />
            <div className={`grid gap-4 ${waiting ? '' : 'xl:grid-cols-2'}`}>

                <Part title="Points" art={<Coins />}>
                    <table className="w-full">
                        <tbody>
                            <Row what="Write a post" points="+5" />
                            <Row what="Comment on someone’s post" note="20 characters or more" points="+3" />
                            <Row what="Your very first comment" note="Once, on top of the 3" points="+5" />
                            <Row what="Likes and invitations" points="0" />
                        </tbody>
                    </table>
                    <p>Up to 3 posts and 10 comments a day earn points. You can write more, they just earn nothing.</p>
                    <p>Comments on your own posts earn nothing. If you delete something, or an admin removes it, its points go too.</p>
                    <p>Every point is in your <To href="/me">history</To>. Does something look wrong? Report it there and an admin checks.</p>
                </Part>

                <Part title="Streaks" art={<Days />}>
                    <p>Post every day and your first post of the day is worth more: 5 points, plus 1 for every day in a row before it.</p>
                    <p>Day 1 pays 5, day 2 pays 6, day 4 pays 8, and there is no limit. A second or third post on the same day pays 5.</p>
                    <p>Miss a day and the next post starts at 5 again. Streaks of 7, 14 and 30 days earn a badge that stays.</p>
                </Part>

                <Part title="Weekly badges" art={<div className="flex items-end gap-1"><Badge kind="silver" size={34} /><Badge kind="gold" size={50} /><Badge kind="bronze" size={34} /></div>}>
                    <ul className="space-y-1">
                        <li><strong>Gold:</strong> first place of the week. There is only one.</li>
                        <li><strong>Silver:</strong> places 2 to 5.</li>
                        <li><strong>Bronze:</strong> everyone else with 50 points or more that week.</li>
                    </ul>
                    <p>The <To href="/leaderboard">leaderboard</To> for the week starts at zero every Monday, so a new member can win. The all-time board keeps every point. With equal points, whoever got there first is ahead.</p>
                    <p>Admins and platform moderators earn points but take no place.</p>
                </Part>

                <Part title="Your first week" art={<div className="w-28 space-y-2 text-center"><p className="font-display text-4xl text-pb-text num">50</p><ProgressBar value={0.7} label="An example: 35 of 50 points" /><p className="text-xs text-pb-muted">points in 7 days</p></div>}>
                    <p>The goal is 50 points in the 7 days after you are approved. Then PowerBase looks:</p>
                    <ul className="space-y-1">
                        <li><strong>50 or more:</strong> goal reached, with a badge.</li>
                        <li><strong>26 to 49:</strong> almost there.</li>
                        <li><strong>1 to 25:</strong> a message with two things to do next, and another look on day 14.</li>
                        <li><strong>0:</strong> an admin decides if you stay.</li>
                    </ul>
                    <p>Members who joined with an invitation are not checked.</p>
                </Part>

                <Part title="Welcome checklist" art={<ul className="space-y-2" aria-hidden="true">{[true, true, false].map((done, n) => <li key={n} className="flex items-center gap-2">{done ? <Tick size={22} /> : <span className="h-[22px] w-[22px] rounded-full border-2 border-dashed border-pb-muted/60" />}<span className="h-2 w-16 rounded-full bg-pb-raised" /></li>)}</ul>}>
                    <p>Six steps to feel at home: comment on the welcome post, fill in your basic listing, introduce yourself in a post, comment on posts by three members, save your first contact and read the rules.</p>
                    <p>You never tick a step yourself. Do it, and it is ticked. All six earn a badge.</p>
                </Part>

                <Part title="Your profile" art={<Locked />}>
                    <p><strong>From the first day:</strong> name, photo, trade, main area, one line about what you sell, and how to reach you. If you offer services, you are in the <To href="/directory">directory</To>.</p>
                    <p><strong>After 7 days and 75 points:</strong> a longer introduction, up to 5 more areas, 5 photos of your work and your social links. Once open, it stays open. With an invitation it is open from the start.</p>
                    <p>Links to a website are for badge holders and admins.</p>
                </Part>

                <Part title="Requests" art={<Hours />}>
                    <p>Tell us the trade, the area and what you need. Your <To href="/requests">request</To> does not go into the feed.</p>
                    <ol className="list-decimal space-y-1 pl-5">
                        <li>For 24 hours only the badge holder for that trade in that league sees it.</li>
                        <li>Then it opens to every member with that trade who works in that area. Without a badge holder it opens at once.</li>
                        <li>Members who want the job say so with a short note. You choose who to talk to.</li>
                    </ol>
                    <p>They see your name and photo, never your phone or email. On day 3 and day 7 we ask if you talked to someone. After 14 days the request closes. You can have 3 open at a time.</p>
                </Part>

                <Part title="Chat" art={<Glyph><MessageSquare className="h-9 w-9" /></Glyph>}>
                    <p>Every approved member can write to every other member, one to one. Use Message on a profile, or on an answer to your request.</p>
                </Part>

                <Part title="Contacts" art={<Glyph><Star className="h-9 w-9" /></Glyph>}>
                    <p>Tap the star to save someone to your <To href="/contacts">contacts</To>, with a note only you can read.</p>
                </Part>

                <Part title="Classrooms" art={<Glyph><GraduationCap className="h-9 w-9" /></Glyph>}>
                    <p><To href="/classrooms">Classrooms</To> hold lessons in modules: videos, text and files. Mark a lesson complete and your progress is saved. Finishing lessons earns no points, but helpful comments and posts there count like anywhere else.</p>
                </Part>

                <Part title="Calendar" art={<Glyph><CalendarDays className="h-9 w-9" /></Glyph>}>
                    <p>Events for everyone, for one league or for one classroom. Answer with Going, Maybe or Can’t go. The <To href="/calendar">calendar</To> shows your own time zone. Answers earn no points.</p>
                </Part>

                <Part title="Leagues" art={<div className="flex flex-wrap justify-center gap-2 sm:flex-col">{['ESMG', 'SFLBL', 'DFWBL', 'MIBL'].map(name => <Chip key={name} league={name} className="justify-center">{name}</Chip>)}</div>}>
                    <p>One feed, four <To href="/leagues">leagues</To>. ESMG is for sales and marketing everywhere. SFLBL is South Florida, DFWBL is Dallas and Fort Worth, MIBL is Michigan.</p>
                    <p>Every post belongs to one league. You can be in more than one. Points and weekly badges count for the whole community, and each league also has its own board.</p>
                </Part>
            </div>
        </Frame>
    );
}

function Part({ title, art, children }: { title: string; art: ReactNode; children: ReactNode }) {
    return (
        <Card className="grid gap-5 sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:gap-6 sm:p-6">
            <div className="flex min-h-24 items-center justify-center rounded-xl bg-pb-raised/40 p-4 sm:min-h-32">{art}</div>
            <section className="min-w-0 space-y-3 text-sm leading-relaxed text-pb-text">
                <h2 className="text-xl text-pb-text">{title}</h2>
                {children}
            </section>
        </Card>
    );
}
function Row({ what, note, points }: { what: string; note?: string; points: string }) {
    return (
        <tr className="border-b border-pb-border last:border-0">
            <th scope="row" className="py-2 pr-3 text-left font-normal">{what}{note && <span className="block text-xs text-pb-muted">{note}</span>}</th>
            <td className="py-2 text-right font-semibold num">{points}</td>
        </tr>
    );
}

const Glyph = ({ children }: { children: ReactNode }) => (
    <span className="relative flex h-16 w-16 items-center justify-center text-pb-accent-text" aria-hidden="true">
        <span className="absolute inset-0 rounded-full bg-honest-nebula-glow/25 blur-xl" /><span className="relative">{children}</span>
    </span>
);
const Coins = () => <span className="relative block h-16 w-24" aria-hidden="true">
    <span className="absolute left-0 top-6"><Coin size={34} /></span><span className="absolute left-7 top-0"><Coin size={46} /></span><span className="absolute left-[4.25rem] top-7"><Coin size={28} /></span>
</span>;
/** Day 1 to day 5 of a streak: 5, 6, 7, 8, 9 points. */
const Days = () => (
    <div className="flex flex-col items-center gap-2" role="img" aria-label="Day 1 pays 5 points, day 2 pays 6, day 3 pays 7, day 4 pays 8, day 5 pays 9">
        <StreakFlame days={5} size={30} />
        <span className="flex items-end gap-1" aria-hidden="true">
            {[5, 6, 7, 8, 9].map(points => <span key={points} className="flex flex-col items-center gap-1 text-xs text-pb-muted num">{points}<span className="w-3.5 rounded-t bg-pb-accent" style={{ height: points * 3 }} /></span>)}
        </span>
    </div>
);
const Locked = () => (
    <div className="w-28 space-y-2" aria-hidden="true">
        <span className="flex items-center gap-2"><span className="h-9 w-9 rounded-full border-2 border-pb-accent bg-pb-raised" /><span className="space-y-1.5"><span className="block h-2 w-14 rounded-full bg-pb-muted/50" /><span className="block h-2 w-10 rounded-full bg-pb-muted/30" /></span></span>
        <span className="grid grid-cols-3 gap-1.5 opacity-70 blur-[2px]">{[0, 1, 2].map(n => <span key={n} className="h-8 rounded-lg bg-pb-muted/30" />)}</span>
        <ProgressBar value={0.76} label="An example" />
    </div>
);
/** A ring that shows 18 of the 24 hours left. */
const Hours = () => (
    <span className="relative flex h-20 w-20 items-center justify-center" aria-hidden="true">
        <svg viewBox="0 0 80 80" className="absolute inset-0 -rotate-90">
            <circle cx="40" cy="40" r="35" fill="none" strokeWidth="6" className="stroke-pb-raised" />
            <circle cx="40" cy="40" r="35" fill="none" strokeWidth="6" strokeLinecap="round" className="stroke-pb-accent" strokeDasharray="165 220" />
        </svg>
        <span className="font-display text-xl text-pb-text num">24h</span>
    </span>
);
