import { describe, expect, it } from 'vitest';
import { align, alike } from '../../tools/voice/align.ts';

describe('matching what is heard with what is written', () => {
  it('takes spellings that sound the same for the same', () => {
    expect(alike('ওরে বাবা রে!', 'ওরে বাবারে')).toBe(1);
    expect(alike('খেলা হবে!', 'ঝাড়ু')).toBeLessThan(0.5);
  });

  it('joins the stretches a line was read in, and leaves out what is no line', () => {
    const lines = ['ওরে বাবা রে!', 'আপা আসবে! আপা আসবে!', 'জয় বাংলা!'];
    const heard = ['লং পজ', 'ওরে বাবা রে', 'আপা আসবে', 'আপা আসবে', 'জয় বাংলা'];
    expect(align(lines, heard)).toEqual([
      [1, 1],
      [2, 3],
      [4, 4],
    ]);
  });

  it('gives a line nothing rather than the words of another', () => {
    const lines = ['ওরে বাবা রে!', 'খেলা হবে!', 'জয় বাংলা!'];
    expect(align(lines, ['ওরে বাবারে', 'আমি কিছু করি নাই', 'জয় বাংলা'])).toEqual([[0, 0], null, [2, 2]]);
  });
});
