import type { Transition } from 'motion/react';

/**
 * Shared exponential ease-out curve across tween transitions.
 */
export const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Balanced tactile spring (ζ ≈ 0.75) for buttons, segmented tabs, pills, PIN slots, and grab handles.
 */
export const TACTILE_SPRING = {
  type: 'spring',
  stiffness: 280,
  damping: 23,
  mass: 0.85,
} as const;

/**
 * Calm interaction spring (ζ ≈ 0.78) for cards, list rows, and icon morphs.
 */
export const CARD_INTERACTION_SPRING = {
  type: 'spring',
  stiffness: 240,
  damping: 23,
  mass: 0.9,
} as const;

/**
 * Shared subtle UI spring (ζ ≈ 0.81):
 * Gives the collapsible Day rail and Day cards measured acceleration and a
 * smooth organic settle harmonized with the timeline scroll and filter pill.
 */
export const UNIFIED_SPRING = {
  type: 'spring',
  stiffness: 230,
  damping: 24,
  mass: 0.95,
} as const;

/**
 * Smooth glide spring for programmatic horizontal timeline scrolling.
 */
export const TIMELINE_SCROLL_SPRING = {
  type: 'spring',
  stiffness: 180,
  damping: 26,
  mass: 0.9,
} as const;

/**
 * Coherent slot expansion spring (~30% slower pacing, ζ ≈ 0.81):
 * Harmonized with UNIFIED_SPRING so split half-height cards and text stacks
 * glide and settle with subtle physical momentum.
 */
export const SLOT_EXPAND_SPRING = {
  type: 'spring',
  stiffness: 210,
  damping: 22,
  mass: 0.88,
} as const;

/**
 * Subtle tactile spring (ζ ≈ 0.76) for widening/collapsing the `Lab (` and `)` segments
 * during split-to-single transitions.
 */
export const SLOT_LAB_WIDTH_SPRING = {
  type: 'spring',
  stiffness: 225,
  damping: 21,
  mass: 0.84,
} as const;

/**
 * Delicate text-reveal spring (ζ ≈ 0.71) for `Lab (` and `)` inner glide/scale
 * so the group letter settles organically into its parentheses.
 */
export const SLOT_LAB_MORPH_SPRING = {
  type: 'spring',
  stiffness: 245,
  damping: 20,
  mass: 0.82,
} as const;

/**
 * Crisp tactile vertical reel spring (ζ ≈ 0.75) for simultaneous group-to-group slot swaps.
 */
export const SLOT_SWAP_SPRING = {
  type: 'spring',
  stiffness: 255,
  damping: 22,
  mass: 0.85,
} as const;

/**
 * Micro-state transition for tab opacity and header swaps.
 */
export const MICRO_FADE_TRANSITION: Transition = {
  duration: 0.24,
  ease: EASE_OUT_EXPO,
};

/**
 * Standard view, collapsible section, and modal content reveal transition.
 */
export const VIEW_TRANSITION: Transition = {
  duration: 0.3,
  ease: EASE_OUT_EXPO,
};

/**
 * Smooth, non-snapping transition for backdrop dimming and blur.
 */
export const UNIFIED_BACKDROP_TRANSITION: Transition = {
  duration: 0.32,
  ease: EASE_OUT_EXPO,
};

/**
 * Playful editorial lift spring (ζ ≈ 0.68) for masthead lines, headings, and card copy on startup.
 */
export const STARTUP_TEXT_SPRING = {
  type: 'spring',
  stiffness: 270,
  damping: 21,
  mass: 0.88,
} as const;

/**
 * Bouncy tactile spring pop (ζ ≈ 0.57) for circular actions, pills, hero card, and day badges on startup.
 */
export const STARTUP_POP_SPRING = {
  type: 'spring',
  stiffness: 340,
  damping: 19,
  mass: 0.82,
} as const;

/**
 * Crisp domino-pop spring (ζ ≈ 0.59) for schedule tiles cascading into the timeline grid on startup.
 */
export const STARTUP_TILE_SPRING = {
  type: 'spring',
  stiffness: 360,
  damping: 20,
  mass: 0.78,
} as const;

/**
 * Cheeky secondary pop spring (ζ ≈ 0.46) for tiny accent details like exam corner badges on startup.
 */
export const STARTUP_BADGE_SPRING = {
  type: 'spring',
  stiffness: 420,
  damping: 16,
  mass: 0.72,
} as const;

/**
 * Decouples crisp opacity easing from smooth spring lift physics for editorial text/container entrances.
 */
export function startupTextTransition(delay = 0, opacityDuration = 0.28): Transition {
  return {
    opacity: { duration: opacityDuration, delay, ease: EASE_OUT_EXPO },
    default: { ...STARTUP_TEXT_SPRING, delay },
  };
}

/**
 * Decouples crisp opacity easing from bouncy spring pop physics for interactive controls and badges.
 */
export function startupPopTransition(delay = 0, opacityDuration = 0.24): Transition {
  return {
    opacity: { duration: opacityDuration, delay, ease: EASE_OUT_EXPO },
    default: { ...STARTUP_POP_SPRING, delay },
  };
}

/**
 * Decouples crisp opacity easing from snappy domino-pop spring physics for timeline & exam tiles.
 */
export function startupTileTransition(delay = 0, opacityDuration = 0.22): Transition {
  return {
    opacity: { duration: opacityDuration, delay, ease: EASE_OUT_EXPO },
    default: { ...STARTUP_TILE_SPRING, delay },
  };
}
