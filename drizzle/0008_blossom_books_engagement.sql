ALTER TABLE `comments` ADD `chapterNumber` int;--> statement-breakpoint
ALTER TABLE `storyChapters` ADD `isDraft` int DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE TABLE `chapterLikes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`storyId` int NOT NULL,
	`chapterNumber` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `chapterLikes_id` PRIMARY KEY(`id`),
	CONSTRAINT `chapter_likes_user_chapter_idx` UNIQUE(`userId`,`storyId`,`chapterNumber`)
);--> statement-breakpoint
ALTER TABLE `chapterLikes` ADD CONSTRAINT `chapterLikes_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `chapterLikes` ADD CONSTRAINT `chapterLikes_storyId_stories_id_fk` FOREIGN KEY (`storyId`) REFERENCES `stories`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `chapter_likes_story_chapter_idx` ON `chapterLikes` (`storyId`,`chapterNumber`);--> statement-breakpoint
CREATE INDEX `comments_story_chapter_idx` ON `comments` (`storyId`,`chapterNumber`,`status`);
