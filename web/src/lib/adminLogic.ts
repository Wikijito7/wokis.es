import type {
	DescriptionSegment,
	Language,
	NewProject,
	Project,
	ProjectLink
} from '#lib/types';

interface EditableSegment {
	type: 'text' | 'link';
	text: string;
	label: string;
	href: string;
}

export interface ProjectForm {
	title: string;
	featuredTitle: string;
	description: EditableSegment[];
	image: string;
	imageAlt: string;
	languages: Language[];
	links: ProjectLink[];
	visible: boolean;
	featured: boolean;
	sortOrder: number;
}

export function toForm(project: Project): ProjectForm {
	return {
		title: project.title,
		featuredTitle: project.featuredTitle ?? '',
		description: project.description.map((segment): EditableSegment => {
			if (segment.type === 'text') {
				return { type: 'text', text: segment.text, label: '', href: '' };
			}
			return { type: 'link', text: '', label: segment.label, href: segment.href };
		}),
		image: project.image,
		imageAlt: project.imageAlt,
		languages: project.languages.map((language) => ({ ...language })),
		links: project.links.map((link) => ({ ...link })),
		visible: project.visible,
		featured: project.featured,
		sortOrder: project.sortOrder
	};
}

export function buildProjectPayload(form: ProjectForm): NewProject {
	const title = form.title.trim();
	if (!title) {
		throw new Error('Title is required.');
	}

	const description: DescriptionSegment[] = [];
	for (const segment of form.description) {
		if (segment.type === 'text') {
			if (segment.text.trim()) {
				description.push({ type: 'text', text: segment.text });
			}
		} else {
			const label = segment.label.trim();
			const href = segment.href.trim();
			if (!label || !href) {
				throw new Error('Every description link segment needs a label and an href.');
			}
			description.push({ type: 'link', label, href });
		}
	}

	const languages: Language[] = [];
	for (const language of form.languages) {
		const label = language.label.trim();
		if (!label) {
			throw new Error('Every language needs a label.');
		}
		languages.push({ label, className: language.className });
	}

	const links: ProjectLink[] = [];
	for (const link of form.links) {
		const label = link.label.trim();
		const href = link.href.trim();
		if (!label && !href) continue;
		if (!label || !href) {
			throw new Error('Every project link needs a label and an href.');
		}
		links.push({ label, href });
	}

	return {
		title,
		featuredTitle: form.featuredTitle.trim() || null,
		description,
		image: form.image.trim(),
		imageAlt: form.imageAlt.trim(),
		languages,
		links,
		visible: form.visible,
		featured: form.featured,
		sortOrder: Number.isFinite(form.sortOrder) ? form.sortOrder : 0
	};
}

export function computeReorder(
	projects: Project[],
	id: number,
	direction: 'up' | 'down'
): Array<{ id: number; sortOrder: number }> {
	const list = [...projects].sort((a, b) => a.sortOrder - b.sortOrder);
	const index = list.findIndex((item) => item.id === id);
	const step = direction === 'up' ? -1 : 1;
	const target = index + step;
	if (index < 0 || target < 0 || target >= list.length) return [];

	const [moved] = list.splice(index, 1);
	list.splice(target, 0, moved);
	return list
		.map((item, order) => ({ id: item.id, sortOrder: order, current: item.sortOrder }))
		.filter(({ sortOrder, current }) => current !== sortOrder)
		.map(({ id: itemId, sortOrder }) => ({ id: itemId, sortOrder }));
}
