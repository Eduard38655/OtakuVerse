import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import "./MediaCatalog.css";

interface MediaCardProps {
  title: string;
  image?: string | null;
  to: string;
  children?: ReactNode;
  posterOnly?: boolean;
  horizontal?: boolean;
  hideTitle?: boolean;
}

function MediaCard({
  title,
  image,
  to,
  children,
  posterOnly = false,
  horizontal = false,
  hideTitle = false,
}: MediaCardProps) {
  const [failedImage, setFailedImage] = useState<string | null>(null);

  return (
    <article className={`media-card${horizontal ? " media-card--horizontal" : ""}`}>
      <Link
        className="media-card__link"
        to={to}
        aria-label={posterOnly ? title : undefined}
        title={posterOnly ? title : undefined}
      >
        <div className="media-card__poster">
          {image && failedImage !== image ? (
            <img
              src={image}
              alt={title}
              loading="lazy"
              onError={() => setFailedImage(image)}
            />
          ) : (
            <span className="media-card__poster-fallback">
              {hideTitle ? "◈" : title}
            </span>
          )}
          {image && !horizontal && (
            <span className="media-card__poster-title">{title}</span>
          )}
        </div>
      </Link>
      {horizontal && !posterOnly && (
        <div className="media-card__horizontal-content">
          {!hideTitle && (
            <Link className="media-card__title media-card__title--horizontal" to={to}>
              {title}
            </Link>
          )}
          {children && <div className="media-card__extra">{children}</div>}
        </div>
      )}
      {!horizontal && children && (
        <div className="media-card__extra">{children}</div>
      )}
    </article>
  );
}

export default MediaCard;
