"""Donor kind of an annual-list row: legal entity or natural person.

Only natural persons can be party members (§ 2 PartG), so a legal entity's annual total is donations only.
The rule is strict: a row is a legal entity only if its name has a legal form or an organization word.
A missed company stays a person (published later with the mixed type); a person must never become a company.
"""

import re

# Legal forms (case-sensitive, they are abbreviations).
LEGAL_FORM = re.compile(r"""(
    \bGmbH\b|\bgGmbH\b|\bmbH\b|\bm\.\s?b\.\s?H\.|\bAG\b|\bSE\b|\bKG\b|\bKGaA\b|\b[oO]HG\b|\bGbR\b|
    \bPartG(mbB)?\b|\bPartGmbH\b|\bPartmbB\b|\bGMBH\b|\bmbB\b|\bUG\b|\beG\b|\bVVaG\b|\bLtd\b\.?|\bLLC\b|\bInc\b\.?|
    \bS\.\s?A\.|\bN\.\s?V\.|\bB\.\s?V\.|\bA/S\b|\bS\.à\s?r\.l\.|\bplc\b|
    \be\.\s?V\b\.?|\be\.\s?G\b\.?|\ba\.\s?G\b\.?|\bKöR\b
)""", re.X)
# Organization words (case-insensitive; also inside compounds like "Grundstücksgesellschaft").
ORG_WORD = re.compile(r"""(
    aktiengesellschaft|kommanditgesellschaft|unternehmergesellschaft|gesellschaft\b|genossenschaft|
    verband\b|vereinigung|verein\b|stiftung|holding|gruppe\b|\bgroup\b|\bbank\b|bankhaus|bankiers|(commerz|volks|raiffeisen|landes|privat|hypovereins|spar|post|genossenschafts|zentral-genossenschafts)bank|sparkasse|versicherung|
    rückversicherung|\bpartei\b|fraktion|gewerkschaft|handwerkskammer|handelskammer|ärztekammer|\bkammer\b|
    akademie|institut\b|werke?\b|industrie|beteiligung|verwaltung|immobilien|\binvest|capital\b|\btrust\b|
    management\b|consulting|logistik|pharma|klinik|kreisverband|landesverband|ortsverband|förderverein|
    freundeskreis|komitee|ministeriet\b|ministerium\b|sydslesvig|rechtsanwälte|steuerberat|wirtschaftsprüf|ingenieure\b|
    \bpartner\b|anlagenbau|baubetreuung|gaststätte|gasthof|brauerei|apotheke\b|autohaus|niederlassung|\bfirma\b|
    \bmunich re\b|\bbmw\b|family office
)""", re.X | re.I)
# A person with a company address ("Christ, Harald c/o Christ & Company Consulting GmbH").
CO = re.compile(r"\bc/o\b", re.I)


def is_legal_entity(name):
    name = name or ""
    if CO.search(name):
        name = CO.split(name)[0]
    return bool(LEGAL_FORM.search(name) or ORG_WORD.search(name))


FIRST_NAME = r"[A-ZÄÖÜ][a-zäöüß]+(?:[ -][A-ZÄÖÜ][a-zäöüß]+)?"
# "Stümpfig Südwestmetall Verband der …, Martin": a surname, then an organization, then ", First".
MERGED_SURNAME_ORG = re.compile(r"^[A-ZÄÖÜ][\w-]+\s+\S.*,\s*" + FIRST_NAME + r"$")
# "Sixt GmbH & Co. Autovermietung KG Sowa, Ursula": an organization, then "Surname, First".
MERGED_ORG_PERSON = re.compile(r"\b(GmbH|AG|KG|SE|e\.\s?V\.?)\s+[A-ZÄÖÜ][\w-]+,\s*" + FIRST_NAME + r"$")
# "de Vries, Kees Deutsche Vermögensberatung AG": "Surname, First", then an organization.
MERGED_PERSON_ORG = re.compile(r"^[^,]+,\s*" + FIRST_NAME + r"\s+.*\b(GmbH|AG|KG|SE|e\.\s?V)\b")
HEADER_NOISE = re.compile(r"Name,\s*Vorname|Vorname\s*/\s*Firma|Erläuterungen|Spenden\s*[–-]\s*Forts|Korrektur|"
                          r"wurde\s+.*veröffentlicht|Spenden über|Zuwendungen über|^\W*$")


def looks_merged(name):
    """Two report rows merged by the parser, or heading text in the name."""
    name = name or ""
    if HEADER_NOISE.search(name):
        return True
    if CO.search(name):
        return False
    if MERGED_ORG_PERSON.search(name):
        return True
    # "Joh. Berenberg, Gossler & Co. KG" is one company name, not a person plus a company.
    if MERGED_PERSON_ORG.search(name) and not re.search(r",\s*\S+\s*&", name):
        return True
    m = MERGED_SURNAME_ORG.match(name)
    if m:
        surname_part = name.rsplit(",", 1)[0]
        head, _, rest = surname_part.partition(" ")
        # A complete company name ends with its legal form ("REMONDIS GmbH & Co. KG, Region Nord").
        complete = re.search(r"(GmbH|mbH|AG|KG|SE|KGaA|e\.\s?V\.?|Kommanditgesellschaft|Aktiengesellschaft)\s*$",
                             surname_part)
        return (bool(rest) and not complete and not ORG_WORD.search(head) and not head.isupper()
                and bool(LEGAL_FORM.search(rest) or ORG_WORD.search(rest)))
    return False
