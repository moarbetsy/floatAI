# FloatAI static mirror (GitHub Pages)

Static snapshot of [floatai.ca](https://www.floatai.ca/) with Lighthouse-friendly fixes: preconnect for third parties, viewport meta, and deferred third-party scripts.

## Deploy to GitHub Pages

1. **Create a new repository** on GitHub (e.g. `floatai-static` or `username.github.io` for a user site).

2. **From this folder**, initialize Git and push:
   ```bash
   cd website
   git init
   git add .
   git commit -m "Static mirror of floatai.ca with Lighthouse fixes"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
   git push -u origin main
   ```

3. **Enable GitHub Pages** in the repo: **Settings** → **Pages** → **Source**: deploy from branch **main** (root or `/docs` if you move the files there).

4. Your site will be at:
   - **User/org site:** `https://YOUR_USERNAME.github.io/` (if the repo is named `YOUR_USERNAME.github.io`)
   - **Project site:** `https://YOUR_USERNAME.github.io/YOUR_REPO/`

**If using a project site** (URL contains the repo name), add a `<base href="/YOUR_REPO/">` tag inside `<head>` in `index.html` so assets load correctly.

## Regenerate the mirror

From the **LightHouse-Project** root:
```bash
node website/scripts/mirror-and-fix.js
```

## Fixes applied

- Preconnect to `connect.facebook.net` and `www.googletagmanager.com`
- DNS-prefetch for the same origins
- Viewport meta (if missing)
- Defer on third-party script tags (Facebook, GTM)

**Note:** `/ _next/image?url=...` image URLs in the HTML point to Next.js image optimization; they will 404 on static hosting. For a full static deploy you’d need to replace those with direct image paths or host images elsewhere.
