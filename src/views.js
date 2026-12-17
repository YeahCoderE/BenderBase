// The pages listed in the sidebar. Part views filter parts, file views filter files.
export const VIEW_GROUPS = [
  {
    title: 'חלקים',
    items: [
      { id: 'all', label: 'כל החלקים', icon: '▦', match: () => true },
      { id: 'not-made', label: 'לא יוצר', icon: '○', match: (p) => p.made.value === 'no' },
      { id: 'made', label: 'יוצר', icon: '✓', match: (p) => p.made.value === 'yes' },
      { id: 'not-printed', label: 'לא הודפס', icon: '○', match: (p) => p.printed.value === 'no' },
      { id: 'printed', label: 'הודפס', icon: '✓', match: (p) => p.printed.value === 'yes' },
      { id: 'other', label: 'אחר', icon: '◆', match: (p) => p.made.value === 'other' || p.printed.value === 'other' },
    ],
  },
  {
    title: 'קבצים',
    items: [
      { id: 'files', label: 'כל הקבצים', icon: '▤', files: true, match: () => true },
      { id: 'models', label: 'מודלים תלת-ממדיים', icon: '⬡', files: true, match: (f) => f.kind === 'model' },
      { id: 'images', label: 'תמונות', icon: '▣', files: true, match: (f) => f.kind === 'image' },
    ],
  },
];

export const VIEWS = VIEW_GROUPS.flatMap((group) => group.items);
