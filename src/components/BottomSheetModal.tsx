import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  animate,
  motion,
  useDragControls,
  useMotionValue,
  usePresence,
  useReducedMotion,
  type MotionValue,
  type PanInfo,
  type Transition,
} from 'motion/react';
import { EASE_OUT_EXPO, UNIFIED_BACKDROP_TRANSITION } from '../utils/springs';

/**
 * Shared MotionValue bridge tying the active bottom sheet's live `y` translation
 * and measured dismiss height directly to the background page depth & backdrop blur.
 */
export interface BottomSheetMotionContextValue {
  sheetY: MotionValue<number>;
  sheetHeight: MotionValue<number>;
}

export const BottomSheetMotionContext =
  createContext<BottomSheetMotionContextValue | null>(null);

/**
 * Balanced, subtle tactile spring (ζ ≈ 0.76) for modal expansion and drag snap-back.
 */
export const BOTTOM_SHEET_SPRING: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 28,
  mass: 0.9,
};

/**
 * Elastic, tactile spring (ζ ≈ 0.59) for snapping back to the resting detent
 * when a modal is pulled past its upper limit or released before dismiss.
 */
export const BOTTOM_SHEET_RETURN_SPRING: Transition = {
  type: 'spring',
  stiffness: 340,
  damping: 20,
  mass: 0.85,
};

/**
 * Subtle spring physics for the grab handle expanding on grab/hover
 * and contracting back to rest on release.
 */
const GRAB_HANDLE_EXPAND_SPRING: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 20,
  mass: 0.65,
};

const GRAB_HANDLE_CONTRACT_SPRING: Transition = {
  type: 'spring',
  stiffness: 360,
  damping: 18,
  mass: 0.72,
};

const REFERENCE_MODAL_HEIGHT = 460;

function computeSizeScaledModalMotion(cardHeight: number, viewportHeight: number) {
  const effectiveHeight = cardHeight > 0 ? cardHeight : Math.round(viewportHeight * 0.48);
  const sizeRatio = Math.max(0.45, Math.min(1.45, effectiveHeight / REFERENCE_MODAL_HEIGHT));
  const scaledMass = Number((0.9 * sizeRatio).toFixed(3));
  const scaledDamping = Number((28 * Math.sqrt(sizeRatio)).toFixed(2));
  // Initial scale delta maps ~14px of optical growth directly onto the modal's rendered height
  const initialScale = Number(
    Math.max(0.88, Math.min(0.975, 1 - 14 / Math.max(effectiveHeight, 140))).toFixed(4)
  );

  return {
    initialScale,
    openSpring: {
      type: 'spring' as const,
      stiffness: 380,
      damping: scaledDamping,
      mass: scaledMass,
    },
    scaleOpenSpring: {
      type: 'spring' as const,
      stiffness: 380,
      damping: scaledDamping,
      mass: scaledMass,
      restDelta: 0.001,
      restSpeed: 0.01,
    },
    exitSpring: {
      type: 'spring' as const,
      stiffness: 360,
      damping: Number((36 * Math.sqrt(sizeRatio)).toFixed(2)),
      mass: scaledMass,
      restDelta: 0.5,
      restSpeed: 5,
    },
    scaleExitSpring: {
      type: 'spring' as const,
      stiffness: 360,
      damping: Number((36 * Math.sqrt(sizeRatio)).toFixed(2)),
      mass: scaledMass,
      restDelta: 0.001,
      restSpeed: 0.01,
    },
  };
}

export const BACKDROP_TRANSITION: Transition = UNIFIED_BACKDROP_TRANSITION;

interface GrabHandleProps {
  isDark: boolean;
  setterRef: React.MutableRefObject<((grabbed: boolean) => void) | null>;
  onGrabPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
}

/**
 * Isolated grab handle component so pressing or dragging never triggers a re-render
 * on the parent draggable motion.div sheet.
 * Hitbox is tightly bounded to a ~30% expanded region around the handle pill itself.
 */
const GrabHandle: React.FC<GrabHandleProps> = ({ isDark, setterRef, onGrabPointerDown }) => {
  const [isGrabbed, setIsGrabbed] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    setterRef.current = setIsGrabbed;
    return () => {
      setterRef.current = null;
    };
  }, [setterRef]);

  useEffect(() => {
    if (!isGrabbed) return;
    const handleRelease = () => setIsGrabbed(false);
    window.addEventListener('pointerup', handleRelease);
    window.addEventListener('pointercancel', handleRelease);
    return () => {
      window.removeEventListener('pointerup', handleRelease);
      window.removeEventListener('pointercancel', handleRelease);
    };
  }, [isGrabbed]);

  const isExpanded = isGrabbed || isHovered;
  const handleTransition: Transition = shouldReduceMotion
    ? { duration: 0.14, ease: EASE_OUT_EXPO }
    : isExpanded
    ? GRAB_HANDLE_EXPAND_SPRING
    : GRAB_HANDLE_CONTRACT_SPRING;

  return (
    <div className="flex justify-center -mt-2 mb-0">
      <div
        onPointerEnter={(e) => {
          if (e.pointerType !== 'touch') setIsHovered(true);
        }}
        onPointerLeave={() => setIsHovered(false)}
        onPointerDown={(e) => {
          setIsGrabbed(true);
          onGrabPointerDown(e);
        }}
        className="inline-flex items-center justify-center p-2 rounded-full cursor-grab active:cursor-grabbing touch-none select-none"
      >
        <motion.div
          animate={{
            scaleX: isGrabbed ? 1.28 : isHovered ? 1.1 : 1,
            scaleY: isGrabbed ? 1.18 : isHovered ? 1.05 : 1,
          }}
          transition={handleTransition}
          className={`w-12 h-1.5 rounded-full origin-center transition-colors duration-200 ${
            isGrabbed
              ? isDark
                ? 'bg-stone-500'
                : 'bg-stone-400'
              : isHovered
              ? isDark
                ? 'bg-stone-600'
                : 'bg-stone-400/75'
              : isDark
              ? 'bg-stone-700'
              : 'bg-stone-300'
          }`}
        />
      </div>
    </div>
  );
};

interface BottomSheetModalProps {
  onClose: () => void;
  theme?: 'light' | 'dark';
  ariaLabel?: string;
  ariaLabelledBy?: string;
  sheetClassName?: string;
  renderHeader: (handle: React.ReactNode) => React.ReactNode;
  children: React.ReactNode;
}

/**
 * Tactile, gesture-driven iOS-style bottom sheet modal wrapper.
 * - Single shared `sheetY` MotionValue drives both sheet position and background depth/blur 1:1
 * - Critically damped, zero-bounce, interruptible spring with deterministic exit completion
 * - Vertical thumb drag (`drag="y"`) with upward rubber-banding (`top: 0.08`) clamped for background depth
 * - Dismisses on drag > 100px or downward flick velocity > 500px/s; otherwise springs smoothly to y: 0
 */
export const BottomSheetModal: React.FC<BottomSheetModalProps> = ({
  onClose,
  theme = 'light',
  ariaLabel,
  ariaLabelledBy,
  sheetClassName = '',
  renderHeader,
  children,
}) => {
  const isDark = theme === 'dark';
  const [isPresent, safeToRemove] = usePresence();
  const shouldReduceMotion = useReducedMotion();
  const isPresentRef = useRef(isPresent);
  isPresentRef.current = isPresent;
  const dragControls = useDragControls();
  const grabSetterRef = useRef<((grabbed: boolean) => void) | null>(null);
  const sheetCardRef = useRef<HTMLDivElement | null>(null);
  const activeAnimRef = useRef<{ stop: () => void } | null>(null);
  const scaleAnimRef = useRef<{ stop: () => void } | null>(null);
  const dismissVelocityRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const sizeMotionRef = useRef(computeSizeScaledModalMotion(460, 800));

  const sharedMotion = useContext(BottomSheetMotionContext);
  const localSheetY = useMotionValue<number>(640);
  const localSheetHeight = useMotionValue<number>(640);
  const sheetY = sharedMotion?.sheetY ?? localSheetY;
  const sheetHeight = sharedMotion?.sheetHeight ?? localSheetHeight;
  const sheetScale = useMotionValue<number>(1);

  /**
   * Computes the exact vertical travel distance from resting detent (y = 0)
   * directly from the modal's actual rendered height:
   * - Mobile (< 640px): anchored at bottom-0, so travel equals the card's exact height
   * - Desktop (>= 640px): vertically centered, so travel equals half viewport + half card height
   */
  const computeDismissRange = useCallback((): number => {
    if (typeof window === 'undefined') return 640;
    const cardHeight = sheetCardRef.current?.offsetHeight ?? 0;
    if (cardHeight > 0) {
      if (window.innerWidth >= 640) {
        return Math.round((window.innerHeight + cardHeight) / 2) + 24;
      }
      return cardHeight;
    }
    return Math.round(window.innerHeight * 0.55);
  }, []);

  // Synchronously measure card height before first paint, park sheetY off-screen, and spring open scaled to modal size
  useLayoutEffect(() => {
    const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 800;
    const cardHeight = sheetCardRef.current?.offsetHeight ?? 0;
    const sizeMotion = computeSizeScaledModalMotion(cardHeight, viewportHeight);
    sizeMotionRef.current = sizeMotion;

    const dismissRange = computeDismissRange();
    const startOffscreenY =
      typeof window !== 'undefined' && window.innerWidth < 640
        ? dismissRange + 16
        : dismissRange;

    sheetHeight.set(dismissRange);
    activeAnimRef.current?.stop();
    scaleAnimRef.current?.stop();

    if (shouldReduceMotion) {
      sheetY.jump(0);
      sheetScale.jump(1);
      return;
    }

    sheetY.jump(startOffscreenY);
    activeAnimRef.current = animate(sheetY, 0, sizeMotion.openSpring);

    sheetScale.jump(sizeMotion.initialScale);
    scaleAnimRef.current = animate(sheetScale, 1, sizeMotion.scaleOpenSpring);
  }, [computeDismissRange, sheetHeight, sheetScale, sheetY, shouldReduceMotion]);

  // Keep sheetHeight synced on viewport resizes or dynamic content height changes
  useEffect(() => {
    const syncRange = () => {
      const nextRange = computeDismissRange();
      sheetHeight.set(nextRange);
    };

    window.addEventListener('resize', syncRange);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && sheetCardRef.current) {
      observer = new ResizeObserver(syncRange);
      observer.observe(sheetCardRef.current);
    }

    return () => {
      window.removeEventListener('resize', syncRange);
      observer?.disconnect();
    };
  }, [computeDismissRange, sheetHeight]);

  // Animate sheetY smoothly off-screen on exit while keeping background scale/blur locked 1:1
  useEffect(() => {
    if (isPresent) return;

    activeAnimRef.current?.stop();
    scaleAnimRef.current?.stop();
    const dismissRange = computeDismissRange();
    sheetHeight.set(dismissRange);

    const targetExitY =
      typeof window !== 'undefined' && window.innerWidth < 640
        ? dismissRange + 48
        : dismissRange + 24;

    if (shouldReduceMotion) {
      sheetY.jump(targetExitY);
      sheetScale.jump(1);
      safeToRemove();
      return;
    }

    const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 800;
    const cardHeight = sheetCardRef.current?.offsetHeight ?? 0;
    const sizeMotion = computeSizeScaledModalMotion(cardHeight, viewportHeight);
    sizeMotionRef.current = sizeMotion;

    const releaseVelocity = dismissVelocityRef.current;
    dismissVelocityRef.current = 0;

    let cancelled = false;
    const controls = animate(sheetY, targetExitY, {
      ...sizeMotion.exitSpring,
      ...(releaseVelocity > 0 ? { velocity: releaseVelocity } : {}),
    });
    activeAnimRef.current = controls;

    const scaleControls = animate(
      sheetScale,
      sizeMotion.initialScale,
      sizeMotion.scaleExitSpring
    );
    scaleAnimRef.current = scaleControls;

    controls.then(() => {
      if (cancelled) return;
      sheetY.jump(targetExitY);
      safeToRemove();
    });

    return () => {
      cancelled = true;
      controls.stop();
      scaleControls?.stop();
    };
  }, [isPresent, computeDismissRange, sheetHeight, sheetScale, sheetY, shouldReduceMotion, safeToRemove]);

  // Defensive cleanup on unmount so background depth is never left stuck non-zero
  useEffect(() => {
    return () => {
      activeAnimRef.current?.stop();
      scaleAnimRef.current?.stop();
      activeAnimRef.current = null;
      scaleAnimRef.current = null;
      const finalRange = Math.max(sheetHeight.get(), 260);
      if (sheetY.get() < finalRange) {
        sheetY.jump(finalRange);
      }
    };
  }, [sheetHeight, sheetY]);

  const handleClose = useCallback(() => {
    grabSetterRef.current?.(false);
    onClose();
  }, [onClose]);

  // Escape key dismissal + Tab focus trap + focus restoration
  useEffect(() => {
    const previouslyFocused =
      typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const cardEl = sheetCardRef.current;
    if (cardEl) {
      cardEl.focus({ preventScroll: true });
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        handleClose();
        return;
      }

      if (e.key !== 'Tab' || !sheetCardRef.current) return;

      const focusable = Array.from(
        sheetCardRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);

      if (focusable.length === 0) {
        e.preventDefault();
        sheetCardRef.current.focus({ preventScroll: true });
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (e.shiftKey) {
        if (active === first || active === sheetCardRef.current || !sheetCardRef.current.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !sheetCardRef.current.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [handleClose]);

  const handleDragStart = () => {
    isDraggingRef.current = true;
    activeAnimRef.current?.stop();
    activeAnimRef.current = null;
    scaleAnimRef.current?.stop();
    if (shouldReduceMotion) {
      sheetScale.jump(1);
    } else {
      scaleAnimRef.current = animate(sheetScale, 1, BOTTOM_SHEET_SPRING);
    }
    dismissVelocityRef.current = 0;
    grabSetterRef.current?.(true);
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    isDraggingRef.current = false;
    grabSetterRef.current?.(false);
    const shouldDismiss =
      (info.offset.y > 100 && info.velocity.y >= -200) ||
      (info.offset.y > 24 && info.velocity.y > 500);

    if (shouldDismiss) {
      dismissVelocityRef.current = Math.max(0, info.velocity.y);
      handleClose();
      return;
    }

    const clampedVelocity = Math.max(-1400, Math.min(info.velocity.y, 800));
    const launchReturn = () => {
      if (!isPresentRef.current || isDraggingRef.current) return;
      activeAnimRef.current?.stop();
      if (shouldReduceMotion) {
        activeAnimRef.current = animate(sheetY, 0, {
          duration: 0.2,
          ease: EASE_OUT_EXPO,
        });
      } else {
        activeAnimRef.current = animate(sheetY, 0, {
          ...BOTTOM_SHEET_RETURN_SPRING,
          velocity: clampedVelocity,
        });
      }
    };

    // Defer by one microtask when pulled past top constraint (y < 0) so our spring return
    // takes authority right after Motion's internal dragConstraints release handler
    if (sheetY.get() < 0) {
      queueMicrotask(launchReturn);
    } else {
      launchReturn();
    }
  };

  const handleGrabPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isPresentRef.current) return;
      dragControls.start(e);
    },
    [dragControls]
  );

  const grabHandle = (
    <GrabHandle
      isDark={isDark}
      setterRef={grabSetterRef}
      onGrabPointerDown={handleGrabPointerDown}
    />
  );

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 select-none overscroll-none touch-pan-y overflow-visible pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
    >
      {/* Full-screen click-catcher stays pointer-events-auto for the modal's entire mounted lifecycle */}
      <div
        aria-hidden="true"
        onClick={(e) => {
          e.stopPropagation();
          handleClose();
        }}
        className="fixed inset-0 z-0 pointer-events-auto touch-none overscroll-none"
      />

      {/* Gesture-driven critically damped spring bottom sheet anchored flush to bottom-0 on mobile */}
      <motion.div
        ref={sheetCardRef}
        drag={isPresent ? 'y' : false}
        dragControls={dragControls}
        dragListener={false}
        dragMomentum={false}
        dragConstraints={{ top: 0 }}
        dragElastic={{ top: 0.16, bottom: 0.45 }}
        dragTransition={{ bounceStiffness: 340, bounceDamping: 20 }}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        style={{
          y: sheetY,
          scale: sheetScale,
          overscrollBehavior: 'none',
          overscrollBehaviorX: 'none',
          overscrollBehaviorY: 'contain',
        }}
        onClick={(e) => e.stopPropagation()}
        tabIndex={-1}
        className="fixed bottom-0 inset-x-0 mx-auto sm:relative sm:bottom-auto sm:inset-x-auto sm:mx-0 z-10 w-full max-w-lg origin-bottom sm:origin-center overflow-visible will-change-transform transform-gpu pointer-events-auto overscroll-none touch-pan-y focus:outline-none"
      >
        <div
          data-modal-scrollable="true"
          className={`relative z-10 w-full rounded-t-3xl sm:rounded-3xl flex flex-col max-h-[90vh] overscroll-contain overscroll-x-none touch-pan-y no-scrollbar ${
            isDark
              ? 'bg-[#282624] border-0 text-stone-100 shadow-[0_-8px_26px_-4px_rgba(0,0,0,0.42),0_-24px_60px_-10px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,255,255,0.08)] sm:shadow-[0_6px_18px_rgba(0,0,0,0.36),0_20px_48px_-10px_rgba(0,0,0,0.62),0_36px_80px_-16px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,255,255,0.08)]'
              : 'bg-[#FFFDFB] border-0 text-stone-900 shadow-[0_-6px_22px_-4px_rgba(42,26,20,0.07),0_-20px_52px_-10px_rgba(42,26,20,0.14)] sm:shadow-[0_4px_14px_rgba(42,26,20,0.045),0_16px_40px_-8px_rgba(42,26,20,0.12),0_32px_72px_-16px_rgba(42,26,20,0.16)]'
          } ${sheetClassName}`}
        >
          <div className="shrink-0">
            {renderHeader(grabHandle)}
          </div>

          {children}
        </div>

        {/* Dedicated solid bottom skirt anchored directly below the draggable sheet so upward overscroll never reveals background */}
        <div
          aria-hidden="true"
          className={`sm:hidden pointer-events-none absolute top-full left-0 right-0 -mt-px h-40 z-20 ${
            isDark
              ? 'bg-[#282624] border-x-0'
              : 'bg-[#FFFDFB] border-x-0'
          }`}
        />
      </motion.div>
    </motion.div>
  );
};
