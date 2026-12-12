import { socialLink } from "@/config/social";

/**
 * Short promises shown near calls to action ("Fixed quote before we start ·
 * …"). Hidden until Johnry confirms each one is true for every project.
 */
export const trustStrip = {
  // TODO-JOHNRY: confirm these three promises, then set `confirmed: true`.
  confirmed: false,
  items: ["Fixed quote before we start", "You own 100% of the code", "30 days of free bug fixes after launch"],
};

/**
 * "Verified elsewhere": profiles where a client can check work history and
 * reviews, shown near the contact forms. Each one is hidden until its URL is
 * real; filled ones are also added to the Person/Organization sameAs.
 */
export const verifiedProfiles: { name: string; url: string }[] = [
  { name: "LinkedIn", url: socialLink("linkedin").url },
  // TODO-JOHNRY: paste your Upwork profile URL (https://www.upwork.com/freelancers/…).
  { name: "Upwork", url: "TODO-JOHNRY: Upwork profile URL" },
  // TODO-JOHNRY: paste your Clutch profile URL (https://clutch.co/profile/…).
  { name: "Clutch", url: "TODO-JOHNRY: Clutch profile URL" },
];
