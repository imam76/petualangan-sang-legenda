import { Story } from 'inkjs';
import {
  STORY_FUNCTIONS,
  type StoryHost,
  type StoryRunner,
  type StoryStep,
  type StoryValue,
} from '../core';

/**
 * Penjalan naskah Ink. Satu-satunya tempat di game yang memakai `inkjs`; core
 * hanya mengenal antarmuka `StoryRunner`. Tidak ada yang disimpan di antara dua
 * langkah: keadaan naskah dimuat dari `saved` dan dikembalikan lagi sebagai teks.
 */

/** Tag judul ada di bagian atas naskah, jadi ikut menempel di baris pertama; bukan bagian cerita. */
const TITLE_TAG = /^judul\s*:/;

function open(script: string, host: StoryHost): Story {
  const story = new Story(script);
  story.onError = (message) => {
    throw new Error(`Naskah gagal dijalankan: ${message}`);
  };
  for (const def of STORY_FUNCTIONS) {
    story.BindExternalFunction(
      def.name,
      (...args: StoryValue[]) => host.call(def.name, args),
      def.pure,
    );
  }
  return story;
}

/** Jalankan naskah sampai butuh pilihan atau tamat, dan kumpulkan teks yang muncul. */
function advance(story: Story): StoryStep {
  const lines: { text: string; tags: string[] }[] = [];
  while (story.canContinue) {
    const text = (story.Continue() ?? '').trim();
    const tags = (story.currentTags ?? []).filter((tag) => !TITLE_TAG.test(tag));
    if (text !== '' || tags.length > 0) lines.push({ text, tags });
  }
  const choices = story.currentChoices.map((choice) => ({
    index: choice.index,
    text: choice.text.trim(),
    tags: [...(choice.tags ?? [])],
  }));
  return { saved: story.state.ToJson(), lines, choices, ended: choices.length === 0 };
}

export const inkRunner: StoryRunner = {
  begin(script, seed, host) {
    const story = open(script, host);
    // Keacakan bawaan Ink (urutan acak, RANDOM) mengikuti seed dari core, bukan jam.
    story.state.storySeed = seed;
    return advance(story);
  },
  choose(script, saved, index, host) {
    const story = open(script, host);
    story.state.LoadJson(saved);
    story.ChooseChoiceIndex(index);
    return advance(story);
  },
};
