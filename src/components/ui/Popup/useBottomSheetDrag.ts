import { useEffect, useRef, type RefObject } from "react";

const MOBILE_MEDIA_QUERY = "(max-width: 768px)";
const DIRECTION_LOCK_THRESHOLD = 6;
const DISMISS_RATIO = 0.3;
const DISMISS_VELOCITY = 0.5;
const DISMISS_MIN_VELOCITY_OFFSET = 40;

interface UseBottomSheetDragOptions {
    enabled: boolean;
    open?: boolean;
    hasDialogNode: boolean;
    dialogRef: RefObject<HTMLDivElement | null>;
    backdropRef: RefObject<HTMLDivElement | null>;
    contentRef: RefObject<HTMLDivElement | null>;
    handleAreaRef: RefObject<HTMLDivElement | null>;
    headerRef: RefObject<HTMLDivElement | null>;
    onDismiss: () => void;
}

function isMobileViewport(): boolean {
    if (typeof window === "undefined") {
        return false;
    }

    return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
}

function hasScrolledAncestor(
    target: EventTarget | null,
    boundary: HTMLElement | null,
): boolean {
    if (!(target instanceof HTMLElement) || !boundary) {
        return false;
    }

    let current: HTMLElement | null = target;

    while (current && current !== boundary) {
        const style = window.getComputedStyle(current);
        const overflowY = style.overflowY;
        const isScrollable =
            (overflowY === "auto" || overflowY === "scroll") &&
            current.scrollHeight > current.clientHeight;

        if (isScrollable && current.scrollTop > 0) {
            return true;
        }

        current = current.parentElement;
    }

    return boundary.scrollTop > 0;
}

function isInteractiveDragExcluded(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) {
        return false;
    }

    return Boolean(
        target.closest('input[type="range"], [data-no-sheet-drag="true"]'),
    );
}

export function useBottomSheetDrag({
    enabled,
    open,
    hasDialogNode,
    dialogRef,
    backdropRef,
    contentRef,
    handleAreaRef,
    headerRef,
    onDismiss,
}: UseBottomSheetDragOptions) {
    const onDismissRef = useRef(onDismiss);

    useEffect(() => {
        onDismissRef.current = onDismiss;
    }, [onDismiss]);

    useEffect(() => {
        if (open === false && enabled) {
            return;
        }

        const dialogEl = dialogRef.current;
        if (dialogEl) {
            dialogEl.style.transition = "";
            dialogEl.style.transform = "";
        }

        const backdropEl = backdropRef.current;
        if (backdropEl) {
            backdropEl.style.transition = "";
            backdropEl.style.opacity = "";
        }
    }, [open, enabled, hasDialogNode, dialogRef, backdropRef]);

    useEffect(() => {
        const dialogEl = dialogRef.current;
        if (!enabled || !hasDialogNode || !dialogEl) {
            return;
        }

        let active = false;
        let isDragging = false;
        let lockedDirection: "vertical" | "horizontal" | null = null;
        let startedOnHandle = false;
        let startX = 0;
        let startY = 0;
        let lastY = 0;
        let lastTime = 0;
        let currentOffset = 0;
        let velocity = 0;
        let cleanupRafId: number | null = null;

        const cancelCleanupRaf = () => {
            if (cleanupRafId !== null) {
                window.cancelAnimationFrame(cleanupRafId);
                cleanupRafId = null;
            }
        };

        const resetInlineStyles = () => {
            dialogEl.style.transition = "";
            dialogEl.style.transform = "";

            const backdropEl = backdropRef.current;
            if (backdropEl) {
                backdropEl.style.transition = "";
                backdropEl.style.opacity = "";
            }
        };

        const applyDragOffset = (offset: number) => {
            const clampedOffset = Math.max(0, offset);
            currentOffset = clampedOffset;

            dialogEl.style.transition = "none";
            dialogEl.style.transform = `translate3d(0, ${clampedOffset}px, 0)`;

            const backdropEl = backdropRef.current;
            if (backdropEl) {
                const height = dialogEl.offsetHeight || 300;
                const progress = Math.min(1, clampedOffset / height);
                backdropEl.style.transition = "none";
                backdropEl.style.opacity = String(1 - progress);
            }
        };

        const finishDrag = (shouldAttemptDismiss: boolean) => {
            const wasDragging = isDragging;
            const offset = currentOffset;
            const releaseVelocity = velocity;

            active = false;
            isDragging = false;
            lockedDirection = null;
            startedOnHandle = false;
            currentOffset = 0;
            velocity = 0;

            if (!wasDragging) {
                return;
            }

            const sheetHeight = dialogEl.offsetHeight || 300;
            const meetsDistanceThreshold = offset > sheetHeight * DISMISS_RATIO;
            const meetsVelocityThreshold =
                releaseVelocity > DISMISS_VELOCITY &&
                offset > DISMISS_MIN_VELOCITY_OFFSET;

            if (
                shouldAttemptDismiss &&
                (meetsDistanceThreshold || meetsVelocityThreshold)
            ) {
                onDismissRef.current();

                // Restore transition after React/Ariakit processes the close state:
                // - If closed, CSS [data-leave] smoothly finishes sliding to 100%.
                // - If close was prevented (e.g. while submitting), it springs back to 0.
                cancelCleanupRaf();
                cleanupRafId = window.requestAnimationFrame(() => {
                    cleanupRafId = window.requestAnimationFrame(() => {
                        cleanupRafId = null;
                        resetInlineStyles();
                    });
                });
                return;
            }

            resetInlineStyles();
        };

        const isFromHandleOrHeader = (target: EventTarget | null) => {
            if (!(target instanceof Node)) {
                return false;
            }

            return Boolean(
                handleAreaRef.current?.contains(target) ||
                    headerRef.current?.contains(target),
            );
        };

        const handleTouchStart = (e: TouchEvent) => {
            if (!isMobileViewport() || e.touches.length !== 1) {
                return;
            }

            if (isInteractiveDragExcluded(e.target)) {
                return;
            }

            cancelCleanupRaf();

            const touch = e.touches[0];
            active = true;
            isDragging = false;
            lockedDirection = null;
            startedOnHandle = isFromHandleOrHeader(e.target);
            startX = touch.clientX;
            startY = touch.clientY;
            lastY = touch.clientY;
            lastTime = e.timeStamp;
            currentOffset = 0;
            velocity = 0;
        };

        const handleTouchMove = (e: TouchEvent) => {
            if (!active || e.touches.length !== 1) {
                return;
            }

            const touch = e.touches[0];
            const deltaX = touch.clientX - startX;
            const deltaY = touch.clientY - startY;

            if (lockedDirection === null) {
                if (
                    Math.abs(deltaX) < DIRECTION_LOCK_THRESHOLD &&
                    Math.abs(deltaY) < DIRECTION_LOCK_THRESHOLD
                ) {
                    return;
                }

                if (Math.abs(deltaX) > Math.abs(deltaY)) {
                    lockedDirection = "horizontal";
                    active = false;
                    return;
                }

                if (deltaY <= 0) {
                    if (!startedOnHandle) {
                        active = false;
                        return;
                    }
                } else if (
                    !startedOnHandle &&
                    hasScrolledAncestor(e.target, contentRef.current)
                ) {
                    active = false;
                    return;
                }

                lockedDirection = "vertical";
                isDragging = true;
                startY = touch.clientY;
                lastY = touch.clientY;
                lastTime = e.timeStamp;
                return;
            }

            if (!isDragging) {
                return;
            }

            const dragOffset = touch.clientY - startY;

            if (dragOffset <= 0 && !startedOnHandle) {
                applyDragOffset(0);
                return;
            }

            if (e.cancelable) {
                e.preventDefault();
            }

            const dt = e.timeStamp - lastTime;
            if (dt > 0) {
                velocity = (touch.clientY - lastY) / dt;
            }
            lastY = touch.clientY;
            lastTime = e.timeStamp;

            applyDragOffset(dragOffset);
        };

        const handleTouchEnd = () => {
            if (!active) {
                return;
            }
            finishDrag(true);
        };

        const handleTouchCancel = () => {
            if (!active) {
                return;
            }
            finishDrag(false);
        };

        const handleMouseDown = (e: MouseEvent) => {
            if (
                e.button !== 0 ||
                !isMobileViewport() ||
                !handleAreaRef.current?.contains(e.target as Node)
            ) {
                return;
            }

            cancelCleanupRaf();

            active = true;
            isDragging = true;
            lockedDirection = "vertical";
            startedOnHandle = true;
            startX = e.clientX;
            startY = e.clientY;
            lastY = e.clientY;
            lastTime = e.timeStamp;
            currentOffset = 0;
            velocity = 0;

            const handleMouseMove = (moveEvent: MouseEvent) => {
                if (!active || !isDragging) {
                    return;
                }

                const dt = moveEvent.timeStamp - lastTime;
                if (dt > 0) {
                    velocity = (moveEvent.clientY - lastY) / dt;
                }
                lastY = moveEvent.clientY;
                lastTime = moveEvent.timeStamp;

                applyDragOffset(moveEvent.clientY - startY);
            };

            const handleMouseUp = () => {
                window.removeEventListener("mousemove", handleMouseMove);
                window.removeEventListener("mouseup", handleMouseUp);
                finishDrag(true);
            };

            window.addEventListener("mousemove", handleMouseMove);
            window.addEventListener("mouseup", handleMouseUp);
        };

        dialogEl.addEventListener("touchstart", handleTouchStart, {
            passive: true,
        });
        dialogEl.addEventListener("touchmove", handleTouchMove, {
            passive: false,
        });
        dialogEl.addEventListener("touchend", handleTouchEnd, { passive: true });
        dialogEl.addEventListener("touchcancel", handleTouchCancel, {
            passive: true,
        });
        dialogEl.addEventListener("mousedown", handleMouseDown);

        return () => {
            cancelCleanupRaf();
            dialogEl.removeEventListener("touchstart", handleTouchStart);
            dialogEl.removeEventListener("touchmove", handleTouchMove);
            dialogEl.removeEventListener("touchend", handleTouchEnd);
            dialogEl.removeEventListener("touchcancel", handleTouchCancel);
            dialogEl.removeEventListener("mousedown", handleMouseDown);
        };
    }, [
        enabled,
        hasDialogNode,
        dialogRef,
        backdropRef,
        contentRef,
        handleAreaRef,
        headerRef,
    ]);
}
