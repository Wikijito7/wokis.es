import type { Language, Project } from '#lib/types';

let projectsCache: Project[] | null = null;
let languagesCache: Language[] | null = null;
const projectBySlug = new Map<string, Project>();

export function peekProjects(): Project[] {
	return projectsCache ? [...projectsCache] : [];
}

export function hasProjectsCache(): boolean {
	return projectsCache !== null;
}

export function rememberProjects(projects: Project[]): void {
	projectsCache = projects;
	const slugs = new Set<string>();
	for (const project of projects) {
		slugs.add(project.slug);
		projectBySlug.set(project.slug, project);
	}
	for (const slug of projectBySlug.keys()) {
		if (!slugs.has(slug)) {
			projectBySlug.delete(slug);
		}
	}
}

export function peekLanguages(): Language[] {
	return languagesCache ?? [];
}

export function rememberLanguages(languages: Language[]): void {
	languagesCache = languages;
}

export function peekProject(slug: string): Project | null {
	return projectBySlug.get(slug) ?? null;
}

export function rememberProject(slug: string, project: Project): void {
	projectBySlug.set(slug, project);
}

export function peekMoreProjects(slug: string): Project[] {
	return peekProjects()
		.filter((p) => p.visible && p.slug !== slug)
		.slice(0, 3);
}

export function clearDataCache(): void {
	projectsCache = null;
	languagesCache = null;
	projectBySlug.clear();
}
