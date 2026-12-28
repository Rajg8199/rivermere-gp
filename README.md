# Rivermere GP

A 3D formula racing game for Windows, Mac, Android and iPhone. It runs in the browser, and there are small apps for Windows and the Mac. Cars, circuits, engine sounds and music are all made in code, so the whole game is a single HTML file of about 2.5 MB that also works offline.

**[See the film and download the game](https://rivermere-gp.vercel.app)** or **[play it in your browser](https://rivermere-gp.vercel.app/play/)**

![Racing at Rivermere at sunset](docs/race.jpg)

## Download

| Your computer | File |
| --- | --- |
| Windows 10 or 11 | [Rivermere-GP-Setup.exe](https://github.com/Rajg8199/rivermere-gp/releases/latest/download/Rivermere-GP-Setup.exe) |
| Mac with macOS 14 or newer, Apple silicon or Intel | [Rivermere-GP.dmg](https://github.com/Rajg8199/rivermere-gp/releases/latest/download/Rivermere-GP.dmg) |

Both hold the whole game, take a few megabytes and also work without the internet. On Windows, F11 fills the whole screen, and the photographs you take are in Pictures.

### The first start

The game is free and not signed with a paid certificate, so your computer asks once.

**Windows**

1. If the browser holds the download back, choose Keep in its list of downloads.
2. Open Rivermere-GP-Setup.exe. A blue window says "Windows protected your PC".
3. Press More info, then Run anyway.

**Mac**

1. Open Rivermere-GP.dmg, drag Rivermere GP onto Applications, and open it there.
2. A message says that Apple could not check it. Press Done.
3. Open System Settings, then Privacy & Security, scroll down to "Rivermere GP was blocked", press Open Anyway, and confirm it.

## Circuits

Each one can be driven in both directions, by day, at sunset or at night, in dry, changing, rainy or snowy weather.

| Rivermere | Port Meridian |
| --- | --- |
| ![Rivermere](assets/cards/rivermere.webp) | ![Port Meridian](assets/cards/meridian.webp) |
| Fast lakeside park, 5.412 km | Tight harbour streets, 4.380 km |

| Al Zahra | Kessel |
| --- | --- |
| ![Al Zahra](assets/cards/zahra.webp) | ![Kessel](assets/cards/kessel.webp) |
| Long straights around a desert oasis, 5.400 km | Lakeside village and a high plateau, 4.300 km |

| Thornwick |
| --- |
| ![Thornwick](assets/cards/thornwick.webp) |
| Autumn forest, a castle and a river, 4.960 km |

## What you can do

- **Grand Prix:** 8 to 20 cars from ten teams, with qualifying, tyre wear, pit stops, damage, penalties, flags and a safety car
- **Career:** your own team, from the back of the grid to the front, season by season
- **Championship:** seven rounds with points for every place
- **Elimination:** the last car drops out again and again until one is left
- **Time trial:** alone against the ghost of your best lap, or against a friend's lap that came as a link
- **Drift challenge:** two minutes to score with long, clean slides

### The garage

Every race pays prize money. Spend it on your own car:

- **Upgrades** make it quicker: engine, gearbox, battery, wings, brakes, suspension, chassis and pit crew, six steps each
- **Accessories** change how it looks: wheels, wings, engine covers, mirrors, halo, paint finishes, decals, helmets, exhausts and more. Try anything on before you buy it, and swap parts whenever you like

![Your own car in the garage](docs/garage.jpg)

### On the road

- A racing line that shows where to brake, if you want it
- Parts that break off, crews that change your wheels, and mirrors that work
- Five kinds of tyre, with inters for a damp road, and a car setup for each circuit
- Photo mode, a highlights replay, five camera views and an engineer on the radio
- Five original pieces of music that follow the race

![The home screen](docs/home.jpg)

## On your device

Open **[rivermere-gp.vercel.app/play](https://rivermere-gp.vercel.app/play/)** in a current browser. To keep it as an app, with its own icon, the whole screen and no need for a connection:

| Device | How |
| --- | --- |
| Windows, Android | Press Install in the settings of the game, or in the menu of the browser |
| iPhone, iPad | In Safari, tap Share, then Add to Home Screen |
| Mac | In Safari, choose File, then Add to Dock, or build the Mac app below |

On a phone the game always lies on its side, even when the rotation of the screen is locked. The left thumb steers by sliding, the right one has the pedals.

![A race on a phone](docs/phone.jpg)

## Build it yourself

You need [Node.js](https://nodejs.org) (tested with version 26).

```bash
npm install
npm run build
```

Then open `dist/rivermere-gp.html` in a browser.

While changing the code, `npm run dev` serves the game at http://localhost:5188 and rebuilds it every time the page is reloaded. `node site/build.mjs --serve` shows the website with the game under `/play/` at http://localhost:5190.

### Mac app

```bash
npm run app
```

This makes `Rivermere GP.app` for Apple silicon and Intel Macs with macOS 14 or newer. It needs Apple's command line tools (`xcode-select --install`). The app is signed only for the Mac it was built on, so another Mac will ask before opening it.

`npm run dmg` packs it into `dist/Rivermere-GP.dmg`.

### Windows app

```bash
npm run windows
```

This makes `dist/Rivermere-GP-Setup.exe`. It needs Windows, the [.NET SDK](https://dotnet.microsoft.com/download) and [Inno Setup](https://jrsoftware.org/isinfo.php) 6.7 or newer. The app is one small window around WebView2, the web engine that Windows already has, and `win/try.ps1` tries the installer out on a computer that nobody plays on.

### A new version

A tag such as `v1.1.0` builds both downloads, tests them on Windows and on a Mac, and puts them on the releases page. The links above always lead to the newest one.

## Controls

| Action | Keys | Controller |
| --- | --- | --- |
| Drive | W A S D or arrow keys | Triggers and left stick |
| Drift | Hold Space and steer | B |
| ERS boost | Hold Shift | A |
| DRS wing | E, when it lights up | X |
| Change view | C, or hold V to look back | Y |
| Manual gears | Z down, X up | LB and RB |
| Pit stop | P, then 1 to 5 for soft, medium, hard, inter or wet | D-pad down, left and right for the tyres |
| Back on track | R | |
| Racing line | G | |
| Music, pause | M, Esc | |

Every key can be changed in the settings. New to it? Set Driving help to Full there, and the car brakes for corners by itself.

## Tests

```bash
npm test
```

Runs the driving, rivals, race rules, career, garage, sound, music and scenery checks at the same time, in a little over a minute.

## Where things are

| Files in `src` | What they do |
| --- | --- |
| `physics.js`, `race.js`, `ai.js`, `trouble.js`, `safety.js` | Driving, race rules, rivals who make mistakes, and the safety car |
| `tracks.js`, `track.js` | The five circuits |
| `world.js`, `harbour.js`, `oasis.js`, `valley.js`, `woods.js` | Scenery |
| `bodywork.js`, `wheelshape.js`, `carmodel.js`, `livery.js` | The cars and their paint |
| `career.js`, `shop.js`, `workshop.js`, `hq.js` | Money, upgrades, accessories and your team |
| `view.js`, `finish.js`, `pace.js` | Drawing, and keeping it smooth |
| `engines.js`, `audio.js`, `places.js` | Engine and race sound |
| `score.js`, `studio.js`, `music.js` | Music |
| `ui.js`, `menu.js`, `panels.js` | Race display and menus |
| `challenge.js`, `photo.js`, `keys.js` | Challenge links, photo mode and your own keys |
| `shell.js`, `touch.js`, `install.js` | Phones: lying on their side, thumbs, and installing the game |

`site` is the website, `web` holds what a web server needs for installing the game, `mac` the Mac app, `win` the Windows app and `test` the tests.

## Credits

Built with [three.js](https://threejs.org) and [esbuild](https://esbuild.github.io), and set in [Archivo](https://github.com/Omnibus-Type/Archivo). See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

All circuits, teams, drivers and sponsors are fictional. The game is not connected with Formula 1 or any real team.
