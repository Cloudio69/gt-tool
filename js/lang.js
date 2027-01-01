// Traduzioni: la chiave è il testo italiano
const ENGLISH = {
  // Pagina iniziale
  'Rivedi i tuoi spostamenti': 'Replay where you’ve been',
  'Trascina qui il file JSON della tua cronologia di Google Maps, oppure sceglilo dal computer.': 'Drop your Google Maps Timeline JSON file here, or choose it from your computer.',
  'Scegli i file JSON': 'Choose JSON files',
  'Prova un viaggio di esempio': 'Try a sample trip',
  'Ricorda su questo computer': 'Remember on this computer',
  'Gli spostamenti restano in questo browser finché non li cancelli. Non usarlo su un computer condiviso: altre pagine aperte dal disco con questo browser potrebbero leggerli.': 'Your timeline stays in this browser until you delete it. Don’t use this on a shared computer: other pages opened from disk in this browser could read it.',
  'Dove trovo il file?': 'Where do I find the file?',
  'Impostazioni, Posizione, Servizi di localizzazione, Spostamenti, Esporta dati degli Spostamenti.': 'Settings, Location, Location services, Timeline, Export Timeline data.',
  'Google Maps, la tua foto profilo, Impostazioni, Contenuti personali, Esporta dati degli Spostamenti.': 'Google Maps, your profile picture, Settings, Personal content, Export Timeline data.',
  'Salva il file JSON e passalo su questo computer, per esempio con un cavo o tramite email a te stesso.': 'Save the JSON file and move it to this computer, for example with a cable or by emailing it to yourself.',
  'Funzionano anche i vecchi file di Google Takeout, più di uno alla volta.': 'Old Google Takeout files work too, several at a time.',
  'Il file viene letto nel browser e non viene inviato a nessuno. Per mostrare i luoghi dove sei stato, la pagina chiede le immagini di quelle zone ai servizi delle mappe (Esri, OpenTopoMap, Amazon), che quindi vedono quali zone apri. Se cerchi un posto, il testo che scrivi va a OpenStreetMap.': 'The file is read in your browser and isn’t sent to anyone. To show the places you’ve been, the page requests images of those areas from the map services (Esri, OpenTopoMap, Amazon), so they can see which areas you open. If you search for a place, the text you type goes to OpenStreetMap.',
  'Rilascia i file per aprirli': 'Drop the files to open them',
  'La mappa non si è caricata. Controlla la connessione e ricarica la pagina.': 'The map didn’t load. Check your connection and reload the page.',
  // Pannello
  'Percorso del periodo': 'Route for this period', 'Periodo': 'Period',
  'Giorno': 'Day', 'Settimana': 'Week', 'Mese': 'Month', 'Anno': 'Year', 'Tutto': 'All',
  'Periodo precedente': 'Previous period', 'Periodo successivo': 'Next period', 'Vai alla data': 'Go to date',
  'Nascondi le tappe': 'Hide stops', 'Mostra le tappe': 'Show stops', 'Tappe': 'Stops',
  'Distanza': 'Distance', 'In movimento': 'Moving', 'Luoghi': 'Places',
  'Dove sei in quel momento': 'Where you are at that moment', 'Sosta: più grande, più lunga': 'Stop: bigger means longer',
  'Apri questo giorno': 'Open this day', 'Nessun dato': 'No data', 'Nessuno spostamento': 'No trips',
  'Nessuno spostamento registrato. Scegli un altro periodo dal grafico in basso.': 'No trips recorded. Pick another period from the chart below.',
  'Sosta': 'Stop', 'Sosta senza nome': 'Unnamed stop', 'Casa': 'Home', 'Lavoro': 'Work',
  'ore senza dati': 'hours without data', 'mezzo stimato': 'transport guessed',
  '{n} giorni': '{n} days', '{n} fatti': '{n} so far', '{n} soste, {t} in tutto': '{n} stops, {t} in total',
  'Spostamento': 'Trip', 'A piedi': 'Walking', 'In bici': 'Cycling', 'In auto': 'Driving',
  'In autobus': 'By bus', 'In treno o metro': 'By train or subway', 'In aereo': 'Flying', 'In barca': 'By boat',
  // Comandi
  'Lingua': 'Language',
  'Cerca un posto': 'Search for a place', 'Cerca un posto e scopri quando ci sei stato': 'Search for a place and see when you were there', 'Cerca': 'Search',
  'Mappa': 'Map', 'Tipo di mappa': 'Map type', 'Satellite con nomi': 'Satellite with names', 'Satellite': 'Satellite',
  'Stradale': 'Streets', 'Topografica': 'Topographic', 'Scura': 'Dark', 'Rilievo 3D': '3D terrain',
  'Luce del giorno': 'Daylight', 'Satellite più scuro di notte, nella vista giorno': 'Darker satellite at night, in day view',
  'Crea video': 'Make video', 'Apri file': 'Open file', 'Cancella i miei dati': 'Delete my data',
  'Riproduzione': 'Playback', 'Riproduci': 'Play', 'Pausa': 'Pause', 'Momento del periodo': 'Moment in this period',
  'Velocità': 'Speed', 'Velocità di riproduzione': 'Playback speed', 'Doppio clic per tornare a 1×': 'Double-click to go back to 1×', 'Segui': 'Follow',
  'Ingrandisci': 'Zoom in', 'Rimpicciolisci': 'Zoom out', 'Trascina per ruotare, clic per tornare a nord': 'Drag to rotate, click to reset north', 'Fonti delle mappe': 'Map sources',
  // Nomi dei luoghi
  'Nome di questo luogo': 'Name of this place', 'Per esempio: casa dei nonni': 'For example: grandma’s house',
  'Salva nome': 'Save name', 'Togli nome': 'Remove name', 'Annulla': 'Cancel',
  'Cambia nome': 'Rename', 'Dai un nome': 'Name it', 'Cambia nome a {nome}': 'Rename {nome}', 'Dai un nome a questa sosta': 'Name this stop',
  'Fai clic per cambiare nome': 'Click to rename', 'Fai clic per dargli un nome': 'Click to name it',
  'Vale per tutte le {n} soste in questo posto.': 'Applies to all {n} stops at this place.',
  'Il nome resta finché non ricarichi la pagina: per conservarlo, apri il file con "Ricorda su questo computer".': 'The name lasts until you reload the page. To keep it, open the file with "Remember on this computer".',
  'Il nome viene salvato in questo browser.': 'The name is saved in this browser.',
  'Nome cambiato, ma non riesco a salvarlo in questo browser.': 'Name changed, but it couldn’t be saved in this browser.',
  // Apertura dei file
  'Hai già dei dati aperti': 'You already have data open', 'Vuoi unire questi file a quelli che stai guardando?': 'Do you want to merge these files with what you’re viewing?',
  'Aggiungi': 'Add', 'Sostituisci': 'Replace',
  'Serve un file .json. Se hai uno zip di Takeout, estrailo prima.': 'A .json file is needed. If you have a Takeout zip, extract it first.',
  'Lettura in corso…': 'Reading…',
  'Non riesco a leggere {file}: il file non è un JSON valido oppure supera i 500 MB. Se è troppo grande, esporta gli spostamenti dal telefono: quel file è molto più piccolo.': 'Can’t read {file}: it isn’t valid JSON, or it’s over 500 MB. If it’s too big, export your timeline from your phone instead: that file is much smaller.',
  'In questi file non ci sono spostamenti. Cerca Timeline.json, location-history.json o Records.json.': 'There’s no timeline data in these files. Look for Timeline.json, location-history.json or Records.json.',
  'Ora hai dati dal {a} al {b}.': 'You now have data from {a} to {b}.',
  'Non riesco a leggere {file}: ho aperto gli altri file.': 'Can’t read {file}. The other files are open.',
  'Scartato 1 spostamento impossibile, oltre 1100 km/h: errori di posizione del telefono.': 'Dropped 1 impossible trip, over 1100 km/h: a phone location error.',
  'Scartati {n} spostamenti impossibili, oltre 1100 km/h: errori di posizione del telefono.': 'Dropped {n} impossible trips, over 1100 km/h: phone location errors.',
  'Dati salvati in questo browser.': 'Data saved in this browser.', 'Spostamenti salvati in questo browser.': 'Timeline saved in this browser.',
  'La lettura non è riuscita. Prova con un file alla volta.': 'Reading failed. Try one file at a time.',
  'Non riesco a salvare in questo browser: alla prossima apertura dovrai scegliere di nuovo il file.': 'Can’t save in this browser: next time you’ll have to choose the file again.',
  'La copia salvata è di una versione precedente: apri di nuovo il file per aggiornarla.': 'The saved copy is from an earlier version: open the file again to update it.',
  'Cancellazione non riuscita. Puoi eliminarli dalle impostazioni del browser, tra i dati dei siti.': 'Couldn’t delete the data. You can remove it from your browser settings, under site data.',
  'Viaggio di esempio': 'Sample trip', 'I miei spostamenti': 'My timeline',
  // Ricerca
  'Nei tuoi dati non risulta. Se ci sei passato senza fermarti, Google potrebbe non averlo registrato.': 'Not in your data. If you passed through without stopping, Google may not have recorded it.',
  'Ci sei stato un giorno': 'You were there one day', 'Ci sei stato {n} giorni': 'You were there {n} days',
  'di passaggio una volta': 'passed through once', 'di passaggio {n} giorni': 'passed through on {n} days',
  'Ci sei passato una volta': 'You passed through once', 'Ci sei passato {n} giorni': 'You passed through on {n} days',
  'Sosta, {t}': 'Stop, {t}', 'Di passaggio, alle {t}': 'Passing through, at {t}',
  'Sono mostrati i 200 giorni più recenti.': 'Showing the 200 most recent days.', 'Intendevi un altro posto?': 'Did you mean another place?',
  'Premi Invio per cercare nel mondo. OpenStreetMap riceve solo il testo che scrivi, non i tuoi spostamenti.': 'Press Enter to search the world. OpenStreetMap only gets the text you type, not your timeline.',
  'Cerco…': 'Searching…', 'Non trovo «{q}». Prova ad aggiungere la città.': 'Can’t find “{q}”. Try adding the city.',
  'Ricerca: © OpenStreetMap contributors': 'Search: © OpenStreetMap contributors',
  'La ricerca non risponde. Controlla la connessione e riprova tra poco.': 'Search isn’t responding. Check your connection and try again shortly.',
  'Legenda': 'Legend', 'Pallini sulla mappa': 'Dots on the map',
  // Riassunto
  'Riassunto': 'Summary', 'Riassunto e tappe più visitate': 'Summary and most visited places',
  'Tappe più visitate': 'Most visited places', 'Come ti sei spostato': 'How you got around', 'Record': 'Records',
  'Giorni in giro': 'Days out', '1 giorno': '1 day', '{t} in tutto, ultima volta {d}': '{t} in total, last time {d}',
  'Come fare {n} volte il giro della Terra.': 'That’s {n} times around the Earth.',
  'Giorno con più strada': 'Day with the most distance', 'Spostamento più lungo': 'Longest trip', 'Più lontano da casa': 'Farthest from home',
  'In questo periodo non ci sono spostamenti.': 'There are no trips in this period.',
  // Video
  'Crea un video': 'Make a video', 'Formato': 'Format', 'Orizzontale 16:9': 'Landscape 16:9', 'Verticale 9:16, per Instagram': 'Portrait 9:16, for Instagram',
  'Durata del percorso': 'Route length', 'Mostra nomi e orari delle soste': 'Show stop names and times',
  'Il video si crea sul tuo computer e non viene caricato. Fa vedere dove sei stato, casa compresa: pensaci prima di condividerlo.': 'The video is made on your computer and isn’t uploaded. It shows where you’ve been, home included: think before you share it.',
  'Avanzamento': 'Progress', 'Salva il video': 'Save video', 'Chiudi': 'Close',
  '{n} secondi': '{n} seconds', '1 minuto': '1 minute', '1 minuto e mezzo': '1 and a half minutes', '{n} minuti': '{n} minutes',
  'Circa {n} secondi per ogni giorno con spostamenti.': 'About {n} seconds for each day with trips.',
  'Circa {n} giorni con spostamenti al secondo.': 'About {n} days with trips per second.',
  'Un video lungo richiede parecchi minuti per essere creato.': 'A long video takes several minutes to make.',
  'In questo periodo non ci sono spostamenti da mettere in un video.': 'There are no trips to put in a video for this period.',
  'Questo browser non sa creare video. Prova con Chrome o Edge aggiornati.': 'This browser can’t make videos. Try an up-to-date Chrome or Edge.',
  'Periodo scelto: {p}': 'Selected period: {p}', 'Preparo le immagini…': 'Preparing the images…',
  'meno di un minuto alla fine': 'less than a minute left', 'circa {n} min alla fine': 'about {n} min left',
  'Puoi guardare altre schede, basta non chiudere questa.': 'You can look at other tabs, just don’t close this one.',
  'spostamenti': 'timeline',
  'Il video non è riuscito. Prova con una durata più breve, o con Chrome o Edge aggiornati.': 'The video failed. Try a shorter length, or an up-to-date Chrome or Edge.',
};

function createLang() {
  const KEY = 'gt-tool-lingua', ATTRIBUTES = ['aria-label', 'placeholder', 'title', 'data-drop'];
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { }
  const texts = [], me = { code: saved === 'it' || saved === 'en' ? saved : /^it/i.test(navigator.language) ? 'it' : 'en', changed: null };
  const tr = (text, values = {}) => (me.code === 'en' && ENGLISH[text] || text).replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all);
  me.tr = tr;
  Object.defineProperty(me, 'locale', { get: () => (me.code === 'en' ? 'en-GB' : 'it-IT') });

  // Testi fissi di index.html
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode, whole = n.data, text = whole.trim();
    if (ENGLISH[text]) texts.push(() => { n.data = whole.replace(text, () => tr(text)); });
  }
  for (const e of document.querySelectorAll('body, body *')) for (const a of ATTRIBUTES) {
    const text = e.getAttribute(a);
    if (ENGLISH[text]) texts.push(() => e.setAttribute(a, tr(text)));
  }
  function apply() {
    document.documentElement.lang = me.code;
    for (const write of texts) write();
    for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === me.code);
  }
  for (const b of document.querySelectorAll('[data-lang]')) b.onclick = () => {
    if (b.dataset.lang === me.code) return;
    me.code = b.dataset.lang;
    try { localStorage.setItem(KEY, me.code); } catch { }
    apply();
    if (me.changed) me.changed();
  };
  apply();
  return me;
}
if (typeof module !== 'undefined') module.exports = ENGLISH;
