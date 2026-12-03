import React, { useEffect, useId, useRef } from 'react';

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

/**
 * Accessible native <dialog> modal following Modern Web Guidance:
 * - Opened via showModal() for native top-layer, inert background, focus containment, and Esc handling
 * - Progressive closedby="any" with Safari pointer-outside fallback
 * - No redundant role="dialog" or aria-modal attributes
 */
export function ModalDialog({ open, onClose, title, subtitle, children }: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    const handleClose = () => {
      el.returnValue = '';
      onClose();
    };
    el.addEventListener('close', handleClose);
    return () => el.removeEventListener('close', handleClose);
  }, [onClose]);

  const isOutside = (e: React.PointerEvent<HTMLDialogElement>) => {
    const el = dialogRef.current;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      onPointerDown={(e) => {
        if (!('closedBy' in HTMLDialogElement.prototype)) {
          pressedOutsideRef.current = isOutside(e);
        }
      }}
      onPointerUp={(e) => {
        if (
          !('closedBy' in HTMLDialogElement.prototype) &&
          pressedOutsideRef.current &&
          isOutside(e)
        ) {
          dialogRef.current?.close();
        }
        pressedOutsideRef.current = false;
      }}
    >
      <div className="bg-surface text-on-surface border border-outline rounded-card shadow-[0_20px_50px_rgba(0,8,20,0.18)] overflow-hidden">
        <header className="px-2xl py-lg border-b border-outline flex items-start justify-between gap-md">
          <div>
            <h1 id={titleId} className="font-headline text-headline-md text-on-surface">
              {title}
            </h1>
            {subtitle && (
              <p className="font-body text-body-sm text-on-surface-variant mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={() => dialogRef.current?.close()}
            className="w-8 h-8 rounded-full bg-surface-subtle hover:bg-surface-muted flex items-center justify-center text-on-surface-variant transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>
        <div className="p-2xl max-h-[75vh] overflow-y-auto">{children}</div>
      </div>
    </dialog>
  );
}
