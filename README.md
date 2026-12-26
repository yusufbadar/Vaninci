# Vaninci

Draw badly on the left. A master paints it on the right, while you draw.

![A doodle of a village at night beside the painting Vaninci made of it](public/card.jpg)

Both sides are blank whenever the site opens, and the first stroke becomes paint at once. The last drawings wait in the
browser, one press away.

Five hands to choose from: Van Gogh, Leonardo, Picasso, Monet and Michelangelo, each in several manners.
What you make can go into a public gallery where anyone can look, love it, download it or draw on from it.
There is no account, and there are no AI calls. The painter is code that runs on the visitor's own graphics chip.

## Run it

You need [Node](https://nodejs.org) 22.18 or newer. It was built and tested with 26.14.

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:5173. The gallery works there too and keeps its drawings in `.data`.

## Put it online

```bash
npm run build
```

```bash
SITE_URL=https://example.org ADMIN_KEY=sixteen-or-more-characters npm start
```

Make up an `ADMIN_KEY` of your own, for example with `openssl rand -hex 24`, and keep it. The server does not start with
the one above.

Without a server of your own: [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md) shows step by step how to run it at Cloudflare with your own domain, on the free plan.

One Node process serves the pages, the gallery and its SQLite file. There is nothing else to set up. It listens on
port 4321, on this computer only, until you say otherwise:

| Setting | What it does | Without it |
|---|---|---|
| `SITE_URL` | The address people type. Links and preview pictures point there, and publishing, love and reports work only under this name. | Taken from each request |
| `ADMIN_KEY` | Opens the review desk for reported drawings. 16 characters or more. | No review desk |
| `HOST` | `0.0.0.0` lets other computers in. | `127.0.0.1` |
| `PORT` | Where it listens. | `4321` |
| `DATA_DIR` | Where the gallery is kept. | `.data` in this folder |
| `MAX_MB` | How large the gallery's database may get, in megabytes. After that nobody can publish until you raise it or take drawings down. Everything else goes on. | `2000`: room for 6,800 drawings of the largest kind |
| `TRUST_PROXY` | How many proxies of your own stand in front, usually `1`. | `0`: everybody behind a proxy counts as one visitor |
| `VITE_CONTACT` | An address for the privacy page. Set it for `npm run build`, not for the server. | The page names no contact |

Behind a proxy, set `TRUST_PROXY=1` and `SITE_URL`, and let the proxy do HTTPS. The proxy also has to pass on each
visitor's address in `X-Forwarded-For`, or everybody still counts as one visitor. nginx does not do that by itself:

```
proxy_set_header Host $host;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
```

The `Host` line matters when `SITE_URL` is not set: without it nobody can publish.

The Dockerfile does the same in a container:

```bash
docker build -t vaninci --build-arg VITE_CONTACT=you@example.org .
```

```bash
docker run -d --name vaninci --restart unless-stopped -p 127.0.0.1:4321:4321 -v vaninci:/data -e SITE_URL=https://example.org -e ADMIN_KEY=sixteen-or-more-characters -e TRUST_PROXY=1 vaninci
```

The port stays closed to everybody but this computer, so that visitors have to come through the proxy. Keep it that way:
whoever reaches the server directly while `TRUST_PROXY` is set can pretend to be any number of visitors. If your proxy runs
in a container too, put both in one Docker network and leave `-p` out.

`GET /api/health` answers `{"ok":true}` as long as the gallery can be read. `SIGTERM` lets running answers finish, then
closes the database.

## Look after the gallery

Anyone can publish without an account, so somebody should look in now and then.

- **What happens by itself.** Titles and names are checked against a word list (`server/words.ts`). One address can
  publish 30 drawings at once, then one every three minutes. Three reports from different addresses within 30 days hide a drawing.
  A drawing you have put back stays up, however many more reports come. You still see them in the list.
- **Reported drawings.** List them, then put one back or take it away for good:

```bash
curl -H "x-key: $ADMIN_KEY" https://example.org/api/admin/reports
```

```bash
curl -X POST -H "x-key: $ADMIN_KEY" https://example.org/api/admin/ID/restore
```

```bash
curl -X POST -H "x-key: $ADMIN_KEY" https://example.org/api/admin/ID/remove
```

  The list comes in pages of 50. While `next` is not null, ask again with `?cursor=` and that value.
  Each entry has a `link` that opens the drawing in the studio, also when it is hidden. `remove` works for any drawing,
  reported or not: its ID is the end of its address, `/a/ID`.

- **Preview pictures.** The small picture that chats show for a link (`/og/ID.jpg`) is made in the publisher's browser.
  When you review a drawing, look at that picture too. It goes away with the drawing. For a hidden one, ask the desk:

```bash
curl -H "x-key: $ADMIN_KEY" -o picture.jpg https://example.org/api/admin/ID/picture
```

- **Close publishing** for a while by starting with `MAX_MB=0`. Looking, love and reports go on.
- **Back up** by stopping the server and copying the `DATA_DIR` folder. To restore, stop the server, move the folder away
  and put the copy in its place. Do not copy over the old files. The file `secret` in it belongs to the database: without
  it every visitor could love every drawing again. With Docker, stop the container first (`docker stop vaninci`), then:

```bash
docker run --rm --user root -v vaninci:/data -v "$PWD":/backup vaninci tar czf /backup/vaninci-backup.tar.gz -C /data .
```

  and to restore, which replaces everything in the gallery:

```bash
docker run --rm --user root -v vaninci:/data -v "$PWD":/backup vaninci sh -c 'tar tzf /backup/vaninci-backup.tar.gz > /dev/null && rm -rf /data/* && tar xzf /backup/vaninci-backup.tar.gz -C /data'
```

  Then `docker start vaninci`.
- **Update** by backing up first. A newer version brings the database up to date by itself, and an older one will not
  open it afterwards. Without Docker: stop the server, put the new sources in place, then `npm install`, `npm run build`
  and `npm start`. With Docker: `docker build` as above, `docker stop vaninci`, `docker rm vaninci`, then `docker run`
  as above. The gallery stays in its volume. What the server has to say is in `docker logs vaninci`.
- **The first 24 drawings** come from `server/seeds.json` and hang only in an empty gallery. `node tools/seeds.ts` writes that file.

## How it works

```
your marks -> clean the lines, work out what they show   src/engine/scene
           -> compose the picture                        src/engine/compose.ts, src/engine/objects
           -> rework it the way this artist would        src/engine/styles
           -> lay thousands of strokes, then the light   src/engine/kit.ts (WebGL 2)
```

All of it happens in a worker in the browser and starts again with every point you draw. The gallery stores strokes,
not pictures: whoever opens a drawing has it painted on their own machine.

After the first visit to the https site the studio and all five artists also open without a connection
(`src/app/sw.js`). Only the gallery needs the server.

- [docs/DESIGN.md](docs/DESIGN.md): what the site is, its pages, its API
- [docs/ENGINE.md](docs/ENGINE.md): how the painter works, and how to write a new artist
- [docs/RELEASE.md](docs/RELEASE.md): everything that was checked before release, with the proof
- [docs/research](docs/research): how each of the five really worked, with sources

### Add an artist

1. Write `src/engine/styles/<artist>.ts`. [docs/ENGINE.md](docs/ENGINE.md) explains the parts, `vangogh.ts` is the worked example.
2. Add the id to `ArtistId` in `src/engine/types.ts`, the loader to `src/engine/styles/index.ts`, and the name, manners
   and paints to `src/app/masters.ts`. The gallery's server keeps its own list in `server/rules.ts`.
3. Look at it: `npm run shot -- --style <artist> --people` paints 43 scenes drawn by real people on one sheet.

## Check it

| Command | What it does |
|---|---|
| `npm test` | All tests |
| `npm run typecheck` | TypeScript, strict |
| `npm run smoke` | Starts the finished build and walks through it in a real browser: every page, every artist and manner, drawing, publishing, taking down, working offline |
| `npm run shot -- --style all --people cat,family` | Paints doodles without opening a window and says where the picture is |
| `npm run shot -- --style monet --people --bench --w 1280` | How long each painting takes on this machine |
| `npm run look -- --url http://localhost:5173 --size 390x844` | A picture of any page at any size |
| `npm run leaks` | 200 changes of artist, 200 drawings and 60 pictures must leave no memory behind |
| `npm run speed` | How long each step takes, from the pencil to the finished picture. `docs/SPEED.md` explains the numbers |
| `npm run theme` | Writes the styles of the dialogs again after a change in `src/theme`. It fetches Astryx's own tool for the moment, so it needs a connection |

All but the first two use the Chrome that is installed. If it is not in the usual place, set `CHROME` to its path.

## Credits

Vaninci stands on [Astryx](https://github.com/meta/astryx), [liquid-glass-react](https://github.com/rdev/liquid-glass-react),
[React](https://react.dev) and [Hono](https://hono.dev). The pages follow the rules of
[Hallmark](https://github.com/nutlope/hallmark), the work followed [Superpowers](https://github.com/obra/superpowers).
The licences are at `/licences.txt` on the running site.

Contains drawings from [The Quick, Draw! Dataset](https://github.com/googlecreativelab/quickdraw-dataset) by Google, used under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes were made: a table of weights was worked out from thousands of
doodles (a logistic regression, `tools/weights.mjs`), and some were arranged into scenes for the tests.

Painted in the manner of the five artists. Not connected with them or their estates. No artwork is copied or included.
