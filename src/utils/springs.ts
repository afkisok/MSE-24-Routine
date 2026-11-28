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
 * Editorial lift spring (ζ ≈ 0.90) for masthead lines, headings, and card copy on startup.
 */
export const STARTUP_TEXT_SPRING = {
  type: 'spring',
  stiffness: 220,
  damping: 26,
  mass: 0.95,
} as const;

/**
 * Tactile spring pop (ζ ≈ 0.81) for circular actions, pills, day badges, and class tiles on startup.
 */
export const STARTUP_POP_SPRING = {
  type: 'spring',
  stiffness: 250,
  damping: 24,
  mass: 0.88,
} as const;

/**
 * Decouples crisp opacity easing from smooth transform spring physics for editorial text/container entrances.
 */
export function startupTextTransition(delay = 0, opacityDuration = 0.32): Transition {
  return {
    opacity: { duration: opacityDuration, delay, ease: EASE_OUT_EXPO },
    default: { ...STARTUP_TEXT_SPRING, delay },
  };
}

/**
 * Decouples crisp opacity easing from tactile spring pop physics for interactive controls and tiles.
 */
export function startupPopTransition(delay = 0, opacityDuration = 0.28): Transition {
  return {
    opacity: { duration: opacityDuration, delay, ease: EASE_OUT_EXPO },
    default: { ...STARTUP_POP_SPRING, delay },
  };
}
