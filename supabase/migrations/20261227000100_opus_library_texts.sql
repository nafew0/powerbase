-- P9 Library, part 2: the first texts. Admins edit them in Admin, Library; this
-- file only fills an empty Library, so nothing they write is ever replaced.
--
-- Written for the app from docs/product 06 (§6.6), 10 (§10.2, §10.7), 11 (§11.4)
-- and 17. Point rules are the ones in the database (docs/REWARD_CONTRACT.md).
-- Left out on purpose: rule 6 of document 10, which Dylan has not confirmed, and
-- "Reasons We Market", which Dylan has not approved.

INSERT INTO library_guides (slug, title, summary, position, published_at, while_waiting, body) VALUES
('rules', 'Community rules', 'Five short rules for every league, and what happens in your first week.', 1, now(), true, $guide$<p>PowerBase works because the people in it are real, active and good to each other. These rules apply in all four leagues, in comments and in chat.</p>
<h2>1. Be real and be honest</h2>
<p>Write every post for the people here. If you share something from another place, add your own words and say why it matters to this community.</p>
<p>Do not just drop a promotion or a listing. If you share one, add something specific for the members who will read it.</p>
<h2>2. Be kind and respectful</h2>
<p>You can disagree with an idea and still be good to the person. Do not write something only to make people angry.</p>
<h2>3. Show up in your first week</h2>
<ul><li>Comment on the pinned welcome post.</li><li>Introduce yourself in a post of your own within 7 days.</li><li>Answer other members. A real answer is worth more than a compliment.</li></ul>
<p>Seven days after you are approved, PowerBase looks at your points. The goal is 50.</p>
<ul><li><strong>50 or more:</strong> you reached the goal.</li><li><strong>26 to 49:</strong> you are almost there.</li><li><strong>1 to 25:</strong> you get a message with two things to do next. We look again on day 14.</li><li><strong>0:</strong> an admin looks at your membership and decides if you stay.</li></ul>
<p>Nobody is removed automatically. Members who joined with an invitation are not checked.</p>
<h2>4. Earn your points</h2>
<p>Points are for posts and comments that help someone. Comments shorter than 20 characters and comments on your own posts earn nothing. Likes and invitations earn nothing. If a post or comment is removed, its points go with it.</p>
<h2>5. Links are earned</h2>
<p>Links to your social media are fine on your full profile. Links to a website, on a profile or in a post, are for badge holders and admins.</p>
<h2>When something breaks a rule</h2>
<p>Report the post, comment, message or member. An admin looks at it. Admins can hide content, warn a member or remove them, and they write down the reason.</p>$guide$),

('welcome', 'Welcome to PowerBase', 'What this place is for, and what to do in your first week.', 2, now(), true, $guide$<p>PowerBase is a private community where business owners and buyers find each other. Dylan started it so that the people he knows can meet without going through him first.</p>
<p>Look for someone to do a job. Show what you do. Learn to sell and market the HONEST way. That is all of it.</p>
<h2>One community, four leagues</h2>
<ul><li><strong>ESMG</strong> is for sales and marketing, wherever you are.</li><li><strong>SFLBL</strong> is for business in South Florida.</li><li><strong>DFWBL</strong> is for business in Dallas and Fort Worth.</li><li><strong>MIBL</strong> is for business in Michigan.</li></ul>
<p>Everyone shares one feed. Choose a league to see only its posts. You can be in more than one.</p>
<p>The regional leagues do two things at once: members help each other, and they do business close to home. The first makes the second work, because people buy from someone they know.</p>
<h2>Your first week in six steps</h2>
<ol><li>Say hello on the pinned welcome post: your name, where you are and what you do.</li><li>Fill in your basic listing, so members can find you.</li><li>Introduce yourself in a post of your own.</li><li>Comment on posts by three different members.</li><li>Save your first contact from the <a href="/directory">directory</a>.</li><li>Read the <a href="/library/rules">community rules</a>.</li></ol>
<p>You never tick a step yourself. Do it, and it is ticked. Your list is on <a href="/me">your own page</a>.</p>
<h2>What to write in your introduction</h2>
<ol><li><strong>Who you are.</strong> Your name and where you are based.</li><li><strong>What you do.</strong> Say it the way you would say it to someone standing in front of you.</li><li><strong>What you are here for.</strong> What you want to learn, or who you want to meet.</li><li><strong>What you bring.</strong> One thing you know that could help the next person.</li></ol>
<p>Write it for the people here. Do not copy it from your website.</p>
<h2>Make your listing easy to find</h2>
<ul><li>Say what you sell in plain words. What does someone pay you for?</li><li>Choose the area your business is really based in.</li><li>Add the contact method you really answer.</li></ul>
<p>If you offer services, you are in the directory from the day you are approved. After 7 days and 75 points your full profile opens: a longer introduction, up to 5 more areas, 5 photos of your work and your social links.</p>
<h2>Points, streaks and badges</h2>
<p>Comments and posts earn points. A post every day builds a streak, and each day of it is worth more. Every Monday the week starts again, so a new member can win too. The exact numbers are in <a href="/how-it-works">How PowerBase works</a>.</p>
<h2>When you need something done</h2>
<p>Search the directory, or send a <a href="/requests">request</a> with the trade, the area and what you need. Members who can help answer you. You choose who to talk to, and you agree on time and price with them yourself.</p>
<h2>Did you get an invitation?</h2>
<p>Then you skip the wait. Your profile shows who invited you, your full profile is open from the first day, and the first-week check is not for you.</p>
<h2>Bring good people</h2>
<p>Before you tell someone about PowerBase, ask yourself one question: will they make this better for the people already here? Invitations earn no points. A small community of active people is worth more than a big quiet one.</p>$guide$),

('sales-examples', 'Sales examples', 'Words you can start from: a greeting, good questions, posts, comments and answers to requests.', 3, now(), false, $guide$<p>Put your own words where you see [brackets]. Then read it out loud and change everything that does not sound like you.</p>
<h2>Say hello</h2>
<p>You have about 15 seconds to show someone why they should listen. Say who you help and with what, before you sell anything.</p>
<blockquote>Hi [name], I am [your name]. I help [who] in [area] with [what you do]. May I ask you two quick questions?</blockquote>
<h2>Find out what they need</h2>
<p>This is the biggest part of a sale. The answers tell you if you can help, and what matters to them.</p>
<ul><li>Have you bought this before? When, and what did you pay?</li><li>What did you like about it? What did you not like?</li><li>If you could have it exactly your way, how would it look?</li><li>When do you want it done? Are you comparing prices, or ready to start?</li><li>How much money do you have ready for this?</li><li>How do you like to stay in touch, and how often?</li><li>How did you hear about me?</li></ul>
<p>Listen for what they care about most: price, speed, quality or something else. Use their words when you make your offer. Before you finish, ask one more:</p>
<blockquote>Is there any reason you would not want to work with me?</blockquote>
<h2>A post that teaches</h2>
<ol><li>Start with the problem or the result, in one line.</li><li>Give the lesson in three short points.</li><li>Show it is true with something you did or saw.</li><li>End with one question.</li></ol>
<blockquote>Most [customers] lose money on [problem]. Three things help: [first], [second] and [third]. I learned this when [what happened]. What do you do about it?</blockquote>
<h2>A post that offers something</h2>
<p>Say who it is for, what they get and what to do next. No big words needed.</p>
<blockquote>I have room for [number] new [customers] in [area] this month. You get [what is included] for [price]. It fits you if [who it is for]. Send me a message and tell me about [first thing you need to know].</blockquote>
<h2>A comment that helps</h2>
<p>Answer the question, add one thing you learned yourself, and ask something back. Help first. Offer later, and only if it fits.</p>
<blockquote>We had the same problem with [situation]. What worked for us was [what you did], because [reason]. Have you tried [next step] yet?</blockquote>
<h2>A first message</h2>
<p>Say where you found them, why you are writing and one thing they can easily answer.</p>
<blockquote>Hi [name], I read your post about [topic] in [league]. I [what you do] and I had an idea about [their situation]. Would it help if I sent it to you?</blockquote>
<h2>An answer to a request</h2>
<p>You have 300 characters. Show that you read the request, name one job like it, and say when you are free.</p>
<blockquote>You need [what they asked for] by [their date]. I did the same for [kind of customer] in [area]. I am free from [day], and I can [first step] this week.</blockquote>$guide$);

INSERT INTO library_guide_versions (guide_id, version, title, summary, body)
SELECT id, 1, title, summary, body FROM library_guides;
