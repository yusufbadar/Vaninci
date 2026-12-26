# Vaninci on Cloudflare

How to put Vaninci online with your own domain, for nothing, and how to look after it. You need no knowledge of Cloudflare.

**Nothing is online yet.** On 25 December 2026 all of it ran in Cloudflare's own program on this computer: drawing, publishing, loving,
reporting, the review desk, copies and a full gallery. It has not run at Cloudflare itself. The list at the end says what can only be seen there. The commands and the names of most buttons were compared with Cloudflare's documentation on
25 December 2026. One or the other may be called something else by now.

Steps marked **[you]** can only be done by the owner: they need your sign-in, your domain or your decision. Everybody else keeps
their hands off them.

## What it costs

Nothing, apart from the domain itself, which you pay to whoever sold it to you, once a year.

| The free plan gives you | That means |
| --- | --- |
| Unlimited plain files | Everybody can draw and paint, however many come. The studio, the masters, privacy and credits never count. |
| 100,000 requests a day for the gallery | Opening the gallery is one, scrolling on, loving or publishing one each. |
| 1 GB for the gallery | We stop at 900 MB. That is about 7,500 usual drawings with their pictures. |

When a day's share is used up, the gallery says it is closed until midnight (UTC). Drawing and painting go on. The free plan never
costs anything by itself: at its limit it stops. If that ever happens every day, the paid plan starts at 5 dollars a month.

## Put it online

Type the commands in the Terminal app, in the folder of Vaninci. You need [Node](https://nodejs.org) 22.18 or newer.

1. **The domain.** Done: vaninci.com was bought at Cloudflare and is active there.

2. **[you] Always use https.** In Cloudflare, open the domain, then *SSL/TLS*, then *Edge Certificates*, and switch on
   *Always Use HTTPS*.

3. **The domain in `wrangler.jsonc`.** Done: it says `vaninci.com` in both places near the top.

4. **[you] Decide on a contact address** for the privacy page, one that may be public. Then make the site ready. The page then also says
   that the site runs at Cloudflare:

   ```bash
   VITE_CONTACT=you@vaninci.com npm run build:cloudflare
   ```

   Everything that goes online is now in the folder `.cloudflare`. Nothing has left your computer.

5. **[you] Log in.** Cloudflare's own tool is called wrangler, and 4.177.0 is the version that was tried. The first time, your computer asks whether it may download it: type `y`.
   Then a page opens in your browser, and you press *Allow*.

   ```bash
   npx wrangler@4.177.0 login
   ```

6. **[you] Put it online.** From this moment on everybody can see it.

   ```bash
   npx wrangler@4.177.0 deploy
   ```

7. **[you] Make the admin key**, which lets you look at reports and take drawings down. The first command makes one up. Keep it
   where you keep your passwords. The second one asks for it: paste it and press Return. It takes effect at once, without another
   `deploy`. That is why this step comes after step 6 and not before it.

   ```bash
   openssl rand -hex 24
   ```

   ```bash
   npx wrangler@4.177.0 secret put ADMIN_KEY
   ```

8. **Look at it.** Open `https://vaninci.com`, draw something, publish it, and take it down again. This looks through every page
   of the running site without changing anything:

   ```bash
   npm run smoke -- --url https://vaninci.com
   ```

If people may also type `www.` in front: in Cloudflare open the domain, then *Rules*, and look for "Redirect from WWW to root". It sends
everybody who types www to the plain domain. Do not add www as a second address of the site: publishing only works under the one in `SITE_URL`.

### A newer version

Make a copy of the gallery first (below). Then steps 4 and 6 again. The gallery stays as it is.

## Look at reports

Three reports from different addresses hide a drawing until you have looked at it. Look in now and then. Tell the Terminal your admin
key once. Nothing shows while you paste it, and it is forgotten when you close the window:

```bash
read -rs ADMIN_KEY && export ADMIN_KEY
```

Then ask for the list. Each entry has an `id`, the reasons, and a `link` that opens the drawing, also when it is hidden:

```bash
curl -H "x-key: $ADMIN_KEY" https://vaninci.com/api/admin/reports
```

Put a drawing back, or take it away for good. Write its id in place of `ID`. For any drawing, reported or not, the id is the end of its
address.

```bash
curl -X POST -H "x-key: $ADMIN_KEY" https://vaninci.com/api/admin/ID/restore
```

```bash
curl -X POST -H "x-key: $ADMIN_KEY" https://vaninci.com/api/admin/ID/remove
```

The small picture for link previews comes from the visitor's browser, so look at that one too:

```bash
curl -H "x-key: $ADMIN_KEY" -o picture.jpg https://vaninci.com/api/admin/ID/picture
```

A picture that was taken down can stay in the caches of Cloudflare and of browsers for up to an hour.

## Keep a copy

This writes the whole gallery into one file on your computer: every drawing with its picture, its loves, and what its maker needs to
take it down. Do it once a week and before every new version. Set `ADMIN_KEY` first, as above.

```bash
node server/backup.ts save https://vaninci.com gallery-2027-01-01.jsonl
```

This hangs everything from such a file that does not hang there now. You can run it twice, and it goes on where it broke off:

```bash
node server/backup.ts hang https://vaninci.com gallery-2027-01-01.jsonl
```

Who loved or reported a drawing is not in the file. After hanging a copy the numbers are right, but everybody could love once more.
A large gallery takes a while, because the desk only takes five requests a second. The same two commands work with `npm start`, so this is
also the way to move to a server of your own.

## Close it for a while, or take it down

- **Nobody can publish, everything else goes on.** Write `"MAX_MB": "0"` into `wrangler.jsonc`, then `npx wrangler@4.177.0 deploy`. To open
  again, write `"900"` and deploy once more.
- **The whole site offline, the gallery kept.** In Cloudflare: *Workers & Pages*, *vaninci*, *Settings*, *Domains & Routes*, and remove the
  domain. `npx wrangler@4.177.0 deploy` brings it back.
- **Gone for good, with every drawing.** Make a copy first. Then `npx wrangler@4.177.0 delete`. This cannot be undone.

## When something is wrong

| You see | What it is |
| --- | --- |
| `Write the address of the site into wrangler.jsonc first` | Step 3 is missing, or the two places do not say the same domain. |
| The gallery is closed for the moment | The day's share is used up, or the gallery broke. The next day tells which. |
| Publishing says "This only works from the site itself" | You came by another address than the one in `SITE_URL`. |
| `/api/admin/reports` says "There is nothing at this address" | There is no admin key yet, or it is shorter than 16 characters. Step 7. |
| "That is not the admin key" | The Terminal has another key than Cloudflare. Set it again on both sides. |

---

## For whoever works on the program

```
visitor ── file? ── yes ─> Cloudflare sends it (.cloudflare/site, with _headers)
              └──── no ──> worker.ts ── in the cache? ── yes ─> sent from there
                                             └────────── no ──> object.ts: the one Durable Object with its SQLite database
```

| File | What it does |
| --- | --- |
| `server/gallery.ts`, `server/wall.ts` | The gallery and its SQL, the same ones that `npm start` uses. They import nothing that only Node has. |
| `server/cloudflare/worker.ts` | In front, and the class of the object. Only `/gallery`, `/a/*`, `/api/*` and `/og/*` get here, and addresses where there is nothing. |
| `server/cloudflare/object.ts` | Opens the gallery, makes and keeps its secret, hangs the first drawings, and rings once an hour to forget old traces. |
| `server/cloudflare/database.ts` | The database out of `ctx.storage`. |
| `server/cloudflare/build.ts` | Makes `.cloudflare`: fills in the pages that never change, writes `_headers`, checks the first drawings, packs the Worker. |
| `server/cloudflare/testkit.ts` | A stand-in for `ctx.storage` that refuses what Cloudflare refuses. All API and store tests run against it a second time. |

The visitor's address comes from `cf-connecting-ip`, and only there. Cloudflare packs the answers, so the Worker takes `accept-encoding` off
before it asks the object. Lists rest in the cache for 10 seconds and pictures for an hour, as their headers say.

### Try it on this computer

After `npm run build:cloudflare`, this runs the site in Cloudflare's own program, without an account and without going online. Then open
http://localhost:8787. The tool acts as if it were your domain, so publishing works as it will there.

```bash
WRANGLER_SEND_METRICS=false CLOUDFLARE_CF_FETCH_ENABLED=false npx wrangler@4.177.0 dev
```

Tried this way on 25 and 26 December 2026, with wrangler 4.177.0:

- [x] wrangler takes `wrangler.jsonc` as it is, and `deploy --dry-run` finds 126 files and one Worker.
- [x] All of our SQL. One thing was refused and is repaired: nothing but blanks may follow the last semicolon, not even a comment. The
      stand-in in `testkit.ts` refuses that too now.
- [x] `sql.databaseSize` gets smaller when drawings are taken down: a full gallery takes a new one after three were removed.
- [x] The headers from `_headers` are on every file, once and not twice, and on the 404 page too.
- [x] `/masters/` and `/masters.html` lead to `/masters`, and an unknown address answers 404 with our page.
- [x] The alarm rings, and the first pictures come by themselves.
- [x] An answer from the cache says 304 to a browser that has it already.
- [x] The gallery is still there after a restart and after a pause, and a saved copy goes back in without doubles.
- [x] `npm run smoke -- --url` holds, and so do drawing, publishing, remixing and the private link in Chrome, desktop and phone size.

### To be tried on the real site

- [ ] Every step above that needs an account, word for word.
- [ ] `cf-connecting-ip` arrives in the object. If not, everybody counts as one visitor.
- [ ] How long publishing takes, and whether the free plan stops it. On this computer a usual drawing takes about 5 ms from end to end, and
      the largest one 26 to 32 ms of computing in Node. The free plan names 10 ms for a Worker and does not say clearly whether that also
      holds for the object, which does this work.
- [ ] The cache. What it does on this computer proves nothing about it.

### Good to know

- wrangler recommends a newer tool called `cf`. Everything here was tried with wrangler, which still does all of it.
- Cloudflare drops an object from memory after 10 seconds without a request if it can, otherwise after 70 to 140. So the allowances for
  publishing and reporting are in the database (`allowance`), one written row each time, and go within an hour after they are whole again. Those for
  reading and loving are in memory only and start afresh after every such pause.
- `migrations` in `wrangler.jsonc` is what Cloudflare now calls the legacy way to announce the object's class. It is still valid. New Workers
  "should prefer `exports`", and the two exclude each other, so change it only before the gallery is online or with the documentation at hand.
- `build:cloudflare` leaves a `dist` behind whose privacy page names Cloudflare. Run `npm run build` again before `npm start`.
- A link to the site inside a frame of another site is refused by the browser (`frame-ancestors`). Our own server also answers 403, a plain
  file cannot.
- Cloudflare can set the database back to any moment of the last 30 days. We have not built a way to ask for that; `server/backup.ts` is ours.

### Limits of the free plan

Read on 25 December 2026 in Cloudflare's own documentation (Durable Objects: limits, pricing, SQLite storage; Workers: limits, static assets).

- 100,000 requests a day that reach the Worker. Built files do not count.
- 5 million rows read and 100,000 rows written a day, 5 GB stored in all. For one object the pages say 10 GB in one place and 1 GB for the
  free plan in another, so we count on 1 GB.
- 13,000 GB-seconds a day. One object that never rests uses 10,800.
- 10 ms of computing for each request.
- `_headers`: 100 rules of at most 2,000 characters a line. We have 15.
