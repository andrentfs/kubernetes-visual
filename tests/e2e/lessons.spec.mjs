// Percorre todos os passos de todas as lições nos dois idiomas.
import { test, expect } from '@playwright/test';
import { open, blocks, installStepVisitor } from './helpers.mjs';

for (const block of blocks) for (const lang of ['pt', 'en']) {
  test(`todos os passos abrem sem erro e sem sobreposição (${lang}) · ${block.name}`, async ({ page }) => {
    const errors = await open(page, 'intro-1', lang);
    await installStepVisitor(page,block);
    const {count, overlaps} = await page.evaluate(async () => {
      const overlaps = [];
      let count = 0;
      for (const lesson of window.sweepLessons) {
        for (let i = 0; i < lesson.steps.length; i++) {
          const hash = await window.visitLessonStep(lesson, i);
          const bad = window.__audit();
          if (bad.length) overlaps.push(hash + ': ' + JSON.stringify(bad));
          count++;
        }
      }
      return {count, overlaps};
    });
    expect(count).toBeGreaterThan(0);
    expect(overlaps, 'setas atravessando blocos').toEqual([]);
    expect(errors, 'erros de console').toEqual([]);
  });
}
