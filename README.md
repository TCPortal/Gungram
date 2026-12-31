# Taylor Customs ideas

Live page: https://tcportal.github.io/Gungram/

A page where the team posts photo ideas and votes thumbs up or down. Ideas with enough thumbs up go to admins, who work out cost and method.

It is a plain web page for GitHub Pages, with no build step. Firebase handles sign-in and storage on its free Spark plan. Add `?demo` to the address to see the page with sample ideas and nothing saved.

## Set up Firebase (about 10 minutes)

1. Go to https://console.firebase.google.com and create a project. Google Analytics isn't needed. Stay on the free Spark plan.
2. **Google sign-in:** open Security > Authentication, then the Sign-in method tab. Turn on Google, choose a support email and save. Then turn on Email/Password (leave "Email link" off) and save. Leave every other method off.
3. **Database:** open Databases & Storage > Firestore and choose Create database. Pick the location closest to you (it can't be changed later) and start in **production mode**.
4. **Access rules:** in Firestore, open the Rules tab, replace everything there with the contents of `firestore.rules`, and publish.
5. **Web app:** on the project overview page, choose the Web icon, give it a nickname and register it. Copy the `firebaseConfig` values into `js/firebase-config.js` (done for the `tcportal-582de` project). They are not secret: the rules control access.
6. **Allowed address:** in Authentication > Settings > Authorized domains, add `tcportal.github.io`.

## Put it on GitHub Pages

1. Keep this repository **public**. GitHub's free plan only serves Pages from public repositories. No photos, names or votes are in the repository.
2. In the repository, open Settings > Pages. Under "Deploy from a branch", choose `main` and `/ (root)`, then save.

## Make yourself the first admin

1. Open https://tcportal.github.io/Gungram/ and sign in with Google. It says you're on the list.
2. In Firebase, open Firestore > Data > `users` > your entry. Change `status` to `approved` and `role` to `admin`.
3. The page opens by itself. From then on, approve people and add admins from the page's Admin tab.

## How it works

- **Photos** are shrunk in the browser to about 300 KB and kept in Firestore. Location data is stripped. The free 1 GB holds roughly 3,000.
- **Automatic deletion** needs no server. When any approved member has the page open, it deletes ideas still in voting after the set number of days (30 at first). Expired ideas are hidden straight away, but stay stored until someone opens the page.
- **Votes** are one per person and checked by the rules. The page shows only totals, but a technical member could look up who voted which way.
- **Cost and method** are visible only to admins until an idea is approved.

## Installing it as an app

- **Android (Chrome):** open the page and tap Install the app, or Install in the strip at the top. If nothing pops up, open the browser menu, tap Install app or Add to Home screen, then Install or Add.
- **iPhone:** open the page, tap Share, scroll down, tap Add to Home Screen, then Add. Sign in once more inside the app.

Nothing is saved for offline use (`sw.js` only shows a "You're offline" message), so the app always opens the current version.

## Tests

`npm install`, then `npm test`. Needs Java 21 and Google Chrome. Runs against a local copy of Firebase, never the real one.
