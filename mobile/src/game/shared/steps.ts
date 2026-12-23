// Copied from src/features/checklist/steps.ts by scripts/sync-game.mjs. Change it there.
import { CHECKLIST_STEPS, type ChecklistStep, type GameState } from './contract.ts';

export interface OpenStep {
    title: string;
    hint: string;
    /** Where the step is done. */
    to: string;
}

/** What to do for each step, and where. The words for a finished step are in src/game/copy.ts. */
export function openStep(step: ChecklistStep, game: Pick<GameState, 'welcome_post' | 'commented_members'>): OpenStep {
    switch (step) {
        case 'welcome_post_comment':
            return { title: 'Say hello on the welcome post', hint: 'Your name, where you are and what you do.', to: game.welcome_post ? `/post/${game.welcome_post}` : '/' };
        case 'basic_listing':
            return { title: 'Fill in your basic listing', hint: 'So members can find you.', to: '/profile?edit=listing' };
        case 'intro_post':
            return { title: 'Introduce yourself in a post', hint: 'Your first post in a league.', to: '/?compose=1' };
        case 'three_comments':
            return { title: 'Comment on posts by three members', hint: `20 characters or more each. ${Math.min(game.commented_members ?? 0, 3)} of 3 so far.`, to: '/' };
        case 'first_saved_contact':
            return { title: 'Save your first contact', hint: 'Tap the star on someone in the directory.', to: '/directory' };
        case 'read_rules':
            return { title: 'Read the community rules', hint: 'Two minutes in the Library.', to: '/library/rules' };
    }
}

export function doneCount(game: Pick<GameState, 'steps'>): number {
    return CHECKLIST_STEPS.filter(step => game.steps.includes(step)).length;
}
