/* Guesses type, stack and tags for a reference from its URL, title and description. */
(function (root) {
  const TYPES = [
    ['sites', 'Sites'], ['agencies', 'Agencies'], ['portfolios', 'Portfolios'], ['galleries', 'UI galleries'], ['systems', 'Design systems'],
    ['icons', 'Icons'], ['mockups', 'Mockups'], ['code', 'Code & motion'], ['decks', 'Presentations'], ['fonts', 'Fonts'], ['tools', 'Tools'], ['other', 'Other']
  ];

  // Known domains win over text rules
  const DOMAINS = {
    systems: ['designsystems.surf', 'untitledui.com', 'useblank.design', 'shadcndesign', 'alignui', 'glowui', 'preline.co', 'boardui', 'atomizedesign', 'gradientdeck', 'material.io', 'm3.material', 'carbondesignsystem', 'polaris.shopify', 'atlassian.design', 'designsystemsrepo', 'component.gallery'],
    agencies: ['pentagram.com', 'artlebedev', 'cuberto', 'clay.global', 'basicagency', 'deptagency', 'only.digital', 'uplab.ru', 'purrweb', 'cpeople.ru', 'ony.ru', 'themagma', 'wemakefab', 'reformcollective', 'oddfellows', 'monikersf', 'bravepeople', 'primary.studio', 'pinks.agency', 'unikorns', 'makereign', 'konpo.studio', 'grape.ua', 'deeep.com', 'chulakov', 'pragmatica.design', 'kolibri.studio', 'sloy.design', 'mish.design'],
    icons: ['lucide.dev', 'phosphoricons', 'iconoir', 'tabler.io', 'heroicons', 'fontawesome', 'icons8', 'flaticon', 'streamlinehq', 'remixicon', 'iconify', 'hugeicons', 'nucleoapp', 'central-icons', 'iconsax', 'untitledui.com/icons', 'svgrepo', 'feathericons', 'akaricons', 'radix-ui.com/icons', 'boxicons', 'thenounproject'],
    mockups: ['ls.graphics', 'mockup', 'artboardstudio', 'rotato', 'shots.so', 'pixeltrue', 'unblast', 'anthingmockups', 'yellowimages', 'previewed.app', 'mockuuups', 'smartmockups', 'placeit', 'pixelbuddha', 'graphicburger'],
    galleries: ['refero.design', 'mobbin', '60fps.design', 'pageflows', 'godly.website', 'land-book', 'lapa.ninja', 'siteinspire', 'awwwards', 'dribbble', 'behance', 'designbookmark', 'saaspo', 'checklist.design', 'uiverse', 'cosmos.so', 'savee.it', 'onepagelove', 'darkmodedesign', 'minimal.gallery', 'httpster', 'nicelydone', 'screenlane', 'collectui', 'designspells', 'uigarage', 'appshots', 'scrnshts', 'pinterest', 'are.na', 'footer.design', 'navbar.gallery', 'landingfolio', 'webinteractions', 'motionsites'],
    code: ['github.com', 'codepen.io', 'motion.dev', 'gsap.com', 'greensock', 'codesandbox', 'reactbits', 'aceternity', 'magicui', 'threejs.org', 'animate-ui', 'ui.shadcn', 'kokonutui', 'smoothui', 'stackblitz', 'npmjs.com', 'bluma.design', 'libraries.dev', 'cult-ui', 'originui', 'hover.dev', 'framer.com/motion', 'react-spring', 'rive.app', 'lottiefiles', 'shadertoy', 'tympanus.net', 'codrops', 'vercel.com/templates', 'animata', 'ibelick', 'paper.design/shaders', 'unicorn.studio'],
    decks: ['pitch.com', 'gamma.app', 'speakerdeck', 'slidesgo', 'slideshare', 'beautiful.ai', 'tome.app', 'deckrobot', 'pitchdeck', 'slides.com', 'docsend'],
    fonts: ['fonts.google', 'pangrampangram', 'fontshare', 'typewolf', 'futurefonts', 'klim.co.nz', 'fontsinuse', 'myfonts', 'atipofoundry', 'commercialtype', 'grillitype', 'displaay', 'velvetyne', 'collletttivo', 'uncut.wtf', 'fonts.adobe', 'typetype', 'fontfabric', 'dinamo', 'abcdinamo', 'productiontype', 'typography.com'],
    tools: ['figma.com/community', 'chromewebstore', 'chrome.google.com/webstore', 'raycast.com', 'producthunt', 'coolors', 'realtimecolors', 'colorhunt', 'tinypng', 'squoosh', 'remove.bg', 'haikei', 'fffuel', 'cssgradient', 'meshgradient', 'svgomg', 'excalidraw', 'whimsical', 'spline.design', 'jitter.video', 'linear.app', 'notion.so']
  };

  // Text rules, checked in order (first match wins)
  const TEXT = [
    ['systems', /\bdesign ?systems?\b|\bui kit\b|\bcomponent library\b/],
    ['icons', /\b(icon\s?(set|pack|library|font|family)|\d[\d,.]*\+?\s+(free\s+)?icons|icons? for)\b|\bicons\b/],
    ['mockups', /\bmock-?ups?\b|\bpsd\b.*\bdevice|\bdevice frames?\b|\bscene creator\b/],
    ['fonts', /\b(typeface|type foundry|font family|fonts?\b|typefaces)\b/],
    ['decks', /\b(presentation|slide ?deck|pitch ?deck|slides|keynote template|google slides)\b/],
    ['galleries', /\b(inspiration|curated|gallery|showcase|real[- ]world (ui|apps|screens)|screens? (from|of)|ui patterns|design patterns|references? library|collection of (websites|apps|screens)|best (websites|landing pages))\b/],
    ['code', /\b(react|component|components|animation library|snippets?|gsap|three\.?js|webgl|shaders?|npm|framer motion|tailwind|swiftui|copy (the )?code|open[- ]source library|css (effect|animation)s?|ui library|hooks?)\b/],
    ['agencies', /\b((design|digital|creative|branding|product|web|ux) (agency|studio|bureau)|agency|агентство|студия)\b/],
    ['portfolios', /\bportfolio\b|\b(freelance|independent) designer\b|\bart director\b|\bdesigner (and|&) (developer|art director)\b/],
    ['tools', /\b(tool|plugin|generator|extension|converter|app for|ai[- ]powered|builder|editor|workflow)\b/]
  ];

  const STACKS = [
    ['React', /\breact\b(?!\s+native)/], ['React Native', /\breact native\b/], ['SwiftUI', /\bswiftui\b/], ['Vue', /\bvue(\.js)?\b/],
    ['Svelte', /\bsvelte\b/], ['GSAP', /\bgsap|greensock\b/], ['Three.js', /\bthree\.?js\b/], ['WebGL', /\bwebgl|glsl|shaders?\b/],
    ['Framer Motion', /\bframer motion|motion\.dev\b/], ['Tailwind', /\btailwind\b/], ['CSS', /\bcss\b/], ['Rive', /\brive\b/], ['Lottie', /\blottie\b/]
  ];

  const TAGS = [
    ['animation', /\b(animat\w*|motion|transition|micro[- ]?interaction\w*)/], ['3d', /\b3d\b|three\.?js|spline/], ['ai', /\b(ai|llm|gpt|claude|agents?)\b/],
    ['mobile', /\b(mobile|ios|android|iphone|app screens?)\b/], ['web', /\b(web ?sites?|landing pages?|web apps?)\b/], ['landing', /\blanding\b/],
    ['dashboard', /\bdashboards?\b/], ['onboarding', /\bonboarding\b/], ['typography', /\btypograph\w*/], ['illustration', /\billustrat\w*/],
    ['gradient', /\bgradients?\b/], ['dark mode', /\bdark (mode|theme|ui)\b/], ['open source', /\bopen[- ]source\b/], ['free', /\bfree\b/],
    ['figma', /\bfigma\b/], ['components', /\bcomponents?\b/], ['shader', /\bshaders?\b/], ['scroll', /\bscroll\w*/], ['charts', /\b(charts?|data viz\w*)\b/],
    ['branding', /\b(brand\w*|logo\w*)\b/], ['ecommerce', /\b(e-?commerce|checkout|shop)\b/], ['saas', /\bsaas\b/], ['portfolio', /\bportfolio\b/],
    ['device', /\b(iphone|macbook|ipad|device)\b/], ['print', /\b(print|poster|packaging|book cover)\b/], ['outline', /\boutline\b/]
  ];

  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }

  function classify(url, title, description) {
    const u = String(url || '').toLowerCase();
    const text = (String(title || '') + ' \n ' + String(description || '')).toLowerCase();
    const all = u + ' ' + text;
    let type = '';
    for (const [k, list] of Object.entries(DOMAINS)) if (list.some(d => u.includes(d))) { type = k; break; }
    if (!type) for (const [k, re] of TEXT) if (re.test(text)) { type = k; break; }
    if (!type) type = 'sites';
    const stack = (STACKS.find(([, re]) => re.test(all)) || [''])[0];
    const tags = [];
    for (const [t, re] of TAGS) {
      if (tags.length >= 5) break;
      if (re.test(text) && !(t === 'components' && type !== 'code')) tags.push(t);
    }
    if (type === 'code' && stack && !tags.includes(stack.toLowerCase())) tags.unshift(stack.toLowerCase());
    return { type, stack: type === 'code' ? stack : '', tags: [...new Set(tags)].slice(0, 5) };
  }

  function titleFrom(url, title, publisher) {
    let t = String(title || '').replace(/\s+/g, ' ').trim();
    // trim common " | Site" / " — Site" suffixes when the rest is meaningful
    const parts = t.split(/\s+[|·—–-]\s+/).filter(p => !/^(home|main|главная|homepage|welcome)$/i.test(p.trim()));
    if (parts.length) t = parts.length > 1 && parts[0].length >= 4 ? parts[0] : parts.join(' — ');
    if (/^(home|main|главная)$/i.test(t)) t = '';
    // slug-based titles for galleries that hide their meta (Dribbble, Behance, 21st, Figma Community)
    if (!t || /^(dribbble|behance|figma|21st)$/i.test(t)) {
      const m = String(url).match(/(?:shots\/\d+-|gallery\/\d+\/|components\/[^/]+\/|design\/[^/]+\/)([^/?#]+)/);
      if (m) t = decodeURIComponent(m[1]).replace(/[-_]+/g, ' ').replace(/\(Community\)/i, '').trim();
    }
    if (!t) {
      const h = host(url).split('.');
      const name = h.length > 2 && h[0] !== 'app' ? h[h.length - 2] : h[0];
      t = name && name.length > 4 ? name.charAt(0).toUpperCase() + name.slice(1) : (h.join('.') || url);
    }
    return t.slice(0, 120);
  }

  root.Classify = { TYPES, classify, titleFrom, host };
  if (typeof module !== 'undefined') module.exports = root.Classify;
})(typeof window !== 'undefined' ? window : globalThis);
