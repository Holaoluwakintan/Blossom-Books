// Shared shapes for the Blossom Books client. They mirror drizzle/schema.ts so the
// demo adapter and the tRPC adapter return the same objects.

export type Writer = {
  id: number;
  name: string;
  handle: string;
  bio: string;
  location: string;
  hue: number;
  avatarUrl?: string | null;
  followers: number;
  following?: boolean;
  works?: number;
};

export type ChapterMeta = { number: number; title: string; words: number; likes: number; comments: number; createdAt: string };
export type Chapter = ChapterMeta & { body: string; liked: boolean };

export type StoryStatus = "draft" | "pending" | "published" | "rejected";

export type Story = {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  coverUrl: string | null;
  coverPreset?: number;
  authorId: number;
  authorName: string;
  status: StoryStatus;
  createdAt: string;
  updatedAt: string;
  reads: number;
  likes: number;
  rating: number;
  ratingCount: number;
  chapterCount: number;
  minutes: number;
  complete: boolean;
  tags?: string[];
};

export type Review = { id: number; userName: string; hue: number; rating: number; body: string; createdAt: string };
export type Comment = { id: number; userId: number; userName: string; hue: number; body: string; createdAt: string; mine?: boolean };

export type StoryDetail = Story & {
  chapters: ChapterMeta[];
  reviews: Review[];
  author: Writer;
  saved: boolean;
  progress?: Progress;
};

export type Progress = { storyId: number; chapter: number; percent: number; updatedAt: string };

export type Journal = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  category: string;
  authorId: number;
  publishedAt: string;
  likes: number;
};

export type FeedItem =
  | { kind: "journal"; id: string; at: string; author: Writer; journal: Journal }
  | { kind: "chapter"; id: string; at: string; author: Writer; story: Story; chapter: ChapterMeta }
  | { kind: "announcement"; id: string; at: string; author: Writer; body: string };

export type Me = { id: number; name: string; handle: string; bio: string; location: string; hue: number; joinedAt: string };

export type Notification = { id: number; message: string; href: string; at: string; read: boolean; kind: "like" | "comment" | "follow" | "chapter" | "system" };

export type Sort = "trending" | "new" | "top";

export type ListInput = { query?: string; category?: string; sort?: Sort; limit?: number; authorId?: number };

export type StudioBook = Story & { chapters: Array<ChapterMeta & { body: string; draft?: boolean }>; followers: number };

export type SaveBookInput = { id?: number; title: string; subtitle: string; description: string; category: string; coverUrl: string | null; coverPreset?: number; complete?: boolean };

export interface DataSource {
  mode: "demo" | "trpc";
  // discovery
  listStories(input?: ListInput): Promise<Story[]>;
  getStory(slug: string): Promise<StoryDetail | undefined>;
  getChapter(slug: string, n: number): Promise<Chapter | undefined>;
  genres(): Promise<Array<{ name: string; count: number }>>;
  writers(): Promise<Writer[]>;
  writer(handleOrId: string): Promise<(Writer & { stories: Story[]; journals: Journal[] }) | undefined>;
  // community
  feed(mode: "following" | "discover"): Promise<FeedItem[]>;
  journal(slug: string): Promise<(Journal & { author: Writer }) | undefined>;
  createJournal(input: { title: string; excerpt: string; body: string; category: string }): Promise<Journal>;
  toggleFollow(writerId: number): Promise<boolean>;
  // reader
  me(): Promise<Me | null>;
  signIn(name?: string): Promise<Me | null>;
  signOut(): Promise<void>;
  updateMe(input: Partial<Pick<Me, "name" | "bio" | "location">>): Promise<Me>;
  deleteAccount(): Promise<void>;
  library(): Promise<{ reading: Array<{ story: Story; progress: Progress }>; saved: Story[]; finished: Array<{ story: Story; progress: Progress }> }>;
  toggleSave(storyId: number): Promise<boolean>;
  saveProgress(storyId: number, chapter: number, percent: number): Promise<void>;
  toggleLike(storyId: number, chapter: number): Promise<{ liked: boolean; likes: number }>;
  comments(storyId: number, chapter: number): Promise<Comment[]>;
  addComment(storyId: number, chapter: number, body: string): Promise<Comment>;
  addReview(storyId: number, rating: number, body: string): Promise<void>;
  notifications(): Promise<Notification[]>;
  markNotificationsRead(): Promise<void>;
  // writer studio
  myBooks(): Promise<StudioBook[]>;
  myBook(id: number): Promise<StudioBook | undefined>;
  saveBook(input: SaveBookInput): Promise<StudioBook>;
  saveChapter(bookId: number, input: { number?: number; title: string; body: string; publish: boolean }): Promise<StudioBook>;
  deleteBook(id: number): Promise<void>;
}
