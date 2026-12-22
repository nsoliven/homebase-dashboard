// The lettering on the parts is drawn once, at load, so the fonts have to be there first.
import '../fonts.css';

await Promise.all(['600 20px "Inter Variable"', '900 20px "Inter Variable"', '400 12px "JetBrains Mono"'].map(f => document.fonts.load(f))).catch(() => {});
await import('./main.js');
