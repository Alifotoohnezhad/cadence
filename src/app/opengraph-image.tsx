import { OG_IMAGE_ALT, OG_IMAGE_SIZE, renderCadenceOgImage } from "@/lib/seo/og-card";

export const alt = OG_IMAGE_ALT;
export const size = OG_IMAGE_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return renderCadenceOgImage();
}
