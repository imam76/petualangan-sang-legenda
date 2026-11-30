import { type ContentIndex, indexContent } from '../core';
import { contentDb } from '../data';
import { inkRunner } from './ink-runner';

export { inkRunner };

/**
 * Konten game lengkap dengan penjalan naskahnya: inilah yang dipakai game,
 * simulasi, dan test yang memainkan cerita. Melempar error kalau konten tidak sah.
 */
export function loadGameContent(): ContentIndex {
  return indexContent(contentDb, inkRunner);
}
