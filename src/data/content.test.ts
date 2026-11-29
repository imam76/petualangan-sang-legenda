import { expect, test } from 'bun:test';
import { formatContentIssues, validateContent } from '../core/content';
import { content } from './index';

test('konten game di src/data sah', () => {
  const issues = validateContent(content);
  // Pesan kegagalan langsung menunjuk entri yang bermasalah.
  expect(formatContentIssues(issues)).toBe('');
});
