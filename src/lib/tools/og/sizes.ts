/** Image sizes for social sharing. */

export type SizeId = "og" | "x" | "linkedin" | "pinterest";

export interface SocialSize {
  id: SizeId;
  label: string;
  /** Where it is used. */
  use: string;
  width: number;
  height: number;
  /** File name stem for downloads. */
  file: string;
}

export const SIZES: SocialSize[] = [
  { id: "og", label: "Open Graph / Facebook", use: "og:image for Facebook, WhatsApp, Slack and most sites", width: 1200, height: 630, file: "og-image" },
  { id: "x", label: "X (Twitter)", use: "Images posted on X (16:9); link cards use the Open Graph image", width: 1200, height: 675, file: "x-image" },
  { id: "linkedin", label: "LinkedIn", use: "LinkedIn's recommended size for link and post images", width: 1200, height: 627, file: "linkedin-image" },
  { id: "pinterest", label: "Pinterest", use: "Pins (2:3, portrait)", width: 1000, height: 1500, file: "pinterest-pin" },
];

export const sizeInfo = (id: SizeId): SocialSize => SIZES.find((s) => s.id === id) ?? SIZES[0];

export const fileName = (size: SocialSize, ext: "png" | "jpg") => `${size.file}-${size.width}x${size.height}.${ext}`;
