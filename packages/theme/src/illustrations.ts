/**
 * Food and concept illustrations as platform-neutral shapes (64×64 viewBox): rendered by
 * `@fitpack/ui-web` (SVG elements) and `@fitpack/ui-native` (react-native-svg). Decorative
 * only; the visible label always carries the meaning.
 */

export type TIllustrationTag = 'path' | 'circle' | 'ellipse' | 'rect' | 'g';
export type TIllustrationNode = [
  tag: TIllustrationTag,
  attrs: Record<string, string | number>,
  children?: TIllustrationNode[],
];

export const ILLUSTRATION_DATA = {
  potato: [
    [
      'ellipse',
      { cx: '32', cy: '35', rx: '23', ry: '16', transform: 'rotate(-16 32 35)', fill: '#C38D55' },
    ],
    [
      'ellipse',
      { cx: '28', cy: '31', rx: '15', ry: '8', transform: 'rotate(-16 28 31)', fill: '#D9A970' },
    ],
    [
      'g',
      { fill: '#946235' },
      [
        ['circle', { cx: '20', cy: '38', r: '1.8' }],
        ['circle', { cx: '36', cy: '27', r: '1.6' }],
        ['circle', { cx: '42', cy: '40', r: '1.8' }],
        ['circle', { cx: '30', cy: '44', r: '1.4' }],
      ],
    ],
  ],
  onion: [
    ['path', { d: 'M32 14c-4 7-15 12-15 26a15 15 0 0 0 30 0c0-14-11-19-15-26Z', fill: '#B85C8A' }],
    [
      'path',
      { d: 'M32 18c-2 7-7 13-7 22s3 14 7 14', stroke: '#8E3F69', strokeWidth: '2', fill: 'none' },
    ],
    [
      'path',
      { d: 'M32 18c2 7 7 13 7 22s-3 14-7 14', stroke: '#8E3F69', strokeWidth: '2', fill: 'none' },
    ],
    [
      'path',
      {
        d: 'M30 8c0 4 1 6 2 7 1-1 3-4 5-6',
        stroke: '#6FA83A',
        strokeWidth: '2.5',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
    [
      'path',
      {
        d: 'M28 55l-2 3m6-3v4m4-4 2 3',
        stroke: '#C7A27A',
        strokeWidth: '1.8',
        strokeLinecap: 'round',
      },
    ],
  ],
  garlic: [
    [
      'path',
      {
        d: 'M32 14c-6 8-18 12-18 26 0 10 8 15 18 15s18-5 18-15c0-14-12-18-18-26Z',
        fill: '#F2ECE0',
      },
    ],
    [
      'path',
      {
        d: 'M32 16c-4 9-9 14-9 24 0 7 4 12 9 14M32 16c4 9 9 14 9 24 0 7-4 12-9 14',
        stroke: '#D8CDB8',
        strokeWidth: '2',
        fill: 'none',
      },
    ],
    ['path', { d: 'M32 6v10', stroke: '#BDB39C', strokeWidth: '3', strokeLinecap: 'round' }],
    [
      'path',
      {
        d: 'M22 52c3 2 7 3 10 3s7-1 10-3',
        stroke: '#D8CDB8',
        strokeWidth: '2',
        fill: 'none',
        strokeLinecap: 'round',
      },
    ],
  ],
  mushroom: [
    ['path', { d: 'M26 34h12l2 16a4 4 0 0 1-4 4h-8a4 4 0 0 1-4-4l2-16Z', fill: '#EFE3CF' }],
    [
      'path',
      { d: 'M8 34C8 21 19 11 32 11s24 10 24 23a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3Z', fill: '#B5653B' },
    ],
    [
      'g',
      { fill: '#F4E3CC' },
      [
        ['circle', { cx: '22', cy: '23', r: '3.5' }],
        ['circle', { cx: '36', cy: '19', r: '2.5' }],
        ['circle', { cx: '44', cy: '28', r: '3' }],
        ['circle', { cx: '29', cy: '30', r: '2' }],
      ],
    ],
  ],
  tomato: [
    ['circle', { cx: '32', cy: '37', r: '20', fill: '#E2483D' }],
    [
      'ellipse',
      { cx: '24', cy: '31', rx: '6', ry: '4', transform: 'rotate(-30 24 31)', fill: '#F27C6F' },
    ],
    ['path', { d: 'M32 17l3 5 6-2-4 5 5 3h-7l-3 5-3-5h-7l5-3-4-5 6 2 3-5Z', fill: '#4E8F2E' }],
    ['path', { d: 'M32 18v-6', stroke: '#4E8F2E', strokeWidth: '3', strokeLinecap: 'round' }],
  ],
  pepper: [
    [
      'path',
      { d: 'M17 26c0-7 7-9 15-7 8-2 15 0 15 7 0 12-3 28-15 28S17 38 17 26Z', fill: '#F05A2B' },
    ],
    ['path', { d: 'M32 19c-2 8-2 25 0 35', stroke: '#C9411A', strokeWidth: '2', fill: 'none' }],
    [
      'path',
      {
        d: 'M24 26c0 6 0 14 2 20',
        stroke: '#FF8A5C',
        strokeWidth: '3',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
    ['path', { d: 'M26 19c2-3 4-4 6-4s4 1 6 4', fill: '#4E8F2E' }],
    [
      'path',
      {
        d: 'M32 16c0-4 2-7 5-8',
        stroke: '#4E8F2E',
        strokeWidth: '3',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
  ],
  broccoli: [
    ['path', { d: 'M27 36h10l3 18h-16l3-18Z', fill: '#9CCB5E' }],
    [
      'path',
      {
        d: 'M32 38v14m-4-10 4 4 4-4',
        stroke: '#7FAF44',
        strokeWidth: '2',
        fill: 'none',
        strokeLinecap: 'round',
      },
    ],
    [
      'g',
      { fill: '#3F8A3A' },
      [
        ['circle', { cx: '20', cy: '30', r: '9' }],
        ['circle', { cx: '44', cy: '30', r: '9' }],
        ['circle', { cx: '32', cy: '21', r: '11' }],
        ['circle', { cx: '28', cy: '34', r: '8' }],
        ['circle', { cx: '38', cy: '34', r: '8' }],
      ],
    ],
    [
      'g',
      { fill: '#58A84A' },
      [
        ['circle', { cx: '28', cy: '18', r: '3' }],
        ['circle', { cx: '17', cy: '28', r: '2.5' }],
        ['circle', { cx: '42', cy: '26', r: '2.5' }],
      ],
    ],
  ],
  cauliflower: [
    ['path', { d: 'M12 36c4 12 12 18 20 18s16-6 20-18l-6 4-14-6-14 6-6-4Z', fill: '#5C9B3E' }],
    [
      'g',
      { fill: '#F3ECD8' },
      [
        ['circle', { cx: '22', cy: '30', r: '9' }],
        ['circle', { cx: '42', cy: '30', r: '9' }],
        ['circle', { cx: '32', cy: '22', r: '10' }],
        ['circle', { cx: '32', cy: '34', r: '9' }],
      ],
    ],
    [
      'g',
      { fill: '#E3D8BC' },
      [
        ['circle', { cx: '28', cy: '24', r: '2' }],
        ['circle', { cx: '38', cy: '28', r: '2' }],
        ['circle', { cx: '24', cy: '34', r: '2' }],
        ['circle', { cx: '34', cy: '37', r: '2' }],
      ],
    ],
  ],
  carrot: [
    ['path', { d: 'M41 21 13 52c-1 1 0 2 1 1l32-26c3-3 3-6 0-8-2-1-4-1-5 2Z', fill: '#F28A24' }],
    [
      'path',
      {
        d: 'M28 33l4 3m-9 3 4 3m-9 3 3 2m14-17 4 3',
        stroke: '#D86E12',
        strokeWidth: '2',
        strokeLinecap: 'round',
      },
    ],
    [
      'path',
      {
        d: 'M44 20c0-6 2-10 6-12M46 22c4-3 8-4 12-2M45 21c3-5 7-7 11-7',
        stroke: '#4E8F2E',
        strokeWidth: '3',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
  ],
  zucchini: [
    [
      'rect',
      {
        x: '6',
        y: '25',
        width: '50',
        height: '16',
        rx: '8',
        transform: 'rotate(-25 31 33)',
        fill: '#3C7A35',
      },
    ],
    [
      'path',
      {
        d: 'M14 42 50 25',
        stroke: '#6BA851',
        strokeWidth: '2.5',
        strokeLinecap: 'round',
        strokeDasharray: '6 5',
      },
    ],
    ['path', { d: 'M51 20l6-4', stroke: '#7B6A3A', strokeWidth: '4', strokeLinecap: 'round' }],
  ],
  eggplant: [
    [
      'path',
      {
        d: 'M40 18c8 4 10 14 4 24-6 11-18 16-26 12S10 40 18 32c6-6 10-6 14-10 2-3 4-5 8-4Z',
        fill: '#5B2F72',
      },
    ],
    [
      'path',
      {
        d: 'M22 42c-2-4 0-8 4-11',
        stroke: '#7D4D96',
        strokeWidth: '3',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
    ['path', { d: 'M36 17c3-2 8-2 10 2s1 8-3 8c-1-4-4-7-7-10Z', fill: '#4E8F2E' }],
    [
      'path',
      {
        d: 'M44 18c1-4 3-7 6-9',
        stroke: '#4E8F2E',
        strokeWidth: '3',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
  ],
  spinach: [
    ['path', { d: 'M16 52C8 40 10 22 24 12c8 12 10 30-8 40Z', fill: '#2F7D3A' }],
    ['path', { d: 'M16 52c2-12 4-24 8-40', stroke: '#5FAE55', strokeWidth: '2', fill: 'none' }],
    ['path', { d: 'M48 54c-14 2-24-10-20-26 16 2 26 12 20 26Z', fill: '#3E9446' }],
    ['path', { d: 'M48 54c-6-8-12-16-20-26', stroke: '#6CC064', strokeWidth: '2', fill: 'none' }],
  ],
  cucumber: [
    [
      'rect',
      {
        x: '8',
        y: '24',
        width: '48',
        height: '18',
        rx: '9',
        transform: 'rotate(-20 32 33)',
        fill: '#3E8A3A',
      },
    ],
    [
      'g',
      { fill: '#8FCB6B' },
      [
        ['circle', { cx: '20', cy: '36', r: '1.5' }],
        ['circle', { cx: '28', cy: '31', r: '1.5' }],
        ['circle', { cx: '36', cy: '30', r: '1.5' }],
        ['circle', { cx: '44', cy: '26', r: '1.5' }],
        ['circle', { cx: '32', cy: '36', r: '1.5' }],
      ],
    ],
  ],
  corn: [
    ['path', { d: 'M20 52c-8-8 0-30 4-36 6 6 10 24 4 34l-8 2Z', fill: '#6FAE45' }],
    ['path', { d: 'M44 52c8-8 0-30-4-36-6 6-10 24-4 34l8 2Z', fill: '#5C9B3E' }],
    ['ellipse', { cx: '32', cy: '30', rx: '9', ry: '20', fill: '#F7C53B' }],
    [
      'path',
      {
        d: 'M26 20h12M24 27h16M24 34h16M26 41h12M30 12v36M34 12v36',
        stroke: '#E2A91F',
        strokeWidth: '1.5',
      },
    ],
  ],
  peas: [
    ['path', { d: 'M8 38c10-14 34-20 48-12-8 14-36 22-48 12Z', fill: '#5FAE45' }],
    [
      'g',
      { fill: '#9BD46A' },
      [
        ['circle', { cx: '22', cy: '35', r: '5' }],
        ['circle', { cx: '32', cy: '31', r: '5' }],
        ['circle', { cx: '42', cy: '28', r: '5' }],
      ],
    ],
    ['path', { d: 'M8 38c16 2 34-4 48-12', stroke: '#3C8A33', strokeWidth: '2', fill: 'none' }],
  ],
  beans: [
    [
      'path',
      { d: 'M12 30c0-7 7-11 12-8 4 2 6 0 9 1 5 2 5 10-1 13-8 5-20 3-20-6Z', fill: '#9B3A30' },
    ],
    [
      'path',
      { d: 'M30 44c0-7 7-11 12-8 4 2 6 0 9 1 5 2 5 10-1 13-8 5-20 3-20-6Z', fill: '#B5473A' },
    ],
    [
      'path',
      {
        d: 'M17 27c3-2 5-2 7-1M35 41c3-2 5-2 7-1',
        stroke: '#D9776A',
        strokeWidth: '2',
        strokeLinecap: 'round',
      },
    ],
  ],
  avocado: [
    [
      'path',
      {
        d: 'M32 8c8 0 12 10 14 18 3 10 6 14 6 20 0 9-9 14-20 14s-20-5-20-14c0-6 3-10 6-20 2-8 6-18 14-18Z',
        fill: '#3B5E2B',
      },
    ],
    [
      'path',
      {
        d: 'M32 13c6 0 9 8 11 15 2 8 5 11 5 17 0 7-7 11-16 11s-16-4-16-11c0-6 3-9 5-17 2-7 5-15 11-15Z',
        fill: '#CFE39A',
      },
    ],
    ['circle', { cx: '32', cy: '42', r: '9', fill: '#8A5A2B' }],
    ['circle', { cx: '29', cy: '39', r: '2.5', fill: '#B07C46' }],
  ],
  olive: [
    [
      'path',
      {
        d: 'M12 18c10-6 28-6 40 6',
        stroke: '#6B7A3A',
        strokeWidth: '2.5',
        fill: 'none',
        strokeLinecap: 'round',
      },
    ],
    ['path', { d: 'M38 12c6-2 12 0 14 4-6 2-12 0-14-4Z', fill: '#7F9A45' }],
    [
      'ellipse',
      { cx: '24', cy: '38', rx: '10', ry: '13', transform: 'rotate(-20 24 38)', fill: '#5E7A2C' },
    ],
    [
      'ellipse',
      { cx: '42', cy: '36', rx: '9', ry: '12', transform: 'rotate(15 42 36)', fill: '#3D3B2C' },
    ],
    ['ellipse', { cx: '21', cy: '33', rx: '3', ry: '4', fill: '#8BA84E' }],
    ['ellipse', { cx: '40', cy: '31', rx: '2.5', ry: '3.5', fill: '#6A6650' }],
  ],
  herbs: [
    ['path', { d: 'M32 58V14', stroke: '#4E8F2E', strokeWidth: '2.5', strokeLinecap: 'round' }],
    [
      'g',
      { fill: '#5FAE45' },
      [
        ['ellipse', { cx: '24', cy: '20', rx: '8', ry: '4', transform: 'rotate(30 24 20)' }],
        ['ellipse', { cx: '40', cy: '24', rx: '8', ry: '4', transform: 'rotate(-30 40 24)' }],
        ['ellipse', { cx: '23', cy: '32', rx: '9', ry: '4', transform: 'rotate(25 23 32)' }],
        ['ellipse', { cx: '41', cy: '37', rx: '9', ry: '4', transform: 'rotate(-25 41 37)' }],
        ['ellipse', { cx: '24', cy: '45', rx: '8', ry: '4', transform: 'rotate(25 24 45)' }],
        ['ellipse', { cx: '32', cy: '11', rx: '4', ry: '6' }],
      ],
    ],
  ],
  chili: [
    [
      'path',
      { d: 'M44 16c4 6 2 16-6 24S16 54 10 52c8-4 16-12 20-20s6-14 14-16Z', fill: '#D9302A' },
    ],
    [
      'path',
      {
        d: 'M38 22c-2 6-6 12-12 18',
        stroke: '#F0645C',
        strokeWidth: '2.5',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
    ['path', { d: 'M42 14c2-2 6-2 8 0-2 3-6 4-8 2Z', fill: '#4E8F2E' }],
    [
      'path',
      {
        d: 'M47 13c1-3 3-5 6-6',
        stroke: '#4E8F2E',
        strokeWidth: '2.5',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
  ],
  ginger: [
    [
      'path',
      {
        d: 'M10 38c0-6 6-8 10-6 2-6 8-8 12-4 4-4 10-2 12 2 4-2 10 0 10 6 0 8-8 10-14 9-4 4-10 4-14 1-6 2-16 0-16-8Z',
        fill: '#D9B477',
      },
    ],
    [
      'path',
      {
        d: 'M20 32c2 2 2 6 0 8m12-12c1 2 1 5-1 7m13-3c1 3 0 6-2 7',
        stroke: '#B9935A',
        strokeWidth: '2',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
  ],
  celery: [
    [
      'path',
      {
        d: 'M22 56 26 20M32 57V18M42 56l-4-36',
        stroke: '#9CCB5E',
        strokeWidth: '7',
        strokeLinecap: 'round',
      },
    ],
    [
      'path',
      {
        d: 'M22 56 26 20M32 57V18M42 56l-4-36',
        stroke: '#C6E38E',
        strokeWidth: '2',
        strokeLinecap: 'round',
      },
    ],
    [
      'g',
      { fill: '#4E9A3A' },
      [
        ['circle', { cx: '24', cy: '15', r: '6' }],
        ['circle', { cx: '32', cy: '11', r: '6' }],
        ['circle', { cx: '40', cy: '15', r: '6' }],
      ],
    ],
  ],
  banana: [
    [
      'path',
      { d: 'M12 22c2 18 18 30 38 22 4-2 4-6 0-6-16 4-28-6-32-18-1-3-6-2-6 2Z', fill: '#F6D23F' },
    ],
    [
      'path',
      {
        d: 'M16 24c4 12 16 20 30 18',
        stroke: '#E2B21F',
        strokeWidth: '2',
        fill: 'none',
        strokeLinecap: 'round',
      },
    ],
    ['path', { d: 'M12 20l1-6 5 2', fill: '#6B5A2A' }],
  ],
  lemon: [
    [
      'ellipse',
      { cx: '32', cy: '36', rx: '20', ry: '15', transform: 'rotate(-20 32 36)', fill: '#F7D83A' },
    ],
    [
      'path',
      { d: 'M12 44l-4 2M52 28l4-3', stroke: '#E2BE1F', strokeWidth: '4', strokeLinecap: 'round' },
    ],
    [
      'ellipse',
      { cx: '26', cy: '31', rx: '7', ry: '4', transform: 'rotate(-20 26 31)', fill: '#FBE77D' },
    ],
    ['path', { d: 'M36 21c4-6 10-8 16-6-4 6-10 8-16 6Z', fill: '#4E8F2E' }],
  ],
  apple: [
    [
      'path',
      {
        d: 'M32 22c-6-6-22-4-22 12 0 14 10 24 16 24 3 0 4-2 6-2s3 2 6 2c6 0 16-10 16-24 0-16-16-18-22-12Z',
        fill: '#E2483D',
      },
    ],
    [
      'ellipse',
      { cx: '22', cy: '32', rx: '4', ry: '6', transform: 'rotate(20 22 32)', fill: '#F27C6F' },
    ],
    [
      'path',
      {
        d: 'M32 22c0-5 1-9 4-12',
        stroke: '#6B4A2A',
        strokeWidth: '3',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
    ['path', { d: 'M35 14c4-4 10-4 12-1-4 4-9 4-12 1Z', fill: '#4E8F2E' }],
  ],
  coconut: [
    ['circle', { cx: '32', cy: '34', r: '20', fill: '#7A4E2D' }],
    ['circle', { cx: '32', cy: '34', r: '15', fill: '#FBF6EA' }],
    ['circle', { cx: '32', cy: '34', r: '10', fill: '#F1EBDC' }],
    [
      'path',
      {
        d: 'M14 26c2-4 4-6 7-8M45 18c3 2 5 4 6 7',
        stroke: '#5E3A1F',
        strokeWidth: '2',
        strokeLinecap: 'round',
      },
    ],
  ],
  fish: [
    ['path', { d: 'M8 32c8-12 26-14 38-4l10-8v24l-10-8C34 46 16 44 8 32Z', fill: '#5E8FB8' }],
    ['path', { d: 'M10 32c10-4 24-4 34 0', stroke: '#8DB6D6', strokeWidth: '2', fill: 'none' }],
    ['circle', { cx: '18', cy: '29', r: '2.5', fill: '#1F2E3A' }],
    ['path', { d: 'M28 24c2 4 2 12 0 16', stroke: '#4A7499', strokeWidth: '2', fill: 'none' }],
  ],
  drumstick: [
    ['path', { d: 'M40 30 50 48', stroke: '#F1E7D6', strokeWidth: '7', strokeLinecap: 'round' }],
    ['circle', { cx: '49', cy: '50', r: '4.5', fill: '#F1E7D6' }],
    ['circle', { cx: '53', cy: '46', r: '4.5', fill: '#F1E7D6' }],
    [
      'path',
      { d: 'M14 22c4-12 22-14 28-4 6 9 0 20-10 20-6 0-8 2-10 4-8-2-12-10-8-20Z', fill: '#C9752F' },
    ],
    [
      'path',
      {
        d: 'M20 22c3-6 10-8 16-5',
        stroke: '#E2944D',
        strokeWidth: '3',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
  ],
  roast: [
    ['ellipse', { cx: '32', cy: '50', rx: '24', ry: '6', fill: '#E6DCC6' }],
    [
      'path',
      { d: 'M10 40c0-14 10-22 22-22s22 8 22 22c0 4-4 8-22 8S10 44 10 40Z', fill: '#B8692C' },
    ],
    [
      'path',
      {
        d: 'M18 30c4-6 10-8 16-8',
        stroke: '#D88A45',
        strokeWidth: '3',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
    [
      'path',
      { d: 'M50 30l6-6M14 30l-6-6', stroke: '#F1E7D6', strokeWidth: '5', strokeLinecap: 'round' },
    ],
  ],
  steak: [
    [
      'path',
      {
        d: 'M10 30c0-12 14-18 26-16 12 1 20 8 18 20-2 12-14 18-26 16S10 42 10 30Z',
        fill: '#B8453A',
      },
    ],
    [
      'path',
      {
        d: 'M14 30c0-9 11-14 21-12 9 1 15 7 14 15',
        stroke: '#F3D7C8',
        strokeWidth: '3',
        fill: 'none',
      },
    ],
    ['path', { d: 'M30 22v24', stroke: '#F4EBDD', strokeWidth: '4', strokeLinecap: 'round' }],
    [
      'path',
      { d: 'M22 36l4 4m10-14 4 4', stroke: '#8E2F27', strokeWidth: '2', strokeLinecap: 'round' },
    ],
  ],
  bacon: [
    [
      'path',
      { d: 'M8 22c8-6 14 6 22 0s14 6 26 0v10c-12 6-18-6-26 0s-14-6-22 0V22Z', fill: '#D95B5B' },
    ],
    [
      'path',
      { d: 'M8 27c8-6 14 6 22 0s14 6 26 0', stroke: '#F6CFC4', strokeWidth: '2.5', fill: 'none' },
    ],
    [
      'path',
      { d: 'M8 38c8-6 14 6 22 0s14 6 26 0v10c-12 6-18-6-26 0s-14-6-22 0V38Z', fill: '#C94A4A' },
    ],
    [
      'path',
      { d: 'M8 43c8-6 14 6 22 0s14 6 26 0', stroke: '#F6CFC4', strokeWidth: '2.5', fill: 'none' },
    ],
  ],
  egg: [
    [
      'path',
      {
        d: 'M14 34c-4-10 4-20 14-18 4-6 14-6 18 2 8 2 10 12 4 18 2 8-6 14-14 10-6 6-18 2-18-6-6 0-8-4-4-6Z',
        fill: '#FBF8F0',
      },
    ],
    ['circle', { cx: '33', cy: '34', r: '9', fill: '#F7B52C' }],
    ['circle', { cx: '30', cy: '31', r: '3', fill: '#FBD27A' }],
  ],
  shrimp: [
    [
      'path',
      {
        d: 'M46 16c6 8 6 22-4 30-10 6-24 4-30-4l8-4c4 4 12 4 16 0 6-6 6-14 2-20l8-2Z',
        fill: '#F28A5B',
      },
    ],
    [
      'path',
      {
        d: 'M40 20c4 6 4 12 0 18m-6-14c2 4 2 8 0 12m-8 0',
        stroke: '#D86A3C',
        strokeWidth: '2',
        fill: 'none',
        strokeLinecap: 'round',
      },
    ],
    ['path', { d: 'M12 42l-4-6 2 10 8-2', fill: '#F28A5B' }],
    [
      'path',
      {
        d: 'M46 16c4-2 8-6 10-10M44 17c0-4 2-8 6-10',
        stroke: '#D86A3C',
        strokeWidth: '1.5',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
    ['circle', { cx: '44', cy: '20', r: '1.5', fill: '#2B1A14' }],
  ],
  shell: [
    ['path', { d: 'M32 50 10 26c6-10 14-14 22-14s16 4 22 14L32 50Z', fill: '#F2A7A0' }],
    [
      'path',
      {
        d: 'M32 50 20 18m12 32V12m0 38 12-32M32 50 12 24m20 26 20-26',
        stroke: '#D97D74',
        strokeWidth: '2',
      },
    ],
    ['path', { d: 'M26 50h12l-2 6h-8l-2-6Z', fill: '#E28C82' }],
  ],
  milk: [
    [
      'path',
      {
        d: 'M16 22 23 10h18l7 12v32a5 5 0 0 1-5 5H21a5 5 0 0 1-5-5V22Z',
        fill: '#F6F7F9',
        stroke: '#D5DCE5',
        strokeWidth: '1.5',
      },
    ],
    ['path', { d: 'M16 22h32', stroke: '#D5DCE5', strokeWidth: '2' }],
    ['path', { d: 'M16.8 32h30.4v15H16.8z', fill: '#5C8FD6' }],
    [
      'path',
      { d: 'M26 40c3-3 9-3 12 0', stroke: '#FFFFFF', strokeWidth: '2.5', strokeLinecap: 'round' },
    ],
    ['path', { d: 'M32 10V5', stroke: '#D5DCE5', strokeWidth: '3', strokeLinecap: 'round' }],
  ],
  yogurt: [
    ['path', { d: 'M16 24h32l-4 28a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4l-4-28Z', fill: '#F6F7F2' }],
    ['path', { d: 'M17 32h30l-1 10H18l-1-10Z', fill: '#8CDF25' }],
    ['rect', { x: '13', y: '18', width: '38', height: '7', rx: '3.5', fill: '#D9DED2' }],
    [
      'path',
      { d: 'M26 12c4 4 8 4 12 0', stroke: '#F6F7F2', strokeWidth: '4', strokeLinecap: 'round' },
    ],
  ],
  cheese: [
    ['path', { d: 'M8 40 46 18l10 22H8Z', fill: '#F7C948' }],
    ['path', { d: 'M8 40h48v10H8z', fill: '#E8B22F' }],
    [
      'g',
      { fill: '#E0A21E' },
      [
        ['circle', { cx: '30', cy: '34', r: '3.5' }],
        ['circle', { cx: '44', cy: '30', r: '2.5' }],
        ['circle', { cx: '20', cy: '46', r: '2.5' }],
        ['circle', { cx: '42', cy: '45', r: '3' }],
      ],
    ],
  ],
  walnut: [
    ['ellipse', { cx: '32', cy: '34', rx: '20', ry: '18', fill: '#B98250' }],
    ['path', { d: 'M32 16v36', stroke: '#8E5D33', strokeWidth: '2.5' }],
    [
      'path',
      {
        d: 'M18 26c4 2 6 6 4 10s0 8 4 10M46 26c-4 2-6 6-4 10s0 8-4 10',
        stroke: '#8E5D33',
        strokeWidth: '2',
        fill: 'none',
        strokeLinecap: 'round',
      },
    ],
  ],
  peanut: [
    [
      'path',
      {
        d: 'M24 12c8-2 14 4 12 12-1 4 2 6 6 8 8 4 8 16-2 20s-16-2-16-8c0-4-2-6-6-8-8-4-6-22 6-24Z',
        fill: '#D8AE73',
      },
    ],
    [
      'g',
      { fill: '#C1955B' },
      [
        ['circle', { cx: '24', cy: '20', r: '1.6' }],
        ['circle', { cx: '30', cy: '18', r: '1.6' }],
        ['circle', { cx: '26', cy: '27', r: '1.6' }],
        ['circle', { cx: '38', cy: '40', r: '1.6' }],
        ['circle', { cx: '44', cy: '44', r: '1.6' }],
        ['circle', { cx: '40', cy: '48', r: '1.6' }],
      ],
    ],
  ],
  soy: [
    ['path', { d: 'M10 42c6-18 32-28 46-20-4 16-30 28-46 20Z', fill: '#9BC75C' }],
    [
      'g',
      { fill: '#E6D99A' },
      [
        ['circle', { cx: '23', cy: '38', r: '5.5' }],
        ['circle', { cx: '34', cy: '33', r: '5.5' }],
        ['circle', { cx: '45', cy: '28', r: '5.5' }],
      ],
    ],
    ['path', { d: 'M56 22l4-4', stroke: '#7FA844', strokeWidth: '3', strokeLinecap: 'round' }],
  ],
  sesame: [
    [
      'g',
      { fill: '#EADCB8', stroke: '#CDBB8E', strokeWidth: '1' },
      [
        ['ellipse', { cx: '20', cy: '22', rx: '4', ry: '6.5', transform: 'rotate(-20 20 22)' }],
        ['ellipse', { cx: '36', cy: '16', rx: '4', ry: '6.5', transform: 'rotate(15 36 16)' }],
        ['ellipse', { cx: '46', cy: '32', rx: '4', ry: '6.5', transform: 'rotate(40 46 32)' }],
        ['ellipse', { cx: '28', cy: '36', rx: '4', ry: '6.5', transform: 'rotate(-5 28 36)' }],
        ['ellipse', { cx: '16', cy: '44', rx: '4', ry: '6.5', transform: 'rotate(30 16 44)' }],
        ['ellipse', { cx: '38', cy: '50', rx: '4', ry: '6.5', transform: 'rotate(-30 38 50)' }],
      ],
    ],
  ],
  wheat: [
    ['path', { d: 'M32 58V12', stroke: '#C9952F', strokeWidth: '2.5', strokeLinecap: 'round' }],
    [
      'g',
      { fill: '#E8B84A' },
      [
        ['ellipse', { cx: '32', cy: '12', rx: '3.5', ry: '6' }],
        ['ellipse', { cx: '26', cy: '20', rx: '3.5', ry: '6', transform: 'rotate(-30 26 20)' }],
        ['ellipse', { cx: '38', cy: '20', rx: '3.5', ry: '6', transform: 'rotate(30 38 20)' }],
        ['ellipse', { cx: '26', cy: '30', rx: '3.5', ry: '6', transform: 'rotate(-30 26 30)' }],
        ['ellipse', { cx: '38', cy: '30', rx: '3.5', ry: '6', transform: 'rotate(30 38 30)' }],
        ['ellipse', { cx: '26', cy: '40', rx: '3.5', ry: '6', transform: 'rotate(-30 26 40)' }],
        ['ellipse', { cx: '38', cy: '40', rx: '3.5', ry: '6', transform: 'rotate(30 38 40)' }],
      ],
    ],
  ],
  bread: [
    [
      'path',
      {
        d: 'M8 34c0-10 10-16 24-16s24 6 24 16c0 4-2 6-4 6v10a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V40c-2 0-4-2-4-6Z',
        fill: '#D49A55',
      },
    ],
    [
      'path',
      {
        d: 'M20 28l4 6m6-8 4 6m6-6 4 6',
        stroke: '#F0C384',
        strokeWidth: '3',
        strokeLinecap: 'round',
      },
    ],
  ],
  pasta: [
    ['path', { d: 'M10 22l14 8-14 8c-2-5-2-11 0-16Z', fill: '#F2C55C' }],
    ['path', { d: 'M38 22l-14 8 14 8c2-5 2-11 0-16Z', fill: '#F2C55C' }],
    ['circle', { cx: '24', cy: '30', r: '4', fill: '#E2A93A' }],
    ['path', { d: 'M34 40l12 8-12 8c-2-5-2-11 0-16Z', fill: '#F5CF73' }],
    ['path', { d: 'M58 40l-12 8 12 8c2-5 2-11 0-16Z', fill: '#F5CF73' }],
    ['circle', { cx: '46', cy: '48', r: '3.5', fill: '#E2A93A' }],
  ],
  grainBowl: [
    ['path', { d: 'M8 32h48c0 14-10 24-24 24S8 46 8 32Z', fill: '#E9E2D2' }],
    ['ellipse', { cx: '32', cy: '32', rx: '24', ry: '7', fill: '#F5F1E6' }],
    [
      'g',
      { fill: '#E3C98E' },
      [
        ['circle', { cx: '22', cy: '30', r: '2' }],
        ['circle', { cx: '28', cy: '33', r: '2' }],
        ['circle', { cx: '34', cy: '29', r: '2' }],
        ['circle', { cx: '40', cy: '33', r: '2' }],
        ['circle', { cx: '45', cy: '30', r: '2' }],
        ['circle', { cx: '30', cy: '28', r: '2' }],
        ['circle', { cx: '18', cy: '33', r: '2' }],
      ],
    ],
  ],
  rice: [
    ['path', { d: 'M8 32h48c0 14-10 24-24 24S8 46 8 32Z', fill: '#5C8FD6' }],
    ['path', { d: 'M12 32c0-10 10-16 20-16s20 6 20 16Z', fill: '#FBFBF7' }],
    [
      'g',
      { stroke: '#E3E2D8', strokeWidth: '2', strokeLinecap: 'round' },
      [['path', { d: 'M22 26l3-1M30 22l3 1M38 26l2 2M28 29l3-1M36 30l-3-1M20 30l-1 1' }]],
    ],
  ],
  oats: [
    ['path', { d: 'M8 32h48c0 14-10 24-24 24S8 46 8 32Z', fill: '#B8865A' }],
    ['ellipse', { cx: '32', cy: '32', rx: '24', ry: '7', fill: '#EAD8B4' }],
    [
      'g',
      { fill: '#D7BD8C' },
      [
        ['ellipse', { cx: '24', cy: '31', rx: '3', ry: '2' }],
        ['ellipse', { cx: '33', cy: '33', rx: '3', ry: '2' }],
        ['ellipse', { cx: '40', cy: '30', rx: '3', ry: '2' }],
      ],
    ],
    ['path', { d: 'M44 28 54 10', stroke: '#C7C2B6', strokeWidth: '3.5', strokeLinecap: 'round' }],
  ],
  honey: [
    [
      'path',
      {
        d: 'M16 26c0-4 4-6 8-6h16c4 0 8 2 8 6v24a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6V26Z',
        fill: '#F2A71B',
      },
    ],
    ['rect', { x: '20', y: '12', width: '24', height: '9', rx: '3', fill: '#B77A1F' }],
    ['path', { d: 'M22 34h20v10H22z', fill: '#FBE7B5' }],
    [
      'path',
      {
        d: 'M16 30c4 0 4 4 8 4',
        stroke: '#F8C657',
        strokeWidth: '3',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
  ],
  cinnamon: [
    [
      'rect',
      {
        x: '10',
        y: '18',
        width: '44',
        height: '10',
        rx: '5',
        transform: 'rotate(-15 32 23)',
        fill: '#9C5A2E',
      },
    ],
    [
      'rect',
      {
        x: '10',
        y: '34',
        width: '44',
        height: '10',
        rx: '5',
        transform: 'rotate(10 32 39)',
        fill: '#B06B39',
      },
    ],
    [
      'path',
      {
        d: 'M50 14c3 1 4 5 2 8M52 34c3 2 3 6 0 8',
        stroke: '#E0A06A',
        strokeWidth: '2',
        fill: 'none',
        strokeLinecap: 'round',
      },
    ],
  ],
  mustard: [
    ['path', { d: 'M20 22h24v28a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6V22Z', fill: '#E8C32E' }],
    ['rect', { x: '18', y: '14', width: '28', height: '9', rx: '3', fill: '#8C6A1A' }],
    ['path', { d: 'M20 32h24v12H20z', fill: '#F7F2E2' }],
    ['path', { d: 'M26 38h12', stroke: '#C49A1A', strokeWidth: '3', strokeLinecap: 'round' }],
  ],
  wine: [
    ['path', { d: 'M20 10h24c0 14-4 24-12 24S20 24 20 10Z', fill: '#E8EEF2' }],
    ['path', { d: 'M21 18h22c-1 9-5 14-11 14s-10-5-11-14Z', fill: '#8E1F3A' }],
    [
      'path',
      { d: 'M32 34v16M22 54h20', stroke: '#C9D3DA', strokeWidth: '3.5', strokeLinecap: 'round' },
    ],
  ],
  lupin: [
    ['path', { d: 'M32 58V30', stroke: '#4E8F2E', strokeWidth: '2.5', strokeLinecap: 'round' }],
    [
      'path',
      {
        d: 'M32 46c-6-4-14-2-16 2 6 2 12 2 16-2Zm0 4c6-4 14-2 16 2-6 2-12 2-16-2Z',
        fill: '#5FAE45',
      },
    ],
    [
      'g',
      { fill: '#7B6FD6' },
      [
        ['ellipse', { cx: '32', cy: '8', rx: '3', ry: '3.5' }],
        ['ellipse', { cx: '28', cy: '14', rx: '3.5', ry: '3' }],
        ['ellipse', { cx: '36', cy: '14', rx: '3.5', ry: '3' }],
        ['ellipse', { cx: '27', cy: '21', rx: '4', ry: '3.5' }],
        ['ellipse', { cx: '37', cy: '21', rx: '4', ry: '3.5' }],
        ['ellipse', { cx: '27', cy: '28', rx: '4.5', ry: '3.5' }],
        ['ellipse', { cx: '37', cy: '28', rx: '4.5', ry: '3.5' }],
      ],
    ],
  ],
  personMale: [
    ['circle', { cx: '32', cy: '22', r: '11', fill: '#F2C29B' }],
    ['path', { d: 'M21 19c0-8 6-12 11-12s11 4 11 11c-3-3-7-4-11-4s-8 2-11 5Z', fill: '#5A3B26' }],
    ['path', { d: 'M12 58c0-12 9-20 20-20s20 8 20 20H12Z', fill: '#5C8FD6' }],
    ['path', { d: 'M27 38l5 8 5-8', fill: '#F2C29B' }],
  ],
  personFemale: [
    ['path', { d: 'M18 34c-2-14 4-26 14-26s16 12 14 26l-4-2H22l-4 2Z', fill: '#7A4A2A' }],
    ['circle', { cx: '32', cy: '22', r: '10.5', fill: '#F2C29B' }],
    ['path', { d: 'M22 18c2-6 6-9 10-9s9 3 10 10c-6 0-12-2-14-6-1 3-3 4-6 5Z', fill: '#7A4A2A' }],
    ['path', { d: 'M12 58c0-12 9-20 20-20s20 8 20 20H12Z', fill: '#E2483D' }],
  ],
  personNeutral: [
    ['circle', { cx: '32', cy: '22', r: '11', fill: '#E9C9A8' }],
    ['path', { d: 'M12 58c0-12 9-20 20-20s20 8 20 20H12Z', fill: '#8CDF25' }],
    ['path', { d: 'M22 17c2-6 6-9 10-9s8 3 10 9c-6-2-14-2-20 0Z', fill: '#3A3A3A' }],
  ],
  laptop: [
    ['rect', { x: '12', y: '14', width: '40', height: '28', rx: '4', fill: '#2F3A2B' }],
    ['rect', { x: '16', y: '18', width: '32', height: '20', rx: '2', fill: '#9FC3E7' }],
    ['path', { d: 'M6 46h52l-4 6H10l-4-6Z', fill: '#C7C2B6' }],
    [
      'path',
      { d: 'M22 26h12m-12 6h18', stroke: '#FFFFFF', strokeWidth: '2.5', strokeLinecap: 'round' },
    ],
  ],
  sneaker: [
    [
      'path',
      { d: 'M8 40c0-8 4-14 8-18 4 4 10 6 16 6 6 4 14 6 20 8 4 1 6 4 6 8v2H8v-6Z', fill: '#5C8FD6' },
    ],
    ['path', { d: 'M8 46h50v4a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4v-4Z', fill: '#F4EFE3' }],
    [
      'path',
      {
        d: 'M22 28l4 4m2-6 4 4m2-4 4 4',
        stroke: '#FFFFFF',
        strokeWidth: '2.5',
        strokeLinecap: 'round',
      },
    ],
  ],
  bicycle: [
    ['circle', { cx: '16', cy: '42', r: '10', stroke: '#2F3A2B', strokeWidth: '4', fill: 'none' }],
    ['circle', { cx: '48', cy: '42', r: '10', stroke: '#2F3A2B', strokeWidth: '4', fill: 'none' }],
    [
      'path',
      {
        d: 'M16 42l10-16h14l8 16M26 26l8 16h-6M40 26l-2-6h6',
        stroke: '#8CDF25',
        strokeWidth: '4',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        fill: 'none',
      },
    ],
  ],
  hardhat: [
    ['path', { d: 'M12 40c0-12 9-22 20-22s20 10 20 22H12Z', fill: '#F7B52C' }],
    ['path', { d: 'M28 18h8v20h-8z', fill: '#F2A71B' }],
    ['rect', { x: '6', y: '40', width: '52', height: '8', rx: '4', fill: '#E2A91F' }],
  ],
  dumbbell: [
    ['rect', { x: '18', y: '29', width: '28', height: '6', rx: '3', fill: '#8C9A84' }],
    ['rect', { x: '8', y: '20', width: '8', height: '24', rx: '3', fill: '#2F3A2B' }],
    ['rect', { x: '48', y: '20', width: '8', height: '24', rx: '3', fill: '#2F3A2B' }],
    ['rect', { x: '14', y: '24', width: '6', height: '16', rx: '2', fill: '#5B8A2E' }],
    ['rect', { x: '44', y: '24', width: '6', height: '16', rx: '2', fill: '#5B8A2E' }],
  ],
  ball: [
    ['circle', { cx: '32', cy: '32', r: '22', fill: '#F4EFE3' }],
    ['path', { d: 'M32 22l9 6-3 11H26l-3-11 9-6Z', fill: '#2F3A2B' }],
    [
      'path',
      {
        d: 'M32 10v12m9 6 11-4m-14 15 7 10M26 39l-7 10m4-21-11-4',
        stroke: '#2F3A2B',
        strokeWidth: '2.5',
      },
    ],
  ],
  mountain: [
    ['path', { d: 'M4 52 24 18l12 20 6-8 18 22H4Z', fill: '#5B8A2E' }],
    ['path', { d: 'M24 18l6 10-4-2-4 4-2-6 4-6Z', fill: '#FFFFFF' }],
    ['circle', { cx: '48', cy: '14', r: '6', fill: '#F7C53B' }],
  ],
  heartbeat: [
    [
      'path',
      {
        d: 'M32 54S8 40 8 24a12 12 0 0 1 24-4 12 12 0 0 1 24 4c0 16-24 30-24 30Z',
        fill: '#E2483D',
      },
    ],
    [
      'path',
      {
        d: 'M12 32h12l4-8 6 14 4-6h14',
        stroke: '#FFFFFF',
        strokeWidth: '3.5',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        fill: 'none',
      },
    ],
  ],
  flame: [
    [
      'path',
      {
        d: 'M32 6c4 10 18 16 18 32a18 18 0 0 1-36 0c0-8 4-12 8-16 0 6 2 10 6 10-2-12 0-18 4-26Z',
        fill: '#F2711C',
      },
    ],
    [
      'path',
      {
        d: 'M32 30c2 6 10 8 10 16a10 10 0 0 1-20 0c0-4 2-6 4-8 1 4 2 5 4 5-1-6 0-9 2-13Z',
        fill: '#F7C53B',
      },
    ],
  ],
  balance: [
    [
      'path',
      {
        d: 'M32 10v40M18 54h28M14 18h36',
        stroke: '#8C9A84',
        strokeWidth: '4',
        strokeLinecap: 'round',
      },
    ],
    ['path', { d: 'M14 18 6 36h16l-8-18Zm36 0-8 18h16l-8-18Z', fill: '#8CDF25' }],
    ['circle', { cx: '32', cy: '10', r: '4', fill: '#5B8A2E' }],
  ],
  muscle: [
    [
      'path',
      {
        d: 'M14 50c-4-10 0-22 8-30l6 4c-3 4-4 8-4 12 6-6 18-6 24 2 6 8 2 16-6 18-10 2-20 0-28-6Z',
        fill: '#F2C29B',
      },
    ],
    ['path', { d: 'M22 20l-4-8 8-2 4 8-8 2Z', fill: '#F2C29B' }],
    [
      'path',
      {
        d: 'M30 40c4-4 12-4 16 2',
        stroke: '#D99A6B',
        strokeWidth: '2.5',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
  ],
  ruler: [
    ['rect', { x: '22', y: '4', width: '20', height: '56', rx: '4', fill: '#F7C53B' }],
    [
      'path',
      {
        d: 'M22 12h8m-8 8h12m-12 8h8m-8 8h12m-12 8h8m-8 8h12',
        stroke: '#B77A1F',
        strokeWidth: '2.5',
        strokeLinecap: 'round',
      },
    ],
  ],
  scale: [
    [
      'rect',
      {
        x: '8',
        y: '10',
        width: '48',
        height: '46',
        rx: '10',
        fill: '#F4EFE3',
        stroke: '#D9D2C2',
        strokeWidth: '2',
      },
    ],
    ['path', { d: 'M18 28a14 14 0 0 1 28 0H18Z', fill: '#DCEBC8' }],
    ['path', { d: 'M32 28l6-8', stroke: '#2F3A2B', strokeWidth: '3', strokeLinecap: 'round' }],
    ['rect', { x: '20', y: '40', width: '24', height: '6', rx: '3', fill: '#8CDF25' }],
  ],
  cake: [
    ['rect', { x: '10', y: '32', width: '44', height: '22', rx: '4', fill: '#F2A7A0' }],
    [
      'path',
      {
        d: 'M10 40c4 4 8 4 11 0s8-4 11 0 8 4 11 0 7-4 11 0',
        stroke: '#FFFFFF',
        strokeWidth: '3',
        fill: 'none',
      },
    ],
    ['rect', { x: '30', y: '18', width: '4', height: '14', rx: '2', fill: '#5C8FD6' }],
    ['path', { d: 'M32 8c3 4 3 7 0 9-3-2-3-5 0-9Z', fill: '#F2711C' }],
  ],
  heart: [
    [
      'path',
      {
        d: 'M32 54S8 40 8 24a12 12 0 0 1 24-4 12 12 0 0 1 24 4c0 16-24 30-24 30Z',
        fill: '#F28A9B',
      },
    ],
  ],
  bowl: [
    ['path', { d: 'M6 30h52c0 15-11 26-26 26S6 45 6 30Z', fill: '#F4EFE3' }],
    ['ellipse', { cx: '32', cy: '30', rx: '26', ry: '8', fill: '#5B8A2E' }],
    ['ellipse', { cx: '24', cy: '28', rx: '9', ry: '4', fill: '#E8D7A8' }],
    ['rect', { x: '32', y: '23', width: '14', height: '6', rx: '3', fill: '#D99A5B' }],
    ['circle', { cx: '44', cy: '32', r: '3.5', fill: '#E2483D' }],
    ['circle', { cx: '18', cy: '33', r: '3', fill: '#B7D46A' }],
    ['path', { d: 'M30 22c-1-5 2-8 6-8 0 4-3 7-6 8Z', fill: '#8CDF25' }],
  ],
  plate: [
    ['circle', { cx: '32', cy: '34', r: '24', fill: '#EEF0EA' }],
    ['circle', { cx: '32', cy: '34', r: '18', fill: '#FBFBF8' }],
    ['path', { d: 'M32 34V16a18 18 0 0 1 16 10L32 34Z', fill: '#7DBB3B' }],
    ['path', { d: 'M32 34 48 26a18 18 0 0 1-8 24L32 34Z', fill: '#B8453A' }],
    ['path', { d: 'M32 34 40 50a18 18 0 0 1-24-8L32 34Z', fill: '#E8D7A8' }],
    ['path', { d: 'M32 34 16 42a18 18 0 0 1 16-26v18Z', fill: '#F28A24' }],
  ],
  salad: [
    ['path', { d: 'M6 32h52c0 14-11 24-26 24S6 46 6 32Z', fill: '#F4EFE3' }],
    [
      'path',
      { d: 'M10 32c0-8 6-14 12-12 2-6 10-8 14-4 6-4 14 0 14 6 4 2 6 6 4 10H10Z', fill: '#4E9A3A' },
    ],
    [
      'path',
      {
        d: 'M16 28c4-4 8-4 10 0M30 24c4-4 8-4 10 0',
        stroke: '#7DC45C',
        strokeWidth: '2.5',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
    ['circle', { cx: '40', cy: '30', r: '3.5', fill: '#E2483D' }],
    ['circle', { cx: '24', cy: '31', r: '3', fill: '#F7C53B' }],
  ],
  protein: [
    ['circle', { cx: '32', cy: '36', r: '24', fill: '#EEF0EA' }],
    [
      'path',
      { d: 'M16 34c0-8 8-12 16-11 8 1 13 5 12 13s-9 12-17 11-11-5-11-13Z', fill: '#B8453A' },
    ],
    [
      'path',
      {
        d: 'M19 34c0-6 6-9 13-8 6 1 10 4 9 10',
        stroke: '#F3D7C8',
        strokeWidth: '2.5',
        fill: 'none',
      },
    ],
    [
      'path',
      {
        d: 'M38 42c-2-5 3-9 8-8 3-3 8-1 8 3 3 2 2 6-1 7-1 4-6 5-9 3-3 2-7 0-6-5Z',
        fill: '#FBF8F0',
      },
    ],
    ['circle', { cx: '46', cy: '42', r: '3.5', fill: '#F7B52C' }],
  ],
  coffee: [
    ['path', { d: 'M12 26h32v14c0 9-7 16-16 16S12 49 12 40V26Z', fill: '#F4EFE3' }],
    [
      'path',
      { d: 'M44 30h4a6 6 0 0 1 0 12h-5', stroke: '#F4EFE3', strokeWidth: '4', fill: 'none' },
    ],
    ['ellipse', { cx: '28', cy: '26', rx: '16', ry: '4', fill: '#7A4A2A' }],
    [
      'path',
      {
        d: 'M22 18c-2-3 2-5 0-8M30 18c-2-3 2-5 0-8M38 18c-2-3 2-5 0-8',
        stroke: '#C7C2B6',
        strokeWidth: '2.5',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
  ],
  cloche: [
    ['path', { d: 'M8 46h48', stroke: '#C7C2B6', strokeWidth: '4', strokeLinecap: 'round' }],
    ['path', { d: 'M10 44c0-14 10-24 22-24s22 10 22 24H10Z', fill: '#D8DCE0' }],
    [
      'path',
      {
        d: 'M18 38c0-8 6-12 12-13',
        stroke: '#F3F5F7',
        strokeWidth: '3',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
    ['circle', { cx: '32', cy: '16', r: '4', fill: '#B5BBC2' }],
  ],
  smile: [
    ['circle', { cx: '32', cy: '32', r: '24', fill: '#F7C53B' }],
    ['circle', { cx: '24', cy: '27', r: '3.2', fill: '#3A2A12' }],
    ['circle', { cx: '40', cy: '27', r: '3.2', fill: '#3A2A12' }],
    [
      'path',
      {
        d: 'M21 37c3 6 8 8 11 8s8-2 11-8',
        stroke: '#3A2A12',
        strokeWidth: '3.5',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
    ['circle', { cx: '18', cy: '36', r: '4', fill: '#F28A5B', opacity: '0.55' }],
    ['circle', { cx: '46', cy: '36', r: '4', fill: '#F28A5B', opacity: '0.55' }],
    [
      'path',
      {
        d: 'M50 8c2 2 3 5 2 8M56 14c-2 1-4 1-6 0',
        stroke: '#8CDF25',
        strokeWidth: '3',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
  ],
  phone: [
    ['rect', { x: '18', y: '8', width: '26', height: '48', rx: '6', fill: '#2F3A2B' }],
    ['rect', { x: '21', y: '13', width: '20', height: '36', rx: '3', fill: '#EAF6DA' }],
    ['path', { d: 'M30 52h2', stroke: '#8C9A84', strokeWidth: '2.5', strokeLinecap: 'round' }],
    ['path', { d: 'M38 22c8-2 14 2 14 8s-5 8-12 8l-4 4v-5c-4-2-5-4-5-7', fill: '#8CDF25' }],
    ['path', { d: 'M39 29h8', stroke: '#FFFFFF', strokeWidth: '2', strokeLinecap: 'round' }],
  ],
  location: [
    ['path', { d: 'M6 22l16-6 20 6 16-6v30l-16 6-20-6-16 6V22Z', fill: '#DCEBC8' }],
    ['path', { d: 'M22 16v30m20-24v30', stroke: '#B8D196', strokeWidth: '2' }],
    ['path', { d: 'M32 44S20 33 20 25a12 12 0 1 1 24 0c0 8-12 19-12 19Z', fill: '#E2483D' }],
    ['circle', { cx: '32', cy: '25', r: '4.5', fill: '#FFFFFF' }],
  ],
  home: [
    ['path', { d: 'M10 30 32 12l22 18v22a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V30Z', fill: '#F4EFE3' }],
    [
      'path',
      {
        d: 'M6 32 32 10l26 22',
        stroke: '#B8453A',
        strokeWidth: '5',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        fill: 'none',
      },
    ],
    ['rect', { x: '26', y: '38', width: '12', height: '18', rx: '2', fill: '#8CDF25' }],
    ['rect', { x: '40', y: '32', width: '8', height: '8', rx: '1.5', fill: '#9FC3E7' }],
  ],
  shieldCheck: [
    ['path', { d: 'M32 8 52 15v14c0 12-8 22-20 27C20 51 12 41 12 29V15l20-7Z', fill: '#8CDF25' }],
    ['path', { d: 'M32 12 48 18v11c0 10-6 18-16 22V12Z', fill: '#7BCB1B' }],
    [
      'path',
      {
        d: 'M23 31l6 6 12-13',
        stroke: '#FFFFFF',
        strokeWidth: '4.5',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        fill: 'none',
      },
    ],
  ],
  alert: [
    [
      'path',
      {
        d: 'M28 10a4.6 4.6 0 0 1 8 0l20 36a4.6 4.6 0 0 1-4 7H12a4.6 4.6 0 0 1-4-7l20-36Z',
        fill: '#F2A71B',
      },
    ],
    ['path', { d: 'M32 24v12', stroke: '#FFFFFF', strokeWidth: '5', strokeLinecap: 'round' }],
    ['circle', { cx: '32', cy: '45', r: '3', fill: '#FFFFFF' }],
  ],
  question: [
    [
      'path',
      {
        d: 'M10 28c0-11 10-18 22-18s22 7 22 18-10 18-22 18c-3 0-6 0-8-1l-10 7 2-10c-4-3-6-8-6-14Z',
        fill: '#5C8FD6',
      },
    ],
    [
      'path',
      {
        d: 'M26 23a6 6 0 1 1 9 5c-2 1-3 2-3 4',
        stroke: '#FFFFFF',
        strokeWidth: '4',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
    ['circle', { cx: '32', cy: '38', r: '2.6', fill: '#FFFFFF' }],
  ],
  truck: [
    ['rect', { x: '4', y: '18', width: '34', height: '24', rx: '4', fill: '#8CDF25' }],
    ['path', { d: 'M38 24h10l8 9v9H38V24Z', fill: '#5B8A2E' }],
    ['path', { d: 'M42 28h5l4 5h-9v-5Z', fill: '#DCEBC8' }],
    ['circle', { cx: '16', cy: '44', r: '6', fill: '#2F3A2B' }],
    ['circle', { cx: '16', cy: '44', r: '2.5', fill: '#C7C2B6' }],
    ['circle', { cx: '46', cy: '44', r: '6', fill: '#2F3A2B' }],
    ['circle', { cx: '46', cy: '44', r: '2.5', fill: '#C7C2B6' }],
    [
      'path',
      { d: 'M12 28h14m-14 6h10', stroke: '#FFFFFF', strokeWidth: '3', strokeLinecap: 'round' },
    ],
  ],
  clock: [
    ['circle', { cx: '32', cy: '34', r: '22', fill: '#F4EFE3' }],
    ['circle', { cx: '32', cy: '34', r: '22', stroke: '#8CDF25', strokeWidth: '5', fill: 'none' }],
    [
      'path',
      {
        d: 'M32 22v12l8 6',
        stroke: '#2F3A2B',
        strokeWidth: '4',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        fill: 'none',
      },
    ],
    ['path', { d: 'M22 8h20', stroke: '#5B8A2E', strokeWidth: '4', strokeLinecap: 'round' }],
  ],
  boxes: [
    ['rect', { x: '8', y: '32', width: '24', height: '22', rx: '3', fill: '#D9A86A' }],
    ['rect', { x: '32', y: '32', width: '24', height: '22', rx: '3', fill: '#C9954F' }],
    ['rect', { x: '18', y: '12', width: '26', height: '22', rx: '3', fill: '#E4B97E' }],
    [
      'path',
      { d: 'M17 32v8m24-8v8M28 12v8', stroke: '#F4DDB9', strokeWidth: '3', strokeLinecap: 'round' },
    ],
  ],
  sunrise: [
    ['path', { d: 'M12 44a20 20 0 0 1 40 0H12Z', fill: '#F7B52C' }],
    [
      'path',
      {
        d: 'M32 12v6M14 22l4 4m32-4-4 4M6 36h6m40 0h6',
        stroke: '#F7B52C',
        strokeWidth: '3.5',
        strokeLinecap: 'round',
      },
    ],
    [
      'path',
      { d: 'M6 44h52M14 52h36', stroke: '#F28A24', strokeWidth: '3.5', strokeLinecap: 'round' },
    ],
  ],
  sun: [
    ['circle', { cx: '32', cy: '32', r: '13', fill: '#F7C53B' }],
    [
      'path',
      {
        d: 'M32 6v7m0 38v7M6 32h7m38 0h7M13.6 13.6l5 5m26.8 26.8 5 5m0-36.8-5 5M18.6 45.4l-5 5',
        stroke: '#F7B52C',
        strokeWidth: '3.5',
        strokeLinecap: 'round',
      },
    ],
  ],
  sunset: [
    ['path', { d: 'M14 42a18 18 0 0 1 36 0H14Z', fill: '#F2711C' }],
    ['path', { d: 'M8 42h48', stroke: '#B8453A', strokeWidth: '3.5', strokeLinecap: 'round' }],
    [
      'path',
      { d: 'M16 50h32M24 57h16', stroke: '#8E5BA8', strokeWidth: '3.5', strokeLinecap: 'round' },
    ],
    [
      'path',
      {
        d: 'M32 14v6M16 22l4 4m28-4-4 4',
        stroke: '#F2711C',
        strokeWidth: '3.5',
        strokeLinecap: 'round',
      },
    ],
  ],
  moon: [
    [
      'path',
      { d: 'M44 44A20 20 0 0 1 26 10a22 22 0 1 0 28 28 20 20 0 0 1-10 6Z', fill: '#6D7FD6' },
    ],
    ['circle', { cx: '46', cy: '14', r: '2', fill: '#F7C53B' }],
    ['circle', { cx: '54', cy: '24', r: '1.5', fill: '#F7C53B' }],
    ['circle', { cx: '40', cy: '8', r: '1.2', fill: '#F7C53B' }],
  ],
  calendar: [
    ['rect', { x: '8', y: '12', width: '48', height: '44', rx: '8', fill: '#F4EFE3' }],
    ['path', { d: 'M8 20a8 8 0 0 1 8-8h32a8 8 0 0 1 8 8v6H8v-6Z', fill: '#8CDF25' }],
    ['path', { d: 'M20 8v8m24-8v8', stroke: '#5B8A2E', strokeWidth: '4', strokeLinecap: 'round' }],
    [
      'g',
      { fill: '#C7C2B6' },
      [
        ['rect', { x: '16', y: '32', width: '8', height: '7', rx: '2' }],
        ['rect', { x: '28', y: '32', width: '8', height: '7', rx: '2' }],
        ['rect', { x: '40', y: '32', width: '8', height: '7', rx: '2' }],
        ['rect', { x: '16', y: '43', width: '8', height: '7', rx: '2' }],
        ['rect', { x: '28', y: '43', width: '8', height: '7', rx: '2' }],
      ],
    ],
    ['rect', { x: '40', y: '43', width: '8', height: '7', rx: '2', fill: '#E2483D' }],
  ],
  gift: [
    ['rect', { x: '10', y: '26', width: '44', height: '30', rx: '4', fill: '#E2483D' }],
    ['rect', { x: '6', y: '18', width: '52', height: '12', rx: '4', fill: '#F05A4E' }],
    ['path', { d: 'M32 18v38', stroke: '#F7C53B', strokeWidth: '7' }],
    [
      'path',
      {
        d: 'M32 18c-4-10-16-12-16-4 0 4 8 4 16 4Zm0 0c4-10 16-12 16-4 0 4-8 4-16 4Z',
        fill: '#F7C53B',
      },
    ],
  ],
  receipt: [
    ['path', { d: 'M14 8h36v48l-6-4-6 4-6-4-6 4-6-4-6 4V8Z', fill: '#F4EFE3' }],
    [
      'path',
      {
        d: 'M22 20h20M22 28h20M22 36h12',
        stroke: '#C7C2B6',
        strokeWidth: '3.5',
        strokeLinecap: 'round',
      },
    ],
    ['circle', { cx: '44', cy: '44', r: '10', fill: '#8CDF25' }],
    [
      'path',
      {
        d: 'M40 44l3 3 6-6',
        stroke: '#FFFFFF',
        strokeWidth: '3',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        fill: 'none',
      },
    ],
  ],
  party: [
    ['path', { d: 'M10 56 22 20l22 22L10 56Z', fill: '#F7B52C' }],
    ['path', { d: 'M16 38l10 10m-6-20 14 14', stroke: '#F2711C', strokeWidth: '3' }],
    [
      'path',
      {
        d: 'M36 14c2 4 0 8-4 8M46 22c4-2 8 0 8 4M40 8l2-4m12 18 4-2',
        stroke: '#8CDF25',
        strokeWidth: '3.5',
        strokeLinecap: 'round',
        fill: 'none',
      },
    ],
    ['circle', { cx: '50', cy: '12', r: '3', fill: '#E2483D' }],
    ['circle', { cx: '54', cy: '34', r: '2.5', fill: '#5C8FD6' }],
    ['circle', { cx: '28', cy: '10', r: '2.5', fill: '#B85C8A' }],
  ],
} satisfies Record<string, TIllustrationNode[]>;

export type TIllustrationName = keyof typeof ILLUSTRATION_DATA;

export const ILLUSTRATION_NAMES = Object.keys(ILLUSTRATION_DATA) as TIllustrationName[];

export const isIllustrationName = (value: unknown): value is TIllustrationName =>
  typeof value === 'string' && value in ILLUSTRATION_DATA;

/** Picture for each of the 14 regulated allergens (codes from the `allergen` table). */
export const ALLERGEN_ILLUSTRATIONS: Record<string, TIllustrationName> = {
  GLUTEN: 'wheat',
  CRUSTACEANS: 'shrimp',
  EGGS: 'egg',
  FISH: 'fish',
  PEANUTS: 'peanut',
  SOYBEANS: 'soy',
  MILK: 'milk',
  NUTS: 'walnut',
  CELERY: 'celery',
  MUSTARD: 'mustard',
  SESAME: 'sesame',
  SULPHITES: 'wine',
  LUPIN: 'lupin',
  MOLLUSCS: 'shell',
};
