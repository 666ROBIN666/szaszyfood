# Szaszyfood HACCP – beállítás lépésről lépésre

Három rész: **(A)** Google Táblázat és szkript, **(B)** GitHub, hogy az app webcímen fusson, **(C)** készülékek párosítása.
Mindent a saját fiókjaidban csinálsz; jelszót, kódot senkinek nem kell megadnod.

---

## A) Google Táblázat és szinkron-szkript (kb. 10 perc)

Abba a Google-fiókba lépj be, amelyikhez a táblázatnak tartoznia kell.

1. Nyisd meg a [sheets.new](https://sheets.new) címet → új, üres táblázat. Nevezd el például: **Szaszyfood HACCP napló**.
2. Felül a menüben: **Bővítmények → Apps Script**. Új lapon megnyílik a szkriptszerkesztő.
3. Töröld ki a szerkesztőben lévő pár sort, és másold be a **`google/Code.gs`** fájl teljes tartalmát. Mentés (lemez ikon).
4. Felül a függvényválasztóban válaszd a **`beallitas`** függvényt, és nyomd meg a **Futtatás** gombot.
   - Engedélyt kér: **Engedélyek áttekintése** → válaszd a fiókodat.
   - Ha azt írja, hogy *„A Google nem ellenőrizte ezt az alkalmazást”*: **Speciális → Ugrás a(z) … projektre (nem biztonságos)**.
     Ez a saját szkripted, csak a te táblázatodhoz fér hozzá. → **Engedélyezés**.
5. Alul a **Végrehajtási naplóban** megjelenik: `KULCS (másold be az appba): …` → ezt a hosszú kulcsot jegyezd fel.
6. Jobb felül: **Telepítés → Új telepítés** → a fogaskerék mellett típus: **Webalkalmazás**.
   - Leírás: *HACCP szinkron*
   - Végrehajtás mint: **Én**
   - Hozzáférés: **Bárki** (az app csak a kulccsal tud írni, idegen nem)
   - **Telepítés** → kimásolod a **webalkalmazás URL-jét** (`https://script.google.com/macros/s/…/exec`).

Ha később módosítani kell a szkriptet: **Telepítés → Telepítések kezelése → ceruza → Verzió: Új verzió → Telepítés**
(így a webcím ugyanaz marad).

## B) GitHub: az app webcíme (kb. 5 perc)

1. A GitHubon: jobb felül **+ → New repository**.
   - Repository name: **szaszyfood**
   - **Public** (az ingyenes GitHub Pages ehhez kell; a kódban nincs titok, az adataid a Google Táblázatban vannak)
   - Semmit ne pipálj be (README, .gitignore nélkül) → **Create repository**.
2. Szólj Claude-nak, hogy kész: feltölti a fájlokat (közben a GitHub egyszer bejelentkezést kérhet egy felugró ablakban).
3. Feltöltés után a tárolóban: **Settings → Pages** → Source: **Deploy from a branch** → Branch: **main**, mappa: **/docs** → **Save**.
4. 1–2 perc múlva él: **`https://<githubneved>.github.io/szaszyfood/`**

## C) Készülékek párosítása

**Első készülék (pl. a táblagép, amin a mostani adatok vannak):**
1. A régi (fájlként megnyitott) appban: **Excel és mentés → Biztonsági mentés → Mentés letöltése** (üzemeltetőként).
2. Nyisd meg Chrome-ban az új webcímet → menü (⋮) → **Hozzáadás a kezdőképernyőhöz** / **Alkalmazás telepítése**.
3. **Üzemeltetői belépés** az admin kóddal → **Excel és mentés → Visszaállítás fájlból** → a letöltött mentés
   (a régi üzemeltetői kód, a dolgozók, termékek és beszállítók is visszajönnek).
4. **Beállítások → Szinkronizálás**: bemásolod a szkript webcímét és a kulcsot → **Párosítás**.
   Az összes eddigi adat feltöltődik a táblázatba.

**Telefon, további készülékek:**
1. Az első készüléken: **Beállítások → Szinkronizálás → Másik készülék párosítása** → QR-kód.
2. A telefon kamerájával beolvasod → megnyílik az app, és magától párosít, letölti az adatokat.
3. Chrome menü (⋮) → **Hozzáadás a kezdőképernyőhöz**.

A párosító link és a QR-kód a kulcsot is tartalmazza: csak a saját készülékeidre küldd.

---

### Jó tudni
- **Offline:** az app internet nélkül is működik; felül a jelző mutatja, hány változás vár feltöltésre. Ha van internet, magától feltölt (percenként, és minden mentés után).
- **Ütközés:** ha két készülék ugyanazt a bejegyzést módosítja, a később rögzített változat marad meg.
- **A táblázatban:** a rejtett `_adatok` lap a nyers tár, ne szerkeszd kézzel. A többi lap (M1, M2, …) minden feltöltéskor újraépül, ezek olvasásra, szűrésre valók.
- **Alaphelyzet** (Admin): csak az adott készüléket törli és leválasztja; a táblázat megmarad.
- **Kódok:** az admin és az üzemeltetői kód a készüléken véd (alkalmi belépés ellen). A kód nyilvános, ezért ezek nem valódi titkos jelszavak.
