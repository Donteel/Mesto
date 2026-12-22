import type { BannerView } from "./presentation";
import styles from "./banners.module.css";

/** A picture in the 300x250 format; people who ask their device for less
 * motion see the first frame. The title next to it says what it is about. */
export function BannerPicture({
  image,
}: {
  image: NonNullable<BannerView["image"]>;
}) {
  return (
    <picture className={styles.picture}>
      {image.still && (
        <source
          media="(prefers-reduced-motion: reduce)"
          srcSet={image.still}
          type="image/webp"
        />
      )}
      {}
      <img
        src={image.src}
        alt=""
        width={600}
        height={500}
        loading="lazy"
        decoding="async"
      />
    </picture>
  );
}
