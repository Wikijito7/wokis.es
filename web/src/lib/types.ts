export type DescriptionSegment =
	| { type: 'text'; text: string }
	| { type: 'link'; label: string; href: string };

export type LanguageClassName = 'java' | 'python' | 'kotlin' | 'javascript' | 'sass';

export interface Language {
	label: string;
	className: LanguageClassName;
}

export interface ProjectLink {
	label: string;
	href: string;
}

export interface Project {
	id: number;
	title: string;
	featuredTitle?: string | null;
	description: DescriptionSegment[];
	image: string;
	imageAlt: string;
	languages: Language[];
	links: ProjectLink[];
	visible: boolean;
	featured: boolean;
	sortOrder: number;
}

export type NewProject = Omit<Project, 'id'>;
