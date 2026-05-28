ALTER TABLE `savings_plans` MODIFY COLUMN `goal_id` varchar(32);--> statement-breakpoint
ALTER TABLE `savings_plans` ADD `name` varchar(255) NOT NULL;