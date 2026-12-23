CREATE TABLE `blocks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`blockerId` int NOT NULL,
	`blockedId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `blocks_id` PRIMARY KEY(`id`),
	CONSTRAINT `blocks_blocker_blocked_idx` UNIQUE(`blockerId`,`blockedId`)
);
--> statement-breakpoint
CREATE TABLE `moderationAuditLog` (
	`id` int AUTO_INCREMENT NOT NULL,
	`adminId` int,
	`action` varchar(80) NOT NULL,
	`targetType` varchar(60) NOT NULL,
	`targetId` int NOT NULL,
	`note` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `moderationAuditLog_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `announcements` MODIFY COLUMN `status` enum('draft','published','hidden') NOT NULL DEFAULT 'draft';--> statement-breakpoint
ALTER TABLE `journals` MODIFY COLUMN `status` enum('draft','published','hidden') NOT NULL DEFAULT 'draft';--> statement-breakpoint
ALTER TABLE `reports` ADD `resolvedById` int;--> statement-breakpoint
ALTER TABLE `reports` ADD `resolvedAt` timestamp;--> statement-breakpoint
ALTER TABLE `reports` ADD `resolutionNote` text;--> statement-breakpoint
ALTER TABLE `blocks` ADD CONSTRAINT `blocks_blockerId_users_id_fk` FOREIGN KEY (`blockerId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `blocks` ADD CONSTRAINT `blocks_blockedId_users_id_fk` FOREIGN KEY (`blockedId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `moderationAuditLog` ADD CONSTRAINT `moderationAuditLog_adminId_users_id_fk` FOREIGN KEY (`adminId`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `blocks_blocked_blocker_idx` ON `blocks` (`blockedId`,`blockerId`);--> statement-breakpoint
CREATE INDEX `moderation_audit_created_idx` ON `moderationAuditLog` (`createdAt`);--> statement-breakpoint
CREATE INDEX `moderation_audit_target_idx` ON `moderationAuditLog` (`targetType`,`targetId`);--> statement-breakpoint
ALTER TABLE `reports` ADD CONSTRAINT `reports_resolvedById_users_id_fk` FOREIGN KEY (`resolvedById`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;