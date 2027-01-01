import type { CSSProperties } from "react";
import { groupOfCategory } from "@/features/services/groups";

// Categories outside the service sections (older and admin-added ones) that
// still have a clear line of work.
const extraIcons: Record<string, string> = {
  beauty: "beauty",
  cleaning: "cleaning",
  education: "education",
  "home-repair": "repair",
  fitness: "sport",
  photography: "events",
  "gifts-and-gift-sets": "events",
  "fine-artist": "design",
  "animal-zoopsychology": "pets",
};

// Shown where a cover photo would be until the master adds one: small icons of
// the master's line of work in the page's own palette.
export function CoverPattern({ category }: { category: string }) {
  const icons = extraIcons[category] ?? groupOfCategory(category);
  const mask = `url("/covers/${icons}.svg")`;
  return (
    <span
      aria-hidden="true"
      className="cover-pattern"
      style={{ "--cover-icons": mask } as CSSProperties}
    />
  );
}
