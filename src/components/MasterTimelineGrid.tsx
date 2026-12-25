import React, { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  type Variants,
} from 'motion/react';
import { RoutineEvent } from '../types/routine';
import { SlotCard } from './SlotCard';
import {
  EASE_OUT_EXPO,
  startupPopTransition,
  TIMELINE_SCROLL_SPRING,
} from '../utils/springs';
import {
  DAY_START_MINUTES,
  TOTAL_DAY_MINUTES,
  calculateSlotGeometry,
  getAcademicPeriodMarkers,
  PeriodMarker,
  formatTo12Hour,
  formatMinutesTo12Hour,
  timeToMinutes,
} from '../utils/timeCalculations';
import { parseAlternatingSchedule } from '../utils/alternatingLabEngine';

interface DayGroupedEventItem {
  event: RoutineEvent;
  isCancelled: boolean;
  groupVariant: 'A' | 'B' | 'A/B' | null;
}

interface PositionedDayEventItem extends DayGroupedEventItem {
  originalIdx: number;
  isDimmed: boolean;
  laneIndex: number;
  laneCount: number;
  rawClusterKey: string;
  rawClusterSize: number;
}

interface KeyedPositionedDayEventItem extends PositionedDayEventItem {
  logicalEventKey: string;
  renderKey: string;
}

interface ClusterHostState {
  hostKey: string;
  displayedNaturalKey: string;
  lastKeyByNaturalKey: Map<string, string>;
}

function getGroupPriorityRank(variant: 'A' | 'B' | 'A/B' | null): number {
  if (variant === 'A') return 0;
  if (variant === 'B') return 1;
  if (variant === 'A/B') return 2;
  return 3;
}

/**
 * Splits colliding time-interval events (e.g. Group A + Group B labs in All mode)
 * into non-overlapping vertical lanes while keeping non-colliding slots full-height.
 */
function computeDayLaneAssignments(
  dayKey: string,
  dayItems: DayGroupedEventItem[],
  selectedGroup: 'All' | 'Group A' | 'Group B'
): PositionedDayEventItem[] {
  if (dayItems.length === 0) return [];

  const indexed = dayItems.map((item, originalIdx) => {
    const isDimmed =
      (selectedGroup === 'Group A' && item.groupVariant === 'B') ||
      (selectedGroup === 'Group B' && item.groupVariant === 'A');
    const startMins = timeToMinutes(item.event.startTime);
    const rawEndMins = timeToMinutes(item.event.endTime);
    const endMins = rawEndMins > startMins ? rawEndMins : startMins + 50;
    return {
      ...item,
      originalIdx,
      isDimmed,
      startMins,
      endMins,
      rawClusterKey: '',
      rawClusterSize: 1,
    };
  });

  // Identify raw colliding time clusters BEFORE single-group suppression so
  // Group A <-> Group B swaps know they share the same colliding time slot.
  const allSortedByTime = [...indexed].sort(
    (a, b) => a.startMins - b.startMins || a.endMins - b.endMins || a.originalIdx - b.originalIdx
  );
  const rawClusters: Array<typeof allSortedByTime> = [];
  let currentRawCluster: typeof allSortedByTime = [];
  let rawClusterMaxEnd = -Infinity;

  for (const item of allSortedByTime) {
    if (currentRawCluster.length === 0 || item.startMins < rawClusterMaxEnd) {
      currentRawCluster.push(item);
      rawClusterMaxEnd = Math.max(rawClusterMaxEnd, item.endMins);
    } else {
      rawClusters.push(currentRawCluster);
      currentRawCluster = [item];
      rawClusterMaxEnd = item.endMins;
    }
  }
  if (currentRawCluster.length > 0) {
    rawClusters.push(currentRawCluster);
  }

  for (const rc of rawClusters) {
    const minStart = Math.min(...rc.map((i) => i.startMins));
    const maxEnd = Math.max(...rc.map((i) => i.endMins));
    const key = `${dayKey}-${minStart}-${maxEnd}`;
    const size = rc.length;
    for (const item of rc) {
      item.rawClusterKey = key;
      item.rawClusterSize = size;
    }
  }

  // In Group A / Group B single-group views, suppress dimmed opposite-group cards that
  // collide with an active card so the active group keeps the full vertical slot height.
  const visibleItems =
    selectedGroup === 'All'
      ? indexed
      : (() => {
          const activeItems = indexed.filter((item) => !item.isDimmed);
          return indexed.filter(
            (item) =>
              !item.isDimmed ||
              !activeItems.some(
                (active) => item.startMins < active.endMins && active.startMins < item.endMins
              )
          );
        })();

  if (visibleItems.length === 0) return [];

  const sortedByTime = [...visibleItems].sort(
    (a, b) => a.startMins - b.startMins || a.endMins - b.endMins || a.originalIdx - b.originalIdx
  );

  // Connected-component clustering by overlapping intervals (startA < endB && startB < endA)
  const clusters: Array<typeof sortedByTime> = [];
  let currentCluster: typeof sortedByTime = [];
  let clusterMaxEnd = -Infinity;

  for (const item of sortedByTime) {
    if (currentCluster.length === 0 || item.startMins < clusterMaxEnd) {
      currentCluster.push(item);
      clusterMaxEnd = Math.max(clusterMaxEnd, item.endMins);
    } else {
      clusters.push(currentCluster);
      currentCluster = [item];
      clusterMaxEnd = item.endMins;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  const positioned: PositionedDayEventItem[] = [];

  for (const cluster of clusters) {
    if (cluster.length === 1) {
      const only = cluster[0];
      positioned.push({
        event: only.event,
        isCancelled: only.isCancelled,
        groupVariant: only.groupVariant,
        originalIdx: only.originalIdx,
        isDimmed: only.isDimmed,
        laneIndex: 0,
        laneCount: 1,
        rawClusterKey: only.rawClusterKey,
        rawClusterSize: only.rawClusterSize,
      });
      continue;
    }

    // Order colliding items so Group A sits cleanly in the top lane and Group B in the bottom lane
    const prioritized = [...cluster].sort(
      (a, b) =>
        Number(a.isDimmed) - Number(b.isDimmed) ||
        Number(a.isCancelled) - Number(b.isCancelled) ||
        getGroupPriorityRank(a.groupVariant) - getGroupPriorityRank(b.groupVariant) ||
        a.startMins - b.startMins ||
        a.originalIdx - b.originalIdx
    );

    const lanes: Array<typeof prioritized> = [];
    const laneByOrigIdx = new Map<number, number>();

    for (const item of prioritized) {
      let assignedLane = -1;
      for (let laneIdx = 0; laneIdx < lanes.length; laneIdx++) {
        const fitsInLane = lanes[laneIdx].every(
          (placed) => placed.endMins <= item.startMins || item.endMins <= placed.startMins
        );
        if (fitsInLane) {
          assignedLane = laneIdx;
          break;
        }
      }
      if (assignedLane === -1) {
        assignedLane = lanes.length;
        lanes.push([]);
      }
      lanes[assignedLane].push(item);
      laneByOrigIdx.set(item.originalIdx, assignedLane);
    }

    const laneCount = lanes.length;
    for (const item of prioritized) {
      positioned.push({
        event: item.event,
        isCancelled: item.isCancelled,
        groupVariant: item.groupVariant,
        originalIdx: item.originalIdx,
        isDimmed: item.isDimmed,
        laneIndex: laneByOrigIdx.get(item.originalIdx) ?? 0,
        laneCount,
        rawClusterKey: item.rawClusterKey,
        rawClusterSize: item.rawClusterSize,
      });
    }
  }

  return positioned.sort(
    (a, b) => a.laneIndex - b.laneIndex || a.originalIdx - b.originalIdx
  );
}

interface MasterTimelineGridProps {
  days: Array<'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Saturday'>;
  events: RoutineEvent[];
  todayName: string;
  currentMinuteOffset: number | null;
  onSelectEvent: (event: RoutineEvent) => void;
  scrollRef?: React.RefObject<HTMLDivElement | null>;
  theme?: 'light' | 'dark';
  selectedGroup?: 'All' | 'Group A' | 'Group B';
  highlightedEventKey?: string | null;
  highlightPhase?: 'lifted' | 'settling' | null;
  highlightSeq?: number;
  totalDayMinutes?: number;
  isInitialStartup?: boolean;
}

const COUNT_ROLL_SPRING = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 28.8,
  mass: 0.88,
};

// Overdamped, zero-overshoot spring so edge fades track slow drags 1:1
// and ease smoothly (~200ms) during fast swipes without snapping.
const EDGE_FADE_SPRING = {
  stiffness: 300,
  damping: 35,
  mass: 0.72,
} as const;

const COUNT_ROLL_VARIANTS: Variants = {
  enter: (dir: number) => ({
    y: dir * 9,
    opacity: 0,
    scale: 0.88,
  }),
  center: {
    y: 0,
    opacity: 1,
    scale: 1,
  },
  exit: (dir: number) => ({
    y: -dir * 9,
    opacity: 0,
    scale: 0.88,
  }),
};

const DayEventCountLabel: React.FC<{ count: number }> = ({ count }) => {
  const shouldReduceMotion = useReducedMotion();
  const prevCountRef = useRef(count);
  const lastDirRef = useRef(1);

  if (count !== prevCountRef.current) {
    lastDirRef.current = count > prevCountRef.current ? 1 : -1;
  }

  useEffect(() => {
    prevCountRef.current = count;
  }, [count]);

  const direction = lastDirRef.current;
  const phraseKey = count === 0 ? 'free' : count === 1 ? 'one' : 'many';

  if (shouldReduceMotion) {
    return (
      <span className="opacity-85 tabular-nums">
        {count === 0 ? 'Free day' : count === 1 ? 'Just 1 event' : `${count} events`}
      </span>
    );
  }

  return (
    <span className="relative inline-flex items-center justify-center overflow-hidden py-[2px] -my-[2px] opacity-85">
      <AnimatePresence mode="popLayout" initial={false} custom={direction}>
        {phraseKey === 'many' ? (
          <motion.span
            key="many"
            custom={direction}
            variants={COUNT_ROLL_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={COUNT_ROLL_SPRING}
            className="inline-flex items-center whitespace-nowrap"
          >
            <span className="relative inline-flex items-center justify-center min-w-[1ch] text-center overflow-hidden py-[2px] -my-[2px]">
              <AnimatePresence mode="popLayout" initial={false} custom={direction}>
                <motion.span
                  key={count}
                  custom={direction}
                  variants={COUNT_ROLL_VARIANTS}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={COUNT_ROLL_SPRING}
                  className="inline-block tabular-nums font-medium"
                >
                  {count}
                </motion.span>
              </AnimatePresence>
            </span>
            <span>&nbsp;events</span>
          </motion.span>
        ) : (
          <motion.span
            key={phraseKey}
            custom={direction}
            variants={COUNT_ROLL_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={COUNT_ROLL_SPRING}
            className="inline-block whitespace-nowrap"
          >
            {count === 0 ? 'Free day' : 'Just 1 event'}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
};

export const MasterTimelineGrid: React.FC<MasterTimelineGridProps> = React.memo(({
  days,
  events,
  todayName,
  currentMinuteOffset,
  onSelectEvent,
  scrollRef,
  theme = 'light',
  selectedGroup = 'All',
  highlightedEventKey = null,
  highlightPhase = null,
  highlightSeq = 0,
  totalDayMinutes = TOTAL_DAY_MINUTES,
  isInitialStartup = true,
}) => {
  const [useStartupTiming] = useState(isInitialStartup);
  const [isCompactViewport] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 640
  );
  const isDynamicMountRef = useRef(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      isDynamicMountRef.current = true;
    }, 150);
    return () => window.clearTimeout(timer);
  }, []);

  const prevSelectedGroupRef = useRef(selectedGroup);
  const allowGroupTransitionRef = useRef(false);
  const groupTransitionTimerRef = useRef<number | null>(null);

  if (prevSelectedGroupRef.current !== selectedGroup) {
    prevSelectedGroupRef.current = selectedGroup;
    allowGroupTransitionRef.current = true;
    if (groupTransitionTimerRef.current !== null) {
      window.clearTimeout(groupTransitionTimerRef.current);
    }
    groupTransitionTimerRef.current = window.setTimeout(() => {
      allowGroupTransitionRef.current = false;
      groupTransitionTimerRef.current = null;
    }, 400);
  }

  useEffect(() => {
    return () => {
      if (groupTransitionTimerRef.current !== null) {
        window.clearTimeout(groupTransitionTimerRef.current);
        groupTransitionTimerRef.current = null;
      }
    };
  }, []);

  const allowGroupTransition = allowGroupTransitionRef.current;
  const baseDelay = useStartupTiming ? 0.28 : 0;
  const safeTotalMinutes = Math.max(TOTAL_DAY_MINUTES, totalDayMinutes);
  const periodMarkers: PeriodMarker[] = useMemo(
    () => getAcademicPeriodMarkers(safeTotalMinutes),
    [safeTotalMinutes]
  );
  const isDark = theme === 'dark';

  // Pre-group events by lowercase weekday and parse alternating lab metadata once per events change
  const eventsByDay = useMemo(() => {
    const grouped = new Map<
      string,
      Array<{
        event: RoutineEvent;
        isCancelled: boolean;
        groupVariant: 'A' | 'B' | 'A/B' | null;
      }>
    >();

    for (const evt of events) {
      const dayKey = evt.day.toLowerCase();
      const status = (evt.status || '').trim().toLowerCase();
      const isCancelled = status === 'cancelled' || status === 'canceled';
      const meta = parseAlternatingSchedule(evt.type, evt.subject, evt.syllabus);

      let list = grouped.get(dayKey);
      if (!list) {
        list = [];
        grouped.set(dayKey, list);
      }
      list.push({
        event: evt,
        isCancelled,
        groupVariant: meta.groupVariant,
      });
    }

    return grouped;
  }, [events]);

  const positionedEventsByDay = useMemo(() => {
    const positioned = new Map<string, PositionedDayEventItem[]>();
    eventsByDay.forEach((items, dayKey) => {
      positioned.set(dayKey, computeDayLaneAssignments(dayKey, items, selectedGroup));
    });
    return positioned;
  }, [eventsByDay, selectedGroup]);

  // Resolve invariant-preserving React keys for colliding multi-group clusters so:
  // - All <-> Single keeps the continuing card's key (enabling split <-> single morph)
  // - Group A <-> Group B keeps the stationary container's key (enabling simultaneous swipe-up/swipe-in swap)
  const clusterRenderCacheRef = useRef<{
    group: 'All' | 'Group A' | 'Group B';
    events: RoutineEvent[];
    byCluster: Map<string, ClusterHostState>;
    resolvedByDay: Map<string, KeyedPositionedDayEventItem[]>;
  } | null>(null);

  const keyedPositionedEventsByDay = (() => {
    const cached = clusterRenderCacheRef.current;
    if (cached && cached.group === selectedGroup && cached.events === events) {
      return cached.resolvedByDay;
    }

    const prevGroup = cached?.group ?? null;
    const prevByCluster = cached?.byCluster ?? new Map<string, ClusterHostState>();
    const nextByCluster = new Map<string, ClusterHostState>();
    const resolvedByDay = new Map<string, KeyedPositionedDayEventItem[]>();

    for (const day of days) {
      const dayKey = day.toLowerCase();
      const dayPositioned = positionedEventsByDay.get(dayKey) ?? [];
      const withNaturalKeys = dayPositioned.map((item) => ({
        ...item,
        logicalEventKey: item.event.id || `${day}-${item.event.startTime}-${item.originalIdx}`,
      }));

      // Group items by rawClusterKey to assign invariant-preserving React renderKeys
      const itemsByCluster = new Map<string, typeof withNaturalKeys>();
      for (const item of withNaturalKeys) {
        const list = itemsByCluster.get(item.rawClusterKey);
        if (list) list.push(item);
        else itemsByCluster.set(item.rawClusterKey, [item]);
      }

      const renderKeyByLogical = new Map<string, string>();
      itemsByCluster.forEach((clusterItems, clusterKey) => {
        const prevHost = prevByCluster.get(clusterKey);

        if (clusterItems.length === 1 && clusterItems[0].rawClusterSize > 1) {
          const only = clusterItems[0];
          let chosenKey = only.logicalEventKey;

          if (prevHost) {
            if (prevGroup !== null && prevGroup !== 'All') {
              // Group A <-> Group B (or refresh while in single-group mode): keep stationary card host key
              chosenKey = prevHost.hostKey;
            } else if (prevGroup === 'All') {
              // All -> Group A/B: match the exact renderKey this event occupied in All mode
              chosenKey = prevHost.lastKeyByNaturalKey.get(only.logicalEventKey) ?? only.logicalEventKey;
            }
          }

          renderKeyByLogical.set(only.logicalEventKey, chosenKey);
          const nextMap = new Map(prevHost?.lastKeyByNaturalKey);
          nextMap.set(only.logicalEventKey, chosenKey);
          nextByCluster.set(clusterKey, {
            hostKey: chosenKey,
            displayedNaturalKey: only.logicalEventKey,
            lastKeyByNaturalKey: nextMap,
          });
          return;
        }

        if (clusterItems.length > 1) {
          const usedKeys = new Set<string>();
          const nextMap = new Map<string, string>();

          // First preserve hostKey for whichever item was previously displayed solo
          if (prevHost && prevGroup !== 'All') {
            const continuing = clusterItems.find(
              (item) => item.logicalEventKey === prevHost.displayedNaturalKey
            );
            if (continuing) {
              renderKeyByLogical.set(continuing.logicalEventKey, prevHost.hostKey);
              usedKeys.add(prevHost.hostKey);
              nextMap.set(continuing.logicalEventKey, prevHost.hostKey);
            }
          }

          // Assign distinct keys to all remaining items in the cluster
          const poolKeys = clusterItems.map((i) => i.logicalEventKey);
          for (const item of clusterItems) {
            if (renderKeyByLogical.has(item.logicalEventKey)) continue;
            const prevAssigned = prevHost?.lastKeyByNaturalKey.get(item.logicalEventKey);
            let chosen =
              prevAssigned && !usedKeys.has(prevAssigned)
                ? prevAssigned
                : !usedKeys.has(item.logicalEventKey)
                ? item.logicalEventKey
                : poolKeys.find((k) => !usedKeys.has(k)) ?? `${item.logicalEventKey}::${clusterKey}`;
            usedKeys.add(chosen);
            renderKeyByLogical.set(item.logicalEventKey, chosen);
            nextMap.set(item.logicalEventKey, chosen);
          }

          nextByCluster.set(clusterKey, {
            hostKey: renderKeyByLogical.get(clusterItems[0].logicalEventKey) ?? clusterItems[0].logicalEventKey,
            displayedNaturalKey: clusterItems[0].logicalEventKey,
            lastKeyByNaturalKey: nextMap,
          });
          return;
        }

        for (const item of clusterItems) {
          renderKeyByLogical.set(item.logicalEventKey, item.logicalEventKey);
        }
      });

      resolvedByDay.set(
        dayKey,
        withNaturalKeys.map((item) => ({
          ...item,
          renderKey: renderKeyByLogical.get(item.logicalEventKey) ?? item.logicalEventKey,
        }))
      );
    }

    clusterRenderCacheRef.current = {
      group: selectedGroup,
      events,
      byCluster: nextByCluster,
      resolvedByDay,
    };

    return resolvedByDay;
  })();

  const shouldReduceMotion = useReducedMotion();
  const minTrackWidthPx = Math.round((safeTotalMinutes / TOTAL_DAY_MINUTES) * 1300) + 48;
  const internalScrollRef = useRef<HTMLDivElement | null>(null);
  const activeScrollRef = scrollRef ?? internalScrollRef;
  const headerAxisRef = useRef<HTMLDivElement | null>(null);
  const dayRailRef = useRef<HTMLDivElement | null>(null);
  const isCollapsedRef = useRef<boolean>(false);
  const hasInitializedFadesRef = useRef<boolean>(false);
  const leftFadeTarget = useMotionValue(0);
  const rightFadeTarget = useMotionValue(0);
  const leftFadeOpacity = useSpring(leftFadeTarget, EDGE_FADE_SPRING);
  const rightFadeOpacity = useSpring(rightFadeTarget, EDGE_FADE_SPRING);
  const [axisWidthPx, setAxisWidthPx] = useState<number>(minTrackWidthPx - 48);
  const [isScrolled, setIsScrolled] = useState<boolean>(false);
  const scrollAnimRef = useRef<{ stop: () => void } | null>(null);
  const scrollCleanupRef = useRef<(() => void) | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const maxScrollRef = useRef<number>(0);

  const stopScrollToStart = () => {
    if (scrollAnimRef.current) {
      scrollAnimRef.current.stop();
      scrollAnimRef.current = null;
    }
    if (scrollCleanupRef.current) {
      scrollCleanupRef.current();
      scrollCleanupRef.current = null;
    }
  };

  const scrollToStart = () => {
    const container = activeScrollRef.current;
    if (!container || container.scrollLeft <= 0) return;

    stopScrollToStart();

    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      container.scrollLeft = 0;
      return;
    }

    const cancelOnUserInteract = () => stopScrollToStart();
    const cleanupListeners = () => {
      container.removeEventListener('wheel', cancelOnUserInteract);
      container.removeEventListener('touchstart', cancelOnUserInteract);
      container.removeEventListener('pointerdown', cancelOnUserInteract);
    };

    scrollCleanupRef.current = cleanupListeners;
    container.addEventListener('wheel', cancelOnUserInteract, { passive: true, once: true });
    container.addEventListener('touchstart', cancelOnUserInteract, { passive: true, once: true });
    container.addEventListener('pointerdown', cancelOnUserInteract, { passive: true, once: true });

    const controls = animate(container.scrollLeft, 0, {
      ...TIMELINE_SCROLL_SPRING,
      onUpdate: (latest) => {
        container.scrollLeft = latest;
      },
      onComplete: () => {
        if (scrollCleanupRef.current === cleanupListeners) {
          cleanupListeners();
          scrollCleanupRef.current = null;
        }
        if (scrollAnimRef.current === controls) {
          scrollAnimRef.current = null;
        }
      },
    });

    scrollAnimRef.current = controls;
  };

  useEffect(() => {
    return () => {
      stopScrollToStart();
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
  }, []);

  const isNowVisible =
    currentMinuteOffset !== null &&
    currentMinuteOffset >= 0 &&
    currentMinuteOffset <= safeTotalMinutes;

  const syncScrollState = (el: HTMLDivElement | null, refreshBounds = false) => {
    if (!el) return;
    if (refreshBounds || maxScrollRef.current === 0) {
      maxScrollRef.current = Math.max(0, el.scrollWidth - el.clientWidth);
    }
    const maxScroll = maxScrollRef.current;
    const leftOffset = Math.max(0, el.scrollLeft);
    const rightRemaining = Math.max(0, maxScroll - leftOffset);

    // Smoothly interpolate edge-fade opacities 1:1 with scroll position (S-curve smoothstep)
    const smoothstep = (edge0: number, edge1: number, x: number): number => {
      if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
      const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
      return t * t * (3 - 2 * t);
    };

    const overflowStrength = smoothstep(0, 28, maxScroll);
    const rampStart = 4;
    const rampSpan = Math.min(72, Math.max(24, maxScroll * 0.45));
    const nextLeftOpacity =
      overflowStrength > 0
        ? overflowStrength * smoothstep(rampStart, rampStart + rampSpan, leftOffset)
        : 0;
    const nextRightOpacity =
      overflowStrength > 0
        ? overflowStrength * smoothstep(rampStart, rampStart + rampSpan, rightRemaining)
        : 0;

    // Update MotionValues directly (zero React re-renders, immune to startTransition stale-style clobber)
    const shouldJumpImmediately = !hasInitializedFadesRef.current || shouldReduceMotion;
    if (shouldJumpImmediately) {
      hasInitializedFadesRef.current = true;
      leftFadeTarget.jump(nextLeftOpacity);
      leftFadeOpacity.jump(nextLeftOpacity);
      rightFadeTarget.jump(nextRightOpacity);
      rightFadeOpacity.jump(nextRightOpacity);
    } else {
      leftFadeTarget.set(nextLeftOpacity);
      rightFadeTarget.set(nextRightOpacity);
    }

    const prevCollapsed = isCollapsedRef.current;
    const hasEnoughOverflow = maxScroll > 32;
    let nextCollapsed = prevCollapsed;
    if (!hasEnoughOverflow) {
      nextCollapsed = false;
    } else if (!prevCollapsed && leftOffset > 32) {
      nextCollapsed = true;
    } else if (prevCollapsed && leftOffset < 12) {
      nextCollapsed = false;
    }

    if (nextCollapsed !== prevCollapsed) {
      isCollapsedRef.current = nextCollapsed;
      // Launch compositor-thread CSS spring on the exact scroll frame before React reconciles
      if (dayRailRef.current) {
        dayRailRef.current.dataset.collapsed = nextCollapsed ? 'true' : 'false';
      }
      startTransition(() => {
        setIsScrolled(nextCollapsed);
      });
    }
  };

  const handleTrackScroll = (el: HTMLDivElement) => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      syncScrollState(el, false);
    });
  };

  useEffect(() => {
    const el = headerAxisRef.current;
    const scrollEl = activeScrollRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (el.clientWidth > 0) {
        const nextWidth = el.clientWidth;
        setAxisWidthPx((prev) => (Math.abs(prev - nextWidth) < 1 ? prev : nextWidth));
      }
      syncScrollState(activeScrollRef.current, true);
    };

    updateWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(el);
      if (scrollEl) {
        observer.observe(scrollEl);
      }
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, [minTrackWidthPx, activeScrollRef]);

  const nowLeftPercent = isNowVisible ? (currentMinuteOffset / safeTotalMinutes) * 100 : null;
  const nowCenterX = nowLeftPercent !== null ? (nowLeftPercent / 100) * axisWidthPx : null;

  return (
    <div className="flex flex-col">
      <div
        data-tour-target="routine-grid"
        style={
          useStartupTiming
            ? ({ '--startup-delay': `${Math.round(baseDelay * 1000)}ms` } as React.CSSProperties)
            : undefined
        }
        className={`routine-matrix-shell relative rounded-[var(--se-tray-radius)] overflow-hidden flex items-stretch select-none transition-colors ${
          useStartupTiming ? 'startup-shell-in' : ''
        } ${
          isDark
            ? 'bg-[#100F0E] border-0'
            : 'bg-[#EDE0D4] border-0'
        }`}
      >
      {/* Subtle recessed tray inner shadow overlay (rendered above opaque rail/track edges) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-[var(--se-tray-radius)] z-[25] ${
          isDark
            ? 'shadow-[inset_0_2px_10px_rgba(0,0,0,0.22),inset_0_8px_28px_rgba(0,0,0,0.18),inset_0_-1px_0_rgba(255,255,255,0.025)]'
            : 'shadow-[inset_0_2px_10px_rgba(42,26,20,0.03),inset_0_6px_24px_rgba(42,26,20,0.025)]'
        }`}
      />

      {/* Inset header divider rendered at z-[25] above edge-fade fogs, beneath lifted highlight tiles */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-11 left-5 right-5 h-px z-[25] transition-colors ${
          isDark ? 'bg-white/[0.075]' : 'bg-black/[0.065]'
        }`}
      />

      {/* 1. GPU-COMPOSITED OVERLAY DAY RAIL: Strictly two-state binary spring collapse & expand */}
      <div
        ref={dayRailRef}
        data-collapsed={isCollapsedRef.current ? 'true' : 'false'}
        className={`day-rail absolute top-0 bottom-0 left-[-12px] w-[calc(108px+1rem)] pl-[12px] flex flex-col z-20 ${
          isDark ? 'bg-[#100F0E]' : 'bg-[#EDE0D4]'
        }`}
      >
        {/* Full-height left-edge stacked scrim fog glued to the rail's right edge */}
        <motion.div
          aria-hidden="true"
          style={{ opacity: leftFadeOpacity }}
          className="timeline-fade-left pointer-events-none absolute top-0 bottom-0 left-full w-14 will-change-[opacity]"
        />

        {/* Static Header Axis Box (h-11) — Day label recedes smoothly before rail narrows */}
        <div
          className={`h-11 flex items-center justify-center text-center text-xs font-bold tracking-tight leading-none transition-colors ${
            isDark
              ? 'bg-[#100F0E] text-stone-100'
              : 'bg-[#EDE0D4] text-stone-900'
          }`}
        >
          <span
            aria-hidden={isScrolled || undefined}
            className={`day-rail-header-label inline-block ${
              isScrolled ? 'pointer-events-none' : ''
            }`}
          >
            <span
              style={
                {
                  '--startup-delay': `${Math.round((baseDelay + 0.03) * 1000)}ms`,
                } as React.CSSProperties
              }
              className="startup-axis-in inline-block"
            >
              Day
            </span>
          </span>
        </div>

        {/* Static Day Rows with GPU Sliding-Window Rounded Pill (96px <-> 36px, zero clip-path, zero seams) */}
        {days.map((day, dayIdx) => {
          const isToday = day.toLowerCase() === todayName.toLowerCase();
          const dayItems = eventsByDay.get(day.toLowerCase()) ?? [];
          let dayEventsCount = 0;
          for (const item of dayItems) {
            if (item.isCancelled) continue;
            if (selectedGroup === 'Group A' && item.groupVariant === 'B') continue;
            if (selectedGroup === 'Group B' && item.groupVariant === 'A') continue;
            dayEventsCount += 1;
          }

          const surfaceBgClass = isToday
            ? isDark
              ? isScrolled
                ? 'bg-stone-100 group-hover:bg-stone-200 shadow-[0_2px_6px_rgba(0,0,0,0.28),0_6px_16px_-4px_rgba(0,0,0,0.28)]'
                : 'bg-stone-100 shadow-[0_2px_6px_rgba(0,0,0,0.28),0_6px_16px_-4px_rgba(0,0,0,0.28)]'
              : isScrolled
              ? 'bg-stone-900 group-hover:bg-stone-800 shadow-[0_2px_6px_rgba(28,25,23,0.1),0_6px_16px_-4px_rgba(28,25,23,0.12)]'
              : 'bg-stone-900 shadow-[0_2px_6px_rgba(28,25,23,0.1),0_6px_16px_-4px_rgba(28,25,23,0.12)]'
            : isDark
            ? isScrolled
              ? 'bg-[#252321] group-hover:bg-[#302E2B] shadow-[0_1px_4px_rgba(0,0,0,0.26),0_4px_12px_-3px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.055)]'
              : 'bg-[#252321] shadow-[0_1px_4px_rgba(0,0,0,0.26),0_4px_12px_-3px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.055)]'
            : isScrolled
            ? 'bg-[#FFFDFB] group-hover:bg-[#FAF3EC] shadow-[0_1px_3px_rgba(42,26,20,0.035),0_4px_12px_-3px_rgba(42,26,20,0.045)]'
            : 'bg-[#FFFDFB] shadow-[0_1px_3px_rgba(42,26,20,0.035),0_4px_12px_-3px_rgba(42,26,20,0.045)]';

          const textColorClass = isToday
            ? isDark
              ? 'text-stone-900'
              : 'text-white'
            : isDark
            ? 'text-stone-100'
            : 'text-stone-900';

          return (
            <div
              key={`static-${day}`}
              className="h-[5.75rem] px-2 py-1.5 flex items-center justify-center bg-transparent"
            >
              <div
                style={
                  {
                    '--startup-delay': `${Math.round((baseDelay + 0.03 + dayIdx * 0.042) * 1000)}ms`,
                  } as React.CSSProperties
                }
                className="startup-day-in w-[96px] h-full"
              >
                <div className="day-pill-tactile group relative w-full h-full">
                  {/* Overshoot-safe rounded outer mask (6px left bleed lets expand spring breathe past 96px without clipping left edge) */}
                  <div className="day-pill-mask absolute inset-y-0 left-[-6px] w-[102px] rounded-xl">
                    <span
                      aria-hidden="true"
                      className={`day-pill-surface pointer-events-none absolute inset-y-0 left-[6px] w-[102px] rounded-xl ${surfaceBgClass}`}
                    />

                    <div
                      className={`day-pill-content pointer-events-none absolute inset-y-0 left-[6px] w-[96px] z-10 flex flex-col items-center justify-center text-center ${textColorClass}`}
                    >
                      <div className="relative z-10 flex items-center justify-center leading-none">
                        <span className="day-pill-title inline-block font-bold text-base tracking-tight whitespace-nowrap">
                          {day.slice(0, 3)}
                        </span>
                      </div>
                      <div
                        className="pointer-events-none z-0 absolute inset-x-0 top-[calc(50%+6px)] flex items-center justify-center"
                        aria-hidden={isScrolled || undefined}
                      >
                        <div className="day-pill-count flex items-center justify-center text-[11px] tracking-normal leading-none whitespace-nowrap">
                          <DayEventCountLabel count={dayEventsCount} />
                        </div>
                      </div>
                    </div>

                    {/* Interactive hitbox strictly matching the visible 36px collapsed pill */}
                    {isScrolled && (
                      <button
                        type="button"
                        onClick={scrollToStart}
                        title="Scroll to start of routine"
                        aria-label={`Scroll to start of ${day} routine`}
                        className={`absolute right-0 inset-y-0 w-[36px] z-20 rounded-xl cursor-pointer bg-transparent border-0 p-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset ${
                          isDark ? 'focus-visible:ring-stone-100' : 'focus-visible:ring-stone-900'
                        }`}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 2. FULL-WIDTH TIMELINE TRACK CONTAINER (CONSTANT clientWidth — ZERO LAYOUT THRASH ON SCROLL) */}
      <div className="relative flex-1 min-w-0 overflow-hidden flex flex-col">
        {/* Full-height right edge-fade stacked scrim overlay (top-0 bottom-0, z-20 beneath z-30 divider) */}
        <motion.div
          aria-hidden="true"
          style={{ opacity: rightFadeOpacity }}
          className="timeline-fade-right pointer-events-none absolute top-0 bottom-0 right-0 w-14 z-20 will-change-[opacity]"
        />

        <div
          ref={activeScrollRef}
          data-tour-grid-scroller="true"
          onScroll={(e) => handleTrackScroll(e.currentTarget)}
          className={`flex-1 overflow-x-auto timeline-touch-track transition-colors [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${
            isDark ? 'bg-[#100F0E]' : 'bg-[#EDE0D4]'
          }`}
        >
          <div
            className="pl-[calc(96px+1rem)]"
            style={{ minWidth: `calc(${minTrackWidthPx}px + 96px + 1rem)` }}
          >
          <div className="relative flex flex-col w-full">
          {/* Floating vertical time-column guides behind class rows (below header & inset from bottom) */}
          <div
            className="absolute top-12 bottom-3 left-6 right-6 pointer-events-none z-0"
            aria-hidden="true"
          >
            {periodMarkers.map((marker) => (
              <div
                key={`gridline-${marker.timeStr}`}
                style={{ left: `${marker.leftPercent}%` }}
                className={`absolute top-0 bottom-0 w-px border-l ${
                  isDark ? 'border-white/[0.055]' : 'border-black/[0.055]'
                }`}
              />
            ))}
          </div>

          {/* Top Academic Period Start-Time Axis Track (h-11) with symmetric px-6 buffer */}
          <div
            className={`relative z-10 h-11 px-6 flex items-center select-none transition-colors ${
              isDark ? 'bg-[#100F0E]' : 'bg-[#EDE0D4]'
            }`}
          >
            <div
              ref={headerAxisRef}
              data-timeline-axis="true"
              className="relative w-full h-full flex items-center"
            >
              {periodMarkers.map((marker, markerIdx) => {
                const markerCenterX = (marker.leftPercent / 100) * axisWidthPx;
                const isCollidingWithNow =
                  nowCenterX !== null && Math.abs(markerCenterX - nowCenterX) <= 50;

                return (
                  <div
                    key={marker.timeStr}
                    style={{ left: `${marker.leftPercent}%` }}
                    aria-hidden={isCollidingWithNow || undefined}
                    className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-10 flex items-center text-[11px] font-sans font-medium whitespace-nowrap tabular-nums leading-none pointer-events-none transition-opacity duration-200 ${
                      isCollidingWithNow ? 'opacity-0' : 'opacity-100'
                    } ${isDark ? 'text-stone-400/90' : 'text-stone-500'}`}
                  >
                    <span
                      style={
                        !isCompactViewport || marker.leftPercent <= 58
                          ? ({
                              '--startup-delay': `${Math.round(
                                (baseDelay + Math.min(0.22, 0.03 + markerIdx * 0.022)) * 1000
                              )}ms`,
                            } as React.CSSProperties)
                          : undefined
                      }
                      className={`inline-block ${
                        !isCompactViewport || marker.leftPercent <= 58 ? 'startup-axis-in' : ''
                      }`}
                    >
                      {formatTo12Hour(marker.timeStr)}
                    </span>
                  </div>
                );
              })}

              {/* Inline Live Current-Time Crimson Pill centered vertically over timestamps */}
              {isNowVisible && nowLeftPercent !== null && currentMinuteOffset !== null && (
                <div
                  style={{ left: `${nowLeftPercent}%` }}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 -mt-[1.5px] z-20 pointer-events-none"
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.68, y: -8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={startupPopTransition(baseDelay + 0.14, 0.22)}
                    className={`h-7 px-3 rounded-full text-[12px] font-sans font-semibold leading-none tabular-nums inline-flex items-center justify-center whitespace-nowrap ${
                      isDark
                        ? 'bg-[#E07862] text-[#100F0E] shadow-[0_2px_8px_rgba(0,0,0,0.34),0_6px_16px_-3px_rgba(0,0,0,0.36)]'
                        : 'bg-[#B4432C] text-white shadow-[0_2px_6px_rgba(42,26,20,0.12),0_6px_14px_-3px_rgba(42,26,20,0.12)]'
                    }`}
                  >
                    {formatMinutesTo12Hour(DAY_START_MINUTES + currentMinuteOffset)}
                  </motion.div>
                </div>
              )}
            </div>
          </div>

          {/* Synchronized Day Tracks with symmetric px-6 buffer */}
          {days.map((day, dayIdx) => {
            const isToday = day.toLowerCase() === todayName.toLowerCase();
            const dayItems = eventsByDay.get(day.toLowerCase()) ?? [];
            const positionedItems = keyedPositionedEventsByDay.get(day.toLowerCase()) ?? [];
            const isHighlightedOverlappingNow =
              isToday &&
              isNowVisible &&
              nowLeftPercent !== null &&
              highlightedEventKey !== null &&
              highlightPhase !== null &&
              dayItems.some(({ event: evt }, idx) => {
                const eventKey = evt.id || `${day}-${evt.startTime}-${idx}`;
                if (eventKey !== highlightedEventKey) return false;
                const { leftPercent, widthPercent } = calculateSlotGeometry(
                  evt.startTime,
                  evt.endTime,
                  safeTotalMinutes
                );
                return (
                  nowLeftPercent >= leftPercent - 0.5 &&
                  nowLeftPercent <= leftPercent + widthPercent + 0.5
                );
              });
            const isHighlightedLiftedOverNow =
              isHighlightedOverlappingNow && highlightPhase === 'lifted';
            const nowLineShadowClass = isDark
              ? 'shadow-[0_2px_8px_rgba(0,0,0,0.34),0_6px_16px_-3px_rgba(0,0,0,0.36)]'
              : 'shadow-[0_2px_6px_rgba(42,26,20,0.12),0_6px_14px_-3px_rgba(42,26,20,0.12)]';

            return (
              <div
                key={`track-${day}`}
                data-day={day.toLowerCase()}
                className="routine-day-row relative h-[5.75rem] px-6 py-[3px] bg-transparent transition-colors"
              >
                <div className="relative w-full h-full">
                  {/* Live Current Time Vertical Indicator for Today only (slightly taller than top-1/bottom-1 tiles, above z-10 tiles, below z-20 fogs & z-[35] lifted tile) */}
                  {isToday && isNowVisible && nowLeftPercent !== null && (
                    <>
                      <motion.div
                        initial={{ scaleY: 0, opacity: 0 }}
                        animate={{ scaleY: 1, opacity: 1 }}
                        transition={{
                          opacity: { duration: 0.24, delay: baseDelay + 0.15, ease: EASE_OUT_EXPO },
                          scaleY: {
                            type: 'spring',
                            stiffness: 300,
                            damping: 22,
                            mass: 0.82,
                            delay: baseDelay + 0.15,
                          },
                        }}
                        style={{
                          left: `${nowLeftPercent}%`,
                          marginLeft: '-1.25px',
                          transformOrigin: 'center center',
                        }}
                        className="absolute top-0 bottom-0 w-[2.5px] z-[15] pointer-events-none"
                      >
                        <motion.span
                          aria-hidden="true"
                          initial={false}
                          animate={{ opacity: isHighlightedLiftedOverNow ? 0.55 : 1 }}
                          transition={{
                            duration: isHighlightedLiftedOverNow ? 0.24 : 0.3,
                            delay: isHighlightedLiftedOverNow ? 0 : 0.12,
                            ease: EASE_OUT_EXPO,
                          }}
                          className={`block w-full h-full rounded-full ${
                            isDark ? 'bg-[#E07862]' : 'bg-[#B4432C]'
                          } ${nowLineShadowClass}`}
                        />
                      </motion.div>

                      {/* Smooth foreground depth-pass overlay sharing identical top-0 bottom-0 geometry so the rising tile clips cleanly ahead of the Now line */}
                      {isHighlightedOverlappingNow && (
                        <motion.div
                          key="now-line-passthrough"
                          aria-hidden="true"
                          initial={
                            shouldReduceMotion
                              ? { opacity: 1 }
                              : { scaleY: 1, opacity: 1 }
                          }
                          animate={
                            isHighlightedLiftedOverNow
                              ? shouldReduceMotion
                                ? { opacity: 0 }
                                : { scaleY: 0, opacity: 0 }
                              : shouldReduceMotion
                              ? { opacity: 1 }
                              : { scaleY: 1, opacity: 1 }
                          }
                          transition={
                            shouldReduceMotion
                              ? { duration: 0.16, ease: EASE_OUT_EXPO }
                              : isHighlightedLiftedOverNow
                              ? {
                                  scaleY: { duration: 0.24, ease: EASE_OUT_EXPO },
                                  opacity: { duration: 0.2, ease: EASE_OUT_EXPO },
                                }
                              : {
                                  scaleY: { duration: 0.28, delay: 0.12, ease: EASE_OUT_EXPO },
                                  opacity: { duration: 0.24, delay: 0.12, ease: EASE_OUT_EXPO },
                                }
                          }
                          style={{
                            left: `${nowLeftPercent}%`,
                            marginLeft: '-1.25px',
                            transformOrigin: 'top center',
                          }}
                          className={`absolute top-0 bottom-0 w-[2.5px] rounded-full z-[36] pointer-events-none ${
                            isDark ? 'bg-[#E07862]' : 'bg-[#B4432C]'
                          } ${nowLineShadowClass}`}
                        />
                      )}
                    </>
                  )}

                  {/* Scheduled Flight / Class Slots (py-[3px] inside py-[3px] row matches day tile py-1.5 height exactly) */}
                  <div className="w-full h-full py-[3px]">
                    <div className="relative w-full h-full">
                      {positionedItems.length === 0 ? (
                        <div
                          className={`h-full flex items-center justify-center text-xs font-sans ${
                            isDark ? 'text-stone-500' : 'text-stone-400'
                          }`}
                        >
                          No classes scheduled for {day}
                        </div>
                      ) : (
                        <AnimatePresence initial={false} custom={allowGroupTransition}>
                          {positionedItems.map(
                            ({
                              event: evt,
                              originalIdx,
                              isDimmed,
                              laneIndex,
                              laneCount,
                              logicalEventKey,
                              renderKey,
                            }) => {
                              const isHighlighted = highlightedEventKey === logicalEventKey;
                              const slotLeftPercent = isCompactViewport
                                ? calculateSlotGeometry(evt.startTime, evt.endTime, safeTotalMinutes)
                                    .leftPercent
                                : 0;
                              const shouldAnimateSlot =
                                !isDynamicMountRef.current &&
                                (!isCompactViewport || slotLeftPercent <= 58);

                              return (
                                <SlotCard
                                  key={renderKey}
                                  eventContentKey={logicalEventKey}
                                  event={evt}
                                  onSelect={onSelectEvent}
                                  theme={theme}
                                  isDimmed={isDimmed}
                                  isHighlighted={isHighlighted}
                                  highlightPhase={isHighlighted ? highlightPhase : null}
                                  highlightSeq={highlightSeq}
                                  totalDayMinutes={safeTotalMinutes}
                                  startupDelay={
                                    baseDelay +
                                    Math.min(0.28, 0.05 + dayIdx * 0.042 + originalIdx * 0.028)
                                  }
                                  animateEntrance={shouldAnimateSlot}
                                  animateDynamicMount={allowGroupTransition}
                                  laneIndex={laneIndex}
                                  laneCount={laneCount}
                                />
                              );
                            }
                          )}
                        </AnimatePresence>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          </div>
          </div>
        </div>
      </div>
      </div>
  </div>
);
});
