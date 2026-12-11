import type { PortfolioData } from "./content.types";

export const PORTFOLIO_URL = "https://paras-kosambe.vercel.app/";

export type KnowledgeSection =
  | "profile"
  | "projects"
  | "certifications"
  | "experience"
  | "achievements"
  | "skills"
  | "artworks"
  | "resume"
  | "contact";

/** A structured, request-time knowledge base built from the same public rows as the site. */
export function buildPortfolioKnowledge(data: PortfolioData) {
  const site = data.site;
  const socials = data.socials.map(({ label, platform, url }) => ({ label, platform, url }));
  const certifications = data.certifications.map((item) => ({
    title: item.title,
    issuer: item.issuer || undefined,
    date: item.date_label || undefined,
    category: item.category || "Not specified",
    description: item.description || undefined,
    credentialId: item.credential_id || undefined,
    credentialUrl: item.credential_url || undefined,
    tags: item.tags,
  }));
  const certificationsByCategory = certifications.reduce<Record<string, typeof certifications>>(
    (groups, item) => {
      (groups[item.category] ??= []).push(item);
      return groups;
    },
    {},
  );

  return {
    profile: {
      name: [site?.hero_first_name, site?.hero_last_name].filter(Boolean).join(" "),
      role: site?.hero_role || undefined,
      disciplines: site?.hero_disciplines || undefined,
      introduction: site?.hero_description || site?.about_intro || undefined,
      biography: site?.about_bio ?? [],
      education: {
        degree: site?.education_degree || undefined,
        institution: site?.education_institution || undefined,
        status: site?.education_status || undefined,
      },
      careerGoal: site?.looking_for || undefined,
      currently: site?.currently ?? [],
    },
    projects: data.projects.map((item) => ({
      title: item.title,
      category: item.category,
      summary: item.description,
      overview: item.overview || undefined,
      problem: item.problem || undefined,
      solution: item.solution || undefined,
      technologies: item.technologies,
      keyFeatures: item.features,
      development: item.development || undefined,
      learningNotes: item.learnings,
      resultsAndMetrics: null,
      github: item.github_url || undefined,
      liveDemo: item.live_url || undefined,
      page: `${PORTFOLIO_URL}projects/${encodeURIComponent(item.slug)}`,
    })),
    certificationsByCategory,
    experience: data.experiences.map((item) => ({
      title: item.title,
      organization: item.organization,
      role: item.role,
      type: item.type,
      duration: item.date_range || undefined,
      location: item.location || undefined,
      description: item.description,
      responsibilities: item.responsibilities,
      technologies: item.technologies,
      publicLink: item.link_url || undefined,
    })),
    achievements: data.achievements.map((item) => ({
      title: item.title,
      category: item.category,
      organization: item.organization || undefined,
      date: item.date_label || undefined,
      details: item.description,
      tags: item.tags,
      link: item.link_url || undefined,
      linkLabel: item.link_label || undefined,
    })),
    skills: data.skills.map((item) => ({
      group: item.title,
      description: item.description || undefined,
      skills: item.skills,
    })),
    artworks: data.artworks.map((item) => ({
      title: item.title,
      category: item.category,
      medium: item.medium || undefined,
      year: item.year || undefined,
      description: item.description || undefined,
      tags: item.tags,
    })),
    other: {
      artPortfolio: site?.art_portfolio_url || undefined,
    },
    resume: data.resume
      ? {
          title: data.resume.title,
          updated: data.resume.updated_label || undefined,
          url: data.resume.file_url || undefined,
        }
      : null,
    contact: {
      email: site?.contact_email || undefined,
      whatsapp: site?.whatsapp_number || undefined,
      socials,
      portfolio: PORTFOLIO_URL,
    },
    counts: {
      projects: data.projects.length,
      certifications: data.certifications.length,
      experience: data.experiences.length,
      achievements: data.achievements.length,
      skillGroups: data.skills.length,
      artworks: data.artworks.length,
    },
  };
}

const sectionMatchers: Array<[KnowledgeSection, RegExp]> = [
  ["projects", /\bprojects?|case studies|selected work|portfolio work\b/i],
  ["certifications", /\bcertificates?|certifications?|credentials?\b/i],
  ["experience", /\binternships?|experience|job simulations?|roles?\b/i],
  ["achievements", /\bachievements?|hackathons?|awards?|milestones?\b/i],
  ["skills", /\bskills?|technologies|toolkit\b/i],
  ["artworks", /\bartworks?|sketch(?:es)?|commissions?|paras arts\b/i],
  ["resume", /\bresume|cv\b/i],
  ["contact", /\bcontact|email|linkedin|github|whatsapp|social links?\b/i],
];

export function identifyKnowledgeSections(question: string): KnowledgeSection[] {
  const sections = sectionMatchers
    .filter(([, pattern]) => pattern.test(question))
    .map(([section]) => section);
  if (sections.length) return sections;
  if (/\bparas\b|\bhis portfolio\b|\bhim\b/i.test(question)) return ["profile"];
  return [];
}

export function isPortfolioQuestion(question: string): boolean {
  return (
    identifyKnowledgeSections(question).length > 0 ||
    /\bparas\b|\bhis portfolio\b|\babout (?:him|the person)\b/i.test(question)
  );
}

function exactProjectMatch(
  projects: ReturnType<typeof buildPortfolioKnowledge>["projects"],
  question: string,
) {
  const normalized = question.toLowerCase();
  const exact = projects.find((project) => normalized.includes(project.title.toLowerCase()));
  if (exact) return exact;
  const queryWords = new Set(normalized.match(/[a-z0-9+#]+/g) ?? []);
  const ranked = projects
    .map((project) => {
      const titleWords = project.title.toLowerCase().match(/[a-z0-9+#]+/g) ?? [];
      const meaningful = titleWords.filter((word) => word.length > 2);
      const matched = meaningful.filter((word) => queryWords.has(word));
      return {
        project,
        matched: matched.length,
        ratio: matched.length / Math.max(1, meaningful.length),
      };
    })
    .sort((left, right) => right.ratio - left.ratio || right.matched - left.matched);
  return ranked[0] && ranked[0].matched > 0 && ranked[0].ratio >= 0.25
    ? ranked[0].project
    : undefined;
}

/** Broad requests get complete categories; detailed questions get the matching full record. */
export function selectPortfolioKnowledge(data: PortfolioData, question: string) {
  const knowledge = buildPortfolioKnowledge(data);
  const sections = identifyKnowledgeSections(question);
  const wantsEverything = /\b(all|every|everything|entire|complete|list|each)\b/i.test(question);
  const selected: Partial<typeof knowledge> = {};

  for (const section of sections) {
    if (section === "profile") selected.profile = knowledge.profile;
    else if (section === "projects") {
      const category = /data analytics/i.test(question)
        ? "data analytics"
        : /data science/i.test(question)
          ? "data science"
          : undefined;
      const match = wantsEverything ? undefined : exactProjectMatch(knowledge.projects, question);
      selected.projects = match
        ? [match]
        : category
          ? knowledge.projects.filter((project) =>
              project.category.toLowerCase().includes(category),
            )
          : knowledge.projects;
    } else if (section === "certifications")
      selected.certificationsByCategory = knowledge.certificationsByCategory;
    else if (section === "experience")
      selected.experience = /\binternships?\b/i.test(question)
        ? knowledge.experience.filter((item) => item.type?.toLowerCase() === "internship")
        : knowledge.experience;
    else if (section === "achievements") selected.achievements = knowledge.achievements;
    else if (section === "skills") selected.skills = knowledge.skills;
    else if (section === "artworks") {
      selected.artworks = knowledge.artworks;
      selected.other = knowledge.other;
    } else if (section === "resume") selected.resume = knowledge.resume;
    else if (section === "contact") selected.contact = knowledge.contact;
  }

  if (/\b(?:who is|tell me about|introduce)\b.*\bparas\b/i.test(question)) {
    Object.assign(selected, knowledge);
  }

  return {
    context: JSON.stringify(selected, null, 2),
    sections,
    links: sections.map(
      (section) =>
        ({
          profile: { label: "About Paras", href: "/about" },
          projects: { label: "Projects", href: "/projects" },
          certifications: { label: "Certifications", href: "/certifications" },
          experience: { label: "Experience", href: "/experience" },
          achievements: { label: "Achievements", href: "/achievements" },
          skills: { label: "Skills", href: "/skills" },
          artworks: { label: "Artworks", href: "/art" },
          resume: { label: "Resume", href: "/resume" },
          contact: { label: "Contact", href: "/contact" },
        })[section],
    ),
    suggestions: sections.length ? buildFollowUps(sections) : [],
  };
}

function buildFollowUps(sections: KnowledgeSection[]): string[] {
  const section = sections[0];
  const suggestions: Record<KnowledgeSection, string[]> = {
    profile: ["Show all of Paras’s projects", "What internships has Paras done?"],
    projects: ["Show Paras’s data science projects", "What technologies does he use?"],
    certifications: [
      "Show all of Paras’s achievements",
      "What skills do these certificates cover?",
    ],
    experience: ["Show all of Paras’s certificates", "What technologies has he used?"],
    achievements: ["List all of Paras’s projects", "Show all certificates"],
    skills: ["Show Paras’s data science projects", "What internships has Paras done?"],
    artworks: ["How can I contact Paras?", "Show all of Paras’s projects"],
    resume: ["What internships has Paras done?", "Show all of Paras’s skills"],
    contact: ["List all of Paras’s projects", "Show all certificates"],
  };
  return (
    section ? suggestions[section] : ["Tell me about Paras’s projects", "Show all certificates"]
  ).slice(0, 3);
}
