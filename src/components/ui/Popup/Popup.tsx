"use client";

import {
    Dialog,
    DialogDismiss,
    DialogHeading,
    type DialogProps,
} from "@ariakit/react";
import cn from "clsx";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { useBottomSheetDrag } from "./useBottomSheetDrag";
import styles from "./Popup.module.scss";

export interface PopupClassNames {
    popup?: string;
    backdrop?: string;
    handle?: string;
    header?: string;
    title?: string;
    content?: string;
    closeButton?: string;
}

export interface PopupProps
    extends Omit<DialogProps, "children" | "className" | "title"> {
    children?: ReactNode;
    title?: ReactNode;
    className?: string;
    classNames?: PopupClassNames;
    closeButtonLabel?: string;
    mobileBottomSheet?: boolean;
}

export const Popup = ({
    children,
    title,
    className,
    classNames,
    closeButtonLabel = "Закрыть",
    mobileBottomSheet = false,
    backdrop,
    ref,
    ...dialogProps
}: PopupProps) => {
    const dialogRef = useRef<HTMLDivElement | null>(null);
    const [hasDialogNode, setHasDialogNode] = useState(false);
    const backdropRef = useRef<HTMLDivElement | null>(null);
    const contentRef = useRef<HTMLDivElement | null>(null);
    const handleAreaRef = useRef<HTMLDivElement | null>(null);
    const headerRef = useRef<HTMLDivElement | null>(null);
    const dismissButtonRef = useRef<HTMLButtonElement | null>(null);

    const mergedDialogRef = useCallback(
        (node: HTMLDivElement | null) => {
            dialogRef.current = node;
            setHasDialogNode(Boolean(node));

            if (typeof ref === "function") {
                ref(node);
            } else if (ref && typeof ref === "object" && "current" in ref) {
                (ref as { current: HTMLDivElement | null }).current = node;
            }
        },
        [ref],
    );

    const handleDragDismiss = useCallback(() => {
        dismissButtonRef.current?.click();
    }, []);

    useBottomSheetDrag({
        enabled: mobileBottomSheet,
        open: dialogProps.open,
        hasDialogNode,
        dialogRef,
        backdropRef,
        contentRef,
        handleAreaRef,
        headerRef,
        onDismiss: handleDragDismiss,
    });

    return (
        <Dialog
            unmountOnHide={mobileBottomSheet}
            {...dialogProps}
            ref={mergedDialogRef}
            modal
            backdrop={
                backdrop ?? (
                    <div
                        ref={backdropRef}
                        className={cn(
                            styles.backdrop,
                            mobileBottomSheet && styles.bottomSheetBackdrop,
                            classNames?.backdrop,
                        )}
                    />
                )
            }
            className={cn(
                styles.popup,
                mobileBottomSheet && styles.bottomSheet,
                className,
                classNames?.popup,
            )}
        >
            {mobileBottomSheet && (
                <div
                    ref={handleAreaRef}
                    className={styles.handleArea}
                    aria-hidden="true"
                >
                    <span className={cn(styles.handle, classNames?.handle)} />
                </div>
            )}
            <div
                ref={headerRef}
                className={cn(styles.header, classNames?.header)}
            >
                {title && (
                    <DialogHeading
                        className={cn(styles.title, classNames?.title)}
                    >
                        {title}
                    </DialogHeading>
                )}
                <DialogDismiss
                    ref={dismissButtonRef}
                    className={cn(styles.closeButton, classNames?.closeButton)}
                    aria-label={closeButtonLabel}
                >
                    <span aria-hidden="true">×</span>
                </DialogDismiss>
            </div>
            <div
                ref={contentRef}
                className={cn(styles.content, classNames?.content)}
            >
                {children}
            </div>
        </Dialog>
    );
};

Popup.displayName = "Popup";

export default Popup;
