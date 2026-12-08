import type { ImageLoaderProps } from "next/image";

const CLOUDINARY_TRANSFORM_TOKEN_RE =
  /^(?:w_\d+|h_\d+|q_(?:auto(?::[a-z]+)?|\d+)|f_(?:auto|webp|avif|jxl|jpg|jpeg|png|gif|svg)|c_(?:fill|lfill|fill_pad|fit|mfit|limit|scale|crop|thumb|pad|lpad|mpad|imagga_crop|imagga_scale)|g_[a-zA-Z0-9:_]+|ar_[0-9.:]+|dpr_(?:auto|[0-9.]+)|e_[a-zA-Z0-9:_-]+|b_[a-zA-Z0-9:#_-]+|bo_[a-zA-Z0-9:#_-]+|fl_[a-zA-Z0-9._-]+|t_[a-zA-Z0-9_-]+|l_[a-zA-Z0-9:_/-]+|u_[a-zA-Z0-9:_/-]+|x_-?\d+|y_-?\d+|z_[0-9.]+|a_(?:auto_left|auto_right|exif|hflip|vflip|ignore|-?\d+)|r_(?:max|\d+(?::\d+)*)|o_\d+|co_[a-zA-Z0-9:#_-]+|cs_[a-zA-Z0-9_-]+)$/;

function isTransformationSegment(segment: string): boolean {
  if (!segment) return false;
  const tokens = segment.split(",");
  return tokens.length > 0 && tokens.every((token) => CLOUDINARY_TRANSFORM_TOKEN_RE.test(token));
}

function buildTransformSegment(width: number, quality?: number): string {
  const safeWidth = Math.max(1, Math.round(width));
  const q = quality ? `q_${quality}` : "q_auto";
  return `f_auto,c_limit,w_${safeWidth},${q}`;
}

/**
 * Custom Next.js image loader that delegates image resizing, format selection
 * (`f_auto`), and quality optimization (`q_auto`) directly to Cloudinary CDN,
 * bypassing Vercel's `/_next/image` proxy.
 */
export default function cloudinaryLoader({
  src,
  width,
  quality,
}: ImageLoaderProps): string {
  if (!src || src.startsWith("data:") || src.startsWith("blob:")) {
    return src;
  }

  const transformSegment = buildTransformSegment(width, quality);

  // Relative local paths (e.g. /images/logo.png) are served directly without Vercel proxy
  if (src.startsWith("/")) {
    return src;
  }

  if (src.startsWith("http://") || src.startsWith("https://")) {
    try {
      const url = new URL(src);

      // Cloudinary delivery URLs (upload or fetch)
      if (url.hostname === "res.cloudinary.com" || url.hostname.endsWith(".cloudinary.com")) {
        const deliveryMarkers = ["/image/upload/", "/image/fetch/"];
        const marker = deliveryMarkers.find((m) => url.pathname.includes(m));

        if (marker) {
          const markerIdx = url.pathname.indexOf(marker);
          const prefix = url.pathname.slice(0, markerIdx + marker.length);
          const rest = url.pathname.slice(markerIdx + marker.length);

          if (marker === "/image/upload/") {
            const segments = rest.split("/");
            let insertIdx = 0;

            // Preserve any existing chained transformation segments (e.g. c_fill,ar_1:1)
            // before appending our responsive width/format/quality transformation.
            while (insertIdx < segments.length - 1 && isTransformationSegment(segments[insertIdx])) {
              insertIdx++;
            }

            segments.splice(insertIdx, 0, transformSegment);
            url.pathname = `${prefix}${segments.join("/")}`;
          } else {
            // /image/fetch/[transforms/]<remote_url>
            const firstSlash = rest.indexOf("/");
            const firstSeg = firstSlash !== -1 ? rest.slice(0, firstSlash) : "";
            if (firstSeg && isTransformationSegment(firstSeg)) {
              url.pathname = `${prefix}${firstSeg}/${transformSegment}/${rest.slice(firstSlash + 1)}`;
            } else {
              url.pathname = `${prefix}${transformSegment}/${rest}`;
            }
          }

          if (url.protocol === "http:") {
            url.protocol = "https:";
          }
          return url.toString();
        }
      }

      // Unsplash URLs support direct CDN transformations without Vercel proxy
      if (url.hostname === "images.unsplash.com") {
        url.searchParams.set("auto", "format");
        url.searchParams.set("fit", "max");
        url.searchParams.set("w", String(Math.max(1, Math.round(width))));
        if (quality) {
          url.searchParams.set("q", String(quality));
        } else if (!url.searchParams.has("q")) {
          url.searchParams.set("q", "80");
        }
        return url.toString();
      }

      // Other external URLs: return directly without going through Vercel /_next/image
      return src;
    } catch {
      return src;
    }
  }

  // Fallback for bare Cloudinary public IDs if ever passed
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  if (cloudName && cloudName !== "placeholder_cloud_name") {
    const cleanId = src.replace(/^\/+/, "");
    return `https://res.cloudinary.com/${cloudName}/image/upload/${transformSegment}/${cleanId}`;
  }

  return src;
}
