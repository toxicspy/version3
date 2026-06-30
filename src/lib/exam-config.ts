import {
  Stethoscope,
  Zap,
  BookOpen,
  BarChart2,
  Shield,
  Scale,
  GraduationCap,
  Calculator,
  Cpu,
  Award,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type ExamCategory = {
  name: string;
  slug: string;
  icon: LucideIcon;
  color: string;
  matchSlugs: string[];
};

export const EXAM_CATEGORIES: ExamCategory[] = [
  {
    name: "NEET",
    slug: "neet",
    icon: Stethoscope,
    color: "text-rose-500",
    matchSlugs: ["neet"],
  },
  {
    name: "JEE",
    slug: "jee",
    icon: Zap,
    color: "text-yellow-500",
    matchSlugs: ["jee"],
  },
  {
    name: "CUET",
    slug: "cuet",
    icon: BookOpen,
    color: "text-blue-500",
    matchSlugs: ["cuet"],
  },
  {
    name: "CAT",
    slug: "cat",
    icon: BarChart2,
    color: "text-purple-500",
    matchSlugs: ["cat"],
  },
  {
    name: "NDA",
    slug: "nda",
    icon: Shield,
    color: "text-green-600",
    matchSlugs: ["nda"],
  },
  {
    name: "CLAT",
    slug: "clat",
    icon: Scale,
    color: "text-amber-600",
    matchSlugs: ["clat"],
  },
  {
    name: "UG",
    slug: "ug",
    icon: GraduationCap,
    color: "text-sky-500",
    matchSlugs: ["ug"],
  },
  {
    name: "CA",
    slug: "ca",
    icon: Calculator,
    color: "text-teal-500",
    matchSlugs: ["ca"],
  },
  {
    name: "GATE",
    slug: "gate",
    icon: Cpu,
    color: "text-indigo-500",
    matchSlugs: ["gate"],
  },
  {
    name: "PGCET",
    slug: "pgcet",
    icon: Award,
    color: "text-orange-500",
    matchSlugs: ["pgcet"],
  },
];

export function getExamCategory(slug: string): ExamCategory | undefined {
  return EXAM_CATEGORIES.find((e) => e.slug === slug);
}

export function matchExamSlug(paperSlug: string, categorySlug: string): boolean {
  const category = getExamCategory(categorySlug);
  if (!category) return false;
  const lower = paperSlug.toLowerCase();
  return category.matchSlugs.some((s) => lower.includes(s));
}
