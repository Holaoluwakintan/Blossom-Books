-- Phase 1 security: session revocation version, deleted-identity
-- tombstones, and the uploaded-cover registry (quota + deletion cleanup).
-- Hand-trimmed after drizzle-kit generate: migration 0007 was hand-written
-- without a snapshot, so the generator re-emitted its FKs/indexes here;
-- those statements were removed (they already exist via 0007). The
-- 0008 snapshot represents the full schema for future generations.
CREATE TABLE `coverUploads` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`storageKey` varchar(512) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `coverUploads_id` PRIMARY KEY(`id`),
	CONSTRAINT `coverUploads_storageKey_unique` UNIQUE(`storageKey`)
);
--> statement-breakpoint
CREATE TABLE `deletedIdentities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`openId` varchar(64) NOT NULL,
	`deletedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `deletedIdentities_id` PRIMARY KEY(`id`),
	CONSTRAINT `deletedIdentities_openId_unique` UNIQUE(`openId`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `sessionVersion` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `coverUploads` ADD CONSTRAINT `coverUploads_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cover_uploads_user_created_idx` ON `coverUploads` (`userId`,`createdAt`);
