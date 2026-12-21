import type { IsoDate } from "@donationwatch/core/types/brand";
import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { formatMediumDate } from "@donationwatch/core/utils/formatter";
import { LOCALES } from "@donationwatch/core/utils/locales";
import { isValidLocale } from "@donationwatch/core/utils/validate";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import type { StrictNamespacedTranslator } from "@/utils/translator";

import { ErrorAlert, InfoAlert, SuccessAlert } from "@/components/alert";
import {
  ArticleHeader,
  ArticleLead,
  ArticleSection,
  ArticleTitle,
  ArticleWithToc,
} from "@/components/layout/article";
import { SiteShell } from "@/components/layout/site-shell";
import { generateAlternates } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

export const dynamicParams = false;

export async function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(
  props: PageProps<"/[locale]/fun">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFoundMetadata;
  setRequestLocale(params.locale);

  const tFun = await getTranslations({
    locale: params.locale,
    namespace: "fun",
  });

  return {
    title: `${tFun("title")} | DonationWatch`,
    alternates: generateAlternates("fun"),
  };
}

const FunFact = ({
  id,
  locale,
  title,
  text,
  status,
  date,
  children,
  t,
}: {
  id: string;
  locale: ConstLocale;
  title: Record<ConstLocale, string>;
  text: Record<ConstLocale, string>;
  status?: { owner: string; type: "reported" | "fixed" | "wontfix" };
  date: IsoDate;
  children?: ReactNode;
  t: StrictNamespacedTranslator<"fun">;
}) => {
  return (
    <ArticleSection id={id} title={title[locale]}>
      <div className="space-y-4">
        <time dateTime={date} className="block text-sm">
          {formatMediumDate(locale, date)}
        </time>
        <p className="whitespace-pre-wrap">{text[locale]}</p>
        {children ? (
          <pre className="rounded-sm border border-zinc-300 p-4 font-mono text-sm whitespace-pre-wrap lg:p-6 dark:border-zinc-700">
            {children}
          </pre>
        ) : null}
      </div>
      {status ? (
        status.type === "reported" ? (
          <InfoAlert>{t("reported", { owner: status.owner })}</InfoAlert>
        ) : status.type === "wontfix" ? (
          <ErrorAlert>
            {t("reported_wontfix", {
              owner: status.owner,
            })}
          </ErrorAlert>
        ) : (
          <SuccessAlert>
            {t("reported_fixed", {
              owner: status.owner,
            })}
          </SuccessAlert>
        )
      ) : null}
    </ArticleSection>
  );
};

export default async function Page(props: PageProps<"/[locale]/fun">) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  setRequestLocale(params.locale);

  const { locale } = params;

  const tFun = await getTranslations({ locale, namespace: "fun" });

  return (
    <SiteShell locale={locale}>
      <ArticleWithToc tocTitle={tFun("title")}>
        <ArticleHeader>
          <ArticleTitle>{tFun("title")}</ArticleTitle>
          <ArticleLead>
            <p>{tFun("p0")}</p>
            <p>{tFun("p1")}</p>
          </ArticleLead>
        </ArticleHeader>
        <FunFact
          id="sec-germany-lobbycontrol-transcription"
          locale={locale}
          t={tFun}
          date={"2026-12-20"}
          status={{
            owner: "LobbyControl",
            type: "reported",
          }}
          title={{
            en: "Germany: 21,000 Donor Rows Typed by Hand",
            de: "Deutschland: 21.000 Spenderzeilen von Hand abgetippt",
            et: "Saksamaa: 21 000 annetaja rida käsitsi ümber trükitud",
            nl: "Duitsland: 21.000 donateursregels met de hand overgetypt",
            cs: "Německo: 21 000 řádků dárců přepsaných ručně",
            lv: "Vācija: 21 000 ziedotāju rindu pārrakstītas ar roku",
            hr: "Njemačka: 21.000 redaka donatora prepisanih ručno",
            no: "Tyskland: 21 000 giverrader skrevet av for hånd",
            uk: "Німеччина: 21 000 рядків донорів, передруковані вручну",
            fr: "Allemagne : 21 000 lignes de donateurs saisies à la main",
            pt: "Alemanha: 21.000 linhas de doadores digitadas à mão",
            it: "Germania: 21.000 righe di donatori trascritte a mano",
          }}
          text={{
            en: "The annual reports of German parties list every donor who gave more than €10,000 in a year. The Bundestag publishes them only as scanned PDFs. For years, LobbyControl has typed these lists by hand into Lobbypedia, the only searchable source so far. We extracted the reports for 2010–2024 with PaddleOCR and compared both datasets as a sanity check: the vast majority of the roughly 21,000 rows matched. Checking the remaining differences against the page images turned up a few hundred discrepancies: mostly missing entries alongside a smaller number of typical transcription errors such as digit typos, amounts shifted from a neighboring row, swapped names, merged rows, or outdated figures from a replaced report. To be fair: our OCR also makes mistakes, and the comparison caught those too.",
            de: "Die Rechenschaftsberichte der deutschen Parteien nennen alle Spender, die in einem Jahr mehr als 10.000 € gegeben haben. Der Bundestag veröffentlicht sie nur als gescannte PDFs. LobbyControl tippt diese Listen seit Jahren von Hand in Lobbypedia ab – bisher die einzige durchsuchbare Quelle. Wir haben die Berichte von 2010 bis 2024 mit PaddleOCR ausgelesen und beide Datensätze zur Kontrolle verglichen: Der allergrößte Teil der rund 21.000 Zeilen stimmte überein. Beim Abgleich der übrigen Abweichungen mit den Seitenbildern fanden sich ein paar Hundert Unterschiede – überwiegend fehlende Einträge sowie eine kleinere Zahl typischer Übertragungsfehler wie Zahlendreher, Beträge aus der Nachbarzeile, vertauschte Namen, zusammengelegte Zeilen oder veraltete Werte aus einem ersetzten Bericht. Fairerweise: Auch unsere OCR macht Fehler, und der Vergleich hat auch diese gefunden.",
            et: "Saksa erakondade aastaaruanded loetlevad kõik annetajad, kes andsid aastas üle 10 000 €. Bundestag avaldab need ainult skannitud PDF-idena. LobbyControl on neid nimekirju aastaid käsitsi Lobbypediasse trükkinud – see on seni ainus otsitav allikas. Lugesime 2010–2024 aruanded PaddleOCR-iga välja ja võrdlesime kontrolliks mõlemat andmestikku: valdav enamik umbes 21 000 reast kattus. Ülejäänud erinevusi lehekülgede piltidega võrreldes leidsime mõnisada lahknevust – peamiselt puuduvaid kirjeid ning väiksema hulga tüüpilisi ümbertrükkimise vigu, nagu numbrivead, naaberrealt kandunud summad, vahetusse läinud nimed, kokku liidetud read või aegunud arvud asendatud aruandest. Ausalt öeldes: ka meie OCR teeb vigu ja võrdlus leidis needki.",
            nl: "De jaarverslagen van Duitse partijen noemen elke donateur die in een jaar meer dan € 10.000 gaf. De Bundestag publiceert ze alleen als gescande pdf's. LobbyControl typt deze lijsten al jaren met de hand over in Lobbypedia, tot nu toe de enige doorzoekbare bron. Wij hebben de verslagen van 2010–2024 met PaddleOCR uitgelezen en beide datasets ter controle vergeleken: het overgrote deel van de circa 21.000 regels kwam overeen. Bij het controleren van de overige verschillen met de paginabeelden vonden we enkele honderden afwijkingen – vooral ontbrekende vermeldingen naast een kleiner aantal typische overtypefouten zoals cijferfouten, bedragen van een naastgelegen regel, verwisselde namen, samengevoegde regels of verouderde cijfers uit een vervangen verslag. Eerlijk is eerlijk: ook onze OCR maakt fouten, en de vergelijking vond die ook.",
            cs: "Výroční zprávy německých stran uvádějí každého dárce, který za rok daroval více než 10 000 €. Bundestag je zveřejňuje jen jako naskenované PDF. LobbyControl tyto seznamy léta ručně přepisuje do Lobbypedie – dosud jediného prohledávatelného zdroje. Zprávy za roky 2010–2024 jsme vytěžili pomocí PaddleOCR a pro kontrolu oba datové soubory porovnali: naprostá většina z přibližně 21 000 řádků se shodovala. Ověření zbývajících rozdílů podle obrázků stránek odhalilo několik set nesrovnalostí – převážně chybějící záznamy a menší počet typických chyb při přepisu, jako jsou překlepy v číslicích, částky převzaté ze sousedního řádku, zaměněná jména, sloučené řádky nebo starší údaje z nahrazené zprávy. Abychom byli féroví: i naše OCR dělá chyby a srovnání odhalilo i ty.",
            lv: "Vācijas partiju gada pārskatos ir minēts katrs ziedotājs, kurš gadā ziedojis vairāk nekā 10 000 €. Bundestāgs tos publicē tikai kā skenētus PDF. LobbyControl šos sarakstus gadiem ar roku pārraksta Lobbypedia – līdz šim vienīgajā meklējamajā avotā. Mēs nolasījām 2010.–2024. gada pārskatus ar PaddleOCR un pārbaudei salīdzinājām abas datu kopas: lielākā daļa no aptuveni 21 000 rindām sakrita. Pārbaudot atlikušās atšķirības pēc lapu attēliem, atklājās daži simti neatbilstību – galvenokārt trūkstoši ieraksti, kā arī neliels skaits tipisku pārrakstīšanas kļūdu, piemēram, ciparu kļūdas, summas no blakus rindas, sajaukti vārdi, apvienotas rindas vai novecojuši dati no aizstāta pārskata. Godīgi sakot: arī mūsu OCR kļūdās, un salīdzinājums atrada arī tās.",
            hr: "Godišnja izvješća njemačkih stranaka navode svakog donatora koji je u godini dao više od 10.000 €. Bundestag ih objavljuje samo kao skenirane PDF-ove. LobbyControl godinama ručno prepisuje te popise u Lobbypediju – dosad jedini pretraživi izvor. Izvješća za 2010.–2024. izvukli smo pomoću PaddleOCR-a i radi provjere usporedili oba skupa podataka: velika većina od oko 21.000 redaka bila je identična. Provjerom preostalih razlika prema slikama stranica pronađeno je nekoliko stotina odstupanja – uglavnom nedostajući unosi uz manji broj tipičnih pogrešaka pri prijepisu, poput pogrešnih znamenki, iznosa preuzetih iz susjednog retka, zamijenjenih imena, spojenih redaka ili zastarjelih podataka iz zamijenjenog izvješća. Pošteno rečeno: i naš OCR griješi, a usporedba je pronašla i te pogreške.",
            no: "Årsrapportene til tyske partier lister opp hver giver som ga mer enn 10 000 € i løpet av et år. Forbundsdagen publiserer dem bare som skannede PDF-er. LobbyControl har i årevis skrevet av disse listene for hånd i Lobbypedia, den eneste søkbare kilden så langt. Vi hentet ut rapportene for 2010–2024 med PaddleOCR og sammenlignet begge datasettene som kontroll: det store flertallet av de rundt 21 000 radene stemte overens. Da vi sjekket de øvrige avvikene mot sidebildene, fant vi noen hundre forskjeller – for det meste manglende oppføringer samt et mindre antall typiske avskrivingsfeil som sifferfeil, beløp hentet fra en naborad, forvekslede navn, sammenslåtte rader eller utdaterte tall fra en erstattet rapport. For å være rettferdig: Også vår OCR gjør feil, og sammenligningen fant dem også.",
            uk: "Щорічні звіти німецьких партій містять кожного донора, який за рік пожертвував понад 10 000 €. Бундестаг публікує їх лише як скановані PDF. LobbyControl роками вручну передруковує ці списки в Lobbypedia – досі єдине джерело з пошуком. Ми зчитали звіти за 2010–2024 роки за допомогою PaddleOCR і для перевірки порівняли обидва набори даних: переважна більшість із приблизно 21 000 рядків збіглася. Перевірка решти відмінностей за зображеннями сторінок виявила кілька сотень розбіжностей – переважно пропущені записи та меншу кількість типових помилок під час набору: одруківки в цифрах, суми із сусіднього рядка, переплутані імена, об'єднані рядки або застарілі значення із заміненого звіту. Чесно кажучи: наш OCR теж помиляється, і порівняння виявило й ці помилки.",
            fr: "Les rapports annuels des partis allemands citent chaque donateur ayant donné plus de 10 000 € dans l'année. Le Bundestag ne les publie que sous forme de PDF scannés. Depuis des années, LobbyControl recopie ces listes à la main dans Lobbypedia, seule source consultable jusqu'ici. Nous avons extrait les rapports de 2010 à 2024 avec PaddleOCR et comparé les deux jeux de données par précaution : la grande majorité des quelque 21 000 lignes concordait. La vérification des écarts restants sur les images des pages a révélé quelques centaines de divergences – surtout des entrées manquantes, ainsi qu'un plus petit nombre d'erreurs de saisie classiques comme des fautes de chiffres, des montants repris d'une ligne voisine, des noms inversés, des lignes fusionnées ou d'anciennes valeurs issues d'un rapport remplacé. Soyons justes : notre OCR fait aussi des erreurs, et la comparaison les a révélées aussi.",
            pt: "Os relatórios anuais dos partidos alemães listam todos os doadores que deram mais de 10.000 € num ano. O Bundestag publica-os apenas como PDFs digitalizados. Há anos que a LobbyControl transcreve estas listas à mão para a Lobbypedia, até agora a única fonte pesquisável. Extraímos os relatórios de 2010 a 2024 com o PaddleOCR e comparámos os dois conjuntos de dados como verificação: a grande maioria das cerca de 21.000 linhas coincidia. Ao verificar as diferenças restantes com as imagens das páginas, encontrámos algumas centenas de divergências – na maioria registos em falta, além de um número menor de erros típicos de transcrição, como dígitos trocados, valores copiados da linha vizinha, nomes incorretos, linhas fundidas ou valores desatualizados de um relatório substituído. Para ser justo: o nosso OCR também erra, e a comparação encontrou esses erros também.",
            it: "I rendiconti annuali dei partiti tedeschi elencano ogni donatore che in un anno ha dato più di 10.000 €. Il Bundestag li pubblica solo come PDF scansionati. Da anni LobbyControl trascrive a mano queste liste in Lobbypedia, finora l'unica fonte consultabile. Abbiamo estratto i rendiconti dal 2010 al 2024 con PaddleOCR e confrontato i due dataset come verifica: la stragrande maggioranza delle circa 21.000 righe coincideva. Controllando le differenze restanti sulle immagini delle pagine sono emerse alcune centinaia di discrepanze – per lo più voci mancanti, insieme a un numero minore di tipici errori di trascrizione come cifre sbagliate, importi copiati dalla riga vicina, nomi scambiati, righe unite o dati superati da un rendiconto sostituito. Per correttezza: anche il nostro OCR sbaglia, e il confronto ha trovato anche quegli errori.",
          }}
        >
          {`# Drucksache 18/4300, page 170 (DIE LINKE 2013)
Report:        Gohlke, Nicole       15.500,00 €
Lobbypedia:    Gohlke, Nicole       15.550,00 €

# Drucksache 18/7910, page 100 (SPD 2014)
Report:        Früh, Miki           10.201,19 €
Lobbypedia:    Früh, Miki           12.201,00 €

# Drucksache 17/8550, page 151 (GRÜNE 2010)
Report:        Schmidt, Frithjof    18.784,00 €
Lobbypedia:    Schmalhorst, Angela  18.784,00 €`}
        </FunFact>
        <FunFact
          id="sec-italy-stacked-headers"
          locale={locale}
          t={tFun}
          date={"2026-10-26"}
          status={{
            owner: "Camera dei deputati",
            type: "reported",
          }}
          title={{
            en: "Italy: 286 Stacked Party Headers per PDF Page",
            de: "Italien: 286 übereinanderliegende Parteikopfzeilen pro PDF-Seite",
            et: "Itaalia: 286 üksteise peale laotud erakonna päist PDF-lehekülje kohta",
            nl: "Italië: 286 op elkaar gestapelde partijkopteksten per pdf-pagina",
            cs: "Itálie: 286 překrývajících se záhlaví stran na jedné stránce PDF",
            lv: "Itālija: 286 viens virs otra salikti partiju virsraksti katrā PDF lapā",
            hr: "Italija: 286 preklopljenih zaglavlja stranaka po stranici PDF-a",
            no: "Italia: 286 stablede partioverskrifter per PDF-side",
            uk: "Італія: 286 накладених заголовків партій на одній сторінці PDF",
            fr: "Italie : 286 en-têtes de partis superposés par page PDF",
            pt: "Itália: 286 cabeçalhos de partidos empilhados por página PDF",
            it: "Italia: 286 intestazioni di partito sovrapposte per pagina PDF",
          }}
          text={{
            en: "The Italian Chamber of Deputies publishes donation reports as PDFs generated with iText 5.5.9. Whenever a new party section starts, a new page-header listener is registered without removing the previous ones. On every subsequent page, all prior party headers and page numbers are drawn at the exact same coordinates, covered with a white rectangle, and painted over with the next one. By the end of the 674-page 2026 report, 286 party headers are stacked on top of each other on a single page, making up ~86% of the 1,029,524 text elements in the file.",
            de: "Die italienische Abgeordnetenkammer veröffentlicht Spendenberichte als PDFs, die mit iText 5.5.9 erzeugt werden. Jedes Mal, wenn ein neuer Parteiabschnitt beginnt, wird ein neuer Kopfzeilen-Listener registriert, ohne die vorherigen zu entfernen. Auf jeder folgenden Seite werden alle bisherigen Parteikopfzeilen und Seitenzahlen an denselben Koordinaten gezeichnet, mit einem weißen Rechteck überdeckt und vom nächsten überschrieben. Am Ende des 674-seitigen Berichts für 2026 liegen 286 Parteikopfzeilen auf einer einzigen Seite übereinander und machen rund 86 % der 1.029.524 Textelemente in der Datei aus.",
            et: "Itaalia Saadikutekoda avaldab annetuste aruanded iText 5.5.9 abil genereeritud PDF-idena. Iga uue erakonna jaotise alguses registreeritakse uus leheküljepäise kuulaja ilma eelmisi eemaldamata. Igal järgneval leheküljel joonistatakse kõik varasemad erakondade päised ja leheküljenumbrid täpselt samadele koordinaatidele, kaetakse valge ristkülikuga ja kirjutatakse järgmisega üle. 674-leheküljelise 2026. aasta aruande lõpuks on ühel leheküljel üksteise peale laotud 286 erakonna päist, mis moodustab ligikaudu 86% faili 1 029 524 tekstielemendist.",
            nl: "De Italiaanse Kamer van Afgevaardigden publiceert donatierapporten als pdf's die zijn gegenereerd met iText 5.5.9. Telkens wanneer een nieuwe partijsectie begint, wordt een nieuwe koptekst-listener geregistreerd zonder de vorige te verwijderen. Op elke volgende pagina worden alle eerdere partijkopteksten en paginanummers op dezelfde coördinaten getekend, afgedekt met een witte rechthoek en overschreven door de volgende. Aan het einde van het 674 pagina's tellende rapport van 2026 liggen er 286 partijkopteksten boven op elkaar op één pagina, goed voor ~86% van de 1.029.524 tekstelementen in het bestand.",
            cs: "Italská Poslanecká sněmovna zveřejňuje přehledy darů jako soubory PDF generované knihovnou iText 5.5.9. Pokaždé, když začíná oddíl nové politické strany, zaregistruje se nový listener záhlaví stránky bez odstranění těch předchozích. Na každé další stránce se všechna předchozí záhlaví stran i čísla stránek vykreslí na stejných souřadnicích, překryjí bílým obdélníkem a přepíší dalším. Na konci 674stránkového přehledu za rok 2026 je na jediné stránce navrstveno 286 záhlaví stran, což tvoří přibližně 86 % z 1 029 524 textových prvků v souboru.",
            lv: "Itālijas Deputātu palāta publicē ziedojumu pārskatus kā ar iText 5.5.9 ģenerētus PDF failus. Katras jaunas partijas sadaļas sākumā tiek reģistrēts jauns lapas galvenes klausītājs, nenoņemot iepriekšējos. Katrā nākamajā lapā visas iepriekšējās partiju galvenes un lapu numuri tiek uzzīmēti tajās pašās koordinātās, aizklāti ar baltu taisnstūri un pārrakstīti ar nākamo. 2026. gada 674 lapaspuses garā pārskata beigās vienā lapā viens virs otra ir salikti 286 partiju virsraksti, kas veido ~86% no faila 1 029 524 teksta elementiem.",
            hr: "Talijanski Zastupnički dom objavljuje izvješća o donacijama kao PDF-ove generirane pomoću biblioteke iText 5.5.9. Svaki put kada započne odjeljak nove stranke, registrira se novi osluškivač zaglavlja stranice bez uklanjanja prethodnih. Na svakoj sljedećoj stranici sva prethodna zaglavlja stranaka i brojevi stranica iscrtavaju se na istim koordinatama, prekrivaju bijelim pravokutnikom i ispisuju jedni preko drugih. Do kraja izvješća za 2026. od 674 stranice, na jednoj stranici naslagano je 286 zaglavlja stranaka, što čini oko 86 % od 1.029.524 tekstualnih elemenata u datoteci.",
            no: "Det italienske deputertkammeret publiserer donasjonsrapporter som PDF-er generert med iText 5.5.9. Hver gang en ny partiseksjon starter, registreres en ny topptekst-lytter uten at de forrige fjernes. På hver påfølgende side tegnes alle tidligere partioverskrifter og sidetall på samme koordinater, dekkes med et hvitt rektangel og males over med den neste. Innen slutten av den 674 sider lange 2026-rapporten er 286 partioverskrifter stablet oppå hverandre på én side, noe som utgjør ~86 % av de 1 029 524 tekstelementene i filen.",
            uk: "Палата депутатів Італії публікує звіти про пожертви у вигляді PDF-файлів, згенерованих за допомогою iText 5.5.9. Щоразу, коли починається розділ нової партії, реєструється новий слухач заголовка сторінки без видалення попередніх. На кожній наступній сторінці всі попередні заголовки партій і номери сторінок малюються за тими самими координатами, перекриваються білим прямокутником і замальовуються наступним. До кінця 674-сторінкового звіту за 2026 рік на одній сторінці накладається 286 заголовків партій, що становить ~86% з 1 029 524 текстових елементів у файлі.",
            fr: "La Chambre des députés italienne publie les rapports de dons sous forme de fichiers PDF générés avec iText 5.5.9. Chaque fois qu'une nouvelle section de parti commence, un nouvel écouteur d'en-tête de page est enregistré sans supprimer les précédents. Sur chaque page suivante, tous les en-têtes de partis et numéros de page précédents sont dessinés aux mêmes coordonnées, recouverts d'un rectangle blanc et remplacés par le suivant. À la fin du rapport 2026 de 674 pages, 286 en-têtes de partis sont empilés les uns sur les autres sur une seule page, soit ~86 % des 1 029 524 éléments de texte du fichier.",
            pt: "A Câmara dos Deputados da Itália publica relatórios de doações em PDFs gerados com iText 5.5.9. Sempre que uma nova seção de partido começa, um novo listener de cabeçalho de página é registrado sem remover os anteriores. Em cada página seguinte, todos os cabeçalhos de partidos e números de página anteriores são desenhados exatamente nas mesmas coordenadas, cobertos por um retângulo branco e sobrescritos pelo próximo. Ao final do relatório de 2026 com 674 páginas, 286 cabeçalhos de partidos ficam empilhados uns sobre os outros em uma única página, representando cerca de 86% dos 1.029.524 elementos de texto do arquivo.",
            it: "La Camera dei deputati italiana pubblica i rapporti sulle donazioni come PDF generati con iText 5.5.9. Ogni volta che inizia una nuova sezione di partito, viene registrato un nuovo listener di intestazione di pagina senza rimuovere i precedenti. In ogni pagina successiva, tutte le intestazioni di partito e i numeri di pagina precedenti vengono disegnati esattamente alle stesse coordinate, coperti da un rettangolo bianco e sovrascritti dal successivo. Alla fine del rapporto 2026 di 674 pagine, 286 intestazioni di partito sono impilate una sull'altra in una singola pagina, rappresentando circa l'86% dei 1.029.524 elementi di testo del file.",
          }}
        >
          {`# pdftohtml -xml (page 20 of 2026 report, 7 headers stacked at top="51" left="41"):
<text top="51" left="41" width="131" height="10">+EUROPA DUEMILAVENTIDUE</text>
<text top="51" left="41" width="38" height="10">AZIONE</text>
<text top="51" left="41" width="117" height="10">ASSOCIAZIONE "CONTRO"</text>
<text top="51" left="41" width="108" height="10">BASILICATA CASA COMUNE</text>
<text top="51" left="41" width="363" height="10">CIRCOLO PARTITO DEMOCRATICO DI RIGNANO FLAMINIO "DAVID SASSOLI"</text>
<text top="51" left="41" width="153" height="10">COMITATO "ENERGIA POPOLARE"</text>
<text top="51" left="41" width="234" height="10">COMITATO "SOSTENIAMO GIANNI CUPERLO" ETS</text>
...
- 20 - - 20 - - 20 - - 20 - - 20 - - 20 - - 20 -

# pdftotext -layout (interleaves all stacked headers horizontally):
+AAESU  BCZCSAIRIOSOCALNIECIAO  ADTZUIIOEONME  "I CELS  AOOVNCETNRT  IROTDO"`}
        </FunFact>
        <FunFact
          id="sec-czech-ico-typos"
          locale={locale}
          t={tFun}
          date={"2026-09-23"}
          status={{
            owner: "ÚDHPSH",
            type: "reported",
          }}
          title={{
            en: "Czech Republic: Company ID (IČO) Typos",
            de: "Tschechien: Tippfehler bei Firmen-Identifikationsnummern (IČO)",
            et: "Tšehhi: Ettevõtete registrikoodide (IČO) näpuvead",
            nl: "Tsjechië: Typefouten in bedrijfsnummers (IČO)",
            cs: "Česká republika: Překlepy v IČO firemních dárců",
            lv: "Čehija: Uzņēmumu reģistrācijas numuru (IČO) kļūdas",
            hr: "Češka: Tipfeleri u matičnim brojevima tvrtki (IČO)",
            no: "Tsjekkia: Tastefeil i organisasjonsnumre (IČO)",
            uk: "Чехія: Помилки в ідентифікаційних кодах компаній (IČO)",
            fr: "République tchèque : Fautes de frappe dans les numéros d'entreprise (IČO)",
            pt: "República Tcheca: erros de digitação nos números de registro de empresas (IČO)",
            it: "Repubblica Ceca: errori di battitura nei numeri di registrazione aziendale (IČO)",
          }}
          text={{
            en: "While integrating links to the Czech company register (ARES) for corporate donors in the ÚDHPSH dataset, several company IDs failed the official modulo-11 checksum. Comparing company names against ARES revealed typical typos like mistyped digits, missing digits, or transposed characters.",
            de: "Bei der Verknüpfung von Unternehmensspenden aus dem ÚDHPSH-Datensatz mit dem tschechischen Firmenregister (ARES) bestanden mehrere Firmennummern (IČO) die offizielle Modulo-11-Prüfsumme nicht. Ein Abgleich der Firmennamen mit ARES zeigte typische Tippfehler wie Zahlendreher, vertauschte oder fehlende Ziffern.",
            et: "ÚDHPSH andmestiku ettevõtete annetuste sidumisel Tšehhi äriregistriga (ARES) ei läbinud mitmed ettevõtete registrikoodid (IČO) ametlikku modulo-11 kontrollsummat. Nimede võrdlemisel ARES-iga tulid ilmsiks tüüpilised näpuvead nagu valed või puuduvad numbrid ja numbrite vahetusse minek.",
            nl: "Bij het koppelen van bedrijfsdonaties uit de ÚDHPSH-dataset aan het Tsjechische handelsregister (ARES) voldeden verschillende bedrijfsnummers (IČO) niet aan de officiële modulo-11-controlesom. Een vergelijking met ARES bracht typische typefouten aan het licht, zoals verwisselde of ontbrekende cijfers.",
            cs: "Při propojování firemních dárců z dat ÚDHPSH s registrem ARES neprošlo několik identifikačních čísel (IČO) oficiálním kontrolním součtem modulo 11. Porovnání názvů společností v ARES odhalilo klasické překlepy jako prohozené číslice, chybějící číslice nebo překlepy v jednotlivých číslicích.",
            lv: "Savienojot uzņēmumu ziedojumus no ÚDHPSH datu kopas ar Čehijas uzņēmumu reģistru (ARES), vairāki uzņēmumu reģistrācijas numuri (IČO) neizturēja oficiālo 11. moduļa kontrolsummas pārbaudi. Salīdzinot uzņēmumu nosaukumus ar ARES, atklājās tipiskas pārrakstīšanās kļūdas, piemēram, nepareizi, trūkstoši vai samainīti cipari.",
            hr: "Prilikom povezivanja donacija tvrtki iz skupa podataka ÚDHPSH-a s češkim registrom tvrtki (ARES), nekoliko identifikacijskih brojeva (IČO) nije prošlo službenu provjeru kontrolnog zbroja modulo-11. Usporedba naziva tvrtki u ARES-u otkrila je tipične tipfelere poput zamijenjenih, pogrešnih ili nedostajućih znamenki.",
            no: "Ved kobling av selskapsdonasjoner fra ÚDHPSH-datasettet til det tsjekkiske foretaksregisteret (ARES) besto flere organisasjonsnumre (IČO) ikke den offisielle modulo-11-kontrollsummen. En sammenligning av selskapsnavn mot ARES avdekket klassiske tastefeil som ombyttede, gale eller manglende sifre.",
            uk: "Під час зіставлення корпоративних пожертв із набору даних ÚDHPSH із чеським реєстром компаній (ARES) кілька кодів компаній (IČO) не пройшли офіційну перевірку контрольної суми за модулем 11. Зіставлення назв компаній з ARES виявило типові одруківки: переставлені, пропущені або помилково введені цифри.",
            fr: "Lors de l'intégration des liens vers le registre tchèque des entreprises (ARES) pour les dons de sociétés dans le jeu de données de l'ÚDHPSH, plusieurs numéros d'immatriculation (IČO) ont échoué à la somme de contrôle modulo-11. La comparaison des noms avec ARES a révélé des fautes de frappe classiques comme des chiffres inversés, manquants ou erronés.",
            pt: "Ao integrar links para o registro comercial tcheco (ARES) para doadores corporativos no conjunto de dados da ÚDHPSH, vários números de registro (IČO) falharam na verificação oficial de dígito módulo 11. A comparação dos nomes das empresas com o ARES revelou erros típicos de digitação, como dígitos trocados, ausentes ou invertidos.",
            it: "Durante l'integrazione dei collegamenti al registro delle imprese ceco (ARES) per i donatori aziendali nel dataset dell'ÚDHPSH, diversi numeri identificativi (IČO) non hanno superato la verifica ufficiale modulo 11. Il confronto dei nomi delle aziende con ARES ha rivelato tipici errori di battitura come cifre errate, mancanti o invertite.",
          }}
        >
          {`Reported:  26009228  ->  Cravt koupelny s.r.o.
Actual:    26090228  ->  CRAVT Koupelny spol. s r.o.

Reported:  66473383  ->  Jan Kulhánek s.r.o.
Actual:    06647383  ->  Jan Kulhánek s.r.o.

Reported:  07586074  ->  START INSURANCE GROUP s.r.o.
Actual:    07286074  ->  START INSURANCE GROUP s.r.o.

Reported:  14614355  ->  ELPOS, s.r.o.
Actual:    14614855  ->  ELPOS, s.r.o.

Reported:  25427959  ->  Alox spo.s r.o.
Actual:    25427989  ->  ALOX spol. s r.o.`}
        </FunFact>

        <FunFact
          id="sec-uk-registration-number-typos"
          locale={locale}
          t={tFun}
          date={"2026-09-21"}
          status={{
            owner: "The Electoral Commission",
            type: "reported",
          }}
          title={{
            en: "UK Donations: Registration Number Typos",
            de: "UK-Spenden: Tippfehler bei Firmennummern",
            et: "Ühendkuningriigi annetused: Registrinumbrite näpuvead",
            nl: "VK-donaties: Typefouten in registratienummers",
            cs: "Dary ve Velké Británii: Překlepy v registračních číslech",
            lv: "Apvienotās Karalistes ziedojumi: Reģistrācijas numuru kļūdas",
            hr: "Donacije u UK-u: Tipfeleri u registracijskim brojevima",
            no: "Storbritannia-donasjoner: Tastefeil i registreringsnumre",
            uk: "Пожертви у Великій Британії: Помилки в реєстраційних номерах",
            fr: "Dons au Royaume-Uni : Fautes de frappe dans les numéros d'enregistrement",
            pt: "Doações no Reino Unido: erros de digitação em números de registro",
            it: "Donazioni nel Regno Unito: errori di battitura nei numeri di registrazione",
          }}
          text={{
            en: "While linking corporate donations in the UK Electoral Commission data to Companies House, a few company registration numbers returned a 404. Looking closer, most of these were simple typos like transposed digits or incorrect leading zeros.",
            de: "Beim Verknüpfen von Unternehmensspenden aus den Daten der britischen Wahlkommission mit dem Companies House führten einige Firmennummern ins Leere. Bei genauerem Hinsehen handelte es sich meist um einfache Tippfehler wie Zahlendreher oder falsche Nullen.",
            et: "Ühendkuningriigi valimiskomisjoni ettevõtete annetuste sidumisel Companies House'i registriga viisid mõned registrinumbrid 404 veani. Lähemal vaatlusel olid põhjuseks lihtsad näpuvead, nagu vahetusse läinud numbrid või valed nullid.",
            nl: "Bij het koppelen van bedrijfsdonaties uit de Britse verkiezingsdata aan Companies House leverden enkele registratienummers een 404 op. Bij nadere inspectie bleken dit meestal simpele typefoutjes te zijn, zoals verwisselde cijfers of verkeerde voorloopnullen.",
            cs: "Při propojování firemních darů z dat britské volební komise s Companies House skončilo několik registračních čísel chybou 404. Při bližším pohledu šlo většinou o prosté překlepy jako prohozené číslice nebo nesprávné počáteční nuly.",
            lv: "Savienojot uzņēmumu ziedojumus no Apvienotās Karalistes datiem ar Companies House, daži reģistrācijas numuri atgrieza 404 kļūdu. Pārbaudot tuvāk, lielākoties tās bija vienkāršas pārrakstīšanās kļūdas, piemēram, samainīti cipari vai nepareizas sākuma nulles.",
            hr: "Prilikom povezivanja donacija tvrtki iz britanskih podataka s Companies Houseom, nekoliko registracijskih brojeva vraćalo je grešku 404. Detaljnijim pregledom pokazalo se da je uglavnom riječ o jednostavnim tipfelerima poput zamijenjenih znamenki ili pogrešnih početnih nula.",
            no: "Ved kobling av selskapsdonasjoner fra britiske valgdata til Companies House ga enkelte registreringsnumre en 404-feil. Ved nærmere undersøkelse viste det seg å være enkle tastefeil som ombyttede sifre eller feil antall innledende nuller.",
            uk: "Під час зіставлення корпоративних пожертв із даних британської виборчої комісії з Companies House кілька реєстраційних номерів видавали помилку 404. Як з'ясувалося, здебільшого це були прості одруківки: переставлені місцями цифри або неправильні початкові нулі.",
            fr: "En reliant les dons d'entreprises des données électorales britanniques à Companies House, quelques numéros d'immatriculation renvoyaient une erreur 404. En y regardant de plus près, il s'agissait surtout de simples fautes de frappe comme des chiffres inversés ou de mauvais zéros au début.",
            pt: "Ao vincular doações corporativas dos dados da Comissão Eleitoral do Reino Unido à Companies House, alguns números de registro retornaram erro 404. Olhando mais de perto, a maioria era simples erro de digitação, como dígitos invertidos ou zeros à esquerda incorretos.",
            it: "Collegando le donazioni aziendali dei dati della Commissione elettorale britannica a Companies House, alcuni numeri di registrazione restituivano un errore 404. A un esame più attento, si trattava per lo più di semplici errori di battitura, come cifre invertite o zeri iniziali errati.",
          }}
        >
          {`Reported:  00129450  ->  Liskeard Liberal Club Company Ltd
Actual:    00129430  ->  LISKEARD LIBERAL CLUB COMPANY LIMITED

Reported:  00012011  ->  Romiley Liberal Club & Hall Co Ltd
Actual:    00120011  ->  ROMILEY LIBERAL CLUB AND HALL COMPANY LIMITED

Reported:  03299742  ->  Midland Computer Services
Actual:    03277942  ->  MIDLAND COMPUTER SERVICES LIMITED`}
        </FunFact>

        <FunFact
          id="sec-western-britain"
          locale={locale}
          t={tFun}
          date={"2026-04-21"}
          status={{
            owner: "The National Cyber Security Centre (NCSC)",
            type: "fixed",
          }}
          title={{
            en: "Election Security: The 'Western Britain' Anomaly",
            de: "Wahlsicherheit: Die 'West-Britannien' Anomalie",
            et: "Valimiste turvalisus: 'Lääne-Britannia' anomaalia",
            nl: "Verkiezingsbeveiliging: De 'West-Brittannië' anomalie",
            cs: "Volební bezpečnost: Anomálie 'Západní Británie'",
            lv: "Vēlēšanu drošība: 'Rietumbritānijas' anomālija",
            hr: "Sigurnost izbora: Anomalija 'Zapadne Britanije'",
            no: "Valgsikkerhet: 'Vest-Storbritannia'-anomalien",
            uk: "Безпека виборів: Аномалія 'Західної Британії'",
            fr: "Sécurité électorale : L'anomalie de la 'Bretagne occidentale'",
            pt: "Segurança eleitoral: a anomalia da 'Grã-Bretanha Ocidental'",
            it: "Sicurezza elettorale: l'anomalia della 'Gran Bretagna occidentale'",
          }}
          text={{
            en: 'With the 2026 Senedd elections just days away, we detected a suspicious domain (reform-uk-wales[.]com) presenting itself as a regional branch of Reform UK. The site contained Russian metadata describing Wales as "Western Britain." In a display of active evasion, the operators scrubbed the code live while we were investigating. Following our reports, major browsers blacklisted the site as a dangerous phishing threat.\n\nShortly after being flagged, the site operators pivoted, replacing deceptive newsletter forms with a bare CMS login portal—a tactic often used to bypass automated security scanners once a domain is "burned" by public exposure.\n\nAs of April 23, the domain is completely offline. Technical audits confirm that the hosting provider has issued a global REFUSED status for all DNS queries, indicating that the provider administratively terminated the zone, rendering the site unreachable worldwide.',
            de: "Wenige Tage vor den Senedd-Wahlen 2026 entdeckten wir eine verdächtige Domain (reform-uk-wales[.]com), die sich als regionaler Ableger von Reform UK ausgab. Die Website enthielt russische Metadaten, die Wales als „Westbritannien“ beschrieben. In einem Akt aktiver Verschleierung löschten die Betreiber den Code live während unserer Untersuchung. Nach unseren Berichten setzten die gängigen Browser die Website als gefährliche Phishing-Drohung auf die Sperrliste.\n\nKurz nach der Kennzeichnung änderten die Betreiber ihre Taktik und ersetzten täuschende Newsletter-Formulare durch ein einfaches CMS-Anmeldeportal – eine Taktik, die häufig angewendet wird, um automatisierte Sicherheitsscanner zu umgehen, sobald eine Domain durch öffentliche Aufmerksamkeit „verbrannt“ ist.\n\nSeit dem 23. April ist die Domain vollständig offline. Technische Audits bestätigen, dass der Hosting-Provider für alle DNS-Anfragen einen globalen REFUSED-Status ausgegeben hat, was darauf hindeutet, dass der Provider die Zone administrativ beendet hat.",
            et: "Vaid mõned päevad enne 2026. aasta Seneddi valimisi tuvastasime kahtlase domeeni (reform-uk-wales[.]com), mis esitles end Reform UK piirkondliku haruna. Sait sisaldas venekeelseid metaandmeid, mis kirjeldasid Walesi kui „Lääne-Britanniat“. Aktiivse kõrvalehoidmise märgina puhastasid haldajad koodi reaalajas meie uurimise ajal. Pärast meie teateid kandsid peamised veebibrauserid saidi ohtliku kalastusründe ohuna musta nimekirja.\n\nVarsti pärast märgistamist muutsid haldajad taktikat, asendades petlikud uudiskirja vormid tühja CMS-i sisselogimisportaaliga – seda taktikat kasutatakse sageli automatiseeritud turvaskanneritest möödahiilimiseks, kui domeen on avaliku kokkupuute tõttu „põlenud“.\n\n23. aprilli seisuga on domeen täielikult maas. Tehnilised auditid kinnitavad, et majutusteenuse pakkuja on väljastanud kõigile DNS-päringutele globaalse REFUSED-staatuse, mis viitab sellele, et teenusepakkuja lõpetas tsooni administratiivselt.",
            nl: "Met de Senedd-verkiezingen van 2026 in zicht, hebben we een verdacht domein (reform-uk-wales[.]com) gedetecteerd dat zich voordeed als een regionale afdeling van Reform UK. De site bevatte Russische metadata waarin Wales werd beschreven als „West-Brittannië”. Als uiting van actieve ontwijking wisten de beheerders de code live te wissen terwijl wij onderzoek deden. Naar aanleiding van onze meldingen hebben grote browsers de site op de zwarte lijst gezet als een gevaarlijke phishingdreiging.\n\nKort nadat de site was gemarkeerd, veranderden de beheerders van aanpak en vervingen ze misleidende nieuwsbrief-formulieren door een kaal CMS-inlogportaal – een tactiek die vaak wordt gebruikt om automatische beveiligingsscanners te omzeilen zodra een domein „verbrand” is.\n\nSinds 23 april is het domein volledig offline. Technische audits bevestigen dat de hostingprovider een globale REFUSED-status heeft afgegeven voor alle DNS-vragen, wat aangeeft dat de provider de zone administratief heeft beëindigd.",
            cs: "Jen několik dní před volbami do Seneddu v roce 2026 jsme zachytili podezřelou doménu (reform-uk-wales[.]com), která se vydávala za regionální pobočku Reform UK. Web obsahoval ruská metadata popisující Wales jako „Západní Británii“. V rámci aktivního vyhýbání se odhalení provozovatelé během našeho vyšetřování kód živě smazali. Na základě našich zpráv zařadily hlavní prohlížeče web na černou listinu jako nebezpečnou phishingovou hrozbu.\n\nKrátce poté, co byl web označen, změnili provozovatelé taktiku a nahradili klamavé formuláře prostým přihlašovacím portálem CMS – tato taktika se často používá k obcházení automatických bezpečnostních skenerů poté, co byla doména veřejným odhalením „prozrazena“.\n\nK 23. dubnu je doména zcela offline. Technické audity potvrzují, že poskytovatel hostingu vydal pro všechny dotazy DNS globální stav REFUSED, což naznačuje, že poskytovatel administrativně ukončil zónu.",
            lv: "Tikai dažas dienas pirms 2026. gada Seneda vēlēšanām mēs konstatējām aizdomīgu domēnu (reform-uk-wales[.]com), kas uzdevās par Reform UK reģionālo nodaļu. Vietne saturēja krievu valodas metadatus, kas aprakstīja Velsu kā „Rietumbritāniju”. Aktīvas izvairīšanās nolūkā operatori mūsu izmeklēšanas laikā tiešraidē izdzēsa kodu. Pēc mūsu ziņojumiem lielākās pārlūkprogrammas iekļāva vietni melnajā sarakstā kā bīstamu pikšķerēšanas apdraudējumu.\n\nDrīz pēc tam, kad vietne tika atzīmēta, operatori mainīja taktiku, aizstājot maldinošās formas ar vienkāršu CMS pieteikšanās portālu – šī taktika bieži tiek izmantota, lai apietu automatizētos drošības skenerus, kad domēns ir „sadedzināts” publiskas atklāšanas rezultātā.\n\nSākot ar 23. aprīli, domēns ir pilnībā bezsaistē. Tehniskie auditi apstiprina, ka mitināšanas pakalpojumu sniedzējs visiem DNS pieprasījumiem ir piešķīris globālu REFUSED statusu, kas norāda, ka pakalpojumu sniedzējs administratīvi pārtrauca zonu.",
            hr: "Samo nekoliko dana prije izbora za Senedd 2026., otkrili smo sumnjivu domenu (reform-uk-wales[.]com) koja se predstavljala kao regionalni ogranak stranke Reform UK. Stranica je sadržavala ruske metapodatke koji opisuju Wales kao „Zapadnu Britaniju”. U činu aktivnog izbjegavanja, operateri su izbrisali kôd uživo dok smo provodili istragu. Nakon naših prijava, glavni preglednici stavili su web stranicu na crnu listu kao opasnu phishing prijetnju.\n\nUbrzo nakon što je stranica označena, operateri su promijenili taktiku, zamijenivši obmanjujuće obrasce jednostavnim CMS portalom za prijavu – taktika koja se često koristi za zaobilaženje automatskih sigurnosnih skenera nakon što je domena „razotkrivena”.\n\nOd 23. travnja domena je potpuno izvan mreže. Tehničke revizije potvrđuju da je pružatelj usluga udomljavanja izdao globalni status REFUSED za sve DNS upite, što ukazuje na to da je pružatelj administrativno ugasio zonu.",
            no: "Med bare dager igjen til Senedd-valget i 2026, oppdaget vi et mistenkelig domene (reform-uk-wales[.]com) som utga seg for å være en regional avdeling av Reform UK. Nettstedet inneholdt russiske metadata som beskrev Wales som «Vest-Britannia». I et forsøk på aktiv unndragelse slettet operatørene koden direkte mens vi etterforsket. Etter våre rapporter har store nettlesere svartelistet nettstedet som en farlig phishing-trussel.\n\nKort tid etter å ha blitt flagget, endret operatørene taktikk og erstattet villedende nyhetsbrev-skjemaer med en enkel CMS-innloggingsportal – en taktikk som ofte brukes for å omgå automatiserte sikkerhetsskannere når et domene er blitt «avslørt».\n\nPer 23. april er domenet helt nede. Tekniske revisjoner bekrefter at hostingleverandøren har utstedt en global REFUSED-status for alle DNS-forespørsler, noe som indikerer at leverandøren administrativt har avsluttet sonen.",
            uk: "За лічені дні до виборів до Сенедду 2026 року ми виявили підозрілий домен (reform-uk-wales[.]com), який видавав себе за регіональне відділення партії Reform UK. Сайт містив російські метадані, що описували Уельс як «Західну Британію». Проявляючи активне ухилення, оператори видалили код у прямому ефірі, поки ми проводили розслідування. Після наших звітів основні браузери внесли сайт до чорного списку як небезпечну фішингову загрозу.\n\nНевдовзі після того, як сайт було позначено, оператори змінили тактику, замінивши оманливі форми простим порталом входу в CMS — ця тактика часто використовується для обходу автоматизованих сканерів безпеки, коли домен стає «скомпрометованим».\n\nСтаном на 23 квітня домен повністю не працює. Технічний аудит підтверджує, що хостинг-провайдер видав глобальний статус REFUSED для всіх DNS-запитів, що свідчить про адміністративне закриття зони провайдером.",
            fr: "À quelques jours des élections du Senedd de 2026, nous avons détecté un domaine suspect (reform-uk-wales[.]com) se présentant comme une branche régionale de Reform UK. Le site contenait des métadonnées russes décrivant le Pays de Galles comme la « Bretagne occidentale ». Dans une tentative d'évasion active, les opérateurs ont effacé le code en direct pendant que nous enquêtions. Suite à nos rapports, les principaux navigateurs ont mis le site sur liste noire en tant que menace de phishing dangereuse.\n\nPeu de temps après avoir été signalé, les opérateurs du site ont changé de stratégie, remplaçant les formulaires trompeurs par un simple portail de connexion CMS — une tactique souvent utilisée pour contourner les scanners de sécurité automatisés une fois qu'un domaine est « grillé ».\n\nDepuis le 23 avril, le domaine est complètement hors ligne. Des audits techniques confirment que l'hébergeur a émis un statut REFUSED mondial pour toutes les requêtes DNS, indiquant que le fournisseur a mis fin administrativement à la zone.",
            pt: 'A poucos dias das eleições do Senedd de 2026, detectamos um domínio suspeito (reform-uk-wales[.]com) que se apresentava como um braço regional do Reform UK. O site continha metadados em russo descrevendo o País de Gales como "Grã-Bretanha Ocidental". Em uma tentativa de evasão ativa, os operadores apagaram o código ao vivo enquanto investigávamos. Após nossos relatos, os principais navegadores colocaram o site em lista de bloqueio como uma ameaça perigosa de phishing.\n\nLogo após ser sinalizado, os operadores mudaram de tática, substituindo os formulários enganosos de newsletter por um portal simples de login de CMS — uma tática frequentemente usada para contornar scanners automáticos de segurança quando um domínio fica "queimado" pela exposição pública.\n\nDesde 23 de abril, o domínio está completamente fora do ar. Auditorias técnicas confirmam que o provedor de hospedagem emitiu um status REFUSED global para todas as consultas DNS, indicando que o provedor encerrou administrativamente a zona, tornando o site inacessível no mundo todo.',
            it: 'A pochi giorni dalle elezioni del Senedd del 2026, abbiamo rilevato un dominio sospetto (reform-uk-wales[.]com) che si presentava come una sezione regionale di Reform UK. Il sito conteneva metadati in russo che descrivevano il Galles come "Gran Bretagna occidentale". In un tentativo di elusione attiva, gli operatori hanno cancellato il codice in tempo reale mentre stavamo indagando. In seguito alle nostre segnalazioni, i principali browser hanno inserito il sito nella lista nera come pericolosa minaccia di phishing.\n\nPoco dopo la segnalazione, gli operatori hanno cambiato tattica, sostituendo i moduli ingannevoli con un semplice portale di accesso CMS — una tecnica spesso usata per aggirare gli scanner di sicurezza automatici quando un dominio è ormai "bruciato" dall\'esposizione pubblica.\n\nDal 23 aprile il dominio è completamente offline. Verifiche tecniche confermano che il provider di hosting ha emesso uno stato REFUSED globale per tutte le query DNS, indicando la chiusura amministrativa della zona.',
          }}
        >
          {`<meta property="og:description" content="Сделано только для аудитории в западной части Британии.">`}
        </FunFact>

        <FunFact
          id="sec-eu-documents-mix-up"
          t={tFun}
          locale={locale}
          status={{
            owner:
              "Authority for European Political Parties and European Political Foundations",
            type: "fixed",
          }}
          title={{
            en: "EU Donations documents mix-up",
            de: "Verwechslung bei EU-Spendendokumenten",
            et: "EL-i annetuste dokumentide segadus",
            nl: "Verwarring met EU-donatiedocumenten",
            cs: "Záměna dokumentů o darování v EU",
            lv: "ES ziedojumu dokumentu sajaukums",
            hr: "Zamjena dokumenata o donacijama EU-a",
            no: "EU-donasjonsdokumenter blandet sammen",
            uk: "Плутанина з документами про пожертвування ЄС",
            fr: "Confusion autour des documents de dons de l'UE",
            pt: "Troca de documentos de doações da UE",
            it: "Scambio nei documenti sulle donazioni dell'UE",
          }}
          text={{
            en: "The 2025 donations page for European political parties mistakenly links party donations to an older version of the foundations report.",
            de: "Die Spendenseite 2025 für europäische politische Parteien verweist fälschlicherweise auf eine ältere Version des Stiftungsberichts.",
            et: "2025. aasta Euroopa erakondade annetuste leht viitab ekslikult fondi aruande vanemale versioonile.",
            nl: "De donatiepagina van 2025 voor Europese politieke partijen verwijst per ongeluk naar een oudere versie van het stichtingsrapport.",
            cs: "Stránka s dary za rok 2025 pro evropské politické strany omylem odkazuje na starší verzi zprávy o nadacích.",
            lv: "2025. gada Eiropas politisko partiju ziedojumu lapa kļūdaini norāda uz vecāku fonda ziņojuma versiju.",
            hr: "Stranica o donacijama za 2025. godinu za europske političke stranke pogrešno povezuje donacije stranaka sa starijom verzijom izvješća zaklade.",
            no: "Siden for donasjoner i 2025 for europeiske politiske partier lenker ved en feil til en eldre versjon av stiftelsesrapporten.",
            uk: "Сторінка пожертвувань для європейських політичних партій за 2025 рік помилково містить посилання на старішу версію звіту про фонди.",
            fr: "La page des dons de 2025 pour les partis politiques européens contient par erreur un lien vers une version plus ancienne du rapport sur les fondations.",
            pt: "A página de doações de 2025 para partidos políticos europeus vincula por engano as doações partidárias a uma versão mais antiga do relatório das fundações.",
            it: "La pagina delle donazioni 2025 per i partiti politici europei collega per errore le donazioni ai partiti a una versione precedente del rapporto sulle fondazioni.",
          }}
          date={"2025-11-03"}
        >
          {`<a
  href="/cmsdata/293644/2025 FOUNDATIONS Donations table as of 2025-03-11.pdf"
  target="_blank"
>
  2025 PARTIES Donations
</a>
`}
        </FunFact>
        <FunFact
          id="sec-czech-test-donations"
          t={tFun}
          locale={locale}
          title={{
            en: "Czech test donations",
            de: "Tschechische Testspenden",
            et: "Tšehhi testannetused",
            nl: "Tsjechische testdonaties",
            cs: "České testovací dary",
            lv: "Čehijas testa ziedojumi",
            hr: "Češke probne donacije",
            no: "Tsjekkiske testdonasjoner",
            uk: "Чеські тестові пожертвування",
            fr: "Dons de test tchèques",
            pt: "Doações de teste tchecas",
            it: "Donazioni di prova ceche",
          }}
          text={{
            en: 'The Czech ÚDHPSH seems to prepare their annual donation dataset with test data. ("Česká zkušební strana" can be translated to "Czech Testing Party").',
            de: "Die tschechische ÚDHPSH scheint ihren jährlichen Spendedatensatz mit Testdaten vorzubereiten. („Česká zkušební strana“ kann als „Tschechische Testpartei“ übersetzt werden.)",
            et: "Tundub, et Tšehhi ÚDHPSH valmistab oma iga-aastast annetuste andmekogumit testandmetega. („Česká zkušební strana“ tähendab „Tšehhi testipartei“.)",
            nl: "De Tsjechische ÚDHPSH lijkt hun jaarlijkse donatiegegevensset met testgegevens voor te bereiden. („Česká zkušební strana“ kan worden vertaald als „Tsjechische testpartij“.)",
            cs: "Česká ÚDHPSH zřejmě připravuje svůj každoroční datový soubor darů s testovacími daty. („Česká zkušební strana“ lze přeložit jako „Czech Testing Party“.)",
            lv: "Izskatās, ka Čehijas ÚDHPSH sagatavo savu ikgadējo ziedojumu datu kopu ar testa datiem. („Česká zkušební strana“ var tulkot kā „Čehijas testēšanas partija“.)",
            hr: "Čini se da češki ÚDHPSH priprema svoj godišnji skup podataka o donacijama s probnim podacima. („Česká zkušební strana“ može se prevesti kao „Češka probna stranka“.)",
            no: 'Tsjekkias ÚDHPSH ser ut til å forberede sitt årlige donasjonsdatasett med testdata. ("Česká zkušební strana" kan oversettes til "Tsjekkiske testparti").',
            uk: "Чеський ÚDHPSH, схоже, готує свій щорічний набір даних про пожертвування з тестовими даними. («Česká zkušební strana» можна перекласти як «Чеська тестова партія»).",
            fr: 'Il semble que l\'ÚDHPSH tchèque prépare son ensemble de données de dons annuel avec des données de test. ("Česká zkušební strana" peut être traduit par "Parti de test tchèque").',
            pt: 'A ÚDHPSH tcheca parece preparar seu conjunto anual de dados de doações com dados de teste ("Česká zkušební strana" pode ser traduzido como "Partido de Teste Tcheco").',
            it: 'L\'ÚDHPSH ceca sembra preparare il proprio dataset annuale sulle donazioni con dati di prova ("Česká zkušební strana" può essere tradotto come "Partito di prova ceco").',
          }}
          date={"2025-10-24"}
        >
          {JSON.stringify(
            {
              shortName: "ČZS",
              longName: "Česká zkušební strana",
              donations: [
                {
                  money: 1500,
                  lastName: "Druhý",
                  firstName: "Tester",
                },
                {
                  money: 300,
                  lastName: "Testovač",
                  firstName: "Testovací",
                },
              ],
            },
            null,
            " ",
          )}
        </FunFact>
        <FunFact
          id="sec-aec-typo-challenge"
          t={tFun}
          locale={locale}
          title={{
            en: "Typo Challenge in the AEC Dataset",
            de: "Typo-Herausforderung im AEC-Datensatz",
            et: "Trükivigade väljakutse AEC andmekogus",
            nl: "Typo-uitdaging in de AEC Dataset",
            cs: "Výzva překlepů v datové sadě AEC",
            lv: "Nepareizrakstības izaicinājums AEC datu kopā",
            hr: "Izazov s tipfelerima u AEC skupu podataka",
            no: "Typo-utfordring i AEC-datasettet",
            uk: "Виклик друкарських помилок у наборі даних AEC",
            fr: "Défi de fautes de frappe dans le jeu de données AEC",
            pt: "Desafio de erros de digitação no conjunto de dados da AEC",
            it: "Sfida degli errori di battitura nel dataset dell'AEC",
          }}
          text={{
            en: 'While working with the Australian Electoral Commission’s “Detailed Receipts” dataset, we noticed creative spelling in the "received from" field. For example, WESTPAC BAKING CORPORATION appears as if someone traded banking for cakes! We’ve also come across at least eight inventive spelling attempts for the word "association.".',
            de: "Beim Arbeiten mit dem „Detailed Receipts“-Datensatz der Australian Electoral Commission haben wir kreative Schreibweisen im Feld „received from“ bemerkt. Zum Beispiel erscheint WESTPAC BAKING CORPORATION, als hätte jemand Bankgeschäfte gegen Kuchen getauscht! Außerdem sind wir auf mindestens acht erfinderische Schreibversuche für das Wort „association“ gestoßen.",
            et: "Töötades Australian Electoral Commissioni „Detailed Receipts“ andmekoguga, märkasime loomingulisi kirjaviisivigu „received from“ väljal. Näiteks on WESTPAC BAKING CORPORATION toodud kujul, justkui keegi oleks panganduse koogitegemise vastu vahetanud! Samuti oleme kohanud vähemalt kaheksat uudset katset kirjutada sõna „association“.",
            nl: "Bij het werken met de 'Detailed Receipts'-dataset van de Australian Electoral Commission viel ons creatieve spelling op in het veld 'received from'. Zo lijkt WESTPAC BAKING CORPORATION wel alsof iemand bankzaken heeft verwisseld voor taarten! Ook kwamen we minstens acht originele spellingspogingen voor het woord 'association' tegen.",
            cs: "Při práci s datovou sadou „Detailní příjmy“ od Australian Electoral Commission jsme si všimli kreativního pravopisu v poli „received from“. Například WESTPAC BAKING CORPORATION působí, jako by někdo vyměnil bankovnictví za pečení! Narazili jsme také na nejméně osm vynalézavých pokusů o napsání slova „association“.",
            lv: "Strādājot ar Austrālijas Vēlēšanu komisijas „Detailed Receipts” datu kopu, pamanījām radošu pareizrakstību laukā „received from”. Piemēram, WESTPAC BAKING CORPORATION izskatās, it kā kāds būtu banku nomainījis pret kūkām! Esam saskārušies arī vismaz ar astoņiem izgudrojuma mēģinājumiem vārda „association” pareizrakstībā.",
            hr: "Dok smo radili s „Detailed Receipts“ skupom podataka Australske izborne komisije, primijetili smo kreativno pisanje u polju „received from“. Na primjer, WESTPAC BAKING CORPORATION izgleda kao da je netko zamijenio bankarstvo za kolače! Također smo naišli na najmanje osam domišljatih pokušaja pravopisa riječi „association“.",
            no: "Mens vi jobbet med Australian Electoral Commissions 'Detailed Receipts'-datasett, la vi merke til kreativ staving i feltet 'received from'. For eksempel ser WESTPAC BAKING CORPORATION ut som om noen har byttet bankvirksomhet mot kaker! Vi har også kommet over minst åtte oppfinnsomme staveforsøk for ordet 'association'.",
            uk: "Працюючи з набором даних «Детальні квитанції» Австралійської виборчої комісії, ми помітили творче написання в полі «отримано від». Наприклад, WESTPAC BAKING CORPORATION виглядає так, ніби хтось проміняв банківську справу на випічку! Ми також натрапили щонайменше на вісім винахідливих спроб написання слова «association».",
            fr: 'En travaillant avec le jeu de données "Detailed Receipts" de la Commission électorale australienne, nous avons remarqué une orthographe créative dans le champ "received from". Par exemple, WESTPAC BAKING CORPORATION semble indiquer que quelqu\'un a échangé les services bancaires contre des gâteaux ! Nous avons également rencontré au moins huit tentatives d\'orthographe inventives pour le mot "association".',
            pt: 'Ao trabalhar com o conjunto de dados "Detailed Receipts" da Comissão Eleitoral Australiana, notamos uma ortografia criativa no campo "received from". Por exemplo, WESTPAC BAKING CORPORATION parece sugerir que alguém trocou serviços bancários por bolos! Também encontramos pelo menos oito grafias criativas para a palavra "association".',
            it: 'Lavorando con il dataset "Detailed Receipts" della Commissione elettorale australiana, abbiamo notato una grafia creativa nel campo "received from". Per esempio, WESTPAC BAKING CORPORATION sembra suggerire che qualcuno abbia scambiato i servizi bancari con la pasticceria! Abbiamo anche incontrato almeno otto grafie fantasiose per la parola "association".',
          }}
          date={"2025-08-08"}
        >
          association
          <br />
          associatiion
          <br />
          assocation
          <br />
          associatio
          <br />
          assocn
          <br />
          assoc
          <br />
          associoation
          <br />
          associaton
          <br />
          associaiton
        </FunFact>
        <FunFact
          id="sec-uk-ssl-certificate-expiry"
          t={tFun}
          locale={locale}
          title={{
            en: "UK Electoral Commission search site down after SSL certificate expiry",
            de: "Suchseite der britischen Wahlkommission nach Ablauf des SSL-Zertifikats nicht erreichbar",
            et: "Suurbritannia Valimiskomisjoni otsinguleht pole saadaval pärast SSL-sertifikaadi aegumist",
            nl: "Zoekpagina van de Britse Kiescommissie niet bereikbaar na afloop SSL-certificaat",
            cs: "Vyhledávací stránka britské volební komise nedostupná po vypršení platnosti SSL certifikátu",
            lv: "Apvienotās Karalistes vēlēšanu komisijas meklēšanas vietne nav pieejama pēc SSL sertifikāta termiņa beigām",
            hr: "Pretraživač stranica Britanske izborne komisije nedostupan nakon isteka SSL certifikata",
            no: "UK Electoral Commission søkeside nede etter utløp av SSL-sertifikat",
            uk: "Пошуковий сайт Виборчої комісії Великої Британії не працює після закінчення терміну дії SSL-сертифіката",
            fr: "Le site de recherche de la Commission électorale britannique est en panne après l'expiration du certificat SSL",
            pt: "Site de busca da Comissão Eleitoral do Reino Unido fora do ar após expiração do certificado SSL",
            it: "Sito di ricerca della Commissione elettorale britannica irraggiungibile dopo la scadenza del certificato SSL",
          }}
          text={{
            en: "The search portal for the UK Electoral Commission became unavailable due to an expired SSL certificate, blocking secure access for users.",
            de: "Das Suchportal der britischen Wahlkommission wurde aufgrund eines abgelaufenen SSL-Zertifikats unerreichbar, wodurch der sichere Zugriff für Nutzer blockiert wurde.",
            et: "Suurbritannia Valimiskomisjoni otsingupäringu portaal muutus kättesaamatu tänu aegunud SSL-sertifikaadile, mis blokeeris kasutajate turvalise ligipääsu.",
            nl: "Het zoekportaal van de Britse Kiescommissie werd onbereikbaar door een verlopen SSL-certificaat, waardoor gebruikers geen veilige toegang meer hadden.",
            cs: "Vyhledávací portál britské volební komise se stal nedostupným kvůli vypršení platnosti SSL certifikátu, čímž byla zablokována bezpečná přístupnost pro uživatele.",
            lv: "Apvienotās Karalistes vēlēšanu komisijas meklēšanas portāls kļuva nepieejams, jo SSL sertifikāts bija beidzies, bloķējot drošu piekļuvi lietotājiem.",
            hr: "Pretraživački portal Britanske izborne komisije postao je nedostupan zbog isteka SSL certifikata, čime je blokiran siguran pristup korisnicima.",
            no: "Søkeportalen for UK Electoral Commission ble utilgjengelig på grunn av et utløpt SSL-sertifikat, noe som blokkerte sikker tilgang for brukere.",
            uk: "Пошуковий портал Виборчої комісії Великої Британії став недоступним через прострочений SSL-сертифікат, що заблокувало безпечний доступ для користувачів.",
            fr: "Le portail de recherche de la Commission électorale britannique est devenu indisponible en raison d'un certificat SSL expiré, bloquant l'accès sécurisé pour les utilisateurs.",
            pt: "O portal de busca da Comissão Eleitoral do Reino Unido ficou indisponível devido a um certificado SSL expirado, bloqueando o acesso seguro para os usuários.",
            it: "Il portale di ricerca della Commissione elettorale britannica è diventato non disponibile a causa di un certificato SSL scaduto, bloccando l'accesso sicuro per gli utenti.",
          }}
          status={{
            type: "fixed",
            owner: "The Electoral Commission",
          }}
          date={"2025-06-07"}
        >
          This Connection is Invalid. SSL certificate expired.
          <br />
          <br />
          Site: search.electoralcommission.org.uk
          <br />
          Certificate CN: search.electoralcommission.org.uk
          <br />
          Certificate Authority: GeoTrust TLS RSA CA G1
          <br />
          Certificate Validity:
          <br />
          Not Before: Jul 8 00:00:00 2024 GMT
          <br />
          Not After: Jun 6 23:59:59 2025 GMT
        </FunFact>
        <FunFact
          id="sec-croatia-missing-documents"
          t={tFun}
          locale={locale}
          title={{
            en: "Missing documents in the Croatian database",
            de: "Fehlende Dokumente in der kroatischen Datenbank",
            et: "Puuduvad dokumendid Horvaatia andmebaasis",
            nl: "Ontbrekende documenten in de Kroatische database",
            cs: "Chybějící dokumenty v chorvatské databázi",
            lv: "Trūkstošie dokumenti Horvātijas datubāzē",
            hr: "Nedostajući dokumenti u hrvatskoj bazi podataka",
            no: "Manglende dokumenter i den kroatiske databasen",
            uk: "Відсутні документи в хорватській базі даних",
            fr: "Documents manquants dans la base de données croate",
            pt: "Documentos ausentes na base de dados croata",
            it: "Documenti mancanti nella banca dati croata",
          }}
          text={{
            en: 'The State Electoral Commission of the Republic of Croatia\'s database is missing certain party documents from 2019 and 2020, including lists of donations. These documents were previously linked but now return a "404 Not Found" error.',
            de: 'Die Datenbank der Staatswahlkommission der Republik Kroatien fehlt es an bestimmten Parteidokumenten aus den Jahren 2019 und 2020, darunter Spendenlisten. Diese Dokumente waren zuvor verlinkt, liefern jetzt jedoch einen "404 Nicht gefunden"-Fehler.',
            et: 'Horvaatia Vabariigi Riikliku Valimiskomisjoni andmebaasist puuduvad teatud erakondade dokumendid aastatest 2019 ja 2020, sealhulgas annetuste loendid. Need dokumendid olid varem lingitud, kuid nüüd tagastavad "404 Ei leitud" vea.',
            nl: 'De database van de Staatsverkiezingscommissie van de Republiek Kroatië ontbeert bepaalde partijdocumenten uit 2019 en 2020, waaronder donatielijsten. Deze documenten waren eerder gelinkt, maar geven nu een "404 Niet gevonden"-fout.',
            cs: 'Databáze Státní volební komise Republiky Chorvatsko chybí jisté stranické dokumenty z let 2019 a 2020, včetně seznamů darů. Tyto dokumenty byly dříve propojeny, nyní však vracejí chybu "404 Nenalezeno".',
            lv: 'Horvātijas Republikas Valsts vēlēšanu komisijas datubāzē trūkst noteikti partiju dokumenti no 2019. un 2020. gada, tostarp ziedojumu saraksti. Šie dokumenti bija iepriekš saistīti, bet tagad atgriež "404 Nav atrasts" kļūdu.',
            hr: 'Baza podataka Državne izborne komisije Republike Hrvatske nedostaje određeni stranački dokumenti iz 2019. i 2020. godine, uključujući i popise donacija. Ti dokumenti su ranije bili povezani, ali sada vraćaju grešku "404 Nije pronađeno".',
            no: "Databasen til Statens valgkommisjon i Republikken Kroatia mangler visse partidokumenter fra 2019 og 2020, inkludert lister over donasjoner. Disse dokumentene var tidligere",
            uk: "У базі даних Державної виборчої комісії Республіки Хорватія відсутні певні партійні документи за 2019 і 2020 роки, включаючи списки пожертвувань. Раніше на ці документи були посилання, але зараз вони повертають помилку «404 Не знайдено».",
            fr: "La base de données de la Commission électorale de l'État de la République de Croatie manque certains documents de parti de 2019 et 2020, y compris les listes de dons. Ces documents étaient précédemment liés mais renvoient maintenant une erreur « 404 Not Found ».",
            pt: 'A base de dados da Comissão Eleitoral Estadual da República da Croácia está sem alguns documentos partidários de 2019 e 2020, incluindo listas de doações. Esses documentos tinham links anteriormente, mas agora retornam o erro "404 Not Found".',
            it: 'Nella banca dati della Commissione elettorale statale della Repubblica di Croazia mancano alcuni documenti di partito del 2019 e 2020, inclusi gli elenchi delle donazioni. Questi documenti erano precedentemente collegati, ma ora restituiscono un errore "404 Not Found".',
          }}
          status={{
            type: "fixed",
            owner: "Državno izborno povjerenstvo Republike Hrvatske",
          }}
          date={"2025-03-06"}
        >
          <ul>
            <li>2019 - HRVATSKA BRANITELJSKA PUČKA STRANKA - HBPS</li>
            <li>2019 - STRANKA UMIROVLJENIKA - SU</li>
            <li>
              2020 - MAKSIMIRSKA GRAĐANSKA INICIJATIVA - ZAJEDNO - MGI - ZAJEDNO
            </li>
            <li>2020 - ŽELJKO KERUM - HRVATSKA GRAĐANSKA STRANKA - HGS</li>
          </ul>
        </FunFact>
        <FunFact
          id="sec-eu-greek-country-code"
          t={tFun}
          locale={locale}
          title={{
            en: "EU foundation donation country code uses Greek unicode characters",
            de: "EU-Stiftungsspenden-Ländercode verwendet griechische Unicode-Zeichen",
            et: "ELi sihtasutuse annetuse riigikood kasutab kreeka unikoodimärke.",
            nl: "De landcode voor EU-stichtingsdonaties gebruikt Griekse unicode-tekens",
            cs: "Kód země nadace EU používá řecké znaky Unicode",
            lv: "ES fonda ziedojumu valsts kods izmanto grieķu unikoda rakstzīmes",
            hr: "Šifra države donacije zaklade EU koristi grčke unicode znakove",
            no: "EU-stiftelses donasjonslandskode bruker greske unicode-tegn",
            uk: "Код країни пожертвування фонду ЄС використовує грецькі символи Юнікоду",
            fr: "Le code pays de don de la fondation de l'UE utilise des caractères Unicode grecs",
            pt: "Código de país em doação de fundação da UE usa caracteres Unicode gregos",
            it: "Il codice paese di una donazione di fondazione UE usa caratteri Unicode greci",
          }}
          text={{
            en:
              "There was one donation in the 2021 EU foundation document that randomly used Greek unicode characters to represent the ISO country code for Belgium " +
              "(GREEK CAPITAL LETTER BETA and GREEK CAPITAL LETTER EPSILON). Everywhere else, they correctly use the ASCII characters instead.",
            de: "Es gab eine Spende im EU-Gründungsdokument 2021, bei der willkürlich griechische Unicode-Zeichen zur Darstellung des ISO-Ländercodes für Belgien verwendet wurden (GREEK CAPITAL LETTER BETA and GREEK CAPITAL LETTER EPSILON). Überall sonst werden stattdessen korrekt die ASCII-Zeichen verwendet.",
            et: "ELi 2021. aasta alusdokumendis oli üks annetus, milles kasutati juhuslikult Kreeka unikoodimärke Belgia ISO riigikoodi tähistamiseks (GREEK CAPITAL LETTER BETA and GREEK CAPITAL LETTER EPSILON). Kõikjal mujal kasutatakse selle asemel korrektselt ASCII-märke.",
            nl: "Er was één donatie in het EU-stichtingsdocument van 2021 die willekeurig Griekse unicode-tekens gebruikte om de ISO-landencode voor België weer te geven (GREEK CAPITAL LETTER BETA and GREEK CAPITAL LETTER EPSILON). Overal elders worden de ASCII-tekens correct gebruikt.",
            cs: "V dokumentu o založení EU v roce 2021 byl jeden dar, který náhodně použil řecké znaky unicode pro reprezentaci kódu ISO země Belgie (GREEK CAPITAL LETTER BETA and GREEK CAPITAL LETTER EPSILON). Všude jinde se místo toho správně používají znaky ASCII.",
            lv: "2021. gada ES dibināšanas dokumentā bija viens ziedojums, kurā Beļģijas ISO valsts koda apzīmēšanai nejauši tika izmantotas grieķu vienkoda zīmes (GREEK CAPITAL LETTER BETA and GREEK CAPITAL LETTER EPSILON). Visur citur tā vietā pareizi izmantotas ASCII rakstzīmes.",
            hr: "Postojala je jedna donacija u temeljnom dokumentu EU-a za 2021. koja je nasumično koristila grčke unicode znakove za predstavljanje ISO koda zemlje za Belgiju (GREEK CAPITAL LETTER BETA i GREEK CAPITAL LETTER EPSILON). Svugdje drugdje ispravno koriste ASCII znakove.",
            no: "Det var en donasjon i 2021 EU-stiftelsesdokumentet som tilfeldig brukte greske unicode-tegn for å representere ISO-landskoden for Belgia (GREEK CAPITAL LETTER BETA and GREEK CAPITAL LETTER EPSILON). Overalt ellers bruker de i stedet korrekt ASCII-tegn.",
            uk: "У документі про заснування ЄС у 2021 році було одне пожертвування, у якому випадковим чином використовувалися грецькі символи Юнікоду для позначення ISO-коду країни Бельгії (GREEK CAPITAL LETTER BETA та GREEK CAPITAL LETTER EPSILON). В усіх інших випадках вони правильно використовують символи ASCII.",
            fr: "Il y avait un don dans le document de fondation de l'UE de 2021 qui utilisait aléatoirement des caractères Unicode grecs pour représenter le code pays ISO pour la Belgique (GREEK CAPITAL LETTER BETA et GREEK CAPITAL LETTER EPSILON). Partout ailleurs, ils utilisent correctement les caractères ASCII à la place.",
            pt: "Havia uma doação no documento de fundações da UE de 2021 que usava aleatoriamente caracteres Unicode gregos para representar o código ISO da Bélgica (GREEK CAPITAL LETTER BETA e GREEK CAPITAL LETTER EPSILON). Em todos os outros registros, são usados corretamente caracteres ASCII.",
            it: "Nel documento 2021 delle fondazioni UE c'era una donazione che usava casualmente caratteri Unicode greci per rappresentare il codice paese ISO del Belgio (GREEK CAPITAL LETTER BETA e GREEK CAPITAL LETTER EPSILON). Ovunque altrove vengono usati correttamente i caratteri ASCII.",
          }}
          date={"2024-12-10"}
          status={{
            type: "reported",
            owner:
              "Authority for European Political Parties and European Political Foundations",
          }}
        >
          NOVE SA;<span className="font-black text-red-800">ΒΕ</span>;6000
          <br />
          NOVE SA;<span className="font-black text-green-800">BE</span>;6000
        </FunFact>
        <FunFact
          id="sec-australia-year-2106"
          t={tFun}
          locale={locale}
          title={{
            en: "Australia had some donations dated to 2106",
            de: "Australien hatte einige Spenden, die auf das Jahr 2106 datiert waren.",
            et: "Austraalias olid mõned annetused dateeritud 2106. aastani",
            nl: "Australië had een aantal donaties gedateerd op 2106",
            cs: "Austrálie měla několik darů datovaných do roku 2106",
            lv: "Austrālijā bija daži ziedojumi, kas datēti ar 2106. gadu",
            hr: "Australija je imala neke donacije iz 2106",
            no: "Australia hadde noen donasjoner datert til 2106",
            uk: "Деякі пожертвування в Австралії датовані 2106 роком",
            fr: "L'Australie avait des dons datés de 2106",
            pt: "A Austrália tinha doações datadas de 2106",
            it: "L'Australia aveva alcune donazioni datate al 2106",
          }}
          text={{
            en: "There seemed to be a typo for in the dataset of the Australian Electoral Commission for some donations in the year 2016 that were dated to 2106.",
            de: "Im Datensatz der australischen Wahlkommission scheint sich ein Tippfehler eingeschlichen zu haben, denn einige Spenden aus dem Jahr 2016 wurden auf das Jahr 2106 datiert.",
            et: "Tundus, et Austraalia valimiskomisjoni andmekogumis on trükiviga mõne annetuse puhul aastatel 2016-2106.",
            nl: "Er leek een tikfout te zitten in de dataset van de Australian Electoral Commission voor sommige donaties in het jaar 2016 die gedateerd waren op 2106.",
            cs: "Zdá se, že v souboru údajů australské volební komise došlo k překlepu u některých darů v roce 2016, které byly datovány do roku 2106.",
            lv: "Šķiet, ka Austrālijas Vēlēšanu komisijas datubāzē ir pārrakstīšanās kļūda attiecībā uz dažiem ziedojumiem 2016. gadā, kas datēti ar 2106. gadu.",
            hr: "Čini se da postoji tipfeler u skupu podataka Australskog izbornog povjerenstva za neke donacije u 2016. godini koje su bile datirane u 2106. godinu.",
            no: "Det ser ut til å være en skrivefeil i datasettet til Australian Electoral Commission for noen donasjoner i året 2016 som var datert til 2106.",
            uk: "Здавалося, у наборі даних Австралійської виборчої комісії сталася друкарська помилка для деяких пожертвувань у 2016 році, які були помилково датовані 2106 роком.",
            fr: "Il semble y avoir une faute de frappe dans le jeu de données de la Commission électorale australienne pour certaines donations de l'année 2016 qui étaient datées de 2106.",
            pt: "Parece haver um erro de digitação no conjunto de dados da Comissão Eleitoral Australiana em algumas doações de 2016 que foram datadas para 2106.",
            it: "Sembra esserci un errore di battitura nel dataset della Commissione elettorale australiana per alcune donazioni del 2016 che risultavano datate al 2106.",
          }}
          status={{
            type: "wontfix",
            owner: "Australian Electoral Commission",
          }}
          date={"2024-11-22"}
        >
          2015-16;XXX;ALP National Secretariat/ALP - FED;4/14/
          <span className="font-black text-red-800">2106</span>;3500
          <br />
          2015-16;XXX;Liberal Party of Australia/LIB-NSW;5/25/
          <span className="font-black text-red-800">2106</span>;1500
        </FunFact>
        <FunFact
          id="sec-austria-currency-format"
          t={tFun}
          locale={locale}
          title={{
            en: "Austria changed their currency format for new rows",
            de: "Österreich hat sein Währungsformat für neue Zeilen geändert",
            et: "Austria muutis oma valuutaformaati uute ridade jaoks",
            nl: "Oostenrijk heeft zijn valutaformaat gewijzigd voor nieuwe rijen",
            cs: "Rakousko změnilo formát měny pro nové řádky",
            lv: "Austrija mainīja valūtas formātu jaunām rindām",
            hr: "Austrija je promijenila format valute za nove retke",
            no: "Østerrike endret valutaformatet for nye rader",
            uk: "Австрія змінила формат валюти для нових рядків",
            fr: "L'Autriche a changé son format de devise pour les nouvelles lignes",
            pt: "A Áustria mudou o formato de moeda nas novas linhas",
            it: "L'Austria ha cambiato il formato della valuta per le nuove righe",
          }}
          text={{
            en: 'For some reason the 2024 donation document from Austria changed it\'s currency format for new rows from "EUR" to "Euro".',
            de: "Aus irgendeinem Grund änderte das österreichische Spendendokument 2024 das Währungsformat für neue Zeilen von „EUR“ auf „Euro“.",
            et: "Mingil põhjusel muudeti Austria 2024. aasta annetusdokumendis uute ridade valuutaformaat „EUR“ asemel „Euro“.",
            nl: "Om de een of andere reden heeft het 2024 donatiedocument van Oostenrijk de valuta-indeling voor nieuwe rijen veranderd van “EUR” in “Euro”.",
            cs: "Z nějakého důvodu se v rakouském dotačním dokumentu na rok 2024 změnil formát měny pro nové řádky z „EUR“ na „Euro“.",
            lv: "Kādu iemeslu dēļ Austrijas 2024. gada ziedojuma dokumentā jaunajām rindām mainīts valūtas formāts no “EUR” uz “Euro”.",
            hr: 'Iz nekog je razloga dokument o donaciji iz Austrije iz 2024. promijenio format valute za nove retke iz "EUR" u "Euro".',
            no: 'Av en eller annen grunn endret Østerrikes donasjonsdokument for 2024 valutaformatet for nye rader fra "EUR" til "Euro".',
            uk: "З якоїсь причини австрійський документ про пожертвування за 2024 рік змінив формат валюти для нових рядків з «EUR» на «Euro».",
            fr: 'Pour une raison quelconque, le document de don de l\'Autriche pour 2024 a changé son format de devise pour les nouvelles lignes de "EUR" à "Euro".',
            pt: 'Por algum motivo, o documento de doações da Áustria de 2024 mudou o formato de moeda nas novas linhas de "EUR" para "Euro".',
            it: 'Per qualche motivo, il documento delle donazioni austriaco del 2024 ha cambiato il formato della valuta per le nuove righe da "EUR" a "Euro".',
          }}
          status={{ type: "fixed", owner: "Rechnungshof" }}
          date={"2024-11-08"}
        >
          KPÖ;30.07.24;27.06.24;XXX;1100;1000;
          <span className="font-black text-green-800">EUR</span>;KPÖ
          Bundespartei; KPÖ;04.11.24;26.07.24;YYY;1150;1000;
          <span className="font-black text-red-800">Euro</span>;KPÖ
          Bundespartei;
        </FunFact>
        <FunFact
          id="sec-romania-incorrect-link"
          t={tFun}
          locale={locale}
          title={{
            en: "Incorrect link on Romania's donation page",
            de: "Falscher Link auf der Spendenseite von Rumänien",
            et: "Vale link Rumeenia annetuste lehel",
            nl: "Onjuiste link op de donatiepagina van Roemenië",
            cs: "Nesprávný odkaz na darovací stránce Rumunska",
            lv: "Nepareiza saite uz Rumānijas ziedojumu lapu",
            hr: "Netočna poveznica na stranici za donacije Rumunjske",
            no: "Feil lenke på donasjonssiden til Romania",
            uk: "Неправильне посилання на сторінці пожертвувань Румунії",
            fr: "Lien incorrect sur la page de dons de la Roumanie",
            pt: "Link incorreto na página de doações da Romênia",
            it: "Link errato sulla pagina delle donazioni della Romania",
          }}
          text={{
            en: 'Romania links to the donation data of "PDR PARTIDUL DISPORA ROMANA" which points to a 404 page.',
            de: "Rumänien verweist auf die Spendendaten von „PDR PARTIDUL DISPORA ROMANA“, die auf eine 404-Seite verweisen.",
            et: "Rumeenia viitab „PDR PARTIDUL DISPORA ROMANA“ annetusandmetele, mis viitavad 404-leheküljele.",
            nl: "Roemenië verwijst naar de donatiegegevens van “PDR PARTIDUL DISPORA ROMANA”, die naar een 404-pagina verwijst.",
            cs: "Rumunsko odkazuje na darovací údaje společnosti „PDR PARTIDUL DISPORA ROMANA“, které odkazují na stránku 404.",
            lv: "Rumānijas saites uz “PDR PARTIDUL DISPORA ROMANA” ziedojumu datiem norāda uz 404 lapu.",
            hr: 'Rumunjska se povezuje s podacima o donacijama "PDR PARTIDUL DISPORA ROMANA" koji upućuju na stranicu 404.',
            no: 'Romania lenker til donasjonsdataene til "PDR PARTIDUL DISPORA ROMANA" som peker til en 404-side.',
            uk: "Румунія посилається на дані про пожертвування «PDR PARTIDUL DISPORA ROMANA», які вказують на сторінку 404.",
            fr: 'La Roumanie renvoie aux données de dons de "PDR PARTIDUL DISPORA ROMANA" qui pointent vers une page 404.',
            pt: 'A Romênia aponta para os dados de doações de "PDR PARTIDUL DISPORA ROMANA" com um link que leva a uma página 404.',
            it: 'La Romania collega ai dati sulle donazioni di "PDR PARTIDUL DISPORA ROMANA", ma il link porta a una pagina 404.',
          }}
          status={{
            type: "reported",
            owner: "Departamentul de Control al Finanțării Partidelor",
          }}
          date={"2024-09-29"}
        />
        <FunFact
          id="sec-germany-date-format"
          t={tFun}
          locale={locale}
          title={{
            en: "Changed date format for new donations in Germany",
            de: "Geändertes Datumsformat für neue Spenden in Deutschland",
            et: "Muudetud kuupäeva formaat uute annetuste puhul Saksamaal",
            nl: "Datumnotatie gewijzigd voor nieuwe donaties in Duitsland",
            cs: "Změna formátu data pro nové dary v Německu",
            lv: "Mainīts datumu formāts jauniem ziedojumiem Vācijā",
            hr: "Promijenjen format datuma za nove donacije u Njemačkoj",
            no: "Endret datoformat for nye donasjoner i Tyskland",
            uk: "Змінений формат дати для нових пожертвувань у Німеччині",
            fr: "Format de date modifié pour les nouvelles donations en Allemagne",
            pt: "Formato de data alterado para novas doações na Alemanha",
            it: "Formato della data modificato per le nuove donazioni in Germania",
          }}
          text={{
            en: "The Bundestag has changed the date format for new donations. The month was written out for the newly added donations. This change was later corrected.",
            de: "Der Bundestag hat das Datumsformat für neue Spenden geändert. Bei den neu hinzugekommenen Spenden wurde der Monat ausgeschrieben. Diese Änderung wurde später korrigiert.",
            et: "Bundestag on muutnud uute annetuste kuupäevaformaati. Kuu kirjutati välja uute lisatud annetuste puhul. See muudatus parandati hiljem.",
            nl: "De Bondsdag heeft de datumnotatie voor nieuwe donaties gewijzigd. De maand werd uitgeschreven voor de nieuw toegevoegde donaties. Deze wijziging is later gecorrigeerd.",
            cs: "Spolkový sněm změnil formát data pro nové dary. U nově přidaných darů byl vypsán měsíc. Tato změna byla později opravena.",
            lv: "Bundestāgs ir mainījis datumu formātu jauniem ziedojumiem. Jaunizveidotajiem ziedojumiem tika izrakstīts mēnesis. Vēlāk šī izmaiņa tika labota.",
            hr: "Bundestag je promijenio format datuma za nove donacije. Mjesec je ispisan za novododane donacije. Ta je promjena kasnije ispravljena.",
            no: "Bundestag har endret datoformatet for nye donasjoner. Måneden ble skrevet ut for de nylig tilføyde donasjonene. Denne endringen ble senere korrigert.",
            uk: "Бундестаг змінив формат дати для нових пожертвувань. Для нещодавно доданих пожертвувань розписано місяць. Пізніше ця зміна була виправлена.",
            fr: "Le Bundestag a changé le format de date pour les nouvelles donations. Le mois était écrit pour les nouvelles donations ajoutées. Ce changement a été corrigé plus tard.",
            pt: "O Bundestag alterou o formato de data para novas doações. O mês passou a ser escrito por extenso nas novas doações adicionadas. Essa mudança foi corrigida posteriormente.",
            it: "Il Bundestag ha modificato il formato della data per le nuove donazioni, scrivendo il mese per esteso nelle righe appena aggiunte. La modifica è stata poi corretta.",
          }}
          date={"2024-04-04"}
        >
          <span className="font-black text-red-800">3. April 2024</span>
          <br />
          <span className="font-black text-green-800">03.04.2024</span>
        </FunFact>
        <FunFact
          id="sec-germany-frankfurt-zipcode"
          t={tFun}
          locale={locale}
          title={{
            en: "Germany had a typo in one of its zipcode for Frankfurt",
            de: "Deutschland hatte einen Tippfehler in einer seiner Postleitzahlen für Frankfurt",
            et: "Saksamaal oli ühes Frankfurdi postiindeksis trükiviga",
            nl: "Duitsland had een typfout in een van zijn postcodes voor Frankfurt",
            cs: "Německo mělo překlep v jednom z poštovních směrovacích čísel pro Frankfurt.",
            lv: "Vācijā vienā no Frankfurtes pasta indeksiem bija pārrakstīšanās kļūda.",
            hr: "Njemačka je imala tipfeler u jednom od svojih poštanskih brojeva za Frankfurt",
            no: "Tyskland hadde en skrivefeil i en av postnumrene sine for Frankfurt",
            uk: "У Німеччині була друкарська помилка в одному з поштових індексів Франкфурта",
            fr: "L'Allemagne avait une faute de frappe dans l'un de ses codes postaux pour Francfort",
            pt: "A Alemanha teve um erro de digitação em um código postal de Frankfurt",
            it: "La Germania aveva un errore di battitura in un codice postale di Francoforte",
          }}
          text={{
            en: `One donation in 2021 had "0329" as its zip for Frankfurt, which is incorrect as it should be "60329".`,
            de: "Bei einer Spende im Jahr 2021 war als Postleitzahl für Frankfurt „0329“ angegeben, was nicht korrekt ist, da die Postleitzahl „60329“ lauten müsste.",
            et: "Ühel annetusel aastal 2021 oli Frankfurdi postiindeksiks „0329“, mis on vale, kuna see peaks olema „60329“.",
            nl: "Een donatie in 2021 had “0329” als postcode voor Frankfurt, wat onjuist is omdat het “60329” zou moeten zijn.",
            cs: "U jednoho příspěvku v roce 2021 bylo jako poštovní směrovací číslo pro Frankfurt uvedeno „0329“, což není správně, protože by mělo být „60329“.",
            lv: "Vienā 2021. gada ziedojumā kā Frankfurtes pasta indekss bija norādīts “0329”, kas ir nepareizi, jo tam vajadzētu būt “60329”.",
            hr: 'Jedna donacija 2021. imala je "0329" kao poštanski broj za Frankfurt, što je netočno jer bi trebalo biti "60329".',
            no: 'En donasjon i 2021 hadde "0329" som postnummer for Frankfurt, noe som er feil da det skulle vært "60329".',
            uk: "Одне пожертвування в 2021 році мало «0329» у якості поштового індексу Франкфурта, що є неправильним, оскільки має бути «60329».",
            fr: 'Une donation en 2021 avait "0329" comme code postal pour Francfort, ce qui est incorrect car il devrait être "60329".',
            pt: 'Uma doação em 2021 tinha "0329" como código postal de Frankfurt, o que está incorreto, pois deveria ser "60329".',
            it: 'Una donazione del 2021 aveva "0329" come codice postale di Francoforte, un valore errato poiché dovrebbe essere "60329".',
          }}
          status={{
            type: "fixed",
            owner: "Bundestag",
          }}
          date={"2024-02-23"}
        >
          Deutsche Vermögensberatung AG
          <br />
          Wilhelm-Leuschner-Straße 24
          <br />
          <span className="font-black text-red-800">0329</span> Frankfurt am
          Main
        </FunFact>
        <FunFact
          id="sec-austria-macintosh-encoding"
          t={tFun}
          locale={locale}
          title={{
            en: "The Austrian party donation document for 2022 randomly uses macintosh file encoding",
            de: "Das österreichische Parteispendenpapier für 2022 verwendet zufällig die Macintosh-Dateikodierung",
            et: "Austria partei 2022. aasta annetusdokument kasutab juhuslikult macintosh-faili kodeeringut",
            nl: "Het donatiedocument van de Oostenrijkse partij voor 2022 gebruikt willekeurig macintosh-bestandscodering",
            cs: "Dokument rakouské strany o dotacích na rok 2022 namátkou používá kódování souborů Macintosh.",
            lv: "Austrijas partijas ziedojumu dokumentā 2022. gadam izlases veidā tiek izmantota macintosh failu kodēšana",
            hr: "Dokument o donaciji austrijske stranke za 2022. nasumično koristi kodiranje datoteka za Macintosh",
            no: "Det østerrikske partiets donasjonsdokument for 2022 bruker tilfeldig macintosh-fil-koding",
            uk: "Австрійський документ про пожертвування партій за 2022 рік випадково використовує кодування файлів Macintosh",
            fr: "Le document de don de parti autrichien pour 2022 utilise aléatoirement l'encodage de fichier macintosh",
            pt: "O documento de doações partidárias da Áustria de 2022 usa aleatoriamente a codificação Macintosh",
            it: "Il documento austriaco sulle donazioni ai partiti del 2022 usa casualmente la codifica Macintosh",
          }}
          text={{
            en: `All csv files from Austria use utf8 encoding except the one from 2022 which uses Apple Macintosh encoding.`,
            de: "Alle csv-Dateien aus Österreich verwenden utf8-Kodierung, mit Ausnahme derjenigen aus dem Jahr 2022, die Apple Macintosh-Kodierung verwendet.",
            et: "Kõik Austriast pärit csv-failid kasutavad utf8-kodeeringut, välja arvatud 2022. aasta fail, mis kasutab Apple Macintoshi kodeeringut.",
            nl: "Alle csv-bestanden uit Oostenrijk gebruiken utf8 codering, behalve die uit 2022 die Apple Macintosh codering gebruikt.",
            cs: "Všechny soubory csv z Rakouska používají kódování utf8 s výjimkou souboru z roku 2022, který používá kódování Apple Macintosh.",
            lv: "Visos Austrijas csv failos tiek izmantota utf8 kodēšana, izņemot 2022. gada failu, kurā izmantota Apple Macintosh kodēšana.",
            hr: "Sve csv datoteke iz Austrije koriste utf8 kodiranje osim one iz 2022. koja koristi Apple Macintosh kodiranje.",
            no: "Alle csv-filer fra Østerrike bruker utf8-koding bortsett fra den fra 2022 som bruker Apple Macintosh-koding.",
            uk: "Усі csv-файли з Австрії використовують кодування utf8, за винятком файлу 2022 року, який використовує кодування Apple Macintosh.",
            fr: "Tous les fichiers csv d'Autriche utilisent l'encodage utf8, sauf celui de 2022 qui utilise l'encodage Apple Macintosh.",
            pt: "Todos os arquivos CSV da Áustria usam codificação UTF-8, exceto o de 2022, que usa codificação Apple Macintosh.",
            it: "Tutti i file CSV dell'Austria usano la codifica UTF-8, tranne quello del 2022 che utilizza la codifica Apple Macintosh.",
          }}
          date={"2024-02-06"}
        >
          Zu ver<span className="font-black text-red-800">�</span>
          ffentlichen;;;;;;
        </FunFact>
      </ArticleWithToc>
    </SiteShell>
  );
}
