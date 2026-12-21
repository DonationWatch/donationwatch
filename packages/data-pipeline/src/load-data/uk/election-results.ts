import type { IsoDate } from "@donationwatch/core/types/brand";
import type {
  CountryElectionResults,
  ElectionRecord,
} from "@donationwatch/core/types/election-results";

import { sharePercent } from "@donationwatch/core/utils/election-results";

const HOUSE_OF_COMMONS_SEATS = 650;

interface PartyCount {
  votes: number;
  seats: number;
  /** Set for parties that formed the government after the election. */
  inGovernment?: true;
}

/**
 * Builds one election record from the raw counts, so each total is typed once
 * and all shares are derived from it.
 */
const generalElection = (
  date: IsoDate,
  totalVotes: number,
  parties: Record<string, PartyCount>,
): ElectionRecord => {
  const year = date.slice(0, 4);
  return {
    date,
    year,
    type: "parliamentary",
    name: `General Election ${year}`,
    totalVotes,
    totalSeats: HOUSE_OF_COMMONS_SEATS,
    results: Object.fromEntries(
      Object.entries(parties).map(([partyId, party]) => [
        partyId,
        {
          votes: party.votes,
          voteShare: sharePercent(party.votes, totalVotes),
          seats: party.seats,
          seatShare: sharePercent(party.seats, HOUSE_OF_COMMONS_SEATS),
          inGovernment: party.inGovernment ?? false,
        },
      ]),
    ),
  };
};

/**
 * Official final UK General Election results published by UK Parliament
 * (party totals and total valid votes from electionresults.parliament.uk).
 *
 * Keyed by the party IDs (`PartyField.Id`) defined in `UkLoader`.
 * Party votes and seats exclude the Speaker and independent MPs, so they do
 * not add up to the total valid votes or to the 650 seats.
 */
export const UK_ELECTION_RESULTS: CountryElectionResults = {
  source: {
    name: "UK Parliament",
    url: "https://electionresults.parliament.uk/",
  },
  elections: [
    generalElection("2010-05-06", 29_687_604, {
      TORIES: { votes: 10_703_654, seats: 306, inGovernment: true },
      LABOUR: { votes: 8_606_517, seats: 258 },
      LIBDEMS: { votes: 6_836_248, seats: 57, inGovernment: true },
      UKIP: { votes: 919_471, seats: 0 },
      BNP: { votes: 564_321, seats: 0 },
      SNP: { votes: 491_386, seats: 6 },
      GPEW: { votes: 265_243, seats: 1 },
      SDLP: { votes: 110_970, seats: 3 },
      SF: { votes: 171_942, seats: 5 },
      DUP: { votes: 168_216, seats: 8 },
      PLAIDCYMRU: { votes: 165_394, seats: 3 },
      // Sum of the 17 Ulster Conservatives and Unionists (UCUNF) candidates.
      // The source lists them without a party.
      UUP: { votes: 102_361, seats: 0 },
      APNI: { votes: 42_762, seats: 1 },
      SCOTGREENS: { votes: 16_827, seats: 0 },
    }),
    generalElection("2015-05-07", 30_697_525, {
      TORIES: { votes: 11_299_609, seats: 330, inGovernment: true },
      LABOUR: { votes: 9_347_273, seats: 232 },
      UKIP: { votes: 3_881_099, seats: 1 },
      LIBDEMS: { votes: 2_415_916, seats: 8 },
      SNP: { votes: 1_454_436, seats: 56 },
      GPEW: { votes: 1_111_603, seats: 1 },
      DUP: { votes: 184_260, seats: 8 },
      PLAIDCYMRU: { votes: 181_704, seats: 3 },
      SF: { votes: 176_232, seats: 4 },
      UUP: { votes: 114_935, seats: 2 },
      SDLP: { votes: 99_809, seats: 3 },
      APNI: { votes: 61_556, seats: 0 },
      SCOTGREENS: { votes: 39_205, seats: 0 },
    }),
    generalElection("2017-06-08", 32_204_184, {
      TORIES: { votes: 13_636_684, seats: 317, inGovernment: true },
      LABOUR: { votes: 12_877_918, seats: 262 },
      LIBDEMS: { votes: 2_371_861, seats: 12 },
      SNP: { votes: 977_568, seats: 35 },
      UKIP: { votes: 594_068, seats: 0 },
      GPEW: { votes: 512_327, seats: 1 },
      DUP: { votes: 292_316, seats: 10 },
      SF: { votes: 238_915, seats: 7 },
      PLAIDCYMRU: { votes: 164_466, seats: 4 },
      SDLP: { votes: 95_419, seats: 0 },
      UUP: { votes: 83_280, seats: 0 },
      APNI: { votes: 64_553, seats: 0 },
      SCOTGREENS: { votes: 5_886, seats: 0 },
    }),
    generalElection("2019-12-12", 32_014_110, {
      TORIES: { votes: 13_966_454, seats: 365, inGovernment: true },
      LABOUR: { votes: 10_269_051, seats: 202 },
      LIBDEMS: { votes: 3_696_419, seats: 11 },
      SNP: { votes: 1_242_380, seats: 48 },
      GPEW: { votes: 835_597, seats: 1 },
      // Contested as The Brexit Party in 2019.
      REFORM: { votes: 644_257, seats: 0 },
      DUP: { votes: 244_128, seats: 8 },
      SF: { votes: 181_853, seats: 7 },
      PLAIDCYMRU: { votes: 153_265, seats: 4 },
      APNI: { votes: 134_115, seats: 1 },
      SDLP: { votes: 118_737, seats: 2 },
      UUP: { votes: 93_123, seats: 0 },
      SCOTGREENS: { votes: 28_122, seats: 0 },
    }),
    generalElection("2024-07-04", 28_809_340, {
      LABOUR: { votes: 9_708_716, seats: 411, inGovernment: true },
      TORIES: { votes: 6_828_925, seats: 121 },
      REFORM: { votes: 4_117_610, seats: 5 },
      LIBDEMS: { votes: 3_519_143, seats: 72 },
      GPEW: { votes: 1_843_124, seats: 4 },
      SNP: { votes: 724_758, seats: 9 },
      SF: { votes: 210_891, seats: 7 },
      PLAIDCYMRU: { votes: 194_811, seats: 4 },
      DUP: { votes: 172_058, seats: 5 },
      APNI: { votes: 117_191, seats: 1 },
      UUP: { votes: 94_779, seats: 1 },
      SCOTGREENS: { votes: 92_685, seats: 0 },
      SDLP: { votes: 86_861, seats: 2 },
      TUV: { votes: 48_685, seats: 1 },
    }),
  ],
};

export const electionResults = UK_ELECTION_RESULTS;
