<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo-chiaro.svg">
  <img src="docs/logo.svg" alt="Google Timeline Tool" width="460">
</picture>

# GT Tool

Your Google Timeline, played back on a 3D globe

<a href="README.md"><img alt="Italiano" src="https://img.shields.io/badge/lingua-italiano-8a8a8a?style=flat-square"></a> <a href="README.en.md"><img alt="English" src="https://img.shields.io/badge/language-English-111111?style=flat-square"></a>

<a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-111111?style=flat-square"></a>
<img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-111111?style=flat-square&logo=javascript&logoColor=white">
<a href="https://maplibre.org"><img alt="MapLibre GL JS 5.24" src="https://img.shields.io/badge/MapLibre%20GL%20JS-5.24-111111?style=flat-square&logo=maplibre&logoColor=white"></a>
<img alt="No install" src="https://img.shields.io/badge/install-none-111111?style=flat-square">
<img alt="Tested on Chrome" src="https://img.shields.io/badge/tested%20on-Chrome-111111?style=flat-square">

**[Try it online](https://cloudio69.github.io/gt-tool/)**

<img src="docs/screenshot.jpg" alt="A day from the sample trip" width="820">

</div>

Google knows where you've been for years, but browsing it in Maps is a pain. This page takes your Timeline export and plays it back on a 3D globe, with a timeline you can scrub through.

It speaks English and Italian: it follows your browser's language, and you can switch with the flags at the top.

## How to use it

1. Open [cloudio69.github.io/gt-tool](https://cloudio69.github.io/gt-tool/) in Chrome or Edge.
2. Drop your Google file on the page, or try the sample trip.

If you'd rather keep it on your computer, download the project (Code > Download ZIP), extract the folder and open `index.html`.

Nothing to install, no account. You do need to be online, since that's where the maps come from.

## Where to find the file

On your phone, not on your computer:

- Android: Settings > Location > Location services > Timeline > Export Timeline data
- iPhone: Google Maps > profile picture > Settings > Personal content > Export Timeline data

Then copy the JSON to your computer. Old Google Takeout files work too, even several at once. You can also add more files to the ones already open. Anything over 500 MB won't open.

## What it does

- replays a day, a week, a month, a year or everything, at whatever speed you like
- shows local times for wherever you were, abroad too
- sums it all up: most visited places, how you got around and your records, for all time or a single year
- lets you search for a place and see when you were there, or if you only passed through
- lets you name your stops, since Google often doesn't
- switches between satellite, street, topographic and dark maps, with or without terrain
- makes an MP4 video, landscape or portrait, up to 10 minutes long. Your own computer does the work, and you can look at other tabs in the meantime

Every now and then Google makes up trips like 5000 km in 19 minutes. Anything above 1200 km/h is dropped, or marked as having an unreliable time if you really did make the trip.

## Your data

Your browser reads the file and doesn't send it to anyone. Reload the page and it's gone, unless you tick "Remember on this computer". There's a button to delete it.

Some things do go out, and you should know about them:

- the map services can see which areas you're looking at
- when you search for a place, the text you type goes to OpenStreetMap
- the map library comes from unpkg and the font from Google Fonts, which only see that you opened the page

A video shows where you've been, home included. Think about it before sending it around.

If you fork this, be careful not to upload your own JSON files. The `.gitignore` already leaves them out.

## Known issues

- old Takeout files don't say which time zone you were in, so those use your computer's
- only tested on Chrome for Windows

## If you want to work on it

Plain JavaScript, no build step.

    index.html      the page
    css/style.css   styles
    js/app.js       map, timeline, controls
    js/lang.js      English translation
    js/parser.js    reads the Google files
    js/times.js     time zones
    js/search.js    place search
    js/recap.js     summary and most visited places
    js/video.js     makes the video
    js/mp4.js       writes the MP4 file
    js/demo.js      sample trip
    test/           tests

Tests need Node 22:

    node --test

## Credits

Map: [MapLibre](https://maplibre.org). Imagery: Esri and OpenTopoMap. Terrain: Terrain Tiles on AWS. Search: © OpenStreetMap contributors.

## License

[MIT](LICENSE): use it, change it and share it, commercially too, as long as you keep the author's name and the license text. That covers this code; maps and imagery follow the terms of their own services.

An independent project, not affiliated with Google.
