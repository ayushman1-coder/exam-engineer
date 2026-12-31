/** Every exam on the site, in the order of the menus. */
export const EXAM_PLACES = [
  { key: "main", href: "/years", label: "JEE Main", about: "By year, shift or chapter, with AIEEE", also: ["/chapters", "/papers"] },
  { key: "advanced", href: "/advanced", label: "JEE Advanced", about: "Paper 1 and Paper 2 of every year", also: [] },
  { key: "neet", href: "/neet", label: "NEET", about: "NEET (UG) and AIPMT papers", also: [] },
  { key: "bitsat", href: "/bitsat", label: "BITSAT", about: "Practice papers on each year’s pattern", also: [] },
  { key: "nda", href: "/nda", label: "NDA", about: "Mathematics and General Ability", also: [] },
  { key: "ssc", href: "/ssc", label: "SSC", about: "CGL and CHSL, in English and Hindi", also: [] },
] as const satisfies ReadonlyArray<{ key: string; href: string; label: string; about: string; also: readonly string[] }>;
