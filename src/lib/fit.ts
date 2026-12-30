/** Letters of Montserrat bold by width. Each group is within a few per cent of the font, which is enough to make a title or a name fit its place on the first paint without measuring the page. */
const WIDTH: [letters: string, ems: number][] = [[" ',.:;!|iljI", 0.29], ["()-/f1rt", 0.39], ["bdghknopquCEFPRSXYZ0468", 0.69], ["ABDGHKNOQUV", 0.8], ["mwM%W", 1.03]];
/** How wide a line of text is, in ems. `track` is the letter spacing it is set in. */
export const ems = (text: string, track = 0) => [...text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")].reduce((a, c) => a + track + (WIDTH.find(([l]) => l.includes(c))?.[1] ?? 0.63), 0);
