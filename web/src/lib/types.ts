export type DescriptionSegment =
	| { type: 'text'; text: string }
	| { type: 'link'; label: string; href: string };

export type ContentBlock =
	| { type: 'heading'; text: string }
	| { type: 'paragraph'; segments: DescriptionSegment[] }
	| { type: 'image'; image: string; alt: string; caption: string }
	| { type: 'quote'; text: string; attribution: string };

export type LanguageClassName = 'java' | 'python' | 'kotlin' | 'javascript' | 'sass';

export interface Language {
	label: string;
	className: string;
	color?: string | null;
}

export interface ProjectLink {
	label: string;
	href: string;
}

export interface GalleryImage {
	image: string;
	alt: string;
}

export interface ReorderItem {
	id: number;
	sortOrder: number;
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
	sections: ContentBlock[];
	year: number | null;
	languages: Language[];
	tags: string[];
	links: ProjectLink[];
	visible: boolean;
	featured: boolean;
	sortOrder: number;
}

export type NewProject = Omit<Project, 'id'>;
