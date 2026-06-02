import HorizontalRule from '@tiptap/extension-horizontal-rule';
import { mergeAttributes } from '@tiptap/core';

/**
 * Scene / section break, rendered as three centered dots.
 *
 * Extends the built-in horizontal rule so the `setHorizontalRule` command and the
 * `***` input rule keep working, but renders the ornament as real DOM content
 * instead of a CSS `::before` on `<hr>`. `<hr>` is a void element, and generated
 * content on it is rendered inconsistently across browsers and not at all in
 * PDF/EPUB export — putting the dots in the markup makes them show everywhere.
 *
 * `parseHTML` still recognises a plain `<hr>` (e.g. from imported manuscripts or
 * older saved chapters) so those load as scene breaks too.
 */
export const SceneBreak = HorizontalRule.extend({
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        'data-scene-break': 'true',
        role: 'separator',
        contenteditable: 'false',
      }),
      ['span', { class: 'scene-break-dots' }, '• • •'],
    ];
  },

  parseHTML() {
    return [{ tag: 'hr' }, { tag: 'div[data-scene-break]' }];
  },
});
