/**
 * Logos for the homepage "client platforms" band, matched by name against
 * Studio → Homepage → client platforms (case and spacing ignored). Names with
 * no logo here are shown as text.
 */
export interface ClientLogo {
  src: string;
  width: number;
  height: number;
  alt: string;
  /** The image is a mark without the name, so the name is printed under it. */
  markOnly?: boolean;
  rounded?: boolean;
}

const chiloquin: ClientLogo = {
  src: "/images/clients/chiloquin-equipment-rentals.png",
  width: 320,
  height: 232,
  alt: "Chiloquin Equipment Rentals logo",
};

const LOGOS: Record<string, ClientLogo> = {
  ochospitalbeds: {
    src: "/images/clients/oc-hospital-beds.png",
    width: 320,
    height: 320,
    alt: "OC Hospital Beds logo",
    rounded: true,
  },
  peptidepunch: {
    src: "/images/clients/peptide-punch.png",
    width: 320,
    height: 281,
    alt: "Peptide Punch logo",
  },
  signatureoutsourcing: {
    src: "/images/clients/signature-outsourcing.png",
    width: 320,
    height: 312,
    alt: "Signature Outsourcing logo",
  },
  barakobrews: {
    src: "/images/clients/barakobrews.png",
    width: 98,
    height: 98,
    alt: "BarakoBrews logo",
    markOnly: true,
  },
  chiloquinrentals: chiloquin,
  chiloquinequipmentrentals: chiloquin,
  sugarsplash: {
    src: "/images/clients/sugar-splash.png",
    width: 320,
    height: 289,
    alt: "Sugar Splash logo",
  },
};

export function clientLogo(name: string): ClientLogo | null {
  return LOGOS[name.toLowerCase().replace(/[^a-z0-9]/g, "")] ?? null;
}
