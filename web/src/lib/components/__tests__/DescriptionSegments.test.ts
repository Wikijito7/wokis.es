import { render } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import type { DescriptionSegment } from '../../types';
import DescriptionSegments from '../DescriptionSegments.svelte';

function normalizedText(node: Element): string {
	return (node.textContent ?? '').replace(/\s+/g, ' ').trim();
}

describe('DescriptionSegments', () => {
	it('renders text segments as plain text in order', () => {
		const segments: DescriptionSegment[] = [
			{ type: 'text', text: 'First segment ' },
			{ type: 'text', text: 'Second segment' }
		];

		const { container } = render(DescriptionSegments, { segments });

		expect(normalizedText(container)).toBe('First segment Second segment');
		expect(container.querySelectorAll('a')).toHaveLength(0);
	});

	it('renders a link segment as a real anchor with label, href, and target="_blank"', () => {
		const segments: DescriptionSegment[] = [
			{ type: 'link', label: 'Cadox', href: 'https://cadox8.es' }
		];

		const { container } = render(DescriptionSegments, { segments });

		const links = container.querySelectorAll('a');
		expect(links).toHaveLength(1);

		const link = links[0];
		expect(link).toBeInstanceOf(HTMLAnchorElement);
		expect(link.getAttribute('href')).toBe('https://cadox8.es');
		expect(link.getAttribute('target')).toBe('_blank');
		expect(link.textContent).toBe('Cadox');
	});

	it('renders mixed text and link segments in their original order', () => {
		const segments: DescriptionSegment[] = [
			{ type: 'text', text: 'ProjectAlpha was a Minecraft server co-developed with ' },
			{ type: 'link', label: 'Cadox', href: 'https://cadox8.es' },
			{ type: 'text', text: '.' }
		];

		const { container } = render(DescriptionSegments, { segments });

		expect(normalizedText(container)).toBe(
			'ProjectAlpha was a Minecraft server co-developed with Cadox.'
		);

		const links = container.querySelectorAll('a');
		expect(links).toHaveLength(1);
		expect(links[0].textContent).toBe('Cadox');
		expect(links[0].getAttribute('href')).toBe('https://cadox8.es');

		const fullText = normalizedText(container);
		const beforeIndex = fullText.indexOf('ProjectAlpha was a Minecraft server');
		const linkIndex = fullText.indexOf('Cadox');
		const afterIndex = fullText.indexOf('.', linkIndex);
		expect(beforeIndex).toBeGreaterThanOrEqual(0);
		expect(linkIndex).toBeGreaterThan(beforeIndex);
		expect(afterIndex).toBeGreaterThan(linkIndex);
	});

	it('renders HTML-ish characters in text segments as literal text, not DOM', () => {
		const payload = '<b>bold</b><script>alert(1)</script>';
		const segments: DescriptionSegment[] = [{ type: 'text', text: payload }];

		const { container } = render(DescriptionSegments, { segments });

		expect(container.querySelector('b')).toBeNull();
		expect(container.querySelector('script')).toBeNull();
		expect(container.textContent?.trim()).toBe(payload);
		expect(container.querySelectorAll('*')).toHaveLength(0);
	});

	it('renders nothing when the segment list is empty', () => {
		const { container } = render(DescriptionSegments, { segments: [] });

		expect(normalizedText(container)).toBe('');
		expect(container.querySelectorAll('a')).toHaveLength(0);
		expect(container.querySelectorAll('*')).toHaveLength(0);
	});
});
