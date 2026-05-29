-- Migration 0004: Add group invite system
CREATE TABLE `group_invites` (
	`id` varchar(32) NOT NULL,
	`group_id` varchar(32) NOT NULL,
	`token` varchar(64) NOT NULL,
	`target_user_id` varchar(255),
	`status` enum('pending','accepted','revoked') NOT NULL DEFAULT 'pending',
	`created_at` timestamp(3) NOT NULL,
	CONSTRAINT `group_invites_id` PRIMARY KEY(`id`),
	CONSTRAINT `group_invites_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
ALTER TABLE `group_invites` ADD CONSTRAINT `group_invites_group_id_fk` FOREIGN KEY (`group_id`) REFERENCES `groups`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;
