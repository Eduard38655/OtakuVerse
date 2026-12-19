import {
  Children,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type ReactNode,
} from "react";
import "./MediaCatalog.css";

interface CarouselProps {
  label: string;
  heading?: string;
  previousLabel: string;
  nextLabel: string;
  children: ReactNode;
  showControls?: boolean;
  wide?: boolean;
}

function Carousel({
  label,
  heading,
  previousLabel,
  nextLabel,
  children,
  showControls = true,
  wide = false,
}: CarouselProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const firstGroupRef = useRef<HTMLDivElement>(null);
  const groupWidthRef = useRef(0);
  const resumeTimerRef = useRef<number | null>(null);
  const items = Children.toArray(children);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [viewportMaxWidth, setViewportMaxWidth] = useState<number>();
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  const measure = useCallback(() => {
    const viewport = viewportRef.current;
    const firstGroup = firstGroupRef.current;
    if (!viewport || !firstGroup) return;

    const width = firstGroup.getBoundingClientRect().width;
    if (width <= 0) return;

    groupWidthRef.current = width;
    const availableWidth =
      viewport.parentElement?.parentElement?.clientWidth ?? viewport.clientWidth;
    const maxWidth = width < availableWidth ? width : undefined;
    setViewportMaxWidth((current) =>
      current === maxWidth ? current : maxWidth,
    );
    viewport.scrollLeft = showControls ? width : 0;
  }, [showControls]);

  useLayoutEffect(() => {
    measure();
    const viewport = viewportRef.current;
    const firstGroup = firstGroupRef.current;
    if (!viewport || !firstGroup) return;

    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(firstGroup);
    return () => observer.disconnect();
  }, [items.length, measure]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(mediaQuery.matches);
    mediaQuery.addEventListener("change", updatePreference);
    return () => mediaQuery.removeEventListener("change", updatePreference);
  }, []);

  useEffect(
    () => () => {
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
    },
    [],
  );

  const pauseInteraction = () => {
    setInteracting(true);
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
    }
  };

  const resumeAfterInteraction = () => {
    pauseInteraction();
    resumeTimerRef.current = window.setTimeout(
      () => setInteracting(false),
      1200,
    );
  };

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!showControls || !viewport || items.length < 2 || hovered || focused || interacting || reducedMotion) {
      return;
    }

    let frame = 0;
    let lastTimestamp = 0;
    const advance = (timestamp: number) => {
      if (lastTimestamp > 0) {
        viewport.scrollLeft += Math.min(timestamp - lastTimestamp, 40) * 0.025;
      }
      lastTimestamp = timestamp;
      frame = window.requestAnimationFrame(advance);
    };

    frame = window.requestAnimationFrame(advance);
    return () => window.cancelAnimationFrame(frame);
  }, [focused, hovered, interacting, items.length, reducedMotion, showControls]);

  const handleScroll = () => {
    const viewport = viewportRef.current;
    const groupWidth = groupWidthRef.current;
    if (!showControls || !viewport || groupWidth <= 0) return;

    if (viewport.scrollLeft < groupWidth * 0.5) {
      viewport.scrollLeft += groupWidth;
    } else if (viewport.scrollLeft >= groupWidth * 1.95) {
      viewport.scrollLeft -= groupWidth;
    }
  };

  const scrollOneCard = (direction: -1 | 1) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const card = viewport.querySelector<HTMLElement>(".media-carousel__item");
    const gap = Number.parseFloat(
      getComputedStyle(viewport).getPropertyValue("--carousel-gap"),
    );
    resumeAfterInteraction();
    viewport.scrollBy({
      left: direction * ((card?.getBoundingClientRect().width ?? 220) + (gap || 16)),
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setFocused(false);
    }
  };

  return (
    <div
      className={`media-carousel${showControls ? "" : " media-carousel--static"}${wide ? " media-carousel--wide" : ""}`}
      style={{ maxWidth: viewportMaxWidth }}
      role="region"
      aria-label={label}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onPointerDown={pauseInteraction}
      onPointerUp={resumeAfterInteraction}
      onTouchStart={pauseInteraction}
      onTouchEnd={resumeAfterInteraction}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={handleBlur}
    >
      {heading && (
        <div className="media-carousel__heading-row">
          <h2>{heading}</h2>
          {showControls && (
            <div className="media-carousel__heading-controls">
              <button
                className="media-carousel__control media-carousel__control--compact"
                type="button"
                aria-label={previousLabel}
                onClick={() => scrollOneCard(-1)}
                disabled={items.length < 2}
              >
                <span aria-hidden="true">‹</span>
              </button>
              <button
                className="media-carousel__control media-carousel__control--compact"
                type="button"
                aria-label={nextLabel}
                onClick={() => scrollOneCard(1)}
                disabled={items.length < 2}
              >
                <span aria-hidden="true">›</span>
              </button>
            </div>
          )}
        </div>
      )}
      {showControls && !heading && (
        <button
          className="media-carousel__control media-carousel__control--previous"
          type="button"
          aria-label={previousLabel}
          onClick={() => scrollOneCard(-1)}
          disabled={items.length < 2}
        >
          <span aria-hidden="true">‹</span>
        </button>
      )}
      <div
        className="media-carousel__viewport"
        ref={viewportRef}
        onScroll={handleScroll}
        tabIndex={0}
      >
        {(showControls ? [0, 1, 2] : [0]).map((groupIndex) => (
          <div
            className="media-carousel__group"
            key={groupIndex}
            ref={groupIndex === 0 ? firstGroupRef : undefined}
            aria-hidden={showControls && groupIndex !== 1}
            inert={showControls && groupIndex !== 1}
          >
            {items.map((item, itemIndex) => (
              <div className="media-carousel__item" key={itemIndex}>
                {item}
              </div>
            ))}
          </div>
        ))}
      </div>
      {showControls && !heading && (
        <button
          className="media-carousel__control media-carousel__control--next"
          type="button"
          aria-label={nextLabel}
          onClick={() => scrollOneCard(1)}
          disabled={items.length < 2}
        >
          <span aria-hidden="true">›</span>
        </button>
      )}
    </div>
  );
}

export default Carousel;
