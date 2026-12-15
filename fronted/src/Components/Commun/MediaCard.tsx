import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import "./MediaCatalog.css";

interface MediaCardProps {
  title: string;
  image?: string | null;
  to: string;
  children?: ReactNode;
  posterOnly?: boolean;
}

function MediaCard({
  title,
  image,
  to,
  children,
  posterOnly = false,
}: MediaCardProps) {
  const [failedImage, setFailedImage] = useState<string | null>(null);

  return (
    <article className="media-card">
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
            <span>{title}</span>
          )}
        </div>
        {!posterOnly && <h3 className="media-card__title">{title}</h3>}
      </Link>
      {children && <div className="media-card__extra">{children}</div>}
    </article>
  );
}

export default MediaCard;
