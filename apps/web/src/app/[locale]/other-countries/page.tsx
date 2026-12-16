import type { AddressCountryCode } from "@donationwatch/core/types/country";
import type { Metadata } from "next";

import { CONTACT_MAIL } from "@donationwatch/core/utils/config";
import { LOCALES } from "@donationwatch/core/utils/locales";
import { isValidLocale } from "@donationwatch/core/utils/validate";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import {
  Article,
  ArticleHeader,
  ArticleLead,
  ArticleSection,
  ArticleTitle,
} from "@/components/layout/article";
import { SiteShell } from "@/components/layout/site-shell";
import { TextAnchor } from "@/components/text-link";
import { generateAlternates } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

export const dynamicParams = false;

export async function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

const enum CountryNote {
  PDF_ONLY = "pdf",
  GERMANY = "germany",
}

const componentTranslations = {
  en: {
    p0: `We aim to integrate donation data for all countries where the data is available in a machine-readable format.
Most formats work for us, including JSON, CSV, HTML tables, and XML.
The main obstacle is PDF, which often contains scanned images rather than extractable text.
Converting these PDFs into structured data typically requires substantial manual effort.`,
    h1: `Countries we currently don't track`,
    p1: `We currently do not track some countries because their published data cannot be reliably parsed due to format limitations.
Based on our initial review, Slovenia and Bosnia and Herzegovina may be easier to integrate because their PDFs appear relatively well structured.`,
    p2: `We’re continuously expanding our coverage. If you know of additional countries that publish political donation data in any form, please contact us and share a link or source. An informed list of countries (even when the data is only available as PDFs or on web pages) is helpful both for us to prioritize future integrations and for anyone interested in finding and comparing this information across countries:`,
    notes: {
      [CountryNote.PDF_ONLY]: "PDF files only",
      [CountryNote.GERMANY]:
        "Donations between 10k and 35k are published as PDF scans",
    },
    table: {
      country: "Country",
      notes: "Notes",
      source: "Source",
    },
  },
  de: {
    p0: `Wir möchten Spenden-Daten für alle Länder integrieren, in denen die Daten in einem maschinenlesbaren Format verfügbar sind.
Die meisten Formate funktionieren für uns, darunter JSON, CSV, HTML-Tabellen und XML.
Das größte Hindernis sind PDFs, die häufig gescannte Bilder statt extrahierbarem Text enthalten.
Die Umwandlung dieser PDFs in strukturierte Daten erfordert in der Regel erheblichen manuellen Aufwand.`,
    h1: `Länder, die wir derzeit nicht verfolgen`,
    p1: `Einige Länder verfolgen wir derzeit nicht, weil sich ihre veröffentlichten Daten aufgrund von Formatbeschränkungen nicht zuverlässig parsen lassen.
Basierend auf unserer ersten Prüfung könnten Slowenien sowie Bosnien und Herzegowina leichter zu integrieren sein, da ihre PDFs relativ gut strukturiert wirken.`,
    p2: `Wir erweitern unsere Abdeckung kontinuierlich. Wenn Sie von weiteren Ländern wissen, die politische Spendendaten in irgendeiner Form veröffentlichen, kontaktieren Sie uns bitte und teilen Sie einen Link oder eine Quelle. Eine gut informierte Länderliste (auch wenn die Daten nur als PDFs oder auf Webseiten verfügbar sind) hilft uns sowohl dabei, zukünftige Integrationen zu priorisieren, als auch allen, die daran interessiert sind, diese Informationen länderübergreifend zu finden und zu vergleichen:`,
    notes: {
      [CountryNote.PDF_ONLY]: "Nur PDF-Dateien",
      [CountryNote.GERMANY]:
        "Spenden zwischen 10k und 35k werden als eingescannte PDFs veröffentlicht",
    },
    table: {
      country: "Land",
      notes: "Hinweise",
      source: "Quelle",
    },
  },
  cs: {
    p0: `Naším cílem je integrovat data o darech pro všechny země, kde jsou data dostupná ve strojově čitelném formátu.
Většina formátů nám vyhovuje, včetně JSON, CSV, HTML tabulek a XML.
Hlavní překážkou jsou PDF, která často obsahují naskenované obrázky místo extrahovatelného textu.
Převod těchto PDF do strukturovaných dat obvykle vyžaduje značné množství ruční práce.`,
    h1: `Země, které aktuálně nesledujeme`,
    p1: `Některé země v současnosti nesledujeme, protože jejich publikovaná data nelze kvůli omezením formátu spolehlivě parsovat.
Na základě naší úvodní kontroly se zdá, že Slovinsko a Bosna a Hercegovina mohou být jednodušší k integraci, protože jejich PDF vypadají relativně dobře strukturovaná.`,
    p2: `Naše pokrytí průběžně rozšiřujeme. Pokud víte o dalších zemích, které v jakékoli formě zveřejňují údaje o politických darech, kontaktujte nás prosím a sdílejte odkaz nebo zdroj. Informovaný seznam zemí (i když jsou data dostupná pouze jako PDF nebo na webových stránkách) je užitečný jak pro nás při určování priorit budoucích integrací, tak pro každého, kdo má zájem tyto informace napříč zeměmi vyhledávat a porovnávat:`,
    notes: {
      [CountryNote.PDF_ONLY]: "Pouze soubory PDF",
      [CountryNote.GERMANY]:
        "Donace mezi 10k a 35k jsou zveřejňovány jako naskenované PDF",
    },
    table: {
      country: "Země",
      notes: "Poznámky",
      source: "Zdroj",
    },
  },
  nl: {
    p0: `We willen donatiegegevens integreren voor alle landen waar de gegevens beschikbaar zijn in een machineleesbaar formaat.
De meeste formaten werken voor ons, waaronder JSON, CSV, HTML-tabellen en XML.
Het grootste obstakel is PDF, dat vaak gescande afbeeldingen bevat in plaats van extraheerbare tekst.
Het omzetten van deze PDF's naar gestructureerde data vereist doorgaans aanzienlijke handmatige inspanning.`,
    h1: `Landen die we momenteel niet volgen`,
    p1: `We volgen sommige landen momenteel niet, omdat hun gepubliceerde data door formaatbeperkingen niet betrouwbaar te parseren is.
Op basis van onze eerste beoordeling lijken Slovenië en Bosnië en Herzegovina mogelijk eenvoudiger te integreren, omdat hun PDF's relatief goed gestructureerd lijken.`,
    p2: `We breiden onze dekking voortdurend uit. Als je weet van aanvullende landen die in welke vorm dan ook gegevens over politieke donaties publiceren, neem dan contact met ons op en deel een link of bron. Een goed onderbouwde landenlijst (ook wanneer de gegevens alleen beschikbaar zijn als pdf’s of op webpagina’s) helpt ons zowel om toekomstige integraties te prioriteren als iedereen die geïnteresseerd is in het vinden en vergelijken van deze informatie tussen landen:`,
    notes: {
      [CountryNote.PDF_ONLY]: "Alleen PDF-bestanden",
      [CountryNote.GERMANY]:
        "Donaties tussen 10k en 35k worden gepubliceerd als gescande PDF's",
    },
    table: {
      country: "Land",
      notes: "Opmerkingen",
      source: "Bron",
    },
  },
  lv: {
    p0: `Mūsu mērķis ir integrēt ziedojumu datus visām valstīm, kur šie dati ir pieejami mašīnlasāmā formātā.
Lielākā daļa formātu mums der, tostarp JSON, CSV, HTML tabulas un XML.
Galvenais šķērslis ir PDF, kuros bieži ir ieskenēti attēli, nevis izvelkams teksts.
Šo PDF pārveidošana strukturētos datos parasti prasa ievērojamu manuālu darbu.`,
    h1: `Valstis, kuras pašlaik neizsekojam`,
    p1: `Pašlaik mēs neizsekojam dažas valstis, jo to publicētos datus formāta ierobežojumu dēļ nevar uzticami parsēt.
Balstoties uz mūsu sākotnējo izvērtējumu, Slovēniju un Bosniju un Hercegovinu varētu būt vieglāk integrēt, jo to PDF šķiet salīdzinoši labi strukturēti.`,
    p2: `Mēs nepārtraukti paplašinām mūsu pārklājumu. Ja zināt par papildu valstīm, kas jebkādā formā publicē politisko ziedojumu datus, lūdzu, sazinieties ar mums un kopīgojiet saiti vai avotu. Labi informēts valstu saraksts (pat ja dati ir pieejami tikai PDF formātā vai tīmekļa lapās) ir noderīgs gan mums, lai noteiktu prioritātes turpmākajām integrācijām, gan ikvienam, kurš vēlas atrast un salīdzināt šo informāciju starp valstīm:`,
    notes: {
      [CountryNote.PDF_ONLY]: "Tikai PDF faili",
      [CountryNote.GERMANY]:
        "Ziedojumi no 10k līdz 35k tiek publicēti kā ieskenēti PDF",
    },
    table: {
      country: "Valsts",
      notes: "Piezīmes",
      source: "Avots",
    },
  },
  et: {
    p0: `Meie eesmärk on integreerida annetuste andmed kõigi riikide kohta, kus andmed on masinloetavas vormingus kättesaadavad.
Enamik vorminguid sobib meile, sh JSON, CSV, HTML-tabelid ja XML.
Peamine takistus on PDF, mis sisaldab sageli skaneeritud pilte, mitte väljavõetavat teksti.
Nende PDF-ide teisendamine struktureeritud andmeteks nõuab tavaliselt märkimisväärset käsitsi tööd.`,
    h1: `Riigid, mida me praegu ei jälgi`,
    p1: `Praegu me ei jälgi mõningaid riike, sest nende avaldatud andmeid ei saa vormingupiirangute tõttu usaldusväärselt parsida.
Meie esialgse ülevaatuse põhjal võivad Sloveenia ning Bosnia ja Hertsegoviina olla lihtsamini integreeritavad, sest nende PDF-id näivad olevat suhteliselt hästi struktureeritud.`,
    p2: `Laiendame oma katvust pidevalt. Kui teate täiendavaid riike, mis avaldavad poliitiliste annetuste andmeid mis tahes kujul, võtke palun meiega ühendust ning jagage linki või allikat. Hästi informeeritud riikide loend (isegi siis, kui andmed on kättesaadavad ainult PDF-idena või veebilehtedel) on abiks nii meil tulevaste integratsioonide prioriseerimisel kui ka kõigile, kes soovivad seda teavet riikide lõikes leida ja võrrelda:`,
    notes: {
      [CountryNote.PDF_ONLY]: "Ainult PDF-failid",
      [CountryNote.GERMANY]:
        "10k–35k vahemikus annetused avaldatakse skaneeritud PDF-idena",
    },
    table: {
      country: "Riik",
      notes: "Märkused",
      source: "Allikas",
    },
  },
  hr: {
    p0: `Cilj nam je integrirati podatke o donacijama za sve zemlje u kojima su podaci dostupni u strojno čitljivom formatu.
Većina formata nam odgovara, uključujući JSON, CSV, HTML tablice i XML.
Glavna prepreka je PDF, koji često sadrži skenirane slike umjesto teksta koji se može izvući.
Pretvaranje tih PDF-ova u strukturirane podatke obično zahtijeva znatan ručni napor.`,
    h1: `Zemlje koje trenutačno ne pratimo`,
    p1: `Trenutačno ne pratimo neke zemlje jer se njihovi objavljeni podaci zbog ograničenja formata ne mogu pouzdano parsirati.
Na temelju našeg početnog pregleda, Sloveniju te Bosnu i Hercegovinu možda je lakše integrirati jer njihovi PDF-ovi djeluju relativno dobro strukturirani.`,
    p2: `Kontinuirano proširujemo našu pokrivenost. Ako znate za dodatne zemlje koje u bilo kojem obliku objavljuju podatke o političkim donacijama, kontaktirajte nas i podijelite poveznicu ili izvor. Dobro informiran popis zemalja (čak i kada su podaci dostupni samo kao PDF-ovi ili na web-stranicama) koristan je i nama za određivanje prioriteta budućih integracija i svima koji su zainteresirani pronaći i usporediti te informacije među zemljama:`,
    notes: {
      [CountryNote.PDF_ONLY]: "Samo PDF datoteke",
      [CountryNote.GERMANY]:
        "Donacije između 10k i 35k objavljuju se kao skenirani PDF-ovi",
    },
    table: {
      country: "Zemlja",
      notes: "Napomene",
      source: "Izvor",
    },
  },
  no: {
    p0: `Vi har som mål å integrere donasjonsdata for alle land der dataene er tilgjengelige i et maskinlesbart format.
De fleste formater fungerer for oss, inkludert JSON, CSV, HTML-tabeller og XML.
Den største hindringen er PDF, som ofte inneholder skannede bilder i stedet for tekst som kan hentes ut.
Å konvertere disse PDF-ene til strukturerte data krever vanligvis betydelig manuelt arbeid.`,
    h1: `Land vi for øyeblikket ikke sporer`,
    p1: `Vi sporer for øyeblikket ikke enkelte land fordi de publiserte dataene deres ikke kan parses pålitelig på grunn av formatbegrensninger.
Basert på vår innledende gjennomgang kan Slovenia og Bosnia-Hercegovina være enklere å integrere, fordi PDF-ene deres ser ut til å være relativt godt strukturerte.`,
    p2: `Vi utvider dekningen vår kontinuerlig. Hvis du kjenner til flere land som publiserer data om politiske donasjoner i en eller annen form, ta kontakt med oss og del en lenke eller kilde. En oppdatert liste over land (selv når dataene bare er tilgjengelige som PDF-er eller på nettsider) er nyttig både for oss når vi prioriterer fremtidige integrasjoner, og for alle som er interessert i å finne og sammenligne denne informasjonen på tvers av land:`,
    notes: {
      [CountryNote.PDF_ONLY]: "Kun PDF-filer",
      [CountryNote.GERMANY]:
        "Donasjoner mellom 10k og 35k publiseres som skannede PDF-er",
    },
    table: {
      country: "Land",
      notes: "Merknader",
      source: "Kilde",
    },
  },
  uk: {
    p0: `Ми прагнемо інтегрувати дані про пожертвування для всіх країн, де ці дані доступні в машинозчитуваному форматі.
Більшість форматів працюють для нас, включаючи JSON, CSV, HTML-таблиці та XML.
Головною перешкодою є PDF, який часто містить відскановані зображення замість тексту, який можна витягти.
Перетворення цих PDF-файлів у структуровані дані зазвичай вимагає значних ручних зусиль.`,
    h1: `Країни, які ми наразі не відстежуємо`,
    p1: `Наразі ми не відстежуємо деякі країни через те, що їхні опубліковані дані неможливо надійно проаналізувати через обмеження формату.
На основі нашого початкового огляду, Словенію та Боснію і Герцеговину може бути легше інтегрувати, оскільки їхні PDF-файли здаються відносно добре структурованими.`,
    p2: `Ми постійно розширюємо наше охоплення. Якщо ви знаєте про додаткові країни, які публікують дані про політичні пожертвування в будь-якій формі, будь ласка, зв'яжіться з нами та поділіться посиланням або джерелом. Інформований список країн (навіть якщо дані доступні лише у форматі PDF або на веб-сторінках) корисний як для нас для визначення пріоритетів майбутніх інтеграцій, так і для всіх, хто зацікавлений у пошуку та порівнянні цієї інформації в різних країнах:`,
    notes: {
      [CountryNote.PDF_ONLY]: "Лише PDF-файли",
      [CountryNote.GERMANY]:
        "Пожертвування від 10 тисяч до 35 тисяч публікуються у вигляді відсканованих PDF-файлів",
    },
    table: {
      country: "Країна",
      notes: "Примітки",
      source: "Джерело",
    },
  },
  fr: {
    p0: `Notre objectif est d'intégrer les données de dons pour tous les pays où elles sont disponibles dans un format exploitable par machine.
La plupart des formats nous conviennent, notamment le JSON, le CSV, les tableaux HTML et l'XML.
L'obstacle majeur reste le PDF, qui contient souvent des images numérisées plutôt que du texte extractible.
La conversion de ces PDF en données structurées nécessite généralement un effort manuel substantiel.`,
    h1: `Pays que nous ne suivons pas actuellement`,
    p1: `Nous ne suivons pas encore certains pays car leurs données publiées ne peuvent pas être analysées de manière fiable en raison de limitations de format.
Selon notre analyse initiale, la Slovénie et la Bosnie-Herzégovine pourraient être plus faciles à intégrer car leurs PDF semblent relativement bien structurés.`,
    p2: `Nous élargissons continuellement notre couverture. Si vous avez connaissance d'autres pays publiant des données de financement politique, quel que soit le format, n'hésitez pas à nous contacter pour partager un lien ou une source. Une liste documentée de pays (même si les données ne sont disponibles qu'en PDF ou sur des pages web) nous aide à prioriser nos futures intégrations et s'avère utile pour toute personne souhaitant comparer ces informations à l'échelle internationale :`,
    notes: {
      [CountryNote.PDF_ONLY]: "Fichiers PDF uniquement",
      [CountryNote.GERMANY]:
        "Les dons compris entre 10 000 et 35 000 € sont publiés sous forme de scans PDF",
    },
    table: {
      country: "Pays",
      notes: "Notes",
      source: "Source",
    },
  },
  pt: {
    p0: `Nosso objetivo é integrar dados de doações de todos os países em que esses dados estejam disponíveis em formato legível por máquina.
A maioria dos formatos funciona para nós, incluindo JSON, CSV, tabelas HTML e XML.
O principal obstáculo é o PDF, que frequentemente contém imagens digitalizadas em vez de texto extraível.
Converter esses PDFs em dados estruturados geralmente exige um esforço manual considerável.`,
    h1: `Países que atualmente não acompanhamos`,
    p1: `Atualmente não acompanhamos alguns países porque seus dados publicados não podem ser processados de forma confiável devido a limitações de formato.
Com base na nossa análise inicial, a Eslovênia e a Bósnia e Herzegovina podem ser mais fáceis de integrar, pois seus PDFs parecem relativamente bem estruturados.`,
    p2: `Estamos expandindo continuamente nossa cobertura. Se você conhece outros países que publicam dados de doações políticas em qualquer formato, entre em contato conosco e compartilhe um link ou uma fonte. Uma lista atualizada de países (mesmo quando os dados estão disponíveis apenas em PDF ou em páginas web) ajuda tanto a priorizar futuras integrações quanto qualquer pessoa interessada em encontrar e comparar essas informações entre países:`,
    notes: {
      [CountryNote.PDF_ONLY]: "Apenas arquivos PDF",
      [CountryNote.GERMANY]:
        "Doações entre 10 mil e 35 mil são publicadas como PDFs digitalizados",
    },
    table: {
      country: "País",
      notes: "Observações",
      source: "Fonte",
    },
  },
  it: {
    p0: `Il nostro obiettivo è integrare i dati sulle donazioni di tutti i paesi in cui tali dati sono disponibili in un formato leggibile da macchina.
La maggior parte dei formati funziona per noi, inclusi JSON, CSV, tabelle HTML e XML.
L'ostacolo principale è il PDF, che spesso contiene immagini scansionate anziché testo estraibile.
Convertire questi PDF in dati strutturati richiede in genere un notevole lavoro manuale.`,
    h1: `Paesi che attualmente non monitoriamo`,
    p1: `Attualmente non monitoriamo alcuni paesi perché i loro dati pubblicati non possono essere elaborati in modo affidabile a causa dei limiti di formato.
In base alla nostra valutazione iniziale, Slovenia e Bosnia ed Erzegovina potrebbero essere più facili da integrare, poiché i loro PDF appaiono relativamente ben strutturati.`,
    p2: `Espandiamo continuamente la nostra copertura. Se conosci altri paesi che pubblicano dati sulle donazioni politiche in qualsiasi forma, contattaci e condividi un link o una fonte. Un elenco informato di paesi (anche quando i dati sono disponibili solo in PDF o su pagine web) è utile sia a noi per stabilire le priorità delle future integrazioni sia a chiunque sia interessato a trovare e confrontare queste informazioni tra paesi:`,
    notes: {
      [CountryNote.PDF_ONLY]: "Solo file PDF",
      [CountryNote.GERMANY]:
        "Le donazioni tra 10.000 e 35.000 € sono pubblicate come scansioni PDF",
    },
    table: {
      country: "Paese",
      notes: "Note",
      source: "Fonte",
    },
  },
} as const;

const sources: {
  country: AddressCountryCode;
  note: CountryNote;
  source: { name: string; url: string };
}[] = [
  {
    country: "DE",
    note: CountryNote.GERMANY,
    source: {
      name: "Bundestag",
      url: "https://www.bundestag.de/parlament/praesidium/parteienfinanzierung/rechenschaftsberichte",
    },
  },
  {
    country: "NZ",
    note: CountryNote.PDF_ONLY,
    source: {
      name: "Electoral Commission",
      url: "https://elections.nz/democracy-in-nz/political-parties-in-new-zealand/party-donations-and-loans-by-year/",
    },
  },
  {
    country: "IT",
    note: CountryNote.PDF_ONLY,
    source: {
      name: "PARLAMENTO ITALIANO",
      url: "https://parlamento18.camera.it/199",
    },
  },
  {
    country: "RO",
    note: CountryNote.PDF_ONLY,
    source: {
      name: "Autoritatea Electorală Permanentă",
      url: "https://finantarepartide.ro/partidul-pro-romania-pro-romania/",
    },
  },
  {
    country: "GR",
    note: CountryNote.PDF_ONLY,
    source: {
      name: "Βουλή των Ελλήνων",
      url: "https://epitropielegxou.parliament.gr/%CE%9F%CE%B9%CE%BA%CE%BF%CE%BD%CE%BF%CE%BC%CE%B9%CE%BA%CE%AC-%CE%A3%CF%84%CE%BF%CE%B9%CF%87%CE%B5%CE%AF%CE%B1/%CE%9A%CE%BF%CE%BC%CE%BC%CE%AC%CF%84%CF%89%CE%BD/%CE%A0%CF%81%CE%BF%CF%8B%CF%80%CE%BF%CE%BB%CE%BF%CE%B3%CE%B9%CF%83%CE%BC%CE%BF%CE%AF-%CE%91%CF%80%CE%BF%CE%BB%CE%BF%CE%B3%CE%B9%CF%83%CE%BC%CE%BF%CE%AF-%CE%99%CF%83%CE%BF%CE%BB%CE%BF%CE%B3%CE%B9%CF%83%CE%BC%CE%BF%CE%AF",
    },
  },
  {
    country: "BA",
    note: CountryNote.PDF_ONLY,
    source: {
      name: "Izbori u Bosni i Hercegovini",
      url: "https://www.izbori.ba/Default.aspx?CategoryID=60&Lang=3&Mod=4",
    },
  },
  {
    country: "SI",
    note: CountryNote.PDF_ONLY,
    source: {
      name: "AJPES",
      url: "https://www.ajpes.si/jolp/default.asp",
    },
  },
];

export async function generateMetadata(
  props: PageProps<"/[locale]/other-countries">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFoundMetadata;
  setRequestLocale(params.locale);

  const tOtherCountries = await getTranslations({
    locale: params.locale,
    namespace: "other_countries",
  });

  return {
    title: `${tOtherCountries("title")} | DonationWatch`,
    description: componentTranslations[params.locale].p0,
    alternates: generateAlternates("other-countries"),
  };
}

export default async function Page(
  props: PageProps<"/[locale]/other-countries">,
) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  setRequestLocale(params.locale);

  const { locale } = params;

  const pageTranslations = componentTranslations[locale];
  const [tOtherCountries, tCountries] = await Promise.all([
    getTranslations({ locale, namespace: "other_countries" }),
    getTranslations({ locale, namespace: "countries" }),
  ]);

  return (
    <SiteShell locale={locale}>
      <Article>
        <ArticleHeader>
          <ArticleTitle>{tOtherCountries("title")}</ArticleTitle>
          <ArticleLead>
            <p>{pageTranslations.p0}</p>
          </ArticleLead>
        </ArticleHeader>
        <ArticleSection
          id="sec-untracked-countries"
          title={pageTranslations.h1}
        >
          <p>{pageTranslations.p1}</p>

          <div className="prose dark:prose-invert w-full max-w-full pt-2">
            <table>
              <thead>
                <tr>
                  <th>{pageTranslations.table.country}</th>
                  <th>{pageTranslations.table.notes}</th>
                  <th>{pageTranslations.table.source}</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((source) => (
                  <tr key={source.country}>
                    <td>{tCountries(source.country)}</td>
                    <td>{pageTranslations.notes[source.note]}</td>
                    <td>
                      <a
                        href={source.source.url}
                        rel="nofollow noopener noreferrer"
                        target="_blank"
                      >
                        {source.source.name}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p>{pageTranslations.p2}</p>

          <TextAnchor href={`mailto:${CONTACT_MAIL}`} className="inline-block">
            {CONTACT_MAIL}
          </TextAnchor>
        </ArticleSection>
      </Article>
    </SiteShell>
  );
}
