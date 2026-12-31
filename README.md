<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo-chiaro.svg">
  <img src="docs/logo.svg" alt="Google Timeline Tool" width="460">
</picture>

# GT Tool

I tuoi spostamenti di Google, rivisti su un mappamondo 3D

<a href="README.md"><img alt="Italiano" src="https://img.shields.io/badge/lingua-italiano-111111?style=flat-square"></a> <a href="README.en.md"><img alt="English" src="https://img.shields.io/badge/language-English-8a8a8a?style=flat-square"></a>

<a href="LICENSE"><img alt="Licenza MIT" src="https://img.shields.io/badge/licenza-MIT-111111?style=flat-square"></a>
<img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-111111?style=flat-square&logo=javascript&logoColor=white">
<a href="https://maplibre.org"><img alt="MapLibre GL JS 5.24" src="https://img.shields.io/badge/MapLibre%20GL%20JS-5.24-111111?style=flat-square&logo=maplibre&logoColor=white"></a>
<img alt="Nessuna installazione" src="https://img.shields.io/badge/installazione-nessuna-111111?style=flat-square">
<img alt="Provato su Chrome" src="https://img.shields.io/badge/provato%20su-Chrome-111111?style=flat-square">

**[Provalo online](https://cloudio69.github.io/gt-tool/)**

<img src="docs/schermata.jpg" alt="Una giornata del viaggio di esempio" width="820">

</div>

Google sa dove sei stato negli ultimi anni, ma guardarlo da Maps è scomodo. Questa pagina prende il file degli spostamenti e te li fa rivedere su un mappamondo 3D, con la linea del tempo da far scorrere.

È in italiano e in inglese: segue la lingua del browser, e la cambi con le bandiere in alto.

## Come si usa

1. Apri [cloudio69.github.io/gt-tool](https://cloudio69.github.io/gt-tool/) con Chrome o Edge.
2. Trascina nella pagina il file di Google, oppure prova il viaggio di esempio.

Se preferisci averlo sul tuo computer, scarica il progetto (Code > Download ZIP), estrai la cartella e apri `index.html`.

Non c'è niente da installare e non serve un account. Serve internet, perché le mappe arrivano da lì.

## Dove trovo il file

Dal telefono, non dal computer:

- Android: Impostazioni > Posizione > Servizi di localizzazione > Spostamenti > Esporta dati degli Spostamenti
- iPhone: Google Maps > foto profilo > Impostazioni > Contenuti personali > Esporta dati degli Spostamenti

Poi passa il JSON sul computer. Vanno bene anche i vecchi file di Google Takeout, pure più di uno insieme. Se hai già dei dati aperti puoi aggiungerne altri. Sopra i 500 MB non si apre.

## Cosa ci puoi fare

- rivedere un giorno, una settimana, un mese, un anno o tutto quanto, alla velocità che vuoi
- vedere gli orari del posto in cui eri, anche all'estero
- aprire un riassunto con le tappe più visitate, i mezzi usati e i record, di sempre o di un anno solo
- cercare un posto e scoprire quando ci sei stato, o se ci sei solo passato
- dare un nome alle soste, visto che Google spesso non lo mette
- cambiare mappa: satellite, stradale, topografica o scura, con o senza rilievo
- farne un video MP4, orizzontale o verticale, fino a 10 minuti. Lo crea il tuo computer, e intanto puoi guardare altre schede

Ogni tanto Google si inventa spostamenti da 5000 km in 19 minuti. Quelli oltre i 1200 km/h vengono scartati, oppure segnati con "orario non attendibile" se il viaggio c'è stato davvero.

## I tuoi dati

Il file viene letto dal browser e non viene inviato a nessuno. Se ricarichi la pagina sparisce, a meno che tu non spunti "Ricorda su questo computer". Per cancellarlo c'è un tasto.

Qualcosa però esce, ed è giusto saperlo:

- i servizi delle mappe vedono quali zone stai guardando
- quando cerchi un posto, il testo che scrivi va a OpenStreetMap
- la libreria della mappa arriva da unpkg e il carattere da Google Fonts, che vedono solo che hai aperto la pagina

Un video mostra dove sei stato, casa compresa. Pensaci prima di mandarlo in giro.

Se fai un fork, occhio a non caricare i tuoi JSON. Il `.gitignore` li esclude già.

## Difetti noti

- i vecchi file di Takeout non dicono il fuso orario, quindi lì vale quello del tuo computer
- provato solo su Chrome per Windows

## Per chi ci mette mano

JavaScript semplice, senza compilazione.

    index.html      la pagina
    css/style.css   l'aspetto
    js/app.js       mappa, linea del tempo, comandi
    js/lang.js      traduzione inglese
    js/parser.js    legge i file di Google
    js/times.js     fusi orari
    js/search.js    ricerca dei posti
    js/recap.js     riassunto e tappe più visitate
    js/video.js     crea il video
    js/mp4.js       scrive il file MP4
    js/demo.js      viaggio di esempio
    test/           test

I test vogliono Node 22:

    node --test

## Crediti

Mappa: [MapLibre](https://maplibre.org). Immagini: Esri e OpenTopoMap. Rilievo: Terrain Tiles su AWS. Ricerca: © OpenStreetMap contributors.

## Licenza

[MIT](LICENSE): puoi usarlo, modificarlo e ridistribuirlo, anche per lavoro, lasciando il nome dell'autore e il testo della licenza. Vale per questo codice; mappe e immagini seguono le regole dei rispettivi servizi.

Progetto indipendente, non collegato a Google.
