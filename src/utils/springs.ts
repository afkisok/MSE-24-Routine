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
 * Coherent slot expansion spring (~30% slower than previous slide, ζ ≈ 0.93):
 * Smoothly expands split half-height cards and repositions/scales typography without bounce.
 */
export const SLOT_EXPAND_SPRING = {
  type: 'spring',
  stiffness: 205,
  damping: 25,
  mass: 0.88,
} as const;

/**
 * Crisp non-bouncing vertical reel spring (ζ ≈ 0.93) for simultaneous group-to-group slot swaps.
 */
export const SLOT_SWAP_SPRING = {
  type: 'spring',
  stiffness: 250,
  damping: 27,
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
