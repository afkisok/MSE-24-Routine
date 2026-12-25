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
 * Coherent slot expansion spring (~20% faster group switch, ζ ≈ 0.81):
 * Harmonized so split half-height cards and text stacks
 * glide and settle crisply with subtle physical momentum.
 */
export const SLOT_EXPAND_SPRING = {
  type: 'spring',
  stiffness: 511,
  damping: 34.8,
  mass: 0.88,
} as const;

/**
 * Subtle tactile spring (ζ ≈ 0.76) for widening/collapsing the `Lab (` and `)` segments
 * during split-to-single transitions (~20% faster).
 */
export const SLOT_LAB_WIDTH_SPRING = {
  type: 'spring',
  stiffness: 547,
  damping: 32.4,
  mass: 0.84,
} as const;

/**
 * Delicate text-reveal spring (ζ ≈ 0.71) for `Lab (` and `)` inner glide/scale
 * so the group letter settles organically into its parentheses (~20% faster).
 */
export const SLOT_LAB_MORPH_SPRING = {
  type: 'spring',
  stiffness: 596,
  damping: 31.2,
  mass: 0.82,
} as const;

/**
 * Crisp tactile vertical reel spring (ζ ≈ 0.75) for simultaneous group-to-group slot swaps (~20% faster).
 */
export const SLOT_SWAP_SPRING = {
  type: 'spring',
  stiffness: 367,
  damping: 26.4,
  mass: 0.85,
} as const;

/**
 * Subtle tactile spring (ζ ≈ 0.73, ~3.4% settle) for resizing At-a-Glance containers
 * and corresponding vertical slide transitions (~20% faster).
 */
export const AT_A_GLANCE_RESIZE_SPRING = {
  type: 'spring',
  stiffness: 403,
  damping: 27.6,
  mass: 0.88,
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
 * Refined editorial lift spring (ζ ≈ 0.87) for masthead lines, headings, and card copy on startup.
 */
export const STARTUP_TEXT_SPRING = {
  type: 'spring',
  stiffness: 250,
  damping: 26,
  mass: 0.9,
} as const;

/**
 * Calm tactile lift spring (ζ ≈ 0.76) for circular actions, pills, hero card, and secondary card on startup.
 */
export const STARTUP_POP_SPRING = {
  type: 'spring',
  stiffness: 290,
  damping: 24,
  mass: 0.86,
} as const;

/**
 * Crisp domino-settle spring (ζ ≈ 0.80) for schedule tiles cascading into the timeline grid on startup.
 */
export const STARTUP_TILE_SPRING = {
  type: 'spring',
  stiffness: 300,
  damping: 25,
  mass: 0.82,
} as const;

/**
 * Subtle playful pop spring (ζ ≈ 0.63) for tiny accent details like exam corner badges on startup.
 */
export const STARTUP_BADGE_SPRING = {
  type: 'spring',
  stiffness: 360,
  damping: 21,
  mass: 0.76,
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
