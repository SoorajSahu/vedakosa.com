# Deploying VedaKosa to Cloudflare (Pages & Workers)

VedaKosa is a high-performance pre-rendered Multi-Page Application (MPA) built with Astro. It can be deployed to either **Cloudflare Pages** (recommended for static sites with Git CI/CD) or **Cloudflare Workers**.

---

## 🌟 Deploying to Cloudflare Pages (Recommended)

Cloudflare Pages is purpose-built for frontend static sites like VedaKosa. It offers:
- **Unlimited requests & bandwidth** on the free tier.
- **Automatic GitHub / GitLab CI/CD** (deploys on every `git push`).
- **Zero local certificate / proxy issues** because Cloudflare builds in the cloud.
- Instant preview URLs for pull requests and automatic SSL for `vedakosa.com`.

### Method 1: Automatic Git Deployment (Easiest & Best)

1. Push your repository to **GitHub** or **GitLab**.
2. Open the **[Cloudflare Dashboard](https://dash.cloudflare.com/)**.
3. In the sidebar, navigate to **Compute (Workers) &rarr; Workers & Pages**.
4. Click **Create** &rarr; select the **Pages** tab &rarr; click **Connect to Git**.
5. Select your `vadikbooks` repository and configure the build settings:
   - **Framework preset**: `Astro`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Environment variables**:
     - Variable name: `NODE_VERSION`
     - Value: `22`
6. Click **Save and Deploy**. Cloudflare will build the site in the cloud and provide a live URL (`vedakosa.pages.dev`).

#### Adding Custom Domain (`vedakosa.com`):
1. In your Pages project dashboard, go to the **Custom domains** tab.
2. Click **Set up a custom domain**.
3. Enter `vedakosa.com` (and `www.vedakosa.com`).
4. Cloudflare automatically configures DNS and issues a free SSL certificate.

---

### Method 2: Direct CLI Deployment to Pages

If you prefer deploying directly from your terminal:

1. Build and deploy to Pages using the npm script:
   ```bash
   npm run deploy:pages
   ```
   *(This builds the search index, builds static pages to `./dist`, and deploys using `--use-system-ca`)*.

2. On the first run, Wrangler will ask to create the project `vedakosa` in your account.

---

## 🚀 Deploying to Cloudflare Workers (Alternative)

If you prefer deploying via Cloudflare Workers with Static Assets:

### 1. One-Time Authentication
```bash
npm run login
```
*Or in PowerShell:*
```powershell
$env:NODE_OPTIONS = "--use-system-ca"
npx wrangler login
```

*Or via API Token in `.env`:*
```env
CLOUDFLARE_API_TOKEN=your_token_here
```

### 2. Deploy
```bash
npm run deploy
```

---

## ⚙️ Configuration Features Included

- **Static Directory**: `./dist` (1,980+ pre-rendered pages, JSON search index, WASM files).
- **Custom 404 & 500 Pages**: `dist/404.html` and `dist/500.html` are automatically served.
- **Edge Security Headers**: [`public/_headers`](./public/_headers) sets `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy`.
- **Long-term Caching**: Web fonts, audio, and images cached for 1 year (`Cache-Control: public, max-age=31536000, immutable`).
