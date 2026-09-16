/**
 * The Academy curriculum. Lesson text and assessments are authored here (versioned
 * with the app) so every lesson has a stable id, level and review date, and no
 * lesson content is generated or invented at runtime.
 */

import {
  DEFAULT_DEFI,
  DEFAULT_REPORT,
  type DefiSettings,
  type ReportSettings,
} from "@/lib/positions-view-prefs";

export type LessonLevel = "beginner" | "intermediate" | "advanced";

export type QuizQuestion = {
  id: string;
  question: string;
  options: string[];
  /** Index of the correct option. */
  answer: number;
  explanation: string;
};

/**
 * Optional practice setup for a lesson: applying it creates (or reapplies) a
 * saved view so the learner can look at Positions, Discover → DeFi and Reports
 * with exactly the filters the lesson talks about.
 */
export type LessonPractice = {
  /** Short explanation of what the view shows. */
  note: string;
  statusFilter: "all" | "open" | "closed";
  search: string;
  defi: DefiSettings;
  report: ReportSettings;
};

export type Lesson = {
  id: string;
  title: string;
  level: LessonLevel;
  minutes: number;
  summary: string;
  /** Reading sections, in order. */
  sections: { heading: string; body: string }[];
  quiz: QuizQuestion[];
  /** Practice view for this lesson, when one is useful. */
  practice?: LessonPractice;
};

export type Module = {
  id: string;
  title: string;
  description: string;
  lessons: Lesson[];
};

export const CURRICULUM: Module[] = [
  {
    id: "foundations",
    title: "Crypto and market foundations",
    description: "The vocabulary and mechanics you need before looking at any chart or pool.",
    lessons: [
      {
        id: "foundations-assets",
        title: "Assets, pairs and price",
        level: "beginner",
        minutes: 8,
        summary:
          "What a trading pair actually represents, how price is quoted, and why the same asset can show different prices in different places.",
        sections: [
          {
            heading: "A pair is a ratio",
            body: "A pair such as SOL/USDC does not have one universal price. It expresses how much of the quote asset (USDC) the market is currently willing to exchange for one unit of the base asset (SOL). Change the quote asset and the number changes, even though nothing about the base asset changed.",
          },
          {
            heading: "Why venues disagree",
            body: "Each exchange or pool has its own order book or liquidity, so each has its own local price. Differences are normal and usually small; large differences usually mean thin liquidity, a stale feed, or a restriction on moving the asset between venues.",
          },
          {
            heading: "Last price is not the price you get",
            body: "The last traded price is history. What you can actually transact at depends on the size of your order relative to available liquidity. Bigger orders reach deeper, worse-priced liquidity — this is slippage, and it is a cost even when no fee is charged.",
          },
        ],
        quiz: [
          {
            id: "foundations-assets-q1",
            question: "In the pair ETH/USDC, what does the quoted number represent?",
            options: [
              "How much USDC one ETH is currently exchanged for",
              "How much ETH one USDC is worth",
              "The total value of all ETH in existence",
            ],
            answer: 0,
            explanation:
              "The base asset comes first, the quote asset second: the number is the amount of quote asset per one unit of base asset.",
          },
          {
            id: "foundations-assets-q2",
            question: "A large order fills at a worse average price than the last trade. This is:",
            options: ["A failed order", "Slippage", "A protocol fee"],
            answer: 1,
            explanation:
              "Slippage is the gap between the expected price and the achieved average price, caused by consuming deeper liquidity.",
          },
        ],
      },
      {
        id: "foundations-orders",
        title: "Liquidity, spread and depth",
        level: "beginner",
        minutes: 9,
        summary:
          "How to read whether a market can absorb your size before you commit to it.",
        sections: [
          {
            heading: "Spread as a first cost",
            body: "The spread is the distance between the best buy and best sell price. Entering and exiting immediately pays that distance twice. On thin markets the spread alone can exceed any expected gain.",
          },
          {
            heading: "Depth beats headline volume",
            body: "Daily volume can be produced by a handful of large trades or by wash activity. Depth — how much size sits close to the current price — tells you what you can actually do right now.",
          },
          {
            heading: "Exit before entry",
            body: "Ask how you would leave a position before you take it. If exiting requires far more liquidity than exists, position size is the problem, not the asset.",
          },
        ],
        quiz: [
          {
            id: "foundations-orders-q1",
            question: "Which signal best indicates you can transact your size right now?",
            options: ["24h volume", "Market capitalisation", "Depth near the current price"],
            answer: 2,
            explanation:
              "Depth near the current price is the liquidity actually available to your order; volume and market cap are aggregates.",
          },
        ],
      },
    ],
  },
  {
    id: "defi",
    title: "DeFi and DEX mechanics",
    description: "How on-chain markets price assets and where the risks sit.",
    lessons: [
      {
        id: "defi-amm",
        title: "How an AMM prices a swap",
        level: "intermediate",
        minutes: 10,
        summary:
          "Constant-product pools, why price moves as you trade, and what a pool fee actually pays for.",
        sections: [
          {
            heading: "The pool is the counterparty",
            body: "An automated market maker holds reserves of two assets and quotes a price from their ratio. There is no order book and no other trader on the far side: you trade against the reserves, and every trade shifts the ratio and therefore the price.",
          },
          {
            heading: "Price impact is mechanical",
            body: "In a constant-product pool the product of the reserves stays fixed as you swap. Small trades relative to reserves move price slightly; trades that are large relative to reserves move it a lot. Price impact is predictable from pool size, not from sentiment.",
          },
          {
            heading: "Fees compensate providers",
            body: "The swap fee is paid to liquidity providers for holding inventory and bearing the risk that the ratio moves against them. Fees are earned per trade, so fee income depends on volume, not on price direction.",
          },
        ],
        quiz: [
          {
            id: "defi-amm-q1",
            question: "In a constant-product AMM, what causes the quoted price to change?",
            options: [
              "A change in the ratio of the pooled reserves",
              "An oracle update pushed by the protocol",
              "Liquidity providers voting on a new price",
            ],
            answer: 0,
            explanation: "The price is derived from the reserve ratio, so trades that change reserves change price.",
          },
          {
            id: "defi-amm-q2",
            question: "Liquidity provider fee income depends primarily on:",
            options: ["Price going up", "Trading volume through the pool", "The number of tokens listed"],
            answer: 1,
            explanation: "Fees accrue per swap, so volume drives fee income regardless of direction.",
          },
        ],
      },
      {
        id: "defi-il",
        title: "Impermanent loss and ranges",
        level: "advanced",
        minutes: 12,
        summary:
          "Why providing liquidity can underperform simply holding, and what concentrating a range changes.",
        sections: [
          {
            heading: "Divergence, not a bug",
            body: "When the relative price of the two pooled assets diverges, the pool automatically ends up holding more of the weaker asset and less of the stronger one. Compared with holding both assets untouched, that difference is impermanent loss. It becomes permanent when you withdraw at the diverged price.",
          },
          {
            heading: "Fees versus divergence",
            body: "Providing liquidity is a trade between fee income and divergence cost. Stable pairs diverge little and usually earn thin fees; volatile pairs can earn far more fees and diverge far more. Neither is safer in the abstract.",
          },
          {
            heading: "Concentrated ranges cut both ways",
            body: "CLMM and DLMM designs let you place liquidity in a chosen price band. Inside the band your capital works harder and earns a larger share of fees. Outside it you earn nothing and hold a single asset until price returns or you rebalance — and rebalancing has its own costs.",
          },
          {
            heading: "Exit conditions first",
            body: "Decide in advance what price, time or fee level ends the position. A liquidity position without an exit condition is an open-ended bet on a price band you did not choose deliberately.",
          },
        ],
        quiz: [
          {
            id: "defi-il-q1",
            question: "Impermanent loss becomes permanent when:",
            options: [
              "The pool changes its fee tier",
              "You withdraw while the relative price is still diverged",
              "Volume falls to zero",
            ],
            answer: 1,
            explanation: "Withdrawing locks in the current composition, so the divergence is realised.",
          },
          {
            id: "defi-il-q2",
            question: "Your concentrated position falls out of its range. What happens?",
            options: [
              "It keeps earning at the same rate",
              "It stops earning fees and sits in one asset",
              "It is closed automatically at a profit",
            ],
            answer: 1,
            explanation:
              "Out-of-range liquidity is fully converted to one side and earns no fees until price returns or you rebalance.",
          },
        ],
      },
      {
        id: "defi-charts",
        title: "Reading the DeFi charts",
        level: "beginner",
        minutes: 8,
        summary:
          "How to read the price and liquidity charts on Discover → DeFi, including what an empty chart and a data status label mean.",
        sections: [
          {
            heading: "Timeframe changes the story",
            body: "The same pool looks calm over 30 days and violent over 24 hours, or the reverse. Choose the timeframe that matches how long you intend to hold, then check the others before concluding anything.",
          },
          {
            heading: "An empty chart is information",
            body: "In this app a chart never draws a line it cannot source. When no provider is connected the chart frame stays empty and says so. That is deliberate: a flat line would look like a stable market, which would be a fabricated claim.",
          },
          {
            heading: "Status and timestamp before shape",
            body: "Every chart carries a data status — not connected, live, stale or error — and the time of the newest point. Read those two first. A beautiful shape built on stale data is worse than no chart, because it invites confidence.",
          },
          {
            heading: "Price and liquidity together",
            body: "Price alone hides whether anyone could transact at it. Compare the price chart with the liquidity chart: price moving while liquidity falls means the market is getting harder to enter and leave, not easier.",
          },
        ],
        quiz: [
          {
            id: "defi-charts-q1",
            question: "A DeFi chart shows no line and the label “Data source not connected”. This means:",
            options: [
              "The market was completely flat over the period",
              "No provider is connected, so there is nothing to plot",
              "Liquidity fell to zero",
            ],
            answer: 1,
            explanation:
              "Empty means unavailable. A flat line would be a fabricated claim about the market, so it is never drawn.",
          },
          {
            id: "defi-charts-q2",
            question: "Which pair of details should you read before interpreting a chart's shape?",
            options: [
              "Data status and timestamp",
              "Chart colour and axis labels",
              "The number of pools listed",
            ],
            answer: 0,
            explanation:
              "A shape is only meaningful if the underlying data is current and actually connected.",
          },
          {
            id: "defi-charts-q3",
            question: "Price rises while the liquidity chart falls. The market is:",
            options: ["Easier to trade", "Harder to enter and exit", "Unchanged in tradability"],
            answer: 1,
            explanation: "Falling liquidity means less size can transact near the quoted price.",
          },
        ],
      },
      {
        id: "defi-market-data",
        title: "Pool metrics and market data",
        level: "intermediate",
        minutes: 10,
        summary:
          "What liquidity, TVL, volume, fees, APR, pool age and participant counts each tell you — and what a dash means.",
        sections: [
          {
            heading: "A dash is not a zero",
            body: "In the pool metrics block an em dash means no connected source can supply that figure. A zero would be a measurement. Confusing the two is how people conclude a pool has no fees when in fact nothing has been measured.",
          },
          {
            heading: "TVL, liquidity and volume are different",
            body: "TVL is the total value deposited. Usable liquidity is the part sitting close to the current price — in concentrated pools these can differ enormously. Volume is what actually traded through the pool over the timeframe.",
          },
          {
            heading: "APR and APY are projections",
            body: "Pool yield figures are extrapolations from recent fees. They assume volume, price range and your position all stay as they are, which they will not. Treat them as a description of the recent past, never as an expected return.",
          },
          {
            heading: "Age and participants describe fragility",
            body: "A very new pool with few participants can look excellent on fees and collapse on a single withdrawal. Age and participant count say how much of the recent data is likely to survive contact with the next large trade.",
          },
          {
            heading: "Ordering is a question, not an answer",
            body: "Sorting by liquidity, volume, fees or age asks a specific question. Sorting by fees alone reliably surfaces the pools with the greatest divergence risk, so read the other metrics before acting on any ordering.",
          },
        ],
        quiz: [
          {
            id: "defi-market-data-q1",
            question: "A pool metric shows “—”. That means:",
            options: [
              "The measured value is zero",
              "No connected source can supply the figure",
              "The pool is closed",
            ],
            answer: 1,
            explanation: "A dash marks missing data; a zero would be an actual measurement.",
          },
          {
            id: "defi-market-data-q2",
            question: "In a concentrated pool, high TVL guarantees:",
            options: [
              "Deep liquidity at the current price",
              "Nothing about liquidity near the current price",
              "A high APR",
            ],
            answer: 1,
            explanation:
              "Concentrated liquidity may sit in bands far from the current price, so TVL and usable depth diverge.",
          },
          {
            id: "defi-market-data-q3",
            question: "A quoted pool APR should be understood as:",
            options: [
              "A projection from recent fees",
              "A contractual rate",
              "A guaranteed yearly return",
            ],
            answer: 0,
            explanation:
              "It extrapolates recent fee income under assumptions that will change; it is not promised or guaranteed.",
          },
        ],
      },
    ],
  },
  {
    id: "risk",
    title: "Risk management",
    description: "Sizing, drawdown and the risks that are specific to on-chain activity.",
    lessons: [
      {
        id: "risk-sizing",
        title: "Position sizing and drawdown",
        level: "intermediate",
        minutes: 9,
        summary:
          "Why size, not conviction, decides whether a losing sequence is survivable.",
        sections: [
          {
            heading: "Risk per position",
            body: "Decide the maximum loss you accept on a single position as a fixed share of capital, then let that number determine size. Sizing from conviction produces the largest position exactly when you are most likely to be overconfident.",
          },
          {
            heading: "Sequences, not single outcomes",
            body: "Losing runs are normal. What matters is whether the sequence leaves enough capital to keep operating. A drawdown of half your capital requires a hundred per cent gain to return to the starting point.",
          },
          {
            heading: "Correlated positions are one position",
            body: "Several positions exposed to the same asset, network or protocol move together. Count that shared exposure once when you measure risk.",
          },
        ],
        quiz: [
          {
            id: "risk-sizing-q1",
            question: "Recovering from a 50% drawdown requires a gain of:",
            options: ["50%", "75%", "100%"],
            answer: 2,
            explanation: "From half your capital you must double to get back to the starting value.",
          },
          {
            id: "risk-sizing-q2",
            question: "Five positions on the same network and asset should be treated as:",
            options: [
              "Five independent risks",
              "One concentrated exposure",
              "A hedge against each other",
            ],
            answer: 1,
            explanation: "Shared exposure removes the diversification you might assume you have.",
          },
        ],
      },
      {
        id: "risk-onchain",
        title: "Smart-contract and wallet risk",
        level: "beginner",
        minutes: 8,
        summary:
          "The failure modes that have nothing to do with price: contracts, approvals and key custody.",
        sections: [
          {
            heading: "Contract risk is real and unpriced",
            body: "Any pool or protocol can contain a defect, an upgradeable component, or an administrative key. Audits reduce but never remove this risk, and an audit describes a point in time and a specific code version.",
          },
          {
            heading: "Approvals accumulate",
            body: "Granting a contract permission to move your tokens persists until revoked. Review and revoke approvals you no longer use, and prefer limited amounts over unlimited allowances.",
          },
          {
            heading: "Keys stay with you",
            body: "This platform is non-custodial: it never holds your assets or your keys. Anyone with your recovery phrase controls your funds permanently, and no support process can reverse a signed transaction.",
          },
        ],
        quiz: [
          {
            id: "risk-onchain-q1",
            question: "An audited protocol means:",
            options: [
              "Funds are guaranteed safe",
              "A specific code version was reviewed at a point in time",
              "The protocol is insured",
            ],
            answer: 1,
            explanation:
              "An audit is a time-boxed review of specific code — it is evidence of diligence, not a guarantee.",
          },
          {
            id: "risk-onchain-q2",
            question: "Who can reverse a signed on-chain transaction?",
            options: ["Platform support", "The wallet provider", "No one"],
            answer: 2,
            explanation: "Signed transactions are final; this is why approvals and key hygiene matter.",
          },
        ],
      },
    ],
  },
  {
    id: "ai",
    title: "Reading AI analysis critically",
    description: "How to use machine analysis without mistaking it for fact or advice.",
    lessons: [
      {
        id: "ai-layers",
        title: "Data, analysis, signal, risk",
        level: "advanced",
        minutes: 7,
        summary:
          "Separating what was measured from what was inferred, and what neither can tell you.",
        sections: [
          {
            heading: "Four distinct layers",
            body: "Raw data is measured and timestamped. Analysis is an interpretation of that data. A signal is a conditional suggestion derived from the analysis. Risk describes what the first three can get wrong. Collapsing these layers is how confident-sounding output becomes misleading.",
          },
          {
            heading: "Stale data invalidates everything above it",
            body: "Always check the timestamp and status of the underlying data. Analysis built on a stale or disconnected feed is not conservative — it is simply wrong, no matter how it is phrased.",
          },
          {
            heading: "No guarantees exist",
            body: "No model, backtest or track record establishes what will happen next. Anything presenting outcomes as assured, or promising returns, should be treated as a warning sign rather than a feature.",
          },
        ],
        quiz: [
          {
            id: "ai-layers-q1",
            question: "The data feed behind an analysis is marked stale. The analysis is:",
            options: [
              "Still valid, just slower",
              "Unreliable until the data is current",
              "More conservative than usual",
            ],
            answer: 1,
            explanation: "Every layer above the data inherits the data's defects.",
          },
          {
            id: "ai-layers-q2",
            question: "A tool promising guaranteed monthly returns should be treated as:",
            options: ["A premium feature", "A warning sign", "Evidence of a strong model"],
            answer: 1,
            explanation: "Guaranteed market outcomes cannot be produced; the claim itself is the red flag.",
          },
        ],
      },
    ],
  },
];


/**
 * Practice views per lesson. Applying one creates (or reapplies) a saved view so
 * Positions, Discover → DeFi and Reports all show the situation the lesson
 * describes, with the usual applied indicator.
 */
const PRACTICE: Record<string, LessonPractice> = {
  "foundations-assets": {
    note: "All positions, ordered as saved, with the report set to net exposure over 7 days.",
    statusFilter: "all",
    search: "",
    defi: { ...DEFAULT_DEFI, timeframe: "7d" },
    report: { ...DEFAULT_REPORT, metric: "exposure", timeframe: "7d", chart: "line" },
  },
  "foundations-orders": {
    note: "Open positions only, with stablecoin pools and liquidity ordering, so depth is the focus.",
    statusFilter: "open",
    search: "",
    defi: { ...DEFAULT_DEFI, poolType: "Stablecoin", sort: "liquidity", timeframe: "24h" },
    report: { ...DEFAULT_REPORT, metric: "volume", timeframe: "24h", chart: "bars" },
  },
  "defi-amm": {
    note: "AMM pools ordered by volume over 24 hours — where swap fees are actually generated.",
    statusFilter: "all",
    search: "",
    defi: { ...DEFAULT_DEFI, poolType: "AMM", sort: "volume", timeframe: "24h" },
    report: { ...DEFAULT_REPORT, metric: "volume", timeframe: "24h", chart: "bars" },
  },
  "defi-il": {
    note: "Concentrated (CLMM) pools ordered by fees over 30 days — fee income against divergence.",
    statusFilter: "open",
    search: "",
    defi: { ...DEFAULT_DEFI, poolType: "CLMM", sort: "fees", timeframe: "30d" },
    report: { ...DEFAULT_REPORT, metric: "pnl", timeframe: "30d", chart: "area" },
  },
  "defi-charts": {
    note: "A 7-day chart view across all networks, for comparing price against liquidity.",
    statusFilter: "all",
    search: "",
    defi: { ...DEFAULT_DEFI, timeframe: "7d", sort: "liquidity" },
    report: { ...DEFAULT_REPORT, metric: "exposure", timeframe: "7d", chart: "area" },
  },
  "defi-market-data": {
    note: "Pools ordered by pool age over 30 days, so metric reliability is visible.",
    statusFilter: "all",
    search: "",
    defi: { ...DEFAULT_DEFI, sort: "age", timeframe: "30d" },
    report: { ...DEFAULT_REPORT, metric: "volume", timeframe: "30d", chart: "line" },
  },
  "risk-sizing": {
    note: "Open positions only with a 30-day profit and loss report — sizing and drawdown.",
    statusFilter: "open",
    search: "",
    defi: { ...DEFAULT_DEFI, timeframe: "30d" },
    report: { ...DEFAULT_REPORT, metric: "pnl", timeframe: "30d", chart: "line" },
  },
  "risk-onchain": {
    note: "All positions across all networks, for reviewing exposure by protocol and approval.",
    statusFilter: "all",
    search: "",
    defi: { ...DEFAULT_DEFI, sort: "age" },
    report: { ...DEFAULT_REPORT, metric: "exposure", chart: "bars" },
  },
  "ai-layers": {
    note: "All positions with a 24-hour view, where data status and staleness matter most.",
    statusFilter: "all",
    search: "",
    defi: { ...DEFAULT_DEFI, timeframe: "24h" },
    report: { ...DEFAULT_REPORT, metric: "pnl", timeframe: "24h", chart: "area" },
  },
};

for (const module of CURRICULUM) {
  for (const lesson of module.lessons) {
    const setup = PRACTICE[lesson.id];
    if (setup) lesson.practice = setup;
  }
}

export const ALL_LESSONS: Lesson[] = CURRICULUM.flatMap((module) => module.lessons);

export const LESSON_COUNT = ALL_LESSONS.length;

export const findLesson = (id: string) => ALL_LESSONS.find((lesson) => lesson.id === id);

/** A lesson counts as passed when at least this share of its questions are correct. */
export const PASS_RATIO = 0.7;

export const isPassing = (score: number, total: number) =>
  total > 0 && score / total >= PASS_RATIO;
