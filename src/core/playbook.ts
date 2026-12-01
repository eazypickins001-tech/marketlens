/**
 * Playbooks: what to do about each opportunity, in plain language.
 *
 * Deterministic on purpose. The steps come from the opportunity type, not from
 * a model, so the advice cannot drift or invent a number. The model may only
 * write the short intro; these steps are what the shop owner acts on.
 */

import type { Opportunity } from './opportunity.js';

export interface Playbook {
  /** Customer-facing name, no internal codes. */
  label: string;
  why: string;
  steps: string[];
  effort: 'Quick win' | 'Project';
  recheckDays: number;
}

const PLAYBOOKS: Record<Opportunity['type'], Omit<Playbook, 'label'> & { label: string }> = {
  CONTENT_GAP: {
    label: 'New keyword',
    why: 'People search for this and your shop does not show up, so the sale goes elsewhere.',
    steps: [
      'Decide the intent first: if the keyword names a product you sell, build a product or collection page for it. If it is a question, write a short guide that answers it and links two products.',
      'Use the exact phrase in the page title and the H1.',
      'Link to the new page from your home page and from two related product pages.',
      'Leave it alone for two weeks, and do not buy ads for it yet.',
    ],
    effort: 'Project',
    recheckDays: 14,
  },
  RANK_GAP: {
    label: 'Ranking within reach',
    why: 'You already appear for this, but below the point where most of the clicks go.',
    steps: [
      'Put the exact phrase in the title and H1 of that page.',
      'Add an internal link to it from your two strongest selling pages.',
      'Compare the three pages above you: photos, sizing, delivery and returns detail.',
      'Recheck in two weeks. Movement always lags an edit.',
    ],
    effort: 'Quick win',
    recheckDays: 14,
  },
  UTILITY_PAGE_RANKS: {
    label: 'Wasted ranking',
    why: 'You rank well, but the click lands on a sign-in or cart page instead of something that sells.',
    steps: [
      'Build the shop or collection page for that intent.',
      'Link it from the menu and from the related products.',
      'Keep the utility page working, but ask for noindex on it so it stops competing with the new page.',
      'Recheck in two weeks.',
    ],
    effort: 'Project',
    recheckDays: 14,
  },
  PRICE_GAP_ABOVE: {
    label: 'You are priced above',
    why: 'A cheaper competitor is one search away, so price-sensitive buyers have a reason to leave.',
    steps: [
      'Check the same product on your other tracked competitors, not just this one.',
      'Match the price only if it stays above your margin floor.',
      'Change one product first and watch orders for a week before doing more.',
      'If you keep the higher price, give the reason on the page: warranty, delivery, support.',
    ],
    effort: 'Quick win',
    recheckDays: 7,
  },
  PRICE_GAP_BELOW: {
    label: 'You are priced below',
    why: 'You are cheaper than the market, which means money is being left on the table.',
    steps: [
      'Raise the price in one small step, not a leap.',
      'Watch orders for a week.',
      'If nothing changes, step again. If sales fall, stop.',
      'Say what the buyer gets, if anything, for the higher price.',
    ],
    effort: 'Quick win',
    recheckDays: 7,
  },
};

export function playbookFor(opportunity: Opportunity): Playbook {
  return PLAYBOOKS[opportunity.type];
}

/** One line per opportunity, most serious first: what to do this week. */
export function topActions(opportunities: Opportunity[], limit = 3): string[] {
  return opportunities.slice(0, limit).map((opportunity) => {
    const playbook = playbookFor(opportunity);
    return `${playbook.label}: ${opportunity.subject}`;
  });
}
