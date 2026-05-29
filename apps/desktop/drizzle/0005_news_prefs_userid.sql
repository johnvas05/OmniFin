ALTER TABLE `news_preferences` ADD COLUMN IF NOT EXISTS `user_id` varchar(32) NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `news_preferences` ADD UNIQUE INDEX IF NOT EXISTS `news_preferences_user_id_unique` (`user_id`);
