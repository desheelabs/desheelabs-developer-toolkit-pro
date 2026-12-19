# Publishing the initial Obsidian release

1. Create public GitHub repository: desheelabs-developer-toolkit-pro.
2. Extract the SOURCE ZIP and upload its contents directly to the repository root. Do not upload a ZIP as the source.
3. Check README.md, LICENSE, manifest.json, main.js, styles.css, versions.json, src/, scripts/, and test/ are visible.
4. In GitHub Releases choose Draft a new release.
5. Set tag exactly to 0.1.0 (not v0.1.0). Release title: DesheeLabs Developer Toolkit Pro 0.1.0.
6. Attach three separate assets from the extracted RELEASE ZIP: main.js, manifest.json, styles.css. The release ZIP itself is not the expected asset.
7. Publish the release after local installation and functional checks.
8. Open https://community.obsidian.md/account/plugins and claim the public repository through the connected account.
9. Follow the directory's review feedback and publish only when ready.

Current official submission documentation:
https://docs.obsidian.md/plugins/releasing/submit-plugin
https://docs.obsidian.md/community-directory/submission-requirements-for-plugins

Verification completed: build, syntax check, nine automated tests (utility logic and mocked plugin lifecycle/commands/storage).
Verification remaining: installation and interface testing in actual Obsidian on desktop and mobile, and Community review.
