# Wishlist

A private, locally hosted gift wishlist for friends and family — built for birthdays, holidays, and special occasions. Everything stays on your own local server with PIN-protected personal accounts, custom categories, GBP (£) prices, store links, priority ratings, and duplicate-free claiming.

## Deploying to unRAID via GitHub Container Registry

1. Push this repository to GitHub under `raven-luminari/wishlist` (or update `IMAGE_NAME` in `.github/workflows/docker-publish.yml` to match your repository name).
2. Pushing to `main` triggers the GitHub Actions workflow, which builds a multi-arch (`linux/amd64`, `linux/arm64`) image and publishes it to `ghcr.io/raven-luminari/wishlist:latest`.
3. On unRAID, add a Docker container using `unraid-template.xml` (or configure manually):
   - **Repository**: `ghcr.io/raven-luminari/wishlist:latest`
   - **Port**: Container `3000` → Host `3000` (or any free port)
   - **Path**: Container `/app/data` → Host `/mnt/user/appdata/wishlist`
   - **Permissions**: Ensure `/mnt/user/appdata/wishlist` is writable by UID `1000` (`chown -R 1000:1000 /mnt/user/appdata/wishlist`).

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. The SQLite database is stored in `./data/wishlist.db`.
