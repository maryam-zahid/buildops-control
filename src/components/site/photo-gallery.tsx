/* Evidence photos are served through the guarded file route. */

type PhotoGalleryProps = {
  photos: { id: string; fileName?: string }[];
  label: string;
};

export default function PhotoGallery({ photos, label }: PhotoGalleryProps) {
  if (photos.length === 0) {
    return <p className="app-description">No photos attached.</p>;
  }

  return (
    <ul aria-label={label} className="flex flex-wrap gap-3">
      {photos.map((photo, index) => {
        const href = `/api/files/progress-photos/${photo.id}`;

        return (
          <li key={photo.id}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="block overflow-hidden rounded-lg border border-border hover:border-primary-text"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- private files are served by an authenticated route, not the image optimiser */}
              <img
                src={href}
                alt={photo.fileName ?? `${label} ${index + 1}`}
                loading="lazy"
                className="h-24 w-24 object-cover tablet:h-28 tablet:w-28"
              />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
