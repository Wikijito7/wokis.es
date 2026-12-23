import type {
	ContentBlock,
	DescriptionSegment,
	Language,
	NewProject,
	Project,
	ProjectLink
} from '#lib/types';

export interface EditableSegment {
	type: 'text' | 'link';
	text: string;
	label: string;
	href: string;
}

export type EditableBlock =
	| { type: 'heading'; text: string }
	| { type: 'paragraph'; segments: EditableSegment[] }
	| { type: 'image'; image: string; alt: string; caption: string }
	| { type: 'quote'; text: string; attribution: string };

export interface ProjectForm {
	slug: string;
	title: string;
	featuredTitle: string;
	description: EditableSegment[];
	longDescription: EditableSegment[];
	sections: EditableBlock[];
	image: string;
	imageAlt: string;
	gallery: { image: string; alt: string }[];
	year: string;
	languages: Language[];
	tags: string;
	links: ProjectLink[];
	visible: boolean;
	featured: boolean;
	sortOrder: number;
}

function toEditableSegments(segments: DescriptionSegment[]): EditableSegment[] {
	return segments.map((segment): EditableSegment => {
		if (segment.type === 'text') {
			return { type: 'text', text: segment.text, label: '', href: '' };
		}
		return { type: 'link', text: '', label: segment.label, href: segment.href };
	});
}

function toEditableBlock(block: ContentBlock): EditableBlock {
	switch (block.type) {
		case 'heading':
			return { type: 'heading', text: block.text };
		case 'paragraph':
			return { type: 'paragraph', segments: toEditableSegments(block.segments) };
		case 'image':
			return { type: 'image', image: block.image, alt: block.alt, caption: block.caption };
		case 'quote':
			return { type: 'quote', text: block.text, attribution: block.attribution };
	}
}

export function toForm(project: Project): ProjectForm {
	return {
		slug: project.slug,
		title: project.title,
		featuredTitle: project.featuredTitle ?? '',
		description: toEditableSegments(project.description),
		longDescription: toEditableSegments(project.longDescription),
		sections: project.sections.map(toEditableBlock),
		image: project.image,
		imageAlt: project.imageAlt,
		gallery: project.gallery.map((image) => ({ ...image })),
		year: String(project.year ?? ''),
		languages: project.languages.map((language) => ({ ...language })),
		tags: project.tags.join(', '),
		links: project.links.map((link) => ({ ...link })),
		visible: project.visible,
		featured: project.featured,
		sortOrder: project.sortOrder
	};
}

function buildSegments(segments: EditableSegment[]): DescriptionSegment[] {
	const result: DescriptionSegment[] = [];
	for (const segment of segments) {
		if (segment.type === 'text') {
			if (segment.text.trim()) {
				result.push({ type: 'text', text: segment.text });
			}
		} else {
			const label = segment.label.trim();
			const href = segment.href.trim();
			if (!label || !href) {
				throw new Error('Every description link segment needs a label and an href.');
			}
			result.push({ type: 'link', label, href });
		}
	}
	return result;
}

function buildSections(blocks: EditableBlock[]): ContentBlock[] {
	if (blocks.length > 50) {
		throw new Error('Too many content blocks.');
	}

	const result: ContentBlock[] = [];
	for (const block of blocks) {
		switch (block.type) {
			case 'heading': {
				const text = block.text.trim();
				if (!text) {
					throw new Error('Content block heading text is required.');
				}
				result.push({ type: 'heading', text });
				break;
			}
			case 'paragraph':
				result.push({ type: 'paragraph', segments: buildSegments(block.segments) });
				break;
			case 'image': {
				const image = block.image.trim();
				if (!image) continue;
				result.push({
					type: 'image',
					image,
					alt: block.alt.trim(),
					caption: block.caption.trim()
				});
				break;
			}
			case 'quote': {
				const text = block.text.trim();
				if (!text) {
					throw new Error('Content block quote text is required.');
				}
				result.push({
					type: 'quote',
					text,
					attribution: block.attribution.trim()
				});
				break;
			}
		}
	}
	return result;
}

function parseYear(value: string): number | null {
	const trimmed = value.trim();
	if (!trimmed) return null;
	if (!/^\d+$/.test(trimmed)) {
		throw new Error('Year must be a number between 1900 and 2100.');
	}
	const year = Number(trimmed);
	if (year < 1900 || year > 2100) {
		throw new Error('Year must be a number between 1900 and 2100.');
	}
	return year;
}

export function buildProjectPayload(form: ProjectForm): NewProject {
	const title = form.title.trim();
	if (!title) {
		throw new Error('Title is required.');
	}

	const description = buildSegments(form.description);
	const longDescription = buildSegments(form.longDescription);

	const gallery = form.gallery
		.map(({ image, alt }) => ({ image: image.trim(), alt: alt.trim() }))
		.filter(({ image }) => image);

	const tags: string[] = [];
	for (const entry of form.tags.split(',')) {
		const tag = entry.trim();
		if (tag && !tags.includes(tag)) {
			tags.push(tag);
		}
	}

	const languages: Language[] = [];
	for (const language of form.languages) {
		const label = language.label.trim();
		if (!label) {
			throw new Error('Every language needs a label.');
		}
		languages.push({ label, className: language.className, color: language.color ?? null });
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
		slug: form.slug.trim(),
		title,
		featuredTitle: form.featuredTitle.trim() || null,
		description,
		longDescription,
		sections: buildSections(form.sections),
		image: form.image.trim(),
		imageAlt: form.imageAlt.trim(),
		gallery,
		year: parseYear(form.year),
		languages,
		tags,
		links,
		visible: form.visible,
		featured: form.featured,
		sortOrder: Number.isFinite(form.sortOrder) ? form.sortOrder : 0
	};
}
