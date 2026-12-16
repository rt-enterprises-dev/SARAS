import type { MetadataRoute } from "next";
import { CANONICAL_ORIGIN } from "@/lib/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SARAS — Schools, Colleges, Universities & Student Jobs in Nepal",
    short_name: "SARAS",
    description:
      "Inspired by Goddess Saraswati. Compare schools, colleges, universities, degrees, scholarships and student jobs across Nepal in one calm place.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#16181d",
    orientation: "portrait-primary",
    lang: "en",
    categories: ["education", "search", "jobs"],
    icons: [
      { src: "/favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/images/saras-mark.svg", sizes: "any", type: "image/svg+xml", purpose: "monochrome" },
    ],
    shortcuts: [
      { name: "Compare colleges", url: "/compare", description: "Compare up to three colleges side by side" },
      { name: "Find my match", url: "/match", description: "Four questions to shortlist your best-fit colleges" },
      { name: "Student jobs", url: "/jobs", description: "Internships, part-time roles and graduate openings" },
      { name: "Student tools", url: "/tools", description: "GPA converter, entrance practice, cost calculator" },
    ],
  };
}
