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

export interface GalleryImage {
	image: string;
	alt: string;
}

export interface Project {
	id: number;
	slug: string;
	title: string;
	featuredTitle?: string | null;
	description: DescriptionSegment[];
	longDescription: DescriptionSegment[];
	image: string;
	imageAlt: string;
	gallery: GalleryImage[];
	year: number | null;
	languages: Language[];
	tags: string[];
	links: ProjectLink[];
	visible: boolean;
	featured: boolean;
	sortOrder: number;
}

export type NewProject = Omit<Project, 'id'>;
