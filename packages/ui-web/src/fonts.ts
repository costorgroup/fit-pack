/**
 * Brand fonts, self-hosted (no runtime font CDN). Import once from each Next root layout:
 * `import '@fitpack/ui-web/fonts';`. Subsets (latin, latin-ext) load on demand via
 * `unicode-range`. DM Sans = body, Poppins = display, M PLUS U = nutrition values and prices.
 */
import '@fontsource-variable/dm-sans/index.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
// Latin subsets only: the full M PLUS U CSS also declares ~100 Japanese faces.
import '@fontsource/m-plus-u/latin-400.css';
import '@fontsource/m-plus-u/latin-ext-400.css';
import '@fontsource/m-plus-u/latin-500.css';
import '@fontsource/m-plus-u/latin-ext-500.css';
