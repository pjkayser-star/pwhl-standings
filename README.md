# PWHL standings site
1. Create a GitHub repo, upload these files, and turn on **Settings → Pages** (deploy from the main branch).
2. Find the feed values: open thepwhl.com standings with your browser's Network tab open, filter for "hockeytech", and copy the `key=` and `season_id=` from the request.
3. Add them as repo secrets named `PWHL_KEY` and `PWHL_SEASON_ID`.
4. Run the "Update standings" workflow once by hand (Actions tab) to test. It then runs daily at 11:00 AM Central.
