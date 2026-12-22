import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";

type HandleOrientation = "vertical" | "horizontal";

interface ResizeHandleProps {
  label: string;
  valueNow: number;
  valueMin: number;
  valueMax: number;
  /** "vertical" = barre verticale qui redimensionne horizontalement ; "horizontal" = barre horizontale qui redimensionne verticalement. */
  orientation?: HandleOrientation;
  onDelta: (delta: number) => void;
  onReset?: () => void;
  className?: string;
}

/**
 * Poignée de redimensionnement accessible : glisser-déposer à la souris/tactile,
 * flèches clavier, double-clic pour réinitialiser la taille.
 */
export default function ResizeHandle({
  label,
  valueNow,
  valueMin,
  valueMax,
  orientation = "vertical",
  onDelta,
  onReset,
  className = "",
}: ResizeHandleProps) {
  const dragRef = useRef<{ last: number; pointerId: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const stopDragging = useCallback((event?: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const pointerId = dragRef.current.pointerId;
    dragRef.current = null;
    setDragging(false);
    document.body.classList.remove("sb-resizing-col", "sb-resizing-row");
    if (event) {
      try {
        if (event.currentTarget.hasPointerCapture(pointerId)) event.currentTarget.releasePointerCapture(pointerId);
      } catch {
        // le pointeur a déjà été libéré par le navigateur
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      document.body.classList.remove("sb-resizing-col", "sb-resizing-row");
    };
  }, []);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.preventDefault();
    event.stopPropagation();
    const start = orientation === "horizontal" ? event.clientY : event.clientX;
    dragRef.current = { last: start, pointerId: event.pointerId };
    setDragging(true);
    document.body.classList.add(orientation === "horizontal" ? "sb-resizing-row" : "sb-resizing-col");
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // pointer capture non supporté : on garde les événements suivants sur la poignée
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const current = orientation === "horizontal" ? event.clientY : event.clientX;
    const delta = current - drag.last;
    if (delta === 0) return;
    drag.last = current;
    onDelta(delta);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    let delta = 0;
    if (orientation === "horizontal") {
      if (event.key === "ArrowUp") delta = -16;
      else if (event.key === "ArrowDown") delta = 16;
    } else {
      if (event.key === "ArrowLeft") delta = -16;
      else if (event.key === "ArrowRight") delta = 16;
    }
    if (delta !== 0) {
      event.preventDefault();
      onDelta(delta);
      return;
    }
    if (event.key === "Home" && onReset) {
      event.preventDefault();
      onReset();
    }
  };

  return (
    <div
      role="separator"
      aria-label={label}
      aria-orientation={orientation}
      aria-valuenow={Math.round(valueNow)}
      aria-valuemin={Math.round(valueMin)}
      aria-valuemax={Math.round(valueMax)}
      tabIndex={0}
      title={`${label} — glisser ou utiliser les flèches (double-clic pour réinitialiser)`}
      data-orientation={orientation}
      data-dragging={dragging ? "true" : "false"}
      className={`sb-resize-handle no-drag ${className}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={stopDragging}
      onPointerCancel={stopDragging}
      onLostPointerCapture={stopDragging}
      onDoubleClick={() => onReset?.()}
      onKeyDown={handleKeyDown}
    />
  );
}
