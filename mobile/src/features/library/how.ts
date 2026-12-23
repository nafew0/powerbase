/** One line of "How PowerBase works". A row carries its points. */
export interface Line { text: string; note?: string; points?: string; bullet?: boolean }

// The words of the web page (src/features/library/HowItWorksPage.tsx). Every
// number is a rule in the database; test/library.check.ts fails when a line here
// is no longer on the web page.
export const HOW: { title: string; lines: Line[] }[] = [
    { title: 'Points', lines: [
        { text: 'Write a post', points: '+5' },
        { text: 'Comment on someone’s post', note: '20 characters or more', points: '+3' },
        { text: 'Your very first comment', note: 'Once, on top of the 3', points: '+5' },
        { text: 'Likes and invitations', points: '0' },
        { text: 'Up to 3 posts and 10 comments a day earn points. You can write more, they just earn nothing.' },
        { text: 'Comments on your own posts earn nothing. If you delete something, or an admin removes it, its points go too.' },
        { text: 'Every point is in your history. Does something look wrong? Report it there and an admin checks.' },
    ] },
    { title: 'Streaks', lines: [
        { text: 'Post every day and your first post of the day is worth more: 5 points, plus 1 for every day in a row before it.' },
        { text: 'Day 1 pays 5, day 2 pays 6, day 4 pays 8, and there is no limit. A second or third post on the same day pays 5.' },
        { text: 'Miss a day and the next post starts at 5 again. Streaks of 7, 14 and 30 days earn a badge that stays.' },
    ] },
    { title: 'Weekly badges', lines: [
        { text: 'Gold: first place of the week. There is only one.', bullet: true },
        { text: 'Silver: places 2 to 5.', bullet: true },
        { text: 'Bronze: everyone else with 50 points or more that week.', bullet: true },
        { text: 'The leaderboard for the week starts at zero every Monday, so a new member can win. The all-time board keeps every point. With equal points, whoever got there first is ahead.' },
        { text: 'Admins and platform moderators earn points but take no place.' },
    ] },
    { title: 'Your first week', lines: [
        { text: 'The goal is 50 points in the 7 days after you are approved. Then PowerBase looks:' },
        { text: '50 or more: goal reached, with a badge.', bullet: true },
        { text: '26 to 49: almost there.', bullet: true },
        { text: '1 to 25: a message with two things to do next, and another look on day 14.', bullet: true },
        { text: '0: an admin decides if you stay.', bullet: true },
        { text: 'Members who joined with an invitation are not checked.' },
    ] },
    { title: 'Welcome checklist', lines: [
        { text: 'Six steps to feel at home: comment on the welcome post, fill in your basic listing, introduce yourself in a post, comment on posts by three members, save your first contact and read the rules.' },
        { text: 'You never tick a step yourself. Do it, and it is ticked. All six earn a badge.' },
    ] },
    { title: 'Your profile', lines: [
        { text: 'From the first day: name, photo, trade, main area, one line about what you sell, and how to reach you. If you offer services, you are in the directory.' },
        { text: 'After 7 days and 75 points: a longer introduction, up to 5 more areas, 5 photos of your work and your social links. Once open, it stays open. With an invitation it is open from the start.' },
        { text: 'Links to a website are for badge holders and admins.' },
    ] },
    { title: 'Requests', lines: [
        { text: 'Tell us the trade, the area and what you need. Your request does not go into the feed.' },
        { text: 'For 24 hours only the badge holder for that trade in that league sees it.', bullet: true },
        { text: 'Then it opens to every member with that trade who works in that area. Without a badge holder it opens at once.', bullet: true },
        { text: 'Members who want the job say so with a short note. You choose who to talk to.', bullet: true },
        { text: 'They see your name and photo, never your phone or email. On day 3 and day 7 we ask if you talked to someone. After 14 days the request closes. You can have 3 open at a time.' },
    ] },
    { title: 'Chat', lines: [
        { text: 'Every approved member can write to every other member, one to one. Use Message on a profile, or on an answer to your request.' },
    ] },
    { title: 'Contacts', lines: [
        { text: 'Tap the star to save someone to your contacts, with a note only you can read.' },
    ] },
    { title: 'Classrooms', lines: [
        { text: 'Classrooms hold lessons in modules: videos, text and files. Mark a lesson complete and your progress is saved. Finishing lessons earns no points, but helpful comments and posts there count like anywhere else.' },
    ] },
    { title: 'Calendar', lines: [
        { text: 'Events for everyone, for one league or for one classroom. Answer with Going, Maybe or Can’t go. The calendar shows your own time zone. Answers earn no points.' },
    ] },
    { title: 'Leagues', lines: [
        { text: 'One feed, four leagues. ESMG is for sales and marketing everywhere. SFLBL is South Florida, DFWBL is Dallas and Fort Worth, MIBL is Michigan.' },
        { text: 'Every post belongs to one league. You can be in more than one. Points and weekly badges count for the whole community, and each league also has its own board.' },
    ] },
];
