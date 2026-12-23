/**
 * Clearly-labelled SAMPLE catalogue for local/preview only.
 * All text is original, written for this seed. Never present as real
 * catalogue content: authors are marked "Sample Author" and every
 * description starts with "[Sample book]".
 */
export type SampleAuthor = { openId: string; name: string; bio: string };
export type SampleBook = {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  authorOpenId: string;
  chapters: Array<{ title: string; body: string }>;
};
export type SampleJournal = {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  category: string;
  authorOpenId: string;
};

export const SAMPLE_AUTHORS: SampleAuthor[] = [
  {
    openId: "sample-author-adaeze",
    name: "Adaeze (Sample Author)",
    bio: "Sample author profile created by the Blossom Books seed script for preview purposes. Not a real person.",
  },
  {
    openId: "sample-author-tunde",
    name: "Tunde (Sample Author)",
    bio: "Sample author profile created by the Blossom Books seed script for preview purposes. Not a real person.",
  },
  {
    openId: "sample-author-miriam",
    name: "Miriam (Sample Author)",
    bio: "Sample author profile created by the Blossom Books seed script for preview purposes. Not a real person.",
  },
];

const p = (...paragraphs: string[]) => paragraphs.join("\n\n");

export const SAMPLE_BOOKS: SampleBook[] = [
  {
    slug: "sample-the-quiet-morning",
    title: "The Quiet Morning",
    subtitle: "Learning to pray before the day begins",
    description:
      "[Sample book] A gentle introduction to morning prayer for busy people, with short reflections for the first hour of the day.",
    category: "Faith & Prayer",
    authorOpenId: "sample-author-adaeze",
    chapters: [
      {
        title: "Before the Noise",
        body: p(
          "The house was still dark when Funmi woke, and for once she did not reach for her phone. She sat on the edge of the bed and listened to the generator hum fade into the street outside.",
          '"Lord," she whispered, "before I ask for anything today, let me remember who You are." It was not a long prayer. It did not need to be. It was a door opened before the noise of the day rushed in.',
          "This sample chapter is here so you can see how reading feels on Blossom Books. Real books from real writers will take its place."
        ),
      },
      {
        title: "A Psalm at the Table",
        body: p(
          "Breakfast was bread and tea, eaten slowly for the first time in weeks. Funmi read a single psalm aloud, letting the words settle like light through a window.",
          "Gratitude, she was learning, is not a mood. It is a practice — naming good gifts before naming problems, and trusting that God is present in both."
        ),
      },
      {
        title: "Carrying the Quiet",
        body: p(
          "By noon the day had done its best to scatter her: traffic, a difficult meeting, a phone call she had been avoiding. Yet the quiet of the morning travelled with her.",
          "Prayer had not removed the work. It had changed the worker. And that, she decided, was enough reason to wake early again tomorrow."
        ),
      },
    ],
  },
  {
    slug: "sample-letters-from-the-veranda",
    title: "Letters from the Veranda",
    subtitle: "A story of family, distance and return",
    description:
      "[Sample book] When Chidi returns to his grandmother's house after ten years abroad, the letters she never sent begin to tell the family's true story.",
    category: "Fiction",
    authorOpenId: "sample-author-tunde",
    chapters: [
      {
        title: "The House at the End of the Street",
        body: p(
          "The veranda had shrunk, or Chidi had grown. He ducked under the bougainvillea his grandmother planted the year he left, and the old house received him without comment.",
          '"You came," Mama said from her chair, as if he had only stepped out to buy bread. Ten years folded themselves into that small sentence, and Chidi laughed before he could cry.'
        ),
      },
      {
        title: "Unsent",
        body: p(
          "The letters were in a biscuit tin, each one addressed to him in a careful hand. Birthdays. A graduation she had only heard about. An apology she owed nobody.",
          "He read until the light failed, understanding at last that distance is not the same as absence. She had been writing him home for a decade."
        ),
      },
      {
        title: "What the Rain Said",
        body: p(
          "Rain arrived with the evening, drumming the zinc roof the way it had when he was nine. Mama poured tea and asked about his life as though no time had passed.",
          "Some returns are not about going back. They are about finally arriving. Chidi slept that night in his childhood room, and the house kept watch."
        ),
      },
    ],
  },
  {
    slug: "sample-raising-little-lights",
    title: "Raising Little Lights",
    subtitle: "Faith conversations for parents",
    description:
      "[Sample book] Practical, honest guidance for parents who want to talk about faith with their children in ordinary moments.",
    category: "Family",
    authorOpenId: "sample-author-miriam",
    chapters: [
      {
        title: "Questions at Bedtime",
        body: p(
          '"Mummy, does God sleep?" The question arrived, as the best ones do, five minutes after lights-out. Miriam sat back down on the edge of the bed.',
          'Children do not need perfect answers. They need parents who are not afraid of the questions — who can say "I wonder too" and mean it as an invitation, not an escape.'
        ),
      },
      {
        title: "Small Altars",
        body: p(
          "A candle at dinner. A song in the car. A prayer said out loud where small ears can hear it. Faith is mostly caught in the kitchen, not taught from a stage.",
          "This sample book explores simple rhythms any family can keep, even in a busy week."
        ),
      },
    ],
  },
  {
    slug: "sample-thirty-days-of-gratitude",
    title: "Thirty Days of Gratitude",
    subtitle: "A short devotional journey",
    description:
      "[Sample book] Thirty brief daily readings that train the heart to notice grace in ordinary places.",
    category: "Devotional",
    authorOpenId: "sample-author-adaeze",
    chapters: [
      {
        title: "Day One: Breath",
        body: p(
          "Begin with the gift you did not earn and cannot store: this breath, and the next one. Gratitude starts before achievement.",
          "Today, thank God for three things your body did without being asked. Then rest in the knowledge that you are kept."
        ),
      },
      {
        title: "Day Two: Bread",
        body: p(
          '"Give us today our daily bread" is a prayer for people learning to receive one day at a time. Worry wants a warehouse; faith accepts a table.',
          "Name today's bread — the provision already in your hands — and let tomorrow wait its turn."
        ),
      },
      {
        title: "Day Three: People",
        body: p(
          "Somebody prayed for you before you knew how to pray for yourself. Somebody's kindness carried you through a season you barely remember.",
          "Send one message of thanks today. Gratitude grows when it is spoken aloud."
        ),
      },
    ],
  },
  {
    slug: "sample-when-the-road-was-long",
    title: "When the Road Was Long",
    subtitle: "A testimony of waiting and provision",
    description:
      "[Sample book] A first-person testimony about unemployment, waiting, and the slow faithfulness of God.",
    category: "Testimony",
    authorOpenId: "sample-author-tunde",
    chapters: [
      {
        title: "The Letter",
        body: p(
          'The email was polite, which somehow made it worse. After six years, the company was "restructuring", and Tunde\'s role no longer existed.',
          "He read it three times at the kitchen table, then did the only honest thing he knew: he told God exactly how afraid he was."
        ),
      },
      {
        title: "Months of Small Mercies",
        body: p(
          "Provision did not arrive as a windfall. It arrived as a neighbour's surplus, a former colleague's referral, a church that quietly covered school fees.",
          "Waiting taught him what success had hidden: he was loved on the days he produced nothing at all."
        ),
      },
      {
        title: "Work Again",
        body: p(
          "The new job was smaller than the old one and better in every way that mattered. On his first morning, Tunde prayed the prayer of the long road: thank You for not hurrying past me.",
          "If you are still waiting, this sample testimony is a placeholder for real stories like yours — the kind Blossom Books exists to publish."
        ),
      },
    ],
  },
  {
    slug: "sample-psalms-for-the-city",
    title: "Psalms for the City",
    subtitle: "Poems for commuters and dreamers",
    description:
      "[Sample book] Short original poems about faith in traffic, markets, offices and late-night buses.",
    category: "Poetry",
    authorOpenId: "sample-author-miriam",
    chapters: [
      {
        title: "Traffic Psalm",
        body: p(
          "In the stillness of the go-slow,\nwhere horns preach impatience,\nteach my heart the pace of grace.",
          "The city will move when it moves.\nMeanwhile, Lord, move in me."
        ),
      },
      {
        title: "Market Morning",
        body: p(
          "Tomatoes like small suns,\nthe trader's laugh a liturgy —\nall this abundance, all this gift.",
          "Bless the hands that feed the city,\nand teach me to receive with thanks."
        ),
      },
    ],
  },
];

export const SAMPLE_JOURNALS: SampleJournal[] = [
  {
    slug: "sample-journal-why-i-write",
    title: "Why I Write (Sample Journal)",
    excerpt:
      "A sample journal entry showing how writers share reflections with the community.",
    body: p(
      "I write because some truths only become clear once they are on the page. This is a sample journal entry created by the seed script.",
      "When real writers publish here, their journals will appear in the community feed for followers to read."
    ),
    category: "Personal reflection",
    authorOpenId: "sample-author-adaeze",
  },
  {
    slug: "sample-journal-on-waiting",
    title: "On Waiting Well (Sample Journal)",
    excerpt: "Sample reflections on patience, prayer and unanswered questions.",
    body: p(
      "Waiting is not empty time. It is where trust is built. This sample entry exists so the journal page can be previewed with real-looking content.",
      "Replace sample content with the real catalogue before public launch."
    ),
    category: "Personal reflection",
    authorOpenId: "sample-author-tunde",
  },
  {
    slug: "sample-journal-small-beginnings",
    title: "Small Beginnings (Sample Journal)",
    excerpt: "A sample note about starting before you feel ready.",
    body: p(
      "Every book on this shelf began as a first page somebody was brave enough to write. This is sample content from the seed script.",
      "Blossom Books is a community where Christian writers publish — by many authors, hosted by Blossom."
    ),
    category: "Personal reflection",
    authorOpenId: "sample-author-miriam",
  },
];

/** Guard: sample seed is local/preview only, never production. */
export function assertSeedAllowed(
  env: { NODE_ENV?: string; SEED_SAMPLE?: string; DATABASE_URL?: string },
  argv: readonly string[]
): { dryRun: boolean } {
  const dryRun = argv.includes("--dry-run");
  if (env.NODE_ENV === "production") {
    throw new Error(
      "Refusing to seed sample content with NODE_ENV=production. Sample data is for local/preview only."
    );
  }
  const confirmed =
    env.SEED_SAMPLE === "1" || argv.includes("--confirm-sample");
  if (!confirmed && !dryRun) {
    throw new Error(
      "Refusing to seed without explicit confirmation. Re-run with SEED_SAMPLE=1 or --confirm-sample (or --dry-run to validate only)."
    );
  }
  if (!dryRun && !env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required to seed (or use --dry-run).");
  }
  return { dryRun };
}

export function validateSampleData(): string[] {
  const problems: string[] = [];
  const authorIds = new Set(SAMPLE_AUTHORS.map(a => a.openId));
  const slugs = new Set<string>();
  for (const author of SAMPLE_AUTHORS) {
    if (!author.name.includes("Sample Author"))
      problems.push(`Author ${author.openId} is not marked as sample`);
  }
  for (const book of SAMPLE_BOOKS) {
    if (slugs.has(book.slug)) problems.push(`Duplicate slug ${book.slug}`);
    slugs.add(book.slug);
    if (!book.slug.startsWith("sample-"))
      problems.push(`Book slug ${book.slug} must start with sample-`);
    if (!book.description.startsWith("[Sample book]"))
      problems.push(`Book ${book.slug} description must be marked sample`);
    if (!authorIds.has(book.authorOpenId))
      problems.push(`Book ${book.slug} has unknown author`);
    if (book.chapters.length < 2)
      problems.push(`Book ${book.slug} needs at least 2 chapters`);
    for (const chapter of book.chapters) {
      if (!chapter.title.trim() || chapter.body.trim().length < 80)
        problems.push(`Book ${book.slug} has an empty/short chapter`);
    }
  }
  for (const journal of SAMPLE_JOURNALS) {
    if (slugs.has(journal.slug))
      problems.push(`Duplicate slug ${journal.slug}`);
    slugs.add(journal.slug);
    if (!journal.slug.startsWith("sample-"))
      problems.push(`Journal slug ${journal.slug} must start with sample-`);
    if (!authorIds.has(journal.authorOpenId))
      problems.push(`Journal ${journal.slug} has unknown author`);
  }
  return problems;
}
